import type { Metadata } from "next";
import { PriceEngine } from "@/app/crm/pages";
import { AppLayout } from "@/layouts";

export const metadata: Metadata = {
  title: "Price engine · CRM",
};

export default function Page() {
  return (
    <AppLayout>
      <PriceEngine />
    </AppLayout>
  );
}
