import type { StatusTone } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import type { CustomerFlag } from "@/mocks";

/** Account flags, shown next to the status pill (same tones as Field Service). */
export const CUSTOMER_FLAG: Record<
  CustomerFlag,
  { label: string; tone: StatusTone }
> = {
  vip: { label: "VIP", tone: "info" },
  new_customer: { label: "New customer", tone: "success" },
  at_risk: { label: "At risk", tone: "warning" },
  do_not_service: { label: "Do not service", tone: "destructive" },
  past_due: { label: "Past due", tone: "warning" },
};

export function CustomerFlags({ flags }: { flags: CustomerFlag[] }) {
  if (!flags.length) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {flags.map((flag) => (
        <Badge key={flag} variant={CUSTOMER_FLAG[flag].tone}>
          {CUSTOMER_FLAG[flag].label}
        </Badge>
      ))}
    </span>
  );
}
