import type { Metadata } from "next";
import { QuoteDetail } from "@/app/crm/pages";
import { AppLayout } from "@/layouts";

export const metadata: Metadata = {
  title: "Quote · CRM",
};

export default async function Page({ params }: PageProps<"/crm/quotes/[id]">) {
  const { id } = await params;
  return (
    <AppLayout>
      <QuoteDetail id={id} />
    </AppLayout>
  );
}
