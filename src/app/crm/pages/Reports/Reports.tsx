"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo } from "react";
import { formatAedShort, formatCount, formatPct } from "@/app/crm/utils";
import { ErrorState, KpiCard, PageHeader } from "@/components/shared";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  dashboardMetrics,
  renewalReminders,
  targetProgress,
} from "@/features/crm";
import { KamTab, RenewalsTab, TargetsTab, TrackerTab } from "./components";
import { useReportData } from "./hooks";

const TABS = [
  { id: "tracker", label: "Pipeline tracker" },
  { id: "targets", label: "Targets" },
  { id: "kam", label: "Account managers" },
  { id: "renewals", label: "Renewals" },
] as const;
type Tab = (typeof TABS)[number]["id"];
const isTab = (value: string | null): value is Tab =>
  TABS.some((t) => t.id === value);

// `useSearchParams` needs a Suspense boundary for the route to prerender.
export default function Reports() {
  return (
    <Suspense fallback={null}>
      <ReportsBody />
    </Suspense>
  );
}

/**
 * Sales reports (docs/product/crm.md section 8): the pipeline tracker,
 * targets, account managers and renewal reminders. `?tab=` opens a tab, so
 * the dashboard can link straight to targets.
 */
function ReportsBody() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const raw = params.get("tab");
  const tab: Tab = isTab(raw) ? raw : "tracker";
  const setTab = (next: Tab) =>
    router.replace(next === "tracker" ? pathname : `${pathname}?tab=${next}`, {
      scroll: false,
    });

  const { data, error, refetch } = useReportData();

  const kpis = useMemo(() => {
    if (!data) return null;
    const year = dashboardMetrics(data.deals, data.leads, data.quotes, {
      period: "year",
      ownerId: null,
    });
    const progress = targetProgress(data.deals, data.targets, null);
    const reminders = renewalReminders(data.contracts, data.customers);
    return {
      year,
      progress,
      expiring: reminders.filter((r) => r.kind === "expiring").length,
      ended: reminders.filter((r) => r.kind === "ended").length,
      /** Ending within a week: the tile turns red. */
      urgent: reminders.filter((r) => r.kind === "expiring" && r.days <= 7)
        .length,
    };
  }, [data]);

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "CRM", href: "/crm" },
          { label: "Reports" },
        ]}
        title="Reports"
        description="How each salesperson is tracking, targets, account managers' books and contracts due for renewal."
      />

      {error && !data ? (
        <Card>
          <CardContent>
            <ErrorState error={error} onRetry={refetch} />
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-4 gap-4">
            <KpiCard
              label="Won this year"
              value={kpis ? formatAedShort(kpis.year.wonValue) : undefined}
              hint={
                kpis
                  ? `${formatCount(kpis.year.wonCount)} deals · win rate ${formatPct(kpis.year.winRate)}`
                  : undefined
              }
              onClick={() => setTab("tracker")}
              active={tab === "tracker"}
            />
            <KpiCard
              label="Year to date vs target"
              value={
                kpis
                  ? formatPct(
                      kpis.progress.yearTarget
                        ? kpis.progress.yearActual / kpis.progress.yearTarget
                        : null,
                    )
                  : undefined
              }
              hint={
                kpis
                  ? `${formatAedShort(kpis.progress.yearActual)} of ${formatAedShort(kpis.progress.yearTarget)}`
                  : undefined
              }
              onClick={() => setTab("targets")}
              active={tab === "targets"}
            />
            <KpiCard
              label="Open pipeline"
              value={kpis ? formatAedShort(kpis.year.openPipeline) : undefined}
              hint={
                kpis
                  ? `${formatCount(kpis.year.openCount)} open deals`
                  : undefined
              }
              href="/crm/opportunities"
            />
            <KpiCard
              label="Renewal reminders"
              value={kpis ? formatCount(kpis.expiring + kpis.ended) : undefined}
              hint={
                kpis
                  ? `${kpis.expiring} expiring in 30 days · ${kpis.ended} ended`
                  : undefined
              }
              tone={kpis && kpis.urgent > 0 ? "destructive" : "default"}
              onClick={() => setTab("renewals")}
              active={tab === "renewals"}
            />
          </div>

          <Tabs
            value={tab}
            onValueChange={(value) => setTab(value as Tab)}
            className="mt-6"
          >
            <TabsList variant="line" className="max-w-full overflow-x-auto">
              {TABS.map((t) => (
                <TabsTrigger key={t.id} value={t.id}>
                  {t.label}
                </TabsTrigger>
              ))}
            </TabsList>
            {data ? (
              <>
                <TabsContent value="tracker" className="pt-4">
                  <TrackerTab data={data} />
                </TabsContent>
                <TabsContent value="targets" className="pt-4">
                  <TargetsTab data={data} />
                </TabsContent>
                <TabsContent value="kam" className="pt-4">
                  <KamTab data={data} />
                </TabsContent>
                <TabsContent value="renewals" className="pt-4">
                  <RenewalsTab data={data} />
                </TabsContent>
              </>
            ) : (
              <output
                className="grid grid-cols-2 gap-4 pt-4"
                aria-busy
                aria-label="Loading reports"
              >
                {[0, 1, 2, 3].map((n) => (
                  <Skeleton key={n} className="h-64 w-full" />
                ))}
              </output>
            )}
          </Tabs>

          <p className="text-muted-foreground mt-6 text-xs">
            Built from leads, opportunities, quotes, contracts, cases and
            targets only; none of these reports need invoices.
          </p>
        </>
      )}
    </>
  );
}
