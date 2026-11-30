"use client";

import { useMemo } from "react";
import { REPS, useReportData } from "@/app/crm/components";
import { formatAedShort, formatCount, formatPct } from "@/app/crm/utils";
import { ErrorState, KpiCard, PageHeader } from "@/components/shared";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { dashboardMetrics, targetProgress } from "@/features/crm";
import { TrackerBoard } from "./components";

/**
 * Pipeline tracker (docs/product/crm.md section 8): one card per
 * salesperson with leads, deals, quotes, active contracts, won value, open
 * pipeline, win rate and this month's MRR and SER against target.
 */
export default function PipelineTracker() {
  const { data, error, refetch } = useReportData();

  const team = useMemo(() => {
    if (!data) return null;
    const year = dashboardMetrics(data.deals, data.leads, data.quotes, {
      period: "year",
      ownerId: null,
    });
    const progress = targetProgress(data.deals, data.targets, null);
    return { year, progress };
  }, [data]);

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "CRM", href: "/crm" },
          { label: "Pipeline tracker" },
        ]}
        title="Pipeline tracker"
        description="How each salesperson is tracking: their funnel, wins, open pipeline and this month against target."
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
              value={team ? formatAedShort(team.year.wonValue) : undefined}
              hint={
                team
                  ? `${formatCount(team.year.wonCount)} deals · win rate ${formatPct(team.year.winRate)}`
                  : undefined
              }
            />
            <KpiCard
              label="Open pipeline"
              value={team ? formatAedShort(team.year.openPipeline) : undefined}
              hint={
                team
                  ? `${formatCount(team.year.openCount)} open deals`
                  : undefined
              }
              href="/crm/opportunities"
            />
            <KpiCard
              label="Year to date vs target"
              value={
                team
                  ? formatPct(
                      team.progress.yearTarget
                        ? team.progress.yearActual / team.progress.yearTarget
                        : null,
                    )
                  : undefined
              }
              hint={
                team
                  ? `${formatAedShort(team.progress.yearActual)} of ${formatAedShort(team.progress.yearTarget)}`
                  : undefined
              }
              href="/crm/reports?tab=targets"
            />
            <KpiCard
              label="Salespeople"
              value={formatCount(REPS.length)}
              hint={
                team
                  ? `${formatCount(team.year.leads)} leads this year`
                  : undefined
              }
            />
          </div>

          <div className="mt-6">
            {data ? (
              <TrackerBoard data={data} />
            ) : (
              <output
                className="grid grid-cols-2 gap-4"
                aria-busy
                aria-label="Loading pipeline tracker"
              >
                {REPS.map((rep) => (
                  <Skeleton key={rep.id} className="h-72 w-full" />
                ))}
              </output>
            )}
          </div>
        </>
      )}
    </>
  );
}
