/**
 * Contract lifecycle (docs/product/crm.md section 5): expiry and automatic
 * termination, renewals, new versions, termination and renewal reminders.
 */
import type {
  Contract,
  ContractLine,
  ContractStatus,
  Customer,
  Lead,
  PricedLine,
  Quote,
  ServiceItem,
} from "@/mocks";
import { addDays, addMonths, daysBetween, TODAY } from "./dates";
import { contractBaseNumber } from "./numbering";
import { quantityIn } from "./quote-math";

export const IN_FORCE: ContractStatus[] = ["signed", "active"];

export function isInForce(status: ContractStatus) {
  return IN_FORCE.includes(status);
}

/**
 * A line is in service (what Field Service schedules) only while it is active
 * and its contract is in force today: an expired contract's lines stop even
 * if nobody switched them off.
 */
export function lineInService(
  line: Pick<ContractLine, "active">,
  status: ContractStatus,
) {
  return line.active && isInForce(status);
}

/**
 * The status a contract is at on `today`: signed or active past its end date
 * is expired; expired for more than 30 days with no renewal is terminated.
 */
export function contractStatusOn(
  contract: Contract,
  all: Contract[],
  today = TODAY,
): ContractStatus {
  const ended = contract.endDate < today;
  if (isInForce(contract.status) && ended) {
    return daysBetween(contract.endDate, today) > 30 &&
      !renewalOf(contract, all)
      ? "terminated"
      : "expired";
  }
  if (contract.status === "expired" && !renewalOf(contract, all)) {
    if (daysBetween(contract.endDate, today) > 30) return "terminated";
  }
  return contract.status;
}

/** The newest renewal of a contract that isn't cancelled. */
export function renewalOf(contract: Contract, all: Contract[]) {
  return all
    .filter((c) => c.renewedFromId === contract.id && c.status !== "cancelled")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
}

export function daysToEnd(contract: Contract, today = TODAY) {
  return daysBetween(today, contract.endDate);
}

/**
 * Why a contract can't be renewed, or `null` when it can: active or expired,
 * within 30 days of the end (or after it), one draft renewal at a time.
 */
export function renewBlocker(
  contract: Contract,
  status: ContractStatus,
  all: Contract[],
  today = TODAY,
) {
  if (status !== "active" && status !== "expired") {
    return "Only active or expired contracts can be renewed.";
  }
  if (daysToEnd(contract, today) > 30) {
    return "Renewal opens 30 days before the end date.";
  }
  const existing = renewalOf(contract, all);
  if (existing) return `Already renewed as ${existing.number}.`;
  return null;
}

function cloneLines(contract: Contract, prefix: string) {
  return contract.lines.map((line, i) => ({
    ...line,
    id: `${prefix}_l${i + 1}`,
    active: false,
  }));
}

/** Draft renewal: starts the day after the end, same duration, lines copied. */
export function renewContract(
  contract: Contract,
  all: Contract[],
  id: string,
  at: string,
): Contract {
  const base = contractBaseNumber(contract.number);
  const n = all.filter((c) => c.number.startsWith(`${base}-R`)).length + 1;
  const start = addDays(contract.endDate, 1);
  const length = daysBetween(contract.startDate, contract.endDate);
  return {
    ...contract,
    id,
    number: `${base}-R${n}`,
    status: "draft",
    startDate: start,
    endDate: addDays(start, length),
    lines: cloneLines(contract, id),
    version: 1,
    renewedFromId: contract.id,
    noRenewal: null,
    signedAt: null,
    terminatedAt: null,
    quoteId: null,
    createdAt: at,
    notes: `Renewal of ${contract.number}.`,
  };
}

/**
 * Amendment: a new draft version with every line copied (rebate, rental and
 * caps included; the old clone dropped them). The original is superseded
 * when this is called; the caller saves both.
 */
export function newContractVersion(
  contract: Contract,
  all: Contract[],
  id: string,
  at: string,
): Contract {
  const parentId = contract.parentContractId ?? contract.id;
  const family = all.filter(
    (c) => c.id === parentId || c.parentContractId === parentId,
  );
  const version =
    Math.max(...family.map((c) => c.version), contract.version) + 1;
  return {
    ...contract,
    id,
    number: `${contractBaseNumber(contract.number)}-v${version}`,
    status: "draft",
    version,
    parentContractId: parentId,
    lines: cloneLines(contract, id),
    signedAt: null,
    terminatedAt: null,
    createdAt: at,
    notes: `Amends ${contract.number}.`,
  };
}

/** The term a contract starts with: when it starts and how many months it runs. */
export type ContractTerms = {
  startDate: string;
  months: number;
};

