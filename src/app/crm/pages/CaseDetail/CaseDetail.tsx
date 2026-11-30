"use client";

import { PageHeader } from "@/components/shared";

export default function CaseDetail({ id }: { id: string }) {
  return (
    <PageHeader
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "CRM", href: "/crm" },
      ]}
      title="CaseDetail"
      description={`Placeholder for ${id}.`}
    />
  );
}
