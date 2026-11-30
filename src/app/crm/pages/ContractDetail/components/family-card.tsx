"use client";

import Link from "next/link";
import { ContractStatusPill } from "@/app/crm/components";
import { formatDate } from "@/app/crm/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { contractStatusOn } from "@/features/crm";
import { cn } from "@/lib/utils";
import type { Contract } from "@/mocks";

/**
 * Every contract linked to this one: versions share `parentContractId`
 * (the first contract of the family), renewals point back with
 * `renewedFromId`. Walks both links in both directions, so a renewal of a
 * version, or a version of a renewal, shows up too.
 */
export function contractFamily(contract: Contract, all: Contract[]) {
  const byId = new Map(all.map((c) => [c.id, c]));
  const seen = new Set<string>([contract.id]);
  const queue = [contract];
  while (queue.length) {
    const c = queue.shift() as Contract;
    const root = c.parentContractId ?? c.id;
    const linked = [
      byId.get(root),
      c.renewedFromId ? byId.get(c.renewedFromId) : undefined,
      ...all.filter(
        (o) =>
          o.parentContractId === root ||
          o.renewedFromId === c.id ||
          o.parentContractId === c.id,
      ),
    ];
    for (const o of linked) {
      if (o && !seen.has(o.id)) {
        seen.add(o.id);
        queue.push(o);
      }
    }
  }
  return all
    .filter((c) => seen.has(c.id))
    .sort(
      (a, b) =>
        a.startDate.localeCompare(b.startDate) ||
        a.version - b.version ||
        a.createdAt.localeCompare(b.createdAt),
    );
}

function relation(c: Contract, all: Contract[]) {
  if (c.renewedFromId) {
    const from = all.find((o) => o.id === c.renewedFromId);
    return `Renewal of ${from?.number ?? "an earlier contract"}`;
  }
  if (c.parentContractId) return `Version ${c.version}`;
  return "Original";
}

export function FamilyCard({
  contract,
  all,
}: {
  contract: Contract;
  all: Contract[];
}) {
  const family = contractFamily(contract, all);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Versions and renewals</CardTitle>
        <CardDescription>
          The renewal chain and the version family this contract belongs to.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {family.length <= 1 ? (
          <p className="text-muted-foreground text-sm">
            No other versions or renewals yet.
          </p>
        ) : (
          <ol className="divide-border divide-y">
            {family.map((c) => {
              const current = c.id === contract.id;
              return (
                <li
                  key={c.id}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "flex items-center justify-between gap-3 py-2",
                    current && "bg-muted/50 -mx-2 rounded-lg px-2",
                  )}
                >
                  <div className="min-w-0">
                    {current ? (
                      <span className="font-mono text-sm font-medium">
                        {c.number}
                      </span>
                    ) : (
                      <Link
                        href={`/crm/contracts/${c.id}`}
                        className="font-mono text-sm font-medium hover:underline"
                      >
                        {c.number}
                      </Link>
                    )}
                    <span className="text-muted-foreground block text-xs">
                      {current ? "This contract · " : ""}
                      {relation(c, all)} · {formatDate(c.startDate)} to{" "}
                      {formatDate(c.endDate)}
                    </span>
                  </div>
                  <ContractStatusPill status={contractStatusOn(c, all)} />
                </li>
              );
            })}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
