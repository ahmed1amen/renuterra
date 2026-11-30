"use client";

import { useMemo, useState } from "react";
import {
  ChoiceChips,
  Field,
  findStream,
  StreamSwatch,
} from "@/components/shared";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import {
  basisOf,
  PRICE_BASIS_LABEL,
  priceServiceItem,
  visitsPerMonth,
  zoneOf,
} from "@/features/crm";
import type {
  ContainerType,
  HandlingMethod,
  RateBook,
  ServiceItem,
  ServicePoint,
} from "@/mocks";
import { ItemExplainer } from "./item-explainer";
import { NumberField } from "./number-field";
import {
  DEFAULT_UNITS,
  METHOD,
  OWNER_OPTIONS,
  type Owner,
  ownerMatters,
  ownerNote,
  unitsHint,
  unitsLabel,
  ZonePill,
} from "./price-meta";
import { PriceResultCard } from "./price-result";

export type Prefill = {
  itemId: string;
  servicePointId: string;
  qty: number | null;
  visits: number | null;
};

const METHOD_ORDER = Object.keys(METHOD) as HandlingMethod[];

const METHOD_EXAMPLES: Record<HandlingMethod, string> = {
  "empty-on-site": "bins",
  exchange: "skips, ROROs, static compactors",
  packaged: "bags, sharps boxes, drums",
  "pump-out": "tanks",
  logistics: "deliver, remove, check",
  destruction: "witnessed, certified",
};

const METHOD_BASIS: Record<HandlingMethod, string> = {
  "empty-on-site": PRICE_BASIS_LABEL.lift,
  exchange: PRICE_BASIS_LABEL.trip,
  packaged: PRICE_BASIS_LABEL.unit,
  "pump-out": PRICE_BASIS_LABEL.litre,
  logistics: PRICE_BASIS_LABEL.move,
  destruction: PRICE_BASIS_LABEL.kg,
};

const VISIT_PRESETS = [
  { id: "4.33", label: "Weekly" },
  { id: "13", label: "3× a week" },
  { id: "26", label: "6× a week" },
  { id: "30", label: "Daily" },
];

/**
 * The calculator: pick a service item, see what it is (its container type),
 * fill in the site's numbers and read the suggested fees. Pricing is
 * `priceServiceItem`; this screen only gathers its input.
 */
