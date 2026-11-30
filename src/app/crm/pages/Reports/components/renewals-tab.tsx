"use client";

import type { LucideIcon } from "lucide-react";
import { CalendarClock, History } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { ContractStatusPill, UserChip } from "@/app/crm/components";
import { formatAedShort, formatDate, formatDaysFrom } from "@/app/crm/utils";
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
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { type RenewalReminder, renewalReminders } from "@/features/crm";
import { cn } from "@/lib/utils";
import type { ReportData } from "../hooks";
import { NUM } from "./report-ui";

/**
 * Renewal reminders (docs/product/crm.md section 5): contracts in force ending
 * within 30 days, and ones that ended in the last year without a renewal.
 * No-renewal contracts and passive customers are left out.
 */
export function RenewalsTab({ data }: { data: ReportData }) {
  const reminders = useMemo(
    () => renewalReminders(data.contracts, data.customers),
    [data],
  );
  const customerName = (id: string) =>
    data.customers.find((c) => c.id === id)?.name ?? "Unknown customer";

  return (
    <div className="space-y-4">
      <ReminderCard
        title="Expiring"
        description="In force and ending within the next 30 days. Open a contract to renew it."
        icon={CalendarClock}
        empty="Nothing ends in the next 30 days."
        reminders={reminders.filter((r) => r.kind === "expiring")}
        customerName={customerName}
      />
      <ReminderCard
        title="Ended"
        description="Expired or terminated in the last 365 days with no renewal in place, most recent first."
        icon={History}
        empty="No ended contracts are waiting for a renewal."
        reminders={reminders
          .filter((r) => r.kind === "ended")
          .sort((a, b) => b.days - a.days)}
        customerName={customerName}
      />
      <p className="text-muted-foreground text-xs">
        Contracts flagged no renewal and passive customers are left out.
      </p>
    </div>
  );
}

function ReminderCard({
  title,
  description,
  icon,
  empty,
  reminders,
  customerName,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  empty: string;
  reminders: RenewalReminder[];
  customerName: (id: string) => string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {title}{" "}
          <span className="text-muted-foreground font-mono text-sm font-normal tabular-nums">
            {reminders.length}
          </span>
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {reminders.length === 0 ? (
          <EmptyState
            icon={icon}
            title={empty}
            className="py-8"
            action={
              <Link
                href="/crm/contracts"
                className="text-info text-sm hover:underline"
              >
                All contracts
              </Link>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Contract</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>End date</TableHead>
                <TableHead className="text-end">When</TableHead>
                <TableHead className="text-end">Value</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reminders.map((r) => (
                <TableRow key={r.contract.id}>
                  <TableCell>
                    <Link
                      href={`/crm/contracts/${r.contract.id}`}
                      className="text-info font-mono text-xs hover:underline"
                    >
                      {r.contract.number}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Link
                      href={`/crm/customers/${r.contract.customerId}`}
                      className="hover:underline"
                    >
                      {customerName(r.contract.customerId)}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <UserChip userId={r.contract.ownerId} />
                  </TableCell>
                  <TableCell>
                    <ContractStatusPill status={r.status} />
                  </TableCell>
                  <TableCell className="text-sm">
                    {formatDate(r.contract.endDate)}
                  </TableCell>
                  <TableCell
                    className={cn(
                      "text-end text-xs font-medium",
                      r.kind === "expiring"
                        ? r.days <= 7
                          ? "text-destructive"
                          : "text-warning"
                        : "text-muted-foreground",
                    )}
                  >
                    {r.kind === "expiring" && r.days > 0
                      ? `ends ${formatDaysFrom(r.days)}`
                      : formatDaysFrom(r.days)}
                  </TableCell>
                  <TableCell className={NUM}>
                    {formatAedShort(r.contract.value)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
