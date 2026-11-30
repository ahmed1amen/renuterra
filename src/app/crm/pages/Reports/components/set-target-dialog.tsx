"use client";

import { Target } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { REPS, YEAR_OPTIONS } from "@/app/crm/components";
import { formatAed } from "@/app/crm/utils";
import { ChoiceChips, Field } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { setSalesTarget, yearlyTarget } from "@/features/crm";
import type { SalesTarget } from "@/mocks";

const REP_OPTIONS: ComboboxOption[] = REPS.map((u) => ({
  value: u.id,
  label: u.name,
}));

export type TargetPreset = { userId: string; year: number };

/** Set one salesperson's monthly MRR and SER targets for a year (docs/product/crm.md section 8). */
export function SetTargetDialog({
  preset,
  targets,
  onClose,
}: {
  /** `null` keeps the dialog closed. */
  preset: TargetPreset | null;
  targets: SalesTarget[];
  onClose: () => void;
}) {
  return (
    <Dialog open={preset !== null} onOpenChange={(next) => !next && onClose()}>
      {preset ? (
        <TargetForm preset={preset} targets={targets} onDone={onClose} />
      ) : null}
    </Dialog>
  );
}

function TargetForm({
  preset,
  targets,
  onDone,
}: {
  preset: TargetPreset;
  targets: SalesTarget[];
  onDone: () => void;
}) {
  const id = useId();
  const find = (userId: string, year: number) =>
    targets.find((t) => t.userId === userId && t.year === year);
  const initial = find(preset.userId, preset.year);

  const [userId, setUserId] = useState(preset.userId);
  const [year, setYear] = useState(String(preset.year));
  const [mrr, setMrr] = useState(initial ? String(initial.mrrMonthly) : "");
  const [ser, setSer] = useState(initial ? String(initial.serMonthly) : "");

  // Switching person or year loads what is already set for them.
  const load = (nextUser: string, nextYear: string) => {
    const t = nextUser ? find(nextUser, Number(nextYear)) : undefined;
    setMrr(t ? String(t.mrrMonthly) : "");
    setSer(t ? String(t.serMonthly) : "");
  };

  const mrrValue = Number(mrr);
  const serValue = Number(ser);
  const valid =
    userId !== "" &&
    mrr !== "" &&
    ser !== "" &&
    Number.isFinite(mrrValue) &&
    Number.isFinite(serValue) &&
    mrrValue >= 0 &&
    serValue >= 0;
  const yearly = valid
    ? yearlyTarget({ mrrMonthly: mrrValue, serMonthly: serValue })
    : null;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!valid) return;
    const name = REPS.find((u) => u.id === userId)?.name ?? "Salesperson";
    setSalesTarget({
      userId,
      year: Number(year),
      mrrMonthly: mrrValue,
      serMonthly: serValue,
    });
    toast.success(`Targets saved for ${name}`, {
      description: `${year}: yearly target ${formatAed(yearly ?? 0)}`,
    });
    onDone();
  };

  return (
    <DialogContent className="sm:max-w-md">
      <form onSubmit={submit} className="grid gap-4">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Target className="size-4" aria-hidden />
            Set targets
          </DialogTitle>
          <DialogDescription>
            Monthly targets for new MRR and SER won. The yearly target is (MRR +
            SER) × 12.
          </DialogDescription>
        </DialogHeader>

        <Field label="Salesperson" htmlFor={`${id}-user`}>
          <Combobox
            id={`${id}-user`}
            options={REP_OPTIONS}
            value={userId}
            placeholder="Choose a salesperson"
            onValueChange={(v) => {
              setUserId(v);
              load(v, year);
            }}
          />
        </Field>
        <Field label="Year">
          <ChoiceChips
            label="Year"
            options={YEAR_OPTIONS}
            value={year}
            onChange={(v) => {
              setYear(v);
              load(userId, v);
            }}
          />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Monthly MRR target (AED)" htmlFor={`${id}-mrr`}>
            <Input
              id={`${id}-mrr`}
              type="number"
              inputMode="numeric"
              min={0}
              step={50}
              value={mrr}
              onChange={(e) => setMrr(e.target.value)}
            />
          </Field>
          <Field label="Monthly SER target (AED)" htmlFor={`${id}-ser`}>
            <Input
              id={`${id}-ser`}
              type="number"
              inputMode="numeric"
              min={0}
              step={50}
              value={ser}
              onChange={(e) => setSer(e.target.value)}
            />
          </Field>
        </div>
        <p className="bg-muted rounded-lg px-3 py-2 text-sm">
          Yearly target{" "}
          <span className="font-mono font-semibold tabular-nums">
            {yearly === null ? "-" : formatAed(yearly)}
          </span>
        </p>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit" disabled={!valid}>
            Save targets
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
