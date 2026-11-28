"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Adapter, WalletError } from "@solana/wallet-adapter-base";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { DEFAULT_SOLANA_RPC_URL } from "@/lib/env";
import { logger } from "@/lib/logger";
import { WALLET_STORAGE_KEY } from "@/lib/solana";

import "@solana/wallet-adapter-react-ui/styles.css";

// Must be referenced as a literal `process.env.NEXT_PUBLIC_*` so Next.js inlines it for the browser.
const RPC_ENDPOINT = process.env.NEXT_PUBLIC_SOLANA_RPC_URL || DEFAULT_SOLANA_RPC_URL;

/**
 * Phantom, Solflare and other current wallets register themselves through the Wallet
 * Standard and are discovered automatically, so no adapters are listed here. Only add a
 * legacy adapter for a wallet that does not support the standard.
 */
const WALLETS: Adapter[] = [];

export interface WalletErrorInfo {
  name: string;
  message: string;
  wallet?: string;
}

interface WalletStatusContextValue {
  /** The most recent error from a connection the user started, if any. */
  error: WalletErrorInfo | null;
  clearError: () => void;
  /** Call when the user clicks the wallet button, so later errors are shown rather than only logged. */
  noteUserAction: () => void;
}

const WalletStatusContext = createContext<WalletStatusContextValue>({
  error: null,
  clearError: () => {},
  noteUserAction: () => {},
});

export function useWalletStatus(): WalletStatusContextValue {
  return useContext(WalletStatusContext);
}

export function SolanaProvider({ children }: { children: ReactNode }) {
  const [error, setError] = useState<WalletErrorInfo | null>(null);
  const userActedRef = useRef(false);

  const handleError = useCallback((walletError: WalletError, adapter?: Adapter) => {
    const info: WalletErrorInfo = {
      name: walletError.name,
      message: walletError.message,
      wallet: adapter?.name,
    };

    // A silent auto-connect on page load fails whenever the wallet no longer trusts the app.
    // That is expected, so it is logged but not shown as an error.
    if (!userActedRef.current) {
      logger.info("Wallet auto-connect did not complete", { ...info });
      return;
    }

    // Logged as a warning: these are mostly user decisions (a rejected request), not app faults.
    logger.warn("Wallet error", { ...info });
    setError(info);
  }, []);

  const status = useMemo<WalletStatusContextValue>(
    () => ({
      error,
      clearError: () => setError(null),
      noteUserAction: () => {
        userActedRef.current = true;
      },
    }),
    [error],
  );

  return (
    <ConnectionProvider endpoint={RPC_ENDPOINT} config={{ commitment: "confirmed" }}>
      <WalletProvider
        wallets={WALLETS}
        localStorageKey={WALLET_STORAGE_KEY}
        onError={handleError}
        autoConnect
      >
        <WalletModalProvider>
          <WalletStatusContext.Provider value={status}>{children}</WalletStatusContext.Provider>
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
