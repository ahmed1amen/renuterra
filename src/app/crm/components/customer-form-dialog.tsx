"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { toast } from "sonner";
import { Field } from "@/components/shared";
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
  createCustomer,
  normaliseUaePhone,
  updateCustomer,
} from "@/features/crm";
import {
  type ContactRole,
  type Customer,
  type CustomerSegment,
  type CustomerTier,
  type Emirate,
  USERS,
} from "@/mocks";
import {
  CONTACT_ROLE,
  optionsOf,
  PAYMENT_TERMS,
  SEGMENTS,
  TIER,
} from "./crm-meta";
import { SALES_USERS } from "./lookups";

export const EMIRATES: Emirate[] = [
  "Dubai",
  "Sharjah",
  "Ajman",
  "Umm Al Quwain",
];

const EMIRATE_OPTIONS: ComboboxOption[] = EMIRATES.map((e) => ({
  value: e,
  label: e,
}));
const SEGMENT_OPTIONS: ComboboxOption[] = SEGMENTS.map((s) => ({
  value: s,
  label: s,
}));
const TIER_OPTIONS = optionsOf(TIER);
const KAM_OPTIONS: ComboboxOption[] = SALES_USERS.map((u) => ({
  value: u.id,
  label: u.name,
}));
const CREDIT_OPTIONS: ComboboxOption[] = USERS.filter(
  (u) => u.role === "credit-control",
).map((u) => ({ value: u.id, label: u.name }));
const TERMS_OPTIONS: ComboboxOption[] = PAYMENT_TERMS.map((t) => ({
  value: t,
  label: t,
}));
const ROLE_OPTIONS = optionsOf(CONTACT_ROLE);

type Draft = {
  name: string;
  industry: string;
  segment: CustomerSegment | "";
  tier: CustomerTier;
  kamId: string;
  creditControllerId: string;
  emirate: Emirate;
  address: string;
  phone: string;
  email: string;
  trn: string;
  tradeLicence: string;
  paymentTerms: string;
  creditLimit: string;
  contactName: string;
  contactTitle: string;
  contactRole: ContactRole;
  contactPhone: string;
  contactEmail: string;
};

function draftOf(customer?: Customer): Draft {
  return {
    name: customer?.name ?? "",
    industry: customer?.industry ?? "",
    segment: customer?.segment ?? "",
    tier: customer?.tier ?? "silver",
    kamId: customer?.kamId ?? SALES_USERS[0]?.id ?? "",
    creditControllerId:
      customer?.creditControllerId ?? CREDIT_OPTIONS[0]?.value ?? "",
    emirate: customer?.emirate ?? "Dubai",
    address: customer?.address ?? "",
    phone: customer?.phone ?? "",
    email: customer?.email ?? "",
    trn: customer?.trn ?? "",
    tradeLicence: customer?.tradeLicence ?? "",
    paymentTerms: customer?.paymentTerms ?? "30 Days",
    creditLimit: customer ? String(customer.creditLimit) : "",
    contactName: "",
    contactTitle: "",
    contactRole: "decision-maker",
    contactPhone: "",
    contactEmail: "",
  };
}

const looksLikeEmail = (v: string) => /^\S+@\S+\.\S+$/.test(v.trim());

/**
 * New customer (saves and opens it) or edit an existing account
 * (docs/product/crm.md section 6: account fields). Mount with a `key` so the
 * form resets between opens.
 */
