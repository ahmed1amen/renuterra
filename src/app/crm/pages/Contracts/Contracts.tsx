"use client";

import { PageHeader } from "@/components/shared";

export default function Contracts() {
  return (
    <PageHeader
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "CRM", href: "/crm" },
      ]}
      title="Contracts"
      description="Placeholder."
    />
  );
}
