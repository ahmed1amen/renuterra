"use client";

import { ArrowRightLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  convertLead,
  opportunityFromLead,
  useCrmCustomers,
} from "@/features/crm";
import { type Lead, MOCK_NOW } from "@/mocks";
import { Fact, RatingBadge, StagePill, UserChip } from "../../../components";
import { formatAed, formatDate } from "../../../utils";

/**
 * Confirms a lead to opportunity conversion, showing the opportunity it will
 * create (docs/product/crm.md section 2), then opens it.
 */
export function ConvertLeadDialog({
  lead,
  open,
  onOpenChange,
}: {
  lead: Lead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const customers = useCrmCustomers();

  // The same builder `convertLead` uses, so the preview can't drift from it.
  const preview = useMemo(
    () =>
      opportunityFromLead(
        lead,
        customers.data ?? [],
        { id: "preview", number: "" },
        MOCK_NOW,
      ),
    [lead, customers.data],
  );

  function convert() {
    const opp = convertLead(lead);
    toast.success(`${opp.number} created`, {
      description: `${opp.name}. The lead is now Qualified and marked Converted.`,
    });
    onOpenChange(false);
    router.push(`/crm/opportunities/${opp.id}`);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Convert to opportunity</DialogTitle>
          <DialogDescription>
            The lead stays in the list, marked Converted, and links to the new
            opportunity.
          </DialogDescription>
        </DialogHeader>

        <dl className="bg-muted/50 grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg border p-4">
          <div className="col-span-2">
            <Fact label="Opportunity">
              <span className="font-medium">{preview.name}</span>
            </Fact>
          </div>
          <Fact label="Account">
            {preview.customerId ? (
              <>
                {preview.accountName}
                <span className="text-muted-foreground block text-xs">
                  Existing customer
                </span>
              </>
            ) : (
              <>
                {preview.accountName}
                <span className="text-muted-foreground block text-xs">
                  New prospect, no customer yet
                </span>
              </>
            )}
          </Fact>
          <Fact label="Stage">
            <StagePill stage={preview.stage} />
            <span className="text-muted-foreground ms-1.5 text-xs">
              {preview.probability}% probability
            </span>
          </Fact>
          <Fact label="Value">
            {preview.value ? formatAed(preview.value) : "-"}
          </Fact>
          <Fact label="Expected close">
            {formatDate(preview.expectedCloseDate)}
          </Fact>
          <Fact label="Owner">
            <UserChip userId={preview.ownerId} />
          </Fact>
          <Fact label="Rating">
            <RatingBadge rating={preview.rating} />
          </Fact>
        </dl>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={convert} disabled={customers.isPending}>
            <ArrowRightLeft data-icon="inline-start" />
            Convert
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
