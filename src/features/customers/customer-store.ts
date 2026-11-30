"use client";

/**
 * Customers and service points are one record across the platform: the CRM
 * and Field Service read the same fixtures and the same session changes from
 * here. Add a site in the CRM and Field Service sees it; activate a contract
 * and its lines show up as service lines on the site.
 *
 * Prototype-grade like the other stores: fixtures stay untouched, changes
 * live in memory and reset on reload.
 */
import { useMemo } from "react";
import { create } from "zustand";
import { nextNumber } from "@/lib/numbering";
import {
  type Contract,
  CUSTOMERS,
  type Customer,
  MOCK_NOW,
  SERVICE_POINTS,
  type ServiceLine,
  type ServicePoint,
} from "@/mocks";
import { planServiceLines, type ServiceLineStatus } from "./service-lines";

type CustomerState = {
  addedCustomers: Customer[];
  customerPatches: Record<string, Partial<Customer>>;
  addedServicePoints: ServicePoint[];
  servicePointPatches: Record<
    string,
    Partial<Omit<ServicePoint, "serviceLines">>
  >;
  /** Service lines added on a site this session, by service point id. */
  addedLines: Record<string, ServiceLine[]>;
  /** Changes to existing service lines, by line id. */
  linePatches: Record<string, Partial<ServiceLine>>;
};

export const useCustomerStore = create<CustomerState>(() => ({
  addedCustomers: [],
  customerPatches: {},
  addedServicePoints: [],
  servicePointPatches: {},
  addedLines: {},
  linePatches: {},
}));

/** Fixture (or fetched) customers with this session's adds and edits. */
export function applyCustomers(base: Customer[], s: CustomerState) {
  const ids = new Set(s.addedCustomers.map((c) => c.id));
  return [...s.addedCustomers, ...base.filter((c) => !ids.has(c.id))].map(
    (c) => (s.customerPatches[c.id] ? { ...c, ...s.customerPatches[c.id] } : c),
  );
}

/** Fixture (or fetched) sites with this session's adds, edits and lines. */
export function applyServicePoints(base: ServicePoint[], s: CustomerState) {
  const ids = new Set(s.addedServicePoints.map((sp) => sp.id));
  return [...s.addedServicePoints, ...base.filter((sp) => !ids.has(sp.id))].map(
    (sp) => {
      const patched = s.servicePointPatches[sp.id]
        ? { ...sp, ...s.servicePointPatches[sp.id] }
        : sp;
      const lines = [...patched.serviceLines, ...(s.addedLines[sp.id] ?? [])];
      return {
        ...patched,
        serviceLines: lines.map((l) =>
          s.linePatches[l.id] ? { ...l, ...s.linePatches[l.id] } : l,
        ),
      };
    },
  );
}

/** Merge a customers query with the session (both apps use this). */
export function useSharedCustomers(data: Customer[] | undefined) {
  const state = useCustomerStore();
  return useMemo(
    () => (data ? applyCustomers(data, state) : undefined),
    [data, state],
  );
}

/** Merge a service points query with the session (both apps use this). */
export function useSharedServicePoints(data: ServicePoint[] | undefined) {
  const state = useCustomerStore();
  return useMemo(
    () => (data ? applyServicePoints(data, state) : undefined),
    [data, state],
  );
}

/** Everything right now, for workflows and numbering. */
export function currentCustomers() {
  return applyCustomers(CUSTOMERS, useCustomerStore.getState());
}

export function currentServicePoints() {
  return applyServicePoints(SERVICE_POINTS, useCustomerStore.getState());
}

let seq = 1;

export type CustomerInput = Omit<Customer, "id" | "number" | "createdAt">;

export function createCustomer(input: CustomerInput): Customer {
  const customer: Customer = {
    ...input,
    id: `cust_new_${seq++}`,
    number: nextNumber(
      "REN-CUST-",
      currentCustomers().map((c) => c.number),
    ),
    createdAt: MOCK_NOW,
  };
  useCustomerStore.setState((s) => ({
    addedCustomers: [customer, ...s.addedCustomers],
  }));
  return customer;
}

export function updateCustomer(id: string, changes: Partial<Customer>) {
  useCustomerStore.setState((s) => ({
    customerPatches: {
      ...s.customerPatches,
      [id]: { ...s.customerPatches[id], ...changes },
    },
  }));
}

/** Passive with a reason, or back to active with `null`. */
export function setCustomerPassive(customer: Customer, reason: string | null) {
  updateCustomer(customer.id, {
    status: reason ? "passive" : "active",
    passiveReason: reason,
  });
}

export type ServicePointInput = Omit<
  ServicePoint,
  "id" | "number" | "serviceLines"
>;

export function createServicePoint(input: ServicePointInput): ServicePoint {
  const sp: ServicePoint = {
    ...input,
    id: `sp_new_${seq++}`,
    number: nextNumber(
      "REN-SP-",
      currentServicePoints().map((s) => s.number),
    ),
    serviceLines: [],
  };
  useCustomerStore.setState((s) => ({
    addedServicePoints: [sp, ...s.addedServicePoints],
  }));
  return sp;
}

export function updateServicePoint(
  id: string,
  changes: Partial<Omit<ServicePoint, "serviceLines">>,
) {
  useCustomerStore.setState((s) => ({
    servicePointPatches: {
      ...s.servicePointPatches,
      [id]: { ...s.servicePointPatches[id], ...changes },
    },
  }));
}

/**
 * Put a contract's lines into Field Service (`active`) or take them out
 * (`expired`). One service line per site × service item.
 */
export function syncContractServiceLines(
  contract: Contract,
  status: ServiceLineStatus,
) {
  const plans = planServiceLines(contract, status, currentServicePoints());
  if (!plans.length) return;
  useCustomerStore.setState((s) => {
    const addedLines = { ...s.addedLines };
    const linePatches = { ...s.linePatches };
    for (const plan of plans) {
      if (plan.kind === "add") {
        addedLines[plan.servicePointId] = [
          ...(addedLines[plan.servicePointId] ?? []),
          plan.line,
        ];
      } else {
        linePatches[plan.lineId] = {
          ...linePatches[plan.lineId],
          ...plan.changes,
        };
      }
    }
    return { addedLines, linePatches };
  });
}
