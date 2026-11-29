import { ScrollText, Vault } from "lucide-react";
import type { GuardrailPolicy } from "@/lib/types";
import { AgentDebitCard } from "./AgentDebitCard";
import { Panel } from "./Panel";
import { VaultWallet } from "./VaultWallet";

interface GuardianVaultCardProps {
  /** Set once the policy parser exists (Increment 3). */
  policy?: GuardrailPolicy;
}

export function GuardianVaultCard({ policy }: GuardianVaultCardProps) {
  return (
    <Panel title="Guardian Vault Status" icon={Vault} bodyClassName="space-y-5">
      <AgentDebitCard />
      <VaultWallet />

      <div>
        <p className="mb-2 font-mono text-[10px] tracking-widest text-slate-500 uppercase">
          Guardrail policy
        </p>
        {policy ? (
          <p className="rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2.5 text-sm text-slate-300">
            {policy.summary}
          </p>
        ) : (
          <div className="flex items-start gap-3 rounded-lg border border-dashed border-slate-700 px-3 py-3">
            <ScrollText className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden />
            <div>
              <p className="text-sm text-slate-300">No policy configured</p>
              <p className="mt-0.5 text-xs text-slate-500">
                Natural-language guardrails will appear here once the policy parser is live.
              </p>
            </div>
          </div>
        )}
      </div>
    </Panel>
  );
}
