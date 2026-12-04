"use client";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { daysBetween, TODAY } from "@/features/crm";
import { cn } from "@/lib/utils";
import type { Lead } from "@/mocks";
import {
  LEAD_SOURCE,
  LeadStatusPill,
  Meter,
  NEXT_ACTION,
  RatingBadge,
  UserChip,
} from "../../../components";
import {
  formatDateTime,
  formatDaysFrom,
  formatRelative,
  formatShortDate,
} from "../../../utils";

/** Leads list rows; a row opens the lead. */
export function LeadsTable({ leads }: { leads: Lead[] }) {
  const router = useRouter();
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Lead</TableHead>
          <TableHead>Rating</TableHead>
          <TableHead>Source</TableHead>
          <TableHead>Score</TableHead>
          <TableHead>Owner</TableHead>
          <TableHead>Next action</TableHead>
          <TableHead>Last activity</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {leads.map((lead) => {
          const href = `/crm/leads/${lead.id}`;
          const name = `${lead.firstName} ${lead.lastName}`.trim();
          return (
            <TableRow
              key={lead.id}
              className="cursor-pointer"
              onClick={() => router.push(href)}
            >
              <TableCell className="max-w-80">
                <Link
                  href={href}
                  onClick={(e) => e.stopPropagation()}
                  className="block truncate text-sm font-medium hover:underline"
                >
                  {name}
                </Link>
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="text-muted-foreground truncate text-xs">
                    {lead.company || "No company"}
                  </span>
                  {lead.batchCode ? (
                    <span
                      className="border-border text-muted-foreground shrink-0 rounded border px-1.5 font-mono text-[10.5px] leading-4"
                      title="Import batch"
                    >
                      {lead.batchCode}
                    </span>
                  ) : null}
                </span>
              </TableCell>
              <TableCell>
                <RatingBadge rating={lead.rating} />
              </TableCell>
              <TableCell className="text-sm">
                {LEAD_SOURCE[lead.source]}
              </TableCell>
              <TableCell>
                <span className="flex items-center gap-2">
                  <span className="w-6 font-mono text-sm tabular-nums">
                    {lead.score}
                  </span>
                  <span className="w-14">
                    <Meter
                      value={lead.score / 100}
                      label={`Score ${lead.score} of 100`}
                      tone={
                        lead.score >= 70
                          ? "success"
                          : lead.score >= 40
                            ? "default"
                            : "warning"
                      }
                    />
                  </span>
                </span>
              </TableCell>
              <TableCell>
                <UserChip userId={lead.ownerId} />
              </TableCell>
              <TableCell className="text-sm">
                {lead.nextAction && !lead.convertedOpportunityId ? (
                  <>
                    <span className="block">
                      {NEXT_ACTION[lead.nextAction.type]}
                    </span>
                    <span
                      className={cn(
                        "block text-xs",
                        lead.nextAction.dueOn < TODAY
                          ? "text-destructive"
                          : "text-muted-foreground",
                      )}
                    >
                      {formatShortDate(lead.nextAction.dueOn)},{" "}
                      {formatDaysFrom(
                        daysBetween(TODAY, lead.nextAction.dueOn),
                      )}
                    </span>
                  </>
                ) : (
                  <span className="text-muted-foreground">-</span>
                )}
              </TableCell>
              <TableCell
                className="text-sm"
                title={formatDateTime(lead.lastActivityAt)}
              >
                {formatRelative(lead.lastActivityAt)}
              </TableCell>
              <TableCell>
                <span className="flex flex-wrap items-center gap-1.5">
                  <LeadStatusPill status={lead.status} />
                  {lead.convertedOpportunityId ? (
                    <Link
                      href={`/crm/opportunities/${lead.convertedOpportunityId}`}
                      onClick={(e) => e.stopPropagation()}
                      className="text-info inline-flex items-center gap-0.5 text-xs font-medium hover:underline"
                      title="Open the opportunity"
                    >
                      Converted
                      <ArrowUpRight className="size-3" aria-hidden />
                    </Link>
                  ) : null}
                </span>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
