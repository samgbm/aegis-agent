const WINDOW = 10;
/** |z| at or above this is an anomaly, but not yet critical. */
const MEDIUM_Z = 2.5;
/** |z| at or above this is a critical liquidity or price shock. */
const CRITICAL_Z = 4;
/** Below this, the baseline is treated as flat and the jump is scored in percentage points. */
const SIGMA_FLOOR = 1e-9;

export interface NumericAnomalyMetrics {
  /** Percent of pool TVL that left during each interval. Positive means outflow. */
  tvlOutflowPct: number[];
  /** Percent price change during each interval. */
  priceVelocityPct: number[];
}

export interface NumericAnomalyResult {
  zScore: number;
  isAnomaly: boolean;
  severity: "LOW" | "MEDIUM" | "CRITICAL";
  summary: string;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function finiteWindow(series: number[]): number[] {
  return series.filter((value) => Number.isFinite(value)).slice(-WINDOW);
}

/**
 * Z-score of the newest sample against the earlier points in the rolling window.
 * The current point is left out of μ and σ so one shock is not diluted into the baseline.
 * A flat baseline has σ of 0; the jump is then measured in percentage points (σ = 1).
 */
function zScoreOfLatest(series: number[]): number {
  const window = finiteWindow(series);
  if (window.length < 2) return 0;

  const current = window[window.length - 1] ?? 0;
  const baseline = window.slice(0, -1);
  const mean = baseline.reduce((sum, value) => sum + value, 0) / baseline.length;
  const variance =
    baseline.reduce((sum, value) => sum + (value - mean) ** 2, 0) /
    (baseline.length > 1 ? baseline.length - 1 : 1);
  const sigma = Math.sqrt(variance);

  if (sigma < SIGMA_FLOOR) {
    return Math.abs(current - mean) < SIGMA_FLOOR ? 0 : current - mean;
  }
  return (current - mean) / sigma;
}

function latest(series: number[]): number | undefined {
  const window = finiteWindow(series);
  return window[window.length - 1];
}

function formatPoint(value: number | undefined): string {
  if (value === undefined) return "n/a";
  return `${Math.round(value * 10) / 10}%`;
}

export function evaluateNumericAnomaly(metrics: NumericAnomalyMetrics): NumericAnomalyResult {
  if (finiteWindow(metrics.tvlOutflowPct).length < 2 && finiteWindow(metrics.priceVelocityPct).length < 2) {
    return {
      zScore: 0,
      isAnomaly: false,
      severity: "LOW",
      summary: "Need at least two intervals to score a Z-score.",
    };
  }

  const signals = [
    { name: "TVL outflow", latest: latest(metrics.tvlOutflowPct), z: zScoreOfLatest(metrics.tvlOutflowPct) },
    { name: "price velocity", latest: latest(metrics.priceVelocityPct), z: zScoreOfLatest(metrics.priceVelocityPct) },
  ];
  const dominant = signals.reduce((best, signal) => (Math.abs(signal.z) > Math.abs(best.z) ? signal : best));
  const zScore = round2(dominant.z);
  const magnitude = Math.abs(zScore);
  const severity = magnitude >= CRITICAL_Z ? "CRITICAL" : magnitude >= MEDIUM_Z ? "MEDIUM" : "LOW";
  const isAnomaly = severity !== "LOW";
  const point = formatPoint(dominant.latest);

  const summary = isAnomaly
    ? `${dominant.name} z=${zScore.toFixed(2)} on the latest interval (${point}) is ${severity}.`
    : `Latest ${dominant.name.toLowerCase()} z=${zScore.toFixed(2)} (${point}) stays inside the 10-interval baseline.`;

  return { zScore, isAnomaly, severity, summary };
}
