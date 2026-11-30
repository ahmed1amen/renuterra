"use client";

import { Handshake } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState } from "react";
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
import {
  addDays,
  createOpportunity,
  STAGE_PROBABILITY,
  TODAY,
  useCrmCustomers,
  useCurrentUserId,
} from "@/features/crm";
import type {
  Level,
  NextActionType,
  OpportunityStage,
  OpportunityType,
  Rating,
  RevenueType,
} from "@/mocks";
import {
  LEVEL,
  NEXT_ACTION,
  OPPORTUNITY_TYPE,
  optionsOf,
  RATING,
  REVENUE_TYPE,
  SALES_USERS,
} from "../../../components";
import { formatAed } from "../../../utils";

type AccountMode = "customer" | "prospect";
/** A new deal starts at New or Qualified; later stages come from its quotes. */
type StartStage = Extract<OpportunityStage, "new" | "qualified">;

const ACCOUNT_MODES: { id: AccountMode; label: string }[] = [
  { id: "customer", label: "Existing customer" },
  { id: "prospect", label: "Prospect" },
];

const START_STAGES: { id: StartStage; label: string }[] = [
  { id: "new", label: "New" },
  { id: "qualified", label: "Qualified" },
];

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
const ACTION_OPTIONS = optionsOf(NEXT_ACTION);

/**
 * New opportunity for a customer or a prospect account name
 * (docs/product/crm.md section 3). Probability comes from the starting stage.
 */
export function NewOpportunityDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? <NewOpportunityForm onDone={() => onOpenChange(false)} /> : null}
    </Dialog>
  );
}

