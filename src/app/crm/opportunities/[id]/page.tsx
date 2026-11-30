import type { Metadata } from "next";
import { OpportunityDetail } from "@/app/crm/pages";
import { AppLayout } from "@/layouts";

export const metadata: Metadata = {
  title: "Opportunity · CRM",
};

export default async function Page({
  params,
}: PageProps<"/crm/opportunities/[id]">) {
  const { id } = await params;
  return (
    <AppLayout>
      <OpportunityDetail id={id} />
    </AppLayout>
  );
}
