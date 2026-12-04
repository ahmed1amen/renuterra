"use client";

import {
  CalendarClock,
  Flag,
  Mail,
  MapPin,
  MessageSquarePlus,
  NotebookPen,
  Phone,
  Users,
} from "lucide-react";
import type { ComponentType } from "react";
import { EmptyState, ErrorState } from "@/components/shared";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { daysBetween, TODAY } from "@/features/crm";
import { cn } from "@/lib/utils";
import type { LeadInteraction, LeadInteractionType } from "@/mocks";
import { INTERACTION_TYPE, UserChip } from "../../../components";
import {
  formatDate,
  formatDateTime,
  formatDaysFrom,
  formatRelative,
} from "../../../utils";

const TYPE_ICON: Record<
  LeadInteractionType,
  ComponentType<{ className?: string }>
> = {
  note: NotebookPen,
  call: Phone,
  email: Mail,
  meeting: Users,
  "site-visit": MapPin,
  "next-action": Flag,
};

/**
 * The lead's interactions, newest first, with the newest next action pinned
 * on top (docs/product/crm.md section 2: "the newest next action is shown on
 * the lead").
 */
export function InteractionLog({
  interactions,
  isPending,
  error,
  onRetry,
  onLog,
}: {
  /** This lead's interactions, newest first. */
  interactions: LeadInteraction[];
  isPending: boolean;
  error: unknown;
  onRetry: () => void;
  onLog: () => void;
}) {
  const next = interactions.find((i) => i.nextAction);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Interaction log</CardTitle>
        <CardDescription>
          Calls, emails, meetings and site visits, newest first.
        </CardDescription>
        <CardAction>
          <Button size="sm" variant="outline" onClick={onLog}>
            <MessageSquarePlus data-icon="inline-start" />
            Log interaction
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-5">
        {isPending ? (
          <output className="block space-y-3" aria-busy>
            {[0, 1, 2].map((n) => (
              <Skeleton key={n} className="h-16 w-full" />
            ))}
          </output>
        ) : error ? (
          <ErrorState error={error} onRetry={onRetry} />
        ) : interactions.length === 0 ? (
          <EmptyState
            className="py-10"
            title="No interactions yet"
            description="Log the first call or email to start the history."
            action={
              <Button size="sm" onClick={onLog}>
                <MessageSquarePlus data-icon="inline-start" />
                Log interaction
              </Button>
            }
          />
        ) : (
          <>
            {next?.nextAction ? <NextActionBanner interaction={next} /> : null}
            <ol className="space-y-5">
              {interactions.map((item, n) => (
                <TimelineItem
                  key={item.id}
                  item={item}
                  last={n === interactions.length - 1}
                />
              ))}
            </ol>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function NextActionBanner({ interaction }: { interaction: LeadInteraction }) {
  const due = interaction.nextActionDate;
  const days = due ? daysBetween(TODAY, due) : null;
  const overdue = days !== null && days < 0;
  const soon = days !== null && days <= 1 && !overdue;
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-lg border p-3",
        overdue
          ? "border-destructive/30 bg-destructive-bg"
          : soon
            ? "border-warning/30 bg-warning-bg"
            : "border-info/20 bg-info-bg",
      )}
    >
      <CalendarClock
        className={cn(
          "mt-0.5 size-4 shrink-0",
          overdue ? "text-destructive" : soon ? "text-warning" : "text-info",
        )}
        aria-hidden
      />
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="text-muted-foreground text-xs font-medium">Next action</p>
        <p className="text-sm font-medium">{interaction.nextAction}</p>
        {due && days !== null ? (
          <p
            className={cn(
              "text-xs",
              overdue
                ? "text-destructive font-medium"
                : "text-muted-foreground",
            )}
          >
            Due {formatDate(due)},{" "}
            {overdue
              ? `overdue by ${-days} ${-days === 1 ? "day" : "days"}`
              : formatDaysFrom(days)}
          </p>
        ) : null}
      </div>
      <span className="text-muted-foreground shrink-0 text-xs">
        Set {formatRelative(interaction.at)}
      </span>
    </div>
  );
}

function TimelineItem({
  item,
  last,
}: {
  item: LeadInteraction;
  last: boolean;
}) {
  const Icon = TYPE_ICON[item.type];
  return (
    <li className="relative flex gap-3">
      {last ? null : (
        <span
          className="bg-border absolute start-4 top-9 -bottom-5 w-px"
          aria-hidden
        />
      )}
      <span className="bg-muted text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-full">
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1 space-y-1 pt-0.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <p className="text-sm">
            <span className="font-medium">{INTERACTION_TYPE[item.type]}</span>
            <span className="text-muted-foreground">
              {" "}
              · {formatRelative(item.at)}
            </span>
          </p>
          <span className="flex items-center gap-2">
            <UserChip userId={item.byId} hideName />
            <span
              className="text-muted-foreground text-xs"
              title={formatDateTime(item.at)}
            >
              {formatDateTime(item.at)}
            </span>
          </span>
        </div>
        <p className="text-sm">{item.summary}</p>
        {item.details ? (
          <p className="text-muted-foreground text-sm">{item.details}</p>
        ) : null}
        {item.nextAction ? (
          <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
            <Flag className="size-3" aria-hidden />
            Next: {item.nextAction}
            {item.nextActionDate
              ? `, due ${formatDate(item.nextActionDate)}`
              : null}
          </p>
        ) : null}
      </div>
    </li>
  );
}
