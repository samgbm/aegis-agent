import { createHash } from "node:crypto";
import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import bs58 from "bs58";
import { parseEnv, type EnvSource } from "@/lib/env";
import { logger, type LogContext } from "@/lib/logger";
import { getRedis } from "@/lib/redis";

/** SPL Memo program. Instruction data is the UTF-8 memo; listed accounts must sign. */
export const MEMO_PROGRAM_ID = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");

export const PAYMENT_SIGNATURE_HEADER = "x-solana-payment-sig";

/** Devnet stand-in for a $0.05 machine payment. */
export const MICRO_PAYMENT_LAMPORTS = 500_000;

export const PAYMENT_CURRENCY = "SOL_DEVNET" as const;

/** Twenty micro-payments per UTC day. */
export const DAILY_SPEND_CAP_LAMPORTS = 10_000_000;

const MEMO_PREFIX = "aegis:sha256:";
const SIGNATURE_TTL_SECONDS = 60 * 60 * 24;
const SPEND_TTL_SECONDS = 60 * 60 * 48;
const FEE_BUFFER_LAMPORTS = 20_000;

export type AgentWalletErrorCode =
  | "not_configured"
  | "invalid_key"
  | "invalid_amount"
  | "invalid_recipient"
  | "invalid_memo"
  | "insufficient_funds"
  | "spend_cap"
  | "ledger_unavailable"
  | "rpc_failed";

export class AgentWalletError extends Error {
  readonly code: AgentWalletErrorCode;

  constructor(message: string, code: AgentWalletErrorCode) {
    super(message);
    this.name = "AgentWalletError";
    this.code = code;
  }
}

export type PaymentHeader =
  | { status: "missing" }
  | { status: "present"; signature: string }
  | { status: "invalid"; reason: string };

export interface ConfirmedSignature {
  signature: string;
  solscanUrl: string;
}

export interface MemoProof extends ConfirmedSignature {
  hash: string;
}

const memorySignatures = new Set<string>();
const memorySpend = new Map<string, number>();

let connection: Connection | undefined;
let connectionUrl: string | undefined;
let cachedKey: { secret: string; keypair: Keypair } | undefined;

export function resetPaymentLedgerForTests(): void {
  memorySignatures.clear();
  memorySpend.clear();
}

export function solscanTxUrl(signature: string): string {
  return `https://solscan.io/tx/${signature}?cluster=devnet`;
}

export function solscanAccountUrl(address: string): string {
  return `https://solscan.io/account/${address}?cluster=devnet`;
}

export function hashReasoningPayload(payload: string): string {
  return createHash("sha256").update(payload).digest("hex");
}

/** Memo text stored on-chain: a labeled lowercase SHA-256 digest. */
export function formatMemoProof(hash: string): string {
  if (!/^[0-9a-f]{64}$/.test(hash)) {
    throw new AgentWalletError("Memo hash must be a lowercase SHA-256 hex digest", "invalid_memo");
  }
  return `${MEMO_PREFIX}${hash}`;
}

export function buildMemoInstruction(memo: string, signer: PublicKey): TransactionInstruction {
  return new TransactionInstruction({
    programId: MEMO_PROGRAM_ID,
    keys: [{ pubkey: signer, isSigner: true, isWritable: false }],
    data: Buffer.from(memo, "utf8"),
  });
}

/** Reads `x-solana-payment-sig`. Missing means the caller still owes the 402 fee. */
export function parsePaymentSignatureHeader(value: string | null | undefined): PaymentHeader {
  if (value == null || value.trim() === "") return { status: "missing" };

  const signature = value.trim();
  try {
    const decoded = bs58.decode(signature);
    if (decoded.length !== 64) {
      return { status: "invalid", reason: "x-solana-payment-sig must decode to 64 bytes" };
    }
  } catch {
    return { status: "invalid", reason: "x-solana-payment-sig is not valid base58" };
  }

  return { status: "present", signature };
}

