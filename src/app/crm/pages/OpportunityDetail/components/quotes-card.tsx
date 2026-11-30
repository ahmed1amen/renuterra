"use client";

import { FilePlus, Star } from "lucide-react";
import Link from "next/link";
import { StatusPill } from "@/components/shared";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { bestQuote, quoteTotal } from "@/features/crm";
import type { Quote } from "@/mocks";
import { QuoteStatusPill } from "../../../components";
import { formatAed, formatDate } from "../../../utils";

/**
 * This deal's quotes, newest first. The best one (approved > converted >
 * sent > draft, then newest) sets the deal's value (docs/product/crm.md
 * section 3, Deal value).
 */
export function QuotesCard({
  quotes,
  newQuoteHref,
}: {
  quotes: Quote[];
  /** `null` when the deal is closed and can't be quoted. */
  newQuoteHref: string | null;
}) {
  const best = bestQuote(quotes);
  const rows = [...quotes].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
  return (
    <Card>
      <CardHeader>
        <CardTitle>Quotes</CardTitle>
        <CardDescription>
          {best
            ? `Valued on ${best.number}, the best live quote.`
            : "No live quote: the deal is valued on its own figure."}
        </CardDescription>
        {newQuoteHref ? (
          <CardAction>
            <Button
              size="sm"
              variant="outline"
              nativeButton={false}
              render={<Link href={newQuoteHref} />}
            >
              <FilePlus data-icon="inline-start" />
              New quote
            </Button>
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent>
        {rows.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Quote</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Value</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Valid until</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((quote) => (
                <TableRow key={quote.id}>
                  <TableCell>
                    <span className="flex items-center gap-2">
                      <Link
                        href={`/crm/quotes/${quote.id}`}
                        className="font-mono text-sm font-medium hover:underline"
                      >
                        {quote.number}
                      </Link>
                      {quote.id === best?.id ? (
                        <StatusPill tone="success">
                          <Star className="size-3" aria-hidden />
                          Best
                        </StatusPill>
                      ) : null}
                    </span>
                  </TableCell>
                  <TableCell>
                    <QuoteStatusPill status={quote.status} />
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm tabular-nums">
                    {formatAed(quoteTotal(quote))}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap">
                    {formatDate(quote.createdAt)}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap">
                    {formatDate(quote.validUntil)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <p className="text-muted-foreground text-sm">
            No quotes yet.
            {newQuoteHref ? " Add one to move the deal to Quoting." : ""}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
