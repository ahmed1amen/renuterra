"use client";

import { PageHeader } from "@/components/shared";

export default function LeadDetail({ id }: { id: string }) {
  return (
    <PageHeader
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "CRM", href: "/crm" },
      ]}
      title="LeadDetail"
      description={`Placeholder for ${id}.`}
    />
  );
}
