"use client";

import { FileSignature } from "lucide-react";
import { useId, useState } from "react";
import { Fact, REVENUE_TYPE } from "@/app/crm/components";
import { formatAed, formatDate } from "@/app/crm/utils";
import { Field } from "@/components/shared";
import { Button } from "@/components/ui/button";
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
  type ContractTerms,
  contractEndDate,
  contractTermsForQuote,
  TODAY,
} from "@/features/crm";
import type { Quote } from "@/mocks";

/**
 * Approved quote to draft contract (docs/product/crm.md section 5). Lines,
 * prices, payment terms, revenue type, owner and notes carry over; the term
 * comes from the lead when the deal came from one, and can be adjusted here.
 */
export function ConvertQuoteDialog({
  quote,
  account,
  value,
  open,
  onOpenChange,
  onConvert,
}: {
  quote: Quote;
  account: string;
  /** The quote's total, which becomes the contract value. */
  value: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConvert: (terms: ContractTerms) => void;
}) {
  const id = useId();
  const [suggested] = useState(() => contractTermsForQuote(quote));
  const [startDate, setStartDate] = useState(suggested.startDate);
  const [months, setMonths] = useState(String(suggested.months));

  const monthsValue = Math.round(Number(months));
  const valid = Boolean(startDate) && monthsValue >= 1 && monthsValue <= 120;
  const terms = { startDate, months: valid ? monthsValue : 12 };
  const fromLead =
    suggested.startDate !== TODAY || suggested.months !== 12
      ? "Taken from the lead."
      : "No start or length on the lead: today, for 12 months.";
  const capped = quote.revenueType === "yearly-subscription";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Convert {quote.number} to a contract</DialogTitle>
          <DialogDescription>
            Everything on the quote carries over, so nothing is typed again.
            Check the term, then convert. The quote becomes converted.
          </DialogDescription>
        </DialogHeader>

        <dl className="bg-muted/50 grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg border p-4">
          <Fact label="Customer">{account}</Fact>
          <Fact label="Value">
            <span className="font-mono tabular-nums">{formatAed(value)}</span>
            <span className="text-muted-foreground block text-xs">
              {REVENUE_TYPE[quote.revenueType].label}
            </span>
          </Fact>
          <Fact label="Lines">
            {quote.lines.length} line{quote.lines.length === 1 ? "" : "s"}
            {capped ? (
              <span className="text-muted-foreground block text-xs">
                With yearly caps from the planned quantities
              </span>
            ) : null}
          </Fact>
          <Fact label="Payment terms">{quote.paymentTerms}</Fact>
          {quote.notes ? (
            <div className="col-span-2">
              <Fact label="Notes">
                <span className="line-clamp-2">{quote.notes}</span>
              </Fact>
            </div>
          ) : null}
        </dl>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Start date" htmlFor={`${id}-start`} hint={fromLead}>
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

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={!valid} onClick={() => onConvert(terms)}>
            <FileSignature data-icon="inline-start" />
            Convert to contract
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
