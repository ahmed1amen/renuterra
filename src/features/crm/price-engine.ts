/**
 * Price engine: cost-plus pricing for one service item at one site.
 *
 * The cost model is the business's own (the current CRM's rate book): a
 * vehicle's running cost per hour, crew cost by price zone, container
 * depreciation and sundries, plus a markup. What changed is the key: the
 * calculator no longer picks one of three truck tabs. It starts from a
 * catalogue service item, and the item's container type and handling method
 * decide how cost is built:
 *
 * - `empty-on-site` (bins): cost per lift, truck time from the bin's volume
 *   and the zone's compactor throughput.
 * - `exchange` (skips, RORO, static compactors): cost per trip, truck time
 *   from the distance to the disposal site.
 * - `packaged` (bags, sharps boxes, drums): cost per unit, one box-truck visit
 *   shared by the units collected on it, plus the consumable left behind.
 * - `pump-out` (tanks): cost per trip, priced per litre.
 * - `destruction`: cost per kg.
 * - `logistics` (deliver / remove / check a container): cost per move.
 *
 * The disposal (gate) fee is new: the old model had none. It is priced per
 * ton, so a quote can carry it as the line's disposal fee next to the
 * collection fee, the way contract lines are billed.
 *
 * Pure functions only; screens and tests call these.
 */
import type {
  ContainerCostProfile,
  ContainerType,
  CountUnit,
  PriceZone,
  RateBook,
  ServiceItem,
  VehicleClass,
} from "@/mocks";

/** What the price is quoted per. */
export type PriceBasis = "lift" | "trip" | "unit" | "litre" | "kg" | "move";

export type PriceInput = {
  item: ServiceItem;
  /** The item's container type, if it has one. */
  containerType: ContainerType | null;
  /** Area of the service point, for the price zone. */
  area: string;
  /** Units serviced per visit, in the item's count unit (bins, skips, bags, litres, kg). */
  unitsPerVisit: number;
  visitsPerMonth: number;
  /** One-way distance to the disposal site, km. */
  distanceKm: number;
  /** Who owns the containers on site. Customer-owned bins carry no depreciation. */
  containerOwner: "renuterra" | "customer";
  /** The collection fee the salesperson means to offer, per basis unit. */
  intendedPrice: number | null;
};

export type CostLine = {
  key: "crew" | "container" | "truck" | "others" | "disposal";
  label: string;
  /** AED per month. */
  monthly: number;
};

export type MarginVerdict = "good" | "warn" | "bad" | "none";

export type Margin = {
  /** AED per month. */
  profit: number;
  markupOnCost: number;
  /** The metric that matters: profit as a share of the price. */
  marginOnPrice: number;
  verdict: MarginVerdict;
};

export type PriceResult = {
  basis: PriceBasis;
  zone: PriceZone;
  vehicleClass: VehicleClass;
  /** Basis units per month (lifts, trips, units, litres, kg, moves). */
  monthlyUnits: number;
  /** Cost lines per month, disposal last. */
  lines: CostLine[];
  /** Collection cost per month (everything but disposal). */
  collectionCost: number;
  disposalCost: number;
  totalCost: number;
  /** Suggested collection fee per basis unit (cost + markup). */
  collectionFee: number;
  /** Suggested disposal fee per ton (gate fee + markup); 0 when nothing is tipped. */
  disposalFeePerTon: number;
  /** Suggested price per basis unit, collection and disposal together. */
  unitPrice: number;
  /** Suggested monthly price. */
  monthlyPrice: number;
  /** Estimated tons per month that reach the disposal site. */
  monthlyTons: number;
  /** Margin at the intended price; `null` without one. */
  margin: Margin | null;
  /** Things the salesperson should know before quoting the number. */
  warnings: string[];
};

export const PRICE_BASIS_LABEL: Record<PriceBasis, string> = {
  lift: "per lift",
  trip: "per trip",
  unit: "per unit",
  litre: "per litre",
  kg: "per kg",
  move: "per move",
};

/** The zone a site's area prices in; unknown areas price as the dearest common zone. */
export function zoneOf(book: RateBook, area: string): PriceZone {
  return book.areaZones[area] ?? "C";
}

