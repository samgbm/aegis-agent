import { NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import {
  AgentWalletError,
  type AgentWalletErrorCode,
  getAgentBalances,
  sendMicroPayment,
  writeMemoProof,
} from "@/lib/solana/agentWallet";
import { handleThreatIntel } from "@/lib/solana/threatIntel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function statusFor(code: AgentWalletErrorCode): number {
  switch (code) {
    case "not_configured":
    case "invalid_key":
    case "ledger_unavailable":
      return 503;
    case "invalid_amount":
    case "invalid_recipient":
    case "invalid_memo":
      return 400;
    case "insufficient_funds":
    case "spend_cap":
      return 402;
    case "rpc_failed":
      return 502;
    default:
      return 500;
  }
}

export async function POST(request: Request) {
  let body: unknown = {};
  const raw = await request.text();
  if (raw.trim()) {
    try {
      body = JSON.parse(raw) as unknown;
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }
  }

  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const challengeBody = {
    protocol: typeof record.protocol === "string" && record.protocol.trim() ? record.protocol : "jupiter-perps",
    eventType: record.eventType ?? "exploit",
  };

  try {
    const balance = await getAgentBalances();
    const challenge = await handleThreatIntel({ body: challengeBody, paymentSignature: null });
    if (challenge.status !== 402 || typeof challenge.body.recipient !== "string") {
      return NextResponse.json(challenge.body, { status: challenge.status });
    }

    const amountLamports = Number(challenge.body.amountLamports);
    const payment = await sendMicroPayment(challenge.body.recipient, amountLamports);
    const unlocked = await handleThreatIntel({
      body: challengeBody,
      paymentSignature: payment.signature,
    });

    if (unlocked.status !== 200) {
      logger.error("oracle rejected a confirmed payment", { signature: payment.signature, oracle: unlocked.body });
      return NextResponse.json(
        {
          error: "Payment confirmed but the oracle did not unlock",
          payment,
          oracle: unlocked.body,
        },
        { status: unlocked.status },
      );
    }

    const memo = await writeMemoProof(JSON.stringify(unlocked.body));
    return NextResponse.json({
      publicKey: balance.publicKey,
      balanceLamports: balance.lamports,
      payment,
      intel: unlocked.body,
      memo,
    });
  } catch (error) {
    logger.error("agent micro-payment loop failed", { error });
    if (error instanceof AgentWalletError) {
      return NextResponse.json({ error: error.message }, { status: statusFor(error.code) });
    }
    return NextResponse.json({ error: "Agent payment loop failed" }, { status: 500 });
  }
}
