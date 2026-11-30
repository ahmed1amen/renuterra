"use client";

import { MapPinCheck, MapPinX, X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { FREQUENCY, TIER, WINDOW } from "@/app/crm/components";
import { formatAed, formatCount, formatDateTime } from "@/app/crm/utils";
import { StatusPill, StreamTag } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { invoiceIdentity, SITE_LOCATION_ISSUE } from "@/features/crm";
import { cn } from "@/lib/utils";
import type { Appointment, ServiceLine } from "@/mocks";
import {
  AppointmentStatusPill,
  formatCountUnit,
  formatDays,
  formatTimeWindow,
  SERVICE_TYPE,
} from "./site-meta";
import type { SiteRow } from "./site-model";

const STOPPED: Record<ServiceLine["contractStatus"], string> = {
  active: "In service",
  expired: "Contract expired",
  suspended: "Suspended",
  "credit-hold": "Credit hold",
};

/**
 * Everything about one service point, for the map's hover card: the site,
 * the services we run there, its orders from Field Service and a commercial
 * summary.
 */
export function SiteCard({
  row,
  pinned,
  onClose,
}: {
  row: SiteRow;
  /** Selected by a click: show a close button. */
  pinned: boolean;
  onClose: () => void;
}) {
  const { sp, customer } = row;
  const identity = customer ? invoiceIdentity(customer, sp.id) : null;

  return (
    <article aria-label={`${sp.name}, site details`} className="text-sm">
      <header className="flex items-start gap-2 border-b px-4 pt-3.5 pb-3">
        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="leading-snug font-semibold">{sp.name}</h3>
          <p className="text-muted-foreground font-mono text-xs">{sp.number}</p>
          {customer ? (
            <p className="text-xs">
              <Link
                href={`/crm/customers/${customer.id}`}
                className="text-info font-medium hover:underline"
              >
                {customer.name}
              </Link>
              <span className="text-muted-foreground">
                {" "}
                · {TIER[customer.tier]}
              </span>
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <StatusPill
              tone={sp.status === "active" ? "success" : "neutral"}
              dot
            >
              {sp.status === "active" ? "Active" : "Inactive"}
            </StatusPill>
            {row.pinIssue ? (
              <Badge
                variant="warning"
                title={SITE_LOCATION_ISSUE[row.pinIssue]}
              >
                <MapPinX aria-hidden />
                Needs pin
              </Badge>
            ) : (
              <Badge variant="neutral">
                <MapPinCheck aria-hidden className="text-success" />
                Pin OK
              </Badge>
            )}
          </div>
        </div>
        {pinned ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Clear selection"
            className="text-muted-foreground hover:bg-muted hover:text-foreground -mr-1.5 rounded-md p-1 transition-colors"
          >
            <X className="size-4" aria-hidden />
          </button>
        ) : null}
      </header>

      <Section title="Site">
        <dl className="grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-1.5 text-xs">
          <Term label="Address">{sp.address}</Term>
          <Term label="Area">
            {sp.area}, {sp.emirate}
          </Term>
          {sp.accessNotes ? <Term label="Access">{sp.accessNotes}</Term> : null}
          {sp.attributes.length ? (
            <Term label="Attributes">
              <span className="flex flex-wrap gap-1">
                {sp.attributes.map((a) => (
                  <Badge key={a} variant="outline" className="font-normal">
                    {a}
                  </Badge>
                ))}
              </span>
            </Term>
          ) : null}
          {identity ? (
            <Term label="Invoiced as">
              {identity.name}
              {identity.trn ? (
                <span className="text-muted-foreground block font-mono">
                  TRN {identity.trn}
                </span>
              ) : null}
            </Term>
          ) : null}
        </dl>
      </Section>

      <Section
        title="Services"
        aside={`${row.inServiceCount} of ${row.lines.length} in service`}
      >
        {row.lines.length ? (
          <ul className="space-y-2">
            {row.lines.map(({ line, item, stream, inService, monthly }) => {
              const days = formatDays(line);
              const time = formatTimeWindow(line);
              return (
                <li key={line.id} className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={cn(
                        "min-w-0 text-xs font-medium",
                        !inService && "text-muted-foreground",
                      )}
                    >
                      {item?.name ?? line.serviceItemId}
                    </span>
                    <StatusPill tone={inService ? "success" : "neutral"}>
                      {inService ? "In service" : "Stopped"}
                    </StatusPill>
                  </div>
                  <div className="text-muted-foreground flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs">
                    {stream ? (
                      <StreamTag
                        stream={stream}
                        className="h-5 px-2 text-[11px]"
                      />
                    ) : null}
                    <span>
                      {formatCountUnit(line.quantity, item?.countUnit)} ·{" "}
                      {FREQUENCY[line.frequency]}
                      {days ? ` (${days})` : ""} · {WINDOW[line.window]}
                      {time ? `, ${time}` : ""}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 text-xs">
                    <span className="text-muted-foreground">
                      {inService ? null : STOPPED[line.contractStatus]}
                    </span>
                    {monthly !== null ? (
                      <span className="font-mono tabular-nums">
                        {formatAed(monthly)} / mo
                      </span>
                    ) : inService ? (
                      <span className="text-muted-foreground">
                        No contract line in force
                      </span>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-muted-foreground text-xs">
            No service lines. Nothing is scheduled at this site.
          </p>
        )}
      </Section>

      <Section title="Orders">
        <div className="grid grid-cols-2 gap-3">
          <Visit label="Next visit" visit={row.nextVisit} />
          <Visit label="Last visit" visit={row.lastVisit} />
        </div>
        <p className="text-muted-foreground mt-2.5 text-xs">
          Last 30 days:{" "}
          <span className="text-foreground font-mono tabular-nums">
            {row.last30.completed}
          </span>{" "}
          completed,{" "}
          <span
            className={cn(
              "font-mono tabular-nums",
              row.last30.failed ? "text-destructive" : "text-foreground",
            )}
          >
            {row.last30.failed}
          </span>{" "}
          failed,{" "}
          <span className="text-foreground font-mono tabular-nums">
            {row.last30.cancelled}
          </span>{" "}
          cancelled
        </p>
        <p className="text-muted-foreground mt-1 text-xs">
          Open work orders:{" "}
          <span className="text-foreground font-mono tabular-nums">
            {formatCount(row.openWorkOrders)}
          </span>
        </p>
      </Section>

      <Section title="Summary" last>
        <dl className="grid grid-cols-3 gap-3 text-xs">
          <div className="space-y-0.5">
            <dt className="text-muted-foreground">Contracted / mo</dt>
            <dd className="font-mono text-sm font-semibold tabular-nums">
              {row.monthly ? formatAed(row.monthly) : "-"}
            </dd>
          </div>
          <div className="space-y-0.5">
            <dt className="text-muted-foreground">Contracts in force</dt>
            <dd className="flex flex-col">
              {row.contracts.length
                ? row.contracts.map((c) => (
                    <Link
                      key={c.id}
                      href={`/crm/contracts/${c.id}`}
                      className="text-info font-mono hover:underline"
                    >
                      {c.number}
                    </Link>
                  ))
                : "None"}
            </dd>
          </div>
          <div className="space-y-0.5">
            <dt className="text-muted-foreground">Open cases</dt>
            <dd>
              <span className="font-mono text-sm font-semibold tabular-nums">
                {row.openCases}
              </span>
              {row.overdueCases ? (
                <span className="text-destructive block">
                  {row.overdueCases} overdue
                </span>
              ) : null}
            </dd>
          </div>
        </dl>
      </Section>
    </article>
  );
}

function Section({
  title,
  aside,
  last = false,
  children,
}: {
  title: string;
  aside?: string;
  last?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={cn("px-4 py-3", !last && "border-b")}>
      <h4 className="text-muted-foreground mb-2 flex items-baseline justify-between gap-2 text-[11px] font-semibold tracking-wide uppercase">
        {title}
        {aside ? (
          <span className="font-normal tracking-normal normal-case">
            {aside}
          </span>
        ) : null}
      </h4>
      {children}
    </section>
  );
}

function Term({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </>
  );
}

function Visit({ label, visit }: { label: string; visit: Appointment | null }) {
  return (
    <div className="min-w-0 space-y-1 text-xs">
      <p className="text-muted-foreground">{label}</p>
      {visit ? (
        <>
          <p className="font-medium">
            {visit.status === "completed" && visit.completedAt
              ? formatDateTime(visit.completedAt)
              : formatDateTime(visit.windowStart)}
          </p>
          <p className="text-muted-foreground truncate">
            {SERVICE_TYPE[visit.serviceType]} · {visit.ref}
          </p>
          <AppointmentStatusPill status={visit.status} />
        </>
      ) : (
        <p className="text-muted-foreground">None</p>
      )}
    </div>
  );
}