export function CustomerFormDialog({
  open,
  onOpenChange,
  customer,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Omit to create a new customer. */
  customer?: Customer;
}) {
  const id = useId();
  const router = useRouter();
  const [form, setForm] = useState<Draft>(() => draftOf(customer));
  const [tried, setTried] = useState(false);
  const creating = !customer;

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const phone = normaliseUaePhone(form.phone);
  const contactPhone = form.contactPhone.trim()
    ? normaliseUaePhone(form.contactPhone)
    : null;
  const credit = Number(form.creditLimit || 0);

  const errors = {
    name: form.name.trim().length < 2 ? "Enter the company name." : null,
    segment: form.segment ? null : "Pick a segment.",
    phone: phone ? null : "Enter a UAE phone number, e.g. 04 555 0100.",
    email: looksLikeEmail(form.email) ? null : "Enter a valid email.",
    creditLimit:
      Number.isFinite(credit) && credit >= 0
        ? null
        : "Credit limit must be zero or more.",
    contactName:
      creating && form.contactName.trim().length < 2
        ? "Every customer starts with a primary contact."
        : null,
    contactPhone:
      creating && form.contactPhone.trim() && !contactPhone
        ? "Enter a UAE phone number."
        : null,
    contactEmail:
      creating && form.contactEmail.trim() && !looksLikeEmail(form.contactEmail)
        ? "Enter a valid email."
        : null,
  };
  const valid = Object.values(errors).every((e) => !e);
  const show = (key: keyof typeof errors) => (tried ? errors[key] : null);

  function save() {
    setTried(true);
    if (!valid || !phone) return;
    const account = {
      name: form.name.trim(),
      industry: form.industry.trim() || (form.segment as string),
      segment: form.segment as CustomerSegment,
      tier: form.tier,
      kamId: form.kamId,
      creditControllerId: form.creditControllerId || null,
      emirate: form.emirate,
      address: form.address.trim(),
      // Keep the stored format when the number wasn't touched.
      phone: form.phone === customer?.phone ? customer.phone : phone,
      email: form.email.trim(),
      trn: form.trn.trim(),
      tradeLicence: form.tradeLicence.trim(),
      paymentTerms: form.paymentTerms,
      creditLimit: credit,
    };
    if (customer) {
      updateCustomer(customer.id, account);
      toast.success(`${account.name} saved`, {
        description: "Field Service sees the change too.",
      });
      onOpenChange(false);
      return;
    }
    const created = createCustomer({
      ...account,
      status: "active",
      flags: ["new_customer"],
      contacts: [
        {
          name: form.contactName.trim(),
          title: form.contactTitle.trim(),
          role: form.contactRole,
          phone: contactPhone ?? "",
          email: form.contactEmail.trim(),
          isPrimary: true,
        },
      ],
      billingEntities: [],
      passiveReason: null,
    });
    toast.success(`${created.name} created as ${created.number}`, {
      description: "Add its service points next, then quote.",
    });
    onOpenChange(false);
    router.push(`/crm/customers/${created.id}`);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>
            {customer ? `Edit ${customer.name}` : "New customer"}
          </DialogTitle>
          <DialogDescription>
            {customer
              ? "Account and commercial fields. The same record backs Field Service."
              : "One record shared with Field Service. Service points, quotes and contracts hang off it."}
          </DialogDescription>
        </DialogHeader>

        <form
          id={`${id}-form`}
          className="grid max-h-[60vh] gap-5 overflow-y-auto pr-1"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          noValidate
        >
          <section className="grid gap-3">
            <h3 className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
              Account
            </h3>
            <div className="grid grid-cols-[1fr_14rem] gap-3">
              <Field label="Company name" htmlFor={`${id}-name`}>
                <Input
                  id={`${id}-name`}
                  value={form.name}
                  onChange={(e) => set("name", e.target.value)}
                  aria-invalid={Boolean(show("name")) || undefined}
                  autoFocus
                />
                <FieldError message={show("name")} />
              </Field>
              <Field label="Industry" htmlFor={`${id}-industry`}>
                <Input
                  id={`${id}-industry`}
                  value={form.industry}
                  placeholder="e.g. Hotels"
                  onChange={(e) => set("industry", e.target.value)}
                />
              </Field>
            </div>
            <div className="grid grid-cols-4 gap-3">
              <Field label="Segment" htmlFor={`${id}-segment`}>
                <Combobox
                  id={`${id}-segment`}
                  options={SEGMENT_OPTIONS}
                  value={form.segment}
                  onValueChange={(v) => set("segment", v as CustomerSegment)}
                  aria-invalid={Boolean(show("segment")) || undefined}
                />
                <FieldError message={show("segment")} />
              </Field>
              <Field label="Tier" htmlFor={`${id}-tier`}>
                <Combobox
                  id={`${id}-tier`}
                  options={TIER_OPTIONS}
                  value={form.tier}
                  onValueChange={(v) => set("tier", v as CustomerTier)}
                />
              </Field>
              <Field label="Key account manager" htmlFor={`${id}-kam`}>
                <Combobox
                  id={`${id}-kam`}
                  options={KAM_OPTIONS}
                  value={form.kamId}
                  onValueChange={(v) => set("kamId", v)}
                />
              </Field>
              <Field label="Credit controller" htmlFor={`${id}-cc`}>
                <Combobox
                  id={`${id}-cc`}
                  options={CREDIT_OPTIONS}
                  value={form.creditControllerId}
                  onValueChange={(v) => set("creditControllerId", v)}
                  clearable
                />
              </Field>
            </div>
          </section>

          <section className="grid gap-3">
            <h3 className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
              Head office
            </h3>
            <div className="grid grid-cols-[12rem_1fr] gap-3">
              <Field label="Emirate" htmlFor={`${id}-emirate`}>
                <Combobox
                  id={`${id}-emirate`}
                  options={EMIRATE_OPTIONS}
                  value={form.emirate}
                  onValueChange={(v) => set("emirate", v as Emirate)}
                />
              </Field>
              <Field label="Address" htmlFor={`${id}-address`}>
                <Input
                  id={`${id}-address`}
                  value={form.address}
                  onChange={(e) => set("address", e.target.value)}
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field
                label="Phone"
                htmlFor={`${id}-phone`}
                hint="UAE mobile or landline; saved in national form."
              >
                <Input
                  id={`${id}-phone`}
                  type="tel"
                  value={form.phone}
                  placeholder="+971 4 555 0100"
                  onChange={(e) => set("phone", e.target.value)}
                  aria-invalid={Boolean(show("phone")) || undefined}
                />
                <FieldError message={show("phone")} />
              </Field>
              <Field label="Email" htmlFor={`${id}-email`}>
                <Input
                  id={`${id}-email`}
                  type="email"
                  value={form.email}
                  onChange={(e) => set("email", e.target.value)}
                  aria-invalid={Boolean(show("email")) || undefined}
                />
                <FieldError message={show("email")} />
              </Field>
            </div>
          </section>

          <section className="grid gap-3">
            <h3 className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
              Commercial
            </h3>
            <div className="grid grid-cols-4 gap-3">
              <Field label="TRN" htmlFor={`${id}-trn`}>
                <Input
                  id={`${id}-trn`}
                  value={form.trn}
                  className="font-mono"
                  placeholder="15 digits"
                  onChange={(e) => set("trn", e.target.value)}
                />
              </Field>
              <Field label="Trade licence" htmlFor={`${id}-licence`}>
                <Input
                  id={`${id}-licence`}
                  value={form.tradeLicence}
                  className="font-mono"
                  onChange={(e) => set("tradeLicence", e.target.value)}
                />
              </Field>
              <Field label="Payment terms" htmlFor={`${id}-terms`}>
                <Combobox
                  id={`${id}-terms`}
                  options={TERMS_OPTIONS}
                  value={form.paymentTerms}
                  onValueChange={(v) => set("paymentTerms", v)}
                />
              </Field>
              <Field label="Credit limit (AED)" htmlFor={`${id}-credit`}>
                <Input
                  id={`${id}-credit`}
                  type="number"
                  min={0}
                  step={1000}
                  value={form.creditLimit}
                  onChange={(e) => set("creditLimit", e.target.value)}
                  aria-invalid={Boolean(show("creditLimit")) || undefined}
                />
                <FieldError message={show("creditLimit")} />
              </Field>
            </div>
          </section>

          {creating ? (
            <section className="grid gap-3">
              <h3 className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
                Primary contact
              </h3>
              <div className="grid grid-cols-3 gap-3">
                <Field label="Name" htmlFor={`${id}-cname`}>
                  <Input
                    id={`${id}-cname`}
                    value={form.contactName}
                    onChange={(e) => set("contactName", e.target.value)}
                    aria-invalid={Boolean(show("contactName")) || undefined}
                  />
                  <FieldError message={show("contactName")} />
                </Field>
                <Field label="Job title" htmlFor={`${id}-ctitle`}>
                  <Input
                    id={`${id}-ctitle`}
                    value={form.contactTitle}
                    onChange={(e) => set("contactTitle", e.target.value)}
                  />
                </Field>
                <Field label="Role" htmlFor={`${id}-crole`}>
                  <Combobox
                    id={`${id}-crole`}
                    options={ROLE_OPTIONS}
                    value={form.contactRole}
                    onValueChange={(v) => set("contactRole", v as ContactRole)}
                  />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Phone" htmlFor={`${id}-cphone`}>
                  <Input
                    id={`${id}-cphone`}
                    type="tel"
                    value={form.contactPhone}
                    placeholder="+971 50 555 0000"
                    onChange={(e) => set("contactPhone", e.target.value)}
                    aria-invalid={Boolean(show("contactPhone")) || undefined}
                  />
                  <FieldError message={show("contactPhone")} />
                </Field>
                <Field label="Email" htmlFor={`${id}-cemail`}>
                  <Input
                    id={`${id}-cemail`}
                    type="email"
                    value={form.contactEmail}
                    onChange={(e) => set("contactEmail", e.target.value)}
                    aria-invalid={Boolean(show("contactEmail")) || undefined}
                  />
                  <FieldError message={show("contactEmail")} />
                </Field>
              </div>
            </section>
          ) : null}
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form={`${id}-form`}>
            {customer ? "Save account" : "Create customer"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Inline validation message under a control. */
export function FieldError({ message }: { message: string | null }) {
  return message ? <p className="text-destructive text-xs">{message}</p> : null;
}
