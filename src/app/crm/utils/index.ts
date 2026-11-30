import { MOCK_NOW } from "@/mocks";

const aed = new Intl.NumberFormat("en-AE", {
  style: "currency",
  currency: "AED",
  maximumFractionDigits: 0,
});

const aedPrecise = new Intl.NumberFormat("en-AE", {
  style: "currency",
  currency: "AED",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** `AED 12,400`. */
export function formatAed(value: number) {
  return aed.format(value);
}

/** `AED 17.50`: unit prices and fees. */
export function formatAedPrecise(value: number) {
  return aedPrecise.format(value);
}

/** `AED 1.2M`, `AED 340K`: tiles and charts. */
export function formatAedShort(value: number) {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `AED ${(value / 1_000_000).toFixed(1)}M`;
  if (abs >= 10_000) return `AED ${Math.round(value / 1000)}K`;
  return formatAed(value);
}

export function formatCount(value: number) {
  return new Intl.NumberFormat("en-US").format(value);
}

/** `12.5` → `12.5`, `3` → `3`, at most `digits` decimals. */
export function formatQty(value: number, digits = 1) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: digits,
  }).format(value);
}

/** `0.256` → `25.6%`; `null` → `-`. */
export function formatPct(value: number | null, digits = 0) {
  if (value === null || !Number.isFinite(value)) return "-";
  return `${(value * 100).toFixed(digits)}%`;
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const timeFmt = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Dubai",
});

/** Year, month (0-based) and day of a value in Dubai time. */
function partsOf(value: string) {
  const date = asDate(value);
  // Dubai is UTC+4 with no daylight saving.
  const dubai = new Date(date.getTime() + 4 * 3_600_000);
  return {
    y: dubai.getUTCFullYear(),
    m: dubai.getUTCMonth(),
    d: dubai.getUTCDate(),
  };
}

/** Day keys are calendar days: format them at noon UTC so no zone shifts them. */
function asDate(value: string) {
  return new Date(value.length === 10 ? `${value}T12:00:00Z` : value);
}

/** `4 Sep 2026` for a day key or timestamp. */
export function formatDate(value: string) {
  const { y, m, d } = partsOf(value);
  return `${d} ${MONTHS[m]} ${y}`;
}

/** `4 Sep`. */
export function formatShortDate(value: string) {
  const { m, d } = partsOf(value);
  return `${d} ${MONTHS[m]}`;
}

/** `4 Sep, 13:10` (Dubai time). */
export function formatDateTime(iso: string) {
  return `${formatShortDate(iso)}, ${timeFmt.format(new Date(iso))}`;
}

/** `Sep 26` for `2026-09`. */
export function formatMonth(monthKey: string) {
  const [y, m] = monthKey.split("-").map(Number);
  return `${MONTHS[m - 1]} ${String(y).slice(2)}`;
}

/** "Just now", "5m ago", "3h ago", "Yesterday", "4d ago", then a date. */
export function formatRelative(iso: string, now = MOCK_NOW) {
  const diff = Date.parse(now) - Date.parse(iso);
  const minutes = Math.round(diff / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return formatShortDate(iso);
}

/** "in 5 days", "today", "3 days ago" for a day key relative to today. */
export function formatDaysFrom(days: number) {
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";
  return days > 0 ? `in ${days} days` : `${-days} days ago`;
}
