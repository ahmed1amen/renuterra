"use client";

import { CopyX } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import {
  createLead,
  findDuplicateLead,
  type LeadInput,
  leadScore,
  updateLead,
  useCurrentUserId,
} from "@/features/crm";
import { cn } from "@/lib/utils";
import type {
  CompanySize,
  Emirate,
  Lead,
  LeadSource,
  Level,
  Rating,
  WasteStreamId,
} from "@/mocks";
import { formatAed } from "../utils";
import {
  COMPANY_SIZE,
  LEAD_SOURCE,
  LEVEL,
  optionsOf,
  RATING,
} from "./crm-meta";
import { SALES_USERS } from "./lookups";

/** Numbers are typed as text so an empty field means "not entered". */
type Draft = Omit<LeadInput, "score" | "estimatedValue"> & {
  score: string;
  estimatedValue: string;
};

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
const RATING_CHIPS = (Object.keys(RATING) as Rating[]).map((id) => ({
  id,
  label: RATING[id].label,
}));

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
  };
}

function draftOf(lead: Lead): Draft {
  const {
    id: _id,
    createdAt: _created,
    lastActivityAt: _activity,
    convertedOpportunityId: _converted,
    ...rest
  } = lead;
  return {
    ...rest,
    notes: lead.notes ?? "",
    estimatedValue:
      lead.estimatedValue === null ? "" : String(lead.estimatedValue),
    // A score equal to the rules' result was computed, so leave the field
    // empty and keep it following the rules.
    score: lead.score === leadScore(lead) ? "" : String(lead.score),
  };
}

/**
 * New lead (sidebar primary action, `?new=1`) or edit an existing one.
 * Duplicates by email or phone are refused and the score falls back to
 * `leadScore` when none is typed (docs/product/crm.md section 2).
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

  const missing = [
    !form.firstName.trim() && "a first name",
    !form.company.trim() && "a company",
    !form.email.trim() && !form.phone.trim() && "an email or phone",
  ].filter(Boolean) as string[];
  const canSave = missing.length === 0 && !duplicate;

  function toggleStream(stream: WasteStreamId) {
    set(
      "streams",
      form.streams.includes(stream)
        ? form.streams.filter((s) => s !== stream)
        : [...form.streams, stream],
    );
  }

  function save() {
    setTried(true);
    if (!canSave) return;
    const value = form.estimatedValue.trim()
      ? Math.max(0, Number(form.estimatedValue) || 0)
      : null;
    const values: LeadInput = {
      ...form,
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
      estimatedValue: value,
      // 0 tells `createLead` to compute it.
      score: typed ?? 0,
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

        <div className="grid max-h-[65vh] gap-6 overflow-y-auto pr-1">
          <Section title="Contact">
            <div className="grid grid-cols-3 gap-3">
              <Field label="First name" htmlFor={`${id}-first`}>
                <Input
                  id={`${id}-first`}
                  value={form.firstName}
                  aria-invalid={(tried && !form.firstName.trim()) || undefined}
                  onChange={(e) => set("firstName", e.target.value)}
                  autoFocus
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
              <Field label="Phone" htmlFor={`${id}-phone`}>
                <Input
                  id={`${id}-phone`}
                  type="tel"
                  value={form.phone}
                  placeholder="+971 50 000 0000"
                  aria-invalid={Boolean(duplicate) || undefined}
                  onChange={(e) => set("phone", e.target.value)}
                />
              </Field>
            </div>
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
          </Section>

          <Section title="Company">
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
            </div>
            <div className="grid grid-cols-2 gap-3">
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
          </Section>

          <Section title="Qualification">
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
            <Field label="Interest" htmlFor={`${id}-interest`}>
              <Input
                id={`${id}-interest`}
                value={form.interest}
                placeholder="In their words, e.g. Daily bin collection for 3 hotels"
                onChange={(e) => set("interest", e.target.value)}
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
          </Section>
        </div>

        <DialogFooter className="items-center">
          {tried && missing.length ? (
            <p className="text-destructive me-auto text-xs">
              Add {missing.join(", ")}.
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

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <h3 className="text-muted-foreground border-b pb-1.5 text-xs font-semibold tracking-wide uppercase">
        {title}
      </h3>
      {children}
    </section>
  );
}