/**
 * The term from what was agreed on the lead, so it isn't typed again: its
 * expected start (if still ahead, else today) and contract length (else 12
 * months). docs/product/crm.md section 5.
 */
export function contractTermsFor(
  lead: Pick<Lead, "expectedStartDate" | "contractMonths"> | undefined,
  today = TODAY,
): ContractTerms {
  const start = lead?.expectedStartDate;
  return {
    startDate: start && start >= today ? start : today,
    months:
      lead?.contractMonths && lead.contractMonths > 0
        ? lead.contractMonths
        : 12,
  };
}

/** Last day of a term: `months` from the start, less a day. */
export function contractEndDate(terms: ContractTerms) {
  return addDays(addMonths(terms.startDate, terms.months), -1);
}

/**
 * Yearly caps for a yearly subscription line: a year of its planned
 * collections and disposal quantity (tracking only, section 5). Other
 * revenue types carry no caps.
 */
export function yearlyCaps(
  line: PricedLine,
  revenueType: Quote["revenueType"],
  item: Pick<ServiceItem, "estKgPerUnit"> | undefined,
) {
  if (revenueType !== "yearly-subscription") {
    return { collectionCap: null, disposalCap: null };
  }
  const collection = quantityIn(line.collectionUom, line, item) * 12;
  const disposal = quantityIn(line.disposalUom, line, item) * 12;
  return {
    collectionCap: collection ? Math.round(collection * 100) / 100 : null,
    disposalCap:
      line.disposalFee > 0 && disposal
        ? Math.round(disposal * 100) / 100
        : null,
  };
}

/**
 * A draft contract from an approved quote: lines copied with their yearly
 * caps, the quote's notes kept, and the term given (usually from the lead
 * via `contractTermsFor`).
 */
export function contractFromQuote(
  quote: Quote,
  customerId: string,
  ids: { id: string; number: string },
  value: number,
  at: string,
  terms: ContractTerms = { startDate: at.slice(0, 10), months: 12 },
  itemOf: (id: string) => Pick<ServiceItem, "estKgPerUnit"> | undefined = () =>
    undefined,
): Contract {
  return {
    id: ids.id,
    number: ids.number,
    quoteId: quote.id,
    opportunityId: quote.opportunityId,
    customerId,
    ownerId: quote.ownerId,
    entity: quote.entity,
    status: "draft",
    startDate: terms.startDate,
    endDate: contractEndDate(terms),
    value,
    revenueType: quote.revenueType,
    yearlyFee: quote.yearlyFee,
    paymentTerms: quote.paymentTerms,
    lines: quote.lines.map((line: PricedLine, i) => ({
      ...line,
      id: `${ids.id}_l${i + 1}`,
      active: false,
      ...yearlyCaps(line, quote.revenueType, itemOf(line.serviceItemId)),
    })),
    version: 1,
    parentContractId: null,
    renewedFromId: null,
    noRenewal: null,
    signedAt: null,
    terminatedAt: null,
    createdAt: at,
    notes: quote.notes ? `From ${quote.number}: ${quote.notes}` : "",
  };
}

export function canTerminate(status: ContractStatus) {
  return status === "signed" || status === "active" || status === "expired";
}

export type ReminderKind = "expiring" | "ended";

export type RenewalReminder = {
  kind: ReminderKind;
  contract: Contract;
  status: ContractStatus;
  days: number;
};

/**
 * Renewal reminders for account managers: in force and ending within 30 days,
 * or ended in the last 365 days, not renewed. No-renewal contracts and
 * passive customers are left out.
 */
export function renewalReminders(
  contracts: Contract[],
  customers: Customer[],
  today = TODAY,
): RenewalReminder[] {
  const passive = new Set(
    customers.filter((c) => c.status === "passive").map((c) => c.id),
  );
  const out: RenewalReminder[] = [];
  for (const contract of contracts) {
    if (contract.noRenewal || passive.has(contract.customerId)) continue;
    const renewal = renewalOf(contract, contracts);
    if (renewal && renewal.status !== "draft") continue;
    const status = contractStatusOn(contract, contracts, today);
    const days = daysToEnd(contract, today);
    if (isInForce(status) && days >= 0 && days <= 30) {
      out.push({ kind: "expiring", contract, status, days });
    } else if (
      (status === "expired" || status === "terminated") &&
      days < 0 &&
      days >= -365 &&
      contract.status !== "superseded"
    ) {
      out.push({ kind: "ended", contract, status, days });
    }
  }
  return out.sort((a, b) => a.days - b.days);
}
