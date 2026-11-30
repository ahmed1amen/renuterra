"use client";

import { ChartNoAxesColumn } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { SALES_USERS } from "@/app/crm/components";
import { formatAedShort, formatCount, formatPct } from "@/app/crm/utils";
import {
  ChoiceChips,
  EmptyState,
  ErrorState,
  KpiCard,
  PageHeader,
} from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { Skeleton } from "@/components/ui/skeleton";
import {
  achievers,
  dashboardMetrics,
  PERIOD_LABEL,
  type Period,
  targetProgress,
} from "@/features/crm";
import {
  AchieversCard,
  ClosingSoonCard,
  ExpectedRevenueCard,
  FunnelCard,
  LeadSourcesCard,
  StaleDealsCard,
  TargetCard,
} from "./components";
import { useSalesData } from "./hooks";

const PERIODS = (Object.keys(PERIOD_LABEL) as Period[]).map((id) => ({
  id,
  label: PERIOD_LABEL[id],
}));

const ALL = "all";
const OWNER_OPTIONS: ComboboxOption[] = [
  { value: ALL, label: "All owners" },
  ...SALES_USERS.map((u) => ({ value: u.id, label: u.name })),
];

/**
 * The sales dashboard (docs/product/crm.md section 8): pipeline, forecast,
 * won revenue and targets for a period and an owner. Won deals count on
 * their won date, lost on their last update, open ones on their created
 * date; open pipeline and forecast always cover every open deal.
 */
export default function Dashboard() {
  const [period, setPeriod] = useState<Period>("month");
  const [owner, setOwner] = useState(ALL);
  const ownerId = owner === ALL ? null : owner;
  const data = useSalesData();

  const model = useMemo(() => {
    if (!data.deals || !data.leads || !data.quotes || !data.targets)
      return null;
    return {
      metrics: dashboardMetrics(data.deals, data.leads, data.quotes, {
        period,
        ownerId,
      }),
      progress: targetProgress(data.deals, data.targets, ownerId),
      achievers: achievers(data.deals, period),
      empty: data.deals.length === 0 && data.leads.length === 0,
    };
  }, [data.deals, data.leads, data.quotes, data.targets, period, ownerId]);

  const m = model?.metrics;
  const periodText = PERIOD_LABEL[period].toLowerCase();
  const created = period === "all" ? "All time" : `Created ${periodText}`;
  const who = ownerId
    ? (SALES_USERS.find((u) => u.id === ownerId)?.name ?? "this owner")
    : "the team";

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "CRM" }]}
        title="Sales dashboard"
        description="Pipeline, forecast, won revenue and targets for the period and owner you pick."
        actions={
          <div className="flex items-center gap-3">
            <ChoiceChips
              label="Period"
              options={PERIODS}
              value={period}
              onChange={setPeriod}
            />
            <Combobox
              size="sm"
              className="w-52"
              aria-label="Owner"
              options={OWNER_OPTIONS}
              value={owner}
              onValueChange={(v) => setOwner(v || ALL)}
            />
          </div>
        }
      />

      {data.error && !model ? (
        <Card>
          <CardContent>
            <ErrorState error={data.error} onRetry={data.refetch} />
          </CardContent>
        </Card>
      ) : model?.empty ? (
        <Card>
          <CardContent>
            <EmptyState
              icon={ChartNoAxesColumn}
              title="No sales activity yet"
              description="The dashboard fills in as leads come in and turn into deals."
              action={
                <Button
                  size="sm"
                  nativeButton={false}
                  render={<Link href="/crm/leads" />}
                >
                  Go to leads
                </Button>
              }
            />
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-4 gap-4">
            <KpiCard
              label="Leads"
              value={m ? formatCount(m.leads) : undefined}
              hint={created}
              href="/crm/leads"
            />
            <KpiCard
              label="Quotes"
              value={m ? formatCount(m.quotes) : undefined}
              hint={created}
              href="/crm/quotes"
            />
            <KpiCard
              label="Open pipeline"
              value={m ? formatAedShort(m.openPipeline) : undefined}
              hint={m ? `${formatCount(m.openCount)} open deals` : undefined}
              href="/crm/opportunities"
            />
            <KpiCard
              label="Weighted forecast"
              value={m ? formatAedShort(m.weightedForecast) : undefined}
              hint="Open value × close probability"
              href="/crm/opportunities"
            />
          </div>
          <div className="grid grid-cols-5 gap-4">
            <KpiCard
              label="Won revenue"
              value={m ? formatAedShort(m.wonValue) : undefined}
              hint={
                m
                  ? `Win rate ${formatPct(m.winRate)} · ${m.wonCount} won, ${m.lostCount} lost`
                  : undefined
              }
              href="/crm/opportunities"
            />
            <KpiCard
              label="New MRR won"
              value={m ? formatAedShort(m.newMrr) : undefined}
              hint="Monthly value of won recurring deals"
              href="/crm/opportunities"
            />
            <KpiCard
              label="SER won"
              value={m ? formatAedShort(m.serWon) : undefined}
              hint="Single event and one-time deals"
              href="/crm/opportunities"
            />
            <KpiCard
              label="Conversion rate"
              value={m ? formatPct(m.conversionRate) : undefined}
              hint="Won deals / leads in the period"
              href="/crm/leads"
            />
            <KpiCard
              label="Average deal"
              value={
                m
                  ? m.avgDeal === null
                    ? "-"
                    : formatAedShort(m.avgDeal)
                  : undefined
              }
              hint="Won value / won deals"
              href="/crm/opportunities"
            />
          </div>

          {model && m ? (
            <>
              <div className="grid grid-cols-3 items-start gap-4">
                <FunnelCard funnel={m.funnel} />
                <ExpectedRevenueCard expected={m.expected} />
                <TargetCard progress={model.progress} who={who} />
              </div>
              <div className="grid grid-cols-2 items-start gap-4">
                <ClosingSoonCard deals={m.closingSoon} />
                <StaleDealsCard deals={m.stale} />
              </div>
              <div className="grid grid-cols-3 items-start gap-4">
                <LeadSourcesCard sources={m.sources} periodText={periodText} />
                <div className="col-span-2">
                  <AchieversCard
                    rows={model.achievers}
                    periodText={periodText}
                    ownerId={ownerId}
                  />
                </div>
              </div>
              <p className="text-muted-foreground text-xs">
                Built from leads, opportunities, quotes and contracts only; none
                of these figures need invoices. Billed revenue lives in
                Invoicing.
              </p>
            </>
          ) : (
            <output
              className="grid grid-cols-3 gap-4"
              aria-busy
              aria-label="Loading the dashboard"
            >
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <Skeleton key={n} className="h-64 w-full" />
              ))}
            </output>
          )}
        </div>
      )}
    </>
  );
}
