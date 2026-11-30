"use client";

import {
  AlarmClock,
  ChevronDown,
  CircleCheck,
  LifeBuoy,
  RotateCcw,
  UserRoundPen,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import {
  CASE_ORIGIN,
  CASE_PRIORITY,
  CASE_STATUS,
  CASE_TYPE,
  CaseStatusPill,
  DetailSkeleton,
  Fact,
  formatSpan,
  optionsOf,
  PriorityBadge,
  responseTarget,
  UserChip,
  useCrmLookups,
} from "@/app/crm/components";
import { formatDateTime, formatRelative } from "@/app/crm/utils";
import { EmptyState, ErrorState, PageHeader } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ACTIVE_CASE_STATUSES,
  caseAgeHours,
  caseDueAt,
  isActiveCase,
  isCaseOverdue,
  setCaseStatus,
  updateCase,
  useCases,
} from "@/features/crm";
import {
  type CasePriority,
  type CaseStatus,
  MOCK_NOW,
  type SupportCase,
} from "@/mocks";
import {
  CaseConversation,
  ReassignCaseDialog,
  ResolveCaseDialog,
} from "./components";

const STATUS_OPTIONS = optionsOf(CASE_STATUS);
const PRIORITY_OPTIONS = optionsOf(CASE_PRIORITY);

export default function CaseDetail({ id }: { id: string }) {
  const cases = useCases();

  if (cases.isPending) return <DetailSkeleton label="Loading case" />;
  if (cases.isError) {
    return <ErrorState error={cases.error} onRetry={() => cases.refetch()} />;
  }
  const supportCase = cases.data?.find((c) => c.id === id);
  if (!supportCase) {
    return (
      <EmptyState
        icon={LifeBuoy}
        title="Case not found"
        description="It may have been logged in another session, or the link is wrong."
        action={
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href="/crm/cases" />}
          >
            Back to cases
          </Button>
        }
      />
    );
  }
  return <Detail supportCase={supportCase} />;
}

