"use client";

import { Truck } from "lucide-react";
import Link from "next/link";
import {
  BILLING_UOM,
  type CrmLookups,
  FREQUENCY,
  OWNERSHIP,
  WINDOW,
} from "@/app/crm/components";
import {
  formatAed,
  formatAedPrecise,
  formatCount,
  formatQty,
} from "@/app/crm/utils";
import { StatusPill, StreamTag } from "@/components/shared";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { lineEstimate, lineInService } from "@/features/crm";
import type {
  Contract,
  ContractLine,
  ContractStatus,
  DayOfWeek,
} from "@/mocks";

const DAY_LABEL: Record<DayOfWeek, string> = {
  mon: "Mon",
  tue: "Tue",
  wed: "Wed",
  thu: "Thu",
  fri: "Fri",
  sat: "Sat",
  sun: "Sun",
};

function scheduleOf(line: ContractLine) {
  switch (line.frequency) {
    case "weekly":
      return line.days.length
        ? line.days.map((d) => DAY_LABEL[d]).join(", ")
        : "No days set";
    case "monthly":
      return `${line.visitsPerMonth} ${line.visitsPerMonth === 1 ? "visit" : "visits"} a month`;
    case "daily":
      return "Every day";
    case "on-call":
      return "When called";
  }
}

/**
 * The contract's lines (docs/product/crm.md section 4 and 5): fees, schedule,
 * quantities and the monthly estimate from `lineEstimate`. Active lines are
 * what Field Service schedules.
 */
