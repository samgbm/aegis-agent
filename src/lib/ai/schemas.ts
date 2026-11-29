import { z } from "zod";

export const GuardianPolicySchema = z.object({
  maxDailyApiSpendUsd: z
    .number()
    .nonnegative()
    .max(1_000_000)
    .describe("Maximum USD the agent may spend on paid APIs in a UTC day"),
  evacuateThreshold: z
    .number()
    .min(0)
    .max(100)
    .describe("Threat score at or above which evacuation is allowed"),
  ignoreUnverifiedSocialFud: z
    .boolean()
    .describe("When true, an unverified social post cannot justify evacuation by itself"),
  safeHavenAsset: z.literal("USDC").describe("Destination asset. Always the exact string USDC"),
});

export type GuardianPolicy = z.infer<typeof GuardianPolicySchema>;

/** Models sometimes emit binary float dust (80.00000000000001). Snap before compare or store. */
function snap(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function normalizeGuardianPolicy(policy: GuardianPolicy): GuardianPolicy {
  return {
    ...policy,
    maxDailyApiSpendUsd: snap(policy.maxDailyApiSpendUsd, 2),
    evacuateThreshold: snap(policy.evacuateThreshold, 2),
    safeHavenAsset: "USDC",
  };
}

export const ThreatDecisionSchema = z.object({
  threatScore: z.number().min(0).max(100),
  classification: z.enum(["NORMAL", "SOCIAL_FUD", "CONFIRMED_EXPLOIT"]),
  action: z.enum(["HOLD", "EVACUATE"]),
  reasoningSummary: z.string().min(1).max(800),
  evidenceUsed: z.array(z.string().min(1).max(160)).max(8),
});

export type ThreatDecision = z.infer<typeof ThreatDecisionSchema>;

export interface LlmTelemetry {
  provider: "openai" | "anthropic";
  requestedModel: string;
  resolvedModelId: string;
  providerResponseId: string;
  timestamp: string;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  finishReason: string;
  failoverTriggered: boolean;
  fallbackReason?: string;
}

export const LlmTelemetrySchema = z.object({
  provider: z.enum(["openai", "anthropic"]),
  requestedModel: z.string().min(1),
  resolvedModelId: z.string().min(1),
  providerResponseId: z.string().min(1),
  timestamp: z.string().min(1),
  latencyMs: z.number().nonnegative(),
  inputTokens: z.number().nonnegative(),
  outputTokens: z.number().nonnegative(),
  totalTokens: z.number().nonnegative(),
  finishReason: z.string().min(1),
  failoverTriggered: z.boolean(),
  fallbackReason: z.string().min(1).optional(),
}) satisfies z.ZodType<LlmTelemetry>;

export const DEFAULT_GUARDIAN_POLICY: GuardianPolicy = {
  maxDailyApiSpendUsd: 1,
  evacuateThreshold: 80,
  ignoreUnverifiedSocialFud: true,
  safeHavenAsset: "USDC",
};
