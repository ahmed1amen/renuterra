/**
 * Lead and opportunity rules (docs/product/crm.md sections 2 and 3): lead
 * score, duplicates, conversion, the derived opportunity stage, deal value
 * and the flags the pipeline screens show.
 */
import type {
  CompanySize,
  Contract,
  Customer,
  Lead,
  LeadCompliance,
  Level,
  Opportunity,
  OpportunityStage,
  Quote,
  QuoteStatus,
} from "@/mocks";
import { addDays, daysBetween, TODAY } from "./dates";

export const STAGE_ORDER: OpportunityStage[] = [
  "new",
  "qualified",
  "quoting",
  "negotiation",
  "won",
  "lost",
];

export const OPEN_STAGES: OpportunityStage[] = [
  "new",
  "qualified",
  "quoting",
  "negotiation",
];

export const STAGE_PROBABILITY: Record<OpportunityStage, number> = {
  new: 10,
  qualified: 30,
  quoting: 50,
  negotiation: 70,
  won: 100,
  lost: 0,
};

export function isClosedStage(stage: OpportunityStage) {
  return stage === "won" || stage === "lost";
}

/** Probability after a stage change: the stage's default unless the current one is higher. */
export function probabilityFor(stage: OpportunityStage, current: number) {
  if (isClosedStage(stage)) return STAGE_PROBABILITY[stage];
  return Math.max(current, STAGE_PROBABILITY[stage]);
}

// ---------------------------------------------------------------- leads

const LEVEL_POINTS: Record<Level, number> = { high: 30, medium: 15, low: 5 };
const SIZE_POINTS: Record<CompanySize, number> = {
  "1-10": 5,
  "10-50": 10,
  "50-200": 15,
  "200+": 20,
  // The old scoring gave 1000+ nothing: a bug. Large counts as large.
  "1000+": 20,
};

/** 0–100 fit score from budget, urgency, size and reachability. */
export function leadScore(
  lead: Pick<Lead, "budget" | "urgency" | "companySize" | "phone" | "email">,
) {
  let score = 0;
  if (lead.budget) score += LEVEL_POINTS[lead.budget];
  if (lead.urgency) score += LEVEL_POINTS[lead.urgency];
  if (lead.companySize) score += SIZE_POINTS[lead.companySize];
  if (lead.phone.trim() && lead.email.trim()) score += 10;
  return score;
}

/** An existing lead with the same email or phone, if any. */
export function findDuplicateLead(
  leads: Lead[],
  candidate: { email: string; phone: string },
  ignoreId?: string,
) {
  const email = candidate.email.trim().toLowerCase();
  const phone = candidate.phone.replace(/\D/g, "");
  return leads.find(
    (l) =>
      l.id !== ignoreId &&
      ((email && l.email.toLowerCase() === email) ||
        (phone.length > 6 && l.phone.replace(/\D/g, "") === phone)),
  );
}

export function canConvertLead(lead: Lead) {
  if (lead.convertedOpportunityId) return "Already converted.";
  if (lead.status === "junk") return "Junk leads can't be converted.";
  if (!lead.company.trim()) return "The lead needs a company name.";
  return null;
}

/**
 * The opportunity a lead converts into: stage qualified, probability 30, close
 * in 90 days, the lead's owner and rating. It links to an existing customer
 * only when the names match exactly (ignoring case).
 */
