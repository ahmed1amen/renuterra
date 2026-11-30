"use client";

import { MapPin } from "lucide-react";
import { type LatLng, OsmMap } from "@/components/shared";
import { cn } from "@/lib/utils";
import type { ServicePoint } from "@/mocks";

/** Dubai, a little off the exact centre so it never reads as a real pin. */
const FALLBACK_CENTRE = { lat: 25.15, lng: 55.25 };

/**
 * Click the map to drop a service point's pin. Other sites (for example the
 * customer's existing ones) show as faint pins for context. The coordinate is
 * the caller's state: typed coordinates move the pin, a click sets them.
 */
export function MapPinPicker({
  value,
  onChange,
  context = [],
  invalid = false,
  className,
}: {
  value: LatLng | null;
  onChange: (at: LatLng) => void;
  /** Sites to show for reference; not clickable. */
  context?: Pick<ServicePoint, "id" | "name" | "lat" | "lng">[];
  invalid?: boolean;
  className?: string;
}) {
  const centre =
    value ??
    (context.length
      ? {
          lat: context.reduce((s, p) => s + p.lat, 0) / context.length,
          lng: context.reduce((s, p) => s + p.lng, 0) / context.length,
        }
      : FALLBACK_CENTRE);

  return (
    <div className="space-y-1.5">
      <OsmMap
        center={centre}
        zoom={value ? 14 : 11}
        onMapClick={(at) =>
          onChange({
            lat: Math.round(at.lat * 1e6) / 1e6,
            lng: Math.round(at.lng * 1e6) / 1e6,
          })
        }
        className={cn(
          "h-64 cursor-crosshair overflow-hidden rounded-lg border",
          invalid && "border-destructive",
          className,
        )}
      >
        {({ toScreen }) => (
          <>
            {context.map((site) => {
              const at = toScreen(site);
              return (
                <span
                  key={site.id}
                  title={site.name}
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-full"
                  style={{ left: at.x, top: at.y }}
                >
                  <MapPin
                    aria-hidden
                    className="fill-card text-muted-foreground size-5 opacity-70"
                  />
                </span>
              );
            })}
            {value
              ? (() => {
                  const at = toScreen(value);
                  return (
                    <span
                      className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full"
                      style={{ left: at.x, top: at.y }}
                    >
                      <MapPin
                        aria-hidden
                        className="fill-primary text-foreground size-9 drop-shadow-sm"
                      />
                    </span>
                  );
                })()
              : null}
          </>
        )}
      </OsmMap>
      <p className="text-muted-foreground text-xs">
        {value
          ? "Click again to move the pin, or fine-tune the coordinates below."
          : "Click the site on the map to drop its pin. Drag to pan, scroll to zoom."}
        {context.length ? " Grey pins are the customer's other sites." : ""}
      </p>
    </div>
  );
}
