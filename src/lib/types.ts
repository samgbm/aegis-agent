/**
 * Shared contracts for the Mission Control UI.
 * Increment 1 renders these from static placeholders; later increments supply live data.
 */

export type RiskLevel = "SAFE" | "ELEVATED" | "CRITICAL";

export interface VaultBalances {
  sol: number;
  usdc: number;
}

/** Natural-language guardrails, parsed server-side in Increment 3. */
export interface GuardrailPolicy {
  summary: string;
  updatedAt: string;
}

export type ThoughtLevel = "info" | "warn" | "error";

/** One line in the Agent Thought Stream, delivered over SSE in Increment 3. */
export interface ThoughtEvent {
  id: string;
  /** Display label such as "T+00:01" or a wall-clock time. */
  time: string;
  level: ThoughtLevel;
  message: string;
}

/** A confirmed agent transaction, linked to Solscan in Increment 4. */
export interface OnChainReceipt {
  signature: string;
  label: string;
  time: string;
  status: "confirmed" | "failed";
}

/** Scenarios the Chaos Simulator triggers in Increment 4. */
export type ChaosScenario = "fud-tweet" | "liquidity-exploit";
