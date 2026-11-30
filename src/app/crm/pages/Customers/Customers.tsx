"use client";

import { Building2, Search, SearchX } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import {
  CustomerFlags,
  CustomerFormDialog,
  CustomerStatusPill,
  contractedPerYear,
  FilterChips,
  ListSkeleton,
  SALES_USERS,
  SEGMENTS,
  TIER,
  UserChip,
} from "@/app/crm/components";
import { formatAedShort, formatCount } from "@/app/crm/utils";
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
import {
  contractStatusOn,
  isInForce,
  OPEN_STAGES,
  pipelineDeals,
  useContracts,
  useCrmCustomers,
  useCrmServiceItems,
  useCrmServicePoints,
  useOpportunities,
  useQuotes,
} from "@/features/crm";
import type {
  Contract,
  CustomerSegment,
  CustomerStatus,
  CustomerTier,
} from "@/mocks";

type StatusFilter = CustomerStatus | "all";

const STATUS_FILTERS: { id: StatusFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "passive", label: "Passive" },
];

const TIER_OPTIONS: ComboboxOption[] = [
  { value: "all", label: "All tiers" },
  ...(Object.keys(TIER) as CustomerTier[]).map((t) => ({
    value: t,
    label: TIER[t],
  })),
];

const SEGMENT_OPTIONS: ComboboxOption[] = [
  { value: "all", label: "All segments" },
  ...SEGMENTS.map((s) => ({ value: s, label: s })),
];

const KAM_OPTIONS: ComboboxOption[] = [
  { value: "all", label: "All account managers" },
  ...SALES_USERS.map((u) => ({ value: u.id, label: u.name })),
];

// `useSearchParams` needs a Suspense boundary for the route to prerender.
export default function Customers() {
  return (
    <Suspense fallback={null}>
      <CustomersList />
    </Suspense>
  );
}

/**
 * The commercial view of the customers Field Service collects from
 * (docs/product/crm.md section 6). `?new=1` opens the New customer dialog.
 */
