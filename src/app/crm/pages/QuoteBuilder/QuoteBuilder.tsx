"use client";

import { PageHeader } from "@/components/shared";

export default function QuoteBuilder() {
  return (
    <PageHeader
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "CRM", href: "/crm" },
      ]}
      title="QuoteBuilder"
      description="Placeholder."
    />
  );
}
