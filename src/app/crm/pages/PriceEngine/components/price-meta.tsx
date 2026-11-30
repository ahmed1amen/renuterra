import {
  ArrowLeftRight,
  Container,
  Cylinder,
  Droplets,
  Flame,
  type LucideIcon,
  Package,
  ShoppingBag,
  Syringe,
  Trash2,
  Truck,
} from "lucide-react";
import { StatusPill, type StatusTone } from "@/components/shared";
import type { CostLine, MarginVerdict, PriceInput } from "@/features/crm";
import type {
  ContainerKind,
  ContainerType,
  CountUnit,
  HandlingMethod,
  PriceZone,
  ServiceItem,
  VehicleClass,
} from "@/mocks";

/**
 * Labels for the price engine. The handling method picks the formula
 * (docs/product/crm.md section 9), so each method carries a plain-words
 * description of what happens on site and how its cost is built.
 */
export const METHOD: Record<
  HandlingMethod,
  { label: string; icon: LucideIcon; onSite: string; formula: string }
> = {
  "empty-on-site": {
    label: "Empty on site",
    icon: Trash2,
    onSite: "The bin stays on site and is emptied into a compactor truck.",
    formula:
      "Priced per lift: crew and liners per lift, truck time from the bin's volume over the zone's compactor throughput, plus depreciation on our bins.",
  },
  exchange: {
    label: "Exchange",
    icon: ArrowLeftRight,
    onSite:
      "The full container goes to the disposal site to be tipped, then comes back or is swapped.",
    formula:
      "Priced per trip: each container is a round trip to the disposal site. Crew by zone, truck time from the distance, plus depreciation on our containers.",
  },
  packaged: {
    label: "Packaged pickup",
    icon: Package,
    onSite: "Sealed bags, boxes or drums are taken away; empties are left.",
    formula:
      "Priced per unit: one box-truck visit shared by the units collected on it, plus the consumable left behind on each unit.",
  },
  "pump-out": {
    label: "Pump-out",
    icon: Droplets,
    onSite: "A tanker pumps the liquid out of the tank or grease trap.",
    formula:
      "Priced per litre: each visit is one tanker trip to the treatment site. Crew by zone and truck time from the distance. The tank is not ours to depreciate.",
  },
  logistics: {
    label: "Container logistics",
    icon: Truck,
    onSite: "An empty container is delivered, removed or checked.",
    formula:
      "Priced per move: each container moved is a trip. Crew by zone and truck time from the distance; nothing is tipped.",
  },
  destruction: {
    label: "Secure destruction",
    icon: Flame,
    onSite:
      "Items are taken for witnessed destruction and a certificate is issued.",
    formula:
      "Priced per kg: one box-truck visit shared by the kilos collected on it.",
  },
};

export const VEHICLE_CLASS: Record<VehicleClass, string> = {
  compactor: "Compactor",
  "skip-loader": "Skip loader",
  "hook-loader": "Hook loader",
  tanker: "Tanker",
  "box-truck": "Box truck",
};

export const VEHICLE_ORDER = Object.keys(VEHICLE_CLASS) as VehicleClass[];

export const CONTAINER_KIND: Record<
  ContainerKind,
  { label: string; icon: LucideIcon; plural: string }
> = {
  bin: { label: "Bin", icon: Trash2, plural: "Bins on site" },
  skip: { label: "Skip", icon: Container, plural: "Skips" },
  roro: { label: "RORO", icon: Container, plural: "ROROs" },
  compactor: {
    label: "Static compactor",
    icon: Container,
    plural: "Static compactors",
  },
  tank: { label: "Tank", icon: Droplets, plural: "Tanks" },
  drum: { label: "Drum", icon: Cylinder, plural: "Drums" },
  "sharps-box": { label: "Sharps box", icon: Syringe, plural: "Sharps boxes" },
  bag: { label: "Bag", icon: ShoppingBag, plural: "Bags" },
};

const UNIT: Record<CountUnit, [one: string, many: string]> = {
  lift: ["lift", "lifts"],
  trip: ["trip", "trips"],
  bag: ["bag", "bags"],
  box: ["box", "boxes"],
  drum: ["drum", "drums"],
  litre: ["litre", "litres"],
  container: ["container", "containers"],
  kg: ["kg", "kg"],
};

