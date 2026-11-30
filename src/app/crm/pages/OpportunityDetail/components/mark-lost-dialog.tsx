"use client";

import { CircleX } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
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
import { Textarea } from "@/components/ui/textarea";
import { markOpportunityLost } from "@/features/crm";
import type { Opportunity } from "@/mocks";

/** The one manual stage move; a reason is required (docs/product/crm.md section 3). */
export function MarkLostDialog({
  opp,
  open,
  onOpenChange,
}: {
  opp: Opportunity;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <MarkLostForm opp={opp} onDone={() => onOpenChange(false)} />
      ) : null}
    </Dialog>
  );
}

function MarkLostForm({
  opp,
  onDone,
}: {
  opp: Opportunity;
  onDone: () => void;
}) {
  const id = useId();
  const [reason, setReason] = useState("");
  const ready = reason.trim().length > 0;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!ready) return;
    markOpportunityLost(opp, reason.trim());
    onDone();
    toast.success(`${opp.number} marked lost`, { description: reason.trim() });
  }

  return (
    <DialogContent className="sm:max-w-md">
      <form onSubmit={submit} className="grid gap-4">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CircleX className="size-4" aria-hidden />
            Mark lost
          </DialogTitle>
          <DialogDescription>
            The deal leaves the pipeline at 0% and its next action is cleared.
            This can't be undone here.
          </DialogDescription>
        </DialogHeader>
        <Field label="Reason" htmlFor={`${id}-reason`}>
          <Textarea
            id={`${id}-reason`}
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Price, chose a competitor, project cancelled…"
          />
        </Field>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit" variant="destructive" disabled={!ready}>
            Mark lost
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
