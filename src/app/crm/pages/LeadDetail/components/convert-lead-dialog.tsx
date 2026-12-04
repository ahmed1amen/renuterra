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
  contactsFromLead,
  convertLead,
  matchCustomerForLead,
  opportunityFromLead,
  servicePointFromLead,
  useCrmCustomers,
} from "@/features/crm";
import { type Lead, MOCK_NOW } from "@/mocks";
import { Fact, RatingBadge, StagePill, UserChip } from "../../../components";
import { formatAed, formatDate } from "../../../utils";

/**
 * Confirms a lead conversion, showing everything it will create: the
 * customer (or the existing one it links to), its contacts, the first site
 * and the opportunity (docs/product/crm.md section 2). Then opens the deal.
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
  const existing = matchCustomerForLead(lead, customers.data ?? []);
  const contacts = contactsFromLead(lead);
  const site = servicePointFromLead(lead, {
    id: "preview",
    name: lead.company.trim(),
  });

  function convert() {
    const { opp, customer, createdCustomer, servicePoint } = convertLead(lead);
    toast.success(`${opp.number} created`, {
      description: createdCustomer
        ? `Customer ${customer.number} created${servicePoint ? ` with site ${servicePoint.number}` : ""}. The lead is marked Converted.`
        : `Linked to ${customer.name}. The lead is marked Converted.`,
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
            One step: the customer, its contacts and first site, and the
            opportunity, all from what is on the lead. Nothing to type again.
          </DialogDescription>
        </DialogHeader>

        <dl className="bg-muted/50 grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg border p-4">
          <div className="col-span-2">
            <Fact label="Opportunity">
              <span className="font-medium">{preview.name}</span>
            </Fact>
          </div>
          <div className="col-span-2">
            <Fact label="Customer">
              {preview.accountName}
              <span className="text-muted-foreground block text-xs">
                {existing
                  ? `Existing customer ${existing.number}: the deal links to it.`
                  : "New customer, created from the lead (account manager, phones, address, payment terms, trade licence)."}
              </span>
            </Fact>
          </div>
          {existing ? null : (
            <>
              <Fact label="Contacts">
                {contacts.length
                  ? contacts.map((c) => (
                      <span key={c.name} className="block">
                        {c.name}
                        <span className="text-muted-foreground text-xs">
                          {c.isPrimary ? " (primary)" : ` (${c.title})`}
                        </span>
                      </span>
                    ))
                  : "-"}
              </Fact>
              <Fact label="First site">
                {site ? (
                  <>
                    {site.name}
                    <span className="text-muted-foreground block text-xs">
                      From the lead's address and map pin
                    </span>
                  </>
                ) : (
                  <span className="text-muted-foreground text-sm">
                    None yet: the lead has no map pin. Add the site from the
                    customer page.
                  </span>
                )}
              </Fact>
            </>
          )}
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
