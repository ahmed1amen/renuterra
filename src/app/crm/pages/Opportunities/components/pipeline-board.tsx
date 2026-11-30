"use client";

import { CalendarDays, Info } from "lucide-react";
import Link from "next/link";
import { DealFlags, dealFlags } from "@/app/crm/components";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { type PipelineDeal, STAGE_ORDER } from "@/features/crm";
import { cn } from "@/lib/utils";
import { RatingBadge, STAGE, StagePill, UserChip } from "../../../components";
import { formatAed, formatAedShort, formatDate } from "../../../utils";

/**
 * One column per stage. Cards don't drag: the stage is derived from the
 * deal's quotes and contracts (docs/product/crm.md section 3), so the only
 * way to move a deal is to quote it, sign it or mark it lost.
 */
export function PipelineBoard({
  deals,
  accountOf,
}: {
  deals: PipelineDeal[];
  accountOf: (deal: PipelineDeal) => string;
}) {
  return (
    <div className="overflow-x-auto pb-2">
      <div className="grid min-w-max auto-cols-[16.5rem] grid-flow-col gap-3">
        {STAGE_ORDER.map((stage) => {
          const cards = deals.filter((d) => d.stage === stage);
          const total = cards.reduce((sum, d) => sum + d.value, 0);
          return (
            <section
              key={stage}
              aria-label={`${STAGE[stage].label} deals`}
              className="bg-muted/50 flex min-h-64 flex-col rounded-xl p-2"
            >
              <header className="flex items-center justify-between gap-2 px-1.5 pt-1 pb-2">
                <span className="flex items-center gap-2">
                  <StagePill stage={stage} />
                  <span className="text-muted-foreground font-mono text-xs tabular-nums">
                    {cards.length}
                  </span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="font-mono text-xs font-medium tabular-nums">
                    {formatAedShort(total)}
                  </span>
                  <Tooltip>
                    <TooltipTrigger
                      aria-label="Why cards don't move"
                      className="text-muted-foreground hover:text-foreground rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                    >
                      <Info className="size-3.5" aria-hidden />
                    </TooltipTrigger>
                    <TooltipContent className="block">
                      Stages are derived from quotes and contracts, so cards
                      don't drag. Add a quote to move a deal on, or mark it
                      lost.
                    </TooltipContent>
                  </Tooltip>
                </span>
              </header>
              <ul className="flex max-h-[38rem] flex-col gap-2 overflow-y-auto">
                {cards.length ? (
                  cards.map((deal) => (
                    <li key={deal.opp.id}>
                      <DealCard deal={deal} account={accountOf(deal)} />
                    </li>
                  ))
                ) : (
                  <li className="text-muted-foreground px-1.5 py-6 text-center text-xs">
                    No deals
                  </li>
                )}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function DealCard({ deal, account }: { deal: PipelineDeal; account: string }) {
  const { opp } = deal;
  const flags = dealFlags(deal);
  return (
    <Link
      href={`/crm/opportunities/${opp.id}`}
      className={cn(
        "bg-card border-border block space-y-2 rounded-lg border p-3 shadow-xs transition-colors",
        "hover:border-foreground/20 outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
      )}
    >
      <div className="space-y-0.5">
        <p className="line-clamp-2 text-sm font-medium">{opp.name}</p>
        <p className="text-muted-foreground truncate text-xs">{account}</p>
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-sm font-semibold tabular-nums">
          {formatAed(deal.value)}
        </span>
        <RatingBadge rating={opp.rating} />
      </div>
      <div className="flex items-center justify-between gap-2">
        <UserChip userId={opp.ownerId} className="text-xs" />
        <span className="text-muted-foreground flex shrink-0 items-center gap-1 text-xs">
          <CalendarDays className="size-3" aria-hidden />
          {formatDate(opp.expectedCloseDate)}
        </span>
      </div>
      <DealFlags flags={flags} />
    </Link>
  );
}
