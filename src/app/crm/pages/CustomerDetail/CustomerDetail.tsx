"use client";

import {
  Archive,
  Building2,
  FilePlus2,
  LifeBuoy,
  Pencil,
  RotateCcw,
  Star,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import {
  CustomerFlags,
  CustomerFormDialog,
  CustomerStatusPill,
  contractedPerYear,
  DetailSkeleton,
  TIER,
} from "@/app/crm/components";
import { formatAedShort, formatCount } from "@/app/crm/utils";
import {
  EmptyState,
  ErrorState,
  KpiCard,
  PageHeader,
} from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  checkSiteLocation,
  contractStatusOn,
  daysToEnd,
  isActiveCase,
  isCaseOverdue,
  isInForce,
  OPEN_STAGES,
  pipelineDeals,
  renewalReminders,
  useCases,
  useContracts,
  useCrmCustomers,
  useCrmServiceItems,
  useCrmServicePoints,
  useOpportunities,
  useQuotes,
} from "@/features/crm";
import type { Customer } from "@/mocks";
import {
  BillingEntitiesTab,
  CasesTable,
  ContactsTab,
  ContractsTable,
  OpportunitiesTable,
  OverviewTab,
  PassiveDialog,
  QuotesTable,
  recentActivity,
  ServicePointsTab,
} from "./components";

const TABS = [
  "overview",
  "service-points",
  "contacts",
  "billing",
  "opportunities",
  "quotes",
  "contracts",
  "cases",
] as const;
type Tab = (typeof TABS)[number];
const isTab = (value: string | null): value is Tab =>
  TABS.includes(value as Tab);

// `useSearchParams` needs a Suspense boundary for the route to prerender.
export default function CustomerDetail({ id }: { id: string }) {
  return (
    <Suspense fallback={<DetailSkeleton label="Loading customer" />}>
      <CustomerDetailBody id={id} />
    </Suspense>
  );
}

function CustomerDetailBody({ id }: { id: string }) {
  const customers = useCrmCustomers();
  const customer = customers.data?.find((c) => c.id === id);

  if (customers.isPending) return <DetailSkeleton label="Loading customer" />;
  if (customers.isError) {
    return (
      <ErrorState error={customers.error} onRetry={() => customers.refetch()} />
    );
  }
  if (!customer) {
    return (
      <EmptyState
        icon={Building2}
        title="Customer not found"
        description="It may have been merged into another account, or the link is wrong."
        action={
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href="/crm/customers" />}
          >
            Back to customers
          </Button>
        }
      />
    );
  }

  return <Detail customer={customer} />;
}

/**
 * One customer from the commercial side (docs/product/crm.md section 6): the
 * account, its sites, contacts, billing entities and every deal, quote,
 * contract and case on it.
 */
