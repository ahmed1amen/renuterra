import { PackageOpen } from "lucide-react";
import { Fact } from "@/app/crm/components";
import { formatQty } from "@/app/crm/utils";
import { StatusPill, StreamTag } from "@/components/shared";
import { basisOf, PRICE_BASIS_LABEL } from "@/features/crm";
import type { ContainerType, ServiceItem } from "@/mocks";
import {
  CONTAINER_KIND,
  formatCapacity,
  METHOD,
  unitName,
  VEHICLE_CLASS,
} from "./price-meta";

/**
 * "What you're pricing": the item explained by its container type. The
 * container says what sits on site; the handling method says which formula
 * prices it (docs/product/crm.md section 9).
 */
export function ItemExplainer({
  item,
  containerType,
}: {
  item: ServiceItem;
  containerType: ContainerType | null;
}) {
  const method = METHOD[item.method];
  const kind = containerType ? CONTAINER_KIND[containerType.kind] : null;
  const KindIcon = kind?.icon ?? PackageOpen;

  return (
    <section
      aria-label="What you're pricing"
      className="bg-muted/40 space-y-4 rounded-lg border p-4"
    >
      <div className="flex items-start gap-3">
        <span className="bg-card text-primary flex size-11 shrink-0 items-center justify-center rounded-lg border">
          <KindIcon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-muted-foreground text-xs">What you're pricing</p>
          <p className="font-medium">
            {containerType ? containerType.name : "No container"}
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            {containerType && kind ? (
              <>
                <span className="text-muted-foreground text-xs">
                  {kind.label} · {formatCapacity(containerType)}
                </span>
                <StatusPill tone={containerType.tracked ? "info" : "neutral"}>
                  {containerType.tracked ? "Tracked asset" : "Consumable"}
                </StatusPill>
              </>
            ) : (
              <span className="text-muted-foreground text-xs">
                Nothing is left on site for this service.
              </span>
            )}
          </div>
        </div>
        <StreamTag stream={item.stream} />
      </div>

      <div className="bg-card flex gap-2.5 rounded-md border p-3">
        <method.icon
          className="text-muted-foreground mt-0.5 size-4 shrink-0"
          aria-hidden
        />
        <div className="space-y-1 text-sm">
          <p>
            <span className="font-medium">{method.label}.</span> {method.onSite}
          </p>
          <p className="text-muted-foreground">{method.formula}</p>
        </div>
      </div>

      <dl className="grid grid-cols-4 gap-3">
        <Fact label="Counted in">{unitName(item.countUnit)}</Fact>
        <Fact label="Vehicle">{VEHICLE_CLASS[item.vehicleClass]}</Fact>
        <Fact label="Est. weight">
          {item.estKgPerUnit ? (
            <span className="font-mono tabular-nums">
              {formatQty(item.estKgPerUnit, 2)} kg per{" "}
              {unitName(item.countUnit, 1)}
            </span>
          ) : (
            <span className="text-muted-foreground">Nothing tipped</span>
          )}
        </Fact>
        <Fact label="Price basis">
          <span className="font-medium">
            {PRICE_BASIS_LABEL[basisOf(item)]}
          </span>
        </Fact>
      </dl>
    </section>
  );
}
