import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import {
  PublicKey,
  type ParsedInstruction,
  type ParsedTransactionWithMeta,
  type PartiallyDecodedInstruction,
} from "@solana/web3.js";
import { parseEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import {
  AgentWalletError,
  MICRO_PAYMENT_LAMPORTS,
  buildPaymentRequired,
  claimPaymentSignature,
  getAgentConnection,
  loadAgentKeypair,
  parsePaymentSignatureHeader,
} from "./agentWallet";

/** A paid signature older than this is rejected even if it has not been replayed. */
export const PAYMENT_MAX_AGE_SECONDS = 15 * 60;

const VERIFY_ATTEMPTS = 3;
const VERIFY_RETRY_MS = 250;

export type ThreatEventType = "fud" | "exploit";

export interface ThreatIntelBody {
  protocol: string;
  eventType: ThreatEventType;
  telemetry: {
    tvlDeltaUsd: number;
    contractDrain: boolean;
    verifiedAuditAlert: "critical" | "watch";
    summary: string;
  };
}

export type ThreatIntelResult = { status: number; body: Record<string, unknown> };

type Instruction = ParsedInstruction | PartiallyDecodedInstruction;

function isParsedInstruction(ix: Instruction): ix is ParsedInstruction {
  return "parsed" in ix;
}

export function parseThreatIntelBody(
  body: unknown,
): { protocol: string; eventType: ThreatEventType } | { error: string } {
  if (!body || typeof body !== "object") return { error: "Body must be a JSON object" };

  const record = body as Record<string, unknown>;
  if (typeof record.protocol !== "string" || record.protocol.trim() === "") {
    return { error: "protocol must be a non-empty string" };
  }
  if (record.eventType !== "fud" && record.eventType !== "exploit") {
    return { error: 'eventType must be "fud" or "exploit"' };
  }

  return { protocol: record.protocol.trim(), eventType: record.eventType };
}

export function buildThreatIntel(protocol: string, eventType: ThreatEventType): ThreatIntelBody {
  if (eventType === "exploit") {
    return {
      protocol,
      eventType,
      telemetry: {
        tvlDeltaUsd: -1_840_000,
        contractDrain: true,
        verifiedAuditAlert: "critical",
        summary: `${protocol} lost liquidity while a privileged withdraw executed outside the published timelock.`,
      },
    };
  }

  return {
    protocol,
    eventType,
    telemetry: {
      tvlDeltaUsd: -12_400,
      contractDrain: false,
      verifiedAuditAlert: "watch",
      summary: `${protocol} saw a narrative sell-off. On-chain balances and authorities are unchanged.`,
    },
  };
}

export function resolveOracleRecipient(): string {
  const configured = parseEnv().oracleRecipientPubkey;
  if (configured) {
    try {
      return new PublicKey(configured).toBase58();
    } catch {
      throw new AgentWalletError("ORACLE_RECIPIENT_PUBKEY is not a Solana public key", "invalid_recipient");
    }
  }
  return loadAgentKeypair().publicKey.toBase58();
}

/** Sum of native SOL transfers to `recipient`. SPL token transfers do not count. */
export function lamportsPaidTo(tx: ParsedTransactionWithMeta, recipient: string): number {
  const groups: readonly Instruction[][] = [
    tx.transaction.message.instructions,
    ...(tx.meta?.innerInstructions?.map((inner) => inner.instructions) ?? []),
  ];

  let total = 0;
  for (const group of groups) {
    for (const ix of group) {
      if (ix.programId.equals(TOKEN_PROGRAM_ID)) continue;
      if (!isParsedInstruction(ix)) continue;
      if (ix.program !== "system" || ix.parsed.type !== "transfer") continue;

      const info = ix.parsed.info as { destination?: unknown; lamports?: unknown };
      if (info.destination === recipient && typeof info.lamports === "number") {
        total += info.lamports;
      }
    }
  }
  return total;
}

async function fetchConfirmedTransaction(signature: string): Promise<ParsedTransactionWithMeta | null> {
  const connection = getAgentConnection();
  let lastError: unknown;

  for (let attempt = 1; attempt <= VERIFY_ATTEMPTS; attempt += 1) {
    try {
      const tx = await connection.getParsedTransaction(signature, {
        commitment: "confirmed",
        maxSupportedTransactionVersion: 0,
      });
      if (tx) return tx;
    } catch (error) {
      lastError = error;
      logger.error("solana rpc failed", { operation: "getParsedTransaction", signature, attempt, error });
    }

    if (attempt < VERIFY_ATTEMPTS) {
      await new Promise((resolve) => setTimeout(resolve, VERIFY_RETRY_MS));
    }
  }

  if (lastError) {
    throw new AgentWalletError("Failed to verify the payment transaction", "rpc_failed");
  }
  return null;
}

export async function verifyDevnetPayment(
  signature: string,
  recipient: string,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const tx = await fetchConfirmedTransaction(signature);
  if (!tx) return { ok: false, reason: "Payment transaction was not found on Devnet" };
  if (tx.meta?.err) return { ok: false, reason: "Payment transaction failed on Devnet" };
  if (!tx.transaction.signatures.includes(signature)) {
    return { ok: false, reason: "Payment signature does not match the transaction" };
  }
  if (tx.blockTime == null) return { ok: false, reason: "Payment transaction has no block time" };

  const ageSeconds = Math.floor(Date.now() / 1000) - tx.blockTime;
  if (ageSeconds > PAYMENT_MAX_AGE_SECONDS) {
    return { ok: false, reason: "Payment transaction is too old" };
  }

  if (lamportsPaidTo(tx, recipient) < MICRO_PAYMENT_LAMPORTS) {
    return { ok: false, reason: "Payment amount is below the required micro-fee" };
  }

  return { ok: true };
}

export async function handleThreatIntel(input: {
  body: unknown;
  paymentSignature: string | null | undefined;
}): Promise<ThreatIntelResult> {
  const parsed = parseThreatIntelBody(input.body);
  if ("error" in parsed) return { status: 400, body: { error: parsed.error } };

  const header = parsePaymentSignatureHeader(input.paymentSignature);
  if (header.status === "invalid") return { status: 400, body: { error: header.reason } };

  let recipient: string;
  try {
    recipient = resolveOracleRecipient();
  } catch (error) {
    logger.error("oracle recipient unavailable", { error });
    const message = error instanceof AgentWalletError ? error.message : "Oracle recipient is not configured";
    return { status: 503, body: { error: message } };
  }

  if (header.status === "missing") {
    return { status: 402, body: buildPaymentRequired(recipient) };
  }

  let verification: { ok: true } | { ok: false; reason: string };
  try {
    verification = await verifyDevnetPayment(header.signature, recipient);
  } catch (error) {
    logger.error("payment verification failed", { error, signature: header.signature });
    const message = error instanceof AgentWalletError ? error.message : "Failed to verify the payment transaction";
    return { status: 502, body: { error: message } };
  }

  if (!verification.ok) {
    return {
      status: 402,
      body: { ...buildPaymentRequired(recipient), reason: verification.reason },
    };
  }

  try {
    const claim = await claimPaymentSignature(header.signature);
    if (claim === "replay") {
      return { status: 409, body: { error: "Payment signature has already been used" } };
    }
  } catch (error) {
    logger.error("payment replay check failed", { error, signature: header.signature });
    const message = error instanceof AgentWalletError ? error.message : "Payment replay store is unavailable";
    return { status: 503, body: { error: message } };
  }

  logger.info("threat intel unlocked", { protocol: parsed.protocol, eventType: parsed.eventType });
  return { status: 200, body: { ...buildThreatIntel(parsed.protocol, parsed.eventType) } };
}
