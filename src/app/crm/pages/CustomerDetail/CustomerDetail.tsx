"use client";

import { PageHeader } from "@/components/shared";

export default function CustomerDetail({ id }: { id: string }) {
  return (
    <PageHeader
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "CRM", href: "/crm" },
      ]}
      title="CustomerDetail"
      description={`Placeholder for ${id}.`}
    />
  );
}
