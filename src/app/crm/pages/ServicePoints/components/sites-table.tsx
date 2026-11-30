"use client";

import { MapPinX } from "lucide-react";
import Link from "next/link";
import { WINDOW } from "@/app/crm/components";
import { formatAed, formatShortDate } from "@/app/crm/utils";
import { StatusPill, StreamSwatch } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SITE_LOCATION_ISSUE } from "@/features/crm";
import { cn } from "@/lib/utils";
import { APPOINTMENT_STATUS } from "./site-meta";
import type { SiteRow } from "./site-model";

/**
 * The service point list. Hovering a row lights its pin on the map; a click
 * selects the site there.
 */
export function SitesTable({
  rows,
  selectedId,
  onHover,
  onSelect,
}: {
  rows: SiteRow[];
  selectedId: string | null;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Service point</TableHead>
          <TableHead>Customer</TableHead>
          <TableHead>Area</TableHead>
          <TableHead>Services</TableHead>
          <TableHead>Next visit</TableHead>
          <TableHead className="text-right">Contracted / mo</TableHead>
          <TableHead className="text-right">Open cases</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody onMouseLeave={() => onHover(null)}>
        {rows.map((row) => {
          const { sp, customer, nextVisit } = row;
          const selected = sp.id === selectedId;
          return (
            <TableRow
              key={sp.id}
              data-state={selected ? "selected" : undefined}
              aria-selected={selected}
              className="cursor-pointer"
              onMouseEnter={() => onHover(sp.id)}
              onClick={() => onSelect(sp.id)}
            >
              <TableCell className="max-w-72">
                <span
                  className="block truncate text-sm font-medium"
                  title={sp.name}
                >
                  {sp.location}
                </span>
                <span className="text-muted-foreground block font-mono text-xs">
                  {sp.number}
                </span>
              </TableCell>
              <TableCell className="max-w-56">
                {customer ? (
                  <Link
                    href={`/crm/customers/${customer.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="block truncate text-sm hover:underline"
                  >
                    {customer.name}
                  </Link>
                ) : (
                  <span className="text-muted-foreground text-sm">-</span>
                )}
              </TableCell>
              <TableCell className="text-sm">
                {sp.area}
                <span className="text-muted-foreground block text-xs">
                  {sp.emirate}
                </span>
              </TableCell>
              <TableCell>
                {row.inServiceCount ? (
                  <span className="flex items-center gap-2">
                    <span className="flex items-center gap-1">
                      {row.streams.map((s) => (
                        <StreamSwatch key={s} stream={s} className="size-2.5" />
                      ))}
                    </span>
                    <span className="text-sm">
                      {row.inServiceCount} in service
                    </span>
                  </span>
                ) : (
                  <span className="text-muted-foreground text-sm">
                    No active service
                  </span>
                )}
                {row.lines.length > row.inServiceCount ? (
                  <span className="text-muted-foreground block text-xs">
                    {row.lines.length - row.inServiceCount} stopped
                  </span>
                ) : null}
              </TableCell>
              <TableCell>
                {nextVisit ? (
                  <>
                    <span className="block text-sm">
                      {formatShortDate(nextVisit.windowStart)} ·{" "}
                      {WINDOW[nextVisit.window]}
                    </span>
                    <span className="text-muted-foreground block text-xs">
                      {APPOINTMENT_STATUS[nextVisit.status].label}
                    </span>
                  </>
                ) : (
                  <span className="text-muted-foreground text-sm">-</span>
                )}
              </TableCell>
              <TableCell className="text-right font-mono text-sm tabular-nums">
                {row.monthly ? (
                  formatAed(row.monthly)
                ) : (
                  <span className="text-muted-foreground">-</span>
                )}
              </TableCell>
              <TableCell className="text-right">
                <span
                  className={cn(
                    "block font-mono text-sm tabular-nums",
                    !row.openCases && "text-muted-foreground",
                  )}
                >
                  {row.openCases}
                </span>
                {row.overdueCases ? (
                  <span className="text-destructive block text-xs">
                    {row.overdueCases} overdue
                  </span>
                ) : null}
              </TableCell>
              <TableCell>
                <span className="flex flex-wrap items-center gap-1">
                  <StatusPill
                    tone={sp.status === "active" ? "success" : "neutral"}
                    dot
                  >
                    {sp.status === "active" ? "Active" : "Inactive"}
                  </StatusPill>
                  {row.pinIssue ? (
                    <Badge
                      variant="warning"
                      title={SITE_LOCATION_ISSUE[row.pinIssue]}
                    >
                      <MapPinX aria-hidden />
                      Needs pin
                    </Badge>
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
