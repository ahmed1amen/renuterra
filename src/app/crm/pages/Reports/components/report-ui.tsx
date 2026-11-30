"use client";

import { SALES_USERS } from "@/app/crm/components";
import { TODAY } from "@/features/crm";

/** Salespeople who carry targets and get a tracker card. */
export const REPS = SALES_USERS.filter((u) => u.role === "sales");

export const THIS_YEAR = Number(TODAY.slice(0, 4));

/** Years the targets and trends can show. */
export const YEARS = [2025, 2026] as const;
export const YEAR_OPTIONS = YEARS.map((y) => ({
  id: String(y),
  label: String(y),
}));

/** AED in thousands, one decimal under 10K, for the column charts. */
export function thousands(value: number) {
  const k = value / 1000;
  return k < 10 ? Math.round(k * 10) / 10 : Math.round(k);
}

export const NUM = "text-end font-mono text-xs tabular-nums";