export function readPaymentSignatureHeader(headers: { get(name: string): string | null }): PaymentHeader {
  return parsePaymentSignatureHeader(headers.get(PAYMENT_SIGNATURE_HEADER));
}

export function buildPaymentRequired(recipient: string) {
  return {
    error: "Payment Required" as const,
    recipient,
    amountLamports: MICRO_PAYMENT_LAMPORTS,
    currency: PAYMENT_CURRENCY,
  };
}

export function spendKey(now = new Date()): string {
  return `aegis:spend:${now.toISOString().slice(0, 10)}`;
}

export function signatureKey(signature: string): string {
  return `aegis:payment-sig:${signature}`;
}

function logRpcFailure(operation: string, error: unknown, context?: LogContext): void {
  logger.error("solana rpc failed", { operation, ...context, error });
}

export function getAgentConnection(source: EnvSource = process.env): Connection {
  const { solanaRpcUrl } = parseEnv(source);
  if (!connection || connectionUrl !== solanaRpcUrl) {
    connection = new Connection(solanaRpcUrl, "confirmed");
    connectionUrl = solanaRpcUrl;
  }
  return connection;
}

export function loadAgentKeypair(source: EnvSource = process.env): Keypair {
  const { agentPrivateKey } = parseEnv(source);
  if (!agentPrivateKey) {
    throw new AgentWalletError("AGENT_PRIVATE_KEY is not set", "not_configured");
  }

  if (source === process.env && cachedKey?.secret === agentPrivateKey) {
    return cachedKey.keypair;
  }

  try {
    const secretKey = bs58.decode(agentPrivateKey);
    if (secretKey.length !== 64) {
      throw new Error("secret key must be 64 bytes");
    }
    const keypair = Keypair.fromSecretKey(secretKey);
    if (source === process.env) cachedKey = { secret: agentPrivateKey, keypair };
    return keypair;
  } catch (error) {
    logger.error("agent keypair rejected", { error });
    throw new AgentWalletError("AGENT_PRIVATE_KEY is not a base58-encoded secret key", "invalid_key");
  }
}

export async function claimPaymentSignature(signature: string): Promise<"fresh" | "replay"> {
  const redis = getRedis();
  if (!redis) {
    if (memorySignatures.has(signature)) return "replay";
    memorySignatures.add(signature);
    return "fresh";
  }

  try {
    const result = await redis.set(signatureKey(signature), "1", {
      nx: true,
      ex: SIGNATURE_TTL_SECONDS,
    });
    return result === "OK" ? "fresh" : "replay";
  } catch (error) {
    logger.error("redis payment claim failed", { error, signature });
    throw new AgentWalletError("Payment replay store is unavailable", "ledger_unavailable");
  }
}

export async function reserveDailySpend(lamports: number, now = new Date()): Promise<void> {
  if (!Number.isInteger(lamports) || lamports <= 0) {
    throw new AgentWalletError("Lamports must be a positive integer", "invalid_amount");
  }

  const key = spendKey(now);
  const redis = getRedis();
  if (!redis) {
    const next = (memorySpend.get(key) ?? 0) + lamports;
    if (next > DAILY_SPEND_CAP_LAMPORTS) {
      throw new AgentWalletError("Daily agent spend cap reached", "spend_cap");
    }
    memorySpend.set(key, next);
    return;
  }

  let spent: number;
  try {
    spent = await redis.incrby(key, lamports);
    if (spent === lamports) await redis.expire(key, SPEND_TTL_SECONDS);
  } catch (error) {
    logger.error("redis spend reservation failed", { error, lamports });
    throw new AgentWalletError("Spend cap store is unavailable", "ledger_unavailable");
  }

  if (spent > DAILY_SPEND_CAP_LAMPORTS) {
    try {
      await redis.decrby(key, lamports);
    } catch (error) {
      logger.error("redis spend release failed", { error, lamports });
    }
    throw new AgentWalletError("Daily agent spend cap reached", "spend_cap");
  }
}

