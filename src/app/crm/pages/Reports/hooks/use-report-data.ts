"use client";

import { useMemo } from "react";
import { useCrmLookups } from "@/app/crm/components";
import type { PipelineDeal } from "@/features/crm";
import {
  pipelineDeals,
  useCases,
  useContracts,
  useCrmCustomers,
  useCrmServiceItems,
  useLeads,
  useOpportunities,
  useQuotes,
  useSalesTargets,
} from "@/features/crm";
import type {
  Contract,
  Customer,
  Lead,
  Quote,
  SalesTarget,
  SupportCase,
} from "@/mocks";

export type ReportData = {
  deals: PipelineDeal[];
  leads: Lead[];
  quotes: Quote[];
  contracts: Contract[];
  targets: SalesTarget[];
  cases: SupportCase[];
  customers: Customer[];
};

/**
 * Everything the sales reports read, merged with this session's edits. No
 * invoices (docs/product/crm.md section 8). `data` is `null` until every list
 * has loaded.
 */
export function useReportData() {
  const opportunities = useOpportunities();
  const quotes = useQuotes();
  const contracts = useContracts();
  const leads = useLeads();
  const targets = useSalesTargets();
  const cases = useCases();
  const customers = useCrmCustomers();
  const items = useCrmServiceItems();
  const { item } = useCrmLookups();

  const data = useMemo<ReportData | null>(() => {
    if (
      !opportunities.data ||
      !quotes.data ||
      !contracts.data ||
      !leads.data ||
      !targets.data ||
      !cases.data ||
      !customers.data ||
      !items.data
    )
      return null;
    return {
      deals: pipelineDeals(
        opportunities.data,
        quotes.data,
        contracts.data,
        item,
      ),
      leads: leads.data,
      quotes: quotes.data,
      contracts: contracts.data,
      targets: targets.data,
      cases: cases.data,
      customers: customers.data,
    };
  }, [
    opportunities.data,
    quotes.data,
    contracts.data,
    leads.data,
    targets.data,
    cases.data,
    customers.data,
    items.data,
    item,
  ]);

  const queries = [
    opportunities,
    quotes,
    contracts,
    leads,
    targets,
    cases,
    customers,
    items,
  ];
  const failed = queries.find((q) => q.isError);

  return {
    data,
    error: failed?.error ?? null,
    refetch: () => {
      for (const q of queries) if (q.isError) q.refetch();
    },
  };
}
