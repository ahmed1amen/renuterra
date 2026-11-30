"use client";

import { BellRing } from "lucide-react";
import Link from "next/link";
import {
  ContractStatusPill,
  type CrmLookups,
  UserChip,
} from "@/app/crm/components";
import { formatDate, formatDaysFrom } from "@/app/crm/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { ReminderKind, RenewalReminder } from "@/features/crm";
import { cn } from "@/lib/utils";

const GROUPS: { kind: ReminderKind; label: string; hint: string }[] = [
  {
    kind: "expiring",
    label: "Expiring",
    hint: "In force and ending within 30 days",
  },
  {
    kind: "ended",
    label: "Ended, not renewed",
    hint: "Expired or terminated in the last 365 days",
  },
];

/**
 * Renewal reminders for account managers (docs/product/crm.md section 5):
 * no-renewal contracts and passive customers are already left out by
 * `renewalReminders`.
 */
export function RenewalReminders({
  reminders,
  lookups,
}: {
  /** `undefined` while loading. */
  reminders: RenewalReminder[] | undefined;
  lookups: CrmLookups;
}) {
  return (
    <Card className="mt-4">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BellRing className="size-4" aria-hidden />
          Renewal reminders
        </CardTitle>
        <CardDescription>
          Contracts the account manager should renew or close out. Contracts
          flagged no renewal and passive customers are left out.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {reminders === undefined ? (
          <Skeleton className="h-32 w-full" />
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            {GROUPS.map((group) => {
              const rows = reminders.filter((r) => r.kind === group.kind);
              return (
                <section key={group.kind} aria-label={group.label}>
                  <h3 className="flex items-baseline gap-2 text-sm font-medium">
                    {group.label}
                    <span className="text-muted-foreground font-mono text-[11px] tabular-nums">
                      {rows.length}
                    </span>
                  </h3>
                  <p className="text-muted-foreground mb-2 text-xs">
                    {group.hint}
                  </p>
                  {rows.length === 0 ? (
                    <p className="text-muted-foreground py-3 text-sm">
                      Nothing to chase.
                    </p>
                  ) : (
                    <ul className="divide-border divide-y">
                      {rows.map((r) => (
                        <ReminderRow
                          key={r.contract.id}
                          reminder={r}
                          lookups={lookups}
                        />
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ReminderRow({
  reminder,
  lookups,
}: {
  reminder: RenewalReminder;
  lookups: CrmLookups;
}) {
  const { contract, days, kind, status } = reminder;
  const customer = lookups.customer(contract.customerId);
  // The account manager is the customer's KAM; fall back to the contract owner.
  const managerId = customer?.kamId ?? contract.ownerId;
  const urgent = kind === "expiring" && days <= 7;
  return (
    <li className="flex items-center justify-between gap-3 py-2">
      <div className="min-w-0">
        <Link
          href={`/crm/contracts/${contract.id}`}
          className="font-mono text-sm font-medium hover:underline"
        >
          {contract.number}
        </Link>
        <span className="text-muted-foreground block truncate text-xs">
          {customer?.name ?? "Unknown customer"} · ends{" "}
          {formatDate(contract.endDate)}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <span
          className={cn(
            "text-sm tabular-nums",
            urgent ? "text-destructive font-medium" : "text-muted-foreground",
          )}
        >
          {kind === "expiring" ? "Ends" : "Ended"} {formatDaysFrom(days)}
        </span>
        <ContractStatusPill status={status} />
        <UserChip userId={managerId} className="w-36 shrink-0" />
      </div>
    </li>
  );
}
