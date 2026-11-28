"use client";

import { useCallback, useEffect, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { logger } from "@/lib/logger";
import { DEVNET_USDC_MINT, lamportsToSol, sumTokenBalance } from "@/lib/solana";
import type { VaultBalances } from "@/lib/types";

const USDC_MINT = new PublicKey(DEVNET_USDC_MINT);

export type BalanceStatus = "disconnected" | "loading" | "ready" | "error";

export interface WalletBalances {
  status: BalanceStatus;
  /** Null until the first successful fetch for the connected wallet. */
  balances: VaultBalances | null;
  /** Set when the latest fetch failed; `balances` may still hold the last good values. */
  error: string | null;
  refresh: () => void;
}

/**
 * SOL and USDC balances of the connected wallet, read from the app's RPC endpoint.
 * Refetches whenever the wallet's account changes on-chain.
 */
export function useWalletBalances(): WalletBalances {
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const address = publicKey?.toBase58() ?? null;

  // Results are tagged with the address they belong to, so a wallet switch never shows stale data.
  const [data, setData] = useState<{ address: string; balances: VaultBalances } | null>(null);
  const [failure, setFailure] = useState<{ address: string; message: string } | null>(null);
  const [refreshCount, setRefreshCount] = useState(0);

  useEffect(() => {
    if (!publicKey) return;

    const owner = publicKey;
    const ownerAddress = owner.toBase58();
    let cancelled = false;

    async function load() {
      try {
        const [lamports, tokenAccounts] = await Promise.all([
          connection.getBalance(owner, "confirmed"),
          connection.getParsedTokenAccountsByOwner(owner, { mint: USDC_MINT }, "confirmed"),
        ]);
        if (cancelled) return;

        setData({
          address: ownerAddress,
          balances: { sol: lamportsToSol(lamports), usdc: sumTokenBalance(tokenAccounts.value) },
        });
        setFailure(null);
      } catch (cause) {
        if (cancelled) return;

        logger.error("Failed to load wallet balances", { address: ownerAddress, cause });
        setFailure({
          address: ownerAddress,
          message: cause instanceof Error ? cause.message : "Could not reach the Solana RPC",
        });
      }
    }

    void load();
    const subscription = connection.onAccountChange(owner, () => void load(), {
      commitment: "confirmed",
    });

    return () => {
      cancelled = true;
      void connection.removeAccountChangeListener(subscription);
    };
  }, [connection, publicKey, refreshCount]);

  const refresh = useCallback(() => setRefreshCount((count) => count + 1), []);

  const balances = data && data.address === address ? data.balances : null;
  const error = failure && failure.address === address ? failure.message : null;

  let status: BalanceStatus = "loading";
  if (!address) status = "disconnected";
  else if (balances) status = "ready";
  else if (error) status = "error";

  return { status, balances, error, refresh };
}
