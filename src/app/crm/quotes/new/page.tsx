import type { Metadata } from "next";
import { QuoteBuilder } from "@/app/crm/pages";
import { AppLayout } from "@/layouts";

export const metadata: Metadata = {
  title: "New quote · CRM",
};

export default function Page() {
  return (
    <AppLayout>
      <QuoteBuilder />
    </AppLayout>
  );
}
