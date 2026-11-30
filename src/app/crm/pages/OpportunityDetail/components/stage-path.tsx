import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { OpportunityStage } from "@/mocks";
import { STAGE } from "../../../components";

/** The happy path a deal walks; lost sits outside it. */
const PATH: OpportunityStage[] = [
  "new",
  "qualified",
  "quoting",
  "negotiation",
  "won",
];

/**
 * New → Qualified → Quoting → Negotiation → Won, with the derived stage
 * highlighted. A lost deal shows the path greyed out.
 */
export function StagePath({ stage }: { stage: OpportunityStage }) {
  const at = PATH.indexOf(stage);
  const lost = stage === "lost";
  return (
    <ol
      className="flex w-full items-stretch gap-1"
      aria-label={`Stage: ${STAGE[stage].label}`}
    >
      {PATH.map((step, index) => {
        const done = !lost && index < at;
        const current = !lost && index === at;
        return (
          <li
            key={step}
            aria-current={current ? "step" : undefined}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium",
              current && step === "won"
                ? "bg-success-bg text-success ring-success ring-1"
                : current
                  ? "bg-primary text-primary-foreground"
                  : done
                    ? "bg-success-bg text-success"
                    : "bg-muted text-muted-foreground",
              lost && "opacity-60",
            )}
          >
            {done ? <Check className="size-3.5" aria-hidden /> : null}
            {STAGE[step].label}
          </li>
        );
      })}
    </ol>
  );
}
