import {
  addDays,
  checkSiteLocation,
  contractStatusOn,
  daysBetween,
  isActiveCase,
  isCaseOverdue,
  lineEstimate,
  lineInService,
  type SiteLocationIssue,
  TODAY,
} from "@/features/crm";
import {
  type Appointment,
  type AppointmentStatus,
  type Contract,
  type ContractLine,
  type Customer,
  MOCK_NOW,
  type ServiceItem,
  type ServiceLine,
  type ServicePoint,
  type SupportCase,
  type WasteStreamId,
} from "@/mocks";

/** One service line at a site, with what the page shows next to it. */
export type SiteLine = {
  line: ServiceLine;
  item: ServiceItem | undefined;
  stream: WasteStreamId | null;
  /** `contractStatus` is active: Field Service schedules it. */
  inService: boolean;
  /** Monthly estimate of the contract line in force that covers it. */
  monthly: number | null;
};

/**
 * Everything the map card and the list show about one service point,
 * worked out once from the shared records (sites, customers, contracts,
 * cases and Field Service appointments).
 */
export type SiteRow = {
  sp: ServicePoint;
  customer: Customer | undefined;
  lines: SiteLine[];
  inServiceCount: number;
  /** Streams of the in-service lines, first line first. */
  streams: WasteStreamId[];
  /** Stream of the first in-service line: the pin colour. */
  mainStream: WasteStreamId | null;
  pinIssue: SiteLocationIssue | null;
  nextVisit: Appointment | null;
  lastVisit: Appointment | null;
  last30: { completed: number; failed: number; cancelled: number };
  /** Visits (not cancelled) from today to 7 days out. */
  visitsThisWeek: number;
  openWorkOrders: number;
  /** Sum of the in-service contract lines' monthly estimates at this site. */
  monthly: number;
  contracts: { id: string; number: string }[];
  openCases: number;
  overdueCases: number;
  /** Lower-cased name, number, customer and address for the search box. */
  haystack: string;
};

const OPEN: AppointmentStatus[] = [
  "scheduled",
  "confirmed",
  "en-route",
  "in-progress",
];
const CLOSED: AppointmentStatus[] = ["completed", "failed", "cancelled"];

/** Dubai calendar day (UTC+4, no daylight saving) of a timestamp. */
export function dubaiDay(iso: string) {
  return new Date(Date.parse(iso) + 4 * 3_600_000).toISOString().slice(0, 10);
}

/** Days from today to the appointment's day (negative in the past). */
function dayOffset(apt: Appointment) {
  return daysBetween(TODAY, dubaiDay(apt.windowStart));
}

export function isVisitThisWeek(apt: Appointment) {
  const d = dayOffset(apt);
  return apt.status !== "cancelled" && d >= 0 && d <= 7;
}

export function isFailedLast30(apt: Appointment) {
  const d = dayOffset(apt);
  return apt.status === "failed" && d <= 0 && d >= -30;
}