function NewOpportunityForm({ onDone }: { onDone: () => void }) {
  const id = useId();
  const router = useRouter();
  const customers = useCrmCustomers();
  const currentUserId = useCurrentUserId();

  const [mode, setMode] = useState<AccountMode>("customer");
  const [customerId, setCustomerId] = useState("");
  const [accountName, setAccountName] = useState("");
  const [contactName, setContactName] = useState("");
  const [name, setName] = useState("");
  const [ownerId, setOwnerId] = useState(currentUserId);
  const [value, setValue] = useState("");
  const [revenueType, setRevenueType] = useState<RevenueType>("mrr");
  const [opportunityType, setOpportunityType] = useState<OpportunityType | "">(
    "",
  );
  const [stage, setStage] = useState<StartStage>("new");
  const [rating, setRating] = useState<Rating>("warm");
  const [urgency, setUrgency] = useState<Level>("medium");
  const [closeDate, setCloseDate] = useState(addDays(TODAY, 90));
  const [actionType, setActionType] = useState<NextActionType | "">("call");
  const [actionDate, setActionDate] = useState(addDays(TODAY, 3));

  const customerOptions = useMemo<ComboboxOption[]>(
    () =>
      (customers.data ?? []).map((c) => ({
        value: c.id,
        label: c.name,
        description: `${c.number} · ${c.emirate}`,
      })),
    [customers.data],
  );
  const customer = customers.data?.find((c) => c.id === customerId);
  const contactOptions: ComboboxOption[] = (customer?.contacts ?? []).map(
    (c) => ({
      value: c.name,
      label: c.name,
      description: c.title,
    }),
  );

  const account = mode === "customer" ? (customer?.name ?? "") : accountName;
  const effectiveType: OpportunityType =
    opportunityType ||
    (mode === "customer" ? "additional-business" : "new-business");
  const amount = Number(value);
  const validValue = value.trim() !== "" && amount >= 0;
  const ready =
    account.trim() !== "" &&
    validValue &&
    ownerId !== "" &&
    closeDate >= TODAY &&
    actionType !== "" &&
    actionDate >= TODAY;

  function pickCustomer(next: string) {
    setCustomerId(next);
    const picked = customers.data?.find((c) => c.id === next);
    const primary =
      picked?.contacts.find((c) => c.isPrimary) ?? picked?.contacts[0];
    setContactName(primary?.name ?? "");
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!ready) return;
    const trimmedAccount = account.trim();
    const opp = createOpportunity({
      name: name.trim() || `${trimmedAccount} - waste services`,
      customerId: mode === "customer" ? customerId : null,
      accountName: trimmedAccount,
      contactName: contactName.trim(),
      leadId: null,
      ownerId,
      stage,
      probability: STAGE_PROBABILITY[stage],
      value: amount,
      revenueType,
      opportunityType: effectiveType,
      rating,
      urgency,
      expectedCloseDate: closeDate,
      nextAction: { type: actionType, dueOn: actionDate },
    });
    onDone();
    toast.success(`${opp.number} created`, {
      description: opp.name,
      action: {
        label: "Open",
        onClick: () => router.push(`/crm/opportunities/${opp.id}`),
      },
    });
  }

  return (
    <DialogContent className="sm:max-w-xl">
      <form onSubmit={submit} className="grid gap-4">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Handshake className="size-4" aria-hidden />
            New opportunity
          </DialogTitle>
          <DialogDescription>
            A deal for a customer, or for a prospect until the customer exists.
            The stage moves on by itself as quotes and contracts are added.
          </DialogDescription>
        </DialogHeader>

        <div className="grid max-h-[65vh] gap-4 overflow-y-auto pr-1">
          <Field label="Account">
            <ChoiceChips
              label="Account"
              options={ACCOUNT_MODES}
              value={mode}
              onChange={(next) => {
                setMode(next);
                setContactName("");
              }}
            />
          </Field>

          {mode === "customer" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Customer" htmlFor={`${id}-customer`}>
                <Combobox
                  id={`${id}-customer`}
                  options={customerOptions}
                  value={customerId}
                  placeholder="Select a customer…"
                  onValueChange={pickCustomer}
                />
              </Field>
              <Field
                label="Contact"
                htmlFor={`${id}-contact`}
                hint={
                  customer && !contactOptions.length
                    ? "This customer has no contacts on file."
                    : undefined
                }
              >
                <Combobox
                  id={`${id}-contact`}
                  options={contactOptions}
                  value={contactName}
                  placeholder="Select a contact…"
                  disabled={!customer || !contactOptions.length}
                  onValueChange={setContactName}
                />
              </Field>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Prospect account name" htmlFor={`${id}-account`}>
                <Input
                  id={`${id}-account`}
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  placeholder="Company name"
                />
              </Field>
              <Field label="Contact" htmlFor={`${id}-contact`}>
                <Input
                  id={`${id}-contact`}
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="First and last name"
                />
              </Field>
            </div>
          )}

          <Field
            label="Opportunity name"
            htmlFor={`${id}-name`}
            hint={
              account.trim() && !name.trim()
                ? `Defaults to "${account.trim()} - waste services".`
                : undefined
            }
          >
            <Input
              id={`${id}-name`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Account - what they need"
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Owner" htmlFor={`${id}-owner`}>
              <Combobox
                id={`${id}-owner`}
                options={OWNER_OPTIONS}
                value={ownerId}
                onValueChange={setOwnerId}
              />
            </Field>
            <Field
              label="Value (AED, annual)"
              htmlFor={`${id}-value`}
              hint={
                revenueType === "mrr" && validValue && amount > 0
                  ? `${formatAed(amount / 12)} per month (value / 12).`
                  : "Annual contract value; a quote replaces it once added."
              }
            >
              <Input
                id={`${id}-value`}
                type="number"
                inputMode="decimal"
                min={0}
                step={100}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="0"
              />
            </Field>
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
                value={effectiveType}
                onValueChange={(v) => setOpportunityType(v as OpportunityType)}
              />
            </Field>
          </div>

          <Field
            label="Stage"
            hint={`Probability ${STAGE_PROBABILITY[stage]}%, set by the stage.`}
          >
            <ChoiceChips
              label="Stage"
              options={START_STAGES}
              value={stage}
              onChange={setStage}
            />
          </Field>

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

          <Field label="Expected close" htmlFor={`${id}-close`}>
            <Input
              id={`${id}-close`}
              type="date"
              min={TODAY}
              value={closeDate}
              onChange={(e) => setCloseDate(e.target.value)}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Next action" htmlFor={`${id}-action`}>
              <Combobox
                id={`${id}-action`}
                options={ACTION_OPTIONS}
                value={actionType}
                onValueChange={(v) => setActionType(v as NextActionType)}
              />
            </Field>
            <Field label="Due on" htmlFor={`${id}-action-date`}>
              <Input
                id={`${id}-action-date`}
                type="date"
                min={TODAY}
                value={actionDate}
                onChange={(e) => setActionDate(e.target.value)}
              />
            </Field>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit" disabled={!ready}>
            Create opportunity
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
