import { Vault } from "lucide-react";
import { AgentDebitCard } from "./AgentDebitCard";
import { Panel } from "./Panel";
import { PolicyEditor } from "./PolicyEditor";
import { VaultWallet } from "./VaultWallet";

export function GuardianVaultCard() {
  return (
    <Panel title="Guardian Vault Status" icon={Vault} bodyClassName="space-y-5">
      <AgentDebitCard />
      <VaultWallet />
      <PolicyEditor />
    </Panel>
  );
}
