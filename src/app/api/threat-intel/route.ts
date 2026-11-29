import { NextResponse } from "next/server";
import { PAYMENT_SIGNATURE_HEADER } from "@/lib/solana/agentWallet";
import { handleThreatIntel } from "@/lib/solana/threatIntel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const result = await handleThreatIntel({
    body,
    paymentSignature: request.headers.get(PAYMENT_SIGNATURE_HEADER),
  });
  return NextResponse.json(result.body, { status: result.status });
}
