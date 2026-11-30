"use client";

import { Calculator, Copy, Plus, Trash2, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useId, useMemo } from "react";
import {
  EmptyState,
  Field,
  findStream,
  StreamSwatch,
  WASTE_STREAMS,
} from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import { checkSiteLocation, lineEstimate } from "@/features/crm";
import { cn } from "@/lib/utils";
import type {
  ArrivalWindow,
  BillingUom,
  ContainerOwnershipTerm,
  DayOfWeek,
  PricedLine,
  ServiceFrequency,
} from "@/mocks";
import { formatAed, formatAedPrecise, formatQty } from "../utils";
import {
  BILLING_UOM,
  FREQUENCY,
  OWNERSHIP,
  optionsOf,
  WINDOW,
} from "./crm-meta";
import type { CrmLookups } from "./lookups";
import {
  blankLine,
  collectionUomFor,
  type DraftIssue,
  priceItHref,
} from "./quote-draft";

const FREQUENCY_OPTIONS = optionsOf(FREQUENCY);
const WINDOW_OPTIONS = optionsOf(WINDOW);
const OWNERSHIP_OPTIONS = optionsOf(OWNERSHIP);
const UOM_OPTIONS = optionsOf(BILLING_UOM);

const DAYS: { id: DayOfWeek; label: string }[] = [
  { id: "mon", label: "Mon" },
  { id: "tue", label: "Tue" },
  { id: "wed", label: "Wed" },
  { id: "thu", label: "Thu" },
  { id: "fri", label: "Fri" },
  { id: "sat", label: "Sat" },
  { id: "sun", label: "Sun" },
];

/**
 * The quote lines editor, shared by the quote builder and the quote's edit
 * mode. One block per line: one service item at one of the customer's
 * service points, priced (docs/product/crm.md section 4), with its live
 * monthly estimate from `lineEstimate`.
 */
export function LinesEditor({
  lines,
  onChange,
  customerId,
  lookups,
  issues = [],
}: {
  lines: PricedLine[];
  onChange: (lines: PricedLine[]) => void;
  /** Lines can only be added once the quote has a customer (its sites). */
  customerId: string | null;
  lookups: CrmLookups;
  /** Issues to flag on the line they belong to. */
  issues?: DraftIssue[];
}) {
  const sites = useMemo(
    () => (customerId ? lookups.sitesOf(customerId) : []),
    [customerId, lookups],
  );

  const siteOptions: ComboboxOption[] = useMemo(
    () =>
      sites.map((sp) => {
        const pin = checkSiteLocation(sp.lat, sp.lng);
        return {
          value: sp.id,
          label: sp.name,
          description: [sp.number, sp.area, pin ? "Map pin needs fixing" : null]
            .filter(Boolean)
            .join(" · "),
          icon: pin ? (
            <TriangleAlert className="text-warning size-4" aria-hidden />
          ) : undefined,
          disabled: sp.status !== "active",
        };
      }),
    [sites],
  );

  /** Active items grouped by stream, in the stream palette's order. */
  const itemOptions: ComboboxOption[] = useMemo(() => {
    const order = new Map(WASTE_STREAMS.map((s, n) => [s.id, n]));
    return lookups.items
      .filter((i) => i.active || lines.some((l) => l.serviceItemId === i.id))
      .sort(
        (a, b) =>
          (order.get(a.stream) ?? 99) - (order.get(b.stream) ?? 99) ||
          a.name.localeCompare(b.name),
      )
      .map((i) => ({
        value: i.id,
        label: i.name,
        description: `${lookups.containerType(i.containerTypeId)?.name ?? "No container"} · ${i.code}`,
        icon: <StreamSwatch stream={i.stream} />,
        group: findStream(i.stream).label,
      }));
  }, [lookups, lines]);

  const defaultSite = sites.length === 1 ? sites[0].id : "";

  const update = (id: string, changes: Partial<PricedLine>) =>
    onChange(lines.map((l) => (l.id === id ? { ...l, ...changes } : l)));

  if (!customerId) {
    return (
      <EmptyState
        title="No customer yet"
        description="Pick the customer first: lines are priced at its service points."
      />
    );
  }

  return (
    <div className="space-y-3">
      {lines.length === 0 ? (
        <EmptyState
          title="No lines"
          description="Add a line for each service item at each service point."
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={() => onChange([blankLine(defaultSite)])}
            >
              <Plus data-icon="inline-start" />
              Add line
            </Button>
          }
        />
      ) : (
        lines.map((line, index) => (
          <LineRow
            key={line.id}
            index={index}
            line={line}
            lookups={lookups}
            siteOptions={siteOptions}
            itemOptions={itemOptions}
            flagged={issues.some((i) => "lineId" in i && i.lineId === line.id)}
            onChange={(changes) => update(line.id, changes)}
            onDuplicate={() =>
              onChange([
                ...lines.slice(0, index + 1),
                { ...line, id: blankLine().id },
                ...lines.slice(index + 1),
              ])
            }
            onRemove={() => onChange(lines.filter((l) => l.id !== line.id))}
          />
        ))
      )}
      {lines.length ? (
        <Button
          size="sm"
          variant="outline"
          onClick={() => onChange([...lines, blankLine(defaultSite)])}
        >
          <Plus data-icon="inline-start" />
          Add line
        </Button>
      ) : null}
      {sites.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          This customer has no service points yet.{" "}
          <Link
            href={`/crm/customers/${customerId}`}
            className="text-info hover:underline"
          >
            Add one on the customer
          </Link>
          .
        </p>
      ) : null}
    </div>
  );
}