export function unitName(unit: CountUnit, count = 2) {
  return UNIT[unit][count === 1 ? 0 : 1];
}

export const ZONES: PriceZone[] = ["A", "B", "C", "D"];

/** Crew cost per trip rises from zone A to D: the pill reads like a cost level. */
const ZONE_TONE: Record<PriceZone, StatusTone> = {
  A: "success",
  B: "info",
  C: "warning",
  D: "destructive",
};

export function ZonePill({ zone }: { zone: PriceZone }) {
  return (
    <StatusPill tone={ZONE_TONE[zone]} dot>
      Zone {zone}
    </StatusPill>
  );
}

export const VERDICT: Record<
  Exclude<MarginVerdict, "none">,
  { label: string; tone: StatusTone }
> = {
  good: { label: "Healthy", tone: "success" },
  warn: { label: "Watch", tone: "warning" },
  bad: { label: "Too low", tone: "destructive" },
};

/** One token colour per cost line, the same in the bar, legend and list. */
export const COST_COLOR: Record<CostLine["key"], string> = {
  crew: "bg-chart-1",
  container: "bg-chart-3",
  truck: "bg-chart-2",
  others: "bg-chart-5",
  disposal: "bg-warning",
};

/**
 * The "units per visit" label, in the item's own words: bins on site, skips,
 * bags, litres per pump-out.
 */
export function unitsLabel(item: ServiceItem, type: ContainerType | null) {
  switch (item.method) {
    case "empty-on-site":
      return "Bins on site";
    case "exchange":
      return type ? CONTAINER_KIND[type.kind].plural : "Containers";
    case "packaged":
      return `${capitalise(unitName(item.countUnit))} per visit`;
    case "pump-out":
      return "Litres per pump-out";
    case "destruction":
      return "Kg per visit";
    case "logistics":
      return "Containers moved per visit";
  }
}

export function unitsHint(item: ServiceItem) {
  switch (item.method) {
    case "empty-on-site":
      return "Every bin is lifted on every visit.";
    case "exchange":
      return "Each container is one round trip per visit.";
    case "pump-out":
      return "One tanker trip per visit, whatever the volume.";
    case "packaged":
    case "destruction":
      return "Collected on one box-truck visit.";
    case "logistics":
      return "Each container moved is one trip.";
  }
}

/** A sensible starting quantity when the salesperson switches item. */
export const DEFAULT_UNITS: Record<HandlingMethod, number> = {
  "empty-on-site": 4,
  exchange: 1,
  packaged: 10,
  "pump-out": 2000,
  destruction: 50,
  logistics: 1,
};

/** Only bins and exchanged containers depreciate on the customer's site. */
export function ownerMatters(item: ServiceItem, type: ContainerType | null) {
  return (
    Boolean(type?.tracked) &&
    (item.method === "empty-on-site" || item.method === "exchange")
  );
}

export function ownerNote(item: ServiceItem, type: ContainerType | null) {
  if (!type) return "No container on this service.";
  if (!type.tracked) {
    return `${CONTAINER_KIND[type.kind].plural} are consumables, charged per unit left behind.`;
  }
  if (item.method === "pump-out") {
    return "The tank belongs to the site: no depreciation in the price.";
  }
  return "Moving a container carries no depreciation.";
}

const litres = new Intl.NumberFormat("en-US");
const cbm = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

/** Skips, ROROs and compactors read in CBM; bins, tanks and consumables in litres. */
export function formatCapacity(type: ContainerType) {
  const inCbm =
    type.kind === "skip" || type.kind === "roro" || type.kind === "compactor";
  return inCbm
    ? `${cbm.format(type.capacityLitres / 1000)} CBM`
    : `${litres.format(type.capacityLitres)} L`;
}

export function capitalise(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export type Owner = PriceInput["containerOwner"];

export const OWNER_OPTIONS: { id: Owner; label: string }[] = [
  { id: "renuterra", label: "Renuterra" },
  { id: "customer", label: "Customer" },
];
