"use client";

import { Ban, FileSignature, Search, SearchX } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  CONTRACT_STATUS,
  ContractStatusPill,
  ENTITY,
  FilterChips,
  ListSkeleton,
  REVENUE_TYPE,
  SALES_USERS,
  useCrmLookups,
} from "@/app/crm/components";
import {
  formatAed,
  formatAedShort,
  formatCount,
  formatDate,
} from "@/app/crm/utils";
import {
  EmptyState,
  ErrorState,
  KpiCard,
  PageHeader,
} from "@/components/shared";
import { Badge } from "@/components/ui/badge";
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
import {
  contractStatusOn,
  daysToEnd,
  isInForce,
  renewalOf,
  renewalReminders,
  useContracts,
  useCrmCustomers,
} from "@/features/crm";
import { cn } from "@/lib/utils";
import type { Contract, ContractStatus, EntityCode } from "@/mocks";
import { RenewalReminders } from "./components";

type StatusFilter = ContractStatus | "all";

const FILTERS: { id: StatusFilter; label: string }[] = [
  { id: "all", label: "All" },
  ...(Object.keys(CONTRACT_STATUS) as ContractStatus[]).map((s) => ({
    id: s,
    label: CONTRACT_STATUS[s].label,
  })),
];

const OWNER_OPTIONS: ComboboxOption[] = [
  { value: "all", label: "All owners" },
  ...SALES_USERS.map((u) => ({ value: u.id, label: u.name })),
];

const ENTITY_OPTIONS: ComboboxOption[] = [
  { value: "all", label: "All entities" },
  ...(Object.keys(ENTITY) as EntityCode[]).map((e) => ({
    value: e,
    label: `${e} · ${ENTITY[e]}`,
  })),
];

/** `v2` or `R1` from `SC-000123-v2` / `SC-000123-R1`; `null` for an original. */
function contractMarker(number: string) {
  return number.match(/-(v\d+|R\d+)$/)?.[1] ?? null;
}

type Row = { contract: Contract; status: ContractStatus };