function LineRow({
  index,
  line,
  lookups,
  siteOptions,
  itemOptions,
  flagged,
  onChange,
  onDuplicate,
  onRemove,
}: {
  index: number;
  line: PricedLine;
  lookups: CrmLookups;
  siteOptions: ComboboxOption[];
  itemOptions: ComboboxOption[];
  flagged: boolean;
  onChange: (changes: Partial<PricedLine>) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const id = useId();
  const item = lookups.item(line.serviceItemId);
  const estimate = lineEstimate(line, item);

  /** Picking an item sets its default billing units (section 4). */
  const pickItem = (serviceItemId: string) => {
    const next = lookups.item(serviceItemId);
    onChange(
      next
        ? {
            serviceItemId,
            collectionUom: collectionUomFor(next.countUnit),
            disposalUom: "ton",
          }
        : { serviceItemId },
    );
  };

  const setFrequency = (frequency: ServiceFrequency) =>
    onChange({
      frequency,
      days: frequency === "weekly" && !line.days.length ? ["mon"] : line.days,
      visitsPerMonth:
        frequency === "monthly" && !line.visitsPerMonth
          ? 1
          : line.visitsPerMonth,
    });

  return (
    <section
      aria-label={`Line ${index + 1}`}
      className={cn(
        "border-border rounded-lg border p-4",
        flagged && "border-warning",
      )}
    >
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-semibold">
          Line {index + 1}
          {item ? (
            <span className="text-muted-foreground font-mono text-xs font-normal">
              {item.code}
            </span>
          ) : null}
        </p>
        <div className="flex items-center gap-1">
          {line.serviceItemId ? (
            <Button
              size="xs"
              variant="ghost"
              nativeButton={false}
              render={
                <Link href={priceItHref(line)} target="_blank" rel="noopener" />
              }
            >
              <Calculator data-icon="inline-start" />
              Price it
            </Button>
          ) : null}
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label={`Duplicate line ${index + 1}`}
            onClick={onDuplicate}
          >
            <Copy />
          </Button>
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label={`Remove line ${index + 1}`}
            onClick={onRemove}
          >
            <Trash2 />
          </Button>
        </div>
      </header>

      <div className="grid grid-cols-6 gap-3">
        <Field
          label="Service point"
          htmlFor={`${id}-sp`}
          className="col-span-2"
        >
          <Combobox
            id={`${id}-sp`}
            options={siteOptions}
            value={line.servicePointId}
            onValueChange={(servicePointId) => onChange({ servicePointId })}
            placeholder="Pick a site"
            aria-invalid={!line.servicePointId || undefined}
          />
        </Field>
        <Field
          label="Service item"
          htmlFor={`${id}-item`}
          className="col-span-3"
        >
          <Combobox
            id={`${id}-item`}
            options={itemOptions}
            value={line.serviceItemId}
            onValueChange={pickItem}
            placeholder="Pick a service item"
            searchPlaceholder="Search items or containers…"
            aria-invalid={!line.serviceItemId || undefined}
          />
        </Field>
        <Field
          label={`Quantity per visit${item ? ` (${item.countUnit})` : ""}`}
          htmlFor={`${id}-qty`}
        >
          <NumberInput
            id={`${id}-qty`}
            value={line.quantity}
            onChange={(quantity) => onChange({ quantity })}
          />
        </Field>

        <Field label="Frequency" htmlFor={`${id}-freq`}>
          <Combobox
            id={`${id}-freq`}
            options={FREQUENCY_OPTIONS}
            value={line.frequency}
            onValueChange={(v) => v && setFrequency(v as ServiceFrequency)}
          />
        </Field>
        <div className="col-span-2">
          {line.frequency === "weekly" ? (
            <Field label="Collection days">
              <DayToggles
                value={line.days}
                onChange={(days) => onChange({ days })}
                label={`Line ${index + 1} collection days`}
              />
            </Field>
          ) : line.frequency === "monthly" ? (
            <Field label="Visits per month" htmlFor={`${id}-visits`}>
              <NumberInput
                id={`${id}-visits`}
                value={line.visitsPerMonth}
                onChange={(v) =>
                  onChange({ visitsPerMonth: Math.min(30, Math.max(0, v)) })
                }
              />
            </Field>
          ) : (
            <Field label="Schedule">
              <p className="text-muted-foreground flex h-10 items-center text-sm">
                {line.frequency === "daily"
                  ? "Every day: 30 visits a month."
                  : "Called in by the customer: not in the estimate."}
              </p>
            </Field>
          )}
        </div>
        <Field label="Window" htmlFor={`${id}-window`}>
          <Combobox
            id={`${id}-window`}
            options={WINDOW_OPTIONS}
            value={line.window}
            onValueChange={(v) => v && onChange({ window: v as ArrivalWindow })}
          />
        </Field>
        <Field label="MOQ per month" htmlFor={`${id}-moq`}>
          <NumberInput
            id={`${id}-moq`}
            value={line.moq}
            onChange={(moq) => onChange({ moq })}
          />
        </Field>
        <Field label="Container ownership" htmlFor={`${id}-own`}>
          <Combobox
            id={`${id}-own`}
            options={OWNERSHIP_OPTIONS}
            value={line.ownership}
            onValueChange={(v) =>
              v && onChange({ ownership: v as ContainerOwnershipTerm })
            }
          />
        </Field>

        <Field label="Collection fee (AED)" htmlFor={`${id}-cfee`}>
          <NumberInput
            id={`${id}-cfee`}
            value={line.collectionFee}
            onChange={(collectionFee) => onChange({ collectionFee })}
          />
        </Field>
        <Field label="Collection unit" htmlFor={`${id}-cuom`}>
          <Combobox
            id={`${id}-cuom`}
            options={UOM_OPTIONS}
            value={line.collectionUom}
            onValueChange={(v) =>
              v && onChange({ collectionUom: v as BillingUom })
            }
          />
        </Field>
        <Field label="Disposal fee (AED)" htmlFor={`${id}-dfee`}>
          <NumberInput
            id={`${id}-dfee`}
            value={line.disposalFee}
            onChange={(disposalFee) => onChange({ disposalFee })}
          />
        </Field>
        <Field label="Disposal unit" htmlFor={`${id}-duom`}>
          <Combobox
            id={`${id}-duom`}
            options={UOM_OPTIONS}
            value={line.disposalUom}
            onValueChange={(v) =>
              v && onChange({ disposalUom: v as BillingUom })
            }
          />
        </Field>
        <Field label="Rebate per ton (AED)" htmlFor={`${id}-rebate`}>
          <NumberInput
            id={`${id}-rebate`}
            value={line.rebatePerTon}
            onChange={(rebatePerTon) => onChange({ rebatePerTon })}
          />
        </Field>
        <Field label="Rental per month (AED)" htmlFor={`${id}-rental`}>
          <NumberInput
            id={`${id}-rental`}
            value={line.rentalCharge}
            onChange={(rentalCharge) => onChange({ rentalCharge })}
          />
        </Field>
      </div>

      <footer className="bg-muted/40 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md px-3 py-2 text-sm">
        <p className="text-muted-foreground">
          {formatQty(estimate.visits)} visits a month · collection{" "}
          {formatAed(estimate.collection)} (
          {formatQty(estimate.collectionBilled, 2)}{" "}
          {BILLING_UOM[line.collectionUom]} at{" "}
          {formatAedPrecise(line.collectionFee)}) · disposal{" "}
          {formatAed(estimate.disposal)} (
          {formatQty(estimate.disposalBilled, 2)}{" "}
          {BILLING_UOM[line.disposalUom]})
          {estimate.rental ? ` · rental ${formatAed(estimate.rental)}` : ""}
          {estimate.rebate
            ? ` · rebate ${formatAed(estimate.rebate)} credited`
            : ""}
        </p>
        <p className="font-medium">
          Monthly estimate{" "}
          <span className="font-mono tabular-nums">
            {formatAed(estimate.monthly)}
          </span>
        </p>
      </footer>
    </section>
  );
}

/** Weekday toggles for a weekly line. */
function DayToggles({
  value,
  onChange,
  label,
}: {
  value: DayOfWeek[];
  onChange: (days: DayOfWeek[]) => void;
  label: string;
}) {
  return (
    <fieldset
      className="flex h-10 flex-wrap items-center gap-1"
      aria-label={label}
    >
      {DAYS.map((day) => {
        const on = value.includes(day.id);
        return (
          <button
            key={day.id}
            type="button"
            aria-pressed={on}
            onClick={() =>
              onChange(
                on
                  ? value.filter((d) => d !== day.id)
                  : DAYS.map((d) => d.id).filter(
                      (d) => d === day.id || value.includes(d),
                    ),
              )
            }
            className={cn(
              "w-11 rounded-lg border py-1 text-xs font-medium transition-colors",
              on
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border hover:bg-muted",
            )}
          >
            {day.label}
          </button>
        );
      })}
    </fieldset>
  );
}

/** Number field that shows empty for 0 so it can be typed over. */
export function NumberInput({
  id,
  value,
  onChange,
  min = 0,
  ...rest
}: {
  id?: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
}) {
  return (
    <Input
      id={id}
      type="number"
      inputMode="decimal"
      min={min}
      step="any"
      value={value || ""}
      placeholder="0"
      onChange={(e) => {
        const next = e.target.valueAsNumber;
        onChange(Number.isFinite(next) ? Math.max(min, next) : 0);
      }}
      className="font-mono tabular-nums"
      {...rest}
    />
  );
}
