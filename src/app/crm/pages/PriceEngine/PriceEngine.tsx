"use client";

import { PageHeader } from "@/components/shared";

export default function PriceEngine() {
  return (
    <PageHeader
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "CRM", href: "/crm" },
      ]}
      title="PriceEngine"
      description="Placeholder."
    />
  );
}
