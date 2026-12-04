"use client";

import { CopyX, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { toast } from "sonner";
import {
  ChoiceChips,
  Field,
  StreamTag,
  WASTE_STREAMS,
} from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  complianceRequired,
  createLead,
  findDuplicateLead,
  type LeadInput,
  leadIssues,
  leadScore,
  normaliseUaePhone,
  TODAY,
  updateLead,
  useCurrentUserId,
} from "@/features/crm";
import { cn } from "@/lib/utils";
import type {
  CompanySize,
  Emirate,
  Lead,
  LeadCompliance,
  LeadSource,
  Level,
  NextActionType,
  PaymentTerms,
  PreferredContact,
  Rating,
  ServiceFrequency,
  WasteStreamId,
} from "@/mocks";
import { formatAed } from "../utils";
import {
  COMPANY_SIZE,
  COMPLIANCE,
  FREQUENCY,
  LEAD_SOURCE,
  LEVEL,
  NEXT_ACTION,
  optionsOf,
  PAYMENT_TERMS,
  PREFERRED_CONTACT,
  RATING,
} from "./crm-meta";
import { SALES_USERS } from "./lookups";
import { MapPinPicker } from "./map-pin-picker";

/**
 * Numbers and the next action are typed as text so an empty field means
 * "not entered"; they become numbers or `null` on save.
 */
type Draft = Omit<
  LeadInput,
  | "score"
  | "estimatedValue"
  | "siteCount"
  | "contractMonths"
  | "lat"
  | "lng"
  | "nextAction"
> & {
  score: string;
  estimatedValue: string;
  siteCount: string;
  contractMonths: string;
  lat: string;
  lng: string;
  nextActionType: NextActionType | "";
  nextActionDate: string;
};

type Tab = "contact" | "company" | "needs" | "qualification" | "follow-up";
const TABS: { id: Tab; label: string }[] = [
  { id: "contact", label: "Contact" },
  { id: "company", label: "Company & site" },
  { id: "needs", label: "Service needs" },
  { id: "qualification", label: "Qualification" },
  { id: "follow-up", label: "Follow-up" },
];

const EMIRATES: Emirate[] = ["Dubai", "Sharjah", "Ajman", "Umm Al Quwain"];
const EMIRATE_OPTIONS: ComboboxOption[] = EMIRATES.map((e) => ({
  value: e,
  label: e,
}));
const SOURCE_OPTIONS = optionsOf(LEAD_SOURCE);
const OWNER_OPTIONS: ComboboxOption[] = SALES_USERS.map((u) => ({
  value: u.id,
  label: u.name,
}));
const NEXT_ACTION_OPTIONS = optionsOf(NEXT_ACTION);
const TERMS_OPTIONS: ComboboxOption[] = PAYMENT_TERMS.map((t) => ({
  value: t,
  label: t,
}));
const RATING_CHIPS = (Object.keys(RATING) as Rating[]).map((id) => ({
  id,
  label: RATING[id].label,
}));
const CONTACT_CHIPS = (
  Object.keys(PREFERRED_CONTACT) as PreferredContact[]
).map((id) => ({ id, label: PREFERRED_CONTACT[id] }));

/** `none` stands for "not known yet" (stored as null). */
type LevelChoice = Level | "none";
const LEVEL_CHIPS: { id: LevelChoice; label: string }[] = [
  { id: "none", label: "Not known" },
  ...(Object.keys(LEVEL) as Level[]).map((id) => ({ id, label: LEVEL[id] })),
];
type SizeChoice = CompanySize | "none";
const SIZE_CHIPS: { id: SizeChoice; label: string }[] = [
  { id: "none", label: "Not known" },
  ...COMPANY_SIZE.map((id) => ({ id, label: id })),
];
type FrequencyChoice = ServiceFrequency | "none";
const FREQUENCY_CHIPS: { id: FrequencyChoice; label: string }[] = [
  { id: "none", label: "Not known" },
  ...(Object.keys(FREQUENCY) as ServiceFrequency[]).map((id) => ({
    id,
    label: FREQUENCY[id],
  })),
];

const text = (v: number | null) => (v === null ? "" : String(v));