/** A vehicle's running cost, AED per working hour. */
export function hourlyCost(book: RateBook, vehicle: VehicleClass) {
  const v = book.vehicles[vehicle];
  const capex =
    v.capex / v.lifeYears / 12 / (v.daysPerMonth * book.hoursPerDay);
  const maintenance =
    v.maintenancePerYear / 12 / (v.maintenanceDays * book.hoursPerDay);
  const fuel = v.litresPerKm * v.kmPerHour * book.dieselPerLitre;
  const others = v.othersPerYear / 12 / (v.othersDays * book.hoursPerDay);
  return capex + maintenance + fuel + others;
}

/** One container's depreciation incl. maintenance uplift, AED per month. */
export function containerDepreciation(
  book: RateBook,
  profile: ContainerCostProfile | undefined,
) {
  if (!profile?.lifeMonths) return 0;
  return (
    (profile.purchaseCost * (1 + book.containerMaintenanceUplift)) /
    profile.lifeMonths
  );
}

/** Truck cost of one round trip to the disposal site. */
export function truckTripCost(
  book: RateBook,
  vehicle: VehicleClass,
  distanceKm: number,
) {
  return (
    (distanceKm * book.tripFactor * hourlyCost(book, vehicle)) /
    book.avgSpeedKmh
  );
}

export function marginVerdict(book: RateBook, marginOnPrice: number) {
  if (!Number.isFinite(marginOnPrice)) return "none" as const;
  if (marginOnPrice >= book.marginThresholds.good) return "good" as const;
  if (marginOnPrice >= book.marginThresholds.warn) return "warn" as const;
  return "bad" as const;
}

export function basisOf(item: ServiceItem): PriceBasis {
  switch (item.method) {
    case "empty-on-site":
      return "lift";
    case "exchange":
      return "trip";
    case "packaged":
      return "unit";
    case "pump-out":
      return "litre";
    case "destruction":
      return "kg";
    case "logistics":
      return "move";
  }
}

const UNIT_BASIS: Partial<Record<CountUnit, PriceBasis>> = {
  lift: "lift",
  trip: "trip",
  bag: "unit",
  box: "unit",
  drum: "unit",
  litre: "litre",
  kg: "kg",
  container: "move",
};

/** Basis a count unit prices in, for labels. */
export function basisOfUnit(unit: CountUnit): PriceBasis {
  return UNIT_BASIS[unit] ?? "unit";
}

/** Crew cost of one trip or visit for a vehicle in a zone; `null` when unpriced. */
function crewPerTrip(book: RateBook, vehicle: VehicleClass, zone: PriceZone) {
  return book.crewPerTrip[vehicle]?.[zone] ?? null;
}

