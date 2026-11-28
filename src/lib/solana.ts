/** Circle's USDC mint on Solana Devnet. */
export const DEVNET_USDC_MINT = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";

/** Key the wallet adapter uses to remember the selected wallet between visits. */
export const WALLET_STORAGE_KEY = "walletName";

const LAMPORTS_PER_SOL = 1_000_000_000;

export function lamportsToSol(lamports: number): number {
  return lamports / LAMPORTS_PER_SOL;
}

/** The slice of a `jsonParsed` SPL token account that carries its balance. */
export interface ParsedTokenAccount {
  account: {
    data: {
      parsed?: {
        info?: {
          tokenAmount?: { uiAmountString?: string | null };
        };
      };
    };
  };
}

/** A wallet can hold one mint in several token accounts, so balances are summed. */
export function sumTokenBalance(accounts: readonly ParsedTokenAccount[]): number {
  return accounts.reduce((total, { account }) => {
    const amount = Number(account.data.parsed?.info?.tokenAmount?.uiAmountString ?? 0);
    return Number.isFinite(amount) ? total + amount : total;
  }, 0);
}
