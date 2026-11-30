"use client";

import {
  ArrowRightLeft,
  ArrowUpRight,
  Pencil,
  UserRoundSearch,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { LeadFormDialog } from "@/app/crm/components";
import {
  EmptyState,
  ErrorState,
  KpiCard,
  PageHeader,
} from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  canConvertLead,
  daysBetween,
  TODAY,
  updateLead,
  useLeadInteractions,
  useLeads,
  useOpportunities,
} from "@/features/crm";
import type { Lead, LeadStatus } from "@/mocks";
import {
  DetailSkeleton,
  LEAD_STATUS,
  LeadStatusPill,
  RatingBadge,
} from "../../components";
import {
  formatAed,
  formatCount,
  formatDate,
  formatRelative,
} from "../../utils";
import {
  ConvertLeadDialog,
  InteractionLog,
  LeadFacts,
  LogInteractionDialog,
  QualificationCard,
} from "./components";

const STATUS_OPTIONS: ComboboxOption[] = (
  Object.keys(LEAD_STATUS) as LeadStatus[]
).map((s) => ({ value: s, label: LEAD_STATUS[s].label }));

export default function LeadDetail({ id }: { id: string }) {
  const leads = useLeads();

  if (leads.isPending) return <DetailSkeleton label="Loading lead" />;
  if (leads.isError) {
    return <ErrorState error={leads.error} onRetry={() => leads.refetch()} />;
  }
  const lead = leads.data?.find((l) => l.id === id);
  if (!lead) {
    return (
      <EmptyState
        icon={UserRoundSearch}
        title="Lead not found"
        description="It may have been removed, or the link is wrong."
        action={
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href="/crm/leads" />}
          >
            Back to leads
          </Button>
        }
      />
    );
  }

  return <Detail lead={lead} leads={leads.data ?? []} />;
}

type DialogName = "edit" | "log" | "convert";

function Detail({ lead, leads }: { lead: Lead; leads: Lead[] }) {
  const interactions = useLeadInteractions();
  const opportunities = useOpportunities();
  const [dialog, setDialog] = useState<DialogName | null>(null);
  /** Bumped on each open so dialog forms start fresh. */
  const [dialogKey, setDialogKey] = useState(0);

  const open = (name: DialogName) => {
    setDialogKey((k) => k + 1);
    setDialog(name);
  };
  const onOpenChange = (next: boolean) => {
    if (!next) setDialog(null);
  };

  const own = useMemo(
    () => (interactions.data ?? []).filter((i) => i.leadId === lead.id),
    [interactions.data, lead.id],
  );
  const opportunity = lead.convertedOpportunityId
    ? opportunities.data?.find((o) => o.id === lead.convertedOpportunityId)
    : undefined;

  const name = `${lead.firstName} ${lead.lastName}`.trim();
  const blocker = canConvertLead(lead);
  const idle = daysBetween(lead.lastActivityAt, TODAY);

  function changeStatus(value: string) {
    if (!value || value === lead.status) return;
    const status = value as LeadStatus;
    updateLead(lead.id, { status });
    toast.success(`Status set to ${LEAD_STATUS[status].label}`, {
      description: name,
    });
  }

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "CRM", href: "/crm" },
          { label: "Leads", href: "/crm/leads" },
          { label: name },
        ]}
        title={name}
        description={[lead.company, lead.title, `${lead.area}, ${lead.emirate}`]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <>
            <Combobox
              size="sm"
              className="w-44"
              aria-label="Lead status"
              options={STATUS_OPTIONS}
              value={lead.status}
              onValueChange={changeStatus}
            />
            <Button variant="outline" size="sm" onClick={() => open("edit")}>
              <Pencil data-icon="inline-start" />
              Edit
            </Button>
            <ConvertButton blocker={blocker} onClick={() => open("convert")} />
          </>
        }
      />

      <div className="-mt-3 mb-5 flex flex-wrap items-center gap-1.5">
        <LeadStatusPill status={lead.status} />
        <RatingBadge rating={lead.rating} />
        {lead.batchCode ? (
          <span className="border-border text-muted-foreground rounded border px-1.5 font-mono text-xs leading-5">
            {lead.batchCode}
          </span>
        ) : null}
      </div>

      {lead.convertedOpportunityId ? (
        <Alert className="mb-4">
          <ArrowRightLeft aria-hidden />
          <AlertTitle>Converted</AlertTitle>
          <AlertDescription>
            <span>
              This lead became{" "}
              <Link
                href={`/crm/opportunities/${lead.convertedOpportunityId}`}
                className="text-info inline-flex items-center gap-0.5 font-medium hover:underline"
              >
                {opportunity
                  ? `${opportunity.number} ${opportunity.name}`
                  : "its opportunity"}
                <ArrowUpRight className="size-3" aria-hidden />
              </Link>
              . Work the deal there.
            </span>
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Score"
          value={`${lead.score}`}
          hint={
            lead.score === 0
              ? "Nothing to score yet"
              : "Out of 100, see Details"
          }
        />
        <KpiCard
          label="Estimated value"
          value={
            lead.estimatedValue !== null ? formatAed(lead.estimatedValue) : "-"
          }
          hint="Per year"
        />
        <KpiCard
          label="Interactions"
          value={interactions.isSuccess ? formatCount(own.length) : undefined}
          hint={
            !interactions.isSuccess
              ? undefined
              : own[0]
                ? `Last ${formatRelative(own[0].at)}`
                : "None logged yet"
          }
        />
        <KpiCard
          label="Days since activity"
          value={formatCount(Math.max(0, idle))}
          hint={`Last on ${formatDate(lead.lastActivityAt)}`}
          tone={
            idle > 14 && !lead.convertedOpportunityId
              ? "destructive"
              : "default"
          }
        />
      </div>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <QualificationCard lead={lead} />
          <InteractionLog
            interactions={own}
            isPending={interactions.isPending}
            error={interactions.isError ? interactions.error : null}
            onRetry={() => interactions.refetch()}
            onLog={() => open("log")}
          />
        </div>
        <LeadFacts lead={lead} />
      </div>

      <LeadFormDialog
        key={`edit-${dialogKey}`}
        open={dialog === "edit"}
        onOpenChange={onOpenChange}
        leads={leads}
        lead={lead}
      />
      <LogInteractionDialog
        key={`log-${dialogKey}`}
        leadId={lead.id}
        leadName={name}
        open={dialog === "log"}
        onOpenChange={onOpenChange}
      />
      {blocker ? null : (
        <ConvertLeadDialog
          lead={lead}
          open={dialog === "convert"}
          onOpenChange={onOpenChange}
        />
      )}
    </>
  );
}

/** Convert, or a disabled button whose tooltip says why not. */
function ConvertButton({
  blocker,
  onClick,
}: {
  blocker: string | null;
  onClick: () => void;
}) {
  if (!blocker) {
    return (
      <Button size="sm" onClick={onClick}>
        <ArrowRightLeft data-icon="inline-start" />
        Convert to opportunity
      </Button>
    );
  }
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger
          render={
            // A disabled button gets no pointer events; the wrapper does.
            // biome-ignore lint/a11y/noNoninteractiveTabindex: focusable so keyboard users can read the reason
            <span tabIndex={0} />
          }
        >
          <Button size="sm" disabled>
            <ArrowRightLeft data-icon="inline-start" />
            Convert to opportunity
          </Button>
          <span className="sr-only">Can't convert: {blocker}</span>
        </TooltipTrigger>
        <TooltipContent>{blocker}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
