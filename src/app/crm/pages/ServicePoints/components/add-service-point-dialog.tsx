"use client";

import { useRouter } from "next/navigation";
import { useId, useMemo, useState } from "react";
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
import type { Customer } from "@/mocks";

/**
 * A service point always belongs to a customer: pick the account, then add
 * the site on its Service points tab, where the name and pin checks live.
 */
export function AddServicePointDialog({
  customers,
  onOpenChange,
}: {
  customers: Customer[];
  onOpenChange: (open: boolean) => void;
}) {
  const id = useId();
  const router = useRouter();
  const [customerId, setCustomerId] = useState("");

  const options = useMemo<ComboboxOption[]>(
    () =>
      [...customers]
        .sort(
          (a, b) =>
            Number(b.status === "active") - Number(a.status === "active") ||
            a.name.localeCompare(b.name),
        )
        .map((c) => ({
          value: c.id,
          label: c.name,
          description: `${c.number} · ${c.emirate}`,
          group: c.status === "active" ? "Active" : "Passive",
        })),
    [customers],
  );

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add service point</DialogTitle>
          <DialogDescription>
            Choose the customer the site belongs to. You add it on their Service
            points tab, with its map pin.
          </DialogDescription>
        </DialogHeader>
        <form
          id={`${id}-form`}
          onSubmit={(e) => {
            e.preventDefault();
            if (!customerId) return;
            router.push(`/crm/customers/${customerId}?tab=service-points`);
          }}
        >
          <Field label="Customer" htmlFor={`${id}-customer`}>
            <Combobox
              id={`${id}-customer`}
              options={options}
              value={customerId}
              onValueChange={(v) => setCustomerId(v ?? "")}
              placeholder="Choose a customer"
              searchPlaceholder="Search customers…"
            />
          </Field>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form={`${id}-form`} disabled={!customerId}>
            Continue
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
