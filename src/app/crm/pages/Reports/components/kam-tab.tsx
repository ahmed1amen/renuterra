"use client";

import { ArrowUpRight, Users } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { UserChip } from "@/app/crm/components";
import { formatAedShort, formatCount } from "@/app/crm/utils";
import { EmptyState } from "@/components/shared";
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
import { kamReport } from "@/features/crm";
import { cn } from "@/lib/utils";
import { USERS } from "@/mocks";
import type { ReportData } from "../hooks";
import { NUM } from "./report-ui";

/**
 * Account managers (docs/product/crm.md section 8): per KAM, their customers,
 * contracts in force, contracted monthly value, open pipeline, renewals due
 * in 90 days and open cases. Tonnage, diversion and revenue live elsewhere
 * (a Decision in that section).
 */
export function KamTab({ data }: { data: ReportData }) {
  const rows = useMemo(
    () =>
      kamReport(USERS, data.customers, data.contracts, data.deals, data.cases),
    [data],
  );
  const sum = (pick: (r: (typeof rows)[number]) => number) =>
    rows.reduce((n, r) => n + pick(r), 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Account managers</CardTitle>
        <CardDescription>
          Each account manager's book as of today. Renewals due are contracts in
          force ending within 90 days and not flagged no renewal.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {rows.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No accounts assigned"
            description="Account managers appear once customers are assigned to them."
            action={
              <Link
                href="/crm/customers"
                className="text-info text-sm hover:underline"
              >
                Go to customers
              </Link>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Account manager</TableHead>
                <TableHead className="text-end">Customers</TableHead>
                <TableHead className="text-end">Contracts in force</TableHead>
                <TableHead className="text-end">Contracted monthly</TableHead>
                <TableHead className="text-end">Open pipeline</TableHead>
                <TableHead>Renewals due in 90 days</TableHead>
                <TableHead className="text-end">Open cases</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.user.id}>
                  <TableCell>
                    <UserChip userId={r.user.id} />
                  </TableCell>
                  <TableCell className={NUM}>
                    {formatCount(r.customers.length)}
                  </TableCell>
                  <TableCell className={NUM}>
                    {formatCount(r.activeContracts.length)}
                  </TableCell>
                  <TableCell className={NUM}>
                    {formatAedShort(r.contractedMonthly)}
                  </TableCell>
                  <TableCell className={NUM}>
                    {formatAedShort(r.openPipeline)}
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    {r.renewalsDue.length === 0 ? (
                      <span className="text-muted-foreground text-sm">
                        None
                      </span>
                    ) : (
                      <span className="flex flex-wrap gap-x-2 gap-y-0.5">
                        {r.renewalsDue.map((c) => (
                          <Link
                            key={c.id}
                            href={`/crm/contracts/${c.id}`}
                            className="text-info font-mono text-xs hover:underline"
                          >
                            {c.number}
                          </Link>
                        ))}
                      </span>
                    )}
                  </TableCell>
                  <TableCell
                    className={cn(
                      NUM,
                      r.openCases.length === 0 && "text-muted-foreground",
                    )}
                  >
                    {r.openCases.length ? (
                      <Link href="/crm/cases" className="hover:underline">
                        {formatCount(r.openCases.length)}
                      </Link>
                    ) : (
                      0
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell className="font-medium">All</TableCell>
                <TableCell className={NUM}>
                  {formatCount(sum((r) => r.customers.length))}
                </TableCell>
                <TableCell className={NUM}>
                  {formatCount(sum((r) => r.activeContracts.length))}
                </TableCell>
                <TableCell className={NUM}>
                  {formatAedShort(sum((r) => r.contractedMonthly))}
                </TableCell>
                <TableCell className={NUM}>
                  {formatAedShort(sum((r) => r.openPipeline))}
                </TableCell>
                <TableCell className="font-mono text-xs tabular-nums">
                  {formatCount(sum((r) => r.renewalsDue.length))}
                </TableCell>
                <TableCell className={NUM}>
                  {formatCount(sum((r) => r.openCases.length))}
                </TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        )}
        <p className="text-muted-foreground flex flex-wrap items-center gap-1 text-xs">
          Tonnage and diversion now live in
          <Link
            href="/field-service/reports"
            className="text-info inline-flex items-center gap-0.5 hover:underline"
          >
            Field Service reports
            <ArrowUpRight className="size-3" aria-hidden />
          </Link>
          , and revenue in Invoicing.
        </p>
      </CardContent>
    </Card>
  );
}
