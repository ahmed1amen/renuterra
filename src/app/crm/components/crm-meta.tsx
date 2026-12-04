import { StatusPill, type StatusTone } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { COMPLIANCE_LABEL } from "@/features/crm";
import type {
  ArrivalWindow,
  BillingUom,
  CaseOrigin,
  CasePriority,
  CaseStatus,
  CaseType,
  CompanySize,
  ContactRole,
  ContainerOwnershipTerm,
  ContractStatus,
  CustomerSegment,
  CustomerStatus,
  CustomerTier,
  EntityCode,
  LeadCompliance,
  LeadInteractionType,
  LeadSource,
  LeadStatus,
  Level,
  NextActionType,
  OpportunityStage,
  OpportunityType,
  PaymentTerms,
  PreferredContact,
  QuoteStatus,
  Rating,
  RevenueType,
  ServiceFrequency,
} from "@/mocks";

/**
 * Labels and tones for every CRM enum, so each list, pill and form agrees.
 * Tones follow the status-pill rule: success = done, info = in progress,
 * warning = waiting on someone, destructive = blocked, neutral = not started
 * or closed.
 */
type Meta = { label: string; tone: StatusTone };

export const LEAD_STATUS: Record<LeadStatus, Meta> = {
  new: { label: "New", tone: "info" },
  contacted: { label: "Contacted", tone: "info" },
  qualified: { label: "Qualified", tone: "success" },
  "proposal-sent": { label: "Proposal sent", tone: "warning" },
  negotiation: { label: "Negotiation", tone: "warning" },
  nurture: { label: "Nurture", tone: "neutral" },
  unqualified: { label: "Unqualified", tone: "neutral" },
  lost: { label: "Lost", tone: "destructive" },
  junk: { label: "Junk", tone: "neutral" },
};

export const LEAD_SOURCE: Record<LeadSource, string> = {
  website: "Website",
  referral: "Referral",
  "cold-call": "Cold call",
  event: "Event",
  campaign: "Campaign",
  "public-relations": "Public relations",
  advertisement: "Advertisement",
  linkedin: "LinkedIn",
  "lead-generator": "Lead generator",
  other: "Other",
};

export const RATING: Record<Rating, Meta> = {
  hot: { label: "Hot", tone: "destructive" },
  warm: { label: "Warm", tone: "warning" },
  cold: { label: "Cold", tone: "info" },
};

export const LEVEL: Record<Level, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

export const COMPANY_SIZE: CompanySize[] = [
  "1-10",
  "10-50",
  "50-200",
  "200+",
  "1000+",
];

export const PREFERRED_CONTACT: Record<PreferredContact, string> = {
  phone: "Phone",
  email: "Email",
  whatsapp: "WhatsApp",
};

/** Same labels the conversion note uses. */
export const COMPLIANCE: Record<LeadCompliance, string> = COMPLIANCE_LABEL;

export const INTERACTION_TYPE: Record<LeadInteractionType, string> = {
  note: "Note",
  call: "Call",
  email: "Email",
  meeting: "Meeting",
  "site-visit": "Site visit",
  "next-action": "Next action",
};

export const STAGE: Record<OpportunityStage, Meta> = {
  new: { label: "New", tone: "neutral" },
  qualified: { label: "Qualified", tone: "info" },
  quoting: { label: "Quoting", tone: "info" },
  negotiation: { label: "Negotiation", tone: "warning" },
  won: { label: "Won", tone: "success" },
  lost: { label: "Lost", tone: "destructive" },
};

export const REVENUE_TYPE: Record<
  RevenueType,
  { label: string; short: string }
> = {
  mrr: { label: "Monthly recurring (MRR)", short: "MRR" },
  "yearly-subscription": { label: "Yearly subscription", short: "Yearly" },
  ser: { label: "Single event (SER lump sum)", short: "SER" },
  "one-time": { label: "One-time", short: "One-time" },
};

export const OPPORTUNITY_TYPE: Record<OpportunityType, string> = {
  "new-business": "New customer / new business",
  "additional-business": "Existing customer / additional business",
  renewal: "Renewal",
};

export const NEXT_ACTION: Record<NextActionType, string> = {
  call: "Call",
  email: "Email",
  meeting: "Meeting",
  "site-visit": "Site visit",
  "follow-up-email": "Follow-up email",
  demo: "Demo",
};

