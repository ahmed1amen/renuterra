import type { Metadata } from "next";
import { Opportunities } from "@/app/crm/pages";
import { AppLayout } from "@/layouts";

export const metadata: Metadata = {
  title: "Opportunities · CRM",
};

export default function Page() {
  return (
    <AppLayout>
      <Opportunities />
    </AppLayout>
  );
}
