"use client";

import { CalendarCheck, CalendarClock } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { Field } from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
  completeNextAction,
  daysBetween,
  TODAY,
  updateOpportunity,
} from "@/features/crm";
import { cn } from "@/lib/utils";
import type { NextActionType, Opportunity } from "@/mocks";
import { NEXT_ACTION, optionsOf } from "../../../components";
import { formatDate, formatDaysFrom } from "../../../utils";

const ACTION_OPTIONS = optionsOf(NEXT_ACTION);

/**
 * The deal's next action. Mark done records the outcome and asks for the next
 * one; not allowed on won or lost deals (docs/product/crm.md section 3).
 */
export function NextActionCard({
  opp,
  locked,
}: {
  opp: Opportunity;
  /** Won or lost: no more actions. */
  locked: boolean;
}) {
  const [open, setOpen] = useState(false);
  const action = opp.nextAction;
  const days = action ? daysBetween(TODAY, action.dueOn) : 0;
  const overdue = Boolean(action) && days < 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Next action</CardTitle>
        <CardDescription>
          {locked
            ? "Closed deals have no next action."
            : "Every open deal carries one dated next step."}
        </CardDescription>
        <CardAction>
          <Button
            size="sm"
            variant="outline"
            disabled={locked}
            onClick={() => setOpen(true)}
          >
            <CalendarCheck data-icon="inline-start" />
            {action ? "Mark done" : "Set next action"}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {action ? (
          <div
            className={cn(
              "flex items-center gap-3 rounded-lg border p-3",
              overdue
                ? "border-destructive/40 bg-destructive-bg"
                : "border-border",
            )}
          >
            <CalendarClock
              className={cn(
                "size-5 shrink-0",
                overdue ? "text-destructive" : "text-muted-foreground",
              )}
              aria-hidden
            />
            <div className="min-w-0">
              <p className="text-sm font-medium">{NEXT_ACTION[action.type]}</p>
              <p
                className={cn(
                  "text-xs",
                  overdue
                    ? "text-destructive font-medium"
                    : "text-muted-foreground",
                )}
              >
                Due {formatDate(action.dueOn)} ({formatDaysFrom(days)})
                {overdue ? ", overdue" : ""}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-muted-foreground text-sm">
            {locked ? "None." : "No next action set."}
          </p>
        )}
      </CardContent>

      <Dialog open={open} onOpenChange={setOpen}>
        {open ? (
          <CompleteActionForm opp={opp} onDone={() => setOpen(false)} />
        ) : null}
      </Dialog>
    </Card>
  );
}

function CompleteActionForm({
  opp,
  onDone,
}: {
  opp: Opportunity;
  onDone: () => void;
}) {
  const id = useId();
  const current = opp.nextAction;
  const [outcome, setOutcome] = useState("");
  const [type, setType] = useState<NextActionType | "">(
    current?.type ?? "call",
  );
  const [dueOn, setDueOn] = useState(addDays(TODAY, 7));
  const afterClose = dueOn > opp.expectedCloseDate;
  // The next step is required; the outcome is recorded when given.
  const ready = type !== "" && dueOn >= TODAY;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!ready) return;
    const next = { type, dueOn };
    if (current) {
      completeNextAction(opp, outcome.trim(), next);
      toast.success(`${NEXT_ACTION[current.type]} done`, {
        description: `Next: ${NEXT_ACTION[type]} on ${formatDate(dueOn)}`,
      });
    } else {
      updateOpportunity(opp.id, { nextAction: next });
      toast.success("Next action set", {
        description: `${NEXT_ACTION[type]} on ${formatDate(dueOn)}`,
      });
    }
    onDone();
  }

  return (
    <DialogContent className="sm:max-w-md">
      <form onSubmit={submit} className="grid gap-4">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarCheck className="size-4" aria-hidden />
            {current ? "Mark done" : "Set next action"}
          </DialogTitle>
          <DialogDescription>
            {current
              ? `${NEXT_ACTION[current.type]}, due ${formatDate(current.dueOn)}. Record how it went and plan the next step.`
              : "Plan the next step for this deal."}
          </DialogDescription>
        </DialogHeader>

        {current ? (
          <Field label="Outcome" htmlFor={`${id}-outcome`}>
            <Textarea
              id={`${id}-outcome`}
              rows={3}
              value={outcome}
              onChange={(e) => setOutcome(e.target.value)}
              placeholder="What happened, what was agreed…"
            />
          </Field>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Next action" htmlFor={`${id}-type`}>
            <Combobox
              id={`${id}-type`}
              options={ACTION_OPTIONS}
              value={type}
              onValueChange={(v) => setType(v as NextActionType)}
            />
          </Field>
          <Field label="Due on" htmlFor={`${id}-due`}>
            <Input
              id={`${id}-due`}
              type="date"
              min={TODAY}
              value={dueOn}
              onChange={(e) => setDueOn(e.target.value)}
              aria-invalid={dueOn < TODAY || undefined}
            />
          </Field>
        </div>

        {afterClose ? (
          <Alert>
            <CalendarClock aria-hidden />
            <AlertTitle>After the expected close</AlertTitle>
            <AlertDescription>
              The deal is expected to close on{" "}
              {formatDate(opp.expectedCloseDate)}. Consider moving the close
              date.
            </AlertDescription>
          </Alert>
        ) : null}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit" disabled={!ready}>
            {current ? "Mark done" : "Set next action"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
