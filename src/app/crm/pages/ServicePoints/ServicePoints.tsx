"use client";

import { MapPinPlus, Search, SearchX } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { EMIRATES, FilterChips, ListSkeleton } from "@/app/crm/components";
import { formatCount } from "@/app/crm/utils";
import {
  EmptyState,
  ErrorState,
  KpiCard,
  PageHeader,
  StreamSwatch,
  WASTE_STREAMS,
} from "@/components/shared";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import {
  useCases,
  useContracts,
  useCrmCustomers,
  useCrmServiceItems,
  useCrmServicePoints,
} from "@/features/crm";
import { useAppointments } from "@/features/field-service";
import type { Appointment } from "@/mocks";
import {
  AddServicePointDialog,
  buildSiteRows,
  filterRows,
  hasNoActiveService,
  isFailedLast30,
  isFiltered,
  isVisitThisWeek,
  type MapFocus,
  NO_FILTERS,
  type ServiceState,
  type SiteFilters,
  SiteInsights,
  SitesMap,
  SitesTable,
} from "./components";

type StatusFilter = SiteFilters["status"];

const STATUS_FILTERS: { id: StatusFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "inactive", label: "Inactive" },
];

const EMIRATE_OPTIONS: ComboboxOption[] = [
  { value: "all", label: "All emirates" },
  ...EMIRATES.map((e) => ({ value: e, label: e })),
];

const STREAM_OPTIONS: ComboboxOption[] = [
  { value: "all", label: "All streams" },
  ...WASTE_STREAMS.map((s) => ({
    value: s.id,
    label: s.label,
    icon: <StreamSwatch stream={s.id} />,
  })),
];

const STATE_OPTIONS: { value: ServiceState; label: string }[] = [
  { value: "all", label: "Any service state" },
  { value: "in-service", label: "In service" },
  { value: "no-service", label: "No active service" },
  { value: "needs-pin", label: "Needs a map pin" },
  { value: "visits-week", label: "Visit this week" },
  { value: "failed-30", label: "Failed visit, last 30 days" },
];

/**
 * Every service point in the system on one map, with insights and the full
 * list (docs/product/crm.md section 6). The same site records Field Service
 * schedules, read through the shared customer store.
 */
