"use client";

import { Calculator, ClipboardCopy, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import {
  formatAed,
  formatAedPrecise,
  formatPct,
  formatQty,
} from "@/app/crm/utils";
import { EmptyState, StatusPill } from "@/components/shared";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  PRICE_BASIS_LABEL,
  type PriceInput,
  type PriceResult,
} from "@/features/crm";
import { cn } from "@/lib/utils";
import type { ContainerType, RateBook, ServiceItem } from "@/mocks";
import { CostMixBar } from "./cost-mix-bar";
import { FormulaBreakdown, formulaSteps } from "./formula-breakdown";
import { COST_COLOR, VERDICT } from "./price-meta";

type Priced = {
  book: RateBook;
  item: ServiceItem;
  containerType: ContainerType | null;
  input: PriceInput;
  result: PriceResult;
};

async function copyFees(item: ServiceItem, result: PriceResult) {
  const basis = PRICE_BASIS_LABEL[result.basis];
  const text = [
    `${item.code} ${item.name}`,
    `Collection fee: ${formatAedPrecise(result.collectionFee)} ${basis}`,
    `Disposal fee: ${formatAedPrecise(result.disposalFeePerTon)} per ton`,
  ].join("\n");
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Suggested fees copied", {
      description:
        "Paste them into the quote line. The price engine can't write a quote line back.",
    });
  } catch {
    toast.error("Couldn't copy to the clipboard", { description: text });
  }
}

