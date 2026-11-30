"use client";

import { PageHeader } from "@/components/shared";

export default function Reports() {
  return (
    <PageHeader
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "CRM", href: "/crm" },
      ]}
      title="Reports"
      description="Placeholder."
    />
  );
}
