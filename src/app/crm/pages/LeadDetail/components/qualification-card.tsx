import { Mail, Phone } from "lucide-react";
import { StreamTag } from "@/components/shared";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { Lead } from "@/mocks";
import { Fact, LEVEL, RatingBadge } from "../../../components";
import { formatAed } from "../../../utils";

const dash = <span className="text-muted-foreground">-</span>;

/** What we know about the prospect: contact, company and fit. */
export function QualificationCard({ lead }: { lead: Lead }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Qualification</CardTitle>
        <CardDescription>
          {lead.interest || "No interest recorded yet."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <dl className="grid grid-cols-3 gap-x-6 gap-y-4">
          <Fact label="Contact">
            {`${lead.firstName} ${lead.lastName}`.trim()}
            {lead.title ? (
              <span className="text-muted-foreground block text-xs">
                {lead.title}
              </span>
            ) : null}
          </Fact>
          <Fact label="Email">
            {lead.email ? (
              <a
                href={`mailto:${lead.email}`}
                className="text-info inline-flex max-w-full items-center gap-1.5 hover:underline"
              >
                <Mail className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">{lead.email}</span>
              </a>
            ) : (
              dash
            )}
          </Fact>
          <Fact label="Phone">
            {lead.phone ? (
              <a
                href={`tel:${lead.phone.replace(/\s/g, "")}`}
                className="text-info inline-flex items-center gap-1.5 hover:underline"
              >
                <Phone className="size-3.5 shrink-0" aria-hidden />
                {lead.phone}
              </a>
            ) : (
              dash
            )}
          </Fact>
          <Fact label="Company">
            {lead.company || dash}
            {lead.industry ? (
              <span className="text-muted-foreground block text-xs">
                {lead.industry}
              </span>
            ) : null}
          </Fact>
          <Fact label="Location">
            {[lead.area, lead.emirate].filter(Boolean).join(", ")}
          </Fact>
          <Fact label="Company size">
            {lead.companySize ? `${lead.companySize} employees` : dash}
          </Fact>
          <Fact label="Rating">
            <RatingBadge rating={lead.rating} />
          </Fact>
          <Fact label="Budget">{lead.budget ? LEVEL[lead.budget] : dash}</Fact>
          <Fact label="Urgency">
            {lead.urgency ? LEVEL[lead.urgency] : dash}
          </Fact>
          <Fact label="Estimated value">
            {lead.estimatedValue !== null ? (
              <>
                <span className="font-mono tabular-nums">
                  {formatAed(lead.estimatedValue)}
                </span>
                <span className="text-muted-foreground"> / year</span>
              </>
            ) : (
              dash
            )}
          </Fact>
          <div className="col-span-2">
            <Fact label="Waste streams">
              {lead.streams.length ? (
                <span className="flex flex-wrap gap-1.5 pt-0.5">
                  {lead.streams.map((s) => (
                    <StreamTag key={s} stream={s} />
                  ))}
                </span>
              ) : (
                dash
              )}
            </Fact>
          </div>
        </dl>
        {lead.notes ? (
          <div className="bg-muted/50 rounded-lg p-3">
            <p className="text-muted-foreground text-xs">Notes</p>
            <p className="text-sm whitespace-pre-line">{lead.notes}</p>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
