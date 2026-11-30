import type { Metadata } from "next";
import { Quotes } from "@/app/crm/pages";
import { AppLayout } from "@/layouts";

export const metadata: Metadata = {
  title: "Quotes · CRM",
};

export default function Page() {
  return (
    <AppLayout>
      <Quotes />
    </AppLayout>
  );
}