export async function releaseDailySpend(lamports: number, now = new Date()): Promise<void> {
  const key = spendKey(now);
  const redis = getRedis();
  if (!redis) {
    memorySpend.set(key, Math.max(0, (memorySpend.get(key) ?? 0) - lamports));
    return;
  }

  try {
    await redis.decrby(key, lamports);
  } catch (error) {
    logger.error("redis spend release failed", { error, lamports });
  }
}

export async function getAgentBalances(): Promise<{ publicKey: string; lamports: number; sol: number }> {
  const keypair = loadAgentKeypair();
  const rpc = getAgentConnection();
  try {
    const lamports = await rpc.getBalance(keypair.publicKey, "confirmed");
    return {
      publicKey: keypair.publicKey.toBase58(),
      lamports,
      sol: lamports / LAMPORTS_PER_SOL,
    };
  } catch (error) {
    logRpcFailure("getBalance", error);
    throw new AgentWalletError("Failed to read the agent balance", "rpc_failed");
  }
}

async function confirmSigned(
  tx: Transaction,
  signer: Keypair,
  operation: string,
): Promise<string> {
  const rpc = getAgentConnection();
  try {
    return await sendAndConfirmTransaction(rpc, tx, [signer], {
      commitment: "confirmed",
      preflightCommitment: "confirmed",
      maxRetries: 2,
    });
  } catch (error) {
    logRpcFailure(operation, error);
    const detail = error instanceof Error ? error.message : "RPC request failed";
    throw new AgentWalletError(detail, "rpc_failed");
  }
}

export async function sendMicroPayment(
  recipientPubkey: string,
  lamports: number,
): Promise<ConfirmedSignature> {
  if (!Number.isInteger(lamports) || lamports <= 0) {
    throw new AgentWalletError("Lamports must be a positive integer", "invalid_amount");
  }

  let recipient: PublicKey;
  try {
    recipient = new PublicKey(recipientPubkey);
  } catch {
    throw new AgentWalletError("Recipient is not a Solana public key", "invalid_recipient");
  }

  const keypair = loadAgentKeypair();
  const rpc = getAgentConnection();
  try {
    const balance = await rpc.getBalance(keypair.publicKey, "confirmed");
    const rent = await rpc.getMinimumBalanceForRentExemption(0);
    const payingSelf = recipient.equals(keypair.publicKey);
    const required = (payingSelf ? 0 : lamports) + rent + FEE_BUFFER_LAMPORTS;
    if (balance < required) {
      throw new AgentWalletError(
        "Agent balance is too low to pay the micro-fee and stay rent-exempt",
        "insufficient_funds",
      );
    }
  } catch (error) {
    if (error instanceof AgentWalletError) throw error;
    logRpcFailure("getBalance", error, { recipient: recipient.toBase58(), lamports });
    throw new AgentWalletError("Failed to read the agent balance", "rpc_failed");
  }

  await reserveDailySpend(lamports);

  const tx = new Transaction().add(
    SystemProgram.transfer({
      fromPubkey: keypair.publicKey,
      toPubkey: recipient,
      lamports,
    }),
  );

  try {
    const signature = await confirmSigned(tx, keypair, "sendMicroPayment");
    logger.info("agent micro-payment confirmed", {
      signature,
      lamports,
      recipient: recipient.toBase58(),
    });
    return { signature, solscanUrl: solscanTxUrl(signature) };
  } catch (error) {
    await releaseDailySpend(lamports);
    throw error;
  }
}

export async function writeMemoProof(reasoningPayload: string): Promise<MemoProof> {
  const hash = hashReasoningPayload(reasoningPayload);
  const memo = formatMemoProof(hash);
  const keypair = loadAgentKeypair();
  const tx = new Transaction().add(buildMemoInstruction(memo, keypair.publicKey));
  const signature = await confirmSigned(tx, keypair, "writeMemoProof");
  logger.info("agent memo confirmed", { signature, hash });
  return { signature, hash, solscanUrl: solscanTxUrl(signature) };
}
