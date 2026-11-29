import { describe, expect, it } from "vitest";
import { normalizeGuardianPolicy } from "./schemas";

describe("normalizeGuardianPolicy", () => {
  it("snaps binary float dust so an exact threshold of 80 stays comparable", () => {
    const policy = normalizeGuardianPolicy({
      maxDailyApiSpendUsd: 1.0000000000000002,
      evacuateThreshold: 80.00000000000001,
      ignoreUnverifiedSocialFud: true,
      safeHavenAsset: "USDC",
    });

    expect(policy.evacuateThreshold).toBe(80);
    expect(policy.maxDailyApiSpendUsd).toBe(1);
    expect(80 >= policy.evacuateThreshold).toBe(true);
  });
});
