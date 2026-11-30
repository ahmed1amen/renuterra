"use client";

import { ArrowUpRight, CalendarCheck, Hourglass } from "lucide-react";
import Link from "next/link";
import { formatDaysFrom, formatShortDate } from "@/app/crm/utils";
import { EmptyState } from "@/components/shared";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { daysBetween, type PipelineDeal, TODAY } from "@/features/crm";
import { DealRows } from "./sales-ui";

function AllOpportunities() {
  return (
    <CardAction>
      <Link
        href="/crm/opportunities"
        className="text-info flex items-center gap-1 text-sm hover:underline"
      >
        All opportunities
        <ArrowUpRight className="size-3.5" aria-hidden />
      </Link>
    </CardAction>
  );
}

/** Open deals expected to close in the next 30 days: red at 7 days or less, amber at 14 or less. */
export function ClosingSoonCard({ deals }: { deals: PipelineDeal[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Closing soon</CardTitle>
        <CardDescription>
          Open deals with an expected close date in the next 30 days.
        </CardDescription>
        <AllOpportunities />
      </CardHeader>
      <CardContent>
        {deals.length === 0 ? (
          <EmptyState
            icon={CalendarCheck}
            title="Nothing closing in the next 30 days"
            description="Deals show here as their expected close date comes up."
            className="py-8"
          />
        ) : (
          <DealRows
            deals={deals}
            aside={(d) => {
              const days = daysBetween(TODAY, d.opp.expectedCloseDate);
              return {
                text: formatShortDate(d.opp.expectedCloseDate),
                sub: formatDaysFrom(days),
                tone:
                  days <= 7
                    ? "destructive"
                    : days <= 14
                      ? "warning"
                      : undefined,
              };
            }}
          />
        )}
      </CardContent>
    </Card>
  );
}

/** Open deals not touched in over 30 days, oldest first: red over 60 days. */
export function StaleDealsCard({ deals }: { deals: PipelineDeal[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Stale deals</CardTitle>
        <CardDescription>
          Open deals with no update in over 30 days, oldest first.
        </CardDescription>
        <AllOpportunities />
      </CardHeader>
      <CardContent>
        {deals.length === 0 ? (
          <EmptyState
            icon={Hourglass}
            title="No stale deals"
            description="Every open deal was updated in the last 30 days."
            className="py-8"
          />
        ) : (
          <DealRows
            deals={deals}
            aside={(d) => {
              const days = daysBetween(d.opp.updatedAt, TODAY);
              return {
                text: `${days} days idle`,
                sub: `Updated ${formatShortDate(d.opp.updatedAt)}`,
                tone: days > 60 ? "destructive" : "warning",
              };
            }}
          />
        )}
      </CardContent>
    </Card>
  );
}
