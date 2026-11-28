"use client";

import dynamic from "next/dynamic";
import { useWalletStatus } from "@/components/SolanaProvider";

// The wallet button reads browser-only wallet state, so it must never render on the server.
const WalletMultiButton = dynamic(
  () => import("@solana/wallet-adapter-react-ui").then((mod) => mod.WalletMultiButton),
  {
    ssr: false,
    loading: () => (
      <div
        className="h-10 w-36 animate-pulse rounded-lg border border-slate-800 bg-slate-900"
        aria-hidden
      />
    ),
  },
);

export function WalletButton() {
  const { noteUserAction } = useWalletStatus();

  return (
    <div className="aegis-wallet" onClickCapture={noteUserAction}>
      <WalletMultiButton />
    </div>
  );
}
