import type { RiskLevel } from "./types";

export const RISK_THRESHOLDS = { elevated: 35, critical: 70 } as const;

export const DEFAULT_RISK_SCORE = 12;

export function clampScore(score: number): number {
  if (!Number.isFinite(score)) return 0;
  return Math.min(100, Math.max(0, Math.round(score)));
}

export function riskLevel(score: number): RiskLevel {
  const value = clampScore(score);
  if (value >= RISK_THRESHOLDS.critical) return "CRITICAL";
  if (value >= RISK_THRESHOLDS.elevated) return "ELEVATED";
  return "SAFE";
}
