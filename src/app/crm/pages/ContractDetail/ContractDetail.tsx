"use client";

import { PageHeader } from "@/components/shared";

export default function ContractDetail({ id }: { id: string }) {
  return (
    <PageHeader
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "CRM", href: "/crm" },
      ]}
      title="ContractDetail"
      description={`Placeholder for ${id}.`}
    />
  );
}
