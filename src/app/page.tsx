import { BrainFeedProvider } from "@/components/dashboard/BrainFeed";
import { ChaosSimulator } from "@/components/dashboard/ChaosSimulator";
import { GuardianVaultCard } from "@/components/dashboard/GuardianVaultCard";
import { Header } from "@/components/dashboard/Header";
import { ReceiptsList } from "@/components/dashboard/ReceiptsList";
import { ThreatColumn } from "@/components/dashboard/ThreatColumn";
import { MOCK_RECEIPTS } from "@/lib/mock-data";

export default function MissionControlPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <BrainFeedProvider>
        <main className="mx-auto grid w-full max-w-[1600px] flex-1 grid-cols-1 gap-4 p-4 lg:grid-cols-12 lg:gap-6 lg:p-6">
          <div className="lg:col-span-3">
            <GuardianVaultCard />
          </div>

          <div className="flex flex-col lg:col-span-6">
            <ThreatColumn />
          </div>

          <div className="flex flex-col gap-4 lg:col-span-3 lg:gap-6">
            <ChaosSimulator />
            <ReceiptsList receipts={MOCK_RECEIPTS} />
          </div>
        </main>
      </BrainFeedProvider>
    </div>
  );
}
