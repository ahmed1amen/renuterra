import { describe, expect, it } from "vitest";
import {
  CONTAINER_TYPES,
  CONTRACTS,
  type Contract,
  CUSTOMERS,
  LEADS,
  OPPORTUNITIES,
  type Opportunity,
  type PricedLine,
  QUOTES,
  type Quote,
  RATE_BOOK,
  SERVICE_ITEMS,
  SERVICE_POINTS,
  SUPPORT_CASES,
} from "@/mocks";
import { caseDueAt, isCaseOverdue } from "./case-rules";
import {
  contractStatusOn,
  lineInService,
  newContractVersion,
  renewalReminders,
  renewBlocker,
  renewContract,
} from "./contract-rules";
import {
  checkServicePointName,
  checkSiteLocation,
  invoiceIdentity,
  normaliseUaePhone,
} from "./customer-rules";
import { addMonths } from "./dates";
import { contractBaseNumber, nextCaseNumber, nextNumber } from "./numbering";
import {
  complianceRequired,
  deriveStage,
  leadIssues,
  leadScore,
  opportunityFlags,
  opportunityFromLead,
} from "./pipeline";
import { priceServiceItem } from "./price-engine";
import { lineEstimate, valueByRevenueType, visitsPerMonth } from "./quote-math";
import { dashboardMetrics, pipelineDeals, targetProgress } from "./reports";

const item = (id: string) => {
  const found = SERVICE_ITEMS.find((i) => i.id === id);
  if (!found) throw new Error(id);
  return found;
};
const containerOf = (id: string) =>
  CONTAINER_TYPES.find((c) => c.id === item(id).containerTypeId) ?? null;

const baseLine: PricedLine = {
  id: "l1",
  servicePointId: "sp_01",
  serviceItemId: "si_rel_1100_gen",
  collectionFee: 17,
  collectionUom: "unit",
  disposalFee: 150,
  disposalUom: "ton",
  frequency: "weekly",
  days: ["mon", "wed", "fri"],
  visitsPerMonth: 0,
  window: "AM",
  quantity: 4,
  moq: 1,
  rebatePerTon: 0,
  rentalCharge: 0,
  ownership: "renuterra",
};

describe("numbering", () => {
  it("takes the next number after the highest", () => {
    expect(nextNumber("SQ-", ["SQ-000101", "SQ-000123", "SC-000999"])).toBe(
      "SQ-000124",
    );
    expect(nextNumber("SQ-", [])).toBe("SQ-000001");
  });
  it("numbers cases per day", () => {
    expect(
      nextCaseNumber("2026-09-04", [
        "CASE-20260904-0001",
        "CASE-20260903-0007",
      ]),
    ).toBe("CASE-20260904-0002");
  });
  it("strips version and renewal suffixes", () => {
    expect(contractBaseNumber("SC-000103-v2")).toBe("SC-000103");
    expect(contractBaseNumber("SC-000104-R1")).toBe("SC-000104");
  });
});

describe("quote maths", () => {
  it("counts visits per month by frequency", () => {
    expect(visitsPerMonth({ ...baseLine, frequency: "daily" })).toBe(30);
    expect(visitsPerMonth(baseLine)).toBe(13); // 3 days × 52 / 12
    expect(visitsPerMonth({ ...baseLine, frequency: "on-call" })).toBe(0);
  });
  it("estimates collection, disposal and the MOQ", () => {
    const est = lineEstimate(baseLine, item("si_rel_1100_gen"));
    expect(est.collectionQty).toBe(52); // 13 visits × 4 bins
    expect(est.collection).toBe(52 * 17);
    expect(est.disposalQty).toBeCloseTo((52 * 110) / 1000);
    // MOQ lifts a small disposal quantity to the minimum.
    const small = lineEstimate(
      { ...baseLine, moq: 10 },
      item("si_rel_1100_gen"),
    );
    expect(small.disposalBilled).toBe(10);
  });
  it("values a deal by revenue type", () => {
    expect(valueByRevenueType("mrr", 1000, null)).toBe(12000);
    expect(valueByRevenueType("yearly-subscription", 1000, 5000)).toBe(17000);
    expect(valueByRevenueType("ser", 1000, 8000)).toBe(8000);
    expect(valueByRevenueType("one-time", 1000, null)).toBe(1000);
  });
});

