/**
 * Sales reporting (docs/product/crm.md section 8). Nothing here needs
 * invoices: every number comes from leads, opportunities, quotes, contracts,
 * cases and targets.
 */
import type {
  Contract,
  Customer,
  Lead,
  LeadSource,
  Opportunity,
  OpportunityStage,
  Quote,
  RevenueType,
  SalesTarget,
  SupportCase,
  User,
} from "@/mocks";
import { isActiveCase } from "./case-rules";
import { contractStatusOn, daysToEnd, isInForce } from "./contract-rules";
import { daysBetween, monthKey, TODAY } from "./dates";
import {
  bestQuote,
  deriveStage,
  OPEN_STAGES,
  periodDate,
  probabilityFor,
  STAGE_ORDER,
  weightedValue,
} from "./pipeline";
import {
  monthlyEstimate,
  monthlyRecurring,
  valueByRevenueType,
} from "./quote-math";

/** An opportunity with everything the pipeline screens need, derived once. */
export type PipelineDeal = {
  opp: Opportunity;
  stage: OpportunityStage;
  quotes: Quote[];
  /** Best quote's value, else the opportunity's own. */
  value: number;
  weighted: number;
  /** The day it counts in a period (won, lost or created). */
  periodDay: string;
};

export function pipelineDeals(
  opportunities: Opportunity[],
  quotes: Quote[],
  contracts: Contract[],
  itemKg: (id: string) => { estKgPerUnit: number } | undefined,
): PipelineDeal[] {
  return opportunities.map((opp) => {
    const own = quotes.filter((q) => q.opportunityId === opp.id);
    const stage = deriveStage(opp, quotes, contracts);
    const best = bestQuote(own);
    const value = best
      ? valueByRevenueType(
          best.revenueType,
          monthlyEstimate(best.lines, itemKg),
          best.yearlyFee,
        )
      : opp.value;
    return {
      opp,
      stage,
      quotes: own,
      value,
      // Probability follows the derived stage (never below its default).
      weighted: weightedValue(value, probabilityFor(stage, opp.probability)),
      periodDay: periodDate(opp, stage),
    };
  });
}

export type Period = "month" | "quarter" | "year" | "all";

export const PERIOD_LABEL: Record<Period, string> = {
  month: "This month",
  quarter: "This quarter",
  year: "This year",
  all: "All time",
};

export function periodStart(period: Period, today = TODAY) {
  const [y, m] = today.split("-").map(Number);
  if (period === "month") return `${today.slice(0, 7)}-01`;
  if (period === "quarter") {
    const q = Math.floor((m - 1) / 3) * 3 + 1;
    return `${y}-${String(q).padStart(2, "0")}-01`;
  }
  if (period === "year") return `${y}-01-01`;
  return "0000-01-01";
}

export function inPeriod(day: string, period: Period, today = TODAY) {
  const d = day.slice(0, 10);
  return d >= periodStart(period, today) && d <= today;
}

const isSer = (t: RevenueType) => t === "ser" || t === "one-time";

export type DashboardFilter = { period: Period; ownerId: string | null };

