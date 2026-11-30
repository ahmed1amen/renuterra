"use client";

import { MapPinOff } from "lucide-react";
import {
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { formatCount } from "@/app/crm/utils";
import { type LatLng, OsmMap, WASTE_STREAMS } from "@/components/shared";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { WasteStreamId } from "@/mocks";
import { SiteCard } from "./site-card";
import type { SiteRow } from "./site-model";
import { PIN_HEIGHT, PinGlyph, SitePin } from "./site-pin";

/** Dubai, when there is nothing to centre on. */
const FALLBACK_CENTRE = { lat: 25.2, lng: 55.27 };
const MAP_HEIGHT = 520;
const CARD_WIDTH = 360;
const CARD_GAP = 18;
const EDGE = 8;
/** Grace period to move the pointer from a pin onto its card. */
const CLOSE_DELAY = 180;

function centreOf(rows: SiteRow[]): LatLng {
  if (!rows.length) return FALLBACK_CENTRE;
  return {
    lat: rows.reduce((s, r) => s + r.sp.lat, 0) / rows.length,
    lng: rows.reduce((s, r) => s + r.sp.lng, 0) / rows.length,
  };
}

/** Rough zoom that keeps every pin on screen. */
function zoomFor(rows: SiteRow[]) {
  if (rows.length < 2) return 13;
  const lats = rows.map((r) => r.sp.lat);
  const lngs = rows.map((r) => r.sp.lng);
  const span = Math.max(
    Math.max(...lats) - Math.min(...lats),
    Math.max(...lngs) - Math.min(...lngs),
  );
  if (span > 0.8) return 9;
  if (span > 0.3) return 10;
  if (span > 0.12) return 11;
  if (span > 0.05) return 12;
  return 13;
}

/** A request to centre the map on one site (a row was clicked). */
export type MapFocus = { id: string; nonce: number } | null;

/**
 * Every filtered service point on the basemap, coloured by its main waste
 * stream. Hover or focus a pin for the site card; click to keep it open.
 */
export function SitesMap({
  rows,
  loading,
  selectedId,
  highlightId,
  focus,
  onSelect,
  onShowNeedsPin,
}: {
  rows: SiteRow[];
  loading: boolean;
  selectedId: string | null;
  /** Row hovered in the list. */
  highlightId: string | null;
  focus: MapFocus;
  onSelect: (id: string | null) => void;
  onShowNeedsPin: () => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: MAP_HEIGHT });
  const [hoverId, setHoverId] = useState<string | null>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const pressedAt = useRef<{ x: number; y: number } | null>(null);

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      setSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  const enter = (id: string) => {
    window.clearTimeout(closeTimer.current);
    setHoverId(id);
  };
  const leave = () => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setHoverId(null), CLOSE_DELAY);
  };
  const holdCard = () => window.clearTimeout(closeTimer.current);

  const mapped = rows.filter((r) => !r.pinIssue);
  const unmapped = rows.length - mapped.length;
  const cardRow =
    mapped.find((r) => r.sp.id === hoverId) ??
    mapped.find((r) => r.sp.id === selectedId) ??
    null;
  const focusRow = focus ? mapped.find((r) => r.sp.id === focus.id) : null;

  // Background click clears the selection; a drag to pan does not.
  const onPointerDown = (e: PointerEvent) => {
    pressedAt.current = { x: e.clientX, y: e.clientY };
  };
  const onClick = (e: MouseEvent) => {
    const from = pressedAt.current;
    pressedAt.current = null;
    if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 4) return;
    if ((e.target as HTMLElement).closest("button, a, [data-map-overlay]"))
      return;
    onSelect(null);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    setHoverId(null);
    onSelect(null);
  };

  if (loading) {
    return (
      <Skeleton className="w-full rounded-lg" style={{ height: MAP_HEIGHT }} />
    );
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: clicks on the bare map clear the selection; pins and the card are buttons and links.
    <div
      ref={wrap}
      className="relative overflow-hidden rounded-lg border"
      style={{ height: MAP_HEIGHT }}
      onPointerDown={onPointerDown}
      onClick={onClick}
      onKeyDown={onKeyDown}
    >
      <OsmMap
        // Remount when the set or the focus changes, so the view re-fits.
        key={`${mapped.map((r) => r.sp.id).join()}|${focus?.nonce ?? 0}`}
        center={focusRow ? focusRow.sp : centreOf(mapped)}
        zoom={focusRow ? 13 : zoomFor(mapped)}
        className="absolute inset-0"
      >
        {({ toScreen }) => (
          <>
            {mapped.map((row) => {
              const at = toScreen(row.sp);
              return (
                <span
                  key={row.sp.id}
                  className="absolute"
                  style={{ left: at.x, top: at.y }}
                >
                  <SitePin
                    stream={row.mainStream}
                    inactive={row.sp.status === "inactive"}
                    label={`${row.sp.name}, ${row.sp.number}`}
                    emphasis={
                      row.sp.id === hoverId || row.sp.id === highlightId
                    }
                    selected={row.sp.id === selectedId}
                    onClick={() =>
                      onSelect(row.sp.id === selectedId ? null : row.sp.id)
                    }
                    onEnter={() => enter(row.sp.id)}
                    onLeave={leave}
                  />
                </span>
              );
            })}
            {cardRow ? (
              <FloatingCard
                anchor={toScreen(cardRow.sp)}
                bounds={size}
                onEnter={holdCard}
                onLeave={leave}
              >
                <SiteCard
                  row={cardRow}
                  pinned={cardRow.sp.id === selectedId}
                  onClose={() => {
                    setHoverId(null);
                    onSelect(null);
                  }}
                />
              </FloatingCard>
            ) : null}
          </>
        )}
      </OsmMap>

      <Legend />

      {unmapped ? (
        <button
          type="button"
          data-map-overlay
          onClick={onShowNeedsPin}
          className="bg-card/95 text-foreground hover:bg-card absolute top-3 left-3 z-30 flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs shadow-sm backdrop-blur transition-colors"
        >
          <MapPinOff className="text-warning size-3.5" aria-hidden />
          {formatCount(unmapped)} {unmapped === 1 ? "site needs" : "sites need"}{" "}
          a map pin and {unmapped === 1 ? "is" : "are"} not shown
        </button>
      ) : null}

      {!mapped.length ? (
        <p className="bg-card/95 text-muted-foreground absolute top-1/2 left-1/2 z-30 -translate-x-1/2 -translate-y-1/2 rounded-lg border px-4 py-2 text-sm shadow-sm">
          No service points to show on the map.
        </p>
      ) : null}
    </div>
  );
}

