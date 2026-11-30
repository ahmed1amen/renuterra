/**
 * CRM data access used by the prototype screens.
 *
 * Today every function resolves from `@/mocks`. To point the screens at the
 * real backend, swap these bodies for `Api.*` calls: the hooks and screens
 * that consume them stay untouched.
 */
import { ApiError } from "@/lib/api/errors";
import {
  ACTIVITIES,
  type Activity,
  CONTACTS,
  CONTAINER_TYPES,
  CONTRACTS,
  type Contact,
  type ContainerType,
  type Contract,
  CUSTOMERS,
  type Customer,
  DEALS,
  type Deal,
  LEAD_INTERACTIONS,
  LEADS,
  type Lead,
  type LeadInteraction,
  mockFetch,
  OPPORTUNITIES,
  type Opportunity,
  QUOTES,
  type Quote,
  RATE_BOOK,
  type RateBook,
  SALES_TARGETS,
  type SalesTarget,
  SERVICE_ITEMS,
  SERVICE_POINTS,
  type ServiceItem,
  type ServicePoint,
  SUPPORT_CASES,
  type SupportCase,
} from "@/mocks";

export const crmApi = {
  listLeads: (): Promise<Lead[]> => mockFetch(LEADS),

  getLead: async (id: string): Promise<Lead> => {
    const lead = await mockFetch(LEADS.find((l) => l.id === id) ?? null);
    if (!lead) throw new ApiError(`Lead ${id} not found`, 404, null);
    return lead;
  },

  listContacts: (): Promise<Contact[]> => mockFetch(CONTACTS),

  listDeals: (): Promise<Deal[]> => mockFetch(DEALS),

  listActivities: (): Promise<Activity[]> =>
    mockFetch(
      [...ACTIVITIES].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)),
    ),

  listLeadInteractions: (): Promise<LeadInteraction[]> =>
    mockFetch(LEAD_INTERACTIONS),

  listOpportunities: (): Promise<Opportunity[]> => mockFetch(OPPORTUNITIES),

  listQuotes: (): Promise<Quote[]> => mockFetch(QUOTES),

  listContracts: (): Promise<Contract[]> => mockFetch(CONTRACTS),

  listCases: (): Promise<SupportCase[]> => mockFetch(SUPPORT_CASES),

  listSalesTargets: (): Promise<SalesTarget[]> => mockFetch(SALES_TARGETS),

  getRateBook: (): Promise<RateBook> => mockFetch(RATE_BOOK),

  /** The same customer records Field Service reads. */
  listCustomers: (): Promise<Customer[]> =>
    mockFetch([...CUSTOMERS].sort((a, b) => a.name.localeCompare(b.name))),

  listServicePoints: (): Promise<ServicePoint[]> => mockFetch(SERVICE_POINTS),

  listServiceItems: (): Promise<ServiceItem[]> =>
    mockFetch([...SERVICE_ITEMS].sort((a, b) => a.code.localeCompare(b.code))),

  listContainerTypes: (): Promise<ContainerType[]> =>
    mockFetch(CONTAINER_TYPES),
};
