import { StatusPill, type StatusTone } from "@/components/shared";
import type {
  AppointmentServiceType,
  AppointmentStatus,
  CountUnit,
  DayOfWeek,
  ServiceLine,
  WasteStreamId,
} from "@/mocks";

/** Appointment status labels and tones, the same as Field Service shows. */
export const APPOINTMENT_STATUS: Record<
  AppointmentStatus,
  { label: string; tone: StatusTone }
> = {
  scheduled: { label: "Scheduled", tone: "neutral" },
  confirmed: { label: "Confirmed", tone: "neutral" },
  "en-route": { label: "En route", tone: "info" },
  "in-progress": { label: "In progress", tone: "info" },
  completed: { label: "Completed", tone: "success" },
  failed: { label: "Failed visit", tone: "destructive" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export function AppointmentStatusPill({
  status,
}: {
  status: AppointmentStatus;
}) {
  const s = APPOINTMENT_STATUS[status];
  return (
    <StatusPill tone={s.tone} dot>
      {s.label}
    </StatusPill>
  );
}

export const SERVICE_TYPE: Record<AppointmentServiceType, string> = {
  collection: "Collection",
  delivery: "Container delivery",
  swap: "Container swap",
  removal: "Container removal",
  inspection: "Inspection",
};

const UNIT: Record<CountUnit, [one: string, many: string]> = {
  lift: ["lift", "lifts"],
  trip: ["trip", "trips"],
  bag: ["bag", "bags"],
  box: ["box", "boxes"],
  drum: ["drum", "drums"],
  litre: ["litre", "litres"],
  container: ["container", "containers"],
  kg: ["kg", "kg"],
};

/** "8 lifts", "1 bag". */
export function formatCountUnit(count: number, unit: CountUnit | undefined) {
  if (!unit) return `${count}`;
  const [one, many] = UNIT[unit];
  return `${count.toLocaleString("en-AE")} ${count === 1 ? one : many}`;
}

const DAY: Record<DayOfWeek, string> = {
  mon: "Mon",
  tue: "Tue",
  wed: "Wed",
  thu: "Thu",
  fri: "Fri",
  sat: "Sat",
  sun: "Sun",
};

export function formatDays(line: Pick<ServiceLine, "frequency" | "days">) {
  if (line.frequency !== "weekly" || !line.days.length) return null;
  return line.days.map((d) => DAY[d]).join(", ");
}

/** "05:00 to 10:00", "before 07:00", or `null` when the line has none. */
export function formatTimeWindow(line: Pick<ServiceLine, "timeWindow">) {
  const w = line.timeWindow;
  switch (w.kind) {
    case "none":
      return null;
    case "before":
      return `before ${w.to}`;
    case "after":
      return `after ${w.from}`;
    case "range":
      return `${w.from} to ${w.to}`;
  }
}

/**
 * Pin body per waste stream. Literal class names so Tailwind generates them;
 * the colours are the fixed stream tokens.
 */
export const STREAM_FILL: Record<WasteStreamId, string> = {
  general: "fill-stream-general",
  recyclable: "fill-stream-recyclable",
  food: "fill-stream-food",
  medical: "fill-stream-medical",
  hazardous: "fill-stream-hazardous",
  cd: "fill-stream-cd",
};

/** A site with no in-service line. */
export const NO_SERVICE_FILL = "fill-muted-foreground";
