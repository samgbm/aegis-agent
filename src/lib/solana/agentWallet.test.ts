import { createHash } from "node:crypto";
import { Keypair, PublicKey, type ParsedTransactionWithMeta } from "@solana/web3.js";
import bs58 from "bs58";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  DAILY_SPEND_CAP_LAMPORTS,
  MEMO_PROGRAM_ID,
  MICRO_PAYMENT_LAMPORTS,
  PAYMENT_SIGNATURE_HEADER,
  buildMemoInstruction,
  buildPaymentRequired,
  formatMemoProof,
  hashReasoningPayload,
  parsePaymentSignatureHeader,
  readPaymentSignatureHeader,
  reserveDailySpend,
  resetPaymentLedgerForTests,
  AgentWalletError,
} from "./agentWallet";
import { lamportsPaidTo } from "./threatIntel";

const KNOWN_PAYLOAD = "aegis-threat-intel";
const KNOWN_HASH = "9ef719054dae6508c2f165606fd2aadf9cca06ad6a526a5983cf0293ab1de336";

function signatureBytes(length: number, fill: number): string {
  return bs58.encode(Buffer.alloc(length, fill));
}

describe("SHA-256 memo formatting", () => {
  it("hashes the reasoning payload with SHA-256", () => {
    const expected = createHash("sha256").update(KNOWN_PAYLOAD).digest("hex");

    expect(hashReasoningPayload(KNOWN_PAYLOAD)).toBe(KNOWN_HASH);
    expect(hashReasoningPayload(KNOWN_PAYLOAD)).toBe(expected);
    expect(hashReasoningPayload("")).toBe(
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    );
  });

  it("formats the memo as a labeled lowercase digest", () => {
    expect(formatMemoProof(KNOWN_HASH)).toBe(`aegis:sha256:${KNOWN_HASH}`);
    expect(() => formatMemoProof(KNOWN_HASH.toUpperCase())).toThrow(AgentWalletError);
    expect(() => formatMemoProof("abcd")).toThrow(/lowercase SHA-256/);
  });

  it("builds a signed Memo program instruction carrying that text", () => {
    const signer = Keypair.generate().publicKey;
    const memo = formatMemoProof(hashReasoningPayload(KNOWN_PAYLOAD));
    const instruction = buildMemoInstruction(memo, signer);

    expect(instruction.programId.equals(MEMO_PROGRAM_ID)).toBe(true);
    expect(instruction.programId.toBase58()).toBe("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");
    expect(Buffer.from(instruction.data).toString("utf8")).toBe(memo);
    expect(instruction.keys).toEqual([{ pubkey: signer, isSigner: true, isWritable: false }]);
  });
});

describe("HTTP 402 header parsing", () => {
  const valid = signatureBytes(64, 7);

  it("treats a missing or blank payment header as unpaid", () => {
    expect(parsePaymentSignatureHeader(null)).toEqual({ status: "missing" });
    expect(parsePaymentSignatureHeader(undefined)).toEqual({ status: "missing" });
    expect(parsePaymentSignatureHeader("")).toEqual({ status: "missing" });
    expect(parsePaymentSignatureHeader("   ")).toEqual({ status: "missing" });

    const headers = new Headers();
    expect(readPaymentSignatureHeader(headers)).toEqual({ status: "missing" });
  });

  it("accepts a 64-byte base58 signature and trims surrounding space", () => {
    const headers = new Headers({ [PAYMENT_SIGNATURE_HEADER]: `  ${valid}  ` });

    expect(parsePaymentSignatureHeader(valid)).toEqual({ status: "present", signature: valid });
    expect(readPaymentSignatureHeader(headers)).toEqual({ status: "present", signature: valid });
  });

  it("rejects signatures that are not 64-byte base58", () => {
    expect(parsePaymentSignatureHeader("not a signature")).toMatchObject({ status: "invalid" });
    expect(parsePaymentSignatureHeader("0OIl")).toMatchObject({ status: "invalid" });
    expect(parsePaymentSignatureHeader(signatureBytes(32, 3))).toMatchObject({
      status: "invalid",
      reason: expect.stringContaining("64 bytes"),
    });
  });

  it("builds the Payment Required challenge the unpaid caller receives", () => {
    const recipient = Keypair.generate().publicKey.toBase58();

    expect(buildPaymentRequired(recipient)).toEqual({
      error: "Payment Required",
      recipient,
      amountLamports: 500_000,
      currency: "SOL_DEVNET",
    });
    expect(MICRO_PAYMENT_LAMPORTS).toBe(500_000);
  });
});

describe("native SOL payment extraction", () => {
  it("sums system transfers to the oracle and ignores the token program", () => {
    const recipient = Keypair.generate().publicKey.toBase58();
    const source = Keypair.generate().publicKey;
    const tokenProgram = new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");

    const tx = {
      transaction: {
        message: {
          instructions: [
            {
              program: "system",
              programId: new PublicKey("11111111111111111111111111111111"),
              parsed: { type: "transfer", info: { source: source.toBase58(), destination: recipient, lamports: 200_000 } },
            },
            {
              programId: tokenProgram,
              accounts: [],
              data: "spl-transfer",
            },
            {
              program: "system",
              programId: new PublicKey("11111111111111111111111111111111"),
              parsed: { type: "transfer", info: { destination: recipient, lamports: 300_000 } },
            },
          ],
        },
      },
      meta: { innerInstructions: [] },
    } as unknown as ParsedTransactionWithMeta;

    expect(lamportsPaidTo(tx, recipient)).toBe(500_000);
    expect(lamportsPaidTo(tx, source.toBase58())).toBe(0);
  });
});

describe("daily spend cap", () => {
  const saved = {
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
  };

  beforeEach(() => {
    resetPaymentLedgerForTests();
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  });

  afterEach(() => {
    if (saved.url === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = saved.url;
    if (saved.token === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = saved.token;
  });

  it("rejects another reservation once the UTC-day cap is reached", async () => {
    await reserveDailySpend(DAILY_SPEND_CAP_LAMPORTS);

    await expect(reserveDailySpend(1)).rejects.toMatchObject({ code: "spend_cap" });
  });
});
