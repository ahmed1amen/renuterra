"use client";

import { CircleCheck } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { formatSpan } from "@/app/crm/components";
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
import { setCaseStatus } from "@/features/crm";
import { MOCK_NOW, type SupportCase } from "@/mocks";

/**
 * Resolving asks for resolution notes (docs/product/crm.md section 7): what
 * was done, so the next person reading the case knows how it ended.
 */
export function ResolveCaseDialog({
  supportCase,
  open,
  onOpenChange,
}: {
  supportCase: SupportCase;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => onOpenChange(next)}>
      {open ? (
        <ResolveForm
          supportCase={supportCase}
          onDone={() => onOpenChange(false)}
        />
      ) : null}
    </Dialog>
  );
}

function ResolveForm({
  supportCase,
  onDone,
}: {
  supportCase: SupportCase;
  onDone: () => void;
}) {
  const id = useId();
  const [notes, setNotes] = useState(supportCase.resolutionNotes);
  const ready = notes.trim() !== "";

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!ready) return;
    setCaseStatus(supportCase, "resolved", notes.trim());
    onDone();
    toast.success(`${supportCase.number} resolved`, {
      description: `Resolved in ${formatSpan(
        Date.parse(MOCK_NOW) - Date.parse(supportCase.createdAt),
      )}.`,
    });
  }

  return (
    <DialogContent className="sm:max-w-md">
      <form onSubmit={submit} className="grid gap-4">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CircleCheck className="size-4" aria-hidden />
            Resolve case
          </DialogTitle>
          <DialogDescription>
            {supportCase.number}: {supportCase.subject}
          </DialogDescription>
        </DialogHeader>

        <Field
          label="Resolution notes"
          htmlFor={`${id}-notes`}
          hint="Required. What was done and what the customer was told."
        >
          <Textarea
            id={`${id}-notes`}
            rows={4}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Extra collection sent on Saturday; customer confirmed the bins are clear."
            required
            autoFocus
          />
        </Field>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit" disabled={!ready}>
            Resolve case
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
