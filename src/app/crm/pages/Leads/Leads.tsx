"use client";

import { Search, SearchX, UserPlus, UserRoundSearch } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { LeadFormDialog } from "@/app/crm/components";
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
import { addDays, TODAY, useLeads } from "@/features/crm";
import type { Lead, LeadSource, LeadStatus } from "@/mocks";
import {
  FilterChips,
  LEAD_SOURCE,
  LEAD_STATUS,
  ListSkeleton,
  SALES_USERS,
} from "../../components";
import { formatCount, formatPct, formatShortDate } from "../../utils";
import { LeadsTable } from "./components";

type StatusFilter = LeadStatus | "all";

const STATUS_FILTERS: { id: StatusFilter; label: string }[] = [
  { id: "all", label: "All" },
  ...(Object.keys(LEAD_STATUS) as LeadStatus[]).map((id) => ({
    id,
    label: LEAD_STATUS[id].label,
  })),
];

const SOURCE_OPTIONS: ComboboxOption[] = [
  { value: "all", label: "All sources" },
  ...(Object.keys(LEAD_SOURCE) as LeadSource[]).map((s) => ({
    value: s,
    label: LEAD_SOURCE[s],
  })),
];

const OWNER_OPTIONS: ComboboxOption[] = [
  { value: "all", label: "All owners" },
  ...SALES_USERS.map((u) => ({ value: u.id, label: u.name })),
];

/** Statuses that end a lead without an opportunity. */
const CLOSED: LeadStatus[] = ["lost", "junk", "unqualified"];

/** Monday of the current week (the UAE work week starts Monday). */
const WEEK_START = addDays(
  TODAY,
  -((new Date(`${TODAY}T00:00:00Z`).getUTCDay() + 6) % 7),
);

const isOpen = (l: Lead) =>
  !l.convertedOpportunityId && !CLOSED.includes(l.status);

// `useSearchParams` needs a Suspense boundary for the route to prerender.
export default function Leads() {
  return (
    <Suspense fallback={null}>
      <LeadsList />
    </Suspense>
  );
}

