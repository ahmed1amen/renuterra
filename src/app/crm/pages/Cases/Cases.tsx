"use client";

import { LifeBuoy, Plus, Search, SearchX } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import {
  CASE_ASSIGNEES,
  CASE_PRIORITY,
  CASE_STATUS,
  CASE_TYPE,
  CaseStatusPill,
  FilterChips,
  ListSkeleton,
  optionsOf,
  PriorityBadge,
  UserChip,
  useCrmLookups,
} from "@/app/crm/components";
import { formatCount, formatDateTime, formatRelative } from "@/app/crm/utils";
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
  addDays,
  caseDueAt,
  isActiveCase,
  isCaseOverdue,
  TODAY,
  useCases,
} from "@/features/crm";
import type { CasePriority, CaseStatus, CaseType, SupportCase } from "@/mocks";
import { CaseDue, NewCaseDialog } from "./components";

type StatusFilter = CaseStatus | "active" | "all";

const STATUS_FILTERS: { id: StatusFilter; label: string }[] = [
  { id: "active", label: "Active" },
  { id: "all", label: "All" },
  ...optionsOf(CASE_STATUS).map((o) => ({ id: o.value, label: o.label })),
];

/** A KPI tile's filter, on top of the status chips. */
type Focus = "overdue" | "urgent" | "resolved-week";

const TYPE_OPTIONS: ComboboxOption[] = [
  { value: "all", label: "All types" },
  ...optionsOf(CASE_TYPE),
];

const PRIORITY_OPTIONS: ComboboxOption[] = [
  { value: "all", label: "All priorities" },
  ...optionsOf(CASE_PRIORITY),
];

const ASSIGNEE_OPTIONS: ComboboxOption[] = [
  { value: "all", label: "All assignees" },
  { value: "none", label: "Unassigned" },
  ...CASE_ASSIGNEES.map((u) => ({ value: u.id, label: u.name })),
];

/** Monday of this week (the UAE week starts Monday), as a day key. */
const WEEK_START = addDays(
  TODAY,
  -((new Date(`${TODAY}T12:00:00Z`).getUTCDay() + 6) % 7),
);

/** A timestamp's calendar day in Dubai (UTC+4, no daylight saving). */
const dubaiDay = (iso: string) =>
  new Date(Date.parse(iso) + 4 * 3_600_000).toISOString().slice(0, 10);

const resolvedThisWeek = (c: SupportCase) =>
  c.resolvedAt !== null && dubaiDay(c.resolvedAt) >= WEEK_START;

/** Active first, soonest due first; then done, most recently resolved. */
function byUrgency(a: SupportCase, b: SupportCase) {
  const aActive = isActiveCase(a);
  const bActive = isActiveCase(b);
  if (aActive !== bActive) return aActive ? -1 : 1;
  if (aActive) return caseDueAt(a).localeCompare(caseDueAt(b));
  return (b.resolvedAt ?? b.updatedAt).localeCompare(
    a.resolvedAt ?? a.updatedAt,
  );
}

// `useSearchParams` needs a Suspense boundary for the route to prerender.
export default function Cases() {
  return (
    <Suspense fallback={null}>
      <CaseList />
    </Suspense>
  );
}

/**
 * Customer service cases (docs/product/crm.md section 7). `?new=1` opens the
 * New case dialog; `?customer=<id>` preselects its customer.
 */
