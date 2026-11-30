import type { Metadata } from "next";
import { Contracts } from "@/app/crm/pages";
import { AppLayout } from "@/layouts";

export const metadata: Metadata = {
  title: "Contracts · CRM",
};

export default function Page() {
  return (
    <AppLayout>
      <Contracts />
    </AppLayout>
  );
}
