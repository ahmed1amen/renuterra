"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Meter, STAGE, UserChip, winRateClass } from "@/app/crm/components";
import {
  formatAed,
  formatAedShort,
  formatCount,
  formatMonth,
  formatPct,
} from "@/app/crm/utils";
import { BarList, ChoiceChips, Columns } from "@/components/shared";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  contractStatusOn,
  dashboardMetrics,
  isInForce,
  monthlyWonTrend,
  PERIOD_LABEL,
  type Period,
  STAGE_ORDER,
  type TargetProgress,
  targetProgress,
} from "@/features/crm";
import { cn } from "@/lib/utils";
import type { User } from "@/mocks";
import type { ReportData } from "../hooks";
import { REPS, THIS_YEAR, thousands, YEAR_OPTIONS } from "./report-ui";

const PERIODS = (Object.keys(PERIOD_LABEL) as Period[]).map((id) => ({
  id,
  label: PERIOD_LABEL[id],
}));

type Metrics = ReturnType<typeof dashboardMetrics>;

type RepRow = {
  rep: User;
  metrics: Metrics;
  progress: TargetProgress;
  activeContracts: number;
};

/**
 * Pipeline tracker (docs/product/crm.md section 8): one card per salesperson.
 * Won value, win rate and average deal count deals closed in the period;
 * open pipeline and active contracts are as of today; MRR and SER progress
 * is this month against the monthly targets.
 */
