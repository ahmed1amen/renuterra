"use client";

import { formatShortDate } from "@/app/crm/utils";
import {
  BarList,
  Columns,
  findStream,
  type WasteStream,
} from "@/components/shared";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { TODAY } from "@/features/crm";
import type { Appointment } from "@/mocks";
import { daysAround, dubaiDay, type SiteRow } from "./site-model";

/** Count per key, largest first. */
function tally<T>(
  list: T[],
  keyOf: (item: T) => string | string[] | null,
  labelOf: (key: string) => string = (k) => k,
  tagOf?: (key: string) => string | undefined,
) {
  const counts = new Map<string, number>();
  for (const item of list) {
    const keys = keyOf(item);
    for (const key of Array.isArray(keys) ? keys : keys ? [keys] : []) {
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([key, value]) => ({
      key,
      label: labelOf(key),
      value,
      tag: tagOf?.(key),
    }));
}

/**
 * Where the shown sites are, what they produce and how busy they are: the
 * insights beside the map, following the same filters.
 */
export function SiteInsights({
  rows,
  appointments,
  loading,
}: {
  rows: SiteRow[];
  appointments: Appointment[];
  loading: boolean;
}) {
  const areaEmirate = new Map(rows.map((r) => [r.sp.area, r.sp.emirate]));
  const byEmirate = tally(rows, (r) => r.sp.emirate);
  const byArea = tally(
    rows,
    (r) => r.sp.area,
    undefined,
    (area) => areaEmirate.get(area),
  ).slice(0, 6);
  const byStream = tally(
    rows,
    (r) => r.streams,
    (id) => findStream(id as WasteStream).label,
  );
  const noService = rows.filter((r) => r.inServiceCount === 0).length;

  const ids = new Set(rows.map((r) => r.sp.id));
  const days = daysAround(-6, 6);
  const perDay = days.map((day) => {
    const visits = appointments.filter(
      (a) =>
        ids.has(a.servicePointId) &&
        a.status !== "cancelled" &&
        dubaiDay(a.windowStart) === day,
    );
    const failed = visits.filter((a) => a.status === "failed").length;
    return {
      key: day,
      label: day === TODAY ? "Today" : formatShortDate(day),
      value: visits.length,
      note: failed ? `${failed} failed` : undefined,
    };
  });
  const peak = Math.max(1, ...perDay.map((d) => d.value));

  return (
    <div className="grid grid-cols-3 gap-4">
      <Card size="sm">
        <CardHeader>
          <CardTitle>Sites by emirate and area</CardTitle>
          <CardDescription>Shown service points</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? (
            <Skeleton className="h-40 w-full" />
          ) : (
            <>
              <BarList rows={byEmirate} empty="No sites" />
              <div className="space-y-2">
                <p className="text-muted-foreground text-xs">Top areas</p>
                <BarList rows={byArea} empty="No sites" />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card size="sm">
        <CardHeader>
          <CardTitle>Sites by waste stream</CardTitle>
          <CardDescription>
            Streams in service; a site with several counts in each
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <Skeleton className="h-40 w-full" />
          ) : (
            <>
              <BarList rows={byStream} empty="No streams in service" />
              {noService ? (
                <p className="text-muted-foreground text-xs">
                  {noService} {noService === 1 ? "site has" : "sites have"} no
                  active service.
                </p>
              ) : null}
            </>
          )}
        </CardContent>
      </Card>

      <Card size="sm">
        <CardHeader>
          <CardTitle>Visits per day</CardTitle>
          <CardDescription>
            Field Service orders at these sites, the past week and the next
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-40 w-full" />
          ) : (
            <Columns rows={perDay} unit=" visits" max={peak} height={140} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
