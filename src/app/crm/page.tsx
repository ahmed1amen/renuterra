import type { Metadata } from "next";
import { Dashboard } from "@/app/crm/pages";
import { AppLayout } from "@/layouts";

export const metadata: Metadata = {
  title: "CRM",
};

export default function Page() {
  return (
    <AppLayout>
      <Dashboard />
    </AppLayout>
  );
}
