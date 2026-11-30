"use client";

import { UserRoundPen } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { CASE_ASSIGNEES } from "@/app/crm/components";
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
import { updateCase } from "@/features/crm";
import { findUser, type SupportCase } from "@/mocks";

const ROLE_LABEL: Record<string, string> = {
  "customer-service": "Customer service",
  "credit-control": "Credit control",
  sales: "Sales",
};

const OPTIONS: ComboboxOption[] = CASE_ASSIGNEES.map((u) => ({
  value: u.id,
  label: u.name,
  description: u.role ? ROLE_LABEL[u.role] : undefined,
}));

/**
 * Hand the case to someone else. Assigning notifies them
 * (docs/product/crm.md section 7; a toast in the prototype).
 */
export function ReassignCaseDialog({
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
        <ReassignForm
          supportCase={supportCase}
          onDone={() => onOpenChange(false)}
        />
      ) : null}
    </Dialog>
  );
}

function ReassignForm({
  supportCase,
  onDone,
}: {
  supportCase: SupportCase;
  onDone: () => void;
}) {
  const id = useId();
  const [assigneeId, setAssigneeId] = useState(supportCase.assigneeId ?? "");
  const ready = assigneeId !== "" && assigneeId !== supportCase.assigneeId;
  const current = supportCase.assigneeId
    ? findUser(supportCase.assigneeId)
    : undefined;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!ready) return;
    updateCase(supportCase.id, { assigneeId });
    onDone();
    toast.success(
      `${findUser(assigneeId)?.name ?? "Assignee"} has been notified`,
      {
        description: `${supportCase.number} is now theirs.`,
      },
    );
  }

  return (
    <DialogContent className="sm:max-w-md">
      <form onSubmit={submit} className="grid gap-4">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserRoundPen className="size-4" aria-hidden />
            Reassign case
          </DialogTitle>
          <DialogDescription>
            {current
              ? `Currently with ${current.name}.`
              : "Nobody owns this case yet."}{" "}
            The new assignee is notified.
          </DialogDescription>
        </DialogHeader>

        <Field label="Assign to" htmlFor={`${id}-assignee`}>
          <Combobox
            id={`${id}-assignee`}
            options={OPTIONS}
            value={assigneeId}
            placeholder="Select a person…"
            onValueChange={setAssigneeId}
          />
        </Field>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit" disabled={!ready}>
            Reassign
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