/**
 * Places the site card beside its pin: to the right when there is room,
 * else to the left, and always inside the map.
 */
function FloatingCard({
  anchor,
  bounds,
  onEnter,
  onLeave,
  children,
}: {
  anchor: { x: number; y: number };
  bounds: { width: number; height: number };
  onEnter: () => void;
  onLeave: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  const maxHeight = bounds.height - EDGE * 2;

  useLayoutEffect(() => {
    const el = ref.current;
    if (el && el.offsetHeight !== height) setHeight(el.offsetHeight);
  });

  // The map zooms on wheel; let the card scroll instead.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const stop = (e: WheelEvent) => e.stopPropagation();
    el.addEventListener("wheel", stop, { passive: true });
    return () => el.removeEventListener("wheel", stop);
  }, []);

  const width = Math.min(CARD_WIDTH, bounds.width - EDGE * 2);
  let left = anchor.x + CARD_GAP;
  if (left + width > bounds.width - EDGE) left = anchor.x - CARD_GAP - width;
  left = clamp(left, EDGE, bounds.width - width - EDGE);
  const head = anchor.y - PIN_HEIGHT / 2;
  const top = clamp(head - height / 2, EDGE, bounds.height - height - EDGE);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: hover keeps the card open while the pointer moves onto it.
    <div
      ref={ref}
      data-map-overlay
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      // The map pans on pointer down; selecting text or following a link here must not.
      onPointerDown={(e) => e.stopPropagation()}
      className="bg-card text-card-foreground absolute z-30 cursor-auto overflow-y-auto rounded-xl border shadow-lg select-text"
      style={{ left, top, width, maxHeight }}
    >
      {children}
    </div>
  );
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function Legend() {
  const items: { key: string; stream: WasteStreamId | null; label: string }[] =
    WASTE_STREAMS.map((s) => ({ key: s.id, stream: s.id, label: s.label }));
  return (
    <div
      data-map-overlay
      className={cn(
        "bg-card/90 absolute bottom-7 left-3 z-20 w-52 rounded-lg border p-2.5 shadow-sm backdrop-blur",
      )}
    >
      <p className="text-muted-foreground mb-1.5 text-[10px] font-semibold tracking-wide uppercase">
        Main waste stream
      </p>
      <ul className="grid gap-1 text-xs">
        {items.map((item) => (
          <li key={item.key} className="flex items-center gap-2">
            <PinGlyph stream={item.stream} label={item.label} />
            <span className="truncate">{item.label}</span>
          </li>
        ))}
        <li className="border-border/60 mt-1 flex items-center gap-2 border-t pt-1.5">
          <PinGlyph stream={null} label="No active service" />
          No active service
        </li>
        <li className="flex items-center gap-2">
          <PinGlyph stream="general" label="Inactive site" inactive />
          Inactive site
        </li>
      </ul>
    </div>
  );
}
