"use client";

/**
 * Everything created or edited in the CRM during this session. Prototype-grade
 * like the Field Service stores: fixtures stay untouched, changes live in
 * memory and reset on reload.
 *
 * Screens read through the merged hooks (`useLeads`, `useOpportunities`…),
 * which keep the query's loading / error / scenario behaviour and layer this
 * session's changes on top. Workflows (convert a lead, approve a quote, sign
 * a contract…) are plain functions below so a screen calls one thing and
 * every related record moves together.
 */
import { useMemo } from "react";
import { create } from "zustand";
import {
  type CaseStatus,
  CONTRACTS,
  type Contract,
  type ContractStatus,
  CUSTOMERS,
  type Customer,
  LEAD_INTERACTIONS,
  LEADS,
  type Lead,
  type LeadInteraction,
  MOCK_NOW,
  type NextAction,
  OPPORTUNITIES,
  type Opportunity,
  QUOTES,
  type Quote,
  type QuoteStatus,
  type RateBook,
  type SalesTarget,
  SERVICE_ITEMS,
  SERVICE_POINTS,
  type ServicePoint,
  SUPPORT_CASES,
  type SupportCase,
} from "@/mocks";
import { statusChange } from "./case-rules";
import {
  contractFromQuote,
  newContractVersion,
  renewContract,
} from "./contract-rules";
import {
  useCasesQuery,
  useContractsQuery,
  useCrmCustomersQuery,
  useCrmServicePointsQuery,
  useLeadInteractionsQuery,
  useLeadsQuery,
  useOpportunitiesQuery,
  useQuotesQuery,
  useRateBookQuery,
  useSalesTargetsQuery,
} from "./hooks";
import { nextCaseNumber, nextNumber } from "./numbering";
import {
  leadScore,
  opportunityFromLead,
  probabilityFor,
  STAGE_PROBABILITY,
} from "./pipeline";
import { monthlyEstimate, valueByRevenueType } from "./quote-math";

type Slice<T> = { added: T[]; patches: Record<string, Partial<T>> };

const empty = <T>(): Slice<T> => ({ added: [], patches: {} });

/** The record type each session slice holds. */
type Records = {
  leads: Lead;
  interactions: LeadInteraction;
  opportunities: Opportunity;
  quotes: Quote;
  contracts: Contract;
  cases: SupportCase;
  customers: Customer;
  servicePoints: ServicePoint;
};

type SliceKey = keyof Records;
type RecordOf<K extends SliceKey> = Records[K];
type AnySlice = Slice<{ id: string }>;

type CrmState = { [K in SliceKey]: Slice<Records[K]> } & {
  /** Keyed `${userId}:${year}`. */
  targets: Record<string, SalesTarget>;
  rateBook: Partial<RateBook>;
  /** The signed-in user in the prototype (a salesperson). */
  currentUserId: string;
};

export const useCrmStore = create<CrmState>(() => ({
  leads: empty(),
  interactions: empty(),
  opportunities: empty(),
  quotes: empty(),
  contracts: empty(),
  cases: empty(),
  customers: empty(),
  servicePoints: empty(),
  targets: {},
  rateBook: {},
  currentUserId: "usr_1",
}));

function merge<T extends { id: string }>(base: T[], slice: Slice<T>): T[] {
  const ids = new Set(slice.added.map((r) => r.id));
  return [...slice.added, ...base.filter((r) => !ids.has(r.id))].map((r) =>
    slice.patches[r.id] ? { ...r, ...slice.patches[r.id] } : r,
  );
}

const FIXTURES: { [K in SliceKey]: RecordOf<K>[] } = {
  leads: LEADS,
  interactions: LEAD_INTERACTIONS,
  opportunities: OPPORTUNITIES,
  quotes: QUOTES,
  contracts: CONTRACTS,
  cases: SUPPORT_CASES,
  customers: CUSTOMERS,
  servicePoints: SERVICE_POINTS,
};

/** Fixtures + this session, right now (for workflows and numbering). */
function current<K extends SliceKey>(key: K): RecordOf<K>[] {
  const slice = useCrmStore.getState()[key] as unknown as AnySlice;
  return merge(FIXTURES[key] as { id: string }[], slice) as RecordOf<K>[];
}

function add<K extends SliceKey>(key: K, record: RecordOf<K>) {
  useCrmStore.setState((s) => {
    const slice = s[key] as unknown as AnySlice;
    return {
      [key]: { ...slice, added: [record, ...slice.added] },
    } as Partial<CrmState>;
  });
  return record;
}