describe("leads and opportunities", () => {
  it("scores a lead (1000+ counts as large)", () => {
    expect(
      leadScore({
        budget: "high",
        urgency: "medium",
        companySize: "1000+",
        phone: "+971 50 555 0000",
        email: "a@b.ae",
      }),
    ).toBe(30 + 15 + 20 + 10);
  });

  const opp = (over: Partial<Opportunity> = {}): Opportunity => ({
    ...OPPORTUNITIES[0],
    id: "o1",
    stage: "qualified",
    ...over,
  });
  const quote = (status: Quote["status"]): Quote => ({
    ...QUOTES[0],
    id: `q_${status}_${Math.random()}`,
    opportunityId: "o1",
    status,
  });

  it("derives the stage from quotes and contracts", () => {
    expect(deriveStage(opp(), [], [])).toBe("qualified");
    expect(deriveStage(opp({ stage: "new" }), [], [])).toBe("new");
    expect(deriveStage(opp(), [quote("sent")], [])).toBe("quoting");
    expect(deriveStage(opp(), [quote("sent"), quote("draft")], [])).toBe(
      "negotiation",
    );
    expect(deriveStage(opp(), [quote("rejected"), quote("rejected")], [])).toBe(
      "lost",
    );
    const signed = { ...CONTRACTS[0], opportunityId: "o1", status: "signed" };
    expect(deriveStage(opp(), [quote("sent")], [signed as Contract])).toBe(
      "won",
    );
    expect(deriveStage(opp({ stage: "lost" }), [quote("sent")], [])).toBe(
      "lost",
    );
  });

  it("flags stale and closing-soon deals", () => {
    const flags = opportunityFlags(
      opp({
        updatedAt: "2026-07-01T00:00:00Z",
        expectedCloseDate: "2026-09-08",
      }),
      "qualified",
      "2026-09-04",
    );
    expect(flags.map((f) => f.kind)).toEqual(["stale", "closing-soon"]);
  });
});

describe("contracts", () => {
  const byId = (id: string) => {
    const c = CONTRACTS.find((x) => x.id === id);
    if (!c) throw new Error(id);
    return c;
  };

  it("expires and then terminates contracts past their end", () => {
    // Ended 2026-08-20 with a draft renewal: expired, not terminated.
    expect(contractStatusOn(byId("con_104"), CONTRACTS, "2026-09-04")).toBe(
      "expired",
    );
    // Ended 2026-07-15, no renewal, more than 30 days ago.
    expect(contractStatusOn(byId("con_112"), CONTRACTS, "2026-09-04")).toBe(
      "terminated",
    );
    expect(contractStatusOn(byId("con_101"), CONTRACTS, "2026-09-04")).toBe(
      "active",
    );
  });

  it("opens renewal 30 days before the end, once", () => {
    const c = byId("con_106"); // ends 2026-09-20
    expect(renewBlocker(c, "active", CONTRACTS, "2026-09-04")).toBeNull();
    expect(renewBlocker(byId("con_101"), "active", CONTRACTS)).toMatch(
      /30 days/,
    );
    expect(renewBlocker(byId("con_104"), "expired", CONTRACTS)).toMatch(
      /Already renewed/,
    );
    const r = renewContract(c, CONTRACTS, "x", "2026-09-04T09:00:00Z");
    expect(r.number).toBe("SC-000106-R1");
    expect(r.startDate).toBe("2026-09-21");
    expect(r.status).toBe("draft");
  });

  it("keeps rebate, rental and caps on a new version", () => {
    const c = byId("con_103_v2");
    const v = newContractVersion(c, CONTRACTS, "x", "2026-09-04T09:00:00Z");
    expect(v.number).toBe("SC-000103-v3");
    expect(v.lines.map((l) => l.rentalCharge)).toEqual(
      c.lines.map((l) => l.rentalCharge),
    );
  });

  it("lists renewal reminders without no-renewal or passive accounts", () => {
    const reminders = renewalReminders(CONTRACTS, CUSTOMERS, "2026-09-04");
    const numbers = reminders.map((r) => r.contract.number);
    expect(numbers).toContain("SC-000106"); // ends in 16 days
    expect(numbers).not.toContain("SC-000110"); // flagged no renewal
    expect(numbers).not.toContain("SC-000112"); // passive customer
  });

  it("takes lines out of service once the contract is no longer in force", () => {
    const lapsed = byId("con_104"); // stored active, ended 2026-08-20
    const status = contractStatusOn(lapsed, CONTRACTS, "2026-09-04");
    expect(lapsed.lines.every((l) => l.active)).toBe(true);
    expect(lapsed.lines.some((l) => lineInService(l, status))).toBe(false);
    expect(lineInService({ active: true }, "signed")).toBe(true);
  });

  it("adds months clamped to the month end", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
  });
});

