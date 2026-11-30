"use client";

import { PageHeader } from "@/components/shared";

export default function OpportunityDetail({ id }: { id: string }) {
  return (
    <PageHeader
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "CRM", href: "/crm" },
      ]}
      title="OpportunityDetail"
      description={`Placeholder for ${id}.`}
    />
  );
}
