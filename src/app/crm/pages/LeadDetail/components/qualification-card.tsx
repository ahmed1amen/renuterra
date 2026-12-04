import {
  Globe,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Smartphone,
} from "lucide-react";
import { OsmMap, StreamTag } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { complianceRequired, daysBetween, TODAY } from "@/features/crm";
import type { Lead } from "@/mocks";
import {
  COMPLIANCE,
  Fact,
  FREQUENCY,
  LEVEL,
  NEXT_ACTION,
  PREFERRED_CONTACT,
  RatingBadge,
} from "../../../components";
import { formatAed, formatDate, formatDaysFrom } from "../../../utils";

const dash = <span className="text-muted-foreground">-</span>;

/** `tel:` / WhatsApp links want digits only. */
const digits = (phone: string) => phone.replace(/[^\d+]/g, "");

function PhoneLink({
  phone,
  icon: Icon,
  href,
}: {
  phone: string | null;
  icon: typeof Phone;
  href?: string;
}) {
  if (!phone) return dash;
  return (
    <a
      href={href ?? `tel:${digits(phone)}`}
      target={href ? "_blank" : undefined}
      rel={href ? "noreferrer" : undefined}
      className="text-info inline-flex items-center gap-1.5 hover:underline"
    >
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {phone}
    </a>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <h3 className="text-muted-foreground border-b pb-1.5 text-xs font-semibold tracking-wide uppercase">
        {title}
      </h3>
      {children}
    </section>
  );
}

/**
 * What we know about the prospect (docs/product/crm.md section 2): contact,
 * company and site, service needs, and the follow-up the deal hangs on.
 */
