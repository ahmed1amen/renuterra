"use client";

import { Lock, Pencil } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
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
import { Label } from "@/components/ui/label";
import {
  opportunityLocks,
  type PipelineDeal,
  updateOpportunity,
} from "@/features/crm";
import type {
  Level,
  Opportunity,
  OpportunityType,
  Rating,
  RevenueType,
} from "@/mocks";
import {
  LEVEL,
  OPPORTUNITY_TYPE,
  optionsOf,
  RATING,
  REVENUE_TYPE,
  SALES_USERS,
} from "../../../components";

const RATINGS: { id: Rating; label: string }[] = (
  Object.keys(RATING) as Rating[]
).map((id) => ({ id, label: RATING[id].label }));

const LEVELS: { id: Level; label: string }[] = (
  Object.keys(LEVEL) as Level[]
).map((id) => ({ id, label: LEVEL[id] }));

const OWNER_OPTIONS: ComboboxOption[] = SALES_USERS.map((u) => ({
  value: u.id,
  label: u.name,
}));
const REVENUE_OPTIONS = optionsOf(REVENUE_TYPE);
const TYPE_OPTIONS = optionsOf(OPPORTUNITY_TYPE);

/**
 * Edit a deal's own fields. Locked fields stay visible but disabled, with
 * why (docs/product/crm.md section 3, Locks): value while the deal has
 * quotes, and value, probability and close date once won or lost.
 */
export function EditOpportunityDialog({
  deal,
  open,
  onOpenChange,
}: {
  deal: PipelineDeal;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <EditForm deal={deal} onDone={() => onOpenChange(false)} />
      ) : null}
    </Dialog>
  );
}

function EditForm({
  deal,
  onDone,
}: {
  deal: PipelineDeal;
  onDone: () => void;
}) {
  const id = useId();
  const { opp } = deal;
  const locks = opportunityLocks(deal.stage, deal.quotes.length);
  const closed = deal.stage === "won" || deal.stage === "lost";

  const [name, setName] = useState(opp.name);
  const [contactName, setContactName] = useState(opp.contactName);
  const [ownerId, setOwnerId] = useState(opp.ownerId);
  const [value, setValue] = useState(String(opp.value));
  const [probability, setProbability] = useState(String(opp.probability));
  const [closeDate, setCloseDate] = useState(opp.expectedCloseDate);
  const [revenueType, setRevenueType] = useState<RevenueType>(opp.revenueType);
  const [opportunityType, setOpportunityType] = useState<OpportunityType | "">(
    opp.opportunityType ?? "",
  );
  const [rating, setRating] = useState<Rating>(opp.rating);
  const [urgency, setUrgency] = useState<Level>(opp.urgency);

  const amount = Number(value);
  const pct = Number(probability);
  const ready =
    name.trim() !== "" &&
    ownerId !== "" &&
    (locks.value || (value.trim() !== "" && amount >= 0)) &&
    (locks.probability ||
      (probability.trim() !== "" && pct >= 0 && pct <= 100)) &&
    (locks.closeDate || closeDate !== "");

  const lockHint = (locked: boolean, why: string) => (locked ? why : undefined);
  const closedWhy = `Locked: the deal is ${deal.stage}.`;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!ready) return;
    const changes: Partial<Opportunity> = {
      name: name.trim(),
      contactName: contactName.trim(),
      ownerId,
      revenueType,
      opportunityType: opportunityType || null,
      rating,
      urgency,
    };
    if (!locks.value) changes.value = amount;
    if (!locks.probability) changes.probability = Math.round(pct);
    if (!locks.closeDate) changes.expectedCloseDate = closeDate;
    updateOpportunity(opp.id, changes);
    onDone();
    toast.success(`${opp.number} updated`);
  }

  return (
    <DialogContent className="sm:max-w-xl">
      <form onSubmit={submit} className="grid gap-4">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="size-4" aria-hidden />
            Edit opportunity
          </DialogTitle>
          <DialogDescription>
            The stage isn't edited here: it follows the deal's quotes and
            contracts.
          </DialogDescription>
        </DialogHeader>

        <div className="grid max-h-[65vh] gap-4 overflow-y-auto pr-1">
          <Field label="Opportunity name" htmlFor={`${id}-name`}>
            <Input
              id={`${id}-name`}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Contact" htmlFor={`${id}-contact`}>
              <Input
                id={`${id}-contact`}
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
              />
            </Field>
            <Field label="Owner" htmlFor={`${id}-owner`}>
              <Combobox
                id={`${id}-owner`}
                options={OWNER_OPTIONS}
                value={ownerId}
                onValueChange={setOwnerId}
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <LockableField
              label="Value (AED, annual)"
              htmlFor={`${id}-value`}
              locked={locks.value}
              hint={lockHint(
                locks.value,
                closed ? closedWhy : "Locked: the best quote sets the value.",
              )}
            >
              <Input
                id={`${id}-value`}
                type="number"
                inputMode="decimal"
                min={0}
                step={100}
                value={value}
                disabled={locks.value}
                onChange={(e) => setValue(e.target.value)}
              />
            </LockableField>
            <LockableField
              label="Probability (%)"
              htmlFor={`${id}-probability`}
              locked={locks.probability}
              hint={lockHint(locks.probability, closedWhy)}
            >
              <Input
                id={`${id}-probability`}
                type="number"
                min={0}
                max={100}
                step={5}
                value={probability}
                disabled={locks.probability}
                onChange={(e) => setProbability(e.target.value)}
              />
            </LockableField>
            <LockableField
              label="Expected close"
              htmlFor={`${id}-close`}
              locked={locks.closeDate}
              hint={lockHint(locks.closeDate, closedWhy)}
            >
              <Input
                id={`${id}-close`}
                type="date"
                value={closeDate}
                disabled={locks.closeDate}
                onChange={(e) => setCloseDate(e.target.value)}
              />
            </LockableField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Revenue type" htmlFor={`${id}-revenue`}>
              <Combobox
                id={`${id}-revenue`}
                options={REVENUE_OPTIONS}
                value={revenueType}
                onValueChange={(v) => setRevenueType(v as RevenueType)}
              />
            </Field>
            <Field label="Opportunity type" htmlFor={`${id}-type`}>
              <Combobox
                id={`${id}-type`}
                options={TYPE_OPTIONS}
                value={opportunityType}
                placeholder="Not set"
                onValueChange={(v) =>
                  setOpportunityType(v as OpportunityType | "")
                }
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Rating">
              <ChoiceChips
                label="Rating"
                options={RATINGS}
                value={rating}
                onChange={setRating}
              />
            </Field>
            <Field label="Urgency">
              <ChoiceChips
                label="Urgency"
                options={LEVELS}
                value={urgency}
                onChange={setUrgency}
              />
            </Field>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit" disabled={!ready}>
            Save changes
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

/** A `Field` whose label carries a lock icon when the value can't change. */
function LockableField({
  label,
  htmlFor,
  locked,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  locked: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor} className="gap-1.5">
        {label}
        {locked ? (
          <Lock className="text-muted-foreground size-3.5" aria-hidden />
        ) : null}
      </Label>
      {children}
      {hint ? <p className="text-muted-foreground text-xs">{hint}</p> : null}
    </div>
  );
}
