"use client";

import { PageHeader } from "@/components/shared";

export default function Dashboard() {
  return (
    <PageHeader
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "CRM", href: "/crm" },
      ]}
      title="Dashboard"
      description="Placeholder."
    />
  );
}
