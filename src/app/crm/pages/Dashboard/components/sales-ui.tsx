"use client";

import Link from "next/link";
import { StagePill, UserChip, useCrmLookups } from "@/app/crm/components";
import { formatAedShort } from "@/app/crm/utils";
import type { PipelineDeal } from "@/features/crm";
import { cn } from "@/lib/utils";

/** One deal per row: name (links to the opportunity), account, owner, value and a dated note. */
export function DealRows({
  deals,
  aside,
}: {
  deals: PipelineDeal[];
  /** The right-hand line for a deal, e.g. its close date, and its tone. */
  aside: (deal: PipelineDeal) => {
    text: string;
    sub?: string;
    tone?: "destructive" | "warning";
  };
}) {
  const lookups = useCrmLookups();
  return (
    <ul className="divide-border divide-y">
      {deals.map((deal) => {
        const a = aside(deal);
        const account =
          lookups.customer(deal.opp.customerId)?.name ?? deal.opp.accountName;
        return (
          <li
            key={deal.opp.id}
            className="grid grid-cols-[1fr_auto_5rem_7rem] items-center gap-3 py-2 text-sm"
          >
            <span className="min-w-0">
              <Link
                href={`/crm/opportunities/${deal.opp.id}`}
                className="text-info block truncate font-medium hover:underline"
              >
                {deal.opp.name}
              </Link>
              <span className="text-muted-foreground block truncate text-xs">
                {account} · {deal.opp.number}
              </span>
            </span>
            <span className="flex items-center gap-2">
              <StagePill stage={deal.stage} />
              <UserChip userId={deal.opp.ownerId} hideName />
            </span>
            <span className="text-end font-mono text-xs tabular-nums">
              {formatAedShort(deal.value)}
            </span>
            <span
              className={cn(
                "text-end text-xs font-medium",
                a.tone === "destructive" && "text-destructive",
                a.tone === "warning" && "text-warning",
              )}
            >
              {a.text}
              {a.sub ? (
                <span className="text-muted-foreground block font-normal">
                  {a.sub}
                </span>
              ) : null}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
