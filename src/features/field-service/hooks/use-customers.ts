"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useSharedCustomers } from "@/features/customers";
import { fieldServiceApi } from "../api";
import { fieldServiceKeys } from "../query-keys";

/** Customers, with the session's adds and edits shared with the CRM. */
export function useCustomers() {
  const query = useQuery({
    queryKey: fieldServiceKeys.customers(),
    queryFn: fieldServiceApi.listCustomers,
  });
  const data = useSharedCustomers(query.data);
  return { ...query, data };
}

/** One customer from the shared list; `null` once loaded if there is none. */
export function useCustomer(id: string) {
  const customers = useCustomers();
  const data = useMemo(
    () =>
      customers.data
        ? (customers.data.find((c) => c.id === id) ?? null)
        : undefined,
    [customers.data, id],
  );
  return { ...customers, data };
}
