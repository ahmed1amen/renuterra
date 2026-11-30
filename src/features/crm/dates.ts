import { MOCK_NOW } from "@/mocks";

/** The mock "today" as a day key (`2026-09-04`); every CRM rule runs against it. */
export const TODAY = MOCK_NOW.slice(0, 10);

/** Day key `n` days after `day`. */
export function addDays(day: string, n: number) {
  const date = new Date(`${day.slice(0, 10)}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + n);
  return date.toISOString().slice(0, 10);
}

/** Same day `n` months later, clamped to the month's end (31 Jan + 1 → 28 Feb). */
export function addMonths(day: string, n: number) {
  const [y, m, d] = day.slice(0, 10).split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(d, last));
  return target.toISOString().slice(0, 10);
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string) {
  return Math.round(
    (Date.parse(`${to.slice(0, 10)}T00:00:00Z`) -
      Date.parse(`${from.slice(0, 10)}T00:00:00Z`)) /
      86_400_000,
  );
}

/** `2026-09` for a day key or ISO timestamp. */
export function monthKey(day: string) {
  return day.slice(0, 7);
}
