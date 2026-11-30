"use client";

import { Trophy } from "lucide-react";
import { UserChip, winRateClass } from "@/app/crm/components";
import { formatAedShort, formatPct } from "@/app/crm/utils";
import { EmptyState } from "@/components/shared";
import {
  Card,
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
import type { RepScore } from "@/features/crm";
import { cn } from "@/lib/utils";

const NUM = "text-end font-mono text-xs tabular-nums";

/** Salespeople ranked by won value in the period; the owner filter highlights a row. */
export function AchieversCard({
  rows,
  periodText,
  ownerId,
}: {
  rows: RepScore[];
  periodText: string;
  ownerId: string | null;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Top achievers</CardTitle>
        <CardDescription>
          Won and lost deals {periodText}, ranked by won value. Open counts
          every open deal today.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <EmptyState
            icon={Trophy}
            title="No deals yet"
            description="Salespeople appear here once they own a deal."
            className="py-8"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Salesperson</TableHead>
                <TableHead className="text-end">Won</TableHead>
                <TableHead className="text-end">Lost</TableHead>
                <TableHead className="text-end">Open</TableHead>
                <TableHead className="text-end">Won value</TableHead>
                <TableHead className="text-end">Win rate</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow
                  key={r.userId}
                  className={cn(r.userId === ownerId && "bg-muted/60")}
                >
                  <TableCell>
                    <UserChip userId={r.userId} />
                  </TableCell>
                  <TableCell className={NUM}>{r.won}</TableCell>
                  <TableCell className={NUM}>{r.lost}</TableCell>
                  <TableCell className={NUM}>{r.open}</TableCell>
                  <TableCell className={NUM}>
                    {formatAedShort(r.wonValue)}
                  </TableCell>
                  <TableCell className={cn(NUM, winRateClass(r.winRate))}>
                    {formatPct(r.winRate)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
