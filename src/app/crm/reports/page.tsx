import type { Metadata } from "next";
import { Reports } from "@/app/crm/pages";
import { AppLayout } from "@/layouts";

export const metadata: Metadata = {
  title: "Reports · CRM",
};

export default function Page() {
  return (
    <AppLayout>
      <Reports />
    </AppLayout>
  );
}
