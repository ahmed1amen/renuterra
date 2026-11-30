import type { Metadata } from "next";
import { ServicePoints } from "@/app/crm/pages";
import { AppLayout } from "@/layouts";

export const metadata: Metadata = {
  title: "Service points · CRM",
};

export default function Page() {
  return (
    <AppLayout>
      <ServicePoints />
    </AppLayout>
  );
}
