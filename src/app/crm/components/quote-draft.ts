import {
  addDays,
  type QuoteInput,
  type QuoteIssue,
  quoteIssues,
  SITE_LOCATION_ISSUE,
  suggestedItemFor,
  TODAY,
  visitsPerMonth,
} from "@/features/crm";
import type {
  BillingUom,
  CountUnit,
  Customer,
  Lead,
  PaymentTerms,
  PricedLine,
  Quote,
} from "@/mocks";
import { PAYMENT_TERMS } from "./crm-meta";
import type { CrmLookups } from "./lookups";

/** A quote being built or edited: everything but its number and stamps. */
export type QuoteDraft = Omit<QuoteInput, "status">;

const DEFAULT_TERMS: PaymentTerms = "30 Days";

/** The customer's own payment terms when they are one we quote, else 30 days. */
export function termsOf(customer: Customer | undefined): PaymentTerms {
  const terms = customer?.paymentTerms as PaymentTerms | undefined;
  return terms && PAYMENT_TERMS.includes(terms) ? terms : DEFAULT_TERMS;
}

/** Valid until defaults to 30 days from today. */
export const DEFAULT_VALID_UNTIL = addDays(TODAY, 30);

/**
 * The collection billing unit follows the item's count unit
 * (docs/product/crm.md section 4): lifts, bags, boxes and drums bill per unit.
 * Logistics moves (counted as containers) also bill per unit.
 */
export function collectionUomFor(countUnit: CountUnit): BillingUom {
  switch (countUnit) {
    case "trip":
      return "trip";
    case "litre":
      return "litre";
    case "kg":
      return "kg";
    default:
      return "unit";
  }
}

let lineSeq = 1;

export function blankLine(servicePointId = ""): PricedLine {
  return {
    id: `ql_draft_${Date.now().toString(36)}_${lineSeq++}`,
    servicePointId,
    serviceItemId: "",
    collectionFee: 0,
    collectionUom: "unit",
    disposalFee: 0,
    disposalUom: "ton",
    frequency: "weekly",
    days: ["mon"],
    visitsPerMonth: 4,
    window: "AM",
    quantity: 1,
    moq: 0,
    rebatePerTon: 0,
    rentalCharge: 0,
    ownership: "renuterra",
  };
}

/**
 * Quote lines from a lead's needs: one per waste stream, at the given site,
 * on the item usually sold for that stream, with the lead's frequency. Prices
 * are left for the salesperson (docs/product/crm.md section 2).
 */
export function linesFromLead(
  lead: Lead,
  servicePointId: string,
  lookups: Pick<CrmLookups, "items" | "servicePoints">,
): PricedLine[] {
  return lead.streams.map((stream) => {
    const item = suggestedItemFor(stream, lookups.items, lookups.servicePoints);
    const line = blankLine(servicePointId);
    const frequency = lead.frequency ?? line.frequency;
    return {
      ...line,
      serviceItemId: item?.id ?? "",
      collectionUom: item
        ? collectionUomFor(item.countUnit)
        : line.collectionUom,
      frequency,
      days: frequency === "weekly" ? line.days : [],
    };
  });
}

/** The editable part of a saved quote. */
export function draftOf(quote: Quote): QuoteDraft {
  const { id, number, status, createdAt, updatedAt, ...draft } = quote;
  return draft;
}

/** Price engine prefilled with the line's item, site, quantity and visits. */
export function priceItHref(line: PricedLine) {
  const params = new URLSearchParams({
    item: line.serviceItemId,
    sp: line.servicePointId,
    qty: String(line.quantity),
    visits: String(Math.round(visitsPerMonth(line))),
  });
  return `/crm/price-engine?${params.toString()}`;
}

const DAY_SHORT: Record<string, string> = {
  mon: "Mon",
  tue: "Tue",
  wed: "Wed",
  thu: "Thu",
  fri: "Fri",
  sat: "Sat",
  sun: "Sun",
};

/** "Daily", "Weekly: Mon, Thu", "Monthly: 4 visits", "On call". */
export function describeFrequency(
  line: Pick<PricedLine, "frequency" | "days" | "visitsPerMonth">,
) {
  switch (line.frequency) {
    case "daily":
      return "Daily";
    case "weekly":
      return line.days.length
        ? `Weekly: ${line.days.map((d) => DAY_SHORT[d]).join(", ")}`
        : "Weekly: no days";
    case "monthly":
      return `Monthly: ${line.visitsPerMonth} visit${line.visitsPerMonth === 1 ? "" : "s"}`;
    case "on-call":
      return "On call";
  }
}

/** What blocks sending: the spec's `quoteIssues` plus a customer and an item per line. */
export type DraftIssue =
  | QuoteIssue
  | { kind: "no-customer" }
  | { kind: "no-item"; lineId: string };

export function draftIssues(
  draft: Pick<
    QuoteDraft,
    "customerId" | "lines" | "validUntil" | "revenueType" | "yearlyFee"
  >,
  lookups: CrmLookups,
): DraftIssue[] {
  const issues: DraftIssue[] = [];
  if (!draft.customerId) issues.push({ kind: "no-customer" });
  issues.push(...quoteIssues(draft, lookups.servicePoint));
  for (const line of draft.lines) {
    if (!line.serviceItemId) issues.push({ kind: "no-item", lineId: line.id });
  }
  return issues;
}

/** Plain-language text for an issue, with a link to where it gets fixed. */
export function issueText(
  issue: DraftIssue,
  lines: PricedLine[],
  lookups: CrmLookups,
): { text: string; href?: string } {
  const lineNo = (id: string) => lines.findIndex((l) => l.id === id) + 1;
  switch (issue.kind) {
    case "no-customer":
      return { text: "Pick the customer the quote is for." };
    case "no-lines":
      return { text: "Add at least one line." };
    case "no-valid-until":
      return { text: "Set a valid-until date." };
    case "yearly-fee-required":
      return {
        text: "Yearly subscription and SER quotes need a yearly fee above 0.",
      };
    case "no-service-point":
      return { text: `Line ${lineNo(issue.lineId)}: pick a service point.` };
    case "no-item":
      return { text: `Line ${lineNo(issue.lineId)}: pick a service item.` };
    case "site-location": {
      const sp = lookups.servicePoint(issue.servicePointId);
      return {
        text: `Line ${lineNo(issue.lineId)}, ${sp?.name ?? "site"}: ${SITE_LOCATION_ISSUE[issue.issue]}. Fix the map pin on the service point.`,
        href: sp ? `/crm/customers/${sp.customerId}` : undefined,
      };
    }
  }
}