function CaseList() {
  const router = useRouter();
  const params = useSearchParams();
  const cases = useCases();
  const lookups = useCrmLookups();

  const [status, setStatus] = useState<StatusFilter>("active");
  const [focus, setFocus] = useState<Focus | null>(null);
  const [type, setType] = useState<CaseType | "all">("all");
  const [priority, setPriority] = useState<CasePriority | "all">("all");
  const [assignee, setAssignee] = useState("all");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(params.get("new") === "1");

  const all = useMemo(
    () => [...(cases.data ?? [])].sort(byUrgency),
    [cases.data],
  );

  const stats = useMemo(() => {
    const active = all.filter(isActiveCase);
    return {
      active: active.length,
      waiting: active.filter((c) => c.status === "waiting-on-customer").length,
      overdue: all.filter((c) => isCaseOverdue(c)).length,
      urgent: active.filter((c) => c.priority === "urgent").length,
      resolvedWeek: all.filter(resolvedThisWeek).length,
    };
  }, [all]);

  const counts = useMemo(() => {
    const map = new Map<StatusFilter, number>([
      ["all", all.length],
      ["active", stats.active],
    ]);
    for (const c of all) map.set(c.status, (map.get(c.status) ?? 0) + 1);
    return map;
  }, [all, stats.active]);

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return all
      .filter((c) =>
        status === "all"
          ? true
          : status === "active"
            ? isActiveCase(c)
            : c.status === status,
      )
      .filter((c) => {
        if (focus === "overdue") return isCaseOverdue(c);
        if (focus === "urgent")
          return isActiveCase(c) && c.priority === "urgent";
        if (focus === "resolved-week") return resolvedThisWeek(c);
        return true;
      })
      .filter((c) => type === "all" || c.type === type)
      .filter((c) => priority === "all" || c.priority === priority)
      .filter((c) =>
        assignee === "all"
          ? true
          : assignee === "none"
            ? !c.assigneeId
            : c.assigneeId === assignee,
      )
      .filter(
        (c) =>
          !term ||
          `${c.number} ${c.subject} ${c.callerName} ${lookups.customer(c.customerId)?.name ?? ""}`
            .toLowerCase()
            .includes(term),
      );
  }, [all, status, focus, type, priority, assignee, query, lookups]);

  /** A tile sets its own filter and clears the status chip; click again to clear. */
  function toggleFocus(next: Focus) {
    setFocus((current) => (current === next ? null : next));
    setStatus("all");
  }

  function clearFilters() {
    setStatus("all");
    setFocus(null);
    setType("all");
    setPriority("all");
    setAssignee("all");
    setQuery("");
  }

  /** Closing drops `?new` and `?customer`, so a reload doesn't reopen it. */
  function setDialog(open: boolean) {
    setCreating(open);
    if (!open && (params.has("new") || params.has("customer"))) {
      router.replace("/crm/cases", { scroll: false });
    }
  }

  const loaded = cases.isSuccess;

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "CRM", href: "/crm" },
          { label: "Cases" },
        ]}
        title="Cases"
        description="Customer requests, complaints and questions, and who is on them."
        actions={
          <Button size="sm" onClick={() => setDialog(true)}>
            <Plus data-icon="inline-start" />
            New case
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Active cases"
          value={loaded ? formatCount(stats.active) : undefined}
          hint={
            loaded
              ? `${formatCount(stats.waiting)} waiting on the customer`
              : undefined
          }
          onClick={() => {
            setFocus(null);
            setStatus("active");
          }}
          active={status === "active" && focus === null}
        />
        <KpiCard
          label="Overdue"
          value={loaded ? formatCount(stats.overdue) : undefined}
          hint="Unresolved past the response target"
          tone={stats.overdue > 0 ? "destructive" : "default"}
          onClick={() => toggleFocus("overdue")}
          active={focus === "overdue"}
        />
        <KpiCard
          label="Urgent"
          value={loaded ? formatCount(stats.urgent) : undefined}
          hint="Active, 4 hour response target"
          onClick={() => toggleFocus("urgent")}
          active={focus === "urgent"}
        />
        <KpiCard
          label="Resolved this week"
          value={loaded ? formatCount(stats.resolvedWeek) : undefined}
          hint="Since Monday"
          onClick={() => toggleFocus("resolved-week")}
          active={focus === "resolved-week"}
        />
      </div>

      <Card className="mt-4">
        <CardContent className="space-y-4">
          <FilterChips
            label="Filter by status"
            options={STATUS_FILTERS}
            value={status}
            onChange={(next) => {
              setStatus(next);
              setFocus(null);
            }}
            counts={counts}
          />

          <div className="flex flex-wrap items-center gap-2">
            <Combobox
              size="sm"
              className="w-44"
              aria-label="Filter by type"
              options={TYPE_OPTIONS}
              value={type}
              onValueChange={(v) => setType((v || "all") as CaseType | "all")}
            />
            <Combobox
              size="sm"
              className="w-40"
              aria-label="Filter by priority"
              options={PRIORITY_OPTIONS}
              value={priority}
              onValueChange={(v) =>
                setPriority((v || "all") as CasePriority | "all")
              }
            />
            <Combobox
              size="sm"
              className="w-48"
              aria-label="Filter by assignee"
              options={ASSIGNEE_OPTIONS}
              value={assignee}
              onValueChange={(v) => setAssignee(v || "all")}
            />
            <span className="relative ms-auto flex w-72">
              <Search
                className="text-muted-foreground pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2"
                aria-hidden
              />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search number, subject, caller, customer…"
                aria-label="Search cases"
                size="sm"
                className="ps-9"
              />
            </span>
          </div>

          {cases.isPending ? (
            <ListSkeleton label="Loading cases" />
          ) : cases.isError ? (
            <ErrorState error={cases.error} onRetry={() => cases.refetch()} />
          ) : all.length === 0 ? (
            <EmptyState
              icon={LifeBuoy}
              title="No cases yet"
              description="Log the first call, email or visit from a customer."
              action={
                <Button size="sm" onClick={() => setDialog(true)}>
                  <Plus data-icon="inline-start" />
                  New case
                </Button>
              }
            />
          ) : visible.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title="No cases match"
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
                  <TableHead>Case</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Assignee</TableHead>
                  <TableHead>Age</TableHead>
                  <TableHead>Due</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((c) => {
                  const href = `/crm/cases/${c.id}`;
                  const customer = lookups.customer(c.customerId);
                  const site = lookups.servicePoint(c.servicePointId);
                  return (
                    <TableRow
                      key={c.id}
                      className="cursor-pointer"
                      onClick={() => router.push(href)}
                    >
                      <TableCell>
                        <Link
                          href={href}
                          onClick={(e) => e.stopPropagation()}
                          className="font-mono text-xs hover:underline"
                        >
                          {c.number}
                        </Link>
                      </TableCell>
                      <TableCell className="max-w-80">
                        <span className="block truncate text-sm font-medium">
                          {c.subject}
                        </span>
                        <span className="text-muted-foreground block truncate text-xs">
                          {[customer?.name ?? c.callerName, site?.location]
                            .filter(Boolean)
                            .join(" · ") || "No customer"}
                        </span>
                      </TableCell>
                      <TableCell className="text-sm">
                        {CASE_TYPE[c.type]}
                      </TableCell>
                      <TableCell>
                        <PriorityBadge priority={c.priority} />
                      </TableCell>
                      <TableCell>
                        <CaseStatusPill status={c.status} />
                      </TableCell>
                      <TableCell className="max-w-44">
                        <UserChip userId={c.assigneeId} />
                      </TableCell>
                      <TableCell
                        className="text-muted-foreground text-sm"
                        title={formatDateTime(c.createdAt)}
                      >
                        {formatRelative(c.createdAt)}
                      </TableCell>
                      <TableCell>
                        <CaseDue supportCase={c} />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <NewCaseDialog
        open={creating}
        onOpenChange={setDialog}
        customerId={params.get("customer")}
      />
    </>
  );
}