export default function Contracts() {
  const router = useRouter();
  const contracts = useContracts();
  const customers = useCrmCustomers();
  const lookups = useCrmLookups();

  const [status, setStatus] = useState<StatusFilter>("all");
  const [owner, setOwner] = useState("all");
  const [entity, setEntity] = useState("all");
  const [query, setQuery] = useState("");

  // The status shown is always the one on the mock "now"
  // (docs/product/crm.md section 5), never the stored one.
  const rows = useMemo<Row[]>(() => {
    const all = contracts.data ?? [];
    return [...all]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((contract) => ({
        contract,
        status: contractStatusOn(contract, all),
      }));
  }, [contracts.data]);

  const reminders = useMemo(
    () =>
      contracts.data && customers.data
        ? renewalReminders(contracts.data, customers.data)
        : undefined,
    [contracts.data, customers.data],
  );

  const stats = useMemo(() => {
    const all = contracts.data ?? [];
    const inForce = rows.filter((r) => isInForce(r.status));
    const expiring = inForce.filter((r) => {
      const days = daysToEnd(r.contract);
      return days >= 0 && days <= 30;
    });
    // A renewal still in draft does not count as renewed (same rule as the
    // renewal reminders, docs/product/crm.md section 5).
    const ended = rows.filter((r) => {
      if (r.status !== "expired" && r.status !== "terminated") return false;
      const renewal = renewalOf(r.contract, all);
      return !renewal || renewal.status === "draft";
    });
    return {
      inForce: inForce.length,
      // Contract value is the yearly figure for recurring deals (the quote
      // total by revenue type, docs/product/crm.md section 4).
      inForceValue: inForce.reduce((sum, r) => sum + r.contract.value, 0),
      expiring: expiring.length,
      expiringNoRenewal: expiring.filter((r) => r.contract.noRenewal).length,
      ended: ended.length,
      drafts: rows.filter((r) => r.status === "draft").length,
    };
  }, [rows, contracts.data]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return rows
      .filter((r) => owner === "all" || r.contract.ownerId === owner)
      .filter((r) => entity === "all" || r.contract.entity === entity)
      .filter((r) => {
        if (!term) return true;
        const customer = lookups.customer(r.contract.customerId);
        return `${r.contract.number} ${customer?.name ?? ""} ${customer?.number ?? ""}`
          .toLowerCase()
          .includes(term);
      });
  }, [rows, owner, entity, query, lookups]);

  const counts = useMemo(() => {
    const map = new Map<StatusFilter, number>([["all", filtered.length]]);
    for (const r of filtered) map.set(r.status, (map.get(r.status) ?? 0) + 1);
    return map;
  }, [filtered]);

  const visible = filtered.filter(
    (r) => status === "all" || r.status === status,
  );

  const loaded = contracts.isSuccess;
  const clearFilters = () => {
    setStatus("all");
    setOwner("all");
    setEntity("all");
    setQuery("");
  };

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "CRM", href: "/crm" },
          { label: "Contracts" },
        ]}
        title="Contracts"
        description="Signed terms per customer: what is in force, what is ending and what needs renewing."
        actions={
          <Button
            size="sm"
            variant="outline"
            nativeButton={false}
            render={<Link href="/crm/quotes" />}
          >
            <FileSignature data-icon="inline-start" />
            Approved quotes
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="In force"
          value={loaded ? formatCount(stats.inForce) : undefined}
          hint={
            loaded
              ? `${formatAedShort(stats.inForceValue)} a year · signed or active`
              : undefined
          }
        />
        <KpiCard
          label="Expiring in 30 days"
          value={loaded ? formatCount(stats.expiring) : undefined}
          hint={
            loaded
              ? stats.expiringNoRenewal
                ? `${stats.expiringNoRenewal} flagged no renewal`
                : "In force, ending soon"
              : undefined
          }
          tone={stats.expiring ? "destructive" : "default"}
        />
        <KpiCard
          label="Ended, not renewed"
          value={loaded ? formatCount(stats.ended) : undefined}
          hint="Expired or terminated, renewal not signed"
        />
        <KpiCard
          label="Drafts awaiting signature"
          value={loaded ? formatCount(stats.drafts) : undefined}
          hint="New contracts, renewals and versions"
          onClick={() => setStatus(status === "draft" ? "all" : "draft")}
          active={status === "draft"}
        />
      </div>

      {contracts.isError ? null : (
        <RenewalReminders reminders={reminders} lookups={lookups} />
      )}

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
              <Combobox
                size="sm"
                className="w-56"
                aria-label="Filter by entity"
                options={ENTITY_OPTIONS}
                value={entity}
                onValueChange={(v) => setEntity(v || "all")}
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
                  placeholder="Search number or customer…"
                  aria-label="Search contracts"
                  size="sm"
                  className="ps-9"
                />
              </span>
            </div>
          </div>

          {contracts.isPending ? (
            <ListSkeleton label="Loading contracts" />
          ) : contracts.isError ? (
            <ErrorState
              error={contracts.error}
              onRetry={() => contracts.refetch()}
            />
          ) : rows.length === 0 ? (
            <EmptyState
              icon={FileSignature}
              title="No contracts yet"
              description="A contract is created by converting an approved quote."
              action={
                <Button
                  variant="outline"
                  size="sm"
                  nativeButton={false}
                  render={<Link href="/crm/quotes" />}
                >
                  Go to quotes
                </Button>
              }
            />
          ) : visible.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title="No contracts match"
              description="Try a different search or clear the filters."
              action={
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Contract</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Term</TableHead>
                  <TableHead className="text-right">Days left</TableHead>
                  <TableHead className="text-right">Value</TableHead>
                  <TableHead>Revenue type</TableHead>
                  <TableHead>Flags</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map(({ contract, status: shown }) => {
                  const href = `/crm/contracts/${contract.id}`;
                  const customer = lookups.customer(contract.customerId);
                  const marker = contractMarker(contract.number);
                  return (
                    <TableRow
                      key={contract.id}
                      className="cursor-pointer"
                      onClick={() => router.push(href)}
                    >
                      <TableCell>
                        <Link
                          href={href}
                          onClick={(e) => e.stopPropagation()}
                          className="font-mono text-sm font-medium hover:underline"
                        >
                          {contract.number}
                        </Link>
                        <span className="text-muted-foreground block text-xs">
                          {contract.entity}
                        </span>
                      </TableCell>
                      <TableCell className="max-w-64">
                        <span className="block truncate text-sm">
                          {customer?.name ?? "-"}
                        </span>
                        <span className="text-muted-foreground block font-mono text-xs">
                          {customer?.number}
                        </span>
                      </TableCell>
                      <TableCell>
                        <ContractStatusPill status={shown} />
                      </TableCell>
                      <TableCell className="text-sm whitespace-nowrap">
                        {formatDate(contract.startDate)} to{" "}
                        {formatDate(contract.endDate)}
                      </TableCell>
                      <TableCell className="text-right">
                        <DaysLeft contract={contract} status={shown} />
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm tabular-nums">
                        {formatAed(contract.value)}
                      </TableCell>
                      <TableCell className="text-sm">
                        {REVENUE_TYPE[contract.revenueType].short}
                      </TableCell>
                      <TableCell>
                        <span className="flex flex-wrap items-center gap-1">
                          {marker ? (
                            <Badge
                              variant="outline"
                              title={
                                marker.startsWith("R")
                                  ? "Renewal"
                                  : "New version"
                              }
                            >
                              {marker}
                            </Badge>
                          ) : null}
                          {contract.noRenewal ? (
                            <Badge
                              variant="warning"
                              title={contract.noRenewal.reason}
                            >
                              <Ban aria-hidden />
                              No renewal
                            </Badge>
                          ) : null}
                        </span>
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

/** Days to the end while in force; days since the end once expired. */
function DaysLeft({
  contract,
  status,
}: {
  contract: Contract;
  status: ContractStatus;
}) {
  const days = daysToEnd(contract);
  if (isInForce(status)) {
    return (
      <span
        className={cn(
          "font-mono text-sm tabular-nums",
          days <= 30 && "text-destructive font-medium",
        )}
      >
        {formatCount(days)}
      </span>
    );
  }
  if (status === "expired") {
    return (
      <span className="text-muted-foreground text-sm whitespace-nowrap">
        ended {formatCount(-days)} days ago
      </span>
    );
  }
  return <span className="text-muted-foreground text-sm">-</span>;
}