function patch<K extends SliceKey>(
  key: K,
  id: string,
  changes: Partial<RecordOf<K>>,
) {
  useCrmStore.setState((s) => {
    const slice = s[key] as unknown as AnySlice;
    return {
      [key]: {
        ...slice,
        patches: {
          ...slice.patches,
          [id]: { ...slice.patches[id], ...changes },
        },
      },
    } as Partial<CrmState>;
  });
}

let seq = 1;
const newId = (prefix: string) => `${prefix}_new_${seq++}`;
const now = () => MOCK_NOW;
const me = () => useCrmStore.getState().currentUserId;

const itemKg = (id: string) => SERVICE_ITEMS.find((i) => i.id === id);

/** Value of a quote from its lines and revenue type. */
export function quoteTotal(
  quote: Pick<Quote, "lines" | "revenueType" | "yearlyFee">,
) {
  return valueByRevenueType(
    quote.revenueType,
    monthlyEstimate(quote.lines, itemKg),
    quote.yearlyFee,
  );
}

// ---------------------------------------------------------------- merged hooks

function useMerged<T extends { id: string }>(
  data: T[] | undefined,
  slice: Slice<T>,
) {
  return useMemo(() => (data ? merge(data, slice) : undefined), [data, slice]);
}

export function useLeads() {
  const query = useLeadsQuery();
  const data = useMerged(
    query.data,
    useCrmStore((s) => s.leads),
  );
  return { ...query, data };
}

export function useLeadInteractions() {
  const query = useLeadInteractionsQuery();
  const merged = useMerged(
    query.data,
    useCrmStore((s) => s.interactions),
  );
  const data = useMemo(
    () => merged && [...merged].sort((a, b) => b.at.localeCompare(a.at)),
    [merged],
  );
  return { ...query, data };
}

export function useOpportunities() {
  const query = useOpportunitiesQuery();
  const data = useMerged(
    query.data,
    useCrmStore((s) => s.opportunities),
  );
  return { ...query, data };
}

export function useQuotes() {
  const query = useQuotesQuery();
  const data = useMerged(
    query.data,
    useCrmStore((s) => s.quotes),
  );
  return { ...query, data };
}

export function useContracts() {
  const query = useContractsQuery();
  const data = useMerged(
    query.data,
    useCrmStore((s) => s.contracts),
  );
  return { ...query, data };
}

export function useCases() {
  const query = useCasesQuery();
  const data = useMerged(
    query.data,
    useCrmStore((s) => s.cases),
  );
  return { ...query, data };
}

/** Customers as the CRM sees them (fixtures + this session's edits). */
export function useCrmCustomers() {
  const query = useCrmCustomersQuery();
  const data = useMerged(
    query.data,
    useCrmStore((s) => s.customers),
  );
  return { ...query, data };
}

export function useCrmServicePoints() {
  const query = useCrmServicePointsQuery();
  const data = useMerged(
    query.data,
    useCrmStore((s) => s.servicePoints),
  );
  return { ...query, data };
}

export function useSalesTargets() {
  const query = useSalesTargetsQuery();
  const overrides = useCrmStore((s) => s.targets);
  const data = useMemo(() => {
    if (!query.data) return undefined;
    const map = new Map(query.data.map((t) => [`${t.userId}:${t.year}`, t]));
    for (const [k, t] of Object.entries(overrides)) map.set(k, t);
    return [...map.values()];
  }, [query.data, overrides]);
  return { ...query, data };
}

export function useRateBook() {
  const query = useRateBookQuery();
  const overrides = useCrmStore((s) => s.rateBook);
  const data = useMemo(
    () => (query.data ? { ...query.data, ...overrides } : undefined),
    [query.data, overrides],
  );
  return { ...query, data, edited: Object.keys(overrides).length > 0 };
}

export function useCurrentUserId() {
  return useCrmStore((s) => s.currentUserId);
}

// ---------------------------------------------------------------- leads

export type LeadInput = Omit<
  Lead,
  "id" | "createdAt" | "lastActivityAt" | "convertedOpportunityId"
>;

export function createLead(input: LeadInput) {
  const at = now();
  return add("leads", {
    ...input,
    score: input.score || leadScore(input),
    id: newId("lead"),
    createdAt: at,
    lastActivityAt: at,
    convertedOpportunityId: null,
  });
}

export function updateLead(id: string, changes: Partial<Lead>) {
  patch("leads", id, { ...changes, lastActivityAt: now() });
}

export function logInteraction(
  input: Omit<LeadInteraction, "id" | "at" | "byId">,
) {
  const record = add("interactions", {
    ...input,
    id: newId("li"),
    at: now(),
    byId: me(),
  });
  updateLead(input.leadId, {});
  return record;
}

