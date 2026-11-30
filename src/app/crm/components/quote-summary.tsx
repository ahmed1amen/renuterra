"use client";

import { CircleCheck, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { lineEstimate, valueByRevenueType } from "@/features/crm";
import type { PricedLine, RevenueType } from "@/mocks";
import { formatAed } from "../utils";
import { REVENUE_TYPE } from "./crm-meta";
import type { CrmLookups } from "./lookups";
import { type DraftIssue, issueText } from "./quote-draft";

/** Monthly estimate and its parts, from the lines (section 4). */
export function useQuoteFigures(
  lines: PricedLine[],
  revenueType: RevenueType,
  yearlyFee: number | null,
  lookups: CrmLookups,
) {
  return useMemo(() => {
    const totals = lines.reduce(
      (sum, line) => {
        const e = lineEstimate(line, lookups.item(line.serviceItemId));
        return {
          collection: sum.collection + e.collection,
          disposal: sum.disposal + e.disposal,
          rental: sum.rental + e.rental,
          rebate: sum.rebate + e.rebate,
          monthly: sum.monthly + e.monthly,
        };
      },
      { collection: 0, disposal: 0, rental: 0, rebate: 0, monthly: 0 },
    );
    return {
      ...totals,
      value: valueByRevenueType(revenueType, totals.monthly, yearlyFee),
    };
  }, [lines, revenueType, yearlyFee, lookups]);
}

const VALUE_RULE: Record<RevenueType, string> = {
  mrr: "Monthly estimate × 12",
  "yearly-subscription": "Yearly fee + monthly estimate × 12",
  ser: "Yearly fee (lump sum)",
  "one-time": "Monthly estimate × 1",
};

/** Summary card: monthly estimate, rental, rebate and the value by revenue type. */
export function QuoteSummary({
  lines,
  revenueType,
  yearlyFee,
  lookups,
}: {
  lines: PricedLine[];
  revenueType: RevenueType;
  yearlyFee: number | null;
  lookups: CrmLookups;
}) {
  const f = useQuoteFigures(lines, revenueType, yearlyFee, lookups);
  const hasFee = revenueType === "yearly-subscription" || revenueType === "ser";
  return (
    <Card>
      <CardHeader>
        <CardTitle>Summary</CardTitle>
        <CardDescription>
          {lines.length} line{lines.length === 1 ? "" : "s"} ·{" "}
          {REVENUE_TYPE[revenueType].label}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <Row label="Collection" value={f.collection} />
        <Row label="Disposal" value={f.disposal} />
        <Row label="Rental" value={f.rental} />
        <Separator />
        <Row label="Monthly estimate" value={f.monthly} strong />
        {hasFee ? <Row label="Yearly fee" value={yearlyFee ?? 0} /> : null}
        <Row
          label="Rebate credited per month"
          value={f.rebate}
          hint="Shown separately, not netted off the value"
        />
        <Separator />
        <div className="flex items-end justify-between gap-3 pt-1">
          <div>
            <p className="font-medium">Total value</p>
            <p className="text-muted-foreground text-xs">
              {VALUE_RULE[revenueType]}
            </p>
          </div>
          <p className="font-mono text-xl font-bold tabular-nums">
            {formatAed(f.value)}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function Row({
  label,
  value,
  strong = false,
  hint,
}: {
  label: string;
  value: number;
  strong?: boolean;
  hint?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className={strong ? "font-medium" : "text-muted-foreground"}>
          {label}
        </p>
        {hint ? <p className="text-muted-foreground text-xs">{hint}</p> : null}
      </div>
      <p
        className={
          strong
            ? "font-mono font-semibold tabular-nums"
            : "font-mono tabular-nums"
        }
      >
        {formatAed(value)}
      </p>
    </div>
  );
}

/** The blockers to sending, or a green light. */
export function QuoteIssuesCard({
  issues,
  lines,
  lookups,
  description = "A draft can be saved with these; sending needs none.",
}: {
  issues: DraftIssue[];
  lines: PricedLine[];
  lookups: CrmLookups;
  description?: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Ready to send?</CardTitle>
        <CardDescription>
          {issues.length ? description : "No blockers: the quote can be sent."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {issues.length ? (
          <ul className="space-y-2 text-sm">
            {issues.map((issue, n) => {
              const { text, href } = issueText(issue, lines, lookups);
              return (
                // biome-ignore lint/suspicious/noArrayIndexKey: issues have no id
                <li key={n} className="flex gap-2">
                  <TriangleAlert
                    className="text-warning mt-0.5 size-4 shrink-0"
                    aria-hidden
                  />
                  <span>
                    {text}
                    {href ? (
                      <>
                        {" "}
                        <Link
                          href={href}
                          className="text-info whitespace-nowrap hover:underline"
                        >
                          Open customer
                        </Link>
                      </>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-success flex items-center gap-2 text-sm">
            <CircleCheck className="size-4" aria-hidden />
            All checks pass.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
