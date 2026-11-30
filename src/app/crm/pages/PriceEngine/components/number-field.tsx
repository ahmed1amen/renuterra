"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Trims float noise (`35.00000000001` → `35`) without rounding real decimals. */
function show(value: number | null, scale: number) {
  if (value === null) return "";
  return String(Number((value * scale).toFixed(6)));
}

/**
 * Numeric input (text, so no spinners under the unit) that keeps what the user is typing ("0.", "") while it
 * updates the model live. `scale` shows a ratio as a percentage (0.35 → 35).
 * With `nullable`, clearing the field sends `null`.
 */
export function NumberField({
  value,
  onChange,
  nullable = false,
  scale = 1,
  min = 0,
  prefix,
  suffix,
  placeholder,
  id,
  className,
  "aria-label": ariaLabel,
}: {
  value: number | null;
  onChange: (value: number | null) => void;
  nullable?: boolean;
  scale?: number;
  min?: number;
  prefix?: string;
  suffix?: string;
  placeholder?: string;
  id?: string;
  className?: string;
  "aria-label"?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <span className={cn("relative flex", className)}>
      {prefix ? (
        <span className="text-muted-foreground pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-xs">
          {prefix}
        </span>
      ) : null}
      <Input
        id={id}
        type="text"
        inputMode="decimal"
        aria-label={ariaLabel}
        placeholder={placeholder}
        value={draft ?? show(value, scale)}
        onFocus={() => setDraft(show(value, scale))}
        onBlur={() => setDraft(null)}
        onChange={(e) => {
          const text = e.target.value;
          setDraft(text);
          if (text.trim() === "") {
            if (nullable) onChange(null);
            return;
          }
          const n = Number(text);
          if (Number.isFinite(n)) onChange(Math.max(min, n) / scale);
        }}
        className={cn(
          "text-right font-mono tabular-nums",
          prefix && "ps-11",
          suffix && "pe-12",
        )}
      />
      {suffix ? (
        <span className="text-muted-foreground pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-xs">
          {suffix}
        </span>
      ) : null}
    </span>
  );
}
