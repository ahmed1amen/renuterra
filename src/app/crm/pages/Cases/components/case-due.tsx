import { AlarmClock } from "lucide-react";
import { formatSpan } from "@/app/crm/components";
import { formatDateTime } from "@/app/crm/utils";
import { caseDueAt, isActiveCase, isCaseOverdue } from "@/features/crm";
import { MOCK_NOW, type SupportCase } from "@/mocks";

/**
 * The due column: overdue in red, otherwise how long is left on the
 * response target (docs/product/crm.md section 7). Done cases say whether
 * they met it.
 */
export function CaseDue({ supportCase }: { supportCase: SupportCase }) {
  const due = caseDueAt(supportCase);
  if (!isActiveCase(supportCase)) {
    const met = !supportCase.resolvedAt || supportCase.resolvedAt <= due;
    return (
      <span className="text-muted-foreground text-sm">
        {met ? "Within target" : "Missed target"}
      </span>
    );
  }
  if (isCaseOverdue(supportCase)) {
    return (
      <span
        className="text-destructive inline-flex items-center gap-1 text-sm font-medium"
        title={`Was due ${formatDateTime(due)}`}
      >
        <AlarmClock className="size-3.5" aria-hidden />
        Overdue {formatSpan(Date.parse(MOCK_NOW) - Date.parse(due))}
      </span>
    );
  }
  return (
    <span className="text-sm" title={`Due ${formatDateTime(due)}`}>
      Due in {formatSpan(Date.parse(due) - Date.parse(MOCK_NOW))}
    </span>
  );
}
