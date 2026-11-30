import type { Metadata } from "next";
import { PipelineTracker } from "@/app/crm/pages";
import { AppLayout } from "@/layouts";

export const metadata: Metadata = {
  title: "Pipeline tracker · CRM",
};

export default function Page() {
  return (
    <AppLayout>
      <PipelineTracker />
    </AppLayout>
  );
}
