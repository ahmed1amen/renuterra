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
  createCustomer,
  createServicePoint,
  currentCustomers,
  syncContractServiceLines,
  useSharedCustomers,
  useSharedServicePoints,
} from "@/features/customers";
import {
  type CaseStatus,
  CONTRACTS,
  type Contract,
  type ContractStatus,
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
  type ServicePoint,
  SUPPORT_CASES,
  type SupportCase,
} from "@/mocks";
import { statusChange } from "./case-rules";
import {
  type ContractTerms,
  contractEndDate,
  contractFromQuote,
  contractTermsFor,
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
import {
  customerFromLead,
  matchCustomerForLead,
  servicePointFromLead,
} from "./lead-to-customer";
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
  const data = useSharedCustomers(query.data);
  return { ...query, data };
}

export function useCrmServicePoints() {
  const query = useCrmServicePointsQuery();
  const data = useSharedServicePoints(query.data);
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
export type ConversionResult = {
  opp: Opportunity;
  customer: Customer;
  /** `true` when the customer was created now; `false` when it already existed. */
  createdCustomer: boolean;
  /** The first site, created from the lead's address and map pin; `null` without a valid pin. */
  servicePoint: ServicePoint | null;
};

/**
 * The customer, contacts and first site for a lead: the existing customer of
 * the same name, or a new one built from the lead (docs/product/crm.md
 * section 2). Shared with Field Service through `@/features/customers`.
 */
function ensureCustomerForLead(lead: Lead) {
  const existing = matchCustomerForLead(lead, currentCustomers());
  if (existing) {
    return { customer: existing, createdCustomer: false, servicePoint: null };
  }
  const customer = createCustomer(customerFromLead(lead));
  const site = servicePointFromLead(lead, customer);
  return {
    customer,
    createdCustomer: true,
    servicePoint: site ? createServicePoint(site) : null,
  };
}

/**
 * Lead to opportunity in one step: the customer (new or matched), its
 * contacts and first site, then the opportunity on that customer. Nothing on
 * the lead has to be typed again.
 */
export function convertLead(lead: Lead): ConversionResult {
  const { customer, createdCustomer, servicePoint } =
    ensureCustomerForLead(lead);
  const opp = add(
    "opportunities",
    opportunityFromLead(
      lead,
      currentCustomers(),
      {
        id: newId("opp"),
        number: nextNumber(
          "OPP-",
          current("opportunities").map((o) => o.number),
        ),
      },
      now(),
    ),
  );
  updateLead(lead.id, { status: "qualified", convertedOpportunityId: opp.id });
  return { opp, customer, createdCustomer, servicePoint };
}

/**
 * For a deal still on a prospect: make its customer from the lead it came
 * from (or from the deal itself when there is no lead) and link the deal.
 */
export function createCustomerForOpportunity(opp: Opportunity) {
  const lead = opp.leadId
    ? current("leads").find((l) => l.id === opp.leadId)
    : undefined;
  const result = lead
    ? ensureCustomerForLead({ ...lead, company: opp.accountName })
    : (() => {
        const existing = matchCustomerForLead(
          { company: opp.accountName },
          currentCustomers(),
        );
        if (existing) {
          return {
            customer: existing,
            createdCustomer: false,
            servicePoint: null,
          };
        }
        const customer = createCustomer({
          name: opp.accountName,
          industry: "",
          tier: "bronze",
          status: "active",
          flags: ["new_customer"],
          kamId: opp.ownerId,
          emirate: "Dubai",
          address: "",
          phone: "",
          email: "",
          trn: "",
          paymentTerms: "30 Days",
          creditLimit: 0,
          contacts: opp.contactName
            ? [
                {
                  name: opp.contactName,
                  title: "",
                  role: "decision-maker",
                  email: "",
                  phone: "",
                  isPrimary: true,
                },
              ]
            : [],
          billingEntities: [],
          passiveReason: null,
        });
        return { customer, createdCustomer: true, servicePoint: null };
      })();
  updateOpportunity(opp.id, {
    customerId: result.customer.id,
    accountName: result.customer.name,
  });
  return result;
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
/** The lead a quote's deal came from, if any. */
function leadOfQuote(quote: Pick<Quote, "opportunityId">) {
  const opp = current("opportunities").find(
    (o) => o.id === quote.opportunityId,
  );
  return opp?.leadId
    ? current("leads").find((l) => l.id === opp.leadId)
    : undefined;
}

/**
 * The contract term a quote converts with: the lead's expected start and
 * contract length when the deal came from a lead, else today for 12 months.
 */
export function contractTermsForQuote(quote: Pick<Quote, "opportunityId">) {
  return contractTermsFor(leadOfQuote(quote));
}

/**
 * Approved quote → draft contract in one step: lines (with yearly caps),
 * payment terms, revenue type, owner and notes come from the quote; the term
 * from the lead unless adjusted. The quote becomes converted.
 */
export function convertQuoteToContract(
  quote: Quote,
  terms: ContractTerms = contractTermsForQuote(quote),
) {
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
      terms,
      itemKg,
    ),
  );
  updateQuote(quote.id, { status: "converted" });
  return contract;
}

/** A draft contract's term, payment terms and notes, before it is signed. */
export function updateContractTerms(
  contract: Contract,
  changes: {
    terms: ContractTerms;
    paymentTerms: Contract["paymentTerms"];
    notes: string;
  },
) {
  updateContract(contract.id, {
    startDate: changes.terms.startDate,
    endDate: contractEndDate(changes.terms),
    paymentTerms: changes.paymentTerms,
    notes: changes.notes,
  });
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
  // A renewal going live retires the original first, so its lines hand over
  // to the renewal's instead of being stopped after them.
  if (status === "active" && contract.renewedFromId) {
    const original = current("contracts").find(
      (c) => c.id === contract.renewedFromId,
    );
    if (original) {
      updateContract(original.id, {
        status: "expired",
        lines: original.lines.map((l) => ({ ...l, active: false })),
      });
      syncContractServiceLines(original, "expired");
    }
  }
  updateContract(contract.id, changes);
  // Field Service schedules what is in force (docs/product/crm.md section 5).
  if (status === "signed" || status === "active") {
    syncContractServiceLines(contract, "active");
  } else if (
    status === "terminated" ||
    status === "expired" ||
    status === "cancelled"
  ) {
    syncContractServiceLines(contract, "expired");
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
  // Service stops until the new version is signed or activated.
  syncContractServiceLines(contract, "expired");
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

// Customers and service points are shared with Field Service: one record,
// one store (src/features/customers).
export {
  type CustomerInput,
  createCustomer,
  createServicePoint,
  type ServicePointInput,
  setCustomerPassive,
  updateCustomer,
  updateServicePoint,
} from "@/features/customers";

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