export function opportunityFromLead(
  lead: Lead,
  customers: Customer[],
  ids: { id: string; number: string },
  at: string,
): Opportunity {
  const customer = customers.find(
    (c) => c.name.trim().toLowerCase() === lead.company.trim().toLowerCase(),
  );
  return {
    id: ids.id,
    number: ids.number,
    name: `${lead.company} - ${lead.interest || "Opportunity"}`,
    customerId: customer?.id ?? null,
    accountName: customer?.name ?? lead.company,
    contactName: `${lead.firstName} ${lead.lastName}`.trim(),
    leadId: lead.id,
    ownerId: lead.ownerId,
    stage: "qualified",
    probability: STAGE_PROBABILITY.qualified,
    value: lead.estimatedValue ?? 0,
    revenueType: "mrr",
    opportunityType: customer ? "additional-business" : "new-business",
    rating: lead.rating,
    urgency: lead.urgency ?? "low",
    // The lead's own close date and next action carry over when set.
    expectedCloseDate:
      lead.expectedCloseDate && lead.expectedCloseDate >= TODAY
        ? lead.expectedCloseDate
        : addDays(TODAY, 90),
    nextAction:
      lead.nextAction && lead.nextAction.dueOn >= TODAY
        ? lead.nextAction
        : null,
    lossReason: null,
    wonAt: null,
    createdAt: at,
    updatedAt: at,
    notes: [
      lead.notes ? `From lead: ${lead.notes}` : null,
      leadRequirements(lead),
    ]
      .filter((text): text is string => Boolean(text))
      .map((text) => ({ at, byId: lead.ownerId, text })),
  };
}

export const COMPLIANCE_LABEL: Record<LeadCompliance, string> = {
  "municipality-approval": "Municipality approval",
  "environmental-authority": "Environmental authority",
  "special-handling-certificate": "Special handling certificate",
};

/** Hazardous waste in scope needs at least one compliance requirement. */
export function complianceRequired(lead: Pick<Lead, "streams">) {
  return lead.streams.includes("hazardous");
}

/** Why a lead's form can't be saved as it stands, beyond the basic fields. */
export function leadIssues(
  lead: Pick<
    Lead,
    | "streams"
    | "compliance"
    | "nextAction"
    | "expectedCloseDate"
    | "lat"
    | "lng"
  >,
) {
  const issues: string[] = [];
  if (complianceRequired(lead) && !lead.compliance.length) {
    issues.push("Hazardous waste needs at least one compliance requirement.");
  }
  if (
    lead.nextAction &&
    lead.expectedCloseDate &&
    lead.nextAction.dueOn > lead.expectedCloseDate
  ) {
    issues.push("The next action is after the expected close date.");
  }
  if ((lead.lat === null) !== (lead.lng === null)) {
    issues.push("A map pin needs both latitude and longitude.");
  }
  return issues;
}

/**
 * The lead's operational and commercial requirements as one note, so they
 * travel to the opportunity on conversion (docs/product/crm.md section 2).
 */
export function leadRequirements(lead: Lead) {
  const parts = [
    lead.frequency ? `Frequency: ${lead.frequency}` : null,
    lead.estimatedVolume ? `Volume: ${lead.estimatedVolume}` : null,
    lead.siteCount ? `Sites: ${lead.siteCount}` : null,
    lead.expectedStartDate ? `Start: ${lead.expectedStartDate}` : null,
    lead.address ? `Address: ${lead.address}` : null,
    lead.onsiteContactName
      ? `On-site contact: ${lead.onsiteContactName}${lead.onsiteContactPhone ? ` (${lead.onsiteContactPhone})` : ""}`
      : null,
    lead.compliance.length
      ? `Compliance: ${lead.compliance.map((c) => COMPLIANCE_LABEL[c]).join(", ")}`
      : null,
    lead.contractMonths ? `Contract: ${lead.contractMonths} months` : null,
    lead.paymentTerms ? `Payment terms: ${lead.paymentTerms}` : null,
    lead.tradeLicence ? `Trade licence: ${lead.tradeLicence}` : null,
  ].filter(Boolean);
  return parts.length
    ? `Requirements from the lead. ${parts.join(". ")}.`
    : null;
}

// ---------------------------------------------------------------- opportunities

const LIVE_QUOTE: QuoteStatus[] = ["draft", "sent", "approved", "converted"];
const IN_FORCE = ["signed", "active"];

/**
 * The stage a deal is really at, from its quotes and contracts:
 * lost stays lost, a contract in force (or won before) makes it won, all
 * quotes rejected makes it lost, 2+ live quotes negotiation, 1 quoting,
 * none qualified (or new if it never got there).
 */
