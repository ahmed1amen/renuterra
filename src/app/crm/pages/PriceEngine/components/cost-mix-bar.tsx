import { formatAed, formatPct } from "@/app/crm/utils";
import type { CostLine } from "@/features/crm";
import { cn } from "@/lib/utils";
import { COST_COLOR } from "./price-meta";

/** Where the month's cost goes: one stacked bar plus a legend with AED per month. */
export function CostMixBar({ lines }: { lines: CostLine[] }) {
  const total = lines.reduce((sum, l) => sum + l.monthly, 0);

  return (
    <figure className="space-y-2.5">
      <figcaption className="text-muted-foreground text-xs">
        Cost mix per month
      </figcaption>
      <div
        className="bg-muted flex h-3 w-full overflow-hidden rounded-full"
        role="img"
        aria-label={lines
          .map((l) => `${l.label} ${formatPct(total ? l.monthly / total : 0)}`)
          .join(", ")}
      >
        {total
          ? lines
              .filter((l) => l.monthly > 0)
              .map((l) => (
                <span
                  key={l.key}
                  title={`${l.label}: ${formatAed(l.monthly)} (${formatPct(l.monthly / total)})`}
                  className={cn(
                    "h-full border-card not-last:border-e-2",
                    COST_COLOR[l.key],
                  )}
                  style={{ width: `${(l.monthly / total) * 100}%` }}
                />
              ))
          : null}
      </div>
      <ul className="grid grid-cols-5 gap-2">
        {lines.map((l) => (
          <li key={l.key} className="min-w-0 space-y-0.5">
            <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
              <span
                aria-hidden
                className={cn(
                  "size-2.5 shrink-0 rounded-sm",
                  COST_COLOR[l.key],
                )}
              />
              <span className="truncate">{l.label}</span>
            </span>
            <span className="block font-mono text-sm tabular-nums">
              {formatAed(l.monthly)}
            </span>
            <span className="text-muted-foreground block font-mono text-[11px] tabular-nums">
              {formatPct(total ? l.monthly / total : 0)}
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
