"use client";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Meter } from "@/app/crm/components";
import { formatAed, formatAedShort, formatPct } from "@/app/crm/utils";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { daysBetween, type TargetProgress, TODAY } from "@/features/crm";

/** Share of the calendar year gone by today, for the year-to-date pace. */
function yearElapsed(today = TODAY) {
  const year = Number(today.slice(0, 4));
  const days = daysBetween(`${year}-01-01`, `${year + 1}-01-01`);
  return (daysBetween(`${year}-01-01`, today) + 1) / days;
}

function TargetRow({
  label,
  actual,
  target,
  hint,
  pace,
}: {
  label: string;
  actual: number;
  target: number;
  hint: string;
  /** Expected share by today; below it the bar turns amber. */
  pace?: number;
}) {
  const share = target ? actual / target : null;
  const tone =
    share === null
      ? "default"
      : share >= 1
        ? "success"
        : pace !== undefined && share < pace
          ? "warning"
          : "default";
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-medium">{label}</span>
        <span className="font-mono text-xs tabular-nums">
          {target ? formatPct(share) : "No target"}
        </span>
      </div>
      <Meter value={share ?? 0} tone={tone} label={`${label} against target`} />
      <p className="text-muted-foreground text-xs">
        <span className="text-foreground font-mono tabular-nums">
          {formatAed(actual)}
        </span>{" "}
        of {target ? formatAed(target) : "no target"} · {hint}
      </p>
    </div>
  );
}

/**
 * This month's new MRR and SER won against the monthly targets, plus won
 * value this year against the yearly target (docs/product/crm.md section 8).
 */
export function TargetCard({
  progress,
  who,
}: {
  progress: TargetProgress;
  /** "the team" or a salesperson's name. */
  who: string;
}) {
  const pace = yearElapsed();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Target vs actual</CardTitle>
        <CardDescription>
          This month for {who}, and the year to date.
        </CardDescription>
        <CardAction>
          <Link
            href="/crm/reports?tab=targets"
            className="text-info flex items-center gap-1 text-sm hover:underline"
          >
            Targets
            <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-5">
        <TargetRow
          label="New MRR this month"
          actual={progress.mrrActual}
          target={progress.mrrTarget}
          hint="won recurring deals, value / 12"
        />
        <TargetRow
          label="SER won this month"
          actual={progress.serActual}
          target={progress.serTarget}
          hint="single event and one-time deals"
        />
        <TargetRow
          label="Year to date"
          actual={progress.yearActual}
          target={progress.yearTarget}
          pace={pace}
          hint={`${formatPct(pace)} of the year gone, yearly target ${formatAedShort(progress.yearTarget)}`}
        />
      </CardContent>
    </Card>
  );
}
