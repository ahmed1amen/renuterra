"use client";

import { PageHeader } from "@/components/shared";

export default function Leads() {
  return (
    <PageHeader
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "CRM", href: "/crm" },
      ]}
      title="Leads"
      description="Placeholder."
    />
  );
}
