"use client";

import { PageHeader } from "@/components/shared";

export default function Opportunities() {
  return (
    <PageHeader
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "CRM", href: "/crm" },
      ]}
      title="Opportunities"
      description="Placeholder."
    />
  );
}
