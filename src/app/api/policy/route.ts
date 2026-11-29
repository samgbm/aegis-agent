import { NextResponse } from "next/server";
import { z } from "zod";
import { generateStructuredWithFailover } from "@/lib/ai/llmClient";
import { saveGuardianPolicy } from "@/lib/ai/policyStore";
import { GuardianPolicySchema, normalizeGuardianPolicy } from "@/lib/ai/schemas";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const PolicyRequestSchema = z.object({
  ruleText: z.string().trim().min(1).max(2_000),
  forceFallback: z.boolean().optional(),
});

const POLICY_SYSTEM = `You convert a treasury guardian's plain-English rule into JSON.
safeHavenAsset is always the exact string USDC.
evacuateThreshold is the inclusive risk score from 0 to 100 at or above which the agent may evacuate.
When the user says risk greater than N, above N, or over N, set evacuateThreshold to N. Do not add 1.
ignoreUnverifiedSocialFud is true when the user says to ignore rumors, Twitter, social posts, or unverified FUD.
maxDailyApiSpendUsd is the daily paid-API budget in US dollars.
If a field is not stated, use evacuateThreshold 80, ignoreUnverifiedSocialFud true, and maxDailyApiSpendUsd 1.`;

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = PolicyRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "ruleText must be a non-empty string" }, { status: 400 });
  }

  try {
    const { data, telemetry } = await generateStructuredWithFailover({
      schema: GuardianPolicySchema,
      system: POLICY_SYSTEM,
      prompt: `Rule:\n${parsed.data.ruleText}`,
      forceFallback: parsed.data.forceFallback,
      outputName: "GuardianPolicy",
    });
    const policy = normalizeGuardianPolicy(data);
    const storage = await saveGuardianPolicy(policy);
    logger.info("guardian policy stored", { storage, evacuateThreshold: policy.evacuateThreshold });
    return NextResponse.json({ policy, telemetry, storage });
  } catch (error) {
    logger.error("policy parse failed", { error });
    const message = error instanceof Error ? error.message : "Policy parse failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