function Detail({ customer }: { customer: Customer }) {
  const servicePoints = useCrmServicePoints();
  const contracts = useContracts();
  const opportunities = useOpportunities();
  const quotes = useQuotes();
  const cases = useCases();
  const items = useCrmServiceItems();
  // `?tab=service-points` opens a tab, so other screens can link into it.
  const requested = useSearchParams().get("tab");
  const [tab, setTab] = useState<Tab>(
    isTab(requested) ? requested : "overview",
  );
  const [editing, setEditing] = useState(false);
  const [passiveOpen, setPassiveOpen] = useState(false);

  const data = useMemo(() => {
    const allContracts = contracts.data ?? [];
    const own = <T extends { customerId: string | null }>(list?: T[]) =>
      (list ?? []).filter((r) => r.customerId === customer.id);
    const newestFirst = <T extends { createdAt: string }>(list: T[]) =>
      [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const sites = own(servicePoints.data);
    const ownContracts = newestFirst(own(allContracts));
    const ownQuotes = newestFirst(own(quotes.data));
    const ownOpps = newestFirst(own(opportunities.data));
    const ownCases = newestFirst(own(cases.data));
    const itemById = new Map((items.data ?? []).map((i) => [i.id, i]));
    const deals = pipelineDeals(
      ownOpps,
      quotes.data ?? [],
      allContracts,
      (itemId) => itemById.get(itemId),
    );
    // Always the derived status, never the stored one (section 5).
    const statusOf = new Map(
      ownContracts.map((c) => [c.id, contractStatusOn(c, allContracts)]),
    );
    const inForce = ownContracts.filter((c) =>
      isInForce(statusOf.get(c.id) ?? c.status),
    );
    return {
      sites,
      contracts: ownContracts,
      quotes: ownQuotes,
      cases: ownCases,
      deals,
      statusOf,
      inForce,
      perYear: inForce.reduce((s, c) => s + contractedPerYear(c), 0),
      openDeals: deals.filter((d) => OPEN_STAGES.includes(d.stage)),
      openCases: ownCases.filter(isActiveCase),
      overdueCases: ownCases.filter((c) => isCaseOverdue(c)),
      needPin: sites.filter((sp) => checkSiteLocation(sp.lat, sp.lng)),
      renewals: renewalReminders(allContracts, [customer]).filter(
        (r) => r.contract.customerId === customer.id,
      ),
      dueSoon: inForce.filter(
        (c) => !c.noRenewal && daysToEnd(c) >= 0 && daysToEnd(c) <= 90,
      ),
      activity: recentActivity({
        opportunities: ownOpps,
        quotes: ownQuotes,
        contracts: ownContracts,
        cases: ownCases,
      }),
    };
  }, [
    customer,
    servicePoints.data,
    contracts.data,
    opportunities.data,
    quotes.data,
    cases.data,
    items.data,
  ]);

  const loaded =
    servicePoints.isSuccess &&
    contracts.isSuccess &&
    opportunities.isSuccess &&
    quotes.isSuccess &&
    cases.isSuccess;
  const passive = customer.status === "passive";
  const linked = [
    plural(data.sites.length, "service point"),
    plural(data.contracts.length, "contract"),
    plural(data.quotes.length, "quote"),
    plural(data.deals.length, "opportunity", "opportunities"),
    plural(data.cases.length, "case"),
  ].filter((s): s is string => Boolean(s));

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "overview", label: "Overview" },
    { id: "service-points", label: "Service points", count: data.sites.length },
    { id: "contacts", label: "Contacts", count: customer.contacts.length },
    {
      id: "billing",
      label: "Billing entities",
      count: customer.billingEntities?.length ?? 0,
    },
    { id: "opportunities", label: "Opportunities", count: data.deals.length },
    { id: "quotes", label: "Quotes", count: data.quotes.length },
    { id: "contracts", label: "Contracts", count: data.contracts.length },
    { id: "cases", label: "Cases", count: data.cases.length },
  ];

  const newQuote = (
    <Button
      size="sm"
      nativeButton={false}
      render={<Link href={`/crm/quotes/new?customer=${customer.id}`} />}
    >
      <FilePlus2 data-icon="inline-start" />
      New quote
    </Button>
  );
  const newCase = (variant: "outline" | "default" = "outline") => (
    <Button
      size="sm"
      variant={variant}
      nativeButton={false}
      render={<Link href={`/crm/cases?new=1&customer=${customer.id}`} />}
    >
      <LifeBuoy data-icon="inline-start" />
      New case
    </Button>
  );

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "CRM", href: "/crm" },
          { label: "Customers", href: "/crm/customers" },
          { label: customer.name },
        ]}
        title={customer.name}
        description={`${customer.number} · ${customer.industry} · ${customer.emirate}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setEditing(true)}
            >
              <Pencil data-icon="inline-start" />
              Edit account
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setPassiveOpen(true)}
            >
              {passive ? (
                <RotateCcw data-icon="inline-start" />
              ) : (
                <Archive data-icon="inline-start" />
              )}
              {passive ? "Reactivate" : "Mark passive"}
            </Button>
            {newCase()}
            {newQuote}
          </div>
        }
      />

      <div className="-mt-3 mb-5 flex flex-wrap items-center gap-1.5">
        <CustomerStatusPill status={customer.status} />
        <span className="border-border inline-flex h-5 items-center gap-1 rounded-full border px-2 text-xs font-medium">
          <Star className="size-3" aria-hidden />
          {TIER[customer.tier]}
        </span>
        <CustomerFlags flags={customer.flags} />
        {customer.segment ? (
          <Badge variant="outline">{customer.segment}</Badge>
        ) : null}
      </div>

      {passive ? (
        <Alert className="mb-4">
          <Archive aria-hidden />
          <AlertTitle>Passive account</AlertTitle>
          <AlertDescription>
            {customer.passiveReason ? (
              <span className="block">Reason: {customer.passiveReason}</span>
            ) : null}
            Left out of renewal reminders and revenue; its records stay on file.
            Reactivate it to bring it back.
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Sites"
          value={loaded ? formatCount(data.sites.length) : undefined}
          hint={
            loaded
              ? data.needPin.length
                ? `${data.needPin.length} need a map pin`
                : "All pins valid"
              : undefined
          }
          onClick={() => setTab("service-points")}
          active={tab === "service-points"}
        />
        <KpiCard
          label="Contracts in force"
          value={loaded ? formatCount(data.inForce.length) : undefined}
          hint={
            loaded
              ? data.dueSoon.length
                ? `${data.dueSoon.length} ending within 90 days`
                : "None ending within 90 days"
              : undefined
          }
          onClick={() => setTab("contracts")}
          active={tab === "contracts"}
        />
        <KpiCard
          label="Contracted per year"
          value={loaded ? formatAedShort(data.perYear) : undefined}
          hint={
            loaded
              ? passive
                ? "Passive: not counted in revenue"
                : data.openDeals.length
                  ? `${formatAedShort(data.openDeals.reduce((s, d) => s + d.value, 0))} more in open pipeline`
                  : "No open pipeline"
              : undefined
          }
        />
        <KpiCard
          label="Open cases"
          value={loaded ? formatCount(data.openCases.length) : undefined}
          hint={
            loaded
              ? data.overdueCases.length
                ? `${data.overdueCases.length} past the response target`
                : "None overdue"
              : undefined
          }
          tone={data.overdueCases.length ? "destructive" : "default"}
          onClick={() => setTab("cases")}
          active={tab === "cases"}
        />
      </div>

      <Tabs
        value={tab}
        onValueChange={(value) => setTab(value as Tab)}
        className="mt-6"
      >
        <TabsList variant="line" className="max-w-full overflow-x-auto">
          {tabs.map((t) => (
            <TabsTrigger key={t.id} value={t.id}>
              {t.label}
              {t.count !== undefined ? (
                <span className="font-mono text-[11px] tabular-nums opacity-70">
                  {t.count}
                </span>
              ) : null}
            </TabsTrigger>
          ))}
        </TabsList>

        {!loaded ? (
          <Skeleton className="mt-4 h-72 w-full" />
        ) : (
          <>
            <TabsContent value="overview" className="pt-4">
              <OverviewTab
                customer={customer}
                renewals={data.renewals}
                activity={data.activity}
              />
            </TabsContent>
            <TabsContent value="service-points" className="pt-4">
              <ServicePointsTab
                customer={customer}
                servicePoints={data.sites}
              />
            </TabsContent>
            <TabsContent value="contacts" className="pt-4">
              <ContactsTab customer={customer} />
            </TabsContent>
            <TabsContent value="billing" className="pt-4">
              <BillingEntitiesTab
                customer={customer}
                servicePoints={data.sites}
              />
            </TabsContent>
            <TabsContent value="opportunities" className="pt-4">
              <OpportunitiesTable deals={data.deals} />
            </TabsContent>
            <TabsContent value="quotes" className="pt-4">
              <QuotesTable quotes={data.quotes} action={newQuote} />
            </TabsContent>
            <TabsContent value="contracts" className="pt-4">
              <ContractsTable
                contracts={data.contracts}
                statusOf={(c) => data.statusOf.get(c.id) ?? c.status}
              />
            </TabsContent>
            <TabsContent value="cases" className="pt-4">
              <CasesTable
                cases={data.cases}
                siteName={(spId) =>
                  data.sites.find((sp) => sp.id === spId)?.name
                }
                action={newCase()}
              />
            </TabsContent>
          </>
        )}
      </Tabs>

      {editing ? (
        <CustomerFormDialog
          open
          onOpenChange={setEditing}
          customer={customer}
        />
      ) : null}
      {passiveOpen ? (
        <PassiveDialog
          open
          onOpenChange={setPassiveOpen}
          customer={customer}
          linked={linked}
        />
      ) : null}
    </>
  );
}

/** "3 contracts", or `null` for none. */
function plural(n: number, one: string, many = `${one}s`) {
  return n ? `${n} ${n === 1 ? one : many}` : null;
}
