"use client";

import { LifeBuoy } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  CASE_ASSIGNEES,
  CASE_ORIGIN,
  CASE_PRIORITY,
  CASE_TYPE,
  optionsOf,
  responseTarget,
  useCrmLookups,
} from "@/app/crm/components";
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
import { Textarea } from "@/components/ui/textarea";
import {
  createCase,
  normaliseUaePhone,
  useCurrentUserId,
} from "@/features/crm";
import type { CaseOrigin, CasePriority, CaseType } from "@/mocks";

const TYPE_OPTIONS: ComboboxOption[] = optionsOf(CASE_TYPE);

const PRIORITIES = optionsOf(CASE_PRIORITY).map((o) => ({
  id: o.value,
  label: o.label,
}));

const ORIGINS = optionsOf(CASE_ORIGIN).map((o) => ({
  id: o.value,
  label: o.label,
}));

const ROLE_LABEL: Record<string, string> = {
  "customer-service": "Customer service",
  "credit-control": "Credit control",
  sales: "Sales",
};

const ASSIGNEE_OPTIONS: ComboboxOption[] = CASE_ASSIGNEES.map((u) => ({
  value: u.id,
  label: u.name,
  description: u.role ? ROLE_LABEL[u.role] : undefined,
}));

/**
 * Log a customer service case (docs/product/crm.md section 7). Customer and
 * service point are optional: a caller may not be a customer yet. Saving
 * opens the new case.
 */
export function NewCaseDialog({
  open,
  onOpenChange,
  customerId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Preselected customer (`?customer=<id>`). */
  customerId?: string | null;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => onOpenChange(next)}>
      {open ? (
        <NewCaseForm
          presetCustomerId={customerId ?? ""}
          onDone={() => onOpenChange(false)}
        />
      ) : null}
    </Dialog>
  );
}