export const QUOTE_STATUS: Record<QuoteStatus, Meta> = {
  draft: { label: "Draft", tone: "neutral" },
  sent: { label: "Sent", tone: "info" },
  approved: { label: "Approved", tone: "success" },
  rejected: { label: "Rejected", tone: "destructive" },
  converted: { label: "Converted", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export const CONTRACT_STATUS: Record<ContractStatus, Meta> = {
  draft: { label: "Draft", tone: "neutral" },
  signed: { label: "Signed", tone: "info" },
  active: { label: "Active", tone: "success" },
  expired: { label: "Expired", tone: "warning" },
  terminated: { label: "Terminated", tone: "destructive" },
  superseded: { label: "Superseded", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export const CASE_TYPE: Record<CaseType, string> = {
  "service-request": "Service request",
  complaint: "Complaint",
  "sales-inquiry": "Sales inquiry",
  "billing-issue": "Billing issue",
  other: "Other",
};

export const CASE_STATUS: Record<CaseStatus, Meta> = {
  open: { label: "Open", tone: "info" },
  "in-progress": { label: "In progress", tone: "info" },
  "waiting-on-customer": { label: "Waiting on customer", tone: "warning" },
  resolved: { label: "Resolved", tone: "success" },
  closed: { label: "Closed", tone: "neutral" },
};

export const CASE_PRIORITY: Record<CasePriority, Meta> = {
  low: { label: "Low", tone: "neutral" },
  normal: { label: "Normal", tone: "info" },
  high: { label: "High", tone: "warning" },
  urgent: { label: "Urgent", tone: "destructive" },
};

export const CASE_ORIGIN: Record<CaseOrigin, string> = {
  phone: "Phone",
  email: "Email",
  portal: "Portal",
  "in-person": "In person",
};

export const BILLING_UOM: Record<BillingUom, string> = {
  unit: "per unit",
  trip: "per trip",
  kg: "per kg",
  ton: "per ton",
  litre: "per litre",
  month: "per month",
};

export const OWNERSHIP: Record<ContainerOwnershipTerm, string> = {
  renuterra: "Renuterra",
  customer: "Customer",
  supplier: "Supplier",
  none: "None",
};

export const PAYMENT_TERMS: PaymentTerms[] = [
  "Immediate",
  "7 Days",
  "15 Days",
  "30 Days",
  "45 Days",
  "60 Days",
  "90 Days",
];

export const ENTITY: Record<EntityCode, string> = {
  RWC: "Renuterra Waste Collection",
  GGH: "Golden Gate Hazardous",
  GGM: "Golden Gate Medical",
};

export const FREQUENCY: Record<ServiceFrequency, string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  "on-call": "On call",
};

export const WINDOW: Record<ArrivalWindow, string> = {
  AM: "Morning",
  PM: "Afternoon",
  night: "Night",
  AT: "Any time",
};

export const TIER: Record<CustomerTier, string> = {
  platinum: "Platinum",
  gold: "Gold",
  silver: "Silver",
  bronze: "Bronze",
};

export const CUSTOMER_STATUS: Record<CustomerStatus, Meta> = {
  active: { label: "Active", tone: "success" },
  passive: { label: "Passive", tone: "neutral" },
};

export const SEGMENTS: CustomerSegment[] = [
  "Commercial",
  "Industrial",
  "Hospitality",
  "Healthcare",
  "Retail",
  "Education",
  "Government",
  "Enterprise",
  "SME",
  "Residential",
  "Real Estate",
  "Oil & Gas",
];

export const CONTACT_ROLE: Record<ContactRole, string> = {
  "decision-maker": "Decision maker",
  operations: "Operations",
  finance: "Finance",
  billing: "Billing",
  sales: "Sales",
  technical: "Technical",
};

/** Pill for any of the status maps above. */
export function MetaPill({ meta, dot = true }: { meta: Meta; dot?: boolean }) {
  return (
    <StatusPill tone={meta.tone} dot={dot}>
      {meta.label}
    </StatusPill>
  );
}

export function LeadStatusPill({ status }: { status: LeadStatus }) {
  return <MetaPill meta={LEAD_STATUS[status]} />;
}

export function StagePill({ stage }: { stage: OpportunityStage }) {
  return <MetaPill meta={STAGE[stage]} />;
}

export function QuoteStatusPill({ status }: { status: QuoteStatus }) {
  return <MetaPill meta={QUOTE_STATUS[status]} />;
}

export function ContractStatusPill({ status }: { status: ContractStatus }) {
  return <MetaPill meta={CONTRACT_STATUS[status]} />;
}

export function CaseStatusPill({ status }: { status: CaseStatus }) {
  return <MetaPill meta={CASE_STATUS[status]} />;
}

export function CustomerStatusPill({ status }: { status: CustomerStatus }) {
  return <MetaPill meta={CUSTOMER_STATUS[status]} />;
}

export function PriorityBadge({ priority }: { priority: CasePriority }) {
  const m = CASE_PRIORITY[priority];
  return <Badge variant={m.tone}>{m.label}</Badge>;
}

export function RatingBadge({ rating }: { rating: Rating }) {
  const m = RATING[rating];
  return <Badge variant={m.tone}>{m.label}</Badge>;
}

/** `{ value, label }` options for a `Combobox` from a label map. */
export function optionsOf<T extends string>(
  map: Record<T, string | { label: string }>,
): { value: T; label: string }[] {
  return (Object.keys(map) as T[]).map((value) => {
    const entry = map[value];
    return { value, label: typeof entry === "string" ? entry : entry.label };
  });
}