function blankDraft(ownerId: string): Draft {
  return {
    firstName: "",
    lastName: "",
    title: "",
    email: "",
    phone: "",
    company: "",
    industry: "",
    emirate: "Dubai",
    area: "",
    status: "new",
    source: "website",
    rating: "warm",
    budget: null,
    urgency: null,
    companySize: null,
    streams: [],
    interest: "",
    estimatedValue: "",
    score: "",
    ownerId,
    notes: "",
    batchCode: null,
    campaign: null,
    topic: "",
    mobile: null,
    whatsapp: null,
    preferredContact: "phone",
    website: null,
    address: "",
    lat: "",
    lng: "",
    siteCount: "",
    onsiteContactName: null,
    onsiteContactPhone: null,
    frequency: null,
    estimatedVolume: null,
    expectedStartDate: null,
    tradeLicence: null,
    compliance: [],
    nextActionType: "",
    nextActionDate: "",
    expectedCloseDate: null,
    contractMonths: "",
    paymentTerms: null,
  };
}

function draftOf(lead: Lead): Draft {
  const {
    id: _id,
    createdAt: _created,
    lastActivityAt: _activity,
    convertedOpportunityId: _converted,
    nextAction,
    ...rest
  } = lead;
  return {
    ...rest,
    notes: lead.notes ?? "",
    estimatedValue: text(lead.estimatedValue),
    siteCount: text(lead.siteCount),
    contractMonths: text(lead.contractMonths),
    lat: text(lead.lat),
    lng: text(lead.lng),
    nextActionType: nextAction?.type ?? "",
    nextActionDate: nextAction?.dueOn ?? "",
    // A score equal to the rules' result was computed, so leave the field
    // empty and keep it following the rules.
    score: lead.score === leadScore(lead) ? "" : String(lead.score),
  };
}

/** `"12"` → 12, `""` → null. */
function numberOrNull(value: string, { min = 0 } = {}) {
  if (!value.trim()) return null;
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(min, n) : null;
}

/** Empty string → null, otherwise trimmed. */
const blankToNull = (value: string | null) => value?.trim() || null;

/**
 * New lead (sidebar primary action, `?new=1`) or edit an existing one, in five
 * tabs: contact, company and site, service needs, qualification, follow-up.
 * Duplicates by email or phone are refused, phones must be UAE numbers,
 * hazardous waste needs a compliance requirement, and the score falls back
 * to `leadScore` when none is typed (docs/product/crm.md section 2).
 * Mount with a `key` so the form resets on each open.
 */
