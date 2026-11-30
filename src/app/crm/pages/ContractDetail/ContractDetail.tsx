"use client";

import { Ban, FileSignature, History, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import {
  ContractStatusPill,
  DetailSkeleton,
  ENTITY,
  Fact,
  REVENUE_TYPE,
  UserChip,
  useCrmLookups,
} from "@/app/crm/components";
import { formatAed, formatCount, formatDate } from "@/app/crm/utils";
import {
  EmptyState,
  ErrorState,
  KpiCard,
  PageHeader,
} from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  contractStatusOn,
  daysBetween,
  daysToEnd,
  isInForce,
  lineInService,
  monthlyEstimate,
  renewalOf,
  useContracts,
  useOpportunities,
  useQuotes,
} from "@/features/crm";
import type { Contract } from "@/mocks";
import {
  ContractActions,
  contractFamily,
  FamilyCard,
  LinesCard,
  RenewalCard,
} from "./components";

export default function ContractDetail({ id }: { id: string }) {
  const contracts = useContracts();

  const all = contracts.data;
  if (contracts.isError) {
    return (
      <ErrorState error={contracts.error} onRetry={() => contracts.refetch()} />
    );
  }
  if (contracts.isPending || !all) {
    return <DetailSkeleton label="Loading contract" />;
  }
  const contract = all.find((c) => c.id === id);
  if (!contract) {
    return (
      <EmptyState
        icon={FileSignature}
        title="Contract not found"
        description="It may have been cancelled, or the link is wrong."
        action={
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href="/crm/contracts" />}
          >
            Back to contracts
          </Button>
        }
      />
    );
  }
  return <Detail contract={contract} all={all} />;
}

