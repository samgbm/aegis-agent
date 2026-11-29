import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_GUARDIAN_POLICY, type ThreatDecision } from "./schemas";

const generateStructuredWithFailover = vi.hoisted(() => vi.fn());

vi.mock("./llmClient", () => ({
  generateStructuredWithFailover,
}));

import { applyEvacuateGuardrail, evaluateThreatWithBrain } from "./agentBrain";

const baseDecision: ThreatDecision = {
  threatScore: 40,
  classification: "SOCIAL_FUD",
  action: "EVACUATE",
  reasoningSummary: "The headline is loud.",
  evidenceUsed: ["social:headline"],
};

describe("applyEvacuateGuardrail", () => {
  it("forces HOLD when the score is below the policy threshold", () => {
    const decision = applyEvacuateGuardrail(baseDecision, 80);
    expect(decision.action).toBe("HOLD");
    expect(decision.reasoningSummary).toContain("Guardrail override");
  });

  it("keeps EVACUATE when the score meets the threshold", () => {
    const decision = applyEvacuateGuardrail({ ...baseDecision, threatScore: 80 }, 80);
    expect(decision.action).toBe("EVACUATE");
    expect(decision.reasoningSummary).toBe(baseDecision.reasoningSummary);
  });
});

describe("evaluateThreatWithBrain", () => {
  beforeEach(() => {
    generateStructuredWithFailover.mockReset();
  });

  it("returns the guarded decision and the provider telemetry", async () => {
    generateStructuredWithFailover.mockResolvedValue({
      data: baseDecision,
      telemetry: {
        provider: "openai",
        requestedModel: "gpt-6.2-sol",
        resolvedModelId: "gpt-6.2-sol",
        providerResponseId: "resp_brain",
        timestamp: "2026-11-29T01:00:00.000Z",
        latencyMs: 120,
        inputTokens: 10,
        outputTokens: 6,
        totalTokens: 16,
        finishReason: "stop",
        failoverTriggered: false,
      },
    });

    const result = await evaluateThreatWithBrain({
      policy: DEFAULT_GUARDIAN_POLICY,
      mlResult: {
        zScore: 0.2,
        isAnomaly: false,
        severity: "LOW",
        summary: "calm",
      },
      socialHeadline: "rumor",
      paidIntelPayload: { eventType: "fud" },
    });

    expect(result.decision.action).toBe("HOLD");
    expect(result.telemetry.providerResponseId).toBe("resp_brain");
    expect(generateStructuredWithFailover).toHaveBeenCalledWith(
      expect.objectContaining({ schema: expect.anything(), outputName: "ThreatDecision" }),
    );
  });
});
