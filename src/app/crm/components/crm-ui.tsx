"use client";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { findUser } from "@/mocks";

/** Initials avatar plus name for an owner, KAM or assignee. */
export function UserChip({
  userId,
  className,
  hideName = false,
}: {
  userId: string | null | undefined;
  className?: string;
  hideName?: boolean;
}) {
  const user = userId ? findUser(userId) : undefined;
  if (!user) {
    return <span className="text-muted-foreground text-sm">Unassigned</span>;
  }
  return (
    <span
      className={cn("inline-flex min-w-0 items-center gap-2", className)}
      title={user.name}
    >
      <Avatar className="size-6">
        <AvatarFallback className="text-[10px]">{user.initials}</AvatarFallback>
      </Avatar>
      {hideName ? null : <span className="truncate text-sm">{user.name}</span>}
    </span>
  );
}

/** Label / value pair for detail sidebars. */
export function Fact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-0.5">
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

/**
 * The status pill row above a list: one chip per filter value with its count.
 * `counts` keys match the option ids.
 */
export function FilterChips<T extends string>({
  options,
  value,
  onChange,
  counts,
  label,
}: {
  options: { id: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  counts?: Map<T, number>;
  label: string;
}) {
  return (
    <ul className="flex flex-wrap items-center gap-1.5" aria-label={label}>
      {options.map((option) => {
        const active = value === option.id;
        return (
          <li key={option.id}>
            <button
              type="button"
              onClick={() => onChange(option.id)}
              aria-pressed={active}
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors",
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted",
              )}
            >
              {option.label}
              {counts ? (
                <span className="font-mono text-[11px] tabular-nums opacity-70">
                  {counts.get(option.id) ?? 0}
                </span>
              ) : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Skeleton rows for a loading list. */
export function ListSkeleton({
  rows = 6,
  label,
}: {
  rows?: number;
  label: string;
}) {
  return (
    <output className="block space-y-3" aria-busy aria-label={label}>
      {Array.from({ length: rows }, (_, n) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
        <Skeleton key={n} className="h-12 w-full" />
      ))}
    </output>
  );
}

/** Skeleton for a detail page: header, tiles and a body block. */
export function DetailSkeleton({ label }: { label: string }) {
  return (
    <output className="block space-y-4" aria-busy aria-label={label}>
      <Skeleton className="h-4 w-64" />
      <Skeleton className="h-8 w-80" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((n) => (
          <Skeleton key={n} className="h-24 w-full" />
        ))}
      </div>
      <Skeleton className="h-72 w-full" />
    </output>
  );
}

/** A thin progress bar, e.g. target progress or win rate. */
export function Meter({
  value,
  tone = "default",
  label,
}: {
  /** 0–1; clamped. */
  value: number;
  tone?: "default" | "success" | "warning" | "destructive";
  label: string;
}) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <Progress
      value={pct}
      aria-label={label}
      className={cn(
        "w-full [&_[data-slot=progress-track]]:h-2",
        tone === "success" && "[&_[data-slot=progress-indicator]]:bg-success",
        tone === "warning" && "[&_[data-slot=progress-indicator]]:bg-warning",
        tone === "destructive" &&
          "[&_[data-slot=progress-indicator]]:bg-destructive",
      )}
    />
  );
}
