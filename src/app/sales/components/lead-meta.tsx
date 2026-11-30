import type { StatusTone } from "@/components/shared";
import type { LeadSource, LeadStatus } from "@/mocks";

/** One tone per lead status, shared by every sales screen. */
export const LEAD_STATUS: Record<
  LeadStatus,
  { label: string; tone: StatusTone }
> = {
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

export const LEAD_SOURCE: Record<LeadSource, { label: string }> = {
  website: { label: "Website" },
  referral: { label: "Referral" },
  "cold-call": { label: "Cold call" },
  event: { label: "Event" },
  campaign: { label: "Campaign" },
  "public-relations": { label: "Public relations" },
  advertisement: { label: "Advertisement" },
  linkedin: { label: "LinkedIn" },
  "lead-generator": { label: "Lead generator" },
  other: { label: "Other" },
};