function Detail({ contract, all }: { contract: Contract; all: Contract[] }) {
  const lookups = useCrmLookups();
  const opportunities = useOpportunities();
  const quotes = useQuotes();

  // Always the status on the mock "now" (docs/product/crm.md section 5).
  const status = contractStatusOn(contract, all);
  const customer = lookups.customer(contract.customerId);
  const opportunity = opportunities.data?.find(
    (o) => o.id === contract.opportunityId,
  );
  const quote = quotes.data?.find((q) => q.id === contract.quoteId);
  const renewedFrom = contract.renewedFromId
    ? all.find((c) => c.id === contract.renewedFromId)
    : undefined;
  const renewal = renewalOf(contract, all);

  // The next version up in the same family replaced this one.
  const supersededBy = useMemo(() => {
    if (contract.status !== "superseded") return undefined;
    const root = contract.parentContractId ?? contract.id;
    return contractFamily(contract, all)
      .filter(
        (c) =>
          (c.parentContractId === root || c.id === root) &&
          c.version > contract.version,
      )
      .sort((a, b) => a.version - b.version)[0];
  }, [contract, all]);

  const monthly = lookups.ready
    ? monthlyEstimate(contract.lines, lookups.item)
    : undefined;
  const activeLines = contract.lines.filter((l) =>
    lineInService(l, status),
  ).length;
  const days = daysToEnd(contract);
  const termMonths = Math.round(
    daysBetween(contract.startDate, contract.endDate) / 30.44,
  );

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "CRM", href: "/crm" },
          { label: "Contracts", href: "/crm/contracts" },
          { label: contract.number },
        ]}
        title={contract.number}
        description={[
          customer?.name ?? "Unknown customer",
          ENTITY[contract.entity],
          REVENUE_TYPE[contract.revenueType].label,
        ].join(" · ")}
        actions={
          <ContractActions contract={contract} status={status} all={all} />
        }
      />

      <div className="-mt-3 mb-5 flex flex-wrap items-center gap-1.5">
        <ContractStatusPill status={status} />
        <Badge variant="outline">
          {formatDate(contract.startDate)} to {formatDate(contract.endDate)} ·{" "}
          {termMonths} months
        </Badge>
        {contract.noRenewal ? (
          <Badge variant="warning" title={contract.noRenewal.reason}>
            <Ban aria-hidden />
            No renewal
          </Badge>
        ) : null}
        {renewedFrom ? (
          <Badge
            variant="outline"
            render={<Link href={`/crm/contracts/${renewedFrom.id}`} />}
          >
            <RefreshCw aria-hidden />
            Renewal of {renewedFrom.number}
          </Badge>
        ) : null}
        {supersededBy ? (
          <Badge
            variant="outline"
            render={<Link href={`/crm/contracts/${supersededBy.id}`} />}
          >
            <History aria-hidden />
            Superseded by {supersededBy.number}
          </Badge>
        ) : null}
        {renewal ? (
          <Badge
            variant="outline"
            render={<Link href={`/crm/contracts/${renewal.id}`} />}
          >
            <RefreshCw aria-hidden />
            Renewed as {renewal.number}
          </Badge>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Monthly estimate"
          value={monthly === undefined ? undefined : formatAed(monthly)}
          hint="From the lines, MOQ and rental included"
        />
        <KpiCard
          label="Contract value"
          value={formatAed(contract.value)}
          hint={REVENUE_TYPE[contract.revenueType].label}
        />
        <KpiCard
          label={days >= 0 ? "Days left" : "Days since end"}
          value={formatCount(Math.abs(days))}
          hint={
            status === "draft"
              ? `Starts ${formatDate(contract.startDate)}`
              : `Ends ${formatDate(contract.endDate)}`
          }
          tone={isInForce(status) && days <= 30 ? "destructive" : "default"}
        />
        <KpiCard
          label="Lines in service"
          value={`${activeLines} of ${contract.lines.length}`}
          hint="Scheduled by Field Service"
        />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {lookups.ready ? (
            <LinesCard contract={contract} status={status} lookups={lookups} />
          ) : (
            <Skeleton className="h-72 w-full" />
          )}
          <FamilyCard contract={contract} all={all} />
          {contract.notes ? (
            <Card>
              <CardHeader>
                <CardTitle>Notes</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm whitespace-pre-wrap">{contract.notes}</p>
              </CardContent>
            </Card>
          ) : null}
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Contract</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-3">
                <Fact label="Customer">
                  {customer ? (
                    <Link
                      href={`/crm/customers/${customer.id}`}
                      className="hover:underline"
                    >
                      {customer.name}
                    </Link>
                  ) : (
                    "-"
                  )}
                </Fact>
                <Fact label="Opportunity">
                  {contract.opportunityId ? (
                    <Link
                      href={`/crm/opportunities/${contract.opportunityId}`}
                      className="hover:underline"
                    >
                      {opportunity
                        ? `${opportunity.number} · ${opportunity.name}`
                        : contract.opportunityId}
                    </Link>
                  ) : (
                    "-"
                  )}
                </Fact>
                <Fact label="Quote">
                  {contract.quoteId ? (
                    <Link
                      href={`/crm/quotes/${contract.quoteId}`}
                      className="font-mono hover:underline"
                    >
                      {quote?.number ?? contract.quoteId}
                    </Link>
                  ) : (
                    <span className="text-muted-foreground">
                      {renewedFrom
                        ? "None (renewal)"
                        : contract.parentContractId
                          ? "None (new version)"
                          : "-"}
                    </span>
                  )}
                </Fact>
                <Fact label="Owner">
                  <UserChip userId={contract.ownerId} />
                </Fact>
                <Fact label="Entity">
                  {contract.entity} · {ENTITY[contract.entity]}
                </Fact>
                <Fact label="Payment terms">{contract.paymentTerms}</Fact>
                <Fact label="Value">
                  <span className="font-mono tabular-nums">
                    {formatAed(contract.value)}
                  </span>
                  {contract.yearlyFee !== null ? (
                    <span className="text-muted-foreground block text-xs">
                      Yearly fee {formatAed(contract.yearlyFee)}
                    </span>
                  ) : null}
                </Fact>
                <Fact label="Revenue type">
                  {REVENUE_TYPE[contract.revenueType].label}
                </Fact>
                <Fact label="Signed">
                  {contract.signedAt ? formatDate(contract.signedAt) : "-"}
                </Fact>
                <Fact label="Terminated">
                  {contract.terminatedAt
                    ? formatDate(contract.terminatedAt)
                    : "-"}
                </Fact>
                <Fact label="Created">{formatDate(contract.createdAt)}</Fact>
              </dl>
            </CardContent>
          </Card>

          <RenewalCard contract={contract} status={status} all={all} />
        </div>
      </div>
    </>
  );
}
