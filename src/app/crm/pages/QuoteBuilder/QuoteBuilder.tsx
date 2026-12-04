"use client";

import { Info, Send, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useId, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  blankLine,
  type CrmLookups,
  DEFAULT_VALID_UNTIL,
  DetailSkeleton,
  draftIssues,
  LinesEditor,
  linesFromLead,
  needsYearlyFee,
  type QuoteDraft,
  QuoteIssuesCard,
  QuoteSummary,
  QuoteTermsFields,
  termsOf,
  useCrmLookups,
} from "@/app/crm/components";
import { formatAed } from "@/app/crm/utils";
import { ErrorState, Field, PageHeader } from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import {
  createCustomerForOpportunity,
  createQuote,
  updateOpportunity,
  useCrmCustomers,
  useCurrentUserId,
  useLeads,
  useOpportunities,
} from "@/features/crm";
import type { Lead, Opportunity } from "@/mocks";

// `useSearchParams` needs a Suspense boundary for the route to prerender.
export default function QuoteBuilder() {
  return (
    <Suspense fallback={null}>
      <QuoteBuilderLoader />
    </Suspense>
  );
}

/** Waits for customers, sites, items and opportunities, then prefills. */
function QuoteBuilderLoader() {
  const params = useSearchParams();
  const lookups = useCrmLookups();
  const customers = useCrmCustomers();
  const opportunities = useOpportunities();
  const leads = useLeads();
  const userId = useCurrentUserId();

  if (customers.isError || opportunities.isError) {
    return (
      <ErrorState
        error={customers.error ?? opportunities.error}
        onRetry={() => {
          customers.refetch();
          opportunities.refetch();
        }}
      />
    );
  }
  if (!lookups.ready || !opportunities.data || !leads.data) {
    return <DetailSkeleton label="Loading the quote builder" />;
  }
  return (
    <Builder
      lookups={lookups}
      opportunities={opportunities.data}
      leads={leads.data}
      initial={initialDraft(
        params.get("opportunity"),
        params.get("customer"),
        lookups,
        opportunities.data,
        leads.data,
        userId,
      )}
    />
  );
}

function primaryContact(lookups: CrmLookups, customerId: string | null) {
  const contacts = lookups.customer(customerId)?.contacts ?? [];
  return (contacts.find((c) => c.isPrimary) ?? contacts[0])?.name ?? "";
}

function defaultSite(lookups: CrmLookups, customerId: string) {
  const sites = lookups
    .sitesOf(customerId)
    .filter((sp) => sp.status === "active");
  return sites.length === 1 ? sites[0].id : "";
}

/** The site a lead's lines go to: the one at the lead's pin, else the only site. */
function leadSite(lookups: CrmLookups, customerId: string, lead: Lead) {
  const sites = lookups
    .sitesOf(customerId)
    .filter((sp) => sp.status === "active");
  const atPin = sites.find(
    (sp) =>
      lead.lat !== null &&
      lead.lng !== null &&
      Math.abs(sp.lat - lead.lat) < 0.0005 &&
      Math.abs(sp.lng - lead.lng) < 0.0005,
  );
  return atPin?.id ?? (sites.length === 1 ? sites[0].id : "");
}

/**
 * `?opportunity=` wins over `?customer=`; unknown ids are ignored. A deal
 * that came from a lead starts with one line per waste stream the lead asked
 * for, so its needs are not typed again.
 */
function initialDraft(
  opportunityId: string | null,
  customerId: string | null,
  lookups: CrmLookups,
  opportunities: Opportunity[],
  leads: Lead[],
  userId: string,
): QuoteDraft {
  const opp = opportunityId
    ? opportunities.find((o) => o.id === opportunityId)
    : undefined;
  const customer = lookups.customer(opp ? opp.customerId : customerId);
  const lead = opp?.leadId ? leads.find((l) => l.id === opp.leadId) : undefined;
  const fromLead =
    customer && lead?.streams.length
      ? linesFromLead(lead, leadSite(lookups, customer.id, lead), lookups)
      : [];
  return {
    opportunityId: opp?.id ?? null,
    customerId: customer?.id ?? null,
    accountName: customer?.name ?? opp?.accountName ?? "",
    contactName:
      opp?.contactName || primaryContact(lookups, customer?.id ?? null),
    ownerId: opp?.ownerId ?? customer?.kamId ?? userId,
    entity: "RWC",
    validUntil: DEFAULT_VALID_UNTIL,
    paymentTerms: termsOf(customer),
    revenueType: opp?.revenueType ?? "mrr",
    yearlyFee: null,
    lines: fromLead.length
      ? fromLead
      : customer
        ? [blankLine(defaultSite(lookups, customer.id))]
        : [],
    notes: "",
  };
}

