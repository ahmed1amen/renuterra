import type { Metadata } from "next";
import { ContractDetail } from "@/app/crm/pages";
import { AppLayout } from "@/layouts";

export const metadata: Metadata = {
  title: "Contract · CRM",
};

export default async function Page({
  params,
}: PageProps<"/crm/contracts/[id]">) {
  const { id } = await params;
  return (
    <AppLayout>
      <ContractDetail id={id} />
    </AppLayout>
  );
}
