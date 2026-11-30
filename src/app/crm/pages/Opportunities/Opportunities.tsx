"use client";

import {
  Handshake,
  Plus,
  Rows3,
  Search,
  SearchX,
  SquareKanban,
} from "lucide-react";
import { useMemo, useState } from "react";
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
  dashboardMetrics,
  type PipelineDeal,
  pipelineDeals,
  STAGE_ORDER,
  useContracts,
  useOpportunities,
  useQuotes,
} from "@/features/crm";
import { cn } from "@/lib/utils";
import type { RevenueType } from "@/mocks";
import {
  ListSkeleton,
  REVENUE_TYPE,
  SALES_USERS,
  useCrmLookups,
} from "../../components";
import { formatAedShort, formatCount, formatPct } from "../../utils";
import {
  NewOpportunityDialog,
  PipelineBoard,
  PipelineTable,
} from "./components";

type View = "board" | "list";

const VIEWS: { id: View; label: string; icon: typeof Rows3 }[] = [
  { id: "board", label: "Board", icon: SquareKanban },
  { id: "list", label: "List", icon: Rows3 },
];

const OWNER_OPTIONS: ComboboxOption[] = [
  { value: "all", label: "All owners" },
  ...SALES_USERS.map((u) => ({ value: u.id, label: u.name })),
];

const REVENUE_OPTIONS: ComboboxOption[] = [
  { value: "all", label: "All revenue types" },
  ...(Object.keys(REVENUE_TYPE) as RevenueType[]).map((t) => ({
    value: t,
    label: REVENUE_TYPE[t].label,
  })),
];

export default function Opportunities() {
  const opportunities = useOpportunities();
  const quotes = useQuotes();
  const contracts = useContracts();
  const lookups = useCrmLookups();

  const [view, setView] = useState<View>("board");
  const [ownerId, setOwnerId] = useState("all");
  const [revenueType, setRevenueType] = useState<RevenueType | "all">("all");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);

  const deals = useMemo(
    () =>
      opportunities.data && quotes.data && contracts.data
        ? pipelineDeals(
            opportunities.data,
            quotes.data,
            contracts.data,
            lookups.item,
          )
        : undefined,
    [opportunities.data, quotes.data, contracts.data, lookups.item],
  );

  const accountOf = (deal: PipelineDeal) =>
    lookups.customer(deal.opp.customerId)?.name ?? deal.opp.accountName;

  // Revenue type scopes the tiles too (owner goes in through the metrics
  // filter); search only narrows the rows.
  const scoped = useMemo(
    () =>
      (deals ?? []).filter(
        (d) => revenueType === "all" || d.opp.revenueType === revenueType,
      ),
    [deals, revenueType],
  );

  const metrics = useMemo(
    () =>
      dashboardMetrics(scoped, [], [], {
        period: "year",
        ownerId: ownerId === "all" ? null : ownerId,
      }),
    [scoped, ownerId],
  );

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return scoped
      .filter((d) => ownerId === "all" || d.opp.ownerId === ownerId)
      .filter((d) => {
        if (!term) return true;
        const account =
          lookups.customer(d.opp.customerId)?.name ?? d.opp.accountName;
        return `${d.opp.name} ${d.opp.number} ${account} ${d.opp.contactName}`
          .toLowerCase()
          .includes(term);
      })
      .sort(
        (a, b) =>
          STAGE_ORDER.indexOf(a.stage) - STAGE_ORDER.indexOf(b.stage) ||
          a.opp.expectedCloseDate.localeCompare(b.opp.expectedCloseDate),
      );
  }, [scoped, ownerId, query, lookups]);

  const pending =
    opportunities.isPending ||
    quotes.isPending ||
    contracts.isPending ||
    !lookups.ready;
  const failed = [opportunities, quotes, contracts].find((q) => q.isError);
  const loaded = Boolean(deals) && !pending;
  const filtered = ownerId !== "all" || revenueType !== "all" || query !== "";

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "CRM", href: "/crm" },
          { label: "Opportunities" },
        ]}
        title="Opportunities"
        description="Deals in the pipeline. Stages follow each deal's quotes and contracts."
        actions={
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus data-icon="inline-start" />
            New opportunity
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Open pipeline"
          value={loaded ? formatAedShort(metrics.openPipeline) : undefined}
          hint={
            loaded ? `${formatCount(metrics.openCount)} open deals` : undefined
          }
        />
        <KpiCard
          label="Weighted forecast"
          value={loaded ? formatAedShort(metrics.weightedForecast) : undefined}
          hint="Open deals × probability"
        />
        <KpiCard
          label="Won this year"
          value={loaded ? formatAedShort(metrics.wonValue) : undefined}
          hint={
            loaded ? `${formatCount(metrics.wonCount)} deals won` : undefined
          }
        />
        <KpiCard
          label="Win rate"
          value={loaded ? formatPct(metrics.winRate) : undefined}
          hint={
            loaded
              ? `${metrics.wonCount} won, ${metrics.lostCount} lost this year`
              : undefined
          }
        />
      </div>

      <Card className="mt-4">
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <fieldset className="flex gap-1" aria-label="View">
              {VIEWS.map((v) => {
                const Icon = v.icon;
                return (
                  <button
                    key={v.id}
                    type="button"
                    aria-pressed={view === v.id}
                    onClick={() => setView(v.id)}
                    className={cn(
                      "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors",
                      view === v.id
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-muted",
                    )}
                  >
                    <Icon className="size-4" aria-hidden />
                    {v.label}
                  </button>
                );
              })}
            </fieldset>

            <div className="flex flex-wrap items-center gap-2">
              <Combobox
                size="sm"
                className="w-44"
                aria-label="Filter by owner"
                options={OWNER_OPTIONS}
                value={ownerId}
                onValueChange={(v) => setOwnerId(v || "all")}
              />
              <Combobox
                size="sm"
                className="w-56"
                aria-label="Filter by revenue type"
                options={REVENUE_OPTIONS}
                value={revenueType}
                onValueChange={(v) =>
                  setRevenueType((v || "all") as RevenueType | "all")
                }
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
                  placeholder="Search deal, account, contact…"
                  aria-label="Search opportunities"
                  size="sm"
                  className="ps-9"
                />
              </span>
            </div>
          </div>

          {failed ? (
            <ErrorState error={failed.error} onRetry={() => failed.refetch()} />
          ) : pending ? (
            <ListSkeleton label="Loading opportunities" />
          ) : !deals?.length ? (
            <EmptyState
              icon={Handshake}
              title="No opportunities yet"
              description="Convert a qualified lead or start a deal here."
              action={
                <Button size="sm" onClick={() => setCreating(true)}>
                  <Plus data-icon="inline-start" />
                  New opportunity
                </Button>
              }
            />
          ) : visible.length === 0 && filtered ? (
            <EmptyState
              icon={SearchX}
              title="No opportunities match"
              description="Try a different search or clear the filters."
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setQuery("");
                    setOwnerId("all");
                    setRevenueType("all");
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : view === "board" ? (
            <PipelineBoard deals={visible} accountOf={accountOf} />
          ) : (
            <PipelineTable deals={visible} accountOf={accountOf} />
          )}
        </CardContent>
      </Card>

      <NewOpportunityDialog open={creating} onOpenChange={setCreating} />
    </>
  );
}
