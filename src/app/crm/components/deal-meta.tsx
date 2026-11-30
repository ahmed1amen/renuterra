import { StatusPill, type StatusTone } from "@/components/shared";
import {
  type OpportunityFlag,
  opportunityFlags,
  type PipelineDeal,
} from "@/features/crm";

/**
 * The probability a deal is weighted at: won deals count in full, the rest
 * use the deal's own figure (the same rule `pipelineDeals` weights by).
 */
export function dealProbability(deal: PipelineDeal) {
  return deal.stage === "won" ? 100 : deal.opp.probability;
}

/** The warnings an open deal carries (docs/product/crm.md section 3, Flags). */
export function dealFlags(deal: PipelineDeal) {
  return opportunityFlags(deal.opp, deal.stage);
}

function flagMeta(flag: OpportunityFlag): {
  label: string;
  tone: StatusTone;
  title: string;
} {
  switch (flag.kind) {
    case "stale":
      return {
        label: `Stale ${flag.days}d`,
        tone: flag.severe ? "destructive" : "warning",
        title: `No update for ${flag.days} days`,
      };
    case "closing-soon":
      return {
        label: flag.days === 0 ? "Closes today" : `Closes in ${flag.days}d`,
        tone:
          flag.tone === "red"
            ? "destructive"
            : flag.tone === "amber"
              ? "warning"
              : "info",
        title: "Expected close within 30 days",
      };
    case "next-action-overdue":
      return {
        label: `Action overdue ${flag.days}d`,
        tone: "destructive",
        title: `The next action was due ${flag.days} days ago`,
      };
    case "close-date-passed":
      return {
        label: "Close date passed",
        tone: "destructive",
        title: `Expected close was ${flag.days} days ago`,
      };
    case "action-after-close":
      return {
        label: "Action after close",
        tone: "warning",
        title: "The next action is due after the expected close date",
      };
  }
}

/** Flag chips for a deal; renders nothing when there is nothing to warn about. */
export function DealFlags({
  flags,
  empty = null,
}: {
  flags: OpportunityFlag[];
  empty?: React.ReactNode;
}) {
  if (!flags.length) return empty;
  return (
    <span className="flex flex-wrap items-center gap-1">
      {flags.map((flag) => {
        const meta = flagMeta(flag);
        return (
          <span key={flag.kind} title={meta.title}>
            <StatusPill tone={meta.tone}>{meta.label}</StatusPill>
          </span>
        );
      })}
    </span>
  );
}

/** Win rate colour: green at 60% or more, amber at 30% or more (docs/product/crm.md section 8). */
export function winRateClass(rate: number | null) {
  if (rate === null) return "text-muted-foreground";
  if (rate >= 0.6) return "text-success";
  if (rate >= 0.3) return "text-warning";
  return undefined;
}