export function PriceCalculator({
  book,
  items,
  containerTypes,
  servicePoints,
  prefill,
}: {
  book: RateBook;
  items: ServiceItem[];
  containerTypes: ContainerType[];
  servicePoints: ServicePoint[];
  prefill: Prefill;
}) {
  const site = servicePoints.find((sp) => sp.id === prefill.servicePointId);
  const prefillItem = items.find((i) => i.id === prefill.itemId);
  // A prefilled site that already has this item seeds quantity and visits.
  const siteLine = site?.serviceLines.find(
    (l) => l.serviceItemId === prefillItem?.id,
  );

  const [itemId, setItemId] = useState(prefillItem?.id ?? "");
  const [area, setArea] = useState(site?.area ?? "");
  const [units, setUnits] = useState<number>(
    prefill.qty ??
      siteLine?.quantity ??
      (prefillItem ? DEFAULT_UNITS[prefillItem.method] : 1),
  );
  const [visits, setVisits] = useState<number>(
    prefill.visits ??
      (siteLine
        ? Number(visitsPerMonth({ ...siteLine, visitsPerMonth: 1 }).toFixed(2))
        : 13),
  );
  const [distanceKm, setDistanceKm] = useState(25);
  const [owner, setOwner] = useState<Owner>("renuterra");
  const [intended, setIntended] = useState<number | null>(null);

  const typeById = useMemo(
    () => new Map(containerTypes.map((t) => [t.id, t])),
    [containerTypes],
  );

  const itemOptions = useMemo<ComboboxOption[]>(
    () =>
      items
        .filter((i) => i.active || i.id === itemId)
        .sort(
          (a, b) =>
            a.stream.localeCompare(b.stream) || a.code.localeCompare(b.code),
        )
        .map((i) => ({
          value: i.id,
          label: i.name,
          description: `${i.code} · ${
            i.containerTypeId
              ? (typeById.get(i.containerTypeId)?.name ?? "Container")
              : "No container"
          } · ${PRICE_BASIS_LABEL[basisOf(i)]}`,
          icon: <StreamSwatch stream={i.stream} />,
          group: findStream(i.stream).label,
        })),
    [items, itemId, typeById],
  );

  const areaOptions = useMemo<ComboboxOption[]>(() => {
    const known = Object.entries(book.areaZones)
      .sort(([a, za], [b, zb]) => za.localeCompare(zb) || a.localeCompare(b))
      .map(([name, zone]) => ({
        value: name,
        label: name,
        group: `Zone ${zone}`,
      }));
    // The site's own area, even when the rate book doesn't map it yet.
    return area && !(area in book.areaZones)
      ? [
          {
            value: area,
            label: area,
            description: "Not mapped: prices as zone C",
            group: "Unmapped",
          },
          ...known,
        ]
      : known;
  }, [book.areaZones, area]);

  const item = items.find((i) => i.id === itemId);
  const containerType = item?.containerTypeId
    ? (typeById.get(item.containerTypeId) ?? null)
    : null;
  const zone = zoneOf(book, area);

  const priced = useMemo(() => {
    if (!item) return null;
    const input = {
      item,
      containerType,
      area,
      unitsPerVisit: units,
      visitsPerMonth: visits,
      distanceKm,
      containerOwner: owner,
      intendedPrice: intended,
    };
    return {
      book,
      item,
      containerType,
      input,
      result: priceServiceItem(book, input),
    };
  }, [
    book,
    item,
    containerType,
    area,
    units,
    visits,
    distanceKm,
    owner,
    intended,
  ]);

  function pickItem(id: string) {
    const next = items.find((i) => i.id === id);
    if (next && next.method !== item?.method) {
      setUnits(DEFAULT_UNITS[next.method]);
    }
    setItemId(id);
  }

  return (
    <div className="grid grid-cols-[minmax(0,5fr)_minmax(0,6fr)] items-start gap-4">
      <Card>
        <CardHeader>
          <CardTitle>What and where</CardTitle>
          <CardDescription>
            Start from the service item: its container type explains the cost.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <Field label="Service item" htmlFor="pe-item">
            <Combobox
              id="pe-item"
              options={itemOptions}
              value={itemId}
              onValueChange={pickItem}
              placeholder="Pick a service item…"
              searchPlaceholder="Search service items…"
            />
          </Field>

          {item ? (
            <ItemExplainer item={item} containerType={containerType} />
          ) : null}

          <Field
            label="Area"
            htmlFor="pe-area"
            hint={
              site && site.area === area
                ? `From the site ${site.name}.`
                : area && !(area in book.areaZones)
                  ? "This area isn't mapped to a zone: it prices as zone C."
                  : "The zone sets the crew rate and the compactor throughput."
            }
          >
            <div className="flex items-center gap-2">
              <Combobox
                id="pe-area"
                options={areaOptions}
                value={area}
                onValueChange={setArea}
                placeholder="Pick an area…"
                searchPlaceholder="Search areas…"
              />
              <ZonePill zone={zone} />
            </div>
          </Field>

          {item ? (
            <>
              <div className="grid grid-cols-2 gap-4">
                <Field
                  label={unitsLabel(item, containerType)}
                  htmlFor="pe-units"
                  hint={unitsHint(item)}
                >
                  <NumberField
                    id="pe-units"
                    value={units}
                    onChange={(v) => setUnits(v ?? 0)}
                  />
                </Field>
                <Field
                  label="Visits per month"
                  htmlFor="pe-visits"
                  hint="Weekly is 4.33; daily is 30."
                >
                  <NumberField
                    id="pe-visits"
                    value={visits}
                    onChange={(v) => setVisits(v ?? 0)}
                  />
                </Field>
              </div>
              <ChoiceChips
                label="Visit presets"
                options={VISIT_PRESETS}
                value={
                  VISIT_PRESETS.find((p) => Number(p.id) === visits)?.id ?? ""
                }
                onChange={(id) => setVisits(Number(id))}
              />

              {item.method === "empty-on-site" ? (
                <p className="bg-muted/40 text-muted-foreground rounded-lg border px-3 py-2.5 text-sm">
                  No distance needed: bins are emptied on the compactor's round,
                  so truck time comes from the bin's volume and the zone's
                  throughput ({book.compactorCbmPerHour[zone]} CBM per hour in
                  zone {zone}), not from a trip to the disposal site.
                </p>
              ) : (
                <Field
                  label="Distance to the disposal site"
                  htmlFor="pe-km"
                  hint={`One way. The round trip is ${book.tripFactor}× this at ${book.avgSpeedKmh} km/h.`}
                >
                  <NumberField
                    id="pe-km"
                    value={distanceKm}
                    onChange={(v) => setDistanceKm(v ?? 0)}
                    suffix="km"
                    className="w-40"
                  />
                </Field>
              )}

              <Field
                label="Container owner"
                hint={
                  ownerMatters(item, containerType)
                    ? owner === "customer"
                      ? "Customer-owned: no depreciation in the price."
                      : "Ours on site: depreciation is in the price."
                    : ownerNote(item, containerType)
                }
              >
                {ownerMatters(item, containerType) ? (
                  <ChoiceChips
                    label="Container owner"
                    options={OWNER_OPTIONS}
                    value={owner}
                    onChange={setOwner}
                  />
                ) : null}
              </Field>

              <Field
                label="Intended collection fee"
                htmlFor="pe-intended"
                hint={`What you mean to offer, ${PRICE_BASIS_LABEL[basisOf(item)]}. Leave empty to see the suggested fee only.`}
              >
                <NumberField
                  id="pe-intended"
                  value={intended}
                  nullable
                  onChange={setIntended}
                  prefix="AED"
                  suffix={PRICE_BASIS_LABEL[basisOf(item)]}
                  placeholder="Optional"
                  className="w-64"
                />
              </Field>
            </>
          ) : (
            <section aria-label="How items are priced" className="space-y-2">
              <p className="text-muted-foreground text-sm">
                The handling method picks the formula:
              </p>
              <ul className="divide-y rounded-lg border text-sm">
                {METHOD_ORDER.map((m) => {
                  const meta = METHOD[m];
                  return (
                    <li key={m} className="flex items-center gap-2.5 px-3 py-2">
                      <meta.icon
                        className="text-muted-foreground size-4 shrink-0"
                        aria-hidden
                      />
                      <span className="font-medium">{meta.label}</span>
                      <span className="text-muted-foreground truncate">
                        {METHOD_EXAMPLES[m]}
                      </span>
                      <span className="ms-auto shrink-0 font-mono text-xs">
                        {METHOD_BASIS[m]}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </CardContent>
      </Card>

      <PriceResultCard priced={priced} />
    </div>
  );
}