describe("customers", () => {
  it("checks site pins", () => {
    expect(checkSiteLocation(25.13, 55.12)).toBeNull();
    expect(checkSiteLocation(null, 55)).toBe("missing");
    expect(checkSiteLocation(55.1, 25.1)).toBe("swapped");
    expect(checkSiteLocation(25.2048, 55.2708)).toBe("default-point");
    expect(checkSiteLocation(24, 46)).toBe("outside-uae");
  });
  it("checks service point names", () => {
    expect(checkServicePointName("Sobha Construction - Deira")).toBeNull();
    expect(checkServicePointName("Sobha Construction")).not.toBeNull();
  });
  it("normalises UAE phones", () => {
    expect(normaliseUaePhone("+971 50 555 2101")).toBe("0505552101");
    expect(normaliseUaePhone("04 555 0100")).toBe("045550100");
    expect(normaliseUaePhone("12345")).toBeNull();
  });
  it("invoices a site under its own billing entity first", () => {
    const palm = CUSTOMERS.find((c) => c.id === "cust_01");
    if (!palm) throw new Error("fixture");
    expect(invoiceIdentity(palm, "sp_02").source).toBe("service-point");
    expect(invoiceIdentity(palm, "sp_99").source).toBe("default");
  });
});

describe("cases", () => {
  it("sets a response target by priority", () => {
    const c = {
      createdAt: "2026-09-04T05:00:00Z",
      priority: "urgent" as const,
    };
    expect(caseDueAt(c)).toBe("2026-09-04T09:00:00.000Z");
    expect(
      isCaseOverdue({ ...c, status: "open" }, "2026-09-04T10:00:00Z"),
    ).toBe(true);
    expect(
      isCaseOverdue({ ...c, status: "resolved" }, "2026-09-04T10:00:00Z"),
    ).toBe(false);
  });
  it("numbers fixture cases uniquely", () => {
    const numbers = SUPPORT_CASES.map((c) => c.number);
    expect(new Set(numbers).size).toBe(numbers.length);
  });
});

describe("price engine (the old rate book's worked examples)", () => {
  it("prices a 10 CBM skip in zone C at about 345.7 per trip", () => {
    const r = priceServiceItem(RATE_BOOK, {
      item: item("si_skip_10_gen"),
      containerType: containerOf("si_skip_10_gen"),
      area: "Jebel Ali",
      unitsPerVisit: 1,
      visitsPerMonth: 5,
      distanceKm: 36,
      containerOwner: "renuterra",
      intendedPrice: null,
    });
    expect(r.zone).toBe("C");
    expect(r.basis).toBe("trip");
    expect(r.collectionCost / r.monthlyUnits).toBeCloseTo(256.07, 1);
    expect(r.collectionFee).toBeCloseTo(345.7, 0);
  });

  it("prices 3 × 1100L bins lifted 5 times a month in zone A at about 14.16 per lift", () => {
    const r = priceServiceItem(RATE_BOOK, {
      item: item("si_rel_1100_gen"),
      containerType: containerOf("si_rel_1100_gen"),
      area: "Deira",
      unitsPerVisit: 3,
      visitsPerMonth: 5,
      distanceKm: 0,
      containerOwner: "renuterra",
      intendedPrice: 17,
    });
    expect(r.basis).toBe("lift");
    expect(r.monthlyUnits).toBe(15);
    expect(r.collectionCost).toBeCloseTo(157.3, 0);
    expect(r.collectionFee).toBeCloseTo(14.16, 1);
    expect(r.margin?.verdict).toBe("good");
  });

  it("charges consumables per unit for packaged items", () => {
    const r = priceServiceItem(RATE_BOOK, {
      item: item("si_med_bag"),
      containerType: containerOf("si_med_bag"),
      area: "Al Safa",
      unitsPerVisit: 10,
      visitsPerMonth: 13,
      distanceKm: 20,
      containerOwner: "renuterra",
      intendedPrice: null,
    });
    expect(r.basis).toBe("unit");
    expect(r.lines.find((l) => l.key === "container")?.monthly).toBeCloseTo(
      130 * 1.5,
    );
    expect(r.disposalFeePerTon).toBeGreaterThan(0);
  });
});