function NewCaseForm({
  presetCustomerId,
  onDone,
}: {
  presetCustomerId: string;
  onDone: () => void;
}) {
  const id = useId();
  const router = useRouter();
  const lookups = useCrmLookups();
  const me = useCurrentUserId();

  const [customerId, setCustomerId] = useState(presetCustomerId);
  const [servicePointId, setServicePointId] = useState("");
  const [callerName, setCallerName] = useState("");
  const [callerPhone, setCallerPhone] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<CaseType>("service-request");
  const [priority, setPriority] = useState<CasePriority>("normal");
  const [origin, setOrigin] = useState<CaseOrigin>("phone");
  const [assigneeId, setAssigneeId] = useState(
    CASE_ASSIGNEES.some((u) => u.id === me) ? me : "",
  );

  const customer = lookups.customer(customerId);
  const sites = useMemo(
    () => (customer ? lookups.sitesOf(customer.id) : []),
    [customer, lookups],
  );

  const customerOptions = useMemo<ComboboxOption[]>(
    () =>
      [...lookups.customers]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((c) => ({
          value: c.id,
          label: c.name,
          description:
            c.status === "passive" ? `${c.number} · passive` : c.number,
        })),
    [lookups.customers],
  );
  const siteOptions: ComboboxOption[] = sites.map((sp) => ({
    value: sp.id,
    label: sp.location,
    description: `${sp.number} · ${sp.area}`,
  }));

  const phoneInput = callerPhone.trim();
  const phone = phoneInput ? normaliseUaePhone(phoneInput) : "";
  const phoneInvalid = phone === null;
  const ready = subject.trim() !== "" && !phoneInvalid;

  /** Picking a customer fills an empty caller with its primary contact. */
  function pickCustomer(value: string) {
    setCustomerId(value);
    setServicePointId("");
    const primary = lookups.customer(value)?.contacts.find((c) => c.isPrimary);
    if (primary && !callerName.trim() && !callerPhone.trim()) {
      setCallerName(primary.name);
      setCallerPhone(primary.phone);
    }
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!ready) return;
    const created = createCase({
      customerId: customer?.id ?? null,
      servicePointId: servicePointId || null,
      callerName: callerName.trim(),
      callerPhone: phone ?? "",
      subject: subject.trim(),
      description: description.trim(),
      type,
      status: "open",
      priority,
      origin,
      assigneeId: assigneeId || null,
      resolutionNotes: "",
    });
    const assignee = lookups.user(assigneeId);
    onDone();
    toast.success(`${created.number} logged`, {
      description: assignee
        ? `${assignee.name} has been notified.`
        : "Unassigned: pick someone to own it.",
    });
    router.push(`/crm/cases/${created.id}`);
  }

  return (
    <DialogContent className="sm:max-w-lg">
      <form onSubmit={submit} className="grid gap-4">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <LifeBuoy className="size-4" aria-hidden />
            New case
          </DialogTitle>
          <DialogDescription>
            Log a request, complaint or question from a customer or caller.
          </DialogDescription>
        </DialogHeader>

        <div className="grid max-h-[65vh] gap-4 overflow-y-auto pr-1">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Customer"
              htmlFor={`${id}-customer`}
              hint="Optional: leave empty for a non-customer."
            >
              <Combobox
                id={`${id}-customer`}
                options={customerOptions}
                value={customerId}
                placeholder="Select a customer…"
                clearable
                onValueChange={pickCustomer}
              />
            </Field>
            <Field
              label="Service point"
              htmlFor={`${id}-sp`}
              hint={
                customer && !sites.length
                  ? "This customer has no service points."
                  : undefined
              }
            >
              <Combobox
                id={`${id}-sp`}
                options={siteOptions}
                value={servicePointId}
                placeholder={customer ? "Any site" : "Pick a customer first"}
                disabled={!customer || !sites.length}
                clearable
                onValueChange={setServicePointId}
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Caller name" htmlFor={`${id}-caller`}>
              <Input
                id={`${id}-caller`}
                value={callerName}
                onChange={(e) => setCallerName(e.target.value)}
                placeholder="Who got in touch"
              />
            </Field>
            <Field
              label="Caller phone"
              htmlFor={`${id}-phone`}
              hint={phoneInvalid ? undefined : "UAE mobile or landline."}
            >
              <Input
                id={`${id}-phone`}
                type="tel"
                value={callerPhone}
                onChange={(e) => setCallerPhone(e.target.value)}
                placeholder="050 123 4567"
                aria-invalid={phoneInvalid || undefined}
                aria-describedby={
                  phoneInvalid ? `${id}-phone-error` : undefined
                }
              />
              {phoneInvalid ? (
                <p
                  id={`${id}-phone-error`}
                  className="text-destructive text-xs"
                >
                  Not a UAE number. Use 05x, 0x or +971.
                </p>
              ) : null}
            </Field>
          </div>

          <Field label="Subject" htmlFor={`${id}-subject`}>
            <Input
              id={`${id}-subject`}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Bins not collected on Tuesday"
              required
            />
          </Field>

          <Field label="Description" htmlFor={`${id}-description`}>
            <Textarea
              id={`${id}-description`}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What happened, where, and what the customer is asking for…"
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Type" htmlFor={`${id}-type`}>
              <Combobox
                id={`${id}-type`}
                options={TYPE_OPTIONS}
                value={type}
                onValueChange={(v) =>
                  setType((v || "service-request") as CaseType)
                }
              />
            </Field>
            <Field label="Assignee" htmlFor={`${id}-assignee`}>
              <Combobox
                id={`${id}-assignee`}
                options={ASSIGNEE_OPTIONS}
                value={assigneeId}
                placeholder="Unassigned"
                clearable
                onValueChange={setAssigneeId}
              />
            </Field>
          </div>

          <Field
            label="Priority"
            hint={`Response target: ${responseTarget(priority)} from now.`}
          >
            <ChoiceChips
              label="Priority"
              options={PRIORITIES}
              value={priority}
              onChange={setPriority}
            />
          </Field>

          <Field label="Origin">
            <ChoiceChips
              label="Origin"
              options={ORIGINS}
              value={origin}
              onChange={setOrigin}
            />
          </Field>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit" disabled={!ready}>
            Log case
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
