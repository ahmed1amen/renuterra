"use client";

import { cn } from "@/lib/utils";
import type { WasteStreamId } from "@/mocks";
import { NO_SERVICE_FILL, STREAM_FILL } from "./site-meta";

const PIN_PATH =
  "M13 33.5C13 33.5 25 20.6 25 13A12 12 0 1 0 1 13c0 7.6 12 20.5 12 20.5Z";

/** Pin height in px: the card centres on the pin's head, this far above the tip. */
export const PIN_HEIGHT = 34;

/**
 * A teardrop pin anchored at its tip. The body carries the site's main
 * waste stream; grey when nothing is in service; faded and dashed when the
 * site is inactive.
 */
export function SitePin({
  stream,
  inactive,
  label,
  emphasis,
  selected,
  onClick,
  onEnter,
  onLeave,
}: {
  stream: WasteStreamId | null;
  inactive: boolean;
  /** Accessible name and tooltip fallback. */
  label: string;
  /** Hovered on the map or its row hovered in the list. */
  emphasis: boolean;
  selected: boolean;
  onClick: () => void;
  onEnter: () => void;
  onLeave: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={selected}
      onClick={onClick}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      onFocus={onEnter}
      onBlur={onLeave}
      className={cn(
        "group absolute -translate-x-1/2 -translate-y-full rounded-full outline-none",
        selected || emphasis ? "z-20" : "z-10",
      )}
    >
      <svg
        width="26"
        height={PIN_HEIGHT}
        viewBox="0 0 26 34"
        aria-hidden
        className={cn(
          "origin-bottom drop-shadow-sm transition-transform",
          "group-focus-visible:-translate-y-0.5",
          emphasis && "scale-110",
          selected && "scale-125",
          inactive && !selected && !emphasis && "opacity-45",
        )}
      >
        <title>{label}</title>
        <path
          d={PIN_PATH}
          className={cn(
            stream ? STREAM_FILL[stream] : NO_SERVICE_FILL,
            selected || emphasis ? "stroke-foreground" : "stroke-card",
          )}
          strokeWidth={selected ? 2.5 : 1.5}
          strokeDasharray={inactive ? "3 2" : undefined}
        />
        <circle cx="13" cy="13" r="4.5" className="fill-card" />
      </svg>
    </button>
  );
}

/** The pin glyph alone, for the legend. */
export function PinGlyph({
  stream,
  label,
  inactive = false,
}: {
  stream: WasteStreamId | null;
  label: string;
  inactive?: boolean;
}) {
  return (
    <svg
      width="12"
      height="16"
      viewBox="0 0 26 34"
      aria-hidden
      className={cn("shrink-0", inactive && "opacity-45")}
    >
      <title>{label}</title>
      <path
        d={PIN_PATH}
        className={cn(
          stream ? STREAM_FILL[stream] : NO_SERVICE_FILL,
          "stroke-card",
        )}
        strokeWidth={2}
        strokeDasharray={inactive ? "4 3" : undefined}
      />
      <circle cx="13" cy="13" r="4.5" className="fill-card" />
    </svg>
  );
}
