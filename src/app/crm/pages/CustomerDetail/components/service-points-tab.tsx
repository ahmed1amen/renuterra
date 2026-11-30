"use client";

import { MapPin, MapPinCheck, MapPinX, Plus } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { EMIRATES, FieldError, MapPinPicker } from "@/app/crm/components";
import { EmptyState, Field, StatusPill } from "@/components/shared";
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
import { Combobox } from "@/components/ui/combobox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  checkServicePointName,
  checkSiteLocation,
  createServicePoint,
  invoiceIdentity,
  SITE_LOCATION_ISSUE,
} from "@/features/crm";
import type { Customer, Emirate, ServicePoint } from "@/mocks";

const IDENTITY_SOURCE = {
  "service-point": "Own billing entity",
  default: "Default billing entity",
  customer: "The customer itself",
} as const;

/**
 * The customer's sites with their pin check and the legal identity each is
 * invoiced under (docs/product/crm.md section 6).
 */
export function ServicePointsTab({
  customer,
  servicePoints,
}: {
  customer: Customer;
  servicePoints: ServicePoint[];
}) {
  const [adding, setAdding] = useState(false);
  const needPin = servicePoints.filter((sp) =>
    checkSiteLocation(sp.lat, sp.lng),
  ).length;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Service points</CardTitle>
        <CardDescription>
          {servicePoints.length
            ? needPin
              ? `${needPin} of ${servicePoints.length} need a map pin before they can be quoted.`
              : "Every site has a valid map pin."
            : "Sites we collect from. Quotes price one service item at one site."}
        </CardDescription>
        <CardAction>
          <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
            <Plus data-icon="inline-start" />
            Add service point
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {servicePoints.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Number</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Area</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Map pin</TableHead>
                <TableHead>Invoiced as</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {servicePoints.map((sp) => {
                const issue = checkSiteLocation(sp.lat, sp.lng);
                const identity = invoiceIdentity(customer, sp.id);
                return (
                  <TableRow key={sp.id}>
                    <TableCell className="font-mono text-xs whitespace-nowrap">
                      {sp.number}
                    </TableCell>
                    <TableCell className="max-w-72">
                      <span className="block truncate text-sm font-medium">
                        {sp.name}
                      </span>
                      <span className="text-muted-foreground block truncate text-xs">
                        {sp.address}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm">
                      {sp.area}
                      <span className="text-muted-foreground block text-xs">
                        {sp.emirate}
                      </span>
                    </TableCell>
                    <TableCell>
                      <StatusPill
                        tone={sp.status === "active" ? "success" : "neutral"}
                        dot
                      >
                        {sp.status === "active" ? "Active" : "Inactive"}
                      </StatusPill>
                    </TableCell>
                    <TableCell>
                      {issue ? (
                        <>
                          <Badge variant="warning">
                            <MapPinX aria-hidden />
                            Needs pin
                          </Badge>
                          <span className="text-muted-foreground mt-1 block text-xs">
                            {SITE_LOCATION_ISSUE[issue]}
                          </span>
                        </>
                      ) : (
                        <span className="text-muted-foreground inline-flex items-center gap-1 font-mono text-xs">
                          <MapPinCheck
                            className="text-success size-3.5"
                            aria-label="Pin OK"
                          />
                          {sp.lat.toFixed(4)}, {sp.lng.toFixed(4)}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="max-w-64">
                      <span className="block truncate text-sm">
                        {identity.name}
                      </span>
                      <span className="text-muted-foreground block text-xs">
                        {IDENTITY_SOURCE[identity.source]}
                        {identity.trn ? (
                          <span className="font-mono"> · {identity.trn}</span>
                        ) : null}
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        ) : (
          <EmptyState
            icon={MapPin}
            title="No service points yet"
            description="Add the sites we will collect from, each with its map pin."
            className="py-10"
            action={
              <Button size="sm" onClick={() => setAdding(true)}>
                Add service point
              </Button>
            }
          />
        )}
      </CardContent>

      {adding ? (
        <AddServicePointDialog
          customer={customer}
          sites={servicePoints}
          onOpenChange={setAdding}
        />
      ) : null}
    </Card>
  );
}

function AddServicePointDialog({
  customer,
  sites,
  onOpenChange,
}: {
  customer: Customer;
  /** The customer's existing sites, shown on the pin map for context. */
  sites: ServicePoint[];
  onOpenChange: (open: boolean) => void;
}) {
  const id = useId();
  const [name, setName] = useState(`${customer.name} - `);
  const [address, setAddress] = useState("");
  const [area, setArea] = useState("");
  const [emirate, setEmirate] = useState<Emirate>(customer.emirate);
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [tried, setTried] = useState(false);

  const toNumber = (v: string) => (v.trim() === "" ? null : Number(v));
  const nameError = checkServicePointName(name);
  const pinIssue = checkSiteLocation(toNumber(lat), toNumber(lng));
  const errors = {
    name: nameError,
    address: address.trim().length < 3 ? "Enter the site address." : null,
    area: area.trim().length < 2 ? "Enter the area." : null,
    pin: pinIssue ? SITE_LOCATION_ISSUE[pinIssue] : null,
  };
  const valid = Object.values(errors).every((e) => !e);
  const show = (key: keyof typeof errors) => (tried ? errors[key] : null);

  function save() {
    setTried(true);
    if (!valid) return;
    const trimmed = name.trim();
    const created = createServicePoint({
      customerId: customer.id,
      name: trimmed,
      location: trimmed.split(" - ").slice(1).join(" - ").trim(),
      address: address.trim(),
      area: area.trim(),
      emirate,
      lat: Number(lat),
      lng: Number(lng),
      status: "active",
      attributes: [],
    });
    toast.success(`${created.number} added`, {
      description: `${created.name}. It is the same site in Field Service.`,
    });
    onOpenChange(false);
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Add service point</DialogTitle>
          <DialogDescription>
            A site we collect from. Its map pin must be the real site, inside
            the UAE.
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
          <Field
            label="Name"
            htmlFor={`${id}-name`}
            hint='Reads "Customer name - Location", e.g. "Palm Crescent - Marina Tower".'
          >
            <Input
              id={`${id}-name`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={Boolean(show("name")) || undefined}
              autoFocus
            />
            <FieldError message={show("name")} />
          </Field>
          <Field label="Address" htmlFor={`${id}-address`}>
            <Input
              id={`${id}-address`}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              aria-invalid={Boolean(show("address")) || undefined}
            />
            <FieldError message={show("address")} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Area" htmlFor={`${id}-area`}>
              <Input
                id={`${id}-area`}
                value={area}
                placeholder="e.g. Al Quoz"
                onChange={(e) => setArea(e.target.value)}
                aria-invalid={Boolean(show("area")) || undefined}
              />
              <FieldError message={show("area")} />
            </Field>
            <Field label="Emirate" htmlFor={`${id}-emirate`}>
              <Combobox
                id={`${id}-emirate`}
                options={EMIRATES.map((e) => ({ value: e, label: e }))}
                value={emirate}
                onValueChange={(v) => setEmirate((v || emirate) as Emirate)}
              />
            </Field>
          </div>
          <Field label="Map pin">
            <MapPinPicker
              value={
                toNumber(lat) !== null && toNumber(lng) !== null
                  ? { lat: Number(lat), lng: Number(lng) }
                  : null
              }
              onChange={(at) => {
                setLat(String(at.lat));
                setLng(String(at.lng));
              }}
              context={sites.filter((sp) => !checkSiteLocation(sp.lat, sp.lng))}
              invalid={Boolean(show("pin"))}
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                aria-label="Latitude"
                type="number"
                step="any"
                inputMode="decimal"
                placeholder="Latitude"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                aria-invalid={Boolean(show("pin")) || undefined}
              />
              <Input
                aria-label="Longitude"
                type="number"
                step="any"
                inputMode="decimal"
                placeholder="Longitude"
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                aria-invalid={Boolean(show("pin")) || undefined}
              />
            </div>
            <FieldError message={show("pin")} />
          </Field>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form={`${id}-form`}>
            Add service point
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
