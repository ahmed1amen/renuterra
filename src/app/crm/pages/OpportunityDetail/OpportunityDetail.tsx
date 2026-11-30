"use client";

import { CircleX, FilePlus, Handshake, Pencil } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { DealFlags, dealFlags, dealProbability } from "@/app/crm/components";
import { EmptyState, ErrorState, PageHeader } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  isClosedStage,
  type PipelineDeal,
  pipelineDeals,
  useContracts,
  useLeads,
  useOpportunities,
  useQuotes,
} from "@/features/crm";
import type { Contract } from "@/mocks";
import {
  DetailSkeleton,
  Fact,
  LEVEL,
  OPPORTUNITY_TYPE,
  RatingBadge,
  REVENUE_TYPE,
  StagePill,
  UserChip,
  useCrmLookups,
} from "../../components";
import { formatAed, formatDate } from "../../utils";
import {
  ContractsCard,
  EditOpportunityDialog,
  MarkLostDialog,
  NextActionCard,
  NotesCard,
  QuotesCard,
  StagePath,
} from "./components";

export default function OpportunityDetail({ id }: { id: string }) {
  const opportunities = useOpportunities();
  const quotes = useQuotes();
  const contracts = useContracts();
  const lookups = useCrmLookups();

  const opp = opportunities.data?.find((o) => o.id === id);
  const deal = useMemo(
    () =>
      opp && quotes.data && contracts.data
        ? pipelineDeals([opp], quotes.data, contracts.data, lookups.item)[0]
        : undefined,
    [opp, quotes.data, contracts.data, lookups.item],
  );

  const failed = [opportunities, quotes, contracts].find((q) => q.isError);
  if (failed) {
    return <ErrorState error={failed.error} onRetry={() => failed.refetch()} />;
  }
  if (
    opportunities.isPending ||
    quotes.isPending ||
    contracts.isPending ||
    !lookups.ready
  ) {
    return <DetailSkeleton label="Loading opportunity" />;
  }
  if (!opp || !deal || !contracts.data) {
    return (
      <EmptyState
        icon={Handshake}
        title="Opportunity not found"
        description="It may have been removed, or the link is wrong."
        action={
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href="/crm/opportunities" />}
          >
            Back to opportunities
          </Button>
        }
      />
    );
  }

  return <Detail deal={deal} allContracts={contracts.data} />;
}

function Detail({
  deal,
  allContracts,
}: {
  deal: PipelineDeal;
  allContracts: Contract[];
}) {
  const { opp, stage } = deal;
  const lookups = useCrmLookups();
  const leads = useLeads();
  const [editing, setEditing] = useState(false);
  const [losing, setLosing] = useState(false);

  const customer = lookups.customer(opp.customerId);
  const account = customer?.name ?? opp.accountName;
  const lead = opp.leadId
    ? leads.data?.find((l) => l.id === opp.leadId)
    : undefined;
  const closed = isClosedStage(stage);
  const linked = allContracts.filter((c) => c.opportunityId === opp.id);
  const newQuoteHref = closed ? null : `/crm/quotes/new?opportunity=${opp.id}`;

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "CRM", href: "/crm" },
          { label: "Opportunities", href: "/crm/opportunities" },
          { label: opp.number },
        ]}
        title={opp.name}
        description={`${opp.number} · ${account}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setEditing(true)}
            >
              <Pencil data-icon="inline-start" />
              Edit
            </Button>
            {closed ? null : (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setLosing(true)}
              >
                <CircleX data-icon="inline-start" />
                Mark lost
              </Button>
            )}
            {newQuoteHref ? (
              <Button
                size="sm"
                nativeButton={false}
                render={<Link href={newQuoteHref} />}
              >
                <FilePlus data-icon="inline-start" />
                New quote
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="-mt-3 mb-5 space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <StagePill stage={stage} />
          <RatingBadge rating={opp.rating} />
          <DealFlags flags={dealFlags(deal)} />
        </div>
        <StagePath stage={stage} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <NextActionCard opp={opp} locked={closed} />
          <QuotesCard quotes={deal.quotes} newQuoteHref={newQuoteHref} />
          <ContractsCard contracts={linked} allContracts={allContracts} />
          <NotesCard opp={opp} />
        </div>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Deal</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="space-y-3">
              <Fact label="Account">
                {customer ? (
                  <Link
                    href={`/crm/customers/${customer.id}`}
                    className="hover:underline"
                  >
                    {customer.name}
                  </Link>
                ) : (
                  <>
                    {opp.accountName}{" "}
                    <span className="text-muted-foreground text-xs">
                      (prospect)
                    </span>
                  </>
                )}
              </Fact>
              <Fact label="Contact">{opp.contactName || "-"}</Fact>
              <Fact label="Owner">
                <UserChip userId={opp.ownerId} />
              </Fact>
              <Fact label="Value">
                <span className="font-mono tabular-nums">
                  {formatAed(deal.value)}
                </span>
                {deal.quotes.length ? (
                  <span className="text-muted-foreground block text-xs">
                    From the best quote
                  </span>
                ) : null}
              </Fact>
              <Fact label="Revenue type">
                {REVENUE_TYPE[opp.revenueType].label}
                {opp.revenueType === "mrr" ? (
                  <span className="text-muted-foreground block text-xs">
                    {formatAed(deal.value / 12)} per month
                  </span>
                ) : null}
              </Fact>
              <Fact label="Opportunity type">
                {opp.opportunityType
                  ? OPPORTUNITY_TYPE[opp.opportunityType]
                  : "-"}
              </Fact>
              <Fact label="Probability">{dealProbability(deal)}%</Fact>
              <Fact label="Weighted value">
                <span className="font-mono tabular-nums">
                  {formatAed(deal.weighted)}
                </span>
              </Fact>
              <Fact label="Urgency">{LEVEL[opp.urgency]}</Fact>
              <Fact label="Expected close">
                {formatDate(opp.expectedCloseDate)}
              </Fact>
              {opp.wonAt ? (
                <Fact label="Won">{formatDate(opp.wonAt)}</Fact>
              ) : null}
              <Fact label="Created">{formatDate(opp.createdAt)}</Fact>
              <Fact label="Lead">
                {opp.leadId ? (
                  <Link
                    href={`/crm/leads/${opp.leadId}`}
                    className="hover:underline"
                  >
                    {lead?.company ?? "View lead"}
                  </Link>
                ) : (
                  "-"
                )}
              </Fact>
              {stage === "lost" ? (
                <Fact label="Loss reason">
                  <span className="text-destructive">
                    {opp.lossReason || "No reason recorded"}
                  </span>
                </Fact>
              ) : null}
            </dl>
          </CardContent>
        </Card>
      </div>

      <EditOpportunityDialog
        deal={deal}
        open={editing}
        onOpenChange={setEditing}
      />
      {closed ? null : (
        <MarkLostDialog opp={opp} open={losing} onOpenChange={setLosing} />
      )}
    </>
  );
}