export function deriveStage(
  opp: Opportunity,
  quotes: Quote[],
  contracts: Contract[],
): OpportunityStage {
  if (opp.stage === "lost") return "lost";
  if (opp.stage === "won") return "won";
  if (
    contracts.some(
      (c) => c.opportunityId === opp.id && IN_FORCE.includes(c.status),
    )
  ) {
    return "won";
  }
  const own = quotes.filter(
    (q) => q.opportunityId === opp.id && q.status !== "cancelled",
  );
  if (own.length && own.every((q) => q.status === "rejected")) return "lost";
  const live = own.filter((q) => LIVE_QUOTE.includes(q.status)).length;
  if (live >= 2) return "negotiation";
  if (live === 1) return "quoting";
  return opp.stage === "new" ? "new" : "qualified";
}

const QUOTE_RANK: Partial<Record<QuoteStatus, number>> = {
  approved: 4,
  converted: 3,
  sent: 2,
  draft: 1,
};

/** The quote a deal is valued on: approved > converted > sent > draft, then newest. */
export function bestQuote(quotes: Quote[]) {
  return [...quotes]
    .filter((q) => QUOTE_RANK[q.status])
    .sort(
      (a, b) =>
        (QUOTE_RANK[b.status] ?? 0) - (QUOTE_RANK[a.status] ?? 0) ||
        b.createdAt.localeCompare(a.createdAt),
    )[0];
}

export function weightedValue(value: number, probability: number) {
  return (value * probability) / 100;
}

/**
 * The day a deal counts in a period: won deals by when they were won, lost by
 * their last update, open ones by when they were created.
 */
export function periodDate(
  opp: Pick<Opportunity, "wonAt" | "updatedAt" | "createdAt">,
  stage: OpportunityStage,
) {
  if (stage === "won") return (opp.wonAt ?? opp.updatedAt).slice(0, 10);
  if (stage === "lost") return opp.updatedAt.slice(0, 10);
  return opp.createdAt.slice(0, 10);
}

export type OpportunityFlag =
  | { kind: "stale"; days: number; severe: boolean }
  | { kind: "closing-soon"; days: number; tone: "red" | "amber" | "info" }
  | { kind: "next-action-overdue"; days: number }
  | { kind: "close-date-passed"; days: number }
  | { kind: "action-after-close" };

/** What the pipeline should warn about on an open deal. */
export function opportunityFlags(
  opp: Opportunity,
  stage: OpportunityStage,
  today = TODAY,
): OpportunityFlag[] {
  if (isClosedStage(stage)) return [];
  const flags: OpportunityFlag[] = [];
  const idle = daysBetween(opp.updatedAt, today);
  if (idle > 30) flags.push({ kind: "stale", days: idle, severe: idle > 60 });
  const toClose = daysBetween(today, opp.expectedCloseDate);
  if (toClose < 0) {
    flags.push({ kind: "close-date-passed", days: -toClose });
  } else if (toClose <= 30) {
    flags.push({
      kind: "closing-soon",
      days: toClose,
      tone: toClose <= 7 ? "red" : toClose <= 14 ? "amber" : "info",
    });
  }
  if (opp.nextAction) {
    const toAction = daysBetween(today, opp.nextAction.dueOn);
    if (toAction < 0) {
      flags.push({ kind: "next-action-overdue", days: -toAction });
    }
    if (opp.nextAction.dueOn > opp.expectedCloseDate) {
      flags.push({ kind: "action-after-close" });
    }
  }
  return flags;
}

/** What a salesperson may still change; won and lost deals are frozen. */
export function opportunityLocks(stage: OpportunityStage, quoteCount: number) {
  const closed = isClosedStage(stage);
  return {
    value: closed || quoteCount > 0,
    probability: closed,
    closeDate: closed,
    nextAction: closed,
  };
}