export function TrackerTab({ data }: { data: ReportData }) {
  const [period, setPeriod] = useState<Period>("year");
  const [expanded, setExpanded] = useState<string | null>(null);

  const rows = useMemo<RepRow[]>(
    () =>
      REPS.map((rep) => ({
        rep,
        metrics: dashboardMetrics(data.deals, data.leads, data.quotes, {
          period,
          ownerId: rep.id,
        }),
        progress: targetProgress(data.deals, data.targets, rep.id),
        activeContracts: data.contracts.filter(
          (c) =>
            c.ownerId === rep.id &&
            isInForce(contractStatusOn(c, data.contracts)),
        ).length,
      })),
    [data, period],
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <p className="text-muted-foreground max-w-3xl text-sm">
          Leads, quotes and closed deals count in the period. Open pipeline and
          active contracts are as of today; MRR and SER progress is this month
          against target.
        </p>
        <ChoiceChips
          label="Period"
          options={PERIODS}
          value={period}
          onChange={setPeriod}
        />
      </div>
      <div className="grid grid-cols-2 items-start gap-4">
        {rows.map((row) => (
          <RepCard
            key={row.rep.id}
            row={row}
            data={data}
            expanded={expanded === row.rep.id}
            onToggle={() =>
              setExpanded((cur) => (cur === row.rep.id ? null : row.rep.id))
            }
          />
        ))}
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  className,
}: {
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div className="space-y-0.5">
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd
        className={cn(
          "font-mono text-lg leading-tight font-semibold tabular-nums",
          className,
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function TargetMeter({
  label,
  actual,
  target,
}: {
  label: string;
  actual: number;
  target: number;
}) {
  const share = target ? actual / target : null;
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-medium">{label}</span>
        <span className="font-mono text-xs tabular-nums">
          {target ? formatPct(share) : "No target"}
        </span>
      </div>
      <Meter
        value={share ?? 0}
        tone={share !== null && share >= 1 ? "success" : "default"}
        label={`${label} against target`}
      />
      <p className="text-muted-foreground text-xs">
        <span className="text-foreground font-mono tabular-nums">
          {formatAed(actual)}
        </span>{" "}
        of {target ? formatAed(target) : "no target"}
      </p>
    </div>
  );
}

function RepCard({
  row,
  data,
  expanded,
  onToggle,
}: {
  row: RepRow;
  data: ReportData;
  expanded: boolean;
  onToggle: () => void;
}) {
  const { rep, metrics: m, progress, activeContracts } = row;
  const deals = m.openCount + m.wonCount + m.lostCount;
  return (
    <Card className={cn(expanded && "col-span-2")}>
      <CardHeader>
        <CardTitle>
          <UserChip userId={rep.id} />
        </CardTitle>
        <CardDescription>
          {m.wonCount} won, {m.lostCount} lost, {m.openCount} open
        </CardDescription>
        <CardAction>
          <Button
            variant="ghost"
            size="sm"
            onClick={onToggle}
            aria-expanded={expanded}
          >
            {expanded ? "Hide details" : "Details"}
            <ChevronDown
              data-icon="inline-end"
              className={cn("transition-transform", expanded && "rotate-180")}
              aria-hidden
            />
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-5">
        <dl className="grid grid-cols-4 gap-x-4 gap-y-3">
          <Stat label="Leads" value={formatCount(m.leads)} />
          <Stat label="Deals" value={formatCount(deals)} />
          <Stat label="Quotes" value={formatCount(m.quotes)} />
          <Stat label="Active contracts" value={formatCount(activeContracts)} />
          <Stat label="Won value" value={formatAedShort(m.wonValue)} />
          <Stat label="Open pipeline" value={formatAedShort(m.openPipeline)} />
          <Stat
            label="Win rate"
            value={formatPct(m.winRate)}
            className={winRateClass(m.winRate)}
          />
          <Stat
            label="Average deal"
            value={m.avgDeal === null ? "-" : formatAedShort(m.avgDeal)}
          />
        </dl>
        <div className="grid grid-cols-2 gap-6">
          <TargetMeter
            label="MRR this month"
            actual={progress.mrrActual}
            target={progress.mrrTarget}
          />
          <TargetMeter
            label="SER this month"
            actual={progress.serActual}
            target={progress.serTarget}
          />
        </div>
        {expanded ? <RepDetail repId={rep.id} metrics={m} data={data} /> : null}
      </CardContent>
    </Card>
  );
}

function RepDetail({
  repId,
  metrics,
  data,
}: {
  repId: string;
  metrics: Metrics;
  data: ReportData;
}) {
  const [year, setYear] = useState(String(THIS_YEAR));
  const trend = useMemo(
    () => monthlyWonTrend(data.deals, repId, Number(year)),
    [data.deals, repId, year],
  );
  const wonMonths = trend.filter((t) => t.count > 0);

  return (
    <div className="grid grid-cols-[2fr_3fr] gap-8 border-t pt-5">
      <section className="space-y-3" aria-label="Stage funnel">
        <h3 className="text-sm font-medium">Stage funnel</h3>
        <BarList
          empty="No deals in this period."
          rows={
            metrics.funnel.some((f) => f.count > 0)
              ? STAGE_ORDER.map((stage) => {
                  const f = metrics.funnel.find((x) => x.stage === stage);
                  return {
                    key: stage,
                    label: STAGE[stage].label,
                    tag: formatAedShort(f?.value ?? 0),
                    value: f?.count ?? 0,
                  };
                })
              : []
          }
        />
      </section>
      <section className="space-y-3" aria-label="Monthly won trend">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-medium">Won by month, AED thousands</h3>
          <ChoiceChips
            label="Trend year"
            options={YEAR_OPTIONS}
            value={year}
            onChange={setYear}
          />
        </div>
        <Columns
          unit="K"
          max={Math.max(1, ...trend.map((t) => thousands(t.total)))}
          rows={trend.map((t) => ({
            key: t.month,
            label: formatMonth(t.month),
            value: thousands(t.total),
            note: `${t.count} won · new MRR ${formatAedShort(t.newMrr)} · SER ${formatAedShort(t.ser)}`,
          }))}
        />
        {wonMonths.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No deals won in {year}.
          </p>
        ) : (
          <ul className="divide-border divide-y">
            {wonMonths.map((t) => (
              <li key={t.month} className="py-2">
                <p className="text-muted-foreground mb-1 text-xs">
                  <span className="text-foreground font-medium">
                    {formatMonth(t.month)}
                  </span>{" "}
                  · {t.count} won · {formatAedShort(t.total)}
                </p>
                <ul className="space-y-0.5">
                  {t.deals.map((d) => (
                    <li
                      key={d.opp.id}
                      className="flex items-center justify-between gap-3 text-sm"
                    >
                      <Link
                        href={`/crm/opportunities/${d.opp.id}`}
                        className="text-info min-w-0 truncate hover:underline"
                      >
                        {d.opp.name}
                      </Link>
                      <span className="shrink-0 font-mono text-xs tabular-nums">
                        {formatAedShort(d.value)}
                      </span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
