/**
 * Human-facing numbers: `SQ-000123`, `SC-000123`, `OPP-000123`,
 * `REN-CUST-000123`, `REN-SP-000123`, `CASE-20260904-0001`.
 * The next number is one above the highest already used with that prefix.
 */

/** Highest sequence among `numbers` that start with `prefix` and a run of digits. */
function highest(prefix: string, numbers: string[]) {
  let max = 0;
  for (const n of numbers) {
    if (!n.startsWith(prefix)) continue;
    const digits = /^\d+/.exec(n.slice(prefix.length));
    if (digits) max = Math.max(max, Number(digits[0]));
  }
  return max;
}

/** `nextNumber("SQ-", ["SQ-000123"])` → `"SQ-000124"`. */
export function nextNumber(prefix: string, numbers: string[], width = 6) {
  return `${prefix}${String(highest(prefix, numbers) + 1).padStart(width, "0")}`;
}

/** `CASE-YYYYMMDD-NNNN`, the next for that day (the old random suffix could collide). */
export function nextCaseNumber(dayKey: string, numbers: string[]) {
  return nextNumber(`CASE-${dayKey.replaceAll("-", "")}-`, numbers, 4);
}

/** Base number of a contract family: `SC-000123-R1` and `SC-000123-v2` → `SC-000123`. */
export function contractBaseNumber(number: string) {
  return number.replace(/-(R|v)\d+$/, "");
}
