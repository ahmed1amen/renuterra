"use client";

import { FilePlus2, Search, SearchX } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  FilterChips,
  ListSkeleton,
  QUOTE_STATUS,
  QuoteStatusPill,
  SALES_USERS,
  UserChip,
  useCrmLookups,
} from "@/app/crm/components";
import {
  formatAed,
  formatAedShort,
  formatCount,
  formatDate,
  formatPct,
} from "@/app/crm/utils";
import {
  EmptyState,
  ErrorState,
  KpiCard,
  PageHeader,
} from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { quoteTotal, TODAY, useOpportunities, useQuotes } from "@/features/crm";
import { cn } from "@/lib/utils";
import type { Quote, QuoteStatus } from "@/mocks";

type StatusFilter = QuoteStatus | "all";

const FILTERS: { id: StatusFilter; label: string }[] = [
  { id: "all", label: "All" },
  ...(Object.keys(QUOTE_STATUS) as QuoteStatus[]).map((s) => ({
    id: s,
    label: QUOTE_STATUS[s].label,
  })),
];

const OWNER_OPTIONS: ComboboxOption[] = [
  { value: "all", label: "All owners" },
  ...SALES_USERS.map((u) => ({ value: u.id, label: u.name })),
];

/** Not yet won or lost: still in front of the customer or being drafted. */
const OPEN: QuoteStatus[] = ["draft", "sent", "approved"];
/** Quotes that reached the customer (docs/product/crm.md section 4). */
const SENT_OUT: QuoteStatus[] = ["sent", "approved", "rejected", "converted"];

/** A sent quote past its valid-until date is waiting on a dead offer. */
function isExpired(quote: Quote) {
  return quote.status === "sent" && quote.validUntil < TODAY;
}

