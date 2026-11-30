import type { Metadata } from "next";
import { Customers } from "@/app/crm/pages";
import { AppLayout } from "@/layouts";

export const metadata: Metadata = {
  title: "Customers · CRM",
};

export default function Page() {
  return (
    <AppLayout>
      <Customers />
    </AppLayout>
  );
}