/** Lead → opportunity (docs/product/crm.md section 2). */
export function convertLead(lead: Lead) {
  const opps = current("opportunities");
  const opp = add(
    "opportunities",
    opportunityFromLead(
      lead,
      current("customers"),
      {
        id: newId("opp"),
        number: nextNumber(
          "OPP-",
          opps.map((o) => o.number),
        ),
      },
      now(),
    ),
  );
  updateLead(lead.id, { status: "qualified", convertedOpportunityId: opp.id });
  return opp;
}

// ---------------------------------------------------------------- opportunities

export type OpportunityInput = Omit<
  Opportunity,
  "id" | "number" | "createdAt" | "updatedAt" | "wonAt" | "lossReason" | "notes"
>;

export function createOpportunity(input: OpportunityInput) {
  const at = now();
  return add("opportunities", {
    ...input,
    id: newId("opp"),
    number: nextNumber(
      "OPP-",
      current("opportunities").map((o) => o.number),
    ),
    wonAt: null,
    lossReason: null,
    notes: [],
    createdAt: at,
    updatedAt: at,
  });
}

export function updateOpportunity(id: string, changes: Partial<Opportunity>) {
  patch("opportunities", id, { ...changes, updatedAt: now() });
}

/** Notes are append-only, stamped with time and author. */
export function addOpportunityNote(opp: Opportunity, text: string) {
  updateOpportunity(opp.id, {
    notes: [...opp.notes, { at: now(), byId: me(), text }],
  });
}

export function markOpportunityLost(opp: Opportunity, reason: string) {
  updateOpportunity(opp.id, {
    stage: "lost",
    probability: 0,
    lossReason: reason,
    nextAction: null,
  });
}

/** Mark the next action done with an outcome and set the following one. */
export function completeNextAction(
  opp: Opportunity,
  outcome: string,
  next: NextAction,
) {
  const done = opp.nextAction;
  updateOpportunity(opp.id, {
    nextAction: next,
    notes: [
      ...opp.notes,
      {
        at: now(),
        byId: me(),
        text: `Done: ${done?.type ?? "action"}${done ? ` (due ${done.dueOn})` : ""}. ${outcome ? `Outcome: ${outcome}. ` : ""}Next: ${next.type} on ${next.dueOn}.`,
      },
    ],
  });
}

function winOpportunity(id: string | null) {
  if (!id) return;
  const opp = current("opportunities").find((o) => o.id === id);
  if (!opp || opp.stage === "won") return;
  updateOpportunity(id, {
    stage: "won",
    probability: STAGE_PROBABILITY.won,
    wonAt: now(),
    nextAction: null,
  });
}

// ---------------------------------------------------------------- quotes

export type QuoteInput = Omit<
  Quote,
  "id" | "number" | "createdAt" | "updatedAt"
>;

export function createQuote(input: QuoteInput) {
  const at = now();
  const quote = add("quotes", {
    ...input,
    id: newId("q"),
    number: nextNumber(
      "SQ-",
      current("quotes").map((q) => q.number),
    ),
    createdAt: at,
    updatedAt: at,
  });
  // A first quote moves a new or qualified deal on.
  const opp = current("opportunities").find(
    (o) => o.id === input.opportunityId,
  );
  if (opp && (opp.stage === "new" || opp.stage === "qualified")) {
    updateOpportunity(opp.id, {
      stage: "quoting",
      probability: probabilityFor("quoting", opp.probability),
    });
  }
  return quote;
}

export function updateQuote(id: string, changes: Partial<Quote>) {
  patch("quotes", id, { ...changes, updatedAt: now() });
}

export function setQuoteStatus(quote: Quote, status: QuoteStatus) {
  updateQuote(quote.id, { status });
}

/** Approved quote → draft contract; the quote becomes converted. */
export function convertQuoteToContract(quote: Quote) {
  if (!quote.customerId) {
    throw new Error("Create the customer before converting the quote.");
  }
  const contracts = current("contracts");
  const contract = add(
    "contracts",
    contractFromQuote(
      quote,
      quote.customerId,
      {
        id: newId("con"),
        number: nextNumber(
          "SC-",
          contracts.map((c) => c.number),
        ),
      },
      quoteTotal(quote),
      now(),
    ),
  );
  updateQuote(quote.id, { status: "converted" });
  return contract;
}

// ---------------------------------------------------------------- contracts

export function updateContract(id: string, changes: Partial<Contract>) {
  patch("contracts", id, changes);
}

