/**
 * Contract lifecycle (docs/product/crm.md section 5): expiry and automatic
 * termination, renewals, new versions, termination and renewal reminders.
 */
import type {
  Contract,
  ContractLine,
  ContractStatus,
  Customer,
  PricedLine,
  Quote,
} from "@/mocks";
import { addDays, addMonths, daysBetween, TODAY } from "./dates";
import { contractBaseNumber } from "./numbering";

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

/** A draft contract from an approved quote: 12 months from today, lines copied. */
export function contractFromQuote(
  quote: Quote,
  customerId: string,
  ids: { id: string; number: string },
  value: number,
  at: string,
): Contract {
  const start = at.slice(0, 10);
  return {
    id: ids.id,
    number: ids.number,
    quoteId: quote.id,
    opportunityId: quote.opportunityId,
    customerId,
    ownerId: quote.ownerId,
    entity: quote.entity,
    status: "draft",
    startDate: start,
    endDate: addDays(addMonths(start, 12), -1),
    value,
    revenueType: quote.revenueType,
    yearlyFee: quote.yearlyFee,
    paymentTerms: quote.paymentTerms,
    lines: quote.lines.map((line: PricedLine, i) => ({
      ...line,
      id: `${ids.id}_l${i + 1}`,
      active: false,
      collectionCap: null,
      disposalCap: null,
    })),
    version: 1,
    parentContractId: null,
    renewedFromId: null,
    noRenewal: null,
    signedAt: null,
    terminatedAt: null,
    createdAt: at,
    notes: "",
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
