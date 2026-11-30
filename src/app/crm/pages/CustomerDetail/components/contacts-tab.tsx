"use client";

import { Mail, Phone, Plus, Star, UserRound } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { CONTACT_ROLE, FieldError, optionsOf } from "@/app/crm/components";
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
import { Label } from "@/components/ui/label";
import {
  normaliseUaePhone,
  setPrimaryContact,
  updateCustomer,
} from "@/features/crm";
import type { ContactRole, Customer, CustomerContact } from "@/mocks";

const ROLE_OPTIONS = optionsOf(CONTACT_ROLE);

/** Contact cards; one primary per customer (docs/product/crm.md section 6). */
export function ContactsTab({ customer }: { customer: Customer }) {
  const [adding, setAdding] = useState(false);
  const contacts = [...customer.contacts].sort(
    (a, b) => Number(b.isPrimary) - Number(a.isPrimary),
  );

  function makePrimary(contact: CustomerContact) {
    updateCustomer(customer.id, {
      contacts: setPrimaryContact(customer.contacts, contact.name),
    });
    toast.success(`${contact.name} is now the primary contact`);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-muted-foreground text-sm">
          One primary contact per customer; setting one clears the others.
        </p>
        <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
          <Plus data-icon="inline-start" />
          Add contact
        </Button>
      </div>

      {contacts.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {contacts.map((contact) => (
            <Card key={contact.name}>
              <CardHeader>
                <CardTitle className="text-sm">{contact.name}</CardTitle>
                <CardDescription>{contact.title || "-"}</CardDescription>
                <CardAction>
                  {contact.isPrimary ? (
                    <Badge variant="info">
                      <Star aria-hidden />
                      Primary
                    </Badge>
                  ) : (
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => makePrimary(contact)}
                    >
                      Make primary
                    </Button>
                  )}
                </CardAction>
              </CardHeader>
              <CardContent className="space-y-1.5 text-sm">
                <p className="text-muted-foreground text-xs">
                  {CONTACT_ROLE[contact.role]}
                </p>
                {contact.phone ? (
                  <p className="flex items-center gap-1.5">
                    <Phone
                      className="text-muted-foreground size-3.5"
                      aria-hidden
                    />
                    {contact.phone}
                  </p>
                ) : null}
                {contact.email ? (
                  <a
                    href={`mailto:${contact.email}`}
                    className="text-info flex items-center gap-1.5 hover:underline"
                  >
                    <Mail className="size-3.5" aria-hidden />
                    <span className="truncate">{contact.email}</span>
                  </a>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent>
            <EmptyState
              icon={UserRound}
              title="No contacts yet"
              description="Add the people we deal with: decision maker, operations, billing."
              className="py-10"
            />
          </CardContent>
        </Card>
      )}

      {adding ? (
        <AddContactDialog customer={customer} onOpenChange={setAdding} />
      ) : null}
    </div>
  );
}

function AddContactDialog({
  customer,
  onOpenChange,
}: {
  customer: Customer;
  onOpenChange: (open: boolean) => void;
}) {
  const id = useId();
  const first = customer.contacts.length === 0;
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [role, setRole] = useState<ContactRole>("operations");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [primary, setPrimary] = useState(first);
  const [tried, setTried] = useState(false);

  const national = phone.trim() ? normaliseUaePhone(phone) : null;
  const errors = {
    name:
      name.trim().length < 2
        ? "Enter the contact's name."
        : customer.contacts.some(
              (c) => c.name.toLowerCase() === name.trim().toLowerCase(),
            )
          ? "This customer already has a contact with that name."
          : null,
    phone:
      phone.trim() && !national
        ? "Enter a UAE phone number, e.g. 050 555 0000."
        : null,
    email:
      email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())
        ? "Enter a valid email."
        : null,
    reach: !phone.trim() && !email.trim() ? "Add a phone or an email." : null,
  };
  const valid = Object.values(errors).every((e) => !e);
  const show = (key: keyof typeof errors) => (tried ? errors[key] : null);

  function save() {
    setTried(true);
    if (!valid) return;
    const contact: CustomerContact = {
      name: name.trim(),
      title: title.trim(),
      role,
      phone: national ?? "",
      email: email.trim(),
      isPrimary: false,
    };
    const next = [...customer.contacts, contact];
    updateCustomer(customer.id, {
      contacts: primary ? setPrimaryContact(next, contact.name) : next,
    });
    toast.success(`${contact.name} added`, {
      description: primary ? "Now the primary contact." : CONTACT_ROLE[role],
    });
    onOpenChange(false);
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add contact</DialogTitle>
          <DialogDescription>
            Someone at {customer.name} we deal with.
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
          <div className="grid grid-cols-2 gap-3">
            <Field label="Name" htmlFor={`${id}-name`}>
              <Input
                id={`${id}-name`}
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-invalid={Boolean(show("name")) || undefined}
                autoFocus
              />
              <FieldError message={show("name")} />
            </Field>
            <Field label="Job title" htmlFor={`${id}-title`}>
              <Input
                id={`${id}-title`}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </Field>
          </div>
          <Field label="Role" htmlFor={`${id}-role`}>
            <Combobox
              id={`${id}-role`}
              options={ROLE_OPTIONS}
              value={role}
              onValueChange={(v) => setRole((v || role) as ContactRole)}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Phone" htmlFor={`${id}-phone`}>
              <Input
                id={`${id}-phone`}
                type="tel"
                value={phone}
                placeholder="+971 50 555 0000"
                onChange={(e) => setPhone(e.target.value)}
                aria-invalid={
                  Boolean(show("phone") || show("reach")) || undefined
                }
              />
              <FieldError message={show("phone")} />
            </Field>
            <Field label="Email" htmlFor={`${id}-email`}>
              <Input
                id={`${id}-email`}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={
                  Boolean(show("email") || show("reach")) || undefined
                }
              />
              <FieldError message={show("email")} />
            </Field>
          </div>
          <FieldError message={show("reach")} />
          <Label className="flex items-center gap-2 font-normal">
            <Checkbox
              checked={primary}
              onCheckedChange={(v) => setPrimary(Boolean(v))}
              disabled={first}
            />
            Make primary contact
            {first ? (
              <span className="text-muted-foreground text-xs">
                (the first contact always is)
              </span>
            ) : null}
          </Label>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form={`${id}-form`}>
            Add contact
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
