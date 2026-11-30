"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useSharedServicePoints } from "@/features/customers";
import { fieldServiceApi } from "../api";
import { fieldServiceKeys } from "../query-keys";
import { useServiceLineStore } from "../service-line-store";

/**
 * Service points shared with the CRM (sites added there, service lines from
 * contracts put in force), plus Field Service's own line overrides such as
 * an accepted fill rate.
 */
export function useServicePoints() {
  const query = useQuery({
    queryKey: fieldServiceKeys.servicePoints(),
    queryFn: fieldServiceApi.listServicePoints,
  });
  const shared = useSharedServicePoints(query.data);
  const patches = useServiceLineStore((s) => s.patches);
  const data = useMemo(
    () =>
      shared?.map((sp) =>
        sp.serviceLines.some((l) => patches[l.id])
          ? {
              ...sp,
              serviceLines: sp.serviceLines.map((l) =>
                patches[l.id] ? { ...l, ...patches[l.id] } : l,
              ),
            }
          : sp,
      ),
    [shared, patches],
  );
  return { ...query, data };
}