export function dashboardMetrics(
  deals: PipelineDeal[],
  leads: Lead[],
  quotes: Quote[],
  { period, ownerId }: DashboardFilter,
  today = TODAY,
) {
  const mine = (owner: string) => !ownerId || owner === ownerId;
  const scoped = deals.filter((d) => mine(d.opp.ownerId));
  const inP = scoped.filter((d) => inPeriod(d.periodDay, period, today));
  const open = scoped.filter((d) => OPEN_STAGES.includes(d.stage));
  const won = inP.filter((d) => d.stage === "won");
  const lost = inP.filter((d) => d.stage === "lost");
  const periodLeads = leads.filter(
    (l) => mine(l.ownerId) && inPeriod(l.createdAt, period, today),
  );
  const periodQuotes = quotes.filter(
    (q) => mine(q.ownerId) && inPeriod(q.createdAt, period, today),
  );
  const wonValue = sum(won.map((d) => d.value));

  const funnel = STAGE_ORDER.map((stage) => {
    const at = (OPEN_STAGES.includes(stage) ? open : inP).filter(
      (d) => d.stage === stage,
    );
    return { stage, count: at.length, value: sum(at.map((d) => d.value)) };
  });

  // Expected revenue: open deals by expected close month, next 6 months.
  const months = Array.from({ length: 6 }, (_, i) => {
    const day = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
    day.setUTCMonth(day.getUTCMonth() + i);
    return day.toISOString().slice(0, 7);
  });
  const expected = months.map((month) => {
    const at = open.filter((d) => monthKey(d.opp.expectedCloseDate) === month);
    return {
      month,
      value: sum(at.map((d) => d.value)),
      weighted: sum(at.map((d) => d.weighted)),
    };
  });

  const sources = new Map<LeadSource, number>();
  for (const l of periodLeads)
    sources.set(l.source, (sources.get(l.source) ?? 0) + 1);

  return {
    leads: periodLeads.length,
    quotes: periodQuotes.length,
    openCount: open.length,
    openPipeline: sum(open.map((d) => d.value)),
    weightedForecast: sum(open.map((d) => d.weighted)),
    wonCount: won.length,
    lostCount: lost.length,
    wonValue,
    winRate:
      won.length + lost.length ? won.length / (won.length + lost.length) : null,
    newMrr: sum(won.map((d) => monthlyRecurring(d.opp.revenueType, d.value))),
    serWon: sum(
      won.filter((d) => isSer(d.opp.revenueType)).map((d) => d.value),
    ),
    conversionRate: periodLeads.length ? won.length / periodLeads.length : null,
    avgDeal: won.length ? wonValue / won.length : null,
    funnel,
    expected,
    closingSoon: open
      .filter((d) => {
        const days = daysBetween(today, d.opp.expectedCloseDate);
        return days >= 0 && days <= 30;
      })
      .sort((a, b) =>
        a.opp.expectedCloseDate.localeCompare(b.opp.expectedCloseDate),
      )
      .slice(0, 8),
    stale: open
      .filter((d) => daysBetween(d.opp.updatedAt, today) > 30)
      .sort((a, b) => a.opp.updatedAt.localeCompare(b.opp.updatedAt))
      .slice(0, 5),
    sources: [...sources.entries()]
      .map(([source, count]) => ({ source, count }))
      .sort((a, b) => b.count - a.count),
  };
}

export type RepScore = {
  userId: string;
  won: number;
  lost: number;
  open: number;
  wonValue: number;
  openValue: number;
  winRate: number | null;
  avgDeal: number | null;
};

/** Per salesperson, deals that count in the period, best first. */
export function achievers(
  deals: PipelineDeal[],
  period: Period,
  today = TODAY,
) {
  const by = new Map<string, PipelineDeal[]>();
  for (const d of deals)
    by.set(d.opp.ownerId, [...(by.get(d.opp.ownerId) ?? []), d]);
  const rows: RepScore[] = [];
  for (const [userId, list] of by) {
    const inP = list.filter((d) => inPeriod(d.periodDay, period, today));
    const won = inP.filter((d) => d.stage === "won");
    const lost = inP.filter((d) => d.stage === "lost");
    const open = list.filter((d) => OPEN_STAGES.includes(d.stage));
    const wonValue = sum(won.map((d) => d.value));
    rows.push({
      userId,
      won: won.length,
      lost: lost.length,
      open: open.length,
      wonValue,
      openValue: sum(open.map((d) => d.value)),
      winRate:
        won.length + lost.length
          ? won.length / (won.length + lost.length)
          : null,
      avgDeal: won.length ? wonValue / won.length : null,
    });
  }
  return rows.sort((a, b) => b.wonValue - a.wonValue || b.won - a.won);
}

/** Yearly target = (monthly MRR + monthly SER) × 12. */
export function yearlyTarget(
  t: Pick<SalesTarget, "mrrMonthly" | "serMonthly">,
) {
  return (t.mrrMonthly + t.serMonthly) * 12;
}

export type TargetProgress = {
  mrrTarget: number;
  mrrActual: number;
  serTarget: number;
  serActual: number;
  yearTarget: number;
  /** Won value this year to date. */
  yearActual: number;
  /** Average of the two monthly percentages, capped at 100% each; `null` with no target. */
  score: number | null;
};

