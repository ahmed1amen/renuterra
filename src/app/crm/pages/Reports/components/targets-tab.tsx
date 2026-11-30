"use client";

import { Pencil, Target } from "lucide-react";
import { useState } from "react";
import { UserChip } from "@/app/crm/components";
import { formatAed } from "@/app/crm/utils";
import { ChoiceChips } from "@/components/shared";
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
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { yearlyTarget } from "@/features/crm";
import { cn } from "@/lib/utils";
import type { ReportData } from "../hooks";
import { NUM, REPS, THIS_YEAR, YEAR_OPTIONS } from "./report-ui";
import { SetTargetDialog, type TargetPreset } from "./set-target-dialog";

/** Targets per salesperson for a year: monthly MRR, monthly SER and yearly (docs/product/crm.md section 8). */
export function TargetsTab({ data }: { data: ReportData }) {
  const [year, setYear] = useState(String(THIS_YEAR));
  const [preset, setPreset] = useState<TargetPreset | null>(null);
  const y = Number(year);

  const rows = REPS.map((rep) => ({
    rep,
    target: data.targets.find((t) => t.userId === rep.id && t.year === y),
  }));
  const set = rows.flatMap((r) => (r.target ? [r.target] : []));
  const total = {
    mrr: set.reduce((n, t) => n + t.mrrMonthly, 0),
    ser: set.reduce((n, t) => n + t.serMonthly, 0),
    yearly: set.reduce((n, t) => n + yearlyTarget(t), 0),
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sales targets, {year}</CardTitle>
        <CardDescription>
          Monthly targets for new MRR and SER won. Yearly target = (MRR + SER) ×
          12.
        </CardDescription>
        <CardAction className="flex items-center gap-3">
          <ChoiceChips
            label="Year"
            options={YEAR_OPTIONS}
            value={year}
            onChange={setYear}
          />
          <Button size="sm" onClick={() => setPreset({ userId: "", year: y })}>
            <Target data-icon="inline-start" />
            Set targets
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Salesperson</TableHead>
              <TableHead className="text-end">Monthly MRR target</TableHead>
              <TableHead className="text-end">Monthly SER target</TableHead>
              <TableHead className="text-end">Yearly target</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(({ rep, target }) => (
              <TableRow key={rep.id}>
                <TableCell>
                  <UserChip userId={rep.id} />
                </TableCell>
                {target ? (
                  <>
                    <TableCell className={NUM}>
                      {formatAed(target.mrrMonthly)}
                    </TableCell>
                    <TableCell className={NUM}>
                      {formatAed(target.serMonthly)}
                    </TableCell>
                    <TableCell className={cn(NUM, "font-semibold")}>
                      {formatAed(yearlyTarget(target))}
                    </TableCell>
                  </>
                ) : (
                  <TableCell
                    colSpan={3}
                    className="text-muted-foreground text-end text-sm"
                  >
                    Not set for {year}
                  </TableCell>
                )}
                <TableCell className="text-end">
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => setPreset({ userId: rep.id, year: y })}
                  >
                    <Pencil data-icon="inline-start" />
                    {target ? "Edit" : "Set"}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell className="font-medium">Team</TableCell>
              <TableCell className={NUM}>{formatAed(total.mrr)}</TableCell>
              <TableCell className={NUM}>{formatAed(total.ser)}</TableCell>
              <TableCell className={cn(NUM, "font-semibold")}>
                {formatAed(total.yearly)}
              </TableCell>
              <TableCell />
            </TableRow>
          </TableFooter>
        </Table>
      </CardContent>
      <SetTargetDialog
        preset={preset}
        targets={data.targets}
        onClose={() => setPreset(null)}
      />
    </Card>
  );
}