function LeadsList() {
  const params = useSearchParams();
  const router = useRouter();
  const leads = useLeads();

  const [status, setStatus] = useState<StatusFilter>("all");
  const [source, setSource] = useState<LeadSource | "all">("all");
  const [owner, setOwner] = useState("all");
  const [query, setQuery] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);

  const openForm = useCallback(() => {
    setFormKey((k) => k + 1);
    setFormOpen(true);
  }, []);

  // The sidebar's primary action links to `?new=1`: open the dialog, then
  // drop the param so the same link works again.
  const wantsNew = params.get("new") === "1";
  const handledNew = useRef(false);
  useEffect(() => {
    if (!wantsNew) {
      handledNew.current = false;
      return;
    }
    if (handledNew.current) return;
    handledNew.current = true;
    openForm();
    router.replace("/crm/leads", { scroll: false });
  }, [wantsNew, openForm, router]);

  const all = useMemo(
    () =>
      [...(leads.data ?? [])].sort((a, b) =>
        b.lastActivityAt.localeCompare(a.lastActivityAt),
      ),
    [leads.data],
  );

  /** Source, owner and search applied; status is left to the chips. */
  const narrowed = useMemo(() => {
    const term = query.trim().toLowerCase();
    const digits = term.replace(/\D/g, "");
    return all
      .filter((l) => source === "all" || l.source === source)
      .filter((l) => owner === "all" || l.ownerId === owner)
      .filter(
        (l) =>
          !term ||
          `${l.firstName} ${l.lastName} ${l.company} ${l.email} ${l.phone}`
            .toLowerCase()
            .includes(term) ||
          (digits.length > 2 && l.phone.replace(/\D/g, "").includes(digits)),
      );
  }, [all, source, owner, query]);

  const counts = useMemo(() => {
    const map = new Map<StatusFilter, number>([["all", narrowed.length]]);
    for (const l of narrowed) map.set(l.status, (map.get(l.status) ?? 0) + 1);
    return map;
  }, [narrowed]);

  const visible = useMemo(
    () => narrowed.filter((l) => status === "all" || l.status === status),
    [narrowed, status],
  );

  const stats = useMemo(() => {
    const converted = all.filter((l) => l.convertedOpportunityId).length;
    return {
      open: all.filter(isOpen).length,
      newThisWeek: all.filter((l) => l.createdAt.slice(0, 10) >= WEEK_START)
        .length,
      hot: all.filter((l) => l.rating === "hot" && isOpen(l)).length,
      converted,
      rate: all.length ? converted / all.length : null,
    };
  }, [all]);

  const loaded = leads.isSuccess;
  const filtered =
    status !== "all" || source !== "all" || owner !== "all" || query !== "";

  function clearFilters() {
    setStatus("all");
    setSource("all");
    setOwner("all");
    setQuery("");
  }

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "CRM", href: "/crm" },
          { label: "Leads" },
        ]}
        title="Leads"
        description="Prospects to qualify before they become opportunities."
        actions={
          <Button size="sm" onClick={openForm}>
            <UserPlus data-icon="inline-start" />
            New lead
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total leads"
          value={loaded ? formatCount(all.length) : undefined}
          hint={loaded ? `${formatCount(stats.open)} still open` : undefined}
        />
        <KpiCard
          label="New this week"
          value={loaded ? formatCount(stats.newThisWeek) : undefined}
          hint={`Created since ${formatShortDate(WEEK_START)}`}
        />
        <KpiCard
          label="Hot leads"
          value={loaded ? formatCount(stats.hot) : undefined}
          hint="Rated hot, not converted or closed"
        />
        <KpiCard
          label="Converted"
          value={loaded ? formatCount(stats.converted) : undefined}
          hint={loaded ? `${formatPct(stats.rate)} of all leads` : undefined}
        />
      </div>

      <Card className="mt-4">
        <CardContent className="space-y-4">
          <FilterChips
            label="Filter by status"
            options={STATUS_FILTERS}
            value={status}
            onChange={setStatus}
            counts={counts}
          />

          <div className="flex flex-wrap items-center gap-2">
            <span className="relative flex w-72">
              <Search
                className="text-muted-foreground pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2"
                aria-hidden
              />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, company, email, phone…"
                aria-label="Search leads"
                size="sm"
                className="ps-9"
              />
            </span>
            <Combobox
              size="sm"
              className="w-44"
              aria-label="Filter by source"
              options={SOURCE_OPTIONS}
              value={source}
              onValueChange={(v) => setSource((v || "all") as LeadSource)}
            />
            <Combobox
              size="sm"
              className="w-48"
              aria-label="Filter by owner"
              options={OWNER_OPTIONS}
              value={owner}
              onValueChange={(v) => setOwner(v || "all")}
            />
            {filtered ? (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : null}
          </div>

          {leads.isPending ? (
            <ListSkeleton label="Loading leads" />
          ) : leads.isError ? (
            <ErrorState error={leads.error} onRetry={() => leads.refetch()} />
          ) : all.length === 0 ? (
            <EmptyState
              icon={UserRoundSearch}
              title="No leads yet"
              description="Add the first prospect to start qualifying."
              action={
                <Button size="sm" onClick={openForm}>
                  <UserPlus data-icon="inline-start" />
                  New lead
                </Button>
              }
            />
          ) : visible.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title="No leads match"
              description="Try a different search or clear the filters."
              action={
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              }
            />
          ) : (
            <LeadsTable leads={visible} />
          )}
        </CardContent>
      </Card>

      <LeadFormDialog
        key={formKey}
        open={formOpen}
        onOpenChange={setFormOpen}
        leads={all}
      />
    </>
  );
}
