"use client";

import { useQuery } from "@tanstack/react-query";
import { crmApi } from "../api";
import { crmKeys } from "./query-keys";

/**
 * Raw fixture queries. Screens use the session-merged hooks in
 * `../session-store` (`useOpportunities`, `useQuotes`…), which add this
 * session's creates and edits on top of these.
 */

export function useOpportunitiesQuery() {
  return useQuery({
    queryKey: crmKeys.opportunities(),
    queryFn: crmApi.listOpportunities,
  });
}

export function useQuotesQuery() {
  return useQuery({ queryKey: crmKeys.quotes(), queryFn: crmApi.listQuotes });
}

export function useContractsQuery() {
  return useQuery({
    queryKey: crmKeys.contracts(),
    queryFn: crmApi.listContracts,
  });
}

export function useCasesQuery() {
  return useQuery({ queryKey: crmKeys.cases(), queryFn: crmApi.listCases });
}

export function useLeadInteractionsQuery() {
  return useQuery({
    queryKey: crmKeys.leadInteractions(),
    queryFn: crmApi.listLeadInteractions,
  });
}

export function useCrmCustomersQuery() {
  return useQuery({
    queryKey: crmKeys.customers(),
    queryFn: crmApi.listCustomers,
  });
}

export function useCrmServicePointsQuery() {
  return useQuery({
    queryKey: crmKeys.servicePoints(),
    queryFn: crmApi.listServicePoints,
  });
}

export function useSalesTargetsQuery() {
  return useQuery({
    queryKey: crmKeys.salesTargets(),
    queryFn: crmApi.listSalesTargets,
  });
}

export function useRateBookQuery() {
  return useQuery({
    queryKey: crmKeys.rateBook(),
    queryFn: crmApi.getRateBook,
  });
}

/** The service catalogue, sorted by code. */
export function useCrmServiceItems() {
  return useQuery({
    queryKey: crmKeys.serviceItems(),
    queryFn: crmApi.listServiceItems,
  });
}

export function useCrmContainerTypes() {
  return useQuery({
    queryKey: crmKeys.containerTypes(),
    queryFn: crmApi.listContainerTypes,
  });
}
