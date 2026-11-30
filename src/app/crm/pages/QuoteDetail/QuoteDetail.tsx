"use client";

import {
  Ban,
  Check,
  FileSignature,
  FileText,
  Pencil,
  Send,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import {
  type CrmLookups,
  DetailSkeleton,
  draftIssues,
  draftOf,
  ENTITY,
  Fact,
  LinesEditor,
  type QuoteDraft,
  QuoteIssuesCard,
  QuoteStatusPill,
  QuoteSummary,
  QuoteTermsFields,
  REVENUE_TYPE,
  UserChip,
  useCrmLookups,
  useQuoteFigures,
} from "@/app/crm/components";
import {
  formatAed,
  formatAedShort,
  formatDate,
  formatDaysFrom,
} from "@/app/crm/utils";
import {
  EmptyState,
  ErrorState,
  KpiCard,
  PageHeader,
  StatusPill,
} from "@/components/shared";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  convertQuoteToContract,
  daysBetween,
  setQuoteStatus,
  TODAY,
  updateQuote,
  useContracts,
  useCrmCustomers,
  useOpportunities,
  useQuotes,
} from "@/features/crm";
import type { Quote, QuoteStatus } from "@/mocks";
import { ConfirmDialog, QuoteLinesTable } from "./components";

/** Only quotes still with the customer can change (docs/product/crm.md section 4). */
const EDITABLE: QuoteStatus[] = ["draft", "sent"];
const CANCELLABLE: QuoteStatus[] = ["draft", "sent", "approved"];

type Action = "sent" | "approved" | "rejected" | "cancelled" | "convert";

export default function QuoteDetail({ id }: { id: string }) {
  const quotes = useQuotes();
  const customers = useCrmCustomers();
  const lookups = useCrmLookups();

  if (quotes.isError || customers.isError) {
    return (
      <ErrorState
        error={quotes.error ?? customers.error}
        onRetry={() => {
          quotes.refetch();
          customers.refetch();
        }}
      />
    );
  }
  if (quotes.isPending || !lookups.ready) {
    return <DetailSkeleton label="Loading quote" />;
  }
  const quote = quotes.data?.find((q) => q.id === id);
  if (!quote) {
    return (
      <EmptyState
        icon={FileText}
        title="Quote not found"
        description="It may have been created in another session, or the link is wrong."
        action={
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href="/crm/quotes" />}
          >
            Back to quotes
          </Button>
        }
      />
    );
  }
  return <Detail quote={quote} lookups={lookups} />;
}

