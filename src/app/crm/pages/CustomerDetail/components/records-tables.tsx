"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import {
  CASE_TYPE,
  CaseStatusPill,
  ContractStatusPill,
  ENTITY,
  PriorityBadge,
  QuoteStatusPill,
  REVENUE_TYPE,
  StagePill,
  UserChip,
} from "@/app/crm/components";
import { formatAed, formatDate, formatRelative } from "@/app/crm/utils";
import { EmptyState } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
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
import { isCaseOverdue, type PipelineDeal, quoteTotal } from "@/features/crm";
import type { Contract, ContractStatus, Quote, SupportCase } from "@/mocks";

/** Card wrapper shared by the record tabs. */
function RecordCard({
  title,
  description,
  action,
  empty,
  children,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  /** Shown instead of the table when there are no rows. */
  empty: string | null;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        {action ? <CardAction>{action}</CardAction> : null}
      </CardHeader>
      <CardContent>
        {empty ? <EmptyState title={empty} className="py-8" /> : children}
      </CardContent>
    </Card>
  );
}

function RecordLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="font-mono text-xs hover:underline">
      {children}
    </Link>
  );
}

/** Stage is always the derived one (`deriveStage`, via `pipelineDeals`). */
export function OpportunitiesTable({
  deals,
  action,
}: {
  deals: PipelineDeal[];
  action?: ReactNode;
}) {
  return (
    <RecordCard
      title="Opportunities"
      description="Deals with this customer. The stage follows their quotes and contracts."
      action={action}
      empty={deals.length ? null : "No opportunities yet"}
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Opportunity</TableHead>
            <TableHead>Stage</TableHead>
            <TableHead>Owner</TableHead>
            <TableHead>Revenue</TableHead>
            <TableHead className="text-right">Value</TableHead>
            <TableHead>Expected close</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {deals.map(({ opp, stage, value }) => (
            <TableRow key={opp.id}>
              <TableCell className="max-w-72">
                <Link
                  href={`/crm/opportunities/${opp.id}`}
                  className="block truncate text-sm font-medium hover:underline"
                >
                  {opp.name}
                </Link>
                <span className="text-muted-foreground block font-mono text-xs">
                  {opp.number}
                </span>
              </TableCell>
              <TableCell>
                <StagePill stage={stage} />
              </TableCell>
              <TableCell>
                <UserChip userId={opp.ownerId} />
              </TableCell>
              <TableCell className="text-muted-foreground text-sm">
                {REVENUE_TYPE[opp.revenueType].short}
              </TableCell>
              <TableCell className="text-right font-mono text-sm tabular-nums">
                {formatAed(value)}
              </TableCell>
              <TableCell className="text-sm">
                {formatDate(opp.expectedCloseDate)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </RecordCard>
  );
}

export function QuotesTable({
  quotes,
  action,
}: {
  quotes: Quote[];
  action?: ReactNode;
}) {
  return (
    <RecordCard
      title="Quotes"
      description="Priced proposals, newest first."
      action={action}
      empty={quotes.length ? null : "No quotes yet"}
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Quote</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Owner</TableHead>
            <TableHead>Revenue</TableHead>
            <TableHead className="text-right">Lines</TableHead>
            <TableHead className="text-right">Total</TableHead>
            <TableHead>Valid until</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {quotes.map((quote) => (
            <TableRow key={quote.id}>
              <TableCell>
                <RecordLink href={`/crm/quotes/${quote.id}`}>
                  {quote.number}
                </RecordLink>
                <span className="text-muted-foreground block text-xs">
                  {ENTITY[quote.entity]}
                </span>
              </TableCell>
              <TableCell>
                <QuoteStatusPill status={quote.status} />
              </TableCell>
              <TableCell>
                <UserChip userId={quote.ownerId} />
              </TableCell>
              <TableCell className="text-muted-foreground text-sm">
                {REVENUE_TYPE[quote.revenueType].short}
              </TableCell>
              <TableCell className="text-right font-mono text-sm tabular-nums">
                {quote.lines.length}
              </TableCell>
              <TableCell className="text-right font-mono text-sm tabular-nums">
                {formatAed(quoteTotal(quote))}
              </TableCell>
              <TableCell className="text-sm">
                {formatDate(quote.validUntil)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </RecordCard>
  );
}

/** Status is always `contractStatusOn`, passed in as `statusOf`. */
export function ContractsTable({
  contracts,
  statusOf,
}: {
  contracts: Contract[];
  statusOf: (contract: Contract) => ContractStatus;
}) {
  return (
    <RecordCard
      title="Contracts"
      description="Signed agreements; their lines are what Field Service schedules."
      empty={contracts.length ? null : "No contracts yet"}
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Contract</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Term</TableHead>
            <TableHead>Revenue</TableHead>
            <TableHead className="text-right">Value</TableHead>
            <TableHead>Owner</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {contracts.map((contract) => (
            <TableRow key={contract.id}>
              <TableCell>
                <RecordLink href={`/crm/contracts/${contract.id}`}>
                  {contract.number}
                </RecordLink>
                <span className="text-muted-foreground block text-xs">
                  {ENTITY[contract.entity]}
                </span>
              </TableCell>
              <TableCell>
                <span className="flex flex-wrap items-center gap-1">
                  <ContractStatusPill status={statusOf(contract)} />
                  {contract.noRenewal ? (
                    <Badge variant="neutral">No renewal</Badge>
                  ) : null}
                </span>
              </TableCell>
              <TableCell className="text-sm whitespace-nowrap">
                {formatDate(contract.startDate)} to{" "}
                {formatDate(contract.endDate)}
              </TableCell>
              <TableCell className="text-muted-foreground text-sm">
                {REVENUE_TYPE[contract.revenueType].short}
              </TableCell>
              <TableCell className="text-right font-mono text-sm tabular-nums">
                {formatAed(contract.value)}
              </TableCell>
              <TableCell>
                <UserChip userId={contract.ownerId} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </RecordCard>
  );
}

export function CasesTable({
  cases,
  siteName,
  action,
}: {
  cases: SupportCase[];
  siteName: (id: string | null) => string | undefined;
  action?: ReactNode;
}) {
  return (
    <RecordCard
      title="Cases"
      description="Service requests, complaints and enquiries, newest first."
      action={action}
      empty={cases.length ? null : "No cases yet"}
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Case</TableHead>
            <TableHead>Subject</TableHead>
            <TableHead>Priority</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Assignee</TableHead>
            <TableHead>Opened</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {cases.map((c) => (
            <TableRow key={c.id}>
              <TableCell className="whitespace-nowrap">
                <RecordLink href={`/crm/cases/${c.id}`}>{c.number}</RecordLink>
                <span className="text-muted-foreground block text-xs">
                  {CASE_TYPE[c.type]}
                </span>
              </TableCell>
              <TableCell className="max-w-72">
                <span className="block truncate text-sm">{c.subject}</span>
                {c.servicePointId ? (
                  <span className="text-muted-foreground block truncate text-xs">
                    {siteName(c.servicePointId)}
                  </span>
                ) : null}
              </TableCell>
              <TableCell>
                <PriorityBadge priority={c.priority} />
              </TableCell>
              <TableCell>
                <span className="flex flex-wrap items-center gap-1">
                  <CaseStatusPill status={c.status} />
                  {isCaseOverdue(c) ? (
                    <Badge variant="destructive">Overdue</Badge>
                  ) : null}
                </span>
              </TableCell>
              <TableCell>
                <UserChip userId={c.assigneeId} />
              </TableCell>
              <TableCell className="text-muted-foreground text-sm">
                {formatRelative(c.createdAt)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </RecordCard>
  );
}