export function LinesCard({
  contract,
  status,
  lookups,
}: {
  contract: Contract;
  /** Status for today (`contractStatusOn`). */
  status: ContractStatus;
  lookups: CrmLookups;
}) {
  const inService = (line: ContractLine) => lineInService(line, status);
  const estimates = contract.lines.map((line) =>
    lineEstimate(line, lookups.item(line.serviceItemId)),
  );
  const total = estimates.reduce((sum, e) => sum + e.monthly, 0);
  const rebate = estimates.reduce((sum, e) => sum + e.rebate, 0);
  const activeCount = contract.lines.filter(inService).length;
  const sites = [...new Set(contract.lines.map((l) => l.servicePointId))].map(
    (id) => ({
      id,
      sp: lookups.servicePoint(id),
      active: contract.lines.some(
        (l) => l.servicePointId === id && inService(l),
      ),
    }),
  );
  const fieldServiceHref = `/field-service/customers/${contract.customerId}`;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Lines</CardTitle>
        <CardDescription>
          {contract.lines.length}{" "}
          {contract.lines.length === 1 ? "line" : "lines"} ·{" "}
          {formatCount(activeCount)} in service
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {contract.lines.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            This contract has no lines.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Service point</TableHead>
                <TableHead>Service item</TableHead>
                <TableHead>Collection</TableHead>
                <TableHead>Disposal</TableHead>
                <TableHead>Schedule</TableHead>
                <TableHead>Quantity</TableHead>
                <TableHead>Extras</TableHead>
                <TableHead>State</TableHead>
                <TableHead className="text-right">Monthly</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {contract.lines.map((line, i) => {
                const sp = lookups.servicePoint(line.servicePointId);
                const item = lookups.item(line.serviceItemId);
                const est = estimates[i];
                const unit = item?.countUnit ?? "unit";
                const hasCaps =
                  line.collectionCap !== null || line.disposalCap !== null;
                return (
                  <TableRow key={line.id} className="align-top">
                    <TableCell className="max-w-48">
                      <Link
                        href={fieldServiceHref}
                        className="block truncate text-sm font-medium hover:underline"
                      >
                        {sp?.name ?? line.servicePointId}
                      </Link>
                      <span className="text-muted-foreground block truncate text-xs">
                        {sp?.location}
                      </span>
                    </TableCell>
                    <TableCell className="max-w-60">
                      <span className="block font-mono text-xs">
                        {item?.code ?? line.serviceItemId}
                      </span>
                      <span className="block truncate text-sm">
                        {item?.name ?? "Unknown item"}
                      </span>
                      {item ? (
                        <StreamTag stream={item.stream} className="mt-1" />
                      ) : null}
                      {hasCaps ? (
                        <span className="text-muted-foreground mt-1 block text-xs">
                          Caps a year:{" "}
                          {[
                            line.collectionCap !== null &&
                              `collection ${formatQty(line.collectionCap)}`,
                            line.disposalCap !== null &&
                              `disposal ${formatQty(line.disposalCap)}`,
                          ]
                            .filter(Boolean)
                            .join(", ")}
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-sm whitespace-nowrap">
                      <span className="block font-mono tabular-nums">
                        {formatAedPrecise(line.collectionFee)}
                      </span>
                      <span className="text-muted-foreground text-xs">
                        {BILLING_UOM[line.collectionUom]}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm whitespace-nowrap">
                      <span className="block font-mono tabular-nums">
                        {formatAedPrecise(line.disposalFee)}
                      </span>
                      <span className="text-muted-foreground text-xs">
                        {BILLING_UOM[line.disposalUom]}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm">
                      <span className="block">{FREQUENCY[line.frequency]}</span>
                      <span className="text-muted-foreground block text-xs">
                        {scheduleOf(line)}
                      </span>
                      <span className="text-muted-foreground block text-xs">
                        {WINDOW[line.window]}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm whitespace-nowrap">
                      <span className="block">
                        {formatQty(line.quantity)} {unit} per visit
                      </span>
                      <span className="text-muted-foreground block text-xs">
                        MOQ {formatQty(line.moq)}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs whitespace-nowrap">
                      {line.rebatePerTon > 0 ? (
                        <span className="block">
                          Rebate {formatAedPrecise(line.rebatePerTon)} per ton
                        </span>
                      ) : null}
                      {line.rentalCharge > 0 ? (
                        <span className="block">
                          Rental {formatAed(line.rentalCharge)} a month
                        </span>
                      ) : null}
                      <span className="text-muted-foreground block">
                        Containers: {OWNERSHIP[line.ownership]}
                      </span>
                    </TableCell>
                    <TableCell>
                      <StatusPill
                        tone={inService(line) ? "success" : "neutral"}
                        dot
                      >
                        {inService(line) ? "Active" : "Inactive"}
                      </StatusPill>
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm tabular-nums">
                      {formatAed(est.monthly)}
                      {line.frequency === "on-call" ? (
                        <span className="text-muted-foreground block font-sans text-xs">
                          on call, not estimated
                        </span>
                      ) : null}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={8} className="text-sm font-medium">
                  Total monthly estimate
                  {rebate > 0 ? (
                    <span className="text-muted-foreground ms-2 font-normal">
                      (rebate credited back: {formatAed(rebate)} a month)
                    </span>
                  ) : null}
                </TableCell>
                <TableCell className="text-right font-mono text-sm font-semibold tabular-nums">
                  {formatAed(total)}
                </TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        )}

        <div className="bg-muted/50 flex gap-3 rounded-lg p-3 text-sm">
          <Truck
            className="text-muted-foreground mt-0.5 size-4 shrink-0"
            aria-hidden
          />
          <div className="space-y-1.5">
            <p>
              Active lines are what Field Service schedules. Lines go into
              service when the contract is signed or activated, and stop when it
              is terminated, superseded or replaced by its renewal.
            </p>
            {sites.length ? (
              <ul className="flex flex-wrap gap-x-4 gap-y-1">
                {sites.map(({ id, sp, active }) => (
                  <li key={id}>
                    <Link
                      href={fieldServiceHref}
                      className="text-info hover:underline"
                    >
                      {sp?.name ?? id} in Field Service
                    </Link>
                    {active ? null : (
                      <span className="text-muted-foreground">
                        {" "}
                        (not in service)
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
