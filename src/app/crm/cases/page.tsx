import type { Metadata } from "next";
import { Cases } from "@/app/crm/pages";
import { AppLayout } from "@/layouts";

export const metadata: Metadata = {
  title: "Cases · CRM",
};

export default function Page() {
  return (
    <AppLayout>
      <Cases />
    </AppLayout>
  );
}
