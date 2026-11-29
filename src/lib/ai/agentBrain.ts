import { generateStructuredWithFailover } from "./llmClient";
import {
  ThreatDecisionSchema,
  type GuardianPolicy,
  type LlmTelemetry,
  type ThreatDecision,
} from "./schemas";
import type { NumericAnomalyResult } from "@/lib/ml/anomalyDetector";

const THREAT_SYSTEM = `You are the Aegis treasury guardian on Solana Devnet.
Score the current threat from 0 to 100 and choose HOLD or EVACUATE.
Weight the numeric Z-score and the paid HTTP 402 intel above social headlines.
If policy.ignoreUnverifiedSocialFud is true, a scary headline with no paid confirmation and a non-anomalous Z-score is SOCIAL_FUD and must be HOLD.
CONFIRMED_EXPLOIT requires the paid intel to report a drain or a critical audit alert.
NORMAL means no material threat.
Set action to EVACUATE only when threatScore is greater than or equal to policy.evacuateThreshold.
evidenceUsed is a short list of source tags such as "ml:z-score", "social:headline", or "oracle:402".
Do not invent transactions or wallet addresses.`;

export interface ThreatBrainInput {
  policy: GuardianPolicy;
  mlResult: NumericAnomalyResult;
  socialHeadline: string;
  paidIntelPayload: unknown;
  forceFallback?: boolean;
}

/** Server-side guardrail. The model cannot evacuate below the configured score. */
export function applyEvacuateGuardrail(decision: ThreatDecision, evacuateThreshold: number): ThreatDecision {
  if (decision.threatScore >= evacuateThreshold || decision.action === "HOLD") return decision;
  return {
    ...decision,
    action: "HOLD",
    reasoningSummary: `${decision.reasoningSummary} Guardrail override: score ${decision.threatScore} is below evacuate threshold ${evacuateThreshold}, so the action is HOLD.`.slice(
      0,
      800,
    ),
  };
}

export async function evaluateThreatWithBrain({
  policy,
  mlResult,
  socialHeadline,
  paidIntelPayload,
  forceFallback,
}: ThreatBrainInput): Promise<{ decision: ThreatDecision; telemetry: LlmTelemetry }> {
  const prompt = [
    "Policy:",
    JSON.stringify(policy),
    "Numeric anomaly detector:",
    JSON.stringify(mlResult),
    "Social headline:",
    socialHeadline,
    "Paid HTTP 402 intel:",
    JSON.stringify(paidIntelPayload),
  ].join("\n");

  const { data, telemetry } = await generateStructuredWithFailover({
    schema: ThreatDecisionSchema,
    system: THREAT_SYSTEM,
    prompt,
    forceFallback,
    outputName: "ThreatDecision",
  });

  return { decision: applyEvacuateGuardrail(data, policy.evacuateThreshold), telemetry };
}