export function LeadFormDialog({
  open,
  onOpenChange,
  leads,
  lead,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Every lead, for the duplicate check. */
  leads: Lead[];
  /** Omit to create a new lead. */
  lead?: Lead;
}) {
  const id = useId();
  const router = useRouter();
  const currentUserId = useCurrentUserId();
  const [form, setForm] = useState<Draft>(() =>
    lead ? draftOf(lead) : blankDraft(currentUserId),
  );
  const [tab, setTab] = useState<Tab>("contact");
  const [tried, setTried] = useState(false);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const computed = leadScore(form);
  const typed = form.score.trim()
    ? Math.max(0, Math.min(100, Math.round(Number(form.score) || 0)))
    : null;
  const duplicate =
    form.email.trim() || form.phone.trim()
      ? findDuplicateLead(
          leads,
          { email: form.email, phone: form.phone },
          lead?.id,
        )
      : undefined;

  const lat = numberOrNull(form.lat, { min: -90 });
  const lng = numberOrNull(form.lng, { min: -180 });
  const nextAction =
    form.nextActionType && form.nextActionDate
      ? { type: form.nextActionType, dueOn: form.nextActionDate }
      : null;

  /** A phone field that is filled in but isn't a UAE number. */
  const badPhone = (value: string | null) =>
    Boolean(value?.trim()) && !normaliseUaePhone(value ?? "");

  // Problems per tab, so each tab can show a dot and the footer can list them.
  const problems: Record<Tab, string[]> = {
    contact: [
      !form.firstName.trim() ? "Add a first name." : null,
      !form.email.trim() && !form.phone.trim()
        ? "Add an email or a phone."
        : null,
      duplicate ? "This lead already exists." : null,
      badPhone(form.mobile) ? "Mobile isn't a UAE number." : null,
      badPhone(form.whatsapp) ? "WhatsApp isn't a UAE number." : null,
    ].filter((p): p is string => Boolean(p)),
    company: [
      !form.company.trim() ? "Add a company." : null,
      badPhone(form.onsiteContactPhone)
        ? "On-site phone isn't a UAE number."
        : null,
      ...leadIssues({ ...form, lat, lng, nextAction }).filter((i) =>
        i.includes("map pin"),
      ),
    ].filter((p): p is string => Boolean(p)),
    needs: leadIssues({ ...form, lat, lng, nextAction }).filter((i) =>
      i.includes("compliance"),
    ),
    qualification: [],
    "follow-up": [
      form.nextActionType && !form.nextActionDate
        ? "Pick a date for the next action."
        : null,
      !form.nextActionType && form.nextActionDate
        ? "Pick what the next action is."
        : null,
      ...leadIssues({ ...form, lat, lng, nextAction }).filter((i) =>
        i.includes("next action"),
      ),
    ].filter((p): p is string => Boolean(p)),
  };
  const allProblems = TABS.flatMap((t) => problems[t.id]);
  const canSave = allProblems.length === 0;

  function toggleStream(stream: WasteStreamId) {
    const streams = form.streams.includes(stream)
      ? form.streams.filter((s) => s !== stream)
      : [...form.streams, stream];
    setForm((f) => ({
      ...f,
      streams,
      // Compliance only applies while hazardous waste is in scope.
      compliance: streams.includes("hazardous") ? f.compliance : [],
    }));
  }

  function toggleCompliance(item: LeadCompliance, on: boolean) {
    set(
      "compliance",
      on
        ? [...form.compliance, item]
        : form.compliance.filter((c) => c !== item),
    );
  }

  function save() {
    setTried(true);
    if (!canSave) {
      const first = TABS.find((t) => problems[t.id].length);
      if (first) setTab(first.id);
      return;
    }
    const { nextActionType: _type, nextActionDate: _date, ...rest } = form;
    const values: LeadInput = {
      ...rest,
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      title: form.title.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      company: form.company.trim(),
      industry: form.industry.trim(),
      area: form.area.trim(),
      interest: form.interest.trim(),
      notes: form.notes?.trim() ?? "",
      estimatedValue: numberOrNull(form.estimatedValue),
      // 0 tells `createLead` to compute it.
      score: typed ?? 0,
      topic: form.topic.trim(),
      mobile: blankToNull(form.mobile),
      whatsapp: blankToNull(form.whatsapp),
      website: blankToNull(form.website),
      address: form.address.trim(),
      lat,
      lng,
      siteCount: numberOrNull(form.siteCount, { min: 1 }),
      onsiteContactName: blankToNull(form.onsiteContactName),
      onsiteContactPhone: blankToNull(form.onsiteContactPhone),
      estimatedVolume: blankToNull(form.estimatedVolume),
      expectedStartDate: form.expectedStartDate || null,
      tradeLicence: blankToNull(form.tradeLicence),
      nextAction,
      expectedCloseDate: form.expectedCloseDate || null,
      contractMonths: numberOrNull(form.contractMonths, { min: 1 }),
    };
    const name = `${values.firstName} ${values.lastName}`.trim();

    if (lead) {
      updateLead(lead.id, { ...values, score: typed ?? leadScore(values) });
      toast.success("Lead updated", {
        description: `${name}, ${values.company}`,
      });
      onOpenChange(false);
      return;
    }

    const record = createLead(values);
    toast.success("Lead added", {
      description: `${name}, ${values.company}. Score ${record.score}.`,
      action: {
        label: "Open",
        onClick: () => router.push(`/crm/leads/${record.id}`),
      },
    });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>
            {lead ? `Edit ${lead.firstName} ${lead.lastName}` : "New lead"}
          </DialogTitle>
          <DialogDescription>
            {lead
              ? "Changes apply right away. Status is changed from the lead's header."
              : "A prospect to qualify. Leads with the same email or phone as an existing lead are refused."}
          </DialogDescription>
        </DialogHeader>

        <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
          <TabsList variant="line" className="w-full justify-start">
            {TABS.map((t) => (
              <TabsTrigger key={t.id} value={t.id}>
                {t.label}
                {tried && problems[t.id].length ? (
                  <span
                    className="bg-destructive size-1.5 rounded-full"
                    role="img"
                    aria-label="Needs attention"
                  />
                ) : null}
              </TabsTrigger>
            ))}
          </TabsList>

          <div className="h-[56vh] overflow-y-auto pt-4 pr-1">
            <TabsContent value="contact" className="space-y-4">
              <Field
                label="Topic"
                htmlFor={`${id}-topic`}
                hint="What the enquiry is about, as a short title."
              >
                <Input
                  id={`${id}-topic`}
                  value={form.topic}
                  placeholder="e.g. Night collection, 3 towers"
                  onChange={(e) => set("topic", e.target.value)}
                  autoFocus
                />
              </Field>
              <div className="grid grid-cols-3 gap-3">
                <Field label="First name" htmlFor={`${id}-first`}>
                  <Input
                    id={`${id}-first`}
                    value={form.firstName}
                    aria-invalid={
                      (tried && !form.firstName.trim()) || undefined
                    }
                    onChange={(e) => set("firstName", e.target.value)}
                  />
                </Field>
                <Field label="Last name" htmlFor={`${id}-last`}>
                  <Input
                    id={`${id}-last`}
                    value={form.lastName}
                    onChange={(e) => set("lastName", e.target.value)}
                  />
                </Field>
                <Field label="Job title" htmlFor={`${id}-title`}>
                  <Input
                    id={`${id}-title`}
                    value={form.title}
                    placeholder="e.g. Facilities Manager"
                    onChange={(e) => set("title", e.target.value)}
                  />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Email" htmlFor={`${id}-email`}>
                  <Input
                    id={`${id}-email`}
                    type="email"
                    value={form.email}
                    aria-invalid={Boolean(duplicate) || undefined}
                    onChange={(e) => set("email", e.target.value)}
                  />
                </Field>
                <Field label="Business phone" htmlFor={`${id}-phone`}>
                  <Input
                    id={`${id}-phone`}
                    type="tel"
                    value={form.phone}
                    placeholder="+971 4 000 0000"
                    aria-invalid={Boolean(duplicate) || undefined}
                    onChange={(e) => set("phone", e.target.value)}
                  />
                </Field>
                <Field label="Mobile" htmlFor={`${id}-mobile`}>
                  <Input
                    id={`${id}-mobile`}
                    type="tel"
                    value={form.mobile ?? ""}
                    placeholder="+971 50 000 0000"
                    aria-invalid={(tried && badPhone(form.mobile)) || undefined}
                    onChange={(e) => set("mobile", e.target.value)}
                  />
                </Field>
                <Field label="WhatsApp" htmlFor={`${id}-whatsapp`}>
                  <div className="flex gap-2">
                    <Input
                      id={`${id}-whatsapp`}
                      type="tel"
                      value={form.whatsapp ?? ""}
                      placeholder="+971 50 000 0000"
                      aria-invalid={
                        (tried && badPhone(form.whatsapp)) || undefined
                      }
                      onChange={(e) => set("whatsapp", e.target.value)}
                    />
                    {form.mobile?.trim() && !form.whatsapp?.trim() ? (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => set("whatsapp", form.mobile)}
                      >
                        Same as mobile
                      </Button>
                    ) : null}
                  </div>
                </Field>
              </div>
              <Field label="Preferred contact">
                <ChoiceChips
                  label="Preferred contact"
                  options={CONTACT_CHIPS}
                  value={form.preferredContact}
                  onChange={(v) => set("preferredContact", v)}
                />
              </Field>
              {duplicate ? (
                <Alert variant="destructive">
                  <CopyX aria-hidden />
                  <AlertTitle>This lead already exists</AlertTitle>
                  <AlertDescription>
                    <span>
                      Same{" "}
                      {duplicate.email.toLowerCase() ===
                      form.email.trim().toLowerCase()
                        ? "email"
                        : "phone"}{" "}
                      as{" "}
                      <Link
                        href={`/crm/leads/${duplicate.id}`}
                        className="font-medium underline underline-offset-2"
                      >
                        {duplicate.firstName} {duplicate.lastName},{" "}
                        {duplicate.company}
                      </Link>
                      . Log an interaction on that lead instead.
                    </span>
                  </AlertDescription>
                </Alert>
              ) : null}
            </TabsContent>

            <TabsContent value="company" className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Company" htmlFor={`${id}-company`}>
                  <Input
                    id={`${id}-company`}
                    value={form.company}
                    aria-invalid={(tried && !form.company.trim()) || undefined}
                    onChange={(e) => set("company", e.target.value)}
                  />
                </Field>
                <Field label="Industry" htmlFor={`${id}-industry`}>
                  <Input
                    id={`${id}-industry`}
                    value={form.industry}
                    placeholder="e.g. Hospitality"
                    onChange={(e) => set("industry", e.target.value)}
                  />
                </Field>
                <Field label="Website" htmlFor={`${id}-website`}>
                  <Input
                    id={`${id}-website`}
                    value={form.website ?? ""}
                    placeholder="e.g. palmcrescent.ae"
                    onChange={(e) => set("website", e.target.value)}
                  />
                </Field>
                <Field label="Trade licence" htmlFor={`${id}-licence`}>
                  <Input
                    id={`${id}-licence`}
                    value={form.tradeLicence ?? ""}
                    placeholder="e.g. DED-780100"
                    onChange={(e) => set("tradeLicence", e.target.value)}
                  />
                </Field>
                <Field label="Emirate" htmlFor={`${id}-emirate`}>
                  <Combobox
                    id={`${id}-emirate`}
                    options={EMIRATE_OPTIONS}
                    value={form.emirate}
                    onValueChange={(v) => v && set("emirate", v as Emirate)}
                  />
                </Field>
                <Field label="Area" htmlFor={`${id}-area`}>
                  <Input
                    id={`${id}-area`}
                    value={form.area}
                    placeholder="e.g. Al Quoz"
                    onChange={(e) => set("area", e.target.value)}
                  />
                </Field>
              </div>
              <Field label="Address" htmlFor={`${id}-address`}>
                <Input
                  id={`${id}-address`}
                  value={form.address}
                  placeholder="Street, building, community"
                  onChange={(e) => set("address", e.target.value)}
                />
              </Field>
              <Field
                label="Site on the map"
                hint="Optional until it becomes a service point."
              >
                <MapPinPicker
                  value={lat !== null && lng !== null ? { lat, lng } : null}
                  onChange={(at) =>
                    setForm((f) => ({
                      ...f,
                      lat: String(at.lat),
                      lng: String(at.lng),
                    }))
                  }
                  invalid={
                    tried && problems.company.some((p) => p.includes("map pin"))
                  }
                />
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    aria-label="Latitude"
                    type="number"
                    step="any"
                    inputMode="decimal"
                    placeholder="Latitude"
                    value={form.lat}
                    onChange={(e) => set("lat", e.target.value)}
                  />
                  <Input
                    aria-label="Longitude"
                    type="number"
                    step="any"
                    inputMode="decimal"
                    placeholder="Longitude"
                    value={form.lng}
                    onChange={(e) => set("lng", e.target.value)}
                  />
                </div>
              </Field>
              <div className="grid grid-cols-3 gap-3">
                <Field label="Number of sites" htmlFor={`${id}-sites`}>
                  <Input
                    id={`${id}-sites`}
                    type="number"
                    min={1}
                    inputMode="numeric"
                    value={form.siteCount}
                    onChange={(e) => set("siteCount", e.target.value)}
                  />
                </Field>
                <Field label="On-site contact" htmlFor={`${id}-onsite`}>
                  <Input
                    id={`${id}-onsite`}
                    value={form.onsiteContactName ?? ""}
                    placeholder="Name"
                    onChange={(e) => set("onsiteContactName", e.target.value)}
                  />
                </Field>
                <Field label="On-site phone" htmlFor={`${id}-onsite-phone`}>
                  <Input
                    id={`${id}-onsite-phone`}
                    type="tel"
                    value={form.onsiteContactPhone ?? ""}
                    placeholder="+971 50 000 0000"
                    aria-invalid={
                      (tried && badPhone(form.onsiteContactPhone)) || undefined
                    }
                    onChange={(e) => set("onsiteContactPhone", e.target.value)}
                  />
                </Field>
              </div>
            </TabsContent>

            <TabsContent value="needs" className="space-y-4">
              <Field label="Waste streams" hint="What they asked about.">
                <fieldset
                  className="flex flex-wrap gap-1.5"
                  aria-label="Waste streams"
                >
                  {WASTE_STREAMS.map((s) => {
                    const selected = form.streams.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleStream(s.id)}
                        className="focus-visible:ring-ring/40 rounded-full outline-none focus-visible:ring-2"
                      >
                        <StreamTag
                          stream={s.id}
                          className={cn(
                            "h-7 cursor-pointer transition-colors",
                            selected
                              ? "border-primary bg-muted"
                              : "text-muted-foreground hover:bg-muted",
                          )}
                        />
                      </button>
                    );
                  })}
                </fieldset>
              </Field>
              {complianceRequired(form) ? (
                <Field
                  label="Required compliance"
                  hint="Hazardous waste needs at least one."
                >
                  <div className="flex flex-wrap gap-4">
                    {(Object.keys(COMPLIANCE) as LeadCompliance[]).map(
                      (item) => (
                        <div
                          key={item}
                          className="flex items-center gap-2 text-sm"
                        >
                          <Checkbox
                            id={`${id}-comp-${item}`}
                            checked={form.compliance.includes(item)}
                            onCheckedChange={(on) =>
                              toggleCompliance(item, Boolean(on))
                            }
                            aria-invalid={
                              (tried && problems.needs.length > 0) || undefined
                            }
                          />
                          <Label htmlFor={`${id}-comp-${item}`}>
                            {COMPLIANCE[item]}
                          </Label>
                        </div>
                      ),
                    )}
                  </div>
                </Field>
              ) : null}
              <Field label="Interest" htmlFor={`${id}-interest`}>
                <Input
                  id={`${id}-interest`}
                  value={form.interest}
                  placeholder="In their words, e.g. Daily bin collection for 3 hotels"
                  onChange={(e) => set("interest", e.target.value)}
                />
              </Field>
              <Field label="Collection frequency">
                <ChoiceChips
                  label="Collection frequency"
                  options={FREQUENCY_CHIPS}
                  value={form.frequency ?? "none"}
                  onChange={(v) => set("frequency", v === "none" ? null : v)}
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field
                  label="Estimated volume"
                  htmlFor={`${id}-volume`}
                  hint="In their words."
                >
                  <Input
                    id={`${id}-volume`}
                    value={form.estimatedVolume ?? ""}
                    placeholder="e.g. 8 × 1100L bins a day"
                    onChange={(e) => set("estimatedVolume", e.target.value)}
                  />
                </Field>
                <Field label="Expected start" htmlFor={`${id}-start`}>
                  <Input
                    id={`${id}-start`}
                    type="date"
                    value={form.expectedStartDate ?? ""}
                    onChange={(e) => set("expectedStartDate", e.target.value)}
                  />
                </Field>
              </div>
            </TabsContent>

            <TabsContent value="qualification" className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Source" htmlFor={`${id}-source`}>
                  <Combobox
                    id={`${id}-source`}
                    options={SOURCE_OPTIONS}
                    value={form.source}
                    onValueChange={(v) => v && set("source", v as LeadSource)}
                  />
                </Field>
                <Field label="Owner" htmlFor={`${id}-owner`}>
                  <Combobox
                    id={`${id}-owner`}
                    options={OWNER_OPTIONS}
                    value={form.ownerId}
                    onValueChange={(v) => v && set("ownerId", v)}
                  />
                </Field>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <Field label="Rating">
                  <ChoiceChips
                    label="Rating"
                    options={RATING_CHIPS}
                    value={form.rating}
                    onChange={(v) => set("rating", v)}
                  />
                </Field>
                <Field label="Budget">
                  <ChoiceChips
                    label="Budget"
                    options={LEVEL_CHIPS}
                    value={form.budget ?? "none"}
                    onChange={(v) => set("budget", v === "none" ? null : v)}
                  />
                </Field>
                <Field label="Urgency">
                  <ChoiceChips
                    label="Urgency"
                    options={LEVEL_CHIPS}
                    value={form.urgency ?? "none"}
                    onChange={(v) => set("urgency", v === "none" ? null : v)}
                  />
                </Field>
              </div>
              <Field label="Company size" hint="Employees.">
                <ChoiceChips
                  label="Company size"
                  options={SIZE_CHIPS}
                  value={form.companySize ?? "none"}
                  onChange={(v) => set("companySize", v === "none" ? null : v)}
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field
                  label="Estimated value"
                  htmlFor={`${id}-value`}
                  hint={
                    form.estimatedValue.trim()
                      ? `${formatAed(Number(form.estimatedValue) || 0)} per year`
                      : "AED per year."
                  }
                >
                  <Input
                    id={`${id}-value`}
                    type="number"
                    min={0}
                    step={1000}
                    inputMode="numeric"
                    value={form.estimatedValue}
                    onChange={(e) => set("estimatedValue", e.target.value)}
                  />
                </Field>
                <Field
                  label="Score"
                  htmlFor={`${id}-score`}
                  hint={
                    typed === null
                      ? `Leave empty to use the rules: ${computed} from budget, urgency, size and contact details.`
                      : `Typed by hand. The rules would give ${computed}.`
                  }
                >
                  <Input
                    id={`${id}-score`}
                    type="number"
                    min={0}
                    max={100}
                    inputMode="numeric"
                    value={form.score}
                    placeholder={String(computed)}
                    onChange={(e) => set("score", e.target.value)}
                  />
                </Field>
              </div>
              <Field label="Notes" htmlFor={`${id}-notes`}>
                <Textarea
                  id={`${id}-notes`}
                  value={form.notes ?? ""}
                  rows={3}
                  onChange={(e) => set("notes", e.target.value)}
                />
              </Field>
            </TabsContent>

            <TabsContent value="follow-up" className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Next action" htmlFor={`${id}-next`}>
                  <Combobox
                    id={`${id}-next`}
                    options={NEXT_ACTION_OPTIONS}
                    value={form.nextActionType}
                    placeholder="None"
                    onValueChange={(v) =>
                      set("nextActionType", (v || "") as NextActionType | "")
                    }
                  />
                </Field>
                <Field label="Next action date" htmlFor={`${id}-next-date`}>
                  <Input
                    id={`${id}-next-date`}
                    type="date"
                    min={TODAY}
                    value={form.nextActionDate}
                    onChange={(e) => set("nextActionDate", e.target.value)}
                  />
                </Field>
                <Field
                  label="Expected close"
                  htmlFor={`${id}-close`}
                  hint="Carried to the opportunity on conversion."
                >
                  <Input
                    id={`${id}-close`}
                    type="date"
                    min={TODAY}
                    value={form.expectedCloseDate ?? ""}
                    onChange={(e) => set("expectedCloseDate", e.target.value)}
                  />
                </Field>
                <Field
                  label="Contract length"
                  htmlFor={`${id}-months`}
                  hint="Months."
                >
                  <Input
                    id={`${id}-months`}
                    type="number"
                    min={1}
                    inputMode="numeric"
                    value={form.contractMonths}
                    placeholder="e.g. 12"
                    onChange={(e) => set("contractMonths", e.target.value)}
                  />
                </Field>
                <Field label="Payment terms" htmlFor={`${id}-terms`}>
                  <Combobox
                    id={`${id}-terms`}
                    options={TERMS_OPTIONS}
                    value={form.paymentTerms ?? ""}
                    placeholder="Not discussed"
                    onValueChange={(v) =>
                      set("paymentTerms", (v || null) as PaymentTerms | null)
                    }
                  />
                </Field>
              </div>
              {problems["follow-up"].length ? (
                <Alert>
                  <TriangleAlert aria-hidden />
                  <AlertDescription>
                    {problems["follow-up"].join(" ")}
                  </AlertDescription>
                </Alert>
              ) : null}
            </TabsContent>
          </div>
        </Tabs>

        <DialogFooter className="items-center">
          {tried && allProblems.length ? (
            <p className="text-destructive me-auto text-xs">
              {allProblems.join(" ")}
            </p>
          ) : null}
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save} disabled={Boolean(duplicate)}>
            {lead ? "Save changes" : "Add lead"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
