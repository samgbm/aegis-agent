import { NextResponse } from "next/server";
import { z } from "zod";
import { evaluateThreatWithBrain } from "@/lib/ai/agentBrain";
import { loadGuardianPolicy } from "@/lib/ai/policyStore";
import { brainScenario } from "@/lib/ai/scenarios";
import { DEFAULT_GUARDIAN_POLICY } from "@/lib/ai/schemas";
import { logger } from "@/lib/logger";
import { evaluateNumericAnomaly } from "@/lib/ml/anomalyDetector";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const VerifyRequestSchema = z.object({
  scenario: z.enum(["fud", "exploit"]),
  forceFallback: z.boolean().optional(),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = VerifyRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'scenario must be "fud" or "exploit"' }, { status: 400 });
  }

  const fixture = brainScenario(parsed.data.scenario);
  const mlResult = evaluateNumericAnomaly(fixture.metrics);
  const stored = await loadGuardianPolicy();
  const policy = stored ?? DEFAULT_GUARDIAN_POLICY;

  try {
    const { decision, telemetry } = await evaluateThreatWithBrain({
      policy,
      mlResult,
      socialHeadline: fixture.socialHeadline,
      paidIntelPayload: fixture.paidIntelPayload,
      forceFallback: parsed.data.forceFallback,
    });

    return NextResponse.json({
      mlResult,
      decision,
      telemetry,
      policy,
      policySource: stored ? "stored" : "default",
      socialHeadline: fixture.socialHeadline,
      paidIntelPayload: fixture.paidIntelPayload,
    });
  } catch (error) {
    logger.error("threat brain failed", { error, scenario: parsed.data.scenario });
    const message = error instanceof Error ? error.message : "Threat brain failed";
    return NextResponse.json({ error: message, mlResult }, { status: 502 });
  }
}
