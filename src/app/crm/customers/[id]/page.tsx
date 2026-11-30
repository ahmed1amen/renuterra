import type { Metadata } from "next";
import { CustomerDetail } from "@/app/crm/pages";
import { AppLayout } from "@/layouts";

export const metadata: Metadata = {
  title: "Customer · CRM",
};

export default async function Page({
  params,
}: PageProps<"/crm/customers/[id]">) {
  const { id } = await params;
  return (
    <AppLayout>
      <CustomerDetail id={id} />
    </AppLayout>
  );
}
