"use client";

import { useId, useState } from "react";
import { toast } from "sonner";
import { PAYMENT_TERMS } from "@/app/crm/components";
import { formatDate } from "@/app/crm/utils";
import { Field } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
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
  addDays,
  contractEndDate,
  daysBetween,
  updateContractTerms,
} from "@/features/crm";
import type { Contract, PaymentTerms } from "@/mocks";

const TERMS_OPTIONS = PAYMENT_TERMS.map((t) => ({ value: t, label: t }));

/** Whole months a draft runs, from its start and end dates. */
function monthsOf(contract: Contract) {
  const days = daysBetween(contract.startDate, addDays(contract.endDate, 1));
  return Math.max(1, Math.round(days / 30.44));
}

/**
 * A draft contract's term, payment terms and notes, adjustable until it is
 * signed (docs/product/crm.md section 5). Prices change through a new quote
 * or a new version, not here.
 */
export function EditTermsDialog({
  contract,
  open,
  onOpenChange,
}: {
  contract: Contract;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const id = useId();
  const [startDate, setStartDate] = useState(contract.startDate);
  const [months, setMonths] = useState(String(monthsOf(contract)));
  const [paymentTerms, setPaymentTerms] = useState<PaymentTerms>(
    contract.paymentTerms,
  );
  const [notes, setNotes] = useState(contract.notes);

  const monthsValue = Math.round(Number(months));
  const valid = Boolean(startDate) && monthsValue >= 1 && monthsValue <= 120;
  const terms = { startDate, months: valid ? monthsValue : 12 };

  function save() {
    if (!valid) return;
    updateContractTerms(contract, { terms, paymentTerms, notes: notes.trim() });
    toast.success(`${contract.number} updated`, {
      description: `${formatDate(startDate)} to ${formatDate(contractEndDate(terms))}, ${paymentTerms}.`,
    });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit terms of {contract.number}</DialogTitle>
          <DialogDescription>
            Until it is signed. Lines and prices come from the quote; change
            them with a new quote or, once active, a new version.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start date" htmlFor={`${id}-start`}>
              <Input
                id={`${id}-start`}
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                aria-invalid={!startDate || undefined}
              />
            </Field>
            <Field
              label="Length"
              htmlFor={`${id}-months`}
              hint={
                valid
                  ? `Months. Ends ${formatDate(contractEndDate(terms))}.`
                  : "Months, 1 to 120."
              }
            >
              <Input
                id={`${id}-months`}
                type="number"
                min={1}
                max={120}
                inputMode="numeric"
                value={months}
                onChange={(e) => setMonths(e.target.value)}
                aria-invalid={!valid || undefined}
              />
            </Field>
          </div>
          <Field label="Payment terms" htmlFor={`${id}-terms`}>
            <Combobox
              id={`${id}-terms`}
              options={TERMS_OPTIONS}
              value={paymentTerms}
              onValueChange={(v) => v && setPaymentTerms(v as PaymentTerms)}
            />
          </Field>
          <Field label="Notes" htmlFor={`${id}-notes`}>
            <Textarea
              id={`${id}-notes`}
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={!valid} onClick={save}>
            Save terms
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
