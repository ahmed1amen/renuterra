import { monthlyRecurring } from "@/features/crm";
import type { Contract } from "@/mocks";

/**
 * Yearly value of a contract in force: recurring contracts (MRR and yearly
 * subscriptions) count their annual value; lump-sum and one-time count 0,
 * the same basis as the account-manager report (docs/product/crm.md section 8).
 */
export function contractedPerYear(contract: Contract) {
  return monthlyRecurring(contract.revenueType, contract.value) * 12;
}