export function QualificationCard({ lead }: { lead: Lead }) {
  const pinned = lead.lat !== null && lead.lng !== null;
  const actionDays = lead.nextAction
    ? daysBetween(TODAY, lead.nextAction.dueOn)
    : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{lead.topic || "Qualification"}</CardTitle>
        <CardDescription>
          {lead.interest || "No interest recorded yet."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <Section title="Contact">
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
            <Fact label="Preferred contact">
              <Badge variant="info">
                {PREFERRED_CONTACT[lead.preferredContact]}
              </Badge>
            </Fact>
            <Fact label="Business phone">
              <PhoneLink phone={lead.phone || null} icon={Phone} />
            </Fact>
            <Fact label="Mobile">
              <PhoneLink phone={lead.mobile} icon={Smartphone} />
            </Fact>
            <Fact label="WhatsApp">
              <PhoneLink
                phone={lead.whatsapp}
                icon={MessageCircle}
                href={
                  lead.whatsapp
                    ? `https://wa.me/${digits(lead.whatsapp).replace("+", "")}`
                    : undefined
                }
              />
            </Fact>
          </dl>
        </Section>

        <Section title="Company and site">
          <dl className="grid grid-cols-3 gap-x-6 gap-y-4">
            <Fact label="Company">
              {lead.company || dash}
              {lead.industry ? (
                <span className="text-muted-foreground block text-xs">
                  {lead.industry}
                </span>
              ) : null}
            </Fact>
            <Fact label="Website">
              {lead.website ? (
                <a
                  href={
                    lead.website.startsWith("http")
                      ? lead.website
                      : `https://${lead.website}`
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="text-info inline-flex items-center gap-1.5 hover:underline"
                >
                  <Globe className="size-3.5 shrink-0" aria-hidden />
                  {lead.website}
                </a>
              ) : (
                dash
              )}
            </Fact>
            <Fact label="Trade licence">
              {lead.tradeLicence ? (
                <span className="font-mono text-xs">{lead.tradeLicence}</span>
              ) : (
                dash
              )}
            </Fact>
            <Fact label="Company size">
              {lead.companySize ? `${lead.companySize} employees` : dash}
            </Fact>
            <Fact label="Number of sites">{lead.siteCount ?? dash}</Fact>
            <Fact label="On-site contact">
              {lead.onsiteContactName ? (
                <>
                  {lead.onsiteContactName}
                  {lead.onsiteContactPhone ? (
                    <span className="block text-xs">
                      <PhoneLink phone={lead.onsiteContactPhone} icon={Phone} />
                    </span>
                  ) : null}
                </>
              ) : (
                dash
              )}
            </Fact>
            <div className="col-span-3">
              <Fact label="Address">
                {lead.address || dash}
                {lead.area || lead.emirate ? (
                  <span className="text-muted-foreground block text-xs">
                    {[lead.area, lead.emirate].filter(Boolean).join(", ")}
                  </span>
                ) : null}
              </Fact>
            </div>
          </dl>
          {pinned ? (
            <OsmMap
              center={{ lat: lead.lat ?? 0, lng: lead.lng ?? 0 }}
              zoom={14}
              className="h-48 overflow-hidden rounded-lg border"
            >
              {({ toScreen }) => {
                const at = toScreen({ lat: lead.lat ?? 0, lng: lead.lng ?? 0 });
                return (
                  <span
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-full"
                    style={{ left: at.x, top: at.y }}
                  >
                    <MapPin
                      aria-label={`${lead.company} site`}
                      className="fill-primary text-foreground size-8 drop-shadow-sm"
                    />
                  </span>
                );
              }}
            </OsmMap>
          ) : (
            <p className="text-muted-foreground text-xs">
              No map pin yet. Edit the lead to drop one.
            </p>
          )}
        </Section>

        <Section title="Service needs">
          <dl className="grid grid-cols-3 gap-x-6 gap-y-4">
            <div className="col-span-3">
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
            <Fact label="Frequency">
              {lead.frequency ? FREQUENCY[lead.frequency] : dash}
            </Fact>
            <Fact label="Estimated volume">{lead.estimatedVolume || dash}</Fact>
            <Fact label="Expected start">
              {lead.expectedStartDate
                ? formatDate(lead.expectedStartDate)
                : dash}
            </Fact>
            {complianceRequired(lead) || lead.compliance.length ? (
              <div className="col-span-3">
                <Fact label="Required compliance">
                  {lead.compliance.length ? (
                    <span className="flex flex-wrap gap-1.5 pt-0.5">
                      {lead.compliance.map((c) => (
                        <Badge key={c} variant="warning">
                          {COMPLIANCE[c]}
                        </Badge>
                      ))}
                    </span>
                  ) : (
                    <span className="text-destructive text-sm">
                      Hazardous waste in scope but no compliance recorded.
                    </span>
                  )}
                </Fact>
              </div>
            ) : null}
          </dl>
        </Section>

        <Section title="Qualification and follow-up">
          <dl className="grid grid-cols-3 gap-x-6 gap-y-4">
            <Fact label="Rating">
              <RatingBadge rating={lead.rating} />
            </Fact>
            <Fact label="Budget">
              {lead.budget ? LEVEL[lead.budget] : dash}
            </Fact>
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
            <Fact label="Contract length">
              {lead.contractMonths ? `${lead.contractMonths} months` : dash}
            </Fact>
            <Fact label="Payment terms">{lead.paymentTerms ?? dash}</Fact>
            <Fact label="Next action">
              {lead.nextAction && actionDays !== null ? (
                <>
                  {NEXT_ACTION[lead.nextAction.type]}
                  <span
                    className={
                      actionDays < 0
                        ? "text-destructive block text-xs"
                        : "text-muted-foreground block text-xs"
                    }
                  >
                    {formatDate(lead.nextAction.dueOn)},{" "}
                    {formatDaysFrom(actionDays)}
                  </span>
                </>
              ) : (
                dash
              )}
            </Fact>
            <Fact label="Expected close">
              {lead.expectedCloseDate
                ? formatDate(lead.expectedCloseDate)
                : dash}
            </Fact>
          </dl>
        </Section>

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
