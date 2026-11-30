/**
 * Typed fake data for the app screens and tests.
 *
 * Every fixture is a JSON file in `./data`: edit those, not this. Nothing here
 * talks to the network; `mockFetch` only adds latency and honours the active
 * `MockScenario` so screens can demo their loading/empty/error UI.
 */
export { ACTIVITIES } from "./activities";
export { APPOINTMENTS } from "./appointments";
export { SUPPORT_CASES } from "./cases";
export { CONTACTS } from "./contacts";
export { CONTAINER_TYPES } from "./container-types";
export { CONTAINERS } from "./containers";
export { CONTRACTS } from "./contracts";
export { CUSTOMERS, findCustomer } from "./customers";
export { DEAL_STAGES, DEALS } from "./deals";
export { LEAD_INTERACTIONS } from "./lead-interactions";
export { LEADS } from "./leads";
export { MOCK_NOW, mockFetch } from "./mock-fetch";
export { OPPORTUNITIES } from "./opportunities";
export { OPS_MASTERS } from "./ops-masters";
export { QUOTES } from "./quotes";
export { RATE_BOOK } from "./rate-book";
export { ROUTE_INSTANCES } from "./route-instances";
export { ROUTE_ASSIGNMENTS, ROUTES } from "./routes";
export { SALES_TARGETS } from "./sales-targets";
export {
  DEFAULT_MOCK_SCENARIO,
  isMockScenario,
  MOCK_SCENARIOS,
  type MockScenario,
  useMockScenarioStore,
} from "./scenario";
export { findServiceItem, SERVICE_ITEMS } from "./service-items";
export { findServicePoint, SERVICE_POINTS } from "./service-points";
export { SHIFT_TEMPLATES, SHIFTS } from "./shifts";
export { findTechnician, TECHNICIANS } from "./technicians";
export type * from "./types";
export { findUser, USERS } from "./users";
export { VEHICLES } from "./vehicles";
export { VISIT_HISTORY } from "./visit-history";
