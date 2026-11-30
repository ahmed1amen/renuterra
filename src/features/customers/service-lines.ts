/**
 * How a CRM contract maps onto Field Service: each contract line is one
 * service line on its service point, keyed by service point × service item,
 * so a renewal or a new version updates the line that is already there
 * instead of adding a second one (docs/product/crm.md section 5).
 */
import type {
  Contract,
  ContractLine,
  ServiceLine,
  ServicePoint,
} from "@/mocks";

export type ServiceLineStatus = ServiceLine["contractStatus"];

/** The service line a contract line schedules, before it has an id. */
export function serviceLineFrom(
  contract: Pick<Contract, "entity">,
  line: ContractLine,
): Omit<ServiceLine, "id"> {
  return {
    serviceItemId: line.serviceItemId,
    quantity: line.quantity,
    frequency: line.frequency,
    days: line.days,
    window: line.window,
    containerIds: [],
    entity: contract.entity,
    timeWindow: { kind: "none" },
    fillRate: null,
    contractStatus: "active",
  };
}

/** The line on a site that a contract line maps to (same service item). */
export function matchingServiceLine(
  servicePoint: Pick<ServicePoint, "serviceLines">,
  line: Pick<ContractLine, "serviceItemId">,
) {
  return servicePoint.serviceLines.find(
    (l) => l.serviceItemId === line.serviceItemId,
  );
}

export type ServiceLinePlan =
  | {
      kind: "update";
      servicePointId: string;
      lineId: string;
      changes: Partial<ServiceLine>;
    }
  | { kind: "add"; servicePointId: string; line: ServiceLine };

/**
 * What a contract changing status does to Field Service. Put in force: each
 * line updates the matching service line (or adds one) and makes it active.
 * Ended (expired, terminated, superseded): each matching line stops.
 */
export function planServiceLines(
  contract: Contract,
  status: ServiceLineStatus,
  servicePoints: ServicePoint[],
): ServiceLinePlan[] {
  const plans: ServiceLinePlan[] = [];
  for (const line of contract.lines) {
    const sp = servicePoints.find((s) => s.id === line.servicePointId);
    if (!sp) continue;
    const existing = matchingServiceLine(sp, line);
    if (status === "active") {
      const scheduled = serviceLineFrom(contract, line);
      if (existing) {
        plans.push({
          kind: "update",
          servicePointId: sp.id,
          lineId: existing.id,
          changes: {
            quantity: scheduled.quantity,
            frequency: scheduled.frequency,
            days: scheduled.days,
            window: scheduled.window,
            entity: scheduled.entity,
            contractStatus: "active",
          },
        });
      } else {
        plans.push({
          kind: "add",
          servicePointId: sp.id,
          line: { ...scheduled, id: `sl_${line.id}` },
        });
      }
    } else if (existing) {
      plans.push({
        kind: "update",
        servicePointId: sp.id,
        lineId: existing.id,
        changes: { contractStatus: status },
      });
    }
  }
  return plans;
}