export function buildSiteRows({
  servicePoints,
  customers,
  items,
  contracts,
  cases,
  appointments,
}: {
  servicePoints: ServicePoint[];
  customers: Customer[];
  items: ServiceItem[];
  contracts: Contract[];
  cases: SupportCase[];
  appointments: Appointment[];
}): SiteRow[] {
  const customerById = new Map(customers.map((c) => [c.id, c]));
  const itemById = new Map(items.map((i) => [i.id, i]));

  // Contract lines in service today, by site. Always the derived status.
  const linesBySite = new Map<
    string,
    { contract: Contract; line: ContractLine }[]
  >();
  for (const contract of contracts) {
    const status = contractStatusOn(contract, contracts);
    for (const line of contract.lines) {
      if (!lineInService(line, status)) continue;
      const list = linesBySite.get(line.servicePointId) ?? [];
      list.push({ contract, line });
      linesBySite.set(line.servicePointId, list);
    }
  }

  const aptsBySite = new Map<string, Appointment[]>();
  for (const apt of appointments) {
    const list = aptsBySite.get(apt.servicePointId) ?? [];
    list.push(apt);
    aptsBySite.set(apt.servicePointId, list);
  }

  const casesBySite = new Map<string, SupportCase[]>();
  for (const c of cases) {
    if (!c.servicePointId || !isActiveCase(c)) continue;
    casesBySite.set(c.servicePointId, [
      ...(casesBySite.get(c.servicePointId) ?? []),
      c,
    ]);
  }

  const now = Date.parse(MOCK_NOW);

  return servicePoints.map((sp) => {
    const customer = customerById.get(sp.customerId);
    const contractLines = linesBySite.get(sp.id) ?? [];

    const lines: SiteLine[] = sp.serviceLines.map((line) => {
      const item = itemById.get(line.serviceItemId);
      const priced = contractLines.find(
        (c) => c.line.serviceItemId === line.serviceItemId,
      );
      return {
        line,
        item,
        stream: item?.stream ?? null,
        inService: line.contractStatus === "active",
        monthly: priced ? lineEstimate(priced.line, item).monthly : null,
      };
    });
    const streams = [
      ...new Set(
        lines
          .filter((l) => l.inService && l.stream)
          .map((l) => l.stream as WasteStreamId),
      ),
    ];

    const apts = [...(aptsBySite.get(sp.id) ?? [])].sort((a, b) =>
      a.windowStart.localeCompare(b.windowStart),
    );
    const nextVisit = apts.find((a) => OPEN.includes(a.status)) ?? null;
    const lastVisit =
      [...apts]
        .reverse()
        .find(
          (a) => CLOSED.includes(a.status) && Date.parse(a.windowStart) < now,
        ) ?? null;
    const last30 = { completed: 0, failed: 0, cancelled: 0 };
    for (const a of apts) {
      const d = dayOffset(a);
      if (d > 0 || d < -30) continue;
      if (a.status === "completed") last30.completed++;
      if (a.status === "failed") last30.failed++;
      if (a.status === "cancelled") last30.cancelled++;
    }
    const openWorkOrders = apts.reduce(
      (n, a) =>
        n +
        a.workOrders.filter(
          (w) => w.status === "scheduled" || w.status === "in-progress",
        ).length,
      0,
    );

    const contractsAtSite = new Map<string, string>();
    for (const { contract } of contractLines) {
      contractsAtSite.set(contract.id, contract.number);
    }
    const siteCases = casesBySite.get(sp.id) ?? [];

    return {
      sp,
      customer,
      lines,
      inServiceCount: lines.filter((l) => l.inService).length,
      streams,
      mainStream: streams[0] ?? null,
      pinIssue: checkSiteLocation(sp.lat, sp.lng),
      nextVisit,
      lastVisit,
      last30,
      visitsThisWeek: apts.filter(isVisitThisWeek).length,
      openWorkOrders,
      monthly: contractLines.reduce(
        (sum, c) =>
          sum +
          lineEstimate(c.line, itemById.get(c.line.serviceItemId)).monthly,
        0,
      ),
      contracts: [...contractsAtSite].map(([id, number]) => ({ id, number })),
      openCases: siteCases.length,
      overdueCases: siteCases.filter((c) => isCaseOverdue(c)).length,
      haystack:
        `${sp.name} ${sp.number} ${customer?.name ?? ""} ${customer?.number ?? ""} ${sp.address} ${sp.area}`.toLowerCase(),
    };
  });
}

/** The list and map filters (one set drives both). */
export type ServiceState =
  | "all"
  | "in-service"
  | "no-service"
  | "needs-pin"
  | "visits-week"
  | "failed-30";

export type SiteFilters = {
  query: string;
  status: "all" | "active" | "inactive";
  customerId: string;
  emirate: string;
  stream: string;
  state: ServiceState;
};

export const NO_FILTERS: SiteFilters = {
  query: "",
  status: "all",
  customerId: "all",
  emirate: "all",
  stream: "all",
  state: "all",
};

export function isFiltered(f: SiteFilters) {
  return (Object.keys(NO_FILTERS) as (keyof SiteFilters)[]).some(
    (k) => f[k] !== NO_FILTERS[k],
  );
}

/** Active site with no in-service line: a commercial follow-up. */
export function hasNoActiveService(row: SiteRow) {
  return row.sp.status === "active" && row.inServiceCount === 0;
}

export function matchesState(
  row: SiteRow,
  state: ServiceState,
  appointments: Map<string, Appointment[]>,
) {
  switch (state) {
    case "all":
      return true;
    case "in-service":
      return row.inServiceCount > 0;
    case "no-service":
      return hasNoActiveService(row);
    case "needs-pin":
      return row.pinIssue !== null;
    case "visits-week":
      return row.visitsThisWeek > 0;
    case "failed-30":
      return (appointments.get(row.sp.id) ?? []).some(isFailedLast30);
  }
}

export function filterRows(
  rows: SiteRow[],
  f: SiteFilters,
  appointments: Map<string, Appointment[]>,
) {
  const term = f.query.trim().toLowerCase();
  return rows.filter(
    (row) =>
      (f.status === "all" || row.sp.status === f.status) &&
      (f.customerId === "all" || row.sp.customerId === f.customerId) &&
      (f.emirate === "all" || row.sp.emirate === f.emirate) &&
      (f.stream === "all" || row.streams.includes(f.stream as WasteStreamId)) &&
      matchesState(row, f.state, appointments) &&
      (!term || row.haystack.includes(term)),
  );
}

/** Day keys from `from` to `to` days around today, inclusive. */
export function daysAround(from: number, to: number) {
  return Array.from({ length: to - from + 1 }, (_, i) =>
    addDays(TODAY, from + i),
  );
}