function Builder({
  lookups,
  opportunities,
  leads,
  initial,
}: {
  lookups: CrmLookups;
  opportunities: Opportunity[];
  leads: Lead[];
  initial: QuoteDraft;
}) {
  const id = useId();
  const router = useRouter();
  const [draft, setDraft] = useState<QuoteDraft>(initial);
  /** A prospect deal opened from the link stays pickable once a customer exists. */
  const [prospectOppId] = useState(() => {
    const opp = opportunities.find((o) => o.id === initial.opportunityId);
    return opp && !opp.customerId ? opp.id : null;
  });

  const set = (changes: Partial<QuoteDraft>) =>
    setDraft((d) => ({ ...d, ...changes }));

  const customer = lookups.customer(draft.customerId);
  const opportunity = opportunities.find((o) => o.id === draft.opportunityId);
  const isProspect = Boolean(opportunity && !opportunity.customerId);

  const customerOptions: ComboboxOption[] = useMemo(
    () =>
      lookups.customers
        .filter((c) => c.status === "active" || c.id === draft.customerId)
        .map((c) => ({
          value: c.id,
          label: c.name,
          description: `${c.number} · ${c.emirate}`,
        })),
    [lookups.customers, draft.customerId],
  );

  const opportunityOptions: ComboboxOption[] = useMemo(
    () =>
      opportunities
        .filter(
          (o) =>
            o.id === draft.opportunityId ||
            o.id === prospectOppId ||
            (draft.customerId &&
              o.customerId === draft.customerId &&
              o.stage !== "lost"),
        )
        .map((o) => ({
          value: o.id,
          label: o.name,
          description: `${o.number} · ${formatAed(o.value)}${o.customerId ? "" : " · prospect"}`,
        })),
    [opportunities, draft.opportunityId, draft.customerId, prospectOppId],
  );

  /** A new customer brings its primary contact, payment terms and sites. */
  const pickCustomer = (customerId: string) => {
    const next = lookups.customer(customerId);
    setDraft((d) => {
      const opp = opportunities.find((o) => o.id === d.opportunityId);
      const keepOpp = Boolean(
        opp && (!opp.customerId || opp.customerId === customerId),
      );
      const sites = new Set(
        next ? lookups.sitesOf(next.id).map((sp) => sp.id) : [],
      );
      const lines = d.lines.map((l) =>
        sites.has(l.servicePointId) ? l : { ...l, servicePointId: "" },
      );
      return {
        ...d,
        customerId: next?.id ?? null,
        accountName: next?.name ?? opp?.accountName ?? "",
        opportunityId: keepOpp ? d.opportunityId : null,
        contactName: primaryContact(lookups, next?.id ?? null),
        paymentTerms: termsOf(next),
        ownerId: keepOpp ? d.ownerId : (next?.kamId ?? d.ownerId),
        lines:
          next && !lines.length
            ? [blankLine(defaultSite(lookups, next.id))]
            : lines,
      };
    });
  };

  /** A deal brings its revenue type, owner and contact. */
  const pickOpportunity = (opportunityId: string) => {
    const opp = opportunities.find((o) => o.id === opportunityId);
    set(
      opp
        ? {
            opportunityId: opp.id,
            revenueType: opp.revenueType,
            yearlyFee: needsYearlyFee(opp.revenueType) ? draft.yearlyFee : null,
            ownerId: opp.ownerId,
            contactName: opp.contactName || draft.contactName,
          }
        : { opportunityId: null },
    );
  };

  /**
   * A prospect deal gets its customer from the lead it came from (contacts,
   * address, first site), then the quote picks it up with the lead's lines.
   */
  function createCustomerFromDeal() {
    if (!opportunity) return;
    const {
      customer: created,
      createdCustomer,
      servicePoint,
    } = createCustomerForOpportunity(opportunity);
    const lead = opportunity.leadId
      ? leads.find((l) => l.id === opportunity.leadId)
      : undefined;
    const primary =
      created.contacts.find((c) => c.isPrimary) ?? created.contacts[0];
    const siteId = servicePoint?.id ?? "";
    setDraft((d) => ({
      ...d,
      customerId: created.id,
      accountName: created.name,
      contactName: d.contactName || primary?.name || "",
      paymentTerms: termsOf(created),
      lines: lead?.streams.length
        ? linesFromLead(lead, siteId, lookups)
        : d.lines.length
          ? d.lines
          : [blankLine(siteId)],
    }));
    toast.success(
      createdCustomer
        ? `Customer ${created.number} created`
        : `Linked to ${created.name}`,
      {
        description: servicePoint
          ? `With site ${servicePoint.number}. ${opportunity.number} now belongs to it.`
          : `${opportunity.number} now belongs to it. Add its site from the customer page to price the lines.`,
      },
    );
  }

  const issues = draftIssues(draft, lookups);
  const lineIssues = issues.filter((i) => "lineId" in i);

  function save(status: "draft" | "sent") {
    if (!customer) return;
    const quote = createQuote({ ...draft, accountName: customer.name, status });
    // The prospect deal now belongs to the customer the quote is for.
    if (opportunity && !opportunity.customerId) {
      updateOpportunity(opportunity.id, {
        customerId: customer.id,
        accountName: customer.name,
      });
    }
    toast.success(
      status === "sent"
        ? `Quote ${quote.number} saved and marked sent`
        : `Quote ${quote.number} saved as draft`,
      {
        description: `${customer.name} · ${draft.lines.length} line${draft.lines.length === 1 ? "" : "s"}`,
      },
    );
    router.push(`/crm/quotes/${quote.id}`);
  }

  const backHref = opportunity
    ? `/crm/opportunities/${opportunity.id}`
    : "/crm/quotes";

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "CRM", href: "/crm" },
          { label: "Quotes", href: "/crm/quotes" },
          { label: "New quote" },
        ]}
        title="New quote"
        description="Price each service item at each service point, then save a draft or send it."
        actions={
          <>
            <Button
              size="sm"
              variant="ghost"
              nativeButton={false}
              render={<Link href={backHref} />}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!customer}
              onClick={() => save("draft")}
            >
              Save draft
            </Button>
            <Button
              size="sm"
              disabled={!customer || issues.length > 0}
              onClick={() => save("sent")}
            >
              <Send data-icon="inline-start" />
              Save and mark sent
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Customer and deal</CardTitle>
              <CardDescription>
                Who the quote is for and the opportunity it prices.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {isProspect && !customer ? (
                <Alert>
                  <Info aria-hidden />
                  <AlertTitle>
                    {opportunity?.accountName} is still a prospect
                  </AlertTitle>
                  <AlertDescription className="space-y-2">
                    <p>
                      A quote is priced at the customer's service points. Create
                      the customer from this deal: its lead's contacts, address
                      and site come with it, nothing to type again.
                    </p>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={createCustomerFromDeal}
                    >
                      <UserPlus data-icon="inline-start" />
                      Create customer from this deal
                    </Button>
                  </AlertDescription>
                </Alert>
              ) : null}
              <div className="grid grid-cols-2 gap-4">
                <Field label="Customer" htmlFor={`${id}-customer`}>
                  <Combobox
                    id={`${id}-customer`}
                    options={customerOptions}
                    value={draft.customerId ?? ""}
                    onValueChange={pickCustomer}
                    placeholder="Pick a customer"
                    searchPlaceholder="Search customers…"
                    aria-invalid={!draft.customerId || undefined}
                  />
                </Field>
                <Field
                  label="Opportunity"
                  htmlFor={`${id}-opp`}
                  hint={
                    isProspect && customer
                      ? `Saving links ${opportunity?.number} to ${customer.name}.`
                      : undefined
                  }
                >
                  <Combobox
                    id={`${id}-opp`}
                    options={opportunityOptions}
                    value={draft.opportunityId ?? ""}
                    onValueChange={pickOpportunity}
                    placeholder={
                      draft.customerId
                        ? "Pick an opportunity"
                        : "Pick the customer first"
                    }
                    emptyText="No open opportunities for this customer"
                    clearable
                  />
                </Field>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Terms</CardTitle>
              <CardDescription>
                Issuing company, validity, payment and how the value is counted.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <QuoteTermsFields
                value={draft}
                onChange={set}
                customer={customer}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Lines</CardTitle>
              <CardDescription>
                One service item at one service point per line. Collection and
                disposal fees are each charged on at least the MOQ.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <LinesEditor
                lines={draft.lines}
                onChange={(lines) => set({ lines })}
                customerId={draft.customerId}
                lookups={lookups}
                issues={lineIssues}
              />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4 lg:sticky lg:top-4 lg:self-start">
          <QuoteSummary
            lines={draft.lines}
            revenueType={draft.revenueType}
            yearlyFee={draft.yearlyFee}
            lookups={lookups}
          />
          <QuoteIssuesCard
            issues={issues}
            lines={draft.lines}
            lookups={lookups}
          />
        </div>
      </div>
    </>
  );
}
