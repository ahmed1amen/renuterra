"use client";

import { Landmark, Mail, MapPin, Phone, Plus } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { FieldError } from "@/app/crm/components";
import { EmptyState, Field } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { MultiCombobox } from "@/components/ui/combobox";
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
import {
  normaliseUaePhone,
  setDefaultBillingEntity,
  updateCustomer,
} from "@/features/crm";
import type { BillingEntity, Customer, ServicePoint } from "@/mocks";

/**
 * Alternative legal names a service point can be invoiced under; one default
 * per customer (docs/product/crm.md section 6).
 */
export function BillingEntitiesTab({
  customer,
  servicePoints,
}: {
  customer: Customer;
  servicePoints: ServicePoint[];
}) {
  const [adding, setAdding] = useState(false);
  const entities = customer.billingEntities ?? [];
  const siteName = (id: string) =>
    servicePoints.find((sp) => sp.id === id)?.name ?? id;

  function makeDefault(entity: BillingEntity) {
    updateCustomer(customer.id, {
      billingEntities: setDefaultBillingEntity(entities, entity.id),
    });
    toast.success(`${entity.name} is now the default billing entity`, {
      description: "Sites without their own entity are invoiced under it.",
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-muted-foreground max-w-2xl text-sm">
          A site is invoiced under its own billing entity, else the default one,
          else {customer.name} itself.
        </p>
        <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
          <Plus data-icon="inline-start" />
          Add billing entity
        </Button>
      </div>

      {entities.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {entities.map((entity) => (
            <Card key={entity.id}>
              <CardHeader>
                <CardTitle className="text-sm">{entity.name}</CardTitle>
                <CardDescription className="font-mono text-xs">
                  TRN {entity.trn || "-"}
                </CardDescription>
                <CardAction>
                  {entity.isDefault ? (
                    <Badge variant="info">Default</Badge>
                  ) : (
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => makeDefault(entity)}
                    >
                      Make default
                    </Button>
                  )}
                </CardAction>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="space-y-1.5">
                  {entity.address ? (
                    <p className="flex items-start gap-1.5">
                      <MapPin
                        className="text-muted-foreground mt-0.5 size-3.5 shrink-0"
                        aria-hidden
                      />
                      {entity.address}
                    </p>
                  ) : null}
                  {entity.phone ? (
                    <p className="flex items-center gap-1.5">
                      <Phone
                        className="text-muted-foreground size-3.5"
                        aria-hidden
                      />
                      {entity.phone}
                    </p>
                  ) : null}
                  {entity.email ? (
                    <a
                      href={`mailto:${entity.email}`}
                      className="text-info flex items-center gap-1.5 hover:underline"
                    >
                      <Mail className="size-3.5" aria-hidden />
                      <span className="truncate">{entity.email}</span>
                    </a>
                  ) : null}
                </div>
                <div>
                  <p className="text-muted-foreground mb-1 text-xs">
                    Service points it covers
                  </p>
                  {entity.servicePointIds.length ? (
                    <ul className="flex flex-wrap gap-1">
                      {entity.servicePointIds.map((id) => (
                        <li key={id}>
                          <Badge variant="outline">{siteName(id)}</Badge>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-muted-foreground text-xs">
                      {entity.isDefault
                        ? "None of its own; covers every site without one."
                        : "None yet."}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent>
            <EmptyState
              icon={Landmark}
              title="No billing entities"
              description={`Every site is invoiced under ${customer.name} itself.`}
              className="py-10"
            />
          </CardContent>
        </Card>
      )}

      {adding ? (
        <AddBillingEntityDialog
          customer={customer}
          servicePoints={servicePoints}
          onOpenChange={setAdding}
        />
      ) : null}
    </div>
  );
}

function AddBillingEntityDialog({
  customer,
  servicePoints,
  onOpenChange,
}: {
  customer: Customer;
  servicePoints: ServicePoint[];
  onOpenChange: (open: boolean) => void;
}) {
  const id = useId();
  const entities = customer.billingEntities ?? [];
  const first = entities.length === 0;
  const [name, setName] = useState("");
  const [trn, setTrn] = useState("");
  const [address, setAddress] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [sites, setSites] = useState<string[]>([]);
  const [isDefault, setIsDefault] = useState(first);
  const [tried, setTried] = useState(false);

  const national = phone.trim() ? normaliseUaePhone(phone) : null;
  const errors = {
    name: name.trim().length < 2 ? "Enter the legal name." : null,
    trn: /^\d{15}$/.test(trn.trim()) ? null : "A UAE TRN is 15 digits.",
    address: address.trim().length < 3 ? "Enter the invoice address." : null,
    phone: phone.trim() && !national ? "Enter a UAE phone number." : null,
    email:
      email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())
        ? "Enter a valid email."
        : null,
  };
  const valid = Object.values(errors).every((e) => !e);
  const show = (key: keyof typeof errors) => (tried ? errors[key] : null);
  const moved = sites.filter((s) =>
    entities.some((e) => e.servicePointIds.includes(s)),
  );

  function save() {
    setTried(true);
    if (!valid) return;
    const entity: BillingEntity = {
      id: `be_${customer.id}_${entities.length + 1}_${Date.now().toString(36)}`,
      name: name.trim(),
      trn: trn.trim(),
      address: address.trim(),
      email: email.trim(),
      phone: national ?? "",
      isDefault: false,
      servicePointIds: sites,
    };
    // A site is invoiced under one entity: take the chosen ones off the others.
    const others = entities.map((e) => ({
      ...e,
      servicePointIds: e.servicePointIds.filter((s) => !sites.includes(s)),
    }));
    const next = [...others, entity];
    updateCustomer(customer.id, {
      billingEntities: isDefault
        ? setDefaultBillingEntity(next, entity.id)
        : next,
    });
    toast.success(`${entity.name} added`, {
      description: isDefault
        ? "Now the default billing entity."
        : `Covers ${sites.length} service ${sites.length === 1 ? "point" : "points"}.`,
    });
    onOpenChange(false);
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Add billing entity</DialogTitle>
          <DialogDescription>
            Another legal name, TRN and address to invoice some of{" "}
            {customer.name}'s sites under.
          </DialogDescription>
        </DialogHeader>
        <form
          id={`${id}-form`}
          className="grid gap-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="grid grid-cols-[1fr_12rem] gap-3">
            <Field label="Legal name" htmlFor={`${id}-name`}>
              <Input
                id={`${id}-name`}
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-invalid={Boolean(show("name")) || undefined}
                autoFocus
              />
              <FieldError message={show("name")} />
            </Field>
            <Field label="TRN" htmlFor={`${id}-trn`}>
              <Input
                id={`${id}-trn`}
                value={trn}
                inputMode="numeric"
                className="font-mono"
                onChange={(e) => setTrn(e.target.value)}
                aria-invalid={Boolean(show("trn")) || undefined}
              />
              <FieldError message={show("trn")} />
            </Field>
          </div>
          <Field label="Invoice address" htmlFor={`${id}-address`}>
            <Input
              id={`${id}-address`}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              aria-invalid={Boolean(show("address")) || undefined}
            />
            <FieldError message={show("address")} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Email" htmlFor={`${id}-email`}>
              <Input
                id={`${id}-email`}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={Boolean(show("email")) || undefined}
              />
              <FieldError message={show("email")} />
            </Field>
            <Field label="Phone" htmlFor={`${id}-phone`}>
              <Input
                id={`${id}-phone`}
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                aria-invalid={Boolean(show("phone")) || undefined}
              />
              <FieldError message={show("phone")} />
            </Field>
          </div>
          <Field
            label="Service points it covers"
            htmlFor={`${id}-sites`}
            hint={
              moved.length
                ? `${moved.length} of these ${moved.length === 1 ? "is" : "are"} invoiced under another entity now and will move here.`
                : "Optional. Sites left out use the default entity."
            }
          >
            <MultiCombobox
              id={`${id}-sites`}
              options={servicePoints.map((sp) => ({
                value: sp.id,
                label: sp.name,
                description: sp.number,
              }))}
              value={sites}
              onValueChange={setSites}
              placeholder={
                servicePoints.length ? "Pick sites…" : "No service points yet"
              }
              disabled={!servicePoints.length}
            />
          </Field>
          <Label className="flex items-center gap-2 font-normal">
            <Checkbox
              checked={isDefault}
              onCheckedChange={(v) => setIsDefault(Boolean(v))}
              disabled={first}
            />
            Make default
            {first ? (
              <span className="text-muted-foreground text-xs">
                (the first entity always is)
              </span>
            ) : null}
          </Label>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form={`${id}-form`}>
            Add billing entity
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
