import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { leadScore } from "@/features/crm";
import type { Lead } from "@/mocks";
import { Fact, LEAD_SOURCE, LEVEL, UserChip } from "../../../components";
import { formatDate, formatDateTime, formatRelative } from "../../../utils";

/** Score inputs with everything blanked, so one factor can be scored alone. */
const NOTHING = {
  budget: null,
  urgency: null,
  companySize: null,
  phone: "",
  email: "",
} as const;

/**
 * How `leadScore` got to its number (docs/product/crm.md section 2). Each
 * row scores one factor on its own through `leadScore`, so the points always
 * match the rule.
 */
function scoreParts(lead: Lead) {
  return [
    {
      label: `Budget ${lead.budget ? LEVEL[lead.budget].toLowerCase() : "not known"}`,
      points: leadScore({ ...NOTHING, budget: lead.budget }),
    },
    {
      label: `Urgency ${lead.urgency ? LEVEL[lead.urgency].toLowerCase() : "not known"}`,
      points: leadScore({ ...NOTHING, urgency: lead.urgency }),
    },
    {
      label: `Company size ${lead.companySize ?? "not known"}`,
      points: leadScore({ ...NOTHING, companySize: lead.companySize }),
    },
    {
      label:
        lead.phone.trim() && lead.email.trim()
          ? "Phone and email given"
          : "Phone and email not both given",
      points: leadScore({ ...NOTHING, phone: lead.phone, email: lead.email }),
    },
  ];
}

/** Sidebar facts: owner, dates, source, campaign or batch, and the score. */
export function LeadFacts({ lead }: { lead: Lead }) {
  const computed = leadScore(lead);
  const manual = lead.score !== computed;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Details</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <dl className="space-y-3">
          <Fact label="Owner">
            <UserChip userId={lead.ownerId} />
          </Fact>
          <Fact label="Created">{formatDate(lead.createdAt)}</Fact>
          <Fact label="Last activity">
            <span title={formatDateTime(lead.lastActivityAt)}>
              {formatRelative(lead.lastActivityAt)}
            </span>
            <span className="text-muted-foreground">
              {" "}
              · {formatDate(lead.lastActivityAt)}
            </span>
          </Fact>
          <Fact label="Source">{LEAD_SOURCE[lead.source]}</Fact>
          <Fact label="Campaign or batch">
            {lead.campaign || lead.batchCode ? (
              <span className="flex flex-col gap-1">
                {lead.campaign ? <span>{lead.campaign}</span> : null}
                {lead.batchCode ? (
                  <span className="border-border text-muted-foreground w-fit rounded border px-1.5 font-mono text-xs">
                    {lead.batchCode}
                  </span>
                ) : null}
              </span>
            ) : (
              <span className="text-muted-foreground">-</span>
            )}
          </Fact>
        </dl>

        <Separator />

        <div className="space-y-2">
          <div className="flex items-baseline justify-between">
            <p className="text-muted-foreground text-xs">Score</p>
            <p className="font-mono text-lg font-bold tabular-nums">
              {lead.score}
              <span className="text-muted-foreground text-xs font-normal">
                {" "}
                / 100
              </span>
            </p>
          </div>
          <ul className="space-y-1 text-sm">
            {scoreParts(lead).map((part) => (
              <li key={part.label} className="flex justify-between gap-3">
                <span className="text-muted-foreground">{part.label}</span>
                <span className="font-mono tabular-nums">+{part.points}</span>
              </li>
            ))}
            <li className="flex justify-between gap-3 border-t pt-1 font-medium">
              <span>{manual ? "Rules give" : "Total"}</span>
              <span className="font-mono tabular-nums">{computed}</span>
            </li>
          </ul>
          {manual ? (
            <p className="text-muted-foreground text-xs">
              The score of {lead.score} was entered by hand, so it overrides the
              rules.
            </p>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