/** This month's new MRR and SER against the monthly targets, plus year to date. */
export function targetProgress(
  deals: PipelineDeal[],
  targets: SalesTarget[],
  userId: string | null,
  today = TODAY,
): TargetProgress {
  const year = Number(today.slice(0, 4));
  const ts = targets.filter(
    (t) => t.year === year && (!userId || t.userId === userId),
  );
  const won = deals.filter(
    (d) => d.stage === "won" && (!userId || d.opp.ownerId === userId),
  );
  const thisMonth = won.filter((d) => inPeriod(d.periodDay, "month", today));
  const mrrTarget = sum(ts.map((t) => t.mrrMonthly));
  const serTarget = sum(ts.map((t) => t.serMonthly));
  const mrrActual = sum(
    thisMonth.map((d) => monthlyRecurring(d.opp.revenueType, d.value)),
  );
  const serActual = sum(
    thisMonth.filter((d) => isSer(d.opp.revenueType)).map((d) => d.value),
  );
  const pct = (a: number, t: number) => (t ? Math.min(1, a / t) : null);
  const parts = [pct(mrrActual, mrrTarget), pct(serActual, serTarget)].filter(
    (p): p is number => p !== null,
  );
  return {
    mrrTarget,
    mrrActual,
    serTarget,
    serActual,
    yearTarget: sum(ts.map(yearlyTarget)),
    yearActual: sum(
      won
        .filter((d) => inPeriod(d.periodDay, "year", today))
        .map((d) => d.value),
    ),
    score: parts.length ? sum(parts) / parts.length : null,
  };
}

/** Won deals per month of `year`: count, new MRR, SER and total value. */
export function monthlyWonTrend(
  deals: PipelineDeal[],
  userId: string | null,
  year = Number(TODAY.slice(0, 4)),
) {
  return Array.from({ length: 12 }, (_, i) => {
    const month = `${year}-${String(i + 1).padStart(2, "0")}`;
    const won = deals.filter(
      (d) =>
        d.stage === "won" &&
        (!userId || d.opp.ownerId === userId) &&
        monthKey(d.periodDay) === month,
    );
    return {
      month,
      deals: won,
      count: won.length,
      newMrr: sum(won.map((d) => monthlyRecurring(d.opp.revenueType, d.value))),
      ser: sum(won.filter((d) => isSer(d.opp.revenueType)).map((d) => d.value)),
      total: sum(won.map((d) => d.value)),
    };
  });
}

export type KamRow = {
  user: User;
  customers: Customer[];
  activeContracts: Contract[];
  /** Monthly value of the contracts in force. */
  contractedMonthly: number;
  openPipeline: number;
  /** In force, ending within 90 days, not flagged no-renewal. */
  renewalsDue: Contract[];
  openCases: SupportCase[];
};

/** One row per account manager with at least one customer. */
export function kamReport(
  users: User[],
  customers: Customer[],
  contracts: Contract[],
  deals: PipelineDeal[],
  cases: SupportCase[],
  today = TODAY,
): KamRow[] {
  return users
    .map((user) => {
      const mine = customers.filter((c) => c.kamId === user.id);
      const ids = new Set(mine.map((c) => c.id));
      const active = contracts.filter(
        (c) =>
          ids.has(c.customerId) &&
          isInForce(contractStatusOn(c, contracts, today)),
      );
      return {
        user,
        customers: mine,
        activeContracts: active,
        contractedMonthly: sum(
          active.map((c) =>
            c.revenueType === "ser" || c.revenueType === "one-time"
              ? 0
              : c.value / 12,
          ),
        ),
        openPipeline: sum(
          deals
            .filter(
              (d) =>
                OPEN_STAGES.includes(d.stage) &&
                d.opp.customerId &&
                ids.has(d.opp.customerId),
            )
            .map((d) => d.value),
        ),
        renewalsDue: active.filter(
          (c) => !c.noRenewal && daysToEnd(c, today) <= 90,
        ),
        openCases: cases.filter(
          (c) => c.customerId && ids.has(c.customerId) && isActiveCase(c),
        ),
      };
    })
    .filter((row) => row.customers.length);
}

function sum(values: number[]) {
  return values.reduce((a, b) => a + b, 0);
}