export function priceServiceItem(
  book: RateBook,
  input: PriceInput,
): PriceResult {
  const { item, containerType } = input;
  const zone = zoneOf(book, input.area);
  const vehicle = item.vehicleClass;
  const basis = basisOf(item);
  const warnings: string[] = [];
  const profile = book.containers.find(
    (c) => c.containerTypeId === item.containerTypeId,
  );
  const units = Math.max(0, input.unitsPerVisit);
  const visits = Math.max(0, input.visitsPerMonth);
  const km = Math.max(0, input.distanceKm);

  let crew = 0;
  let container = 0;
  let truck = 0;
  let others = 0;
  let monthlyUnits = 0;

  if (containerType && !profile) {
    warnings.push(
      `No cost profile for ${containerType.name}: container cost left out.`,
    );
  }

  switch (item.method) {
    case "empty-on-site": {
      // Per lift: the old compactor model. Truck time scales with the volume
      // lifted over the zone's throughput.
      const lifts = units * visits;
      const cbm = (containerType?.capacityLitres ?? 0) / 1000;
      monthlyUnits = lifts;
      crew = (profile?.crewPerLift ?? 0) * lifts;
      others = (profile?.othersPerLift ?? 0) * lifts;
      truck =
        (hourlyCost(book, vehicle) / book.compactorCbmPerHour[zone]) *
        lifts *
        cbm;
      container =
        input.containerOwner === "renuterra"
          ? containerDepreciation(book, profile) * units
          : 0;
      break;
    }
    case "exchange":
    case "pump-out":
    case "logistics": {
      // Per trip: the old skip / hook model, also used for the tanker and
      // container moves. Each container is a trip on each visit.
      const trips =
        item.method === "pump-out" ? visits : Math.max(units, 1) * visits;
      monthlyUnits = item.method === "pump-out" ? units * visits : trips;
      const rate = crewPerTrip(book, vehicle, zone);
      if (rate === null) {
        warnings.push(
          `No crew rate for ${vehicle} in zone ${zone}: crew cost left out.`,
        );
      }
      crew = (rate ?? 0) * trips;
      truck = truckTripCost(book, vehicle, km) * trips;
      others = book.othersPerTrip * trips;
      // Our containers on site depreciate whether or not they are lifted.
      container =
        item.method === "logistics" || input.containerOwner === "customer"
          ? 0
          : containerDepreciation(book, profile) * Math.max(units, 1);
      if (item.method === "pump-out") container = 0;
      break;
    }
    case "packaged":
    case "destruction": {
      // Per unit / per kg: one box-truck visit shared by what it collects,
      // plus the consumable left behind on each unit.
      monthlyUnits = units * visits;
      const rate = crewPerTrip(book, vehicle, zone);
      if (rate === null) {
        warnings.push(
          `No crew rate for ${vehicle} in zone ${zone}: crew cost left out.`,
        );
      }
      crew = (rate ?? 0) * visits;
      truck = truckTripCost(book, vehicle, km) * visits;
      others = book.othersPerTrip * visits;
      container =
        item.method === "packaged" && profile && !profile.lifeMonths
          ? profile.purchaseCost * monthlyUnits
          : 0;
      break;
    }
  }

  const monthlyKg = item.estKgPerUnit * units * visits;
  const monthlyTons = monthlyKg / 1000;
  const gateFee = item.wasteCode ? book.disposalPerTon[item.stream] : 0;
  const disposal = gateFee * monthlyTons;

  const lines: CostLine[] = [
    { key: "crew", label: "Crew", monthly: crew },
    {
      key: "container",
      label: containerType?.tracked === false ? "Consumables" : "Container",
      monthly: container,
    },
    { key: "truck", label: "Truck", monthly: truck },
    { key: "others", label: "Others", monthly: others },
    { key: "disposal", label: "Disposal", monthly: disposal },
  ];

  const collectionCost = crew + container + truck + others;
  const totalCost = collectionCost + disposal;
  const up = 1 + book.markup;
  const collectionFee = monthlyUnits ? (collectionCost * up) / monthlyUnits : 0;
  const disposalFeePerTon = gateFee * up;
  const monthlyPrice = totalCost * up;
  const unitPrice = monthlyUnits ? monthlyPrice / monthlyUnits : 0;

  if (!monthlyUnits) warnings.push("Nothing to price: set units and visits.");
  if ((item.method === "exchange" || item.method === "pump-out") && km === 0) {
    warnings.push("Distance to the disposal site is 0 km: truck cost is 0.");
  }

  // The intended price is a collection fee: disposal is billed per ton on
  // its own, so the margin compares it with the collection cost only.
  let margin: Margin | null = null;
  if (input.intendedPrice !== null && monthlyUnits) {
    const revenue = input.intendedPrice * monthlyUnits;
    const profit = revenue - collectionCost;
    const marginOnPrice = revenue ? profit / revenue : Number.NaN;
    margin = {
      profit,
      markupOnCost: collectionCost ? profit / collectionCost : Number.NaN,
      marginOnPrice,
      verdict: marginVerdict(book, marginOnPrice),
    };
  }

  return {
    basis,
    zone,
    vehicleClass: vehicle,
    monthlyUnits,
    lines,
    collectionCost,
    disposalCost: disposal,
    totalCost,
    collectionFee,
    disposalFeePerTon,
    unitPrice,
    monthlyPrice,
    monthlyTons,
    margin,
    warnings,
  };
}
