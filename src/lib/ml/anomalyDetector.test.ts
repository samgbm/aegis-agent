import { describe, expect, it } from "vitest";
import { evaluateNumericAnomaly } from "./anomalyDetector";

describe("evaluateNumericAnomaly", () => {
  it("treats normal 2% volatility as not an anomaly", () => {
    const result = evaluateNumericAnomaly({
      tvlOutflowPct: [0.4, 1.8, 2.2, 0.9, 2.6, 1.4, 2.1, 1.1, 2.5, 1.7],
      priceVelocityPct: [-1.2, 0.8, -0.4, 1.5, -1.8, 0.6, -0.9, 1.1, -0.3, 0.7],
    });

    expect(result.isAnomaly).toBe(false);
    expect(result.severity).toBe("LOW");
    expect(Math.abs(result.zScore)).toBeLessThan(2.5);
  });

  it("flags a 45% liquidity drain with zScore > 4", () => {
    const result = evaluateNumericAnomaly({
      tvlOutflowPct: [1.6, 2.1, 1.9, 2.4, 2.0, 1.8, 2.2, 1.7, 2.3, 45],
      priceVelocityPct: [0.2, -0.4, 0.3, -0.2, 0.1, -0.3, 0.4, -0.1, 0.2, -0.5],
    });

    expect(result.zScore).toBeGreaterThan(4);
    expect(result.isAnomaly).toBe(true);
    expect(result.severity).toBe("CRITICAL");
    expect(result.summary).toContain("TVL outflow");
  });
});
