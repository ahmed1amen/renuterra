"use client";

import { useId, useMemo } from "react";
import { Field } from "@/components/shared";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Customer, EntityCode, PaymentTerms, RevenueType } from "@/mocks";
import { ENTITY, optionsOf, PAYMENT_TERMS, REVENUE_TYPE } from "./crm-meta";
import { SALES_USERS } from "./lookups";
import type { QuoteDraft } from "./quote-draft";
import { NumberInput } from "./quote-line-editor";

const ENTITY_OPTIONS = (Object.keys(ENTITY) as EntityCode[]).map((code) => ({
  value: code,
  label: `${code} · ${ENTITY[code]}`,
}));
const OWNER_OPTIONS: ComboboxOption[] = SALES_USERS.map((u) => ({
  value: u.id,
  label: u.name,
}));
const TERMS_OPTIONS = PAYMENT_TERMS.map((t) => ({ value: t, label: t }));
const REVENUE_OPTIONS = optionsOf(REVENUE_TYPE);

type Terms = Pick<
  QuoteDraft,
  | "contactName"
  | "entity"
  | "ownerId"
  | "validUntil"
  | "paymentTerms"
  | "revenueType"
  | "yearlyFee"
  | "notes"
>;

/** Yearly subscription and SER deals carry a fixed yearly fee (section 4). */
export function needsYearlyFee(revenueType: RevenueType) {
  return revenueType === "yearly-subscription" || revenueType === "ser";
}

/**
 * The quote's commercial terms: attention contact, issuing company, owner,
 * valid until, payment terms, revenue type and the yearly fee where it
 * applies (docs/product/crm.md section 4).
 */
export function QuoteTermsFields({
  value,
  onChange,
  customer,
}: {
  value: Terms;
  onChange: (changes: Partial<Terms>) => void;
  /** Its contacts fill the contact picker. */
  customer: Customer | undefined;
}) {
  const id = useId();

  const contactOptions: ComboboxOption[] = useMemo(() => {
    const options = (customer?.contacts ?? []).map((c) => ({
      value: c.name,
      label: c.name,
      description: [c.title, c.isPrimary ? "Primary" : null]
        .filter(Boolean)
        .join(" · "),
    }));
    // A name carried over from the opportunity stays pickable.
    if (
      value.contactName &&
      !options.some((o) => o.value === value.contactName)
    )
      options.unshift({
        value: value.contactName,
        label: value.contactName,
        description: "From the opportunity",
      });
    return options;
  }, [customer, value.contactName]);

  return (
    <div className="grid grid-cols-3 gap-4">
      <Field label="Contact (attention)" htmlFor={`${id}-contact`}>
        <Combobox
          id={`${id}-contact`}
          options={contactOptions}
          value={value.contactName}
          onValueChange={(contactName) => onChange({ contactName })}
          placeholder={customer ? "Pick a contact" : "Pick the customer first"}
          emptyText="No contacts on this customer"
          clearable
        />
      </Field>
      <Field label="Issuing company" htmlFor={`${id}-entity`}>
        <Combobox
          id={`${id}-entity`}
          options={ENTITY_OPTIONS}
          value={value.entity}
          onValueChange={(v) => v && onChange({ entity: v as EntityCode })}
        />
      </Field>
      <Field label="Owner" htmlFor={`${id}-owner`}>
        <Combobox
          id={`${id}-owner`}
          options={OWNER_OPTIONS}
          value={value.ownerId}
          onValueChange={(ownerId) => ownerId && onChange({ ownerId })}
        />
      </Field>
      <Field label="Valid until" htmlFor={`${id}-valid`}>
        <Input
          id={`${id}-valid`}
          type="date"
          value={value.validUntil}
          onChange={(e) => onChange({ validUntil: e.target.value })}
          aria-invalid={!value.validUntil || undefined}
        />
      </Field>
      <Field label="Payment terms" htmlFor={`${id}-terms`}>
        <Combobox
          id={`${id}-terms`}
          options={TERMS_OPTIONS}
          value={value.paymentTerms}
          onValueChange={(v) =>
            v && onChange({ paymentTerms: v as PaymentTerms })
          }
        />
      </Field>
      <Field label="Revenue type" htmlFor={`${id}-revenue`}>
        <Combobox
          id={`${id}-revenue`}
          options={REVENUE_OPTIONS}
          value={value.revenueType}
          onValueChange={(v) => {
            if (!v) return;
            const revenueType = v as RevenueType;
            onChange({
              revenueType,
              yearlyFee: needsYearlyFee(revenueType) ? value.yearlyFee : null,
            });
          }}
        />
      </Field>
      {needsYearlyFee(value.revenueType) ? (
        <Field
          label="Yearly fee (AED)"
          htmlFor={`${id}-fee`}
          hint="Required, above 0."
        >
          <NumberInput
            id={`${id}-fee`}
            value={value.yearlyFee ?? 0}
            onChange={(fee) => onChange({ yearlyFee: fee })}
            aria-invalid={!value.yearlyFee || undefined}
          />
        </Field>
      ) : null}
      <Field
        label="Notes"
        htmlFor={`${id}-notes`}
        className={
          needsYearlyFee(value.revenueType) ? "col-span-2" : "col-span-3"
        }
      >
        <Textarea
          id={`${id}-notes`}
          value={value.notes}
          onChange={(e) => onChange({ notes: e.target.value })}
          rows={2}
          placeholder="Scope, exclusions, anything the customer should read"
        />
      </Field>
    </div>
  );
}
