"use client";

import { BookOpen, Calculator } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { toast } from "sonner";
import { DetailSkeleton } from "@/app/crm/components";
import { ErrorState, PageHeader } from "@/components/shared";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  editRateBook,
  resetRateBook,
  useCrmContainerTypes,
  useCrmServiceItems,
  useCrmServicePoints,
  useRateBook,
  useRateBookQuery,
} from "@/features/crm";
import type { RateBook } from "@/mocks";
import { type Prefill, PriceCalculator, RateBookTab } from "./components";

function numberParam(value: string | null) {
  if (value === null || value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

// `useSearchParams` needs a Suspense boundary for the route to prerender.
export default function PriceEngine() {
  return (
    <Suspense fallback={null}>
      <PriceEngineScreen />
    </Suspense>
  );
}

/**
 * Price engine (docs/product/crm.md section 9). It starts from a service
 * item; the item's container type explains the cost and its handling method
 * picks the formula. Prefill: `?item=&sp=&qty=&visits=`.
 */
function PriceEngineScreen() {
  const params = useSearchParams();
  const book = useRateBook();
  const fixture = useRateBookQuery();
  const items = useCrmServiceItems();
  const containerTypes = useCrmContainerTypes();
  const servicePoints = useCrmServicePoints();
  const [tab, setTab] = useState("calculator");
  // What "Publish" last shared; the baseline for "Unsaved changes" and Revert.
  const [published, setPublished] = useState<RateBook | null>(null);

  const prefill: Prefill = {
    itemId: params.get("item") ?? "",
    servicePointId: params.get("sp") ?? "",
    qty: numberParam(params.get("qty")),
    visits: numberParam(params.get("visits")),
  };

  const baseline = published ?? fixture.data;
  const dirty =
    Boolean(book.data && baseline) &&
    JSON.stringify(book.data) !== JSON.stringify(baseline);

  const queries = [book, items, containerTypes, servicePoints];
  const failed = queries.find((q) => q.isError);
  const rates = book.data;
  const catalogue = items.data;
  const types = containerTypes.data;
  const sites = servicePoints.data;

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "CRM", href: "/crm" },
          { label: "Price engine" },
        ]}
        title="Price engine"
        description="Cost-plus pricing for one service item at one site. The item's container type explains the cost; its handling method picks the formula."
      />

      {failed ? (
        <ErrorState
          error={failed.error}
          onRetry={() => {
            for (const q of queries) q.refetch();
          }}
        />
      ) : !rates || !catalogue || !types || !sites ? (
        <DetailSkeleton label="Loading the price engine" />
      ) : (
        <Tabs value={tab} onValueChange={(v) => setTab(String(v))}>
          <TabsList variant="line">
            <TabsTrigger value="calculator">
              <Calculator aria-hidden />
              Calculator
            </TabsTrigger>
            <TabsTrigger value="rate-book">
              <BookOpen aria-hidden />
              Rate book
              {dirty ? (
                <span
                  className="bg-warning size-1.5 rounded-full"
                  title="Unsaved changes"
                />
              ) : null}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="calculator" className="pt-4">
            <PriceCalculator
              // A new prefill link starts a fresh calculation.
              key={params.toString()}
              book={rates}
              items={catalogue}
              containerTypes={types}
              servicePoints={sites}
              prefill={prefill}
            />
          </TabsContent>
          <TabsContent value="rate-book" className="pt-4">
            <RateBookTab
              book={rates}
              containerTypes={types}
              dirty={dirty}
              onRevert={() => {
                resetRateBook();
                if (published) editRateBook(published);
                toast.success("Rate book reverted", {
                  description: published
                    ? "Back to the last published rates."
                    : "Back to the standard rates.",
                });
              }}
              onPublish={() => {
                setPublished(rates);
                toast.success("Published for everyone (prototype)", {
                  description: "New quotes price from these rates.",
                });
              }}
            />
          </TabsContent>
        </Tabs>
      )}
    </>
  );
}
