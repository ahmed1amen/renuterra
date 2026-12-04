import { beforeEach, describe, expect, it } from "vitest";
import {
  currentCustomers,
  currentServicePoints,
  useCustomerStore,
} from "@/features/customers";
import { LEADS, SERVICE_ITEMS, SERVICE_POINTS } from "@/mocks";
import {
  contactsFromLead,
  customerFromLead,
  matchCustomerForLead,
  servicePointFromLead,
  suggestedItemFor,
} from "./lead-to-customer";
import {
  convertLead,
  createCustomerForOpportunity,
  createOpportunity,
  useCrmStore,
} from "./session-store";

const lead = (id: string) => {
  const found = LEADS.find((l) => l.id === id);
  if (!found) throw new Error(id);
  return found;
};

const initialCustomers = useCustomerStore.getState();
const initialCrm = useCrmStore.getState();

beforeEach(() => {
  useCustomerStore.setState(initialCustomers, true);
  useCrmStore.setState(initialCrm, true);
});

describe("lead to customer", () => {
  it("builds the customer from what the lead already has", () => {
    const l = lead("lead_02");
    const c = customerFromLead(l);
    expect(c.name).toBe("Sahara Catering Services");
    expect(c.kamId).toBe(l.ownerId);
    expect(c.paymentTerms).toBe("45 Days");
    expect(c.tradeLicence).toBe("SHJ-55021");
    expect(c.segment).toBe("Hospitality");
    expect(c.flags).toEqual(["new_customer"]);
  });

  it("makes the lead person the primary contact and adds the on-site contact", () => {
    const contacts = contactsFromLead(lead("lead_02"));
    expect(contacts[0]).toMatchObject({
      name: "Aisha Rahman",
      isPrimary: true,
      role: "decision-maker",
    });
    expect(contacts[1]).toMatchObject({
      name: "Kitchen Supervisor",
      role: "operations",
      isPrimary: false,
    });
  });

  it("creates the first site only from a valid map pin", () => {
    const customer = { id: "c", name: "Sahara Catering Services" };
    const site = servicePointFromLead(lead("lead_02"), customer);
    expect(site?.name).toBe("Sahara Catering Services - Al Sajaa");
    expect(site?.lat).toBe(lead("lead_02").lat);
    expect(
      servicePointFromLead({ ...lead("lead_02"), lat: null }, customer),
    ).toBeNull();
    expect(
      servicePointFromLead(
        { ...lead("lead_02"), lat: 25.2048, lng: 55.2708 },
        customer,
      ),
    ).toBeNull();
  });

  it("suggests the item most often contracted for a stream", () => {
    expect(
      suggestedItemFor("general", SERVICE_ITEMS, SERVICE_POINTS)?.code,
    ).toBe("REL-1100-GEN");
    expect(
      suggestedItemFor("medical", SERVICE_ITEMS, SERVICE_POINTS)?.code,
    ).toBe("MED-BAG");
  });
});

describe("convert in one step", () => {
  it("creates the customer, contacts and first site, then the deal on it", () => {
    const l = lead("lead_02");
    expect(matchCustomerForLead(l, currentCustomers())).toBeUndefined();

    const { opp, customer, createdCustomer, servicePoint } = convertLead(l);
    expect(createdCustomer).toBe(true);
    expect(opp.customerId).toBe(customer.id);
    expect(customer.contacts).toHaveLength(2);
    expect(servicePoint?.customerId).toBe(customer.id);
    // The same records Field Service reads.
    expect(currentCustomers().some((c) => c.id === customer.id)).toBe(true);
    expect(currentServicePoints().some((s) => s.id === servicePoint?.id)).toBe(
      true,
    );
  });

  it("links to an existing customer of the same name instead of a duplicate", () => {
    const before = currentCustomers().length;
    const { createdCustomer, customer } = convertLead({
      ...lead("lead_01"),
      company: "palm crescent hotels & resorts",
    });
    expect(createdCustomer).toBe(false);
    expect(customer.id).toBe("cust_01");
    expect(currentCustomers()).toHaveLength(before);
  });

  it("gives a prospect deal its customer from the lead it came from", () => {
    const opp = createOpportunity({
      name: "Sahara - kitchen",
      customerId: null,
      accountName: "Sahara Catering Services",
      contactName: "Aisha Rahman",
      leadId: "lead_02",
      ownerId: "usr_2",
      stage: "qualified",
      probability: 30,
      value: 0,
      revenueType: "mrr",
      opportunityType: "new-business",
      rating: "hot",
      urgency: "high",
      expectedCloseDate: "2026-09-30",
      nextAction: null,
    });
    const { customer, servicePoint } = createCustomerForOpportunity(opp);
    expect(customer.name).toBe("Sahara Catering Services");
    expect(servicePoint).not.toBeNull();
    const updated = useCrmStore.getState().opportunities.patches[opp.id];
    expect(updated?.customerId).toBe(customer.id);
  });
});
