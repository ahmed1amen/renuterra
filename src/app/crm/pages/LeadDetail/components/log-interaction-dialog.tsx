"use client";

import { useId, useState } from "react";
import { toast } from "sonner";
import { ChoiceChips, Field } from "@/components/shared";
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
import { Textarea } from "@/components/ui/textarea";
import { addDays, logInteraction, TODAY } from "@/features/crm";
import type { LeadInteractionType } from "@/mocks";
import { INTERACTION_TYPE } from "../../../components";
import { formatDate } from "../../../utils";

const TYPE_CHIPS = (Object.keys(INTERACTION_TYPE) as LeadInteractionType[]).map(
  (id) => ({ id, label: INTERACTION_TYPE[id] }),
);

/**
 * Log a note, call, email, meeting, site visit or next action on a lead
 * (docs/product/crm.md section 2). Summary is required; the next action is
 * optional but needs a date when given. Mount with a `key` to reset.
 */
export function LogInteractionDialog({
  leadId,
  leadName,
  open,
  onOpenChange,
}: {
  leadId: string;
  leadName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const id = useId();
  const [type, setType] = useState<LeadInteractionType>("call");
  const [summary, setSummary] = useState("");
  const [details, setDetails] = useState("");
  const [nextAction, setNextAction] = useState("");
  const [nextActionDate, setNextActionDate] = useState(addDays(TODAY, 2));
  const [tried, setTried] = useState(false);

  const actionRequired = type === "next-action";
  const hasAction = nextAction.trim() !== "";
  const problems = [
    !summary.trim() && "a summary",
    actionRequired && !hasAction && "the next action",
    hasAction && !nextActionDate && "a date for the next action",
  ].filter(Boolean) as string[];

  function save() {
    setTried(true);
    if (problems.length) return;
    logInteraction({
      leadId,
      type,
      summary: summary.trim(),
      details: details.trim() || undefined,
      nextAction: hasAction ? nextAction.trim() : undefined,
      nextActionDate: hasAction ? nextActionDate : undefined,
    });
    toast.success(`${INTERACTION_TYPE[type]} logged`, {
      description: hasAction
        ? `Next: ${nextAction.trim()}, ${formatDate(nextActionDate)}.`
        : leadName,
    });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Log interaction</DialogTitle>
          <DialogDescription>
            Record what happened with {leadName}. It also counts as the lead's
            last activity.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <Field label="Type">
            <ChoiceChips
              label="Interaction type"
              options={TYPE_CHIPS}
              value={type}
              onChange={setType}
            />
          </Field>
          <Field label="Summary" htmlFor={`${id}-summary`}>
            <Input
              id={`${id}-summary`}
              value={summary}
              placeholder="e.g. Intro call, they want a quote for food waste"
              aria-invalid={(tried && !summary.trim()) || undefined}
              onChange={(e) => setSummary(e.target.value)}
              autoFocus
            />
          </Field>
          <Field label="Details" htmlFor={`${id}-details`}>
            <Textarea
              id={`${id}-details`}
              value={details}
              rows={3}
              placeholder="Optional"
              onChange={(e) => setDetails(e.target.value)}
            />
          </Field>
          <div className="grid grid-cols-[1fr_11rem] gap-3">
            <Field
              label={actionRequired ? "Next action" : "Next action (optional)"}
              htmlFor={`${id}-next`}
            >
              <Input
                id={`${id}-next`}
                value={nextAction}
                placeholder="e.g. Send sample contract"
                aria-invalid={
                  (tried && actionRequired && !hasAction) || undefined
                }
                onChange={(e) => setNextAction(e.target.value)}
              />
            </Field>
            <Field label="Due" htmlFor={`${id}-due`}>
              <Input
                id={`${id}-due`}
                type="date"
                value={nextActionDate}
                min={TODAY}
                disabled={!hasAction}
                aria-invalid={
                  (tried && hasAction && !nextActionDate) || undefined
                }
                onChange={(e) => setNextActionDate(e.target.value)}
              />
            </Field>
          </div>
        </div>

        <DialogFooter className="items-center">
          {tried && problems.length ? (
            <p className="text-destructive me-auto text-xs">
              Add {problems.join(" and ")}.
            </p>
          ) : null}
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save}>Log interaction</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