export default function Quotes() {
  const router = useRouter();
  const quotes = useQuotes();
  const opportunities = useOpportunities();
  const lookups = useCrmLookups();

  const [status, setStatus] = useState<StatusFilter>("all");
  const [owner, setOwner] = useState("all");
  const [query, setQuery] = useState("");

  const rows = useMemo(
    () =>
      [...(quotes.data ?? [])]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((quote) => ({ quote, value: quoteTotal(quote) })),
    [quotes.data],
  );

  const oppOf = useMemo(
    () => new Map((opportunities.data ?? []).map((o) => [o.id, o])),
    [opportunities.data],
  );

  /** Owner and search narrow the chips' counts too; status doesn't. */
  const scoped = useMemo(() => {
    const term = query.trim().toLowerCase();
    return rows.filter(({ quote }) => {
      if (owner !== "all" && quote.ownerId !== owner) return false;
      if (!term) return true;
      const opp = quote.opportunityId
        ? oppOf.get(quote.opportunityId)
        : undefined;
      const account =
        lookups.customer(quote.customerId)?.name ?? quote.accountName;
      return `${quote.number} ${account} ${quote.contactName} ${opp?.name ?? ""} ${opp?.number ?? ""}`
        .toLowerCase()
        .includes(term);
    });
  }, [rows, owner, query, oppOf, lookups]);

  const counts = useMemo(() => {
    const map = new Map<StatusFilter, number>([["all", scoped.length]]);
    for (const { quote } of scoped)
      map.set(quote.status, (map.get(quote.status) ?? 0) + 1);
    return map;
  }, [scoped]);

  const visible = scoped.filter(
    ({ quote }) => status === "all" || quote.status === status,
  );

  const kpis = useMemo(() => {
    const sum = (list: typeof rows) => list.reduce((n, r) => n + r.value, 0);
    const open = scoped.filter((r) => OPEN.includes(r.quote.status));
    const sent = scoped.filter((r) => r.quote.status === "sent");
    const approved = scoped.filter((r) => r.quote.status === "approved");
    const sentOut = scoped.filter((r) => SENT_OUT.includes(r.quote.status));
    const converted = scoped.filter((r) => r.quote.status === "converted");
    return {
      openValue: sum(open),
      openCount: open.length,
      sentCount: sent.length,
      sentValue: sum(sent),
      expired: sent.filter((r) => isExpired(r.quote)).length,
      approvedCount: approved.length,
      approvedValue: sum(approved),
      conversion: sentOut.length ? converted.length / sentOut.length : null,
      converted: converted.length,
      sentOut: sentOut.length,
    };
  }, [scoped]);

  const loaded = quotes.isSuccess && lookups.ready;

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "CRM", href: "/crm" },
          { label: "Quotes" },
        ]}
        title="Quotes"
        description="Priced offers to customers, from draft to signed contract."
        actions={
          <Button
            size="sm"
            nativeButton={false}
            render={<Link href="/crm/quotes/new" />}
          >
            <FilePlus2 data-icon="inline-start" />
            New quote
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Open quotes value"
          value={loaded ? formatAedShort(kpis.openValue) : undefined}
          hint={
            loaded
              ? `${formatCount(kpis.openCount)} draft, sent or approved`
              : undefined
          }
        />
        <KpiCard
          label="Sent, awaiting answer"
          value={loaded ? formatCount(kpis.sentCount) : undefined}
          hint={
            loaded
              ? [
                  formatAedShort(kpis.sentValue),
                  kpis.expired ? `${kpis.expired} past valid until` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")
              : undefined
          }
          tone={kpis.expired ? "destructive" : "default"}
          onClick={() => setStatus(status === "sent" ? "all" : "sent")}
          active={status === "sent"}
        />
        <KpiCard
          label="Approved, not converted"
          value={loaded ? formatCount(kpis.approvedCount) : undefined}
          hint={
            loaded
              ? `${formatAedShort(kpis.approvedValue)} ready for a contract`
              : undefined
          }
          onClick={() => setStatus(status === "approved" ? "all" : "approved")}
          active={status === "approved"}
        />
        <KpiCard
          label="Conversion rate"
          value={loaded ? formatPct(kpis.conversion) : undefined}
          hint={
            loaded
              ? `${kpis.converted} of ${kpis.sentOut} sent quotes became contracts`
              : undefined
          }
        />
      </div>

      <Card className="mt-4">
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <FilterChips
              label="Filter by status"
              options={FILTERS}
              value={status}
              onChange={setStatus}
              counts={counts}
            />
            <div className="flex flex-wrap items-center gap-2">
              <Combobox
                size="sm"
                className="w-44"
                aria-label="Filter by owner"
                options={OWNER_OPTIONS}
                value={owner}
                onValueChange={(v) => setOwner(v || "all")}
              />
              <span className="relative flex w-64">
                <Search
                  className="text-muted-foreground pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2"
                  aria-hidden
                />
                <Input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search number, account, deal…"
                  aria-label="Search quotes"
                  size="sm"
                  className="ps-9"
                />
              </span>
            </div>
          </div>

          {quotes.isPending || !lookups.ready ? (
            <ListSkeleton label="Loading quotes" />
          ) : quotes.isError ? (
            <ErrorState error={quotes.error} onRetry={() => quotes.refetch()} />
          ) : rows.length === 0 ? (
            <EmptyState
              icon={FilePlus2}
              title="No quotes yet"
              description="Price a customer's services to send the first one."
              action={
                <Button
                  size="sm"
                  nativeButton={false}
                  render={<Link href="/crm/quotes/new" />}
                >
                  New quote
                </Button>
              }
            />
          ) : visible.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title="No quotes match"
              description="Try a different search or clear the filters."
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setQuery("");
                    setStatus("all");
                    setOwner("all");
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Number</TableHead>
                  <TableHead>Account</TableHead>
                  <TableHead>Opportunity</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Lines</TableHead>
                  <TableHead className="text-right">Value</TableHead>
                  <TableHead>Valid until</TableHead>
                  <TableHead>Owner</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map(({ quote, value }) => {
                  const href = `/crm/quotes/${quote.id}`;
                  const customer = lookups.customer(quote.customerId);
                  const opp = quote.opportunityId
                    ? oppOf.get(quote.opportunityId)
                    : undefined;
                  const expired = isExpired(quote);
                  return (
                    <TableRow
                      key={quote.id}
                      className="cursor-pointer"
                      onClick={() => router.push(href)}
                    >
                      <TableCell>
                        <Link
                          href={href}
                          onClick={(e) => e.stopPropagation()}
                          className="font-mono text-sm font-medium hover:underline"
                        >
                          {quote.number}
                        </Link>
                      </TableCell>
                      <TableCell className="max-w-64">
                        {customer ? (
                          <Link
                            href={`/crm/customers/${customer.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="block truncate text-sm hover:underline"
                          >
                            {customer.name}
                          </Link>
                        ) : (
                          <span className="block truncate text-sm">
                            {quote.accountName}
                          </span>
                        )}
                        <span className="text-muted-foreground block truncate text-xs">
                          {customer ? quote.contactName || "-" : "Prospect"}
                        </span>
                      </TableCell>
                      <TableCell className="max-w-56">
                        {opp ? (
                          <Link
                            href={`/crm/opportunities/${opp.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="block truncate text-sm hover:underline"
                          >
                            {opp.name}
                          </Link>
                        ) : (
                          <span className="text-muted-foreground text-sm">
                            -
                          </span>
                        )}
                        {opp ? (
                          <span className="text-muted-foreground block font-mono text-xs">
                            {opp.number}
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <QuoteStatusPill status={quote.status} />
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm tabular-nums">
                        {quote.lines.length}
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm tabular-nums">
                        {formatAed(value)}
                      </TableCell>
                      <TableCell
                        className={cn(
                          "text-sm whitespace-nowrap",
                          expired && "text-destructive font-medium",
                        )}
                      >
                        {formatDate(quote.validUntil)}
                        {expired ? (
                          <span className="block text-xs font-normal">
                            Expired
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <UserChip userId={quote.ownerId} />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}
