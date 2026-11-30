"use client";

import { PageHeader } from "@/components/shared";

export default function Customers() {
  return (
    <PageHeader
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "CRM", href: "/crm" },
      ]}
      title="Customers"
      description="Placeholder."
    />
  );
}
