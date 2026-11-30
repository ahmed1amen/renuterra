"use client";

import { Archive, RotateCcw } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { Field } from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { setCustomerPassive } from "@/features/crm";
import type { Customer } from "@/mocks";

const MAX_REASON = 500;

/**
 * Mark passive (reason required) or reactivate. Customers with records are
 * never deleted, only made passive (docs/product/crm.md section 6, Decision).
 */
export function PassiveDialog({
  open,
  onOpenChange,
  customer,
  linked,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer: Customer;
  /** "3 service points, 2 contracts…": what stays attached. */
  linked: string[];
}) {
  const id = useId();
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const passive = customer.status === "passive";
  const missing = reason.trim().length < 3;

  function confirm() {
    if (passive) {
      setCustomerPassive(customer, null);
      toast.success(`${customer.name} is active again`, {
        description: "Back in renewal reminders and revenue.",
      });
      onOpenChange(false);
      return;
    }
    setTried(true);
    if (missing) return;
    setCustomerPassive(customer, reason.trim().slice(0, MAX_REASON));
    toast.success(`${customer.name} marked passive`, {
      description:
        "Left out of renewal reminders and revenue. Nothing was deleted.",
    });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {passive ? `Reactivate ${customer.name}` : "Mark passive"}
          </DialogTitle>
          <DialogDescription>
            {passive
              ? "The account returns to renewal reminders and revenue figures."
              : "Passive accounts stay on file but drop out of renewal reminders and revenue figures. You can reactivate them at any time."}
          </DialogDescription>
        </DialogHeader>

        <Alert>
          <Archive aria-hidden />
          <AlertTitle>Customers are never deleted</AlertTitle>
          <AlertDescription>
            A customer with records is only ever made passive, so its history
            stays intact
            {linked.length ? `: ${linked.join(", ")} stay linked.` : "."}
          </AlertDescription>
        </Alert>

        {passive ? (
          customer.passiveReason ? (
            <div className="bg-muted rounded-md p-3 text-sm">
              <p className="text-muted-foreground mb-0.5 text-xs font-medium">
                Made passive because
              </p>
              {customer.passiveReason}
            </div>
          ) : null
        ) : (
          <Field
            label="Reason"
            htmlFor={`${id}-reason`}
            hint={`${reason.length}/${MAX_REASON}. Managers set this; it shows on the account.`}
          >
            <Textarea
              id={`${id}-reason`}
              value={reason}
              maxLength={MAX_REASON}
              placeholder="e.g. Site closed for renovation until next year"
              onChange={(e) => setReason(e.target.value)}
              aria-invalid={(tried && missing) || undefined}
              autoFocus
            />
            {tried && missing ? (
              <p className="text-destructive text-xs">
                A reason is required to make a customer passive.
              </p>
            ) : null}
          </Field>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant={passive ? "default" : "destructive"}
            onClick={confirm}
          >
            {passive ? (
              <RotateCcw data-icon="inline-start" />
            ) : (
              <Archive data-icon="inline-start" />
            )}
            {passive ? "Reactivate" : "Mark passive"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
