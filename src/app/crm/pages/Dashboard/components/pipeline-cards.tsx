"use client";

import { LEAD_SOURCE, STAGE } from "@/app/crm/components";
import { formatAedShort, formatCount, formatMonth } from "@/app/crm/utils";
import { BarList, Columns } from "@/components/shared";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { dashboardMetrics } from "@/features/crm";

type Metrics = ReturnType<typeof dashboardMetrics>;

/** AED in thousands, one decimal under 10K, for the column charts. */
function thousands(value: number) {
  const k = value / 1000;
  return k < 10 ? Math.round(k * 10) / 10 : Math.round(k);
}

export function FunnelCard({ funnel }: { funnel: Metrics["funnel"] }) {
  const open = funnel.filter((f) => f.stage !== "won" && f.stage !== "lost");
  const openCount = open.reduce((n, f) => n + f.count, 0);
  const openValue = open.reduce((n, f) => n + f.value, 0);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Pipeline by stage</CardTitle>
        <CardDescription>
          {formatCount(openCount)} open deals worth {formatAedShort(openValue)}.
          Open stages show every open deal; won and lost count in the period.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <BarList
          empty="No deals yet."
          rows={
            funnel.some((f) => f.count > 0)
              ? funnel.map((f) => ({
                  key: f.stage,
                  label: STAGE[f.stage].label,
                  tag: formatAedShort(f.value),
                  value: f.count,
                }))
              : []
          }
        />
      </CardContent>
    </Card>
  );
}

export function ExpectedRevenueCard({
  expected,
}: {
  expected: Metrics["expected"];
}) {
  const total = expected.reduce((n, e) => n + e.value, 0);
  const weighted = expected.reduce((n, e) => n + e.weighted, 0);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Expected revenue by close month</CardTitle>
        <CardDescription>
          Open deals by expected close date, next 6 months:{" "}
          {formatAedShort(total)}, or {formatAedShort(weighted)} weighted by
          probability. Columns in AED thousands.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Columns
          unit="K"
          max={Math.max(1, ...expected.map((e) => thousands(e.value)))}
          height={140}
          rows={expected.map((e) => ({
            key: e.month,
            label: formatMonth(e.month),
            value: thousands(e.value),
            note: `weighted ${formatAedShort(e.weighted)}`,
          }))}
        />
      </CardContent>
    </Card>
  );
}

export function LeadSourcesCard({
  sources,
  periodText,
}: {
  sources: Metrics["sources"];
  periodText: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Lead sources</CardTitle>
        <CardDescription>
          Leads created {periodText}, by source.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <BarList
          empty="No leads in this period."
          rows={sources.map((s) => ({
            key: s.source,
            label: LEAD_SOURCE[s.source],
            value: s.count,
          }))}
        />
      </CardContent>
    </Card>
  );
}
