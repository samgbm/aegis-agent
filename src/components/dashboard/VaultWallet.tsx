"use client";

import dynamic from "next/dynamic";

// Wallet state only exists in the browser; skipping SSR avoids hydration mismatches.
export const VaultWallet = dynamic(() => import("./VaultWalletInner"), {
  ssr: false,
  loading: () => (
    <div className="space-y-5" aria-hidden>
      <div className="space-y-2">
        <div className="h-3 w-28 animate-pulse rounded bg-slate-800" />
        <div className="h-14 animate-pulse rounded-lg bg-slate-800/60" />
      </div>
      <div className="space-y-2">
        <div className="h-3 w-24 animate-pulse rounded bg-slate-800" />
        <div className="grid grid-cols-2 gap-3">
          <div className="h-16 animate-pulse rounded-lg bg-slate-800/60" />
          <div className="h-16 animate-pulse rounded-lg bg-slate-800/60" />
        </div>
      </div>
    </div>
  ),
});
