"use client";

import { PageHeader } from "@/components/shared";

export default function Quotes() {
  return (
    <PageHeader
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "CRM", href: "/crm" },
      ]}
      title="Quotes"
      description="Placeholder."
    />
  );
}