function Detail({ quote, lookups }: { quote: Quote; lookups: CrmLookups }) {
  const router = useRouter();
  const opportunities = useOpportunities();
  const contracts = useContracts();
  const [editing, setEditing] = useState<QuoteDraft | null>(null);
  const [action, setAction] = useState<Action | null>(null);

  const current = editing ?? draftOf(quote);
  const customer = lookups.customer(quote.customerId);
  const opportunity = opportunities.data?.find(
    (o) => o.id === quote.opportunityId,
  );
  const contract = contracts.data?.find((c) => c.quoteId === quote.id);
  const issues = draftIssues(current, lookups);
  const figures = useQuoteFigures(
    current.lines,
    current.revenueType,
    current.yearlyFee,
    lookups,
  );

  const daysLeft = daysBetween(TODAY, quote.validUntil);
  const expired = quote.status === "sent" && daysLeft < 0;
  const canEdit = EDITABLE.includes(quote.status);
  const account = customer?.name ?? quote.accountName;
  const sites = new Set(current.lines.map((l) => l.servicePointId)).size;

  const setEdit = (changes: Partial<QuoteDraft>) =>
    setEditing((d) => (d ? { ...d, ...changes } : d));

  function saveEdits() {
    if (!editing) return;
    updateQuote(quote.id, editing);
    setEditing(null);
    toast.success(`Quote ${quote.number} updated`, {
      description: `${editing.lines.length} line${editing.lines.length === 1 ? "" : "s"} · ${formatAed(figures.value)}`,
    });
  }

  function changeStatus(status: QuoteStatus, verb: string) {
    setQuoteStatus(quote, status);
    setAction(null);
    toast.success(`Quote ${quote.number} ${verb}`, { description: account });
  }

  function convert() {
    try {
      const created = convertQuoteToContract(quote);
      setAction(null);
      toast.success(`Contract ${created.number} created`, {
        description: `Draft contract from ${quote.number}. The quote is now converted.`,
      });
      router.push(`/crm/contracts/${created.id}`);
    } catch (error) {
      toast.error("Could not convert the quote", {
        description: error instanceof Error ? error.message : undefined,
      });
    }
  }

  // An edited sent quote must stay sendable; a draft can be saved as is.
  const saveBlocked = quote.status === "sent" && issues.length > 0;

  const actions = editing ? (
    <>
      <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
        Discard changes
      </Button>
      <Button size="sm" disabled={saveBlocked} onClick={saveEdits}>
        <Check data-icon="inline-start" />
        Save changes
      </Button>
    </>
  ) : (
    <>
      {CANCELLABLE.includes(quote.status) ? (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setAction("cancelled")}
        >
          <Ban data-icon="inline-start" />
          Cancel quote
        </Button>
      ) : null}
      {canEdit ? (
        <Button
          size="sm"
          variant="outline"
          onClick={() => setEditing(draftOf(quote))}
        >
          <Pencil data-icon="inline-start" />
          Edit
        </Button>
      ) : null}
      {quote.status === "draft" ? (
        <Button
          size="sm"
          disabled={issues.length > 0}
          title={issues.length ? "Fix the blockers before sending" : undefined}
          onClick={() => setAction("sent")}
        >
          <Send data-icon="inline-start" />
          Mark sent
        </Button>
      ) : null}
      {quote.status === "sent" ? (
        <>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setAction("rejected")}
          >
            <X data-icon="inline-start" />
            Reject
          </Button>
          <Button size="sm" onClick={() => setAction("approved")}>
            <Check data-icon="inline-start" />
            Approve
          </Button>
        </>
      ) : null}
      {quote.status === "approved" ? (
        <Button
          size="sm"
          disabled={!quote.customerId}
          title={quote.customerId ? undefined : "Create the customer first"}
          onClick={() => setAction("convert")}
        >
          <FileSignature data-icon="inline-start" />
          Convert to contract
        </Button>
      ) : null}
      {contract ? (
        <Button
          size="sm"
          variant="outline"
          nativeButton={false}
          render={<Link href={`/crm/contracts/${contract.id}`} />}
        >
          <FileSignature data-icon="inline-start" />
          Open contract {contract.number}
        </Button>
      ) : null}
    </>
  );

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "CRM", href: "/crm" },
          { label: "Quotes", href: "/crm/quotes" },
          { label: quote.number },
        ]}
        title={editing ? `Edit ${quote.number}` : quote.number}
        description={`${account} · ${REVENUE_TYPE[quote.revenueType].label} · ${quote.entity}`}
        actions={actions}
      />

      <div className="-mt-3 mb-5 flex flex-wrap items-center gap-1.5">
        <QuoteStatusPill status={quote.status} />
        {expired ? (
          <StatusPill tone="destructive">Past valid until</StatusPill>
        ) : null}
        {!quote.customerId ? (
          <StatusPill tone="warning">Prospect: no customer yet</StatusPill>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total value"
          value={formatAedShort(figures.value)}
          hint={REVENUE_TYPE[current.revenueType].label}
        />
        <KpiCard
          label="Monthly estimate"
          value={formatAed(figures.monthly)}
          hint={
            figures.rebate
              ? `${formatAed(figures.rebate)} rebate credited`
              : "Collection, disposal and rental"
          }
        />
        <KpiCard
          label="Lines"
          value={String(current.lines.length)}
          hint={`${sites} service point${sites === 1 ? "" : "s"}`}
        />
        <KpiCard
          label="Valid until"
          value={formatDate(quote.validUntil)}
          hint={
            quote.status === "sent" || quote.status === "draft"
              ? `Expires ${formatDaysFrom(daysLeft)}`
              : undefined
          }
          tone={expired ? "destructive" : "default"}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {editing ? (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>Terms</CardTitle>
                  <CardDescription>
                    Customer and opportunity stay as quoted; start a new quote
                    to change them.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <QuoteTermsFields
                    value={editing}
                    onChange={setEdit}
                    customer={customer}
                  />
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Lines</CardTitle>
                  <CardDescription>
                    One service item at one service point per line.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <LinesEditor
                    lines={editing.lines}
                    onChange={(lines) => setEdit({ lines })}
                    customerId={quote.customerId}
                    lookups={lookups}
                    issues={issues.filter((i) => "lineId" in i)}
                  />
                </CardContent>
              </Card>
            </>
          ) : (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>Lines</CardTitle>
                  <CardDescription>
                    Each fee is charged on at least the MOQ; on-call lines are
                    not in the estimate.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <QuoteLinesTable lines={quote.lines} lookups={lookups} />
                </CardContent>
              </Card>
              {quote.notes ? (
                <Card>
                  <CardHeader>
                    <CardTitle>Notes</CardTitle>
                  </CardHeader>
                  <CardContent className="text-sm whitespace-pre-line">
                    {quote.notes}
                  </CardContent>
                </Card>
              ) : null}
            </>
          )}
        </div>

        <div className="space-y-4">
          <QuoteSummary
            lines={current.lines}
            revenueType={current.revenueType}
            yearlyFee={current.yearlyFee}
            lookups={lookups}
          />
          {editing || canEdit ? (
            <QuoteIssuesCard
              issues={issues}
              lines={current.lines}
              lookups={lookups}
              description={
                quote.status === "sent"
                  ? "A sent quote must stay free of these."
                  : undefined
              }
            />
          ) : null}
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-3">
                <Fact label="Customer">
                  {customer ? (
                    <Link
                      href={`/crm/customers/${customer.id}`}
                      className="text-info hover:underline"
                    >
                      {customer.name}
                    </Link>
                  ) : (
                    <>
                      {quote.accountName}{" "}
                      <span className="text-muted-foreground">(prospect)</span>
                    </>
                  )}
                </Fact>
                <Fact label="Opportunity">
                  {quote.opportunityId ? (
                    <Link
                      href={`/crm/opportunities/${quote.opportunityId}`}
                      className="text-info hover:underline"
                    >
                      {opportunity
                        ? `${opportunity.number} · ${opportunity.name}`
                        : "View opportunity"}
                    </Link>
                  ) : (
                    "-"
                  )}
                </Fact>
                {contract ? (
                  <Fact label="Contract">
                    <Link
                      href={`/crm/contracts/${contract.id}`}
                      className="text-info hover:underline"
                    >
                      {contract.number}
                    </Link>
                  </Fact>
                ) : null}
                <Fact label="Contact">{current.contactName || "-"}</Fact>
                <Fact label="Owner">
                  <UserChip userId={current.ownerId} />
                </Fact>
                <Fact label="Issuing company">
                  {current.entity} · {ENTITY[current.entity]}
                </Fact>
                <Fact label="Payment terms">{current.paymentTerms}</Fact>
                <Fact label="Valid until">
                  {formatDate(current.validUntil)}
                </Fact>
                <Fact label="Created">{formatDate(quote.createdAt)}</Fact>
                <Fact label="Updated">{formatDate(quote.updatedAt)}</Fact>
              </dl>
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={action === "sent"}
        onOpenChange={(open) => !open && setAction(null)}
        title={`Mark ${quote.number} sent?`}
        description={`Records that the quote went to ${quote.contactName || account}. It can then be approved or rejected.`}
        confirmLabel="Mark sent"
        onConfirm={() => changeStatus("sent", "marked sent")}
      />
      <ConfirmDialog
        open={action === "approved"}
        onOpenChange={(open) => !open && setAction(null)}
        title={`Approve ${quote.number}?`}
        description={`${account} accepted the quote. An approved quote can be converted to a contract.`}
        confirmLabel="Approve"
        onConfirm={() => changeStatus("approved", "approved")}
      />
      <ConfirmDialog
        open={action === "rejected"}
        onOpenChange={(open) => !open && setAction(null)}
        title={`Reject ${quote.number}?`}
        description={`${account} turned the quote down. The quote closes; the opportunity stays open for a new quote.`}
        confirmLabel="Reject"
        destructive
        onConfirm={() => changeStatus("rejected", "rejected")}
      />
      <ConfirmDialog
        open={action === "cancelled"}
        onOpenChange={(open) => !open && setAction(null)}
        title={`Cancel ${quote.number}?`}
        description="The quote is withdrawn: it can no longer be sent, approved or converted."
        confirmLabel="Cancel quote"
        destructive
        onConfirm={() => changeStatus("cancelled", "cancelled")}
      />
      <ConfirmDialog
        open={action === "convert"}
        onOpenChange={(open) => !open && setAction(null)}
        title={`Convert ${quote.number} to a contract?`}
        description={`Creates a draft contract for ${account} with the quote's ${quote.lines.length} line${quote.lines.length === 1 ? "" : "s"}, worth ${formatAed(figures.value)}. The quote becomes converted.`}
        confirmLabel="Convert to contract"
        onConfirm={convert}
      />
    </>
  );
}