describe("reports", () => {
  const deals = pipelineDeals(OPPORTUNITIES, QUOTES, CONTRACTS, (id) =>
    SERVICE_ITEMS.find((i) => i.id === id),
  );

  it("builds dashboard metrics without invoices", () => {
    const m = dashboardMetrics(deals, LEADS, QUOTES, {
      period: "year",
      ownerId: null,
    });
    expect(m.openCount).toBeGreaterThan(0);
    expect(m.openPipeline).toBeGreaterThan(0);
    expect(m.funnel.map((f) => f.stage)).toEqual([
      "new",
      "qualified",
      "quoting",
      "negotiation",
      "won",
      "lost",
    ]);
  });

  it("compares this month to the monthly targets", () => {
    const p = targetProgress(
      deals,
      [{ userId: "usr_1", year: 2026, mrrMonthly: 1000, serMonthly: 500 }],
      "usr_1",
    );
    expect(p.yearTarget).toBe(18000);
    expect(p.score === null || (p.score >= 0 && p.score <= 1)).toBe(true);
  });
});

describe("fixtures", () => {
  it("keeps ids and numbers unique", () => {
    const unique = (values: string[]) => new Set(values).size === values.length;
    expect(unique(QUOTES.map((q) => q.id))).toBe(true);
    expect(unique(QUOTES.map((q) => q.number))).toBe(true);
    expect(unique(CONTRACTS.map((c) => c.id))).toBe(true);
    expect(unique(CONTRACTS.map((c) => c.number))).toBe(true);
    expect(unique(OPPORTUNITIES.map((o) => o.id))).toBe(true);
    expect(unique(LEADS.map((l) => l.id))).toBe(true);
  });

  it("points every quote and contract line at a real site and item", () => {
    const sites = new Set(SERVICE_POINTS.map((sp) => sp.id));
    const items = new Set(SERVICE_ITEMS.map((i) => i.id));
    for (const line of [...QUOTES, ...CONTRACTS].flatMap((r) => r.lines)) {
      expect(sites.has(line.servicePointId)).toBe(true);
      expect(items.has(line.serviceItemId)).toBe(true);
    }
  });
});

describe("lead fields", () => {
  const lead = (id: string) => {
    const found = LEADS.find((l) => l.id === id);
    if (!found) throw new Error(id);
    return found;
  };

  it("needs compliance when hazardous waste is in scope", () => {
    const base = lead("lead_10");
    expect(complianceRequired(base)).toBe(true);
    expect(leadIssues(base)).toEqual([]);
    expect(leadIssues({ ...base, compliance: [] })).toContain(
      "Hazardous waste needs at least one compliance requirement.",
    );
    // Every fixture lead with hazardous waste has its compliance recorded.
    for (const l of LEADS.filter(complianceRequired)) {
      expect(l.compliance.length).toBeGreaterThan(0);
    }
  });

  it("flags a next action after the close date and a half-entered pin", () => {
    const base = lead("lead_01");
    expect(
      leadIssues({
        ...base,
        nextAction: { type: "call", dueOn: "2026-12-01" },
        expectedCloseDate: "2026-10-01",
      }),
    ).toContain("The next action is after the expected close date.");
    expect(leadIssues({ ...base, lng: null })).toContain(
      "A map pin needs both latitude and longitude.",
    );
  });

  it("carries close date, next action and requirements to the opportunity", () => {
    const l = lead("lead_02");
    const opp = opportunityFromLead(
      l,
      CUSTOMERS,
      { id: "o", number: "OPP-1" },
      "2026-09-04T09:00:00Z",
    );
    expect(opp.expectedCloseDate).toBe(l.expectedCloseDate);
    expect(opp.nextAction).toEqual(l.nextAction);
    const note = opp.notes.map((n) => n.text).join(" ");
    expect(note).toContain("Frequency: daily");
    expect(note).toContain("Volume: 10 × 240L food bins a day");
    expect(note).toContain("Payment terms: 45 Days");
  });

  it("falls back to 90 days when the lead's close date has passed", () => {
    const opp = opportunityFromLead(
      { ...lead("lead_02"), expectedCloseDate: "2026-08-01", nextAction: null },
      CUSTOMERS,
      { id: "o", number: "OPP-1" },
      "2026-09-04T09:00:00Z",
    );
    expect(opp.expectedCloseDate).toBe("2026-12-03");
    expect(opp.nextAction).toBeNull();
  });
});
