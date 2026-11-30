"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { DealFlags, dealFlags, dealProbability } from "@/app/crm/components";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { PipelineDeal } from "@/features/crm";
import { REVENUE_TYPE, StagePill, UserChip } from "../../../components";
import { formatAed, formatDate } from "../../../utils";

export function PipelineTable({
  deals,
  accountOf,
}: {
  deals: PipelineDeal[];
  accountOf: (deal: PipelineDeal) => string;
}) {
  const router = useRouter();
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Opportunity</TableHead>
          <TableHead>Account</TableHead>
          <TableHead>Stage</TableHead>
          <TableHead className="text-right">Value</TableHead>
          <TableHead className="text-right">Probability</TableHead>
          <TableHead className="text-right">Weighted</TableHead>
          <TableHead>Close date</TableHead>
          <TableHead>Owner</TableHead>
          <TableHead>Flags</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {deals.map((deal) => {
          const { opp } = deal;
          const href = `/crm/opportunities/${opp.id}`;
          return (
            <TableRow
              key={opp.id}
              className="cursor-pointer"
              onClick={() => router.push(href)}
            >
              <TableCell className="max-w-72">
                <Link
                  href={href}
                  onClick={(e) => e.stopPropagation()}
                  className="block truncate text-sm font-medium hover:underline"
                >
                  {opp.name}
                </Link>
                <span className="text-muted-foreground block font-mono text-xs">
                  {opp.number} · {REVENUE_TYPE[opp.revenueType].short}
                </span>
              </TableCell>
              <TableCell className="max-w-56 truncate text-sm">
                {accountOf(deal)}
              </TableCell>
              <TableCell>
                <StagePill stage={deal.stage} />
              </TableCell>
              <TableCell className="text-right font-mono text-sm tabular-nums">
                {formatAed(deal.value)}
              </TableCell>
              <TableCell className="text-right font-mono text-sm tabular-nums">
                {dealProbability(deal)}%
              </TableCell>
              <TableCell className="text-right font-mono text-sm tabular-nums">
                {formatAed(deal.weighted)}
              </TableCell>
              <TableCell className="text-sm whitespace-nowrap">
                {formatDate(opp.expectedCloseDate)}
              </TableCell>
              <TableCell>
                <UserChip userId={opp.ownerId} />
              </TableCell>
              <TableCell>
                <DealFlags
                  flags={dealFlags(deal)}
                  empty={<span className="text-muted-foreground">-</span>}
                />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
