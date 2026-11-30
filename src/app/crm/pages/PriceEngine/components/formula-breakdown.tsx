import { ChevronRight, Sigma } from "lucide-react";
import { formatAedPrecise, formatPct, formatQty } from "@/app/crm/utils";
import {
  containerDepreciation,
  hourlyCost,
  PRICE_BASIS_LABEL,
  type PriceInput,
  type PriceResult,
  truckTripCost,
} from "@/features/crm";
import type { ContainerType, RateBook, ServiceItem } from "@/mocks";
import { unitName, VEHICLE_CLASS } from "./price-meta";

type Step = { label: string; expr: string };

const aed = formatAedPrecise;
const n = (v: number, digits = 2) => formatQty(v, digits);

/**
 * The formula for the item's handling method, written out with the live
 * numbers so a salesperson can check any line by hand. Mirrors
 * `priceServiceItem` (docs/product/crm.md section 9, "Formula by handling
 * method"); totals are read from the result, so the two always agree.
 */
export function formulaSteps(
  book: RateBook,
  item: ServiceItem,
  containerType: ContainerType | null,
  input: PriceInput,
  result: PriceResult,
): Step[] {
  const line = (key: PriceResult["lines"][number]["key"]) =>
    result.lines.find((l) => l.key === key)?.monthly ?? 0;
  const vehicle = VEHICLE_CLASS[item.vehicleClass];
  const hourly = hourlyCost(book, item.vehicleClass);
  const profile = book.containers.find(
    (c) => c.containerTypeId === item.containerTypeId,
  );
  const units = Math.max(0, input.unitsPerVisit);
  const visits = Math.max(0, input.visitsPerMonth);
  const km = Math.max(0, input.distanceKm);
  const zone = result.zone;
  const crewRate = book.crewPerTrip[item.vehicleClass]?.[zone] ?? null;
  const dep = containerDepreciation(book, profile);
  const uplift = formatPct(book.containerMaintenanceUplift);
  const steps: Step[] = [
    {
      label: "Truck rate",
      expr: `${vehicle} running cost (capex, maintenance, fuel, others) = ${aed(hourly)}/h`,
    },
  ];

  const depreciation = (count: number, noun: string): Step => ({
    label: "Container",
    expr:
      input.containerOwner === "customer"
        ? `Customer-owned ${noun}: no depreciation`
        : profile?.lifeMonths
          ? `${aed(profile.purchaseCost)} × (1 + ${uplift}) ÷ ${profile.lifeMonths} months = ${aed(dep)} per month × ${n(count)} ${noun} = ${aed(line("container"))}`
          : "No cost profile for this container",
  });

  const perTrip = (count: number, noun: string) => {
    const trip = truckTripCost(book, item.vehicleClass, km);
    steps.push(
      {
        label: "Truck",
        expr: `${n(km, 1)} km × ${n(book.tripFactor)} × ${aed(hourly)}/h ÷ ${n(book.avgSpeedKmh)} km/h = ${aed(trip)} per ${noun} × ${n(count)} = ${aed(line("truck"))}`,
      },
      {
        label: "Crew",
        expr:
          crewRate === null
            ? `No ${vehicle.toLowerCase()} crew rate for zone ${zone}: left out`
            : `Zone ${zone} ${vehicle.toLowerCase()} crew ${aed(crewRate)} per ${noun} × ${n(count)} = ${aed(line("crew"))}`,
      },
      {
        label: "Others",
        expr: `${aed(book.othersPerTrip)} per ${noun} × ${n(count)} = ${aed(line("others"))}`,
      },
    );
  };

  switch (item.method) {
    case "empty-on-site": {
      const lifts = units * visits;
      const binCbm = (containerType?.capacityLitres ?? 0) / 1000;
      const tput = book.compactorCbmPerHour[zone];
      steps.push(
        {
          label: "Lifts",
          expr: `${n(units)} bins × ${n(visits)} visits = ${n(lifts)} lifts per month`,
        },
        {
          label: "Truck",
          expr: `${aed(hourly)}/h ÷ ${n(tput)} CBM/h (zone ${zone}) × ${n(binCbm)} CBM × ${n(lifts)} lifts = ${aed(line("truck"))}`,
        },
        {
          label: "Crew",
          expr: `${aed(profile?.crewPerLift ?? 0)} per lift × ${n(lifts)} lifts = ${aed(line("crew"))}`,
        },
        {
          label: "Others",
          expr: `Liners ${aed(profile?.othersPerLift ?? 0)} per lift × ${n(lifts)} lifts = ${aed(line("others"))}`,
        },
        depreciation(units, "bins"),
      );
      break;
    }
    case "exchange": {
      const count = Math.max(units, 1);
      const trips = count * visits;
      steps.push({
        label: "Trips",
        expr: `${n(count)} containers × ${n(visits)} visits = ${n(trips)} trips per month`,
      });
      perTrip(trips, "trip");
      steps.push(depreciation(count, "containers"));
      break;
    }
    case "pump-out": {
      steps.push(
        {
          label: "Trips",
          expr: `1 tanker trip per visit × ${n(visits)} visits = ${n(visits)} trips`,
        },
        {
          label: "Litres",
          expr: `${n(units)} litres × ${n(visits)} visits = ${n(units * visits)} litres per month`,
        },
      );
      perTrip(visits, "trip");
      steps.push({ label: "Container", expr: "The site's tank: none" });
      break;
    }
    case "logistics": {
      const trips = Math.max(units, 1) * visits;
      steps.push({
        label: "Moves",
        expr: `${n(Math.max(units, 1))} containers × ${n(visits)} visits = ${n(trips)} moves per month`,
      });
      perTrip(trips, "move");
      steps.push({ label: "Container", expr: "Moving a container: none" });
      break;
    }
    case "packaged":
    case "destruction": {
      const monthly = units * visits;
      const noun = unitName(item.countUnit);
      steps.push({
        label: "Units",
        expr: `${n(units)} ${noun} × ${n(visits)} visits = ${n(monthly)} ${noun} per month`,
      });
      perTrip(visits, "visit");
      steps.push({
        label: "Consumables",
        expr:
          item.method === "packaged" && profile && !profile.lifeMonths
            ? `${aed(profile.purchaseCost)} per ${unitName(item.countUnit, 1)} left × ${n(monthly)} = ${aed(line("container"))}`
            : "None",
      });
      break;
    }
  }

  const kg = item.estKgPerUnit * units * visits;
  const gate = item.wasteCode ? book.disposalPerTon[item.stream] : 0;
  steps.push({
    label: "Disposal",
    expr: item.wasteCode
      ? `${n(item.estKgPerUnit)} kg per ${unitName(item.countUnit, 1)} × ${n(units)} × ${n(visits)} visits = ${n(kg / 1000)} t × ${aed(gate)}/t gate fee = ${aed(line("disposal"))}`
      : "Nothing is tipped: no gate fee",
  });

  const markup = formatPct(book.markup);
  steps.push(
    {
      label: "Collection fee",
      expr: result.monthlyUnits
        ? `${aed(result.collectionCost)} × (1 + ${markup}) ÷ ${n(result.monthlyUnits)} = ${aed(result.collectionFee)} ${PRICE_BASIS_LABEL[result.basis]}`
        : "Set units and visits",
    },
    {
      label: "Disposal fee",
      expr: item.wasteCode
        ? `${aed(gate)}/t × (1 + ${markup}) = ${aed(result.disposalFeePerTon)} per ton`
        : "None",
    },
    {
      label: "Monthly price",
      expr: `${aed(result.totalCost)} total cost × (1 + ${markup}) = ${aed(result.monthlyPrice)}`,
    },
  );
  return steps;
}

export function FormulaBreakdown({ steps }: { steps: Step[] }) {
  return (
    <details className="group rounded-lg border">
      <summary className="hover:bg-muted/50 flex cursor-pointer list-none items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium [&::-webkit-details-marker]:hidden">
        <ChevronRight
          className="text-muted-foreground size-4 transition-transform group-open:rotate-90"
          aria-hidden
        />
        <Sigma className="text-muted-foreground size-4" aria-hidden />
        How this is calculated
      </summary>
      <dl className="grid grid-cols-[8rem_1fr] gap-x-4 gap-y-2 border-t px-3 py-3">
        {steps.map((s) => (
          <div key={s.label} className="contents">
            <dt className="text-muted-foreground text-xs leading-5">
              {s.label}
            </dt>
            <dd className="font-mono text-xs leading-5 tabular-nums">
              {s.expr}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