function Detail({ supportCase: c }: { supportCase: SupportCase }) {
  const lookups = useCrmLookups();
  const [resolving, setResolving] = useState(false);
  const [reassigning, setReassigning] = useState(false);

  const customer = lookups.customer(c.customerId);
  const site = lookups.servicePoint(c.servicePointId);
  const active = isActiveCase(c);
  const overdue = isCaseOverdue(c);
  const due = caseDueAt(c);
  const now = Date.parse(MOCK_NOW);

  /**
   * Any move is allowed (docs/product/crm.md section 7). Resolving goes
   * through the dialog for its notes; reopening clears the resolved date.
   */
  function changeStatus(status: CaseStatus) {
    if (status === c.status) return;
    if (status === "resolved") {
      setResolving(true);
      return;
    }
    const reopening = !active && ACTIVE_CASE_STATUSES.includes(status);
    setCaseStatus(c, status);
    toast.success(`${c.number} is ${CASE_STATUS[status].label.toLowerCase()}`, {
      description: reopening
        ? "Reopened: the resolved date is cleared."
        : undefined,
    });
  }

  function changePriority(priority: CasePriority) {
    if (priority === c.priority) return;
    updateCase(c.id, { priority });
    toast.success(
      `Priority set to ${CASE_PRIORITY[priority].label.toLowerCase()}`,
      {
        description: `Response target ${responseTarget(priority)}: due ${formatDateTime(
          caseDueAt({ ...c, priority }),
        )}.`,
      },
    );
  }

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "CRM", href: "/crm" },
          { label: "Cases", href: "/crm/cases" },
          { label: c.number },
        ]}
        title={c.subject}
        description={`${c.number} · ${CASE_TYPE[c.type]} · opened ${formatRelative(
          c.createdAt,
        ).toLowerCase()}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button variant="outline" size="sm" />}
              >
                Status
                <ChevronDown data-icon="inline-end" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Move to</DropdownMenuLabel>
                  <DropdownMenuRadioGroup
                    value={c.status}
                    onValueChange={(v) => changeStatus(v as CaseStatus)}
                  >
                    {STATUS_OPTIONS.map((o) => (
                      <DropdownMenuRadioItem key={o.value} value={o.value}>
                        {o.label}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button variant="outline" size="sm" />}
              >
                Priority
                <ChevronDown data-icon="inline-end" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Priority</DropdownMenuLabel>
                  <DropdownMenuRadioGroup
                    value={c.priority}
                    onValueChange={(v) => changePriority(v as CasePriority)}
                  >
                    {PRIORITY_OPTIONS.map((o) => (
                      <DropdownMenuRadioItem key={o.value} value={o.value}>
                        {o.label}
                        <span className="text-muted-foreground ms-auto text-xs">
                          {responseTarget(o.value)}
                        </span>
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setReassigning(true)}
            >
              <UserRoundPen data-icon="inline-start" />
              Reassign
            </Button>
            {active ? (
              <Button size="sm" onClick={() => setResolving(true)}>
                <CircleCheck data-icon="inline-start" />
                Resolve
              </Button>
            ) : (
              <Button size="sm" onClick={() => changeStatus("open")}>
                <RotateCcw data-icon="inline-start" />
                Reopen
              </Button>
            )}
          </div>
        }
      />

      <div className="-mt-3 mb-5 flex flex-wrap items-center gap-1.5">
        <CaseStatusPill status={c.status} />
        <PriorityBadge priority={c.priority} />
        {overdue ? (
          <Badge variant="destructive">
            <AlarmClock aria-hidden />
            Overdue {formatSpan(now - Date.parse(due))}
          </Badge>
        ) : null}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Description</CardTitle>
            </CardHeader>
            <CardContent>
              {c.description ? (
                <p className="text-sm whitespace-pre-line">{c.description}</p>
              ) : (
                <p className="text-muted-foreground text-sm">
                  No description was logged.
                </p>
              )}
            </CardContent>
          </Card>

          {!active && c.resolutionNotes ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CircleCheck className="text-success size-4" aria-hidden />
                  Resolution
                </CardTitle>
                {c.resolvedAt ? (
                  <CardDescription>
                    {formatDateTime(c.resolvedAt)}
                  </CardDescription>
                ) : null}
              </CardHeader>
              <CardContent>
                <p className="text-sm whitespace-pre-line">
                  {c.resolutionNotes}
                </p>
              </CardContent>
            </Card>
          ) : null}

          <CaseConversation supportCase={c} />
        </div>

        <Card className="self-start">
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="space-y-3">
              <Fact label="Customer">
                {customer ? (
                  <Link
                    href={`/crm/customers/${customer.id}`}
                    className="text-info hover:underline"
                  >
                    {customer.name}
                  </Link>
                ) : (
                  <span className="text-muted-foreground">Not a customer</span>
                )}
              </Fact>
              <Fact label="Service point">
                {site ? (
                  <>
                    <span className="block">{site.location}</span>
                    <span className="text-muted-foreground block font-mono text-xs">
                      {site.number}
                    </span>
                  </>
                ) : (
                  <span className="text-muted-foreground">-</span>
                )}
              </Fact>
              <Fact label="Caller">
                <span className="block">{c.callerName || "-"}</span>
                {c.callerPhone ? (
                  <a
                    href={`tel:${c.callerPhone.replace(/\s/g, "")}`}
                    className="text-info block text-xs hover:underline"
                  >
                    {c.callerPhone}
                  </a>
                ) : null}
              </Fact>
              <Fact label="Type">{CASE_TYPE[c.type]}</Fact>
              <Fact label="Origin">{CASE_ORIGIN[c.origin]}</Fact>
              <Fact label="Assignee">
                <UserChip userId={c.assigneeId} />
              </Fact>
              <Fact label="Created">{formatDateTime(c.createdAt)}</Fact>
              <Fact label="Due">
                <span
                  className={
                    overdue ? "text-destructive font-medium" : undefined
                  }
                >
                  {formatDateTime(due)}
                </span>
                <span className="text-muted-foreground block text-xs">
                  {CASE_PRIORITY[c.priority].label} priority: respond within{" "}
                  {responseTarget(c.priority)} of creation.
                  {active
                    ? overdue
                      ? ` Overdue by ${formatSpan(now - Date.parse(due))}.`
                      : ` ${formatSpan(Date.parse(due) - now)} left.`
                    : ""}
                </span>
              </Fact>
              <Fact label="Resolved">
                {c.resolvedAt ? formatDateTime(c.resolvedAt) : "-"}
              </Fact>
              <Fact label="Time to resolve">
                {c.resolvedAt ? (
                  <>
                    {formatSpan(caseAgeHours(c) * 3_600_000)}
                    <span className="text-muted-foreground block text-xs">
                      {c.resolvedAt <= due
                        ? "Within the response target."
                        : "Past the response target."}
                    </span>
                  </>
                ) : (
                  <span className="text-muted-foreground">
                    Open for {formatSpan(caseAgeHours(c) * 3_600_000)}
                  </span>
                )}
              </Fact>
            </dl>
          </CardContent>
        </Card>
      </div>

      <ResolveCaseDialog
        supportCase={c}
        open={resolving}
        onOpenChange={setResolving}
      />
      <ReassignCaseDialog
        supportCase={c}
        open={reassigning}
        onOpenChange={setReassigning}
      />
    </>
  );
}
