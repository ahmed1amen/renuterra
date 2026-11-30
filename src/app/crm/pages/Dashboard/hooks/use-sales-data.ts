"use client";

import { useMemo } from "react";
import { useCrmLookups } from "@/app/crm/components";
import {
  pipelineDeals,
  useContracts,
  useCrmServiceItems,
  useLeads,
  useOpportunities,
  useQuotes,
  useSalesTargets,
} from "@/features/crm";

/**
 * Everything the sales dashboard reads: the pipeline deals (stage and value
 * derived once), leads, quotes and targets. No invoices (docs/product/crm.md
 * section 8). `deals` is `null` until every list has loaded.
 */
export function useSalesData() {
  const opportunities = useOpportunities();
  const quotes = useQuotes();
  const contracts = useContracts();
  const leads = useLeads();
  const targets = useSalesTargets();
  const items = useCrmServiceItems();
  const { item } = useCrmLookups();

  const deals = useMemo(() => {
    if (!opportunities.data || !quotes.data || !contracts.data || !items.data)
      return null;
    return pipelineDeals(opportunities.data, quotes.data, contracts.data, item);
  }, [opportunities.data, quotes.data, contracts.data, items.data, item]);

  const queries = [opportunities, quotes, contracts, leads, targets, items];
  const failed = queries.find((q) => q.isError);

  return {
    deals,
    leads: leads.data ?? null,
    quotes: quotes.data ?? null,
    targets: targets.data ?? null,
    error: failed?.error ?? null,
    refetch: () => {
      for (const q of queries) if (q.isError) q.refetch();
    },
  };
}
