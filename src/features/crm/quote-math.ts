/**
 * Quote and contract line maths (docs/product/crm.md section 4): visits per
 * month, quantities in each billing unit, the monthly estimate with MOQ and
 * rental, and the deal value by revenue type.
 */
import type {
  BillingUom,
  PricedLine,
  RevenueType,
  ServiceItem,
  ServicePoint,
} from "@/mocks";
import { checkSiteLocation, type SiteLocationIssue } from "./customer-rules";

/** Visits a line is due per month; on-call lines are not estimated. */
export function visitsPerMonth(
  line: Pick<PricedLine, "frequency" | "days" | "visitsPerMonth">,
) {
  switch (line.frequency) {
    case "daily":
      return 30;
    case "weekly":
      return (line.days.length * 52) / 12;
    case "monthly":
      return line.visitsPerMonth;
    case "on-call":
      return 0;
  }
}

/** Monthly quantity of a line in a billing unit. */
export function quantityIn(
  uom: BillingUom,
  line: PricedLine,
  item: Pick<ServiceItem, "estKgPerUnit"> | undefined,
) {
  const units = visitsPerMonth(line) * line.quantity;
  const kgPerUnit = item?.estKgPerUnit ?? 0;
  switch (uom) {
    case "ton":
      return (units * kgPerUnit) / 1000;
    case "kg":
      return units * kgPerUnit;
    case "month":
      return 1;
    default:
      return units;
  }
}

export type LineEstimate = {
  visits: number;
  collectionQty: number;
  disposalQty: number;
  /** Quantity billed: at least the MOQ when the fee is above 0. */
  collectionBilled: number;
  disposalBilled: number;
  collection: number;
  disposal: number;
  rental: number;
  /** Rebate credited back per month, AED (shown, not netted off the value). */
  rebate: number;
  monthly: number;
};

export function lineEstimate(
  line: PricedLine,
  item: Pick<ServiceItem, "estKgPerUnit"> | undefined,
): LineEstimate {
  const collectionQty = quantityIn(line.collectionUom, line, item);
  const disposalQty = quantityIn(line.disposalUom, line, item);
  const collectionBilled =
    line.collectionFee > 0 ? Math.max(collectionQty, line.moq) : 0;
  const disposalBilled =
    line.disposalFee > 0 ? Math.max(disposalQty, line.moq) : 0;
  const collection = line.collectionFee * collectionBilled;
  const disposal = line.disposalFee * disposalBilled;
  const tons = quantityIn("ton", line, item);
  return {
    visits: visitsPerMonth(line),
    collectionQty,
    disposalQty,
    collectionBilled,
    disposalBilled,
    collection,
    disposal,
    rental: line.rentalCharge,
    rebate: line.rebatePerTon * tons,
    monthly: collection + disposal + line.rentalCharge,
  };
}

/** Sum of the lines' monthly estimates. */
export function monthlyEstimate(
  lines: PricedLine[],
  itemOf: (id: string) => Pick<ServiceItem, "estKgPerUnit"> | undefined,
) {
  return lines.reduce(
    (sum, line) => sum + lineEstimate(line, itemOf(line.serviceItemId)).monthly,
    0,
  );
}

/** Deal value from the monthly estimate (docs/product/crm.md section 4). */
export function valueByRevenueType(
  revenueType: RevenueType,
  monthly: number,
  yearlyFee: number | null,
) {
  switch (revenueType) {
    case "mrr":
      return monthly * 12;
    case "yearly-subscription":
      return (yearlyFee ?? 0) + monthly * 12;
    case "ser":
      return yearlyFee ?? 0;
    case "one-time":
      return monthly;
  }
}

/** Monthly recurring revenue a deal brings: value / 12 for MRR, else 0. */
export function monthlyRecurring(revenueType: RevenueType, value: number) {
  return revenueType === "mrr" || revenueType === "yearly-subscription"
    ? value / 12
    : 0;
}

export type QuoteIssue =
  | { kind: "no-lines" }
  | { kind: "no-valid-until" }
  | { kind: "yearly-fee-required" }
  | { kind: "no-service-point"; lineId: string }
  | {
      kind: "site-location";
      lineId: string;
      servicePointId: string;
      issue: SiteLocationIssue;
    };

/** What blocks saving (beyond draft) or converting a quote. */
export function quoteIssues(
  quote: {
    lines: PricedLine[];
    validUntil: string;
    revenueType: RevenueType;
    yearlyFee: number | null;
  },
  servicePointOf: (id: string) => ServicePoint | undefined,
): QuoteIssue[] {
  const issues: QuoteIssue[] = [];
  if (!quote.lines.length) issues.push({ kind: "no-lines" });
  if (!quote.validUntil) issues.push({ kind: "no-valid-until" });
  if (
    (quote.revenueType === "yearly-subscription" ||
      quote.revenueType === "ser") &&
    !(quote.yearlyFee && quote.yearlyFee > 0)
  ) {
    issues.push({ kind: "yearly-fee-required" });
  }
  for (const line of quote.lines) {
    const sp = servicePointOf(line.servicePointId);
    if (!sp) {
      issues.push({ kind: "no-service-point", lineId: line.id });
      continue;
    }
    const issue = checkSiteLocation(sp.lat, sp.lng);
    if (issue) {
      issues.push({
        kind: "site-location",
        lineId: line.id,
        servicePointId: sp.id,
        issue,
      });
    }
  }
  return issues;
}