function CustomersList() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const customers = useCrmCustomers();
  const servicePoints = useCrmServicePoints();
  const contracts = useContracts();
  const opportunities = useOpportunities();
  const quotes = useQuotes();
  const items = useCrmServiceItems();

  const [status, setStatus] = useState<StatusFilter>("active");
  const [tier, setTier] = useState<CustomerTier | "all">("all");
  const [segment, setSegment] = useState<CustomerSegment | "all">("all");
  const [kam, setKam] = useState("all");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const dialogOpen = creating || params.get("new") === "1";

  function setDialogOpen(open: boolean) {
    setCreating(open);
    if (!open && params.get("new")) router.replace(pathname, { scroll: false });
  }

  const all = useMemo(() => customers.data ?? [], [customers.data]);

  /** Per-customer rollups: sites, contracts in force and open pipeline. */
  const rollup = useMemo(() => {
    const allContracts = contracts.data ?? [];
    const sites = new Map<string, number>();
    for (const sp of servicePoints.data ?? []) {
      sites.set(sp.customerId, (sites.get(sp.customerId) ?? 0) + 1);
    }
    const inForce = new Map<string, Contract[]>();
    for (const c of allContracts) {
      // Always the derived status, never the stored one (section 5).
      if (!isInForce(contractStatusOn(c, allContracts))) continue;
      inForce.set(c.customerId, [...(inForce.get(c.customerId) ?? []), c]);
    }
    const itemById = new Map((items.data ?? []).map((i) => [i.id, i]));
    const pipeline = new Map<string, { value: number; count: number }>();
    const deals = pipelineDeals(
      opportunities.data ?? [],
      quotes.data ?? [],
      allContracts,
      (id) => itemById.get(id),
    );
    for (const deal of deals) {
      const id = deal.opp.customerId;
      if (!id || !OPEN_STAGES.includes(deal.stage)) continue;
      const cur = pipeline.get(id) ?? { value: 0, count: 0 };
      pipeline.set(id, { value: cur.value + deal.value, count: cur.count + 1 });
    }
    return { sites, inForce, pipeline };
  }, [
    servicePoints.data,
    contracts.data,
    opportunities.data,
    quotes.data,
    items.data,
  ]);

  const counts = useMemo(() => {
    const map = new Map<StatusFilter, number>([["all", all.length]]);
    for (const c of all) map.set(c.status, (map.get(c.status) ?? 0) + 1);
    return map;
  }, [all]);

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return all
      .filter((c) => status === "all" || c.status === status)
      .filter((c) => tier === "all" || c.tier === tier)
      .filter((c) => segment === "all" || c.segment === segment)
      .filter((c) => kam === "all" || c.kamId === kam)
      .filter(
        (c) =>
          !term ||
          `${c.name} ${c.number} ${c.email} ${c.industry} ${c.trn}`
            .toLowerCase()
            .includes(term),
      );
  }, [all, status, tier, segment, kam, query]);

  const active = all.filter((c) => c.status === "active");
  // Passive customers are left out of revenue (section 6).
  const activeContracts = active.flatMap((c) => rollup.inForce.get(c.id) ?? []);
  const contracted = activeContracts.reduce(
    (sum, c) => sum + contractedPerYear(c),
    0,
  );
  const keyAccounts = active.filter(
    (c) => c.tier === "platinum" || c.tier === "gold",
  ).length;
  const loaded =
    customers.isSuccess &&
    servicePoints.isSuccess &&
    contracts.isSuccess &&
    opportunities.isSuccess &&
    quotes.isSuccess;
  const filtered =
    status !== "all" ||
    tier !== "all" ||
    segment !== "all" ||
    kam !== "all" ||
    query !== "";

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "CRM", href: "/crm" },
          { label: "Customers" },
        ]}
        title="Customers"
        description="Accounts, their commercial terms, contracts in force and open pipeline. The same customers Field Service collects from."
        actions={
          <Button size="sm" onClick={() => setCreating(true)}>
            <Building2 data-icon="inline-start" />
            New customer
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Active customers"
          value={loaded ? formatCount(active.length) : undefined}
          hint={
            loaded ? `${formatCount(all.length)} accounts in all` : undefined
          }
          onClick={() => setStatus("active")}
          active={status === "active"}
        />
        <KpiCard
          label="Contracted per year"
          value={loaded ? formatAedShort(contracted) : undefined}
          hint={
            loaded
              ? `${formatCount(activeContracts.length)} contracts in force, active customers`
              : undefined
          }
        />
        <KpiCard
          label="Key accounts"
          value={loaded ? formatCount(keyAccounts) : undefined}
          hint="Active platinum or gold"
        />
        <KpiCard
          label="Passive"
          value={loaded ? formatCount(counts.get("passive") ?? 0) : undefined}
          hint="Kept with their history, never deleted"
          onClick={() => setStatus("passive")}
          active={status === "passive"}
        />
      </div>

      <Card className="mt-4">
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <FilterChips
              label="Filter by status"
              options={STATUS_FILTERS}
              value={status}
              onChange={setStatus}
              counts={counts}
            />

            <div className="flex flex-wrap items-center gap-2">
              <Combobox
                size="sm"
                className="w-36"
                aria-label="Filter by tier"
                options={TIER_OPTIONS}
                value={tier}
                onValueChange={(v) => setTier((v || "all") as typeof tier)}
              />
              <Combobox
                size="sm"
                className="w-40"
                aria-label="Filter by segment"
                options={SEGMENT_OPTIONS}
                value={segment}
                onValueChange={(v) =>
                  setSegment((v || "all") as typeof segment)
                }
              />
              <Combobox
                size="sm"
                className="w-52"
                aria-label="Filter by account manager"
                options={KAM_OPTIONS}
                value={kam}
                onValueChange={(v) => setKam(v || "all")}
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
                  placeholder="Search name, number, TRN…"
                  aria-label="Search customers"
                  size="sm"
                  className="ps-9"
                />
              </span>
            </div>
          </div>

          {customers.isPending ? (
            <ListSkeleton label="Loading customers" />
          ) : customers.isError ? (
            <ErrorState
              error={customers.error}
              onRetry={() => customers.refetch()}
            />
          ) : !loaded ? (
            <ListSkeleton label="Loading customers" />
          ) : visible.length === 0 ? (
            all.length && filtered ? (
              <EmptyState
                icon={SearchX}
                title="No customers match"
                description="Try a different search or clear the filters."
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setQuery("");
                      setStatus("all");
                      setTier("all");
                      setSegment("all");
                      setKam("all");
                    }}
                  >
                    Clear filters
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={Building2}
                title="No customers yet"
                description="Add the first account; its service points, quotes and contracts hang off it."
                action={
                  <Button size="sm" onClick={() => setCreating(true)}>
                    New customer
                  </Button>
                }
              />
            )
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead>Segment</TableHead>
                  <TableHead>Tier</TableHead>
                  <TableHead>Account manager</TableHead>
                  <TableHead className="text-right">Sites</TableHead>
                  <TableHead className="text-right">
                    Contracts in force
                  </TableHead>
                  <TableHead className="text-right">Open pipeline</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((customer) => {
                  const href = `/crm/customers/${customer.id}`;
                  const inForce = rollup.inForce.get(customer.id) ?? [];
                  const perYear = inForce.reduce(
                    (s, c) => s + contractedPerYear(c),
                    0,
                  );
                  const pipe = rollup.pipeline.get(customer.id);
                  return (
                    <TableRow
                      key={customer.id}
                      className="cursor-pointer"
                      onClick={() => router.push(href)}
                    >
                      <TableCell className="max-w-72">
                        <Link
                          href={href}
                          onClick={(e) => e.stopPropagation()}
                          className="block truncate text-sm font-medium hover:underline"
                        >
                          {customer.name}
                        </Link>
                        <span className="text-muted-foreground block font-mono text-xs">
                          {customer.number} · {customer.emirate}
                        </span>
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {customer.segment ?? "-"}
                      </TableCell>
                      <TableCell className="text-sm">
                        {TIER[customer.tier]}
                      </TableCell>
                      <TableCell>
                        <UserChip userId={customer.kamId} />
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm tabular-nums">
                        {rollup.sites.get(customer.id) ?? 0}
                      </TableCell>
                      <TableCell className="text-right">
                        <span className="block font-mono text-sm tabular-nums">
                          {inForce.length}
                        </span>
                        {perYear ? (
                          <span className="text-muted-foreground block text-xs">
                            {formatAedShort(perYear)} / yr
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-right">
                        {pipe ? (
                          <>
                            <span className="block font-mono text-sm tabular-nums">
                              {formatAedShort(pipe.value)}
                            </span>
                            <span className="text-muted-foreground block text-xs">
                              {pipe.count} {pipe.count === 1 ? "deal" : "deals"}
                            </span>
                          </>
                        ) : (
                          <span className="text-muted-foreground text-sm">
                            -
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className="flex flex-wrap items-center gap-1">
                          <CustomerStatusPill status={customer.status} />
                          <CustomerFlags flags={customer.flags} />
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

      {dialogOpen ? (
        <CustomerFormDialog open onOpenChange={setDialogOpen} />
      ) : null}
    </>
  );
}
