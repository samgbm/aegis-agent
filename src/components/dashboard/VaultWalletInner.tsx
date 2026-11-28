"use client";

import { useEffect, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { RefreshCw, TriangleAlert } from "lucide-react";
import { useWalletStatus } from "@/components/SolanaProvider";
import { useWalletBalances } from "@/hooks/useWalletBalances";
import { WALLET_STORAGE_KEY } from "@/lib/solana";
import { cn, truncateAddress } from "@/lib/utils";
import { Tag } from "./Panel";

/** How long a connection may stay pending before the user is told what to check. */
const CONNECT_STALL_MS = 8_000;

const solFormat = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
});

const usdcFormat = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** True once `connecting` has been pending for longer than the stall threshold. */
function useConnectStalled(connecting: boolean): boolean {
  const [stalled, setStalled] = useState(false);

  useEffect(() => {
    if (!connecting) return;

    const timer = setTimeout(() => setStalled(true), CONNECT_STALL_MS);
    return () => {
      clearTimeout(timer);
      setStalled(false);
    };
  }, [connecting]);

  return connecting && stalled;
}

/** Forgets the selected wallet and reloads, which clears a connection request that never settles. */
function resetWalletConnection() {
  try {
    window.localStorage.removeItem(WALLET_STORAGE_KEY);
  } catch {
    // Storage can be unavailable (private mode); reloading alone still resets the request.
  }
  window.location.reload();
}

export default function VaultWalletInner() {
  const { publicKey, connected, connecting, wallet } = useWallet();
  const { error: walletError, clearError } = useWalletStatus();
  const { status, balances, error: balanceError, refresh } = useWalletBalances();
  const stalled = useConnectStalled(connecting);

  const address = publicKey?.toBase58();
  const walletName = wallet?.adapter.name ?? "your wallet";

  // A successful connection makes any earlier error irrelevant.
  useEffect(() => {
    if (connected) clearError();
  }, [connected, clearError]);

  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 font-mono text-[10px] tracking-widest text-slate-500 uppercase">
          Connected wallet
        </p>
        <div className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2.5">
          <div className="min-w-0">
            {address ? (
              <p className="truncate font-mono text-sm text-slate-100" title={address}>
                {truncateAddress(address, 6)}
              </p>
            ) : (
              <p className="font-mono text-sm text-slate-500">
                {connecting ? `Connecting to ${walletName}…` : "No wallet connected"}
              </p>
            )}
            <p className="mt-0.5 text-xs text-slate-500">
              {address
                ? `via ${walletName}`
                : connecting
                  ? "Approve the request in your wallet"
                  : "Connect a wallet to see its balances"}
            </p>
          </div>
          <span
            className={cn(
              "size-2 shrink-0 rounded-full",
              address ? "bg-emerald-400" : connecting ? "animate-pulse bg-amber-400" : "bg-slate-600",
            )}
            aria-hidden
          />
        </div>

        {stalled && (
          <div
            role="status"
            className="mt-2 rounded-lg border border-amber-400/30 bg-amber-400/5 px-3 py-2.5 text-xs text-amber-400"
          >
            <p className="flex items-start gap-2">
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              <span>
                {walletName} has not answered yet. Look for its approval window (it can open
                behind this one), or click the extension icon to unlock it and approve.
              </span>
            </p>
            <button
              type="button"
              onClick={resetWalletConnection}
              className="mt-2 rounded border border-amber-400/40 px-2 py-1 font-mono text-[10px] tracking-wider uppercase hover:bg-amber-400/10"
            >
              Reset and try again
            </button>
          </div>
        )}

        {walletError && !connected && !connecting && (
          <p
            role="alert"
            className="mt-2 flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/5 px-3 py-2.5 text-xs text-rose-500"
          >
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span>
              {walletError.wallet ? `${walletError.wallet}: ` : ""}
              {walletError.message || walletError.name}
            </span>
          </p>
        )}
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="font-mono text-[10px] tracking-widest text-slate-500 uppercase">
            Wallet balance
          </p>
          <div className="flex items-center gap-2">
            <Tag accent="emerald">Devnet</Tag>
            <button
              type="button"
              onClick={refresh}
              disabled={status === "disconnected"}
              aria-label="Refresh balances"
              title="Refresh balances"
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
            >
              <RefreshCw className={cn("size-3.5", status === "loading" && "animate-spin")} aria-hidden />
            </button>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-3" aria-busy={status === "loading"}>
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2.5">
            <dt className="text-xs text-slate-500">SOL</dt>
            <dd
              className={cn(
                "mt-1 font-mono text-xl font-semibold tabular-nums",
                balances ? "text-emerald-400" : "text-slate-600",
              )}
            >
              {balances ? solFormat.format(balances.sol) : status === "loading" ? "…" : "—"}
            </dd>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2.5">
            <dt className="text-xs text-slate-500">USDC</dt>
            <dd
              className={cn(
                "mt-1 font-mono text-xl font-semibold tabular-nums",
                balances ? "text-slate-100" : "text-slate-600",
              )}
            >
              {balances ? usdcFormat.format(balances.usdc) : status === "loading" ? "…" : "—"}
            </dd>
          </div>
        </dl>

        {balanceError && (
          <p role="alert" className="mt-2 text-xs text-rose-500">
            Could not load balances: {balanceError}
          </p>
        )}
      </div>
    </div>
  );
}
