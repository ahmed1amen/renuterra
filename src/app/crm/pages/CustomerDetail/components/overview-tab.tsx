"use client";

import {
  FileSignature,
  FileText,
  Handshake,
  LifeBuoy,
  type LucideIcon,
  MessageSquare,
} from "lucide-react";
import Link from "next/link";
import { ContractStatusPill, Fact, UserChip } from "@/app/crm/components";
import {
  formatAed,
  formatDate,
  formatDaysFrom,
  formatRelative,
} from "@/app/crm/utils";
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
import type { RenewalReminder } from "@/features/crm";
import type {
  Contract,
  Customer,
  Opportunity,
  Quote,
  SupportCase,
} from "@/mocks";

export type ActivityItem = {
  id: string;
  at: string;
  icon: LucideIcon;
  text: string;
  href: string;
  byId: string | null;
};

const MAX_ACTIVITY = 8;

/**
 * Recent commercial activity on the account, built from its own records:
 * opportunity notes, quotes, contracts and cases.
 */
export function recentActivity({
  opportunities,
  quotes,
  contracts,
  cases,
}: {
  opportunities: Opportunity[];
  quotes: Quote[];
  contracts: Contract[];
  cases: SupportCase[];
}): ActivityItem[] {
  const items: ActivityItem[] = [];
  for (const opp of opportunities) {
    const href = `/crm/opportunities/${opp.id}`;
    items.push({
      id: `${opp.id}-new`,
      at: opp.createdAt,
      icon: Handshake,
      text: `Opportunity ${opp.number} opened: ${opp.name}`,
      href,
      byId: opp.ownerId,
    });
    for (const [i, note] of opp.notes.entries()) {
      items.push({
        id: `${opp.id}-note-${i}`,
        at: note.at,
        icon: MessageSquare,
        text: `Note on ${opp.number}: ${note.text}`,
        href,
        byId: note.byId,
      });
    }
  }
  for (const quote of quotes) {
    items.push({
      id: `${quote.id}-new`,
      at: quote.createdAt,
      icon: FileText,
      text: `Quote ${quote.number} created`,
      href: `/crm/quotes/${quote.id}`,
      byId: quote.ownerId,
    });
  }
  for (const contract of contracts) {
    const href = `/crm/contracts/${contract.id}`;
    items.push({
      id: `${contract.id}-new`,
      at: contract.createdAt,
      icon: FileSignature,
      text: `Contract ${contract.number} drafted`,
      href,
      byId: contract.ownerId,
    });
    if (contract.signedAt) {
      items.push({
        id: `${contract.id}-signed`,
        at: contract.signedAt,
        icon: FileSignature,
        text: `Contract ${contract.number} signed`,
        href,
        byId: contract.ownerId,
      });
    }
  }
  for (const c of cases) {
    const href = `/crm/cases/${c.id}`;
    items.push({
      id: `${c.id}-new`,
      at: c.createdAt,
      icon: LifeBuoy,
      text: `Case ${c.number} opened: ${c.subject}`,
      href,
      byId: c.assigneeId,
    });
    if (c.resolvedAt) {
      items.push({
        id: `${c.id}-resolved`,
        at: c.resolvedAt,
        icon: LifeBuoy,
        text: `Case ${c.number} resolved`,
        href,
        byId: c.assigneeId,
      });
    }
  }
  return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, MAX_ACTIVITY);
}

export function OverviewTab({
  customer,
  renewals,
  activity,
}: {
  customer: Customer;
  renewals: RenewalReminder[];
  activity: ActivityItem[];
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <Card>
          <CardHeader>
            <CardTitle>Renewals due</CardTitle>
            <CardDescription>
              {customer.status === "passive"
                ? "Passive customers are left out of renewal reminders."
                : "Contracts in force ending within 30 days, or ended in the last year, not renewed."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {renewals.length ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Contract</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>End date</TableHead>
                    <TableHead className="text-right">Value</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {renewals.map((r) => (
                    <TableRow key={r.contract.id}>
                      <TableCell>
                        <Link
                          href={`/crm/contracts/${r.contract.id}`}
                          className="font-mono text-xs hover:underline"
                        >
                          {r.contract.number}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <ContractStatusPill status={r.status} />
                      </TableCell>
                      <TableCell className="text-sm">
                        {formatDate(r.contract.endDate)}
                        <span className="text-muted-foreground block text-xs">
                          {r.kind === "expiring" ? "Ends " : "Ended "}
                          {formatDaysFrom(r.days)}
                        </span>
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm tabular-nums">
                        {formatAed(r.contract.value)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p className="text-muted-foreground text-sm">
                Nothing to renew right now.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
            <CardDescription>
              The latest on this account's deals, quotes, contracts and cases.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {activity.length ? (
              <ol className="space-y-3">
                {activity.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.id} className="flex items-start gap-3">
                      <span className="bg-muted text-muted-foreground mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full">
                        <Icon className="size-3.5" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <Link
                          href={item.href}
                          className="line-clamp-2 text-sm hover:underline"
                        >
                          {item.text}
                        </Link>
                        <span className="text-muted-foreground flex items-center gap-2 text-xs">
                          {formatRelative(item.at)}
                          {item.byId ? (
                            <UserChip
                              userId={item.byId}
                              className="[&_span]:text-xs"
                            />
                          ) : null}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="text-muted-foreground text-sm">No activity yet.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="self-start">
        <CardHeader>
          <CardTitle>Account</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="space-y-3">
            <Fact label="Key account manager">
              <UserChip userId={customer.kamId} />
            </Fact>
            <Fact label="Credit controller">
              <UserChip userId={customer.creditControllerId} />
            </Fact>
            <Fact label="Payment terms">{customer.paymentTerms}</Fact>
            <Fact label="Credit limit">{formatAed(customer.creditLimit)}</Fact>
            <Fact label="TRN">
              <span className="font-mono text-xs">{customer.trn || "-"}</span>
            </Fact>
            <Fact label="Trade licence">
              <span className="font-mono text-xs">
                {customer.tradeLicence || "-"}
              </span>
            </Fact>
            <Fact label="Head office">
              {customer.address || "-"}
              <span className="text-muted-foreground block text-xs">
                {[customer.phone, customer.email].filter(Boolean).join(" · ")}
              </span>
            </Fact>
            <Fact label="Customer since">{formatDate(customer.createdAt)}</Fact>
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
