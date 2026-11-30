"use client";

import { RotateCcw, Upload } from "lucide-react";
import { formatAedPrecise, formatCount } from "@/app/crm/utils";
import {
  Field,
  StatusPill,
  StreamTag,
  WASTE_STREAMS,
} from "@/components/shared";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  containerDepreciation,
  editRateBook,
  hourlyCost,
} from "@/features/crm";
import type {
  ContainerCostProfile,
  ContainerType,
  PriceZone,
  RateBook,
  VehicleClass,
  VehicleCostSpec,
} from "@/mocks";
import { NumberField } from "./number-field";
import {
  CONTAINER_KIND,
  formatCapacity,
  VEHICLE_CLASS,
  VEHICLE_ORDER,
  ZONES,
  ZonePill,
} from "./price-meta";

type GlobalKey =
  | "dieselPerLitre"
  | "markup"
  | "avgSpeedKmh"
  | "tripFactor"
  | "othersPerTrip"
  | "hoursPerDay"
  | "containerMaintenanceUplift";

const GLOBALS: {
  key: GlobalKey;
  label: string;
  suffix: string;
  percent?: boolean;
  hint: string;
}[] = [
  {
    key: "dieselPerLitre",
    label: "Diesel",
    suffix: "AED/L",
    hint: "Fuel part of every vehicle's hourly cost.",
  },
  {
    key: "markup",
    label: "Markup",
    suffix: "%",
    percent: true,
    hint: "Added on cost for the suggested fees.",
  },
  {
    key: "avgSpeedKmh",
    label: "Average speed",
    suffix: "km/h",
    hint: "Turns trip distance into truck time.",
  },
  {
    key: "tripFactor",
    label: "Trip factor",
    suffix: "×",
    hint: "Return leg and positioning on top of one way.",
  },
  {
    key: "othersPerTrip",
    label: "Others per trip",
    suffix: "AED",
    hint: "Sundries on every trip or visit.",
  },
  {
    key: "hoursPerDay",
    label: "Hours per day",
    suffix: "h",
    hint: "Working hours vehicle costs spread over.",
  },
  {
    key: "containerMaintenanceUplift",
    label: "Container maintenance",
    suffix: "%",
    percent: true,
    hint: "Uplift on container price before depreciation.",
  },
];

const VEHICLE_COLUMNS: {
  key: keyof VehicleCostSpec;
  label: string;
  wide?: boolean;
}[] = [
  { key: "capex", label: "Capex AED", wide: true },
  { key: "lifeYears", label: "Life yrs" },
  { key: "daysPerMonth", label: "Days / month" },
  { key: "maintenancePerYear", label: "Maint. AED/yr", wide: true },
  { key: "maintenanceDays", label: "Maint. days" },
  { key: "litresPerKm", label: "Fuel L/km" },
  { key: "kmPerHour", label: "Km per hour" },
  { key: "othersPerYear", label: "Others AED/yr", wide: true },
  { key: "othersDays", label: "Others days" },
];

/** Vehicles that price crew per trip; the compactor's crew is per lift. */
const CREW_VEHICLES = VEHICLE_ORDER.filter((v) => v !== "compactor");

/**
 * The rate book, editable for the session (docs/product/crm.md section 9,
 * "Rate book tab"). Every edit goes through `editRateBook`, so the
 * calculator reprices as you type; "Publish" is a toast in the prototype.
 */
