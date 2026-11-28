import { ChaosSimulator } from "@/components/dashboard/ChaosSimulator";
import { GuardianVaultCard } from "@/components/dashboard/GuardianVaultCard";
import { Header } from "@/components/dashboard/Header";
import { ReceiptsList } from "@/components/dashboard/ReceiptsList";
import { RiskGauge } from "@/components/dashboard/RiskGauge";
import { ThoughtStream } from "@/components/dashboard/ThoughtStream";
import { MOCK_RECEIPTS, MOCK_THOUGHTS } from "@/lib/mock-data";
import { DEFAULT_RISK_SCORE } from "@/lib/risk";

export default function MissionControlPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="mx-auto grid w-full max-w-[1600px] flex-1 grid-cols-1 gap-4 p-4 lg:grid-cols-12 lg:gap-6 lg:p-6">
        <div className="lg:col-span-3">
          <GuardianVaultCard />
        </div>

        <div className="flex flex-col gap-4 lg:col-span-6 lg:gap-6">
          <RiskGauge score={DEFAULT_RISK_SCORE} />
          <ThoughtStream events={MOCK_THOUGHTS} />
        </div>

        <div className="flex flex-col gap-4 lg:col-span-3 lg:gap-6">
          <ChaosSimulator />
          <ReceiptsList receipts={MOCK_RECEIPTS} />
        </div>
      </main>
    </div>
  );
}
