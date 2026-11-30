import { RESPONSE_TARGET_HOURS } from "@/features/crm";
import type { CasePriority } from "@/mocks";

/** `45m`, `5h`, `3d`: a span of time in its largest sensible unit. */
export function formatSpan(ms: number) {
  const minutes = Math.round(Math.abs(ms) / 60_000);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours}h`;
  return `${Math.round(hours / 24)}d`;
}

/** `4 hours`, `1 day`, `3 days`: the response target for a priority. */
export function responseTarget(priority: CasePriority) {
  const hours = RESPONSE_TARGET_HOURS[priority];
  if (hours < 24) return `${hours} hours`;
  const days = hours / 24;
  return days === 1 ? "1 day" : `${days} days`;
}
