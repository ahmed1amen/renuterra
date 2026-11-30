import type { Metadata } from "next";
import { CaseDetail } from "@/app/crm/pages";
import { AppLayout } from "@/layouts";

export const metadata: Metadata = {
  title: "Case · CRM",
};

export default async function Page({ params }: PageProps<"/crm/cases/[id]">) {
  const { id } = await params;
  return (
    <AppLayout>
      <CaseDetail id={id} />
    </AppLayout>
  );
}
