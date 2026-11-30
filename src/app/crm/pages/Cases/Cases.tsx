"use client";

import { PageHeader } from "@/components/shared";

export default function Cases() {
  return (
    <PageHeader
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "CRM", href: "/crm" },
      ]}
      title="Cases"
      description="Placeholder."
    />
  );
}
