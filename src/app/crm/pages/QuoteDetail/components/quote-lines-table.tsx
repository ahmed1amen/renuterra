"use client";

import { Calculator, TriangleAlert } from "lucide-react";
import Link from "next/link";
import {
  BILLING_UOM,
  type CrmLookups,
  describeFrequency,
  OWNERSHIP,
  priceItHref,
  WINDOW,
} from "@/app/crm/components";
import { formatAed, formatAedPrecise, formatQty } from "@/app/crm/utils";
import { EmptyState, StreamSwatch } from "@/components/shared";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  checkSiteLocation,
  lineEstimate,
  SITE_LOCATION_ISSUE,
} from "@/features/crm";
import type { PricedLine } from "@/mocks";

/** Read-only quote lines with each line's monthly estimate. */
export function QuoteLinesTable({
  lines,
  lookups,
}: {
  lines: PricedLine[];
  lookups: CrmLookups;
}) {
  if (!lines.length) {
    return (
      <EmptyState
        title="No lines"
        description="Edit the quote to add the services it prices."
      />
    );
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Service point</TableHead>
          <TableHead>Service item</TableHead>
          <TableHead>Schedule</TableHead>
          <TableHead className="text-right">Qty</TableHead>
          <TableHead className="text-right">Collection</TableHead>
          <TableHead className="text-right">Disposal</TableHead>
          <TableHead>Extras</TableHead>
          <TableHead className="text-right">Monthly</TableHead>
          <TableHead>
            <span className="sr-only">Price engine</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {lines.map((line) => {
          const sp = lookups.servicePoint(line.servicePointId);
          const item = lookups.item(line.serviceItemId);
          const container = lookups.containerType(item?.containerTypeId);
          const pin = sp ? checkSiteLocation(sp.lat, sp.lng) : null;
          const e = lineEstimate(line, item);
          const extras = [
            line.rentalCharge
              ? `Rental ${formatAed(line.rentalCharge)}/mo`
              : null,
            line.rebatePerTon
              ? `Rebate ${formatAedPrecise(line.rebatePerTon)}/t`
              : null,
            `Containers: ${OWNERSHIP[line.ownership]}`,
          ].filter(Boolean);
          return (
            <TableRow key={line.id}>
              <TableCell className="max-w-56">
                <span className="flex items-center gap-1.5 text-sm">
                  {pin ? (
                    <TriangleAlert
                      className="text-warning size-3.5 shrink-0"
                      aria-label={SITE_LOCATION_ISSUE[pin]}
                    />
                  ) : null}
                  <span className="truncate">{sp?.name ?? "No site"}</span>
                </span>
                <span className="text-muted-foreground block truncate text-xs">
                  {pin ? SITE_LOCATION_ISSUE[pin] : (sp?.area ?? "")}
                </span>
              </TableCell>
              <TableCell className="max-w-64">
                <span className="flex items-center gap-1.5 text-sm">
                  {item ? <StreamSwatch stream={item.stream} /> : null}
                  <span className="truncate">{item?.name ?? "No item"}</span>
                </span>
                <span className="text-muted-foreground block truncate text-xs">
                  {container?.name ?? "No container"}
                </span>
              </TableCell>
              <TableCell className="text-sm whitespace-nowrap">
                {describeFrequency(line)}
                <span className="text-muted-foreground block text-xs">
                  {WINDOW[line.window]} · {formatQty(e.visits)} visits/mo
                </span>
              </TableCell>
              <TableCell className="text-right text-sm whitespace-nowrap">
                <span className="font-mono tabular-nums">{line.quantity}</span>{" "}
                <span className="text-muted-foreground text-xs">
                  {item?.countUnit ?? ""}
                </span>
                {line.moq ? (
                  <span className="text-muted-foreground block text-xs">
                    MOQ {line.moq}
                  </span>
                ) : null}
              </TableCell>
              <TableCell className="text-right text-sm whitespace-nowrap">
                <span className="font-mono tabular-nums">
                  {formatAedPrecise(line.collectionFee)}
                </span>
                <span className="text-muted-foreground block text-xs">
                  {BILLING_UOM[line.collectionUom]}
                </span>
              </TableCell>
              <TableCell className="text-right text-sm whitespace-nowrap">
                <span className="font-mono tabular-nums">
                  {formatAedPrecise(line.disposalFee)}
                </span>
                <span className="text-muted-foreground block text-xs">
                  {BILLING_UOM[line.disposalUom]}
                </span>
              </TableCell>
              <TableCell className="text-muted-foreground max-w-44 text-xs">
                {extras.join(" · ")}
              </TableCell>
              <TableCell className="text-right font-mono text-sm font-medium tabular-nums">
                {formatAed(e.monthly)}
              </TableCell>
              <TableCell>
                {line.serviceItemId ? (
                  <Button
                    size="icon-xs"
                    variant="ghost"
                    aria-label="Price it in the price engine"
                    title="Price it"
                    nativeButton={false}
                    render={<Link href={priceItHref(line)} />}
                  >
                    <Calculator />
                  </Button>
                ) : null}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
