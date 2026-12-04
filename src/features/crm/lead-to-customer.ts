/**
 * Lead to customer, contact and first site, so nothing typed on the lead is
 * typed again on the customer, the opportunity or the quote
 * (docs/product/crm.md section 2).
 */
import type {
  Customer,
  CustomerContact,
  CustomerSegment,
  Lead,
  ServiceItem,
  ServicePoint,
  WasteStreamId,
} from "@/mocks";
import { checkSiteLocation } from "./customer-rules";

/** The customer a lead stands for: the same name, ignoring case and spaces. */
export function matchCustomerForLead(
  lead: Pick<Lead, "company">,
  customers: Customer[],
) {
  const name = lead.company.trim().toLowerCase();
  return customers.find((c) => c.name.trim().toLowerCase() === name);
}

const SEGMENTS: CustomerSegment[] = [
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

/** The segment an industry names, when it names one. */
function segmentOf(industry: string): CustomerSegment | undefined {
  const value = industry.trim().toLowerCase();
  return SEGMENTS.find((s) => s.toLowerCase() === value);
}

/** The customer's contacts: the lead person as primary, then the on-site contact. */
export function contactsFromLead(lead: Lead): CustomerContact[] {
  const contacts: CustomerContact[] = [];
  const name = `${lead.firstName} ${lead.lastName}`.trim();
  if (name) {
    contacts.push({
      name,
      title: lead.title,
      role: "decision-maker",
      email: lead.email,
      phone: lead.mobile || lead.phone,
      isPrimary: true,
    });
  }
  if (lead.onsiteContactName && lead.onsiteContactName !== name) {
    contacts.push({
      name: lead.onsiteContactName,
      title: "On-site contact",
      role: "operations",
      email: "",
      phone: lead.onsiteContactPhone ?? "",
      isPrimary: contacts.length === 0,
    });
  }
  return contacts;
}

/**
 * A new customer from a lead: name, industry, location, phones, website,
 * trade licence, payment terms and contacts; the lead's owner becomes the
 * account manager. It starts as Bronze with the New customer flag; tier,
 * TRN and credit limit are set when the account is set up.
 */
export function customerFromLead(
  lead: Lead,
): Omit<Customer, "id" | "number" | "createdAt"> {
  return {
    name: lead.company.trim(),
    industry: lead.industry,
    tier: "bronze",
    status: "active",
    flags: ["new_customer"],
    kamId: lead.ownerId,
    emirate: lead.emirate,
    address: [lead.address, lead.area, lead.emirate].filter(Boolean).join(", "),
    phone: lead.phone || lead.mobile || "",
    email: lead.email,
    trn: "",
    paymentTerms: lead.paymentTerms ?? "30 Days",
    creditLimit: 0,
    contacts: contactsFromLead(lead),
    segment: segmentOf(lead.industry),
    creditControllerId: null,
    tradeLicence: lead.tradeLicence ?? "",
    website: lead.website ?? undefined,
    billingEntities: [],
    passiveReason: null,
  };
}

/**
 * The lead's main site as a service point, named "Customer - Area". Only
 * when the lead has a valid map pin: a site without one would land in the
 * wrong place on every map, so it is added from the customer page instead.
 */
export function servicePointFromLead(
  lead: Lead,
  customer: Pick<Customer, "id" | "name">,
): Omit<ServicePoint, "id" | "number" | "serviceLines"> | null {
  if (lead.lat === null || lead.lng === null) return null;
  if (checkSiteLocation(lead.lat, lead.lng)) return null;
  const location = lead.area.trim() || lead.emirate;
  return {
    customerId: customer.id,
    name: `${customer.name} - ${location}`,
    location,
    address:
      lead.address || [lead.area, lead.emirate].filter(Boolean).join(", "),
    emirate: lead.emirate,
    area: lead.area,
    lat: lead.lat,
    lng: lead.lng,
    status: "active",
    accessNotes: lead.onsiteContactName
      ? `Ask for ${lead.onsiteContactName}${lead.onsiteContactPhone ? ` (${lead.onsiteContactPhone})` : ""}.`
      : undefined,
    attributes: [],
  };
}

/**
 * The service item usually sold for a stream: the one on the most contracted
 * service lines, so a quote line from a lead starts on a sensible item.
 */
export function suggestedItemFor(
  stream: WasteStreamId,
  items: ServiceItem[],
  servicePoints: ServicePoint[],
): ServiceItem | undefined {
  const candidates = items.filter(
    (i) => i.stream === stream && i.active && i.method !== "logistics",
  );
  const uses = new Map<string, number>();
  for (const sp of servicePoints) {
    for (const line of sp.serviceLines) {
      uses.set(line.serviceItemId, (uses.get(line.serviceItemId) ?? 0) + 1);
    }
  }
  return [...candidates].sort(
    (a, b) =>
      (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0) ||
      a.code.localeCompare(b.code),
  )[0];
}
