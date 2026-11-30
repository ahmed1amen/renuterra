/**
 * Customer service case rules (docs/product/crm.md section 7).
 */
import type { CasePriority, CaseStatus, SupportCase } from "@/mocks";
import { MOCK_NOW } from "@/mocks";

/** Open work: what "active cases" counts (waiting on the customer included). */
export const ACTIVE_CASE_STATUSES: CaseStatus[] = [
  "open",
  "in-progress",
  "waiting-on-customer",
];

export const DONE_CASE_STATUSES: CaseStatus[] = ["resolved", "closed"];

/** Response target from creation, in hours. */
export const RESPONSE_TARGET_HOURS: Record<CasePriority, number> = {
  urgent: 4,
  high: 24,
  normal: 72,
  low: 120,
};

export function isActiveCase(c: Pick<SupportCase, "status">) {
  return ACTIVE_CASE_STATUSES.includes(c.status);
}

/** When the case should be resolved by. */
export function caseDueAt(c: Pick<SupportCase, "createdAt" | "priority">) {
  return new Date(
    Date.parse(c.createdAt) + RESPONSE_TARGET_HOURS[c.priority] * 3_600_000,
  ).toISOString();
}

/** Unresolved past its response target. */
export function isCaseOverdue(
  c: Pick<SupportCase, "createdAt" | "priority" | "status">,
  now = MOCK_NOW,
) {
  return isActiveCase(c) && Date.parse(caseDueAt(c)) < Date.parse(now);
}

/** Hours since the case was opened (to resolution, if resolved). */
export function caseAgeHours(
  c: Pick<SupportCase, "createdAt" | "resolvedAt">,
  now = MOCK_NOW,
) {
  return Math.max(
    0,
    Math.round(
      (Date.parse(c.resolvedAt ?? now) - Date.parse(c.createdAt)) / 3_600_000,
    ),
  );
}

/**
 * Fields a status change touches: resolving stamps the time (and needs
 * resolution notes), reopening clears it.
 */
export function statusChange(
  c: SupportCase,
  status: CaseStatus,
  at: string,
): Partial<SupportCase> {
  const done = DONE_CASE_STATUSES.includes(status);
  return {
    status,
    updatedAt: at,
    resolvedAt: done ? (c.resolvedAt ?? at) : null,
  };
}
