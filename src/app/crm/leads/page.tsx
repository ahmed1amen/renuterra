import type { Metadata } from "next";
import { Leads } from "@/app/crm/pages";
import { AppLayout } from "@/layouts";

export const metadata: Metadata = {
  title: "Leads · CRM",
};

export default function Page() {
  return (
    <AppLayout>
      <Leads />
    </AppLayout>
  );
}
