import { beforeEach, describe, expect, it } from "vitest";
import { CONTRACTS, SERVICE_POINTS } from "@/mocks";
import {
  applyServicePoints,
  createServicePoint,
  currentCustomers,
  currentServicePoints,
  syncContractServiceLines,
  updateCustomer,
  useCustomerStore,
} from "./customer-store";
import { planServiceLines } from "./service-lines";

const initial = useCustomerStore.getState();

beforeEach(() => {
  useCustomerStore.setState(initial, true);
});

const contract = (id: string) => {
  const c = CONTRACTS.find((x) => x.id === id);
  if (!c) throw new Error(id);
  return c;
};

describe("one record across apps", () => {
  it("shows a site added in the CRM wherever service points are read", () => {
    const sp = createServicePoint({
      customerId: "cust_01",
      name: "Palm Crescent Hotels & Resorts - Al Barsha Staff Housing",
      location: "Al Barsha Staff Housing",
      address: "Al Barsha 1, Dubai",
      emirate: "Dubai",
      area: "Al Barsha",
      lat: 25.11,
      lng: 55.2,
      status: "active",
      attributes: [],
    });
    expect(sp.number).toBe("REN-SP-000323");
    // What Field Service's hook merges its query with.
    const merged = applyServicePoints(
      SERVICE_POINTS,
      useCustomerStore.getState(),
    );
    expect(merged.find((s) => s.id === sp.id)?.name).toContain("Staff Housing");
  });

  it("shares customer edits", () => {
    updateCustomer("cust_02", { tier: "platinum" });
    expect(currentCustomers().find((c) => c.id === "cust_02")?.tier).toBe(
      "platinum",
    );
  });
});

describe("contracts to service lines", () => {
  it("updates the existing line for the same site and item instead of adding one", () => {
    const plans = planServiceLines(
      contract("con_101"),
      "active",
      SERVICE_POINTS,
    );
    expect(plans.every((p) => p.kind === "update")).toBe(true);
  });

  it("adds a line for a new site and item, then stops it when the contract ends", () => {
    const sp = createServicePoint({
      customerId: "cust_13",
      name: "Al Noor Heritage Hotel - Annex",
      location: "Annex",
      address: "Bur Dubai",
      emirate: "Dubai",
      area: "Bur Dubai",
      lat: 25.26,
      lng: 55.29,
      status: "active",
      attributes: [],
    });
    const base = contract("con_101");
    const c = {
      ...base,
      id: "con_x",
      lines: [{ ...base.lines[0], id: "con_x_l1", servicePointId: sp.id }],
    };
    syncContractServiceLines(c, "active");
    const added = currentServicePoints().find((s) => s.id === sp.id);
    expect(added?.serviceLines).toHaveLength(1);
    expect(added?.serviceLines[0].contractStatus).toBe("active");

    syncContractServiceLines(c, "expired");
    const after = currentServicePoints().find((s) => s.id === sp.id);
    expect(after?.serviceLines[0].contractStatus).toBe("expired");
  });
});
