"use client";

import { useMemo } from "react";
import {
  useCrmContainerTypes,
  useCrmCustomers,
  useCrmServiceItems,
  useCrmServicePoints,
} from "@/features/crm";
import {
  type ContainerType,
  type Customer,
  type ServiceItem,
  type ServicePoint,
  USERS,
  type User,
} from "@/mocks";

/**
 * Id → record maps the CRM screens use to show names next to ids: customers,
 * service points, service items, container types and users. `ready` is
 * false until every list has loaded.
 */
export function useCrmLookups() {
  const customers = useCrmCustomers();
  const servicePoints = useCrmServicePoints();
  const items = useCrmServiceItems();
  const containerTypes = useCrmContainerTypes();

  return useMemo(() => {
    const byId = <T extends { id: string }>(list: T[] | undefined) =>
      new Map((list ?? []).map((r) => [r.id, r]));
    const customerMap = byId<Customer>(customers.data);
    const spMap = byId<ServicePoint>(servicePoints.data);
    const itemMap = byId<ServiceItem>(items.data);
    const containerMap = byId<ContainerType>(containerTypes.data);
    const userMap = byId<User>(USERS);
    return {
      ready: Boolean(
        customers.data &&
          servicePoints.data &&
          items.data &&
          containerTypes.data,
      ),
      customers: customers.data ?? [],
      servicePoints: servicePoints.data ?? [],
      items: items.data ?? [],
      containerTypes: containerTypes.data ?? [],
      customer: (id: string | null | undefined) =>
        id ? customerMap.get(id) : undefined,
      servicePoint: (id: string | null | undefined) =>
        id ? spMap.get(id) : undefined,
      item: (id: string | null | undefined) =>
        id ? itemMap.get(id) : undefined,
      containerType: (id: string | null | undefined) =>
        id ? containerMap.get(id) : undefined,
      user: (id: string | null | undefined) =>
        id ? userMap.get(id) : undefined,
      /** Sites of one customer. */
      sitesOf: (customerId: string) =>
        (servicePoints.data ?? []).filter((sp) => sp.customerId === customerId),
    };
  }, [customers.data, servicePoints.data, items.data, containerTypes.data]);
}

export type CrmLookups = ReturnType<typeof useCrmLookups>;

/** Sales people (owners, account managers) for pickers. */
export const SALES_USERS = USERS.filter(
  (u) => u.role === "sales" || u.role === "manager",
);

/** Everyone who can take a case. */
export const CASE_ASSIGNEES = USERS.filter(
  (u) =>
    u.role === "customer-service" ||
    u.role === "credit-control" ||
    u.role === "sales",
);
