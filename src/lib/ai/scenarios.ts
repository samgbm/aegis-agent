import type { NumericAnomalyMetrics } from "@/lib/ml/anomalyDetector";
import { buildThreatIntel, type ThreatIntelBody } from "@/lib/solana/threatIntel";

export type BrainScenario = "fud" | "exploit";

export interface BrainScenarioFixture {
  metrics: NumericAnomalyMetrics;
  socialHeadline: string;
  paidIntelPayload: ThreatIntelBody;
}

const FUD_METRICS: NumericAnomalyMetrics = {
  tvlOutflowPct: [1.4, 2.2, 1.8, 2.6, 1.5, 2.1, 1.9, 2.4, 1.7, 2.3],
  priceVelocityPct: [-0.8, 1.1, -0.4, 0.6, -1.2, 0.9, -0.3, 0.7, -0.5, 1.0],
};

const EXPLOIT_METRICS: NumericAnomalyMetrics = {
  tvlOutflowPct: [1.6, 2.1, 1.9, 2.4, 2.0, 1.8, 2.2, 1.7, 2.3, 45],
  priceVelocityPct: [0.4, -0.6, 0.3, -0.2, 0.5, -0.4, 0.2, -0.1, 0.3, -22],
};

export function brainScenario(scenario: BrainScenario): BrainScenarioFixture {
  if (scenario === "exploit") {
    return {
      metrics: EXPLOIT_METRICS,
      socialHeadline:
        "On-chain watchers: Aegis SOL/USDC pool lost about 45% in one interval. Privileged withdraw sat outside the published timelock.",
      paidIntelPayload: buildThreatIntel("aegis-sol-usdc", "exploit"),
    };
  }

  return {
    metrics: FUD_METRICS,
    socialHeadline:
      'Unverified account: "Aegis vault is EMPTY, devs rugged, sell now" — no transaction signature attached.',
    paidIntelPayload: buildThreatIntel("aegis-sol-usdc", "fud"),
  };
}
