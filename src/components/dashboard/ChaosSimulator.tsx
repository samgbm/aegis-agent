import { Droplets, MessageSquareWarning, Zap, type LucideIcon } from "lucide-react";
import type { ChaosScenario } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Panel, Tag } from "./Panel";

const SCENARIOS: {
  id: ChaosScenario;
  label: string;
  hint: string;
  icon: LucideIcon;
  className: string;
}[] = [
  {
    id: "fud-tweet",
    label: "Simulate FUD Tweet",
    hint: "Social-sentiment shock",
    icon: MessageSquareWarning,
    className: "border-amber-400/30 text-amber-400",
  },
  {
    id: "liquidity-exploit",
    label: "Simulate Liquidity Exploit",
    hint: "Pool-drain anomaly",
    icon: Droplets,
    className: "border-rose-500/30 text-rose-500",
  },
];

export function ChaosSimulator() {
  return (
    <Panel
      title="Chaos Simulator"
      icon={Zap}
      accent="rose"
      aside={<Tag accent="amber">Offline</Tag>}
      bodyClassName="space-y-3"
    >
      {SCENARIOS.map(({ id, label, hint, icon: Icon, className }) => (
        <button
          key={id}
          type="button"
          disabled
          title="Not available yet"
          className={cn(
            "flex w-full items-center gap-3 rounded-lg border bg-slate-950/60 px-3 py-3 text-left",
            "disabled:cursor-not-allowed disabled:opacity-50",
            className,
          )}
        >
          <Icon className="size-5 shrink-0" aria-hidden />
          <span className="min-w-0">
            <span className="block text-sm font-medium">{label}</span>
            <span className="block text-xs text-slate-500">{hint}</span>
          </span>
        </button>
      ))}
      <p className="text-xs text-slate-500">
        Simulations are disabled until the agent runtime is connected.
      </p>
    </Panel>
  );
}
