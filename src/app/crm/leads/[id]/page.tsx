import type { Metadata } from "next";
import { LeadDetail } from "@/app/crm/pages";
import { AppLayout } from "@/layouts";

export const metadata: Metadata = {
  title: "Lead · CRM",
};

export default async function Page({ params }: PageProps<"/crm/leads/[id]">) {
  const { id } = await params;
  return (
    <AppLayout>
      <LeadDetail id={id} />
    </AppLayout>
  );
}