export default function ServicePoints() {
  const servicePoints = useCrmServicePoints();
  const customers = useCrmCustomers();
  const contracts = useContracts();
  const cases = useCases();
  const items = useCrmServiceItems();
  const appointments = useAppointments();
  const queries = [
    servicePoints,
    customers,
    contracts,
    cases,
    items,
    appointments,
  ];

  const [filters, setFilters] = useState<SiteFilters>(NO_FILTERS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [focus, setFocus] = useState<MapFocus>(null);
  const [adding, setAdding] = useState(false);
  const mapCard = useRef<HTMLDivElement>(null);

  const loaded = queries.every((q) => q.isSuccess && q.data);
  const failed = queries.find((q) => q.isError);

  const rows = useMemo(
    () =>
      buildSiteRows({
        servicePoints: servicePoints.data ?? [],
        customers: customers.data ?? [],
        items: items.data ?? [],
        contracts: contracts.data ?? [],
        cases: cases.data ?? [],
        appointments: appointments.data ?? [],
      }),
    [
      servicePoints.data,
      customers.data,
      items.data,
      contracts.data,
      cases.data,
      appointments.data,
    ],
  );

  const aptsBySite = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    for (const a of appointments.data ?? []) {
      map.set(a.servicePointId, [...(map.get(a.servicePointId) ?? []), a]);
    }
    return map;
  }, [appointments.data]);

  const visible = useMemo(
    () => filterRows(rows, filters, aptsBySite),
    [rows, filters, aptsBySite],
  );

  // Status chip counts follow every filter but the status itself.
  const statusCounts = useMemo(() => {
    const base = filterRows(rows, { ...filters, status: "all" }, aptsBySite);
    const map = new Map<StatusFilter, number>([["all", base.length]]);
    for (const r of base) map.set(r.sp.status, (map.get(r.sp.status) ?? 0) + 1);
    return map;
  }, [rows, filters, aptsBySite]);

  const customerOptions = useMemo<ComboboxOption[]>(() => {
    const withSites = new Set(rows.map((r) => r.sp.customerId));
    return [
      { value: "all", label: "All customers" },
      ...(customers.data ?? [])
        .filter((c) => withSites.has(c.id))
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((c) => ({ value: c.id, label: c.name, description: c.number })),
    ];
  }, [rows, customers.data]);

  const kpis = useMemo(() => {
    const known = new Set(rows.map((r) => r.sp.id));
    const apts = (appointments.data ?? []).filter((a) =>
      known.has(a.servicePointId),
    );
    const week = apts.filter(isVisitThisWeek);
    const failedVisits = apts.filter(isFailedLast30);
    return {
      total: rows.length,
      active: rows.filter((r) => r.sp.status === "active").length,
      inService: rows.filter((r) => r.inServiceCount > 0).length,
      noService: rows.filter(hasNoActiveService).length,
      needsPin: rows.filter((r) => r.pinIssue).length,
      week: week.length,
      weekSites: new Set(week.map((a) => a.servicePointId)).size,
      failed: failedVisits.length,
      failedSites: new Set(failedVisits.map((a) => a.servicePointId)).size,
    };
  }, [rows, appointments.data]);

  const set = <K extends keyof SiteFilters>(key: K, value: SiteFilters[K]) =>
    setFilters((f) => ({ ...f, [key]: value }));
  const toggleState = (state: ServiceState) =>
    setFilters((f) => ({ ...f, state: f.state === state ? "all" : state }));

  function selectFromList(id: string) {
    setSelectedId(id);
    setFocus((f) => ({ id, nonce: (f?.nonce ?? 0) + 1 }));
    mapCard.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const value = (n: number) => (loaded ? formatCount(n) : undefined);
  const mappedCount = visible.filter((r) => !r.pinIssue).length;
  const selected = visible.find((r) => r.sp.id === selectedId);

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "CRM", href: "/crm" },
          { label: "Service points" },
        ]}
        title="Service points"
        description="Every site we collect from, with its services, orders and contracted value. The same sites Field Service schedules."
        actions={
          <Button size="sm" onClick={() => setAdding(true)}>
            <MapPinPlus data-icon="inline-start" />
            Add service point
          </Button>
        }
      />

      <div className="grid grid-cols-3 gap-4 xl:grid-cols-6">
        <KpiCard
          label="Service points"
          value={value(kpis.total)}
          hint={loaded ? `${formatCount(kpis.active)} active` : undefined}
          onClick={() => setFilters(NO_FILTERS)}
          active={loaded && !isFiltered(filters)}
        />
        <KpiCard
          label="In service"
          value={value(kpis.inService)}
          hint="At least one line in service"
          onClick={() => toggleState("in-service")}
          active={filters.state === "in-service"}
        />
        <KpiCard
          label="No active service"
          value={value(kpis.noService)}
          hint="Active sites: commercial follow-up"
          onClick={() => toggleState("no-service")}
          active={filters.state === "no-service"}
        />
        <KpiCard
          label="Needs a map pin"
          value={value(kpis.needsPin)}
          hint="Pin check fails; not on the map"
          tone={kpis.needsPin ? "destructive" : "default"}
          onClick={() => toggleState("needs-pin")}
          active={filters.state === "needs-pin"}
        />
        <KpiCard
          label="Visits this week"
          value={value(kpis.week)}
          hint={
            loaded
              ? `Next 7 days, at ${formatCount(kpis.weekSites)} sites`
              : undefined
          }
          onClick={() => toggleState("visits-week")}
          active={filters.state === "visits-week"}
        />
        <KpiCard
          label="Failed visits"
          value={value(kpis.failed)}
          hint={
            loaded
              ? `Last 30 days, at ${formatCount(kpis.failedSites)} sites`
              : undefined
          }
          tone={kpis.failed ? "destructive" : "default"}
          onClick={() => toggleState("failed-30")}
          active={filters.state === "failed-30"}
        />
      </div>

      {failed ? (
        <Card className="mt-4">
          <CardContent>
            <ErrorState
              error={failed.error}
              onRetry={() => {
                for (const q of queries) if (q.isError) q.refetch();
              }}
            />
          </CardContent>
        </Card>
      ) : (
        <>
          <Card ref={mapCard} className="mt-4 scroll-mt-4">
            <CardHeader>
              <CardTitle>Map</CardTitle>
              <CardDescription>
                {loaded
                  ? `${formatCount(mappedCount)} of ${formatCount(visible.length)} service points on the map${
                      selected ? `; selected: ${selected.sp.name}` : ""
                    }. Hover a pin for the site; click to keep it open.`
                  : "Loading service points"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <SitesMap
                rows={visible}
                loading={!loaded}
                selectedId={selectedId}
                highlightId={highlightId}
                focus={focus}
                onSelect={setSelectedId}
                onShowNeedsPin={() => set("state", "needs-pin")}
              />
            </CardContent>
          </Card>

          <div className="mt-4">
            <SiteInsights
              rows={visible}
              appointments={appointments.data ?? []}
              loading={!loaded}
            />
          </div>

          <Card className="mt-4">
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <FilterChips
                  label="Filter by status"
                  options={STATUS_FILTERS}
                  value={filters.status}
                  onChange={(v) => set("status", v)}
                  counts={statusCounts}
                />
                <span className="relative flex w-72">
                  <Search
                    className="text-muted-foreground pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2"
                    aria-hidden
                  />
                  <Input
                    type="search"
                    value={filters.query}
                    onChange={(e) => set("query", e.target.value)}
                    placeholder="Search name, number, customer, address…"
                    aria-label="Search service points"
                    size="sm"
                    className="ps-9"
                  />
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Combobox
                  size="sm"
                  className="w-60"
                  aria-label="Filter by customer"
                  options={customerOptions}
                  value={filters.customerId}
                  onValueChange={(v) => set("customerId", v || "all")}
                />
                <Combobox
                  size="sm"
                  className="w-40"
                  aria-label="Filter by emirate"
                  options={EMIRATE_OPTIONS}
                  value={filters.emirate}
                  onValueChange={(v) => set("emirate", v || "all")}
                />
                <Combobox
                  size="sm"
                  className="w-52"
                  aria-label="Filter by waste stream in service"
                  options={STREAM_OPTIONS}
                  value={filters.stream}
                  onValueChange={(v) => set("stream", v || "all")}
                />
                <Combobox
                  size="sm"
                  className="w-56"
                  aria-label="Filter by service state"
                  options={STATE_OPTIONS}
                  value={filters.state}
                  onValueChange={(v) =>
                    set("state", (v || "all") as ServiceState)
                  }
                />
                {isFiltered(filters) ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setFilters(NO_FILTERS)}
                  >
                    Clear filters
                  </Button>
                ) : null}
              </div>

              {!loaded ? (
                <ListSkeleton label="Loading service points" />
              ) : visible.length === 0 ? (
                rows.length ? (
                  <EmptyState
                    icon={SearchX}
                    title="No service points match"
                    description="Try a different search or clear the filters."
                    action={
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setFilters(NO_FILTERS)}
                      >
                        Clear filters
                      </Button>
                    }
                  />
                ) : (
                  <EmptyState
                    icon={MapPinPlus}
                    title="No service points yet"
                    description="Sites are added on their customer's Service points tab."
                    action={
                      <Button size="sm" onClick={() => setAdding(true)}>
                        Add service point
                      </Button>
                    }
                  />
                )
              ) : (
                <SitesTable
                  rows={visible}
                  selectedId={selectedId}
                  onHover={setHighlightId}
                  onSelect={selectFromList}
                />
              )}
            </CardContent>
          </Card>
        </>
      )}

      {adding ? (
        <AddServicePointDialog
          customers={customers.data ?? []}
          onOpenChange={setAdding}
        />
      ) : null}
    </>
  );
}