/**
 * Status change with its side effects: signed or active wins the deal, an
 * active renewal expires the original, terminated deactivates the lines.
 */
export function setContractStatus(contract: Contract, status: ContractStatus) {
  const at = now();
  const changes: Partial<Contract> = { status };
  if (status === "signed" || status === "active") {
    changes.signedAt = contract.signedAt ?? at;
    changes.lines = contract.lines.map((l) => ({ ...l, active: true }));
    winOpportunity(contract.opportunityId);
  }
  if (status === "terminated") {
    changes.terminatedAt = at;
    changes.lines = contract.lines.map((l) => ({ ...l, active: false }));
  }
  updateContract(contract.id, changes);
  if (status === "active" && contract.renewedFromId) {
    const original = current("contracts").find(
      (c) => c.id === contract.renewedFromId,
    );
    if (original) {
      updateContract(original.id, {
        status: "expired",
        lines: original.lines.map((l) => ({ ...l, active: false })),
      });
    }
  }
}

export function renew(contract: Contract) {
  return add(
    "contracts",
    renewContract(contract, current("contracts"), newId("con"), now()),
  );
}

/** Amendment: the original is superseded, the new version is a draft. */
export function amend(contract: Contract) {
  const next = add(
    "contracts",
    newContractVersion(contract, current("contracts"), newId("con"), now()),
  );
  updateContract(contract.id, {
    status: "superseded",
    lines: contract.lines.map((l) => ({ ...l, active: false })),
  });
  return next;
}

export function setNoRenewal(contract: Contract, reason: string | null) {
  updateContract(contract.id, {
    noRenewal: reason
      ? { reason: reason.slice(0, 500), at: now(), byId: me() }
      : null,
  });
}

// ---------------------------------------------------------------- customers

export type CustomerInput = Omit<Customer, "id" | "number" | "createdAt">;

export function createCustomer(input: CustomerInput) {
  return add("customers", {
    ...input,
    id: newId("cust"),
    number: nextNumber(
      "REN-CUST-",
      current("customers").map((c) => c.number),
    ),
    createdAt: now(),
  });
}

export function updateCustomer(id: string, changes: Partial<Customer>) {
  patch("customers", id, changes);
}

export function setCustomerPassive(customer: Customer, reason: string | null) {
  updateCustomer(customer.id, {
    status: reason ? "passive" : "active",
    passiveReason: reason,
  });
}

export type ServicePointInput = Omit<
  ServicePoint,
  "id" | "number" | "serviceLines"
>;

export function createServicePoint(input: ServicePointInput) {
  return add("servicePoints", {
    ...input,
    id: newId("sp"),
    number: nextNumber(
      "REN-SP-",
      current("servicePoints").map((s) => s.number),
    ),
    serviceLines: [],
  });
}

export function updateServicePoint(id: string, changes: Partial<ServicePoint>) {
  patch("servicePoints", id, changes);
}

// ---------------------------------------------------------------- cases

export type CaseInput = Omit<
  SupportCase,
  "id" | "number" | "comments" | "createdAt" | "updatedAt" | "resolvedAt"
>;

export function createCase(input: CaseInput) {
  const at = now();
  return add("cases", {
    ...input,
    id: newId("case"),
    number: nextCaseNumber(
      at.slice(0, 10),
      current("cases").map((c) => c.number),
    ),
    comments: [],
    createdAt: at,
    updatedAt: at,
    resolvedAt: null,
  });
}

export function updateCase(id: string, changes: Partial<SupportCase>) {
  patch("cases", id, { ...changes, updatedAt: now() });
}

export function setCaseStatus(
  c: SupportCase,
  status: CaseStatus,
  resolutionNotes?: string,
) {
  updateCase(c.id, {
    ...statusChange(c, status, now()),
    ...(resolutionNotes !== undefined ? { resolutionNotes } : {}),
  });
}

export function addCaseComment(
  c: SupportCase,
  text: string,
  customerReply: boolean,
) {
  updateCase(c.id, {
    comments: [
      ...c.comments,
      { id: newId("cc"), byId: me(), text, at: now(), customerReply },
    ],
  });
}

// ---------------------------------------------------------------- targets, rate book

export function setSalesTarget(target: SalesTarget) {
  useCrmStore.setState((s) => ({
    targets: { ...s.targets, [`${target.userId}:${target.year}`]: target },
  }));
}

export function editRateBook(changes: Partial<RateBook>) {
  useCrmStore.setState((s) => ({ rateBook: { ...s.rateBook, ...changes } }));
}

export function resetRateBook() {
  useCrmStore.setState({ rateBook: {} });
}