/** The right card: suggested fees, warnings, cost mix, margin and the formula. */
export function PriceResultCard({ priced }: { priced: Priced | null }) {
  if (!priced) {
    return (
      <Card>
        <CardContent>
          <EmptyState
            icon={Calculator}
            title="Pick a service item"
            description="The item's container type and handling method decide how the price is built."
          />
        </CardContent>
      </Card>
    );
  }

  const { book, item, containerType, input, result } = priced;
  const basis = PRICE_BASIS_LABEL[result.basis];
  const up = 1 + book.markup;
  const costPerUnit = result.monthlyUnits
    ? result.totalCost / result.monthlyUnits
    : 0;
  const margin = result.margin;
  const verdict =
    margin && margin.verdict !== "none" ? VERDICT[margin.verdict] : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Suggested price</CardTitle>
        <CardDescription>
          Cost plus {formatPct(book.markup)} markup, zone {result.zone}
        </CardDescription>
        <CardAction>
          <Button
            size="sm"
            variant="outline"
            disabled={!result.monthlyUnits}
            onClick={() => copyFees(item, result)}
          >
            <ClipboardCopy data-icon="inline-start" />
            Use in a quote
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid grid-cols-3 gap-3">
          <Headline
            label="Collection fee"
            value={formatAedPrecise(result.collectionFee)}
            unit={basis}
            emphasis
          />
          <Headline
            label="Disposal fee"
            value={
              result.disposalFeePerTon
                ? formatAedPrecise(result.disposalFeePerTon)
                : "None"
            }
            unit={
              result.disposalFeePerTon
                ? "per ton"
                : item.wasteCode
                  ? "no gate fee for this stream"
                  : "nothing is tipped"
            }
          />
          <Headline
            label="Monthly price"
            value={formatAed(result.monthlyPrice)}
            unit={`${formatAed(result.collectionCost * up)} collection + ${formatAed(result.disposalCost * up)} disposal`}
          />
        </div>

        {result.warnings.length ? (
          <Alert className="border-warning/40 bg-warning-bg text-warning">
            <TriangleAlert aria-hidden />
            <AlertDescription className="text-warning">
              <ul className="space-y-0.5">
                {result.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        ) : null}

        <CostMixBar lines={result.lines} />

        <Separator />

        <div className="space-y-2">
          <p className="text-sm font-medium">Cost lines</p>
          <ul className="divide-y text-sm">
            {result.lines.map((l) => (
              <li
                key={l.key}
                className="flex items-center justify-between gap-3 py-1.5"
              >
                <span className="flex items-center gap-2">
                  <span
                    aria-hidden
                    className={cn("size-2.5 rounded-sm", COST_COLOR[l.key])}
                  />
                  {l.label}
                </span>
                <span className="font-mono tabular-nums">
                  {formatAed(l.monthly)}
                  <span className="text-muted-foreground"> /mo</span>
                </span>
              </li>
            ))}
            <li className="flex items-center justify-between gap-3 py-1.5 font-medium">
              <span>Total cost</span>
              <span className="font-mono tabular-nums">
                {formatAed(result.totalCost)}
                <span className="text-muted-foreground font-normal"> /mo</span>
              </span>
            </li>
          </ul>
          <dl className="text-muted-foreground grid grid-cols-3 gap-3 pt-1 text-xs">
            <div>
              <dt>Cost {basis}</dt>
              <dd className="text-foreground font-mono text-sm tabular-nums">
                {formatAedPrecise(costPerUnit)}
              </dd>
            </div>
            <div>
              <dt>Basis units per month</dt>
              <dd className="text-foreground font-mono text-sm tabular-nums">
                {formatQty(result.monthlyUnits)}
              </dd>
            </div>
            <div>
              <dt>Estimated tons per month</dt>
              <dd className="text-foreground font-mono text-sm tabular-nums">
                {formatQty(result.monthlyTons, 2)} t
              </dd>
            </div>
          </dl>
        </div>

        {margin ? (
          <section
            aria-label="Margin at the intended fee"
            className={cn(
              "space-y-3 rounded-lg border p-4",
              margin.verdict === "good" && "border-success/40 bg-success-bg/40",
              margin.verdict === "warn" && "border-warning/40 bg-warning-bg/40",
              margin.verdict === "bad" &&
                "border-destructive/40 bg-destructive-bg/40",
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium">
                At {formatAedPrecise(input.intendedPrice ?? 0)} {basis}
              </p>
              {verdict ? (
                <StatusPill tone={verdict.tone} dot>
                  {verdict.label}: {formatPct(margin.marginOnPrice, 1)} margin
                </StatusPill>
              ) : null}
            </div>
            <dl className="grid grid-cols-3 gap-3">
              <div>
                <dt className="text-muted-foreground text-xs">
                  Profit per month
                </dt>
                <dd
                  className={cn(
                    "font-mono text-lg font-semibold tabular-nums",
                    margin.profit < 0 && "text-destructive",
                  )}
                >
                  {formatAed(margin.profit)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">
                  Markup on cost
                </dt>
                <dd className="font-mono text-lg font-semibold tabular-nums">
                  {formatPct(margin.markupOnCost, 1)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">
                  Margin on price
                </dt>
                <dd className="font-mono text-lg font-semibold tabular-nums">
                  {formatPct(margin.marginOnPrice, 1)}
                </dd>
              </div>
            </dl>
            <p className="text-muted-foreground text-xs">
              Healthy from {formatPct(book.marginThresholds.good)}, watch from{" "}
              {formatPct(book.marginThresholds.warn)}. Measured against the
              collection cost: disposal is billed per ton on its own.
            </p>
          </section>
        ) : null}

        <FormulaBreakdown
          steps={formulaSteps(book, item, containerType, input, result)}
        />
      </CardContent>
    </Card>
  );
}

function Headline({
  label,
  value,
  unit,
  emphasis = false,
}: {
  label: string;
  value: string;
  unit: string;
  emphasis?: boolean;
}) {
  return (
    <div
      className={cn(
        "space-y-1 rounded-lg border p-3",
        emphasis && "border-primary/30 bg-accent/40",
      )}
    >
      <p className="text-muted-foreground text-xs">{label}</p>
      <p className="font-mono text-2xl leading-none font-bold tracking-tight tabular-nums">
        {value}
      </p>
      <p className="text-muted-foreground text-xs">{unit}</p>
    </div>
  );
}
