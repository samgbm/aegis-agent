import { NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { AgentWalletError, getAgentBalances, solscanAccountUrl } from "@/lib/solana/agentWallet";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const balance = await getAgentBalances();
    return NextResponse.json({
      configured: true,
      publicKey: balance.publicKey,
      lamports: balance.lamports,
      sol: balance.sol,
      cluster: "devnet",
      solscanUrl: solscanAccountUrl(balance.publicKey),
    });
  } catch (error) {
    if (error instanceof AgentWalletError && (error.code === "not_configured" || error.code === "invalid_key")) {
      return NextResponse.json({
        configured: false,
        publicKey: null,
        lamports: null,
        sol: null,
        cluster: "devnet",
        error: error.message,
      });
    }

    logger.error("agent status failed", { error });
    const message = error instanceof AgentWalletError ? error.message : "Failed to read the agent wallet";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
