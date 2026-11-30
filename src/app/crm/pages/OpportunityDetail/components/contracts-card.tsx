"use client";

import Link from "next/link";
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
import { contractStatusOn } from "@/features/crm";
import type { Contract } from "@/mocks";
import { ContractStatusPill } from "../../../components";
import { formatAed, formatDate } from "../../../utils";

/** Contracts that came from this deal, with the status they have today. */
export function ContractsCard({
  contracts,
  allContracts,
}: {
  contracts: Contract[];
  /** Every contract: renewals decide whether an ended one expired or terminated. */
  allContracts: Contract[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Contracts</CardTitle>
        <CardDescription>
          A signed or active contract makes the deal won.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {contracts.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Contract</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Value</TableHead>
                <TableHead>Term</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {contracts.map((contract) => (
                <TableRow key={contract.id}>
                  <TableCell>
                    <Link
                      href={`/crm/contracts/${contract.id}`}
                      className="font-mono text-sm font-medium hover:underline"
                    >
                      {contract.number}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <ContractStatusPill
                      status={contractStatusOn(contract, allContracts)}
                    />
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm tabular-nums">
                    {formatAed(contract.value)}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap">
                    {formatDate(contract.startDate)} to{" "}
                    {formatDate(contract.endDate)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <p className="text-muted-foreground text-sm">
            No contracts yet. Convert an approved quote to create one.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