export function RateBookTab({
  book,
  containerTypes,
  dirty,
  onRevert,
  onPublish,
}: {
  book: RateBook;
  containerTypes: ContainerType[];
  dirty: boolean;
  onRevert: () => void;
  onPublish: () => void;
}) {
  const typeById = new Map(containerTypes.map((t) => [t.id, t]));

  const setVehicle = (
    vehicle: VehicleClass,
    key: keyof VehicleCostSpec,
    value: number,
  ) =>
    editRateBook({
      vehicles: {
        ...book.vehicles,
        [vehicle]: { ...book.vehicles[vehicle], [key]: value },
      },
    });

  const setContainer = (id: string, changes: Partial<ContainerCostProfile>) =>
    editRateBook({
      containers: book.containers.map((c) =>
        c.containerTypeId === id ? { ...c, ...changes } : c,
      ),
    });

  const setCrew = (
    vehicle: VehicleClass,
    zone: PriceZone,
    value: number | null,
  ) => {
    const rates = { ...book.crewPerTrip[vehicle] };
    if (value === null) delete rates[zone];
    else rates[zone] = value;
    editRateBook({ crewPerTrip: { ...book.crewPerTrip, [vehicle]: rates } });
  };

  const areasByZone = ZONES.map((zone) => ({
    zone,
    areas: Object.entries(book.areaZones)
      .filter(([, z]) => z === zone)
      .map(([name]) => name)
      .sort(),
  }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground text-sm">
          The costs behind every suggested price. Edits apply to this session
          and reprice the calculator straight away.
        </p>
        <div className="flex items-center gap-2">
          {dirty ? (
            <StatusPill tone="warning" dot>
              Unsaved changes
            </StatusPill>
          ) : null}
          <Button
            size="sm"
            variant="outline"
            disabled={!dirty}
            onClick={onRevert}
          >
            <RotateCcw data-icon="inline-start" />
            Revert
          </Button>
          <Button size="sm" disabled={!dirty} onClick={onPublish}>
            <Upload data-icon="inline-start" />
            Publish
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Global assumptions</CardTitle>
          <CardDescription>Apply to every item and vehicle.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-4 gap-4">
          {GLOBALS.map((g) => (
            <Field
              key={g.key}
              label={g.label}
              htmlFor={`rb-${g.key}`}
              hint={g.hint}
            >
              <NumberField
                id={`rb-${g.key}`}
                value={book[g.key]}
                scale={g.percent ? 100 : 1}
                suffix={g.suffix}
                onChange={(v) => editRateBook({ [g.key]: v ?? 0 })}
              />
            </Field>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Vehicle costs</CardTitle>
          <CardDescription>
            Capex over its life, maintenance, fuel and others, spread over
            working days × {book.hoursPerDay} h, give the running cost per hour.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Vehicle</TableHead>
                {VEHICLE_COLUMNS.map((c) => (
                  <TableHead key={c.key} className="text-right">
                    {c.label}
                  </TableHead>
                ))}
                <TableHead className="text-right">AED per hour</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {VEHICLE_ORDER.map((v) => (
                <TableRow key={v}>
                  <TableCell className="font-medium">
                    {VEHICLE_CLASS[v]}
                  </TableCell>
                  {VEHICLE_COLUMNS.map((c) => (
                    <TableCell key={c.key}>
                      <NumberField
                        aria-label={`${VEHICLE_CLASS[v]} ${c.label}`}
                        value={book.vehicles[v][c.key]}
                        onChange={(value) => setVehicle(v, c.key, value ?? 0)}
                        className={c.wide ? "w-28" : "w-20"}
                      />
                    </TableCell>
                  ))}
                  <TableCell className="text-right font-mono font-semibold tabular-nums">
                    {formatAedPrecise(hourlyCost(book, v))}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Container costs</CardTitle>
          <CardDescription>
            Tracked containers depreciate: price × (1 +{" "}
            {Math.round(book.containerMaintenanceUplift * 100)}% maintenance) ÷
            life months. Consumables are charged per unit left behind. Crew and
            liners per lift apply to bins emptied on site.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Container type</TableHead>
                <TableHead className="text-right">Capacity</TableHead>
                <TableHead className="text-right">Price AED</TableHead>
                <TableHead className="text-right">Life months</TableHead>
                <TableHead className="text-right">Crew per lift</TableHead>
                <TableHead className="text-right">Liners per lift</TableHead>
                <TableHead className="text-right">
                  Depreciation per month
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {book.containers.map((p) => {
                const type = typeById.get(p.containerTypeId);
                const consumable = p.lifeMonths === null;
                const isBin = type?.kind === "bin";
                const name = type?.name ?? p.containerTypeId;
                return (
                  <TableRow key={p.containerTypeId}>
                    <TableCell>
                      <span className="block font-medium">{name}</span>
                      <span className="text-muted-foreground block text-xs">
                        {type ? CONTAINER_KIND[type.kind].label : "Unknown"}
                        {consumable ? " · consumable" : " · tracked"}
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm tabular-nums">
                      {type ? formatCapacity(type) : "-"}
                    </TableCell>
                    <TableCell>
                      <NumberField
                        aria-label={`${name} price`}
                        value={p.purchaseCost}
                        onChange={(v) =>
                          setContainer(p.containerTypeId, {
                            purchaseCost: v ?? 0,
                          })
                        }
                        className="ms-auto w-28"
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      {consumable ? (
                        <span className="text-muted-foreground text-sm">
                          Per unit
                        </span>
                      ) : (
                        <NumberField
                          aria-label={`${name} life in months`}
                          value={p.lifeMonths}
                          min={1}
                          onChange={(v) =>
                            setContainer(p.containerTypeId, {
                              lifeMonths: v ?? 1,
                            })
                          }
                          className="ms-auto w-20"
                        />
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {isBin ? (
                        <NumberField
                          aria-label={`${name} crew per lift`}
                          value={p.crewPerLift}
                          onChange={(v) =>
                            setContainer(p.containerTypeId, {
                              crewPerLift: v ?? 0,
                            })
                          }
                          className="ms-auto w-24"
                        />
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {isBin ? (
                        <NumberField
                          aria-label={`${name} liners per lift`}
                          value={p.othersPerLift}
                          onChange={(v) =>
                            setContainer(p.containerTypeId, {
                              othersPerLift: v ?? 0,
                            })
                          }
                          className="ms-auto w-24"
                        />
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono font-semibold tabular-nums">
                      {consumable ? (
                        <span className="text-muted-foreground font-normal">
                          {formatAedPrecise(p.purchaseCost)} per unit
                        </span>
                      ) : (
                        formatAedPrecise(containerDepreciation(book, p))
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 items-start gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Zone rates</CardTitle>
            <CardDescription>
              Crew cost per trip or visit, AED. An empty cell means the vehicle
              isn't priced in that zone. Compactor crews are priced per lift on
              the bin.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Crew per trip</TableHead>
                  {ZONES.map((z) => (
                    <TableHead key={z} className="text-right">
                      Zone {z}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {CREW_VEHICLES.map((v) => (
                  <TableRow key={v}>
                    <TableCell className="font-medium">
                      {VEHICLE_CLASS[v]}
                    </TableCell>
                    {ZONES.map((z) => (
                      <TableCell key={z}>
                        <NumberField
                          aria-label={`${VEHICLE_CLASS[v]} crew, zone ${z}`}
                          value={book.crewPerTrip[v]?.[z] ?? null}
                          nullable
                          placeholder="-"
                          onChange={(value) => setCrew(v, z, value)}
                          className="ms-auto w-24"
                        />
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
                <TableRow>
                  <TableCell>
                    <span className="block font-medium">
                      Compactor throughput
                    </span>
                    <span className="text-muted-foreground block text-xs">
                      CBM collected per hour
                    </span>
                  </TableCell>
                  {ZONES.map((z) => (
                    <TableCell key={z}>
                      <NumberField
                        aria-label={`Compactor CBM per hour, zone ${z}`}
                        value={book.compactorCbmPerHour[z]}
                        min={1}
                        onChange={(value) =>
                          editRateBook({
                            compactorCbmPerHour: {
                              ...book.compactorCbmPerHour,
                              [z]: value ?? 1,
                            },
                          })
                        }
                        className="ms-auto w-24"
                      />
                    </TableCell>
                  ))}
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Gate fees</CardTitle>
              <CardDescription>
                What the disposal or treatment site charges per ton, by stream.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableBody>
                  {WASTE_STREAMS.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell>
                        <StreamTag stream={s.id} />
                      </TableCell>
                      <TableCell>
                        <NumberField
                          aria-label={`${s.label} gate fee per ton`}
                          value={book.disposalPerTon[s.id]}
                          suffix="AED/t"
                          onChange={(v) =>
                            editRateBook({
                              disposalPerTon: {
                                ...book.disposalPerTon,
                                [s.id]: v ?? 0,
                              },
                            })
                          }
                          className="ms-auto w-36"
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Margin thresholds</CardTitle>
              <CardDescription>
                Margin on price at the intended collection fee.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <Field label="Healthy from" htmlFor="rb-good">
                <NumberField
                  id="rb-good"
                  value={book.marginThresholds.good}
                  scale={100}
                  suffix="%"
                  onChange={(v) =>
                    editRateBook({
                      marginThresholds: {
                        ...book.marginThresholds,
                        good: v ?? 0,
                      },
                    })
                  }
                />
              </Field>
              <Field label="Watch from" htmlFor="rb-warn">
                <NumberField
                  id="rb-warn"
                  value={book.marginThresholds.warn}
                  scale={100}
                  suffix="%"
                  onChange={(v) =>
                    editRateBook({
                      marginThresholds: {
                        ...book.marginThresholds,
                        warn: v ?? 0,
                      },
                    })
                  }
                />
              </Field>
              <p className="text-muted-foreground col-span-2 text-xs">
                Below the watch line a margin reads as too low.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Areas and zones</CardTitle>
          <CardDescription>
            {formatCount(Object.keys(book.areaZones).length)} mapped areas.
            Sites in an area not listed here price as zone C.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-4 gap-4">
          {areasByZone.map(({ zone, areas }) => (
            <section
              key={zone}
              className="space-y-2"
              aria-label={`Zone ${zone}`}
            >
              <div className="flex items-center gap-2">
                <ZonePill zone={zone} />
                <span className="text-muted-foreground font-mono text-xs tabular-nums">
                  {areas.length}
                </span>
              </div>
              <ul className="space-y-1 text-sm">
                {areas.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </section>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
