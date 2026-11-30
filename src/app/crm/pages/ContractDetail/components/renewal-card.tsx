"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { toast } from "sonner";
import { UserChip } from "@/app/crm/components";
import { formatDate, formatDaysFrom } from "@/app/crm/utils";
import { Field } from "@/components/shared";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import {
  addDays,
  daysToEnd,
  isInForce,
  renewalOf,
  setNoRenewal,
} from "@/features/crm";
import type { Contract, ContractStatus } from "@/mocks";
import { ConfirmDialog } from "./confirm-dialog";

const REASON_MAX = 500;

/** Statuses where the no-renewal flag still means something. */
const FLAGGABLE: ContractStatus[] = ["draft", "signed", "active", "expired"];

/**
 * Renewal status and the no-renewal flag (docs/product/crm.md section 5):
 * a reason of at most 500 characters; it takes the contract out of renewal
 * reminders but does not block renewing. Unticking clears it.
 */
export function RenewalCard({
  contract,
  status,
  all,
}: {
  contract: Contract;
  status: ContractStatus;
  all: Contract[];
}) {
  const reasonId = useId();
  const [dialog, setDialog] = useState<"set" | "clear" | null>(null);
  const [reason, setReason] = useState("");
  const renewal = renewalOf(contract, all);
  const days = daysToEnd(contract);
  const flagged = Boolean(contract.noRenewal);
  const editable = FLAGGABLE.includes(status);

  const close = () => {
    setDialog(null);
    setReason("");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Renewal</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {renewal ? (
          <p>
            Renewed as{" "}
            <Link
              href={`/crm/contracts/${renewal.id}`}
              className="font-mono font-medium hover:underline"
            >
              {renewal.number}
            </Link>
            .
          </p>
        ) : isInForce(status) ? (
          <p className="text-muted-foreground">
            Ends {formatDaysFrom(days)}. Renewal opens on{" "}
            {formatDate(addDays(contract.endDate, -30))}.
          </p>
        ) : status === "expired" ? (
          <p className="text-muted-foreground">
            Ended {formatDaysFrom(days)}, not renewed yet.
          </p>
        ) : null}

        <label
          htmlFor={`${reasonId}-flag`}
          className="flex items-center gap-2 font-medium"
        >
          <Checkbox
            id={`${reasonId}-flag`}
            checked={flagged}
            disabled={!editable}
            onCheckedChange={(checked) => setDialog(checked ? "set" : "clear")}
          />
          No renewal
        </label>
        {contract.noRenewal ? (
          <div className="bg-muted/50 space-y-1.5 rounded-lg p-3">
            <p className="whitespace-pre-wrap">{contract.noRenewal.reason}</p>
            <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
              <UserChip userId={contract.noRenewal.byId} hideName />
              Flagged {formatDate(contract.noRenewal.at)}
            </p>
          </div>
        ) : (
          <p className="text-muted-foreground text-xs">
            Tick when the customer will not renew. The contract leaves the
            renewal reminders.
          </p>
        )}
      </CardContent>

      <ConfirmDialog
        open={dialog === "set"}
        onOpenChange={(o) => !o && close()}
        title={`Flag ${contract.number} as no renewal?`}
        description="It leaves the renewal reminders. Renewing stays possible."
        confirmLabel="Flag no renewal"
        canConfirm={reason.trim() !== ""}
        onConfirm={() => {
          setNoRenewal(contract, reason.trim());
          toast.success(`${contract.number} flagged no renewal`, {
            description: "Removed from the renewal reminders.",
          });
          close();
        }}
      >
        <Field
          label="Reason"
          htmlFor={reasonId}
          hint={`Required. ${reason.length}/${REASON_MAX}`}
        >
          <Textarea
            id={reasonId}
            value={reason}
            maxLength={REASON_MAX}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Customer is moving to an in-house team."
            required
          />
        </Field>
      </ConfirmDialog>

      <ConfirmDialog
        open={dialog === "clear"}
        onOpenChange={(o) => !o && close()}
        title={`Clear no renewal on ${contract.number}?`}
        description="The reason is removed and the contract comes back into the renewal reminders."
        confirmLabel="Clear flag"
        onConfirm={() => {
          setNoRenewal(contract, null);
          toast.success(`No renewal cleared on ${contract.number}`, {
            description: "Back in the renewal reminders.",
          });
          close();
        }}
      />
    </Card>
  );
}
