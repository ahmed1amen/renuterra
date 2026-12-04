"use client";

import {
  CircleCheck,
  CopyPlus,
  OctagonX,
  Pencil,
  PenLine,
  RefreshCw,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { toast } from "sonner";
import { formatDate } from "@/app/crm/utils";
import { Field } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  addDays,
  amend,
  canTerminate,
  daysBetween,
  renew,
  renewBlocker,
  setContractStatus,
  TODAY,
  updateContract,
} from "@/features/crm";
import type { Contract, ContractStatus } from "@/mocks";
import { ConfirmDialog } from "./confirm-dialog";
import { EditTermsDialog } from "./edit-terms-dialog";

type Action = "sign" | "activate" | "renew" | "version" | "terminate";

const REASON_MAX = 500;

/**
 * Header actions for a contract (docs/product/crm.md section 5). Each runs
 * from a confirm dialog and ends with a toast. `status` is the status on
 * the mock "now" (`contractStatusOn`), not the stored one.
 */
export function ContractActions({
  contract,
  status,
  all,
}: {
  contract: Contract;
  status: ContractStatus;
  all: Contract[];
}) {
  const router = useRouter();
  const reasonId = useId();
  const [open, setOpen] = useState<Action | null>(null);
  const [reason, setReason] = useState("");
  const [editingTerms, setEditingTerms] = useState(false);

  const close = () => {
    setOpen(null);
    setReason("");
  };
  const lineCount = contract.lines.length;
  const sites = new Set(contract.lines.map((l) => l.servicePointId)).size;
  const blocker = renewBlocker(contract, status, all);
  const original = contract.renewedFromId
    ? all.find((c) => c.id === contract.renewedFromId)
    : undefined;

  // Renewal preview: the day after the end, same duration (section 5).
  const renewStart = addDays(contract.endDate, 1);
  const renewEnd = addDays(
    renewStart,
    daysBetween(contract.startDate, contract.endDate),
  );

  const canSign = status === "draft";
  const canActivate = status === "draft" || status === "signed";
  const showRenew = !["draft", "cancelled", "superseded"].includes(status);
  const canVersion = status === "active";
  const terminable = canTerminate(status);

  function inService(next: "signed" | "active") {
    setContractStatus(contract, next);
    toast.success(
      `${contract.number} ${next === "signed" ? "signed" : "activated"}`,
      {
        description: `Opportunity won. ${lineCount} ${lineCount === 1 ? "line is" : "lines are"} now in service for Field Service to schedule.`,
      },
    );
    close();
  }

  function doRenew() {
    const next = renew(contract);
    toast.success(`Renewal ${next.number} created`, {
      description: `Draft from ${formatDate(next.startDate)} to ${formatDate(next.endDate)}. Sign and activate it to put it into service.`,
    });
    close();
    router.push(`/crm/contracts/${next.id}`);
  }

  function doVersion() {
    const next = amend(contract);
    toast.success(`New version ${next.number} created`, {
      description: `${contract.number} is superseded. Edit the draft, then sign and activate it.`,
    });
    close();
    router.push(`/crm/contracts/${next.id}`);
  }

  function doTerminate() {
    const text = reason.trim();
    setContractStatus(contract, "terminated");
    updateContract(contract.id, {
      notes: [contract.notes, `Terminated on ${formatDate(TODAY)}: ${text}`]
        .filter(Boolean)
        .join("\n"),
    });
    toast.success(`${contract.number} terminated`, {
      description: `Operations has been told to stop service at ${sites} ${sites === 1 ? "service point" : "service points"}.`,
    });
    close();
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {terminable ? (
          <Button
            size="sm"
            variant="destructive"
            onClick={() => setOpen("terminate")}
          >
            <OctagonX data-icon="inline-start" />
            Terminate
          </Button>
        ) : null}
        {canVersion ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setOpen("version")}
          >
            <CopyPlus data-icon="inline-start" />
            New version
          </Button>
        ) : null}
        {showRenew ? (
          blocker ? (
            <Tooltip>
              <TooltipTrigger
                render={
                  // A disabled button gets no pointer events: the wrapper
                  // carries the tooltip.
                  // biome-ignore lint/a11y/noNoninteractiveTabindex: focusable so keyboard users reach the tooltip
                  <span tabIndex={0} className="inline-flex" />
                }
              >
                <Button size="sm" variant="outline" disabled>
                  <RefreshCw data-icon="inline-start" />
                  Renew
                </Button>
              </TooltipTrigger>
              <TooltipContent>{blocker}</TooltipContent>
            </Tooltip>
          ) : (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setOpen("renew")}
            >
              <RefreshCw data-icon="inline-start" />
              Renew
            </Button>
          )
        ) : null}
        {status === "draft" ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setEditingTerms(true)}
          >
            <Pencil data-icon="inline-start" />
            Edit terms
          </Button>
        ) : null}
        {canSign ? (
          <Button
            size="sm"
            variant={canActivate ? "outline" : "default"}
            onClick={() => setOpen("sign")}
          >
            <PenLine data-icon="inline-start" />
            Sign
          </Button>
        ) : null}
        {canActivate ? (
          <Button size="sm" onClick={() => setOpen("activate")}>
            <CircleCheck data-icon="inline-start" />
            Activate
          </Button>
        ) : null}
      </div>

      {editingTerms ? (
        <EditTermsDialog
          contract={contract}
          open
          onOpenChange={setEditingTerms}
        />
      ) : null}

      <ConfirmDialog
        open={open === "sign"}
        onOpenChange={(o) => !o && close()}
        title={`Sign ${contract.number}?`}
        description="Record that the customer has signed."
        confirmLabel="Mark signed"
        onConfirm={() => inService("signed")}
      >
        <InServiceNote lineCount={lineCount} />
      </ConfirmDialog>

      <ConfirmDialog
        open={open === "activate"}
        onOpenChange={(o) => !o && close()}
        title={`Activate ${contract.number}?`}
        description={
          status === "draft"
            ? "Signs and activates the contract in one step."
            : "The contract is signed; activating it starts the service."
        }
        confirmLabel="Activate"
        onConfirm={() => inService("active")}
      >
        <InServiceNote lineCount={lineCount}>
          {original ? (
            <li>
              {original.number}, the contract this renews, becomes expired and
              its lines stop.
            </li>
          ) : null}
          <li>Prices are locked once active; changes need a new version.</li>
        </InServiceNote>
      </ConfirmDialog>

      <ConfirmDialog
        open={open === "renew"}
        onOpenChange={(o) => !o && close()}
        title={`Renew ${contract.number}?`}
        description="Creates a draft renewal and opens it."
        confirmLabel="Create renewal"
        onConfirm={doRenew}
      >
        <ul className="text-muted-foreground list-disc space-y-1 ps-5 text-sm">
          <li>
            Runs {formatDate(renewStart)} to {formatDate(renewEnd)}: the day
            after this one ends, for the same duration.
          </li>
          <li>
            {lineCount === 1
              ? "Copies the line with its prices."
              : `Copies all ${lineCount} lines with their prices.`}
          </li>
          <li>When the renewal is activated, this contract becomes expired.</li>
          {contract.noRenewal ? (
            <li>
              This contract is flagged no renewal. That does not block renewing.
            </li>
          ) : null}
        </ul>
      </ConfirmDialog>

      <ConfirmDialog
        open={open === "version"}
        onOpenChange={(o) => !o && close()}
        title={`New version of ${contract.number}?`}
        description="Prices on an active contract are locked. To change them, make a new version."
        confirmLabel="Create new version"
        onConfirm={doVersion}
      >
        <ul className="text-muted-foreground list-disc space-y-1 ps-5 text-sm">
          <li>
            The new version is a draft copy of every line, including rebate,
            rental and caps.
          </li>
          <li>
            {contract.number} becomes superseded and its lines stop until the
            new version is activated.
          </li>
        </ul>
      </ConfirmDialog>

      <ConfirmDialog
        open={open === "terminate"}
        onOpenChange={(o) => !o && close()}
        title={`Terminate ${contract.number}?`}
        description={`Ends the contract today and takes its ${lineCount} ${lineCount === 1 ? "line" : "lines"} out of service. Operations is told to stop service.`}
        confirmLabel="Terminate"
        destructive
        canConfirm={reason.trim() !== ""}
        onConfirm={doTerminate}
      >
        <Field
          label="Reason"
          htmlFor={reasonId}
          hint={`Required. Saved to the contract notes. ${reason.length}/${REASON_MAX}`}
        >
          <Textarea
            id={reasonId}
            value={reason}
            maxLength={REASON_MAX}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Why is the contract ending early?"
            required
          />
        </Field>
      </ConfirmDialog>
    </>
  );
}

function InServiceNote({
  lineCount,
  children,
}: {
  lineCount: number;
  children?: React.ReactNode;
}) {
  return (
    <ul className="text-muted-foreground list-disc space-y-1 ps-5 text-sm">
      <li>The opportunity is marked won.</li>
      <li>
        {lineCount} {lineCount === 1 ? "line goes" : "lines go"} into service:
        Field Service starts scheduling {lineCount === 1 ? "it" : "them"}.
      </li>
      {children}
    </ul>
  );
}
