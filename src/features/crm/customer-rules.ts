/**
 * Customer, service point and contact rules (docs/product/crm.md section 6).
 * Same rules as the current CRM's site-location, naming and UAE phone checks.
 */
import type { BillingEntity, Customer, ServicePoint } from "@/mocks";

export type SiteLocationIssue =
  | "missing"
  | "zero"
  | "swapped"
  | "default-point"
  | "outside-uae";

export const SITE_LOCATION_ISSUE: Record<SiteLocationIssue, string> = {
  missing: "No map pin",
  zero: "Pin is at 0, 0",
  swapped: "Latitude and longitude look swapped",
  "default-point": "Pin is the default Dubai point, not the site",
  "outside-uae": "Pin is outside the UAE",
};

/** Dubai's centre: where an untouched map picker drops its pin. */
const DEFAULT_POINT = { lat: 25.2048, lng: 55.2708 };

/** Why a site's pin can't be trusted, or `null` when it is fine. */
export function checkSiteLocation(
  lat: number | null | undefined,
  lng: number | null | undefined,
): SiteLocationIssue | null {
  if (lat == null || lng == null || Number.isNaN(lat) || Number.isNaN(lng)) {
    return "missing";
  }
  if (lat === 0 && lng === 0) return "zero";
  if (lat > 50) return "swapped";
  if (
    Math.abs(lat - DEFAULT_POINT.lat) < 0.00005 &&
    Math.abs(lng - DEFAULT_POINT.lng) < 0.00005
  ) {
    return "default-point";
  }
  if (lat < 22 || lat > 26.5 || lng < 51 || lng > 56.6) return "outside-uae";
  return null;
}

/**
 * A service point is named "Customer name - Location"; both parts at least 2
 * characters. Returns an error message, or `null` when the name is fine.
 */
export function checkServicePointName(name: string) {
  const [entity, ...rest] = name.split(" - ");
  const location = rest.join(" - ");
  if (!rest.length) return 'Name must read "Customer name - Location".';
  if (entity.trim().length < 2) return "Customer part is too short.";
  if (location.trim().length < 2) return "Location part is too short.";
  return null;
}

const MOBILE = ["050", "052", "054", "055", "056", "058"];
const LANDLINE = ["02", "03", "04", "06", "07", "09"];

/**
 * UAE phone to its national form (`0501234567`), or `null` when it isn't
 * one. Accepts `+971`, `00971`, `971` or `0` prefixes and any spacing.
 */
export function normaliseUaePhone(input: string) {
  const digits = input
    .trim()
    .replace(/(?!^\+)[^\d]/g, "")
    .replace(/^\+/, "");
  const national = digits.replace(/^(00971|971)/, "0");
  if (!/^0\d{8,9}$/.test(national)) return null;
  const ok =
    MOBILE.some((p) => national.startsWith(p) && national.length === 10) ||
    LANDLINE.some((p) => national.startsWith(p) && national.length === 9);
  return ok ? national : null;
}

/**
 * The legal identity a service point is invoiced under: its own billing
 * entity, else the customer's default one, else the customer itself.
 */
export function invoiceIdentity(customer: Customer, servicePointId: string) {
  const entities = customer.billingEntities ?? [];
  const own = entities.find((e) => e.servicePointIds.includes(servicePointId));
  const chosen: BillingEntity | undefined =
    own ?? entities.find((e) => e.isDefault);
  if (chosen) {
    return {
      source: own ? ("service-point" as const) : ("default" as const),
      name: chosen.name,
      trn: chosen.trn,
      address: chosen.address,
    };
  }
  return {
    source: "customer" as const,
    name: customer.name,
    trn: customer.trn,
    address: customer.address,
  };
}

/** Marks `id` the only default (one default per customer). */
export function setDefaultBillingEntity(entities: BillingEntity[], id: string) {
  return entities.map((e) => ({ ...e, isDefault: e.id === id }));
}

/** Marks `name` the only primary contact (one primary per customer). */
export function setPrimaryContact<
  T extends { name: string; isPrimary: boolean },
>(contacts: T[], name: string) {
  return contacts.map((c) => ({ ...c, isPrimary: c.name === name }));
}

/** Sites of a customer whose pin needs fixing before they can be quoted. */
export function sitesNeedingPin(servicePoints: ServicePoint[]) {
  return servicePoints.filter((sp) => checkSiteLocation(sp.lat, sp.lng));
}
