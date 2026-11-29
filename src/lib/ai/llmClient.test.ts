import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const generateText = vi.hoisted(() => vi.fn());

vi.mock("ai", () => ({
  generateText,
  Output: {
    object: (options: unknown) => ({ kind: "object", options }),
  },
}));

vi.mock("@ai-sdk/openai", () => ({
  openai: (modelId: string) => ({ provider: "openai", modelId }),
}));

vi.mock("@ai-sdk/anthropic", () => ({
  anthropic: (modelId: string) => ({ provider: "anthropic", modelId }),
}));

import { logger } from "@/lib/logger";
import { FALLBACK_MODEL_ID, PRIMARY_MODEL_ID, generateStructuredWithFailover } from "./llmClient";

const schema = z.object({ ok: z.literal(true) });

function successResult(overrides: {
  id: string;
  modelId: string;
  usage: Record<string, number>;
}) {
  return {
    output: { ok: true as const },
    finishReason: "stop",
    usage: overrides.usage,
    response: {
      id: overrides.id,
      modelId: overrides.modelId,
      timestamp: new Date("2026-11-29T01:00:00.000Z"),
    },
  };
}

describe("generateStructuredWithFailover", () => {
  beforeEach(() => {
    generateText.mockReset();
  });

  it("falls back to claude-haiku-5-5 when gpt-6.2-sol throws", async () => {
    generateText
      .mockRejectedValueOnce(new Error("429 rate limit"))
      .mockResolvedValueOnce(
        successResult({
          id: "msg_test_123",
          modelId: FALLBACK_MODEL_ID,
          usage: { inputTokens: 20, outputTokens: 8, totalTokens: 28 },
        }),
      );
    const warn = vi.spyOn(logger, "warn").mockImplementation(() => {});
    const info = vi.spyOn(logger, "info").mockImplementation(() => {});

    const result = await generateStructuredWithFailover({
      schema,
      system: "Return JSON.",
      prompt: "ok",
    });

    expect(result.data).toEqual({ ok: true });
    expect(result.telemetry).toMatchObject({
      provider: "anthropic",
      requestedModel: FALLBACK_MODEL_ID,
      resolvedModelId: FALLBACK_MODEL_ID,
      providerResponseId: "msg_test_123",
      inputTokens: 20,
      outputTokens: 8,
      totalTokens: 28,
      finishReason: "stop",
      failoverTriggered: true,
      fallbackReason: "429 rate limit",
    });
    expect(result.telemetry.latencyMs).toBeGreaterThanOrEqual(0);
    expect(generateText).toHaveBeenCalledTimes(2);
    expect(generateText.mock.calls[0]?.[0].model).toEqual({ provider: "openai", modelId: PRIMARY_MODEL_ID });
    expect(generateText.mock.calls[1]?.[0].model).toEqual({
      provider: "anthropic",
      modelId: FALLBACK_MODEL_ID,
    });
    expect(generateText.mock.calls[0]?.[0].abortSignal).toBeInstanceOf(AbortSignal);
    expect(generateText.mock.calls[0]?.[0].maxRetries).toBe(0);
    expect(warn).toHaveBeenCalledWith(
      "LLM_PRIMARY_FAILED_FAILING_OVER",
      expect.objectContaining({ requestedModel: PRIMARY_MODEL_ID, error: "429 rate limit" }),
    );
    expect(info).toHaveBeenCalledWith(
      "LLM_API_CALL_VERIFIED",
      expect.objectContaining({ provider: "anthropic", failoverTriggered: true }),
    );

    warn.mockRestore();
    info.mockRestore();
  });

  it("reads legacy promptTokens and completionTokens", async () => {
    generateText.mockResolvedValueOnce(
      successResult({
        id: "resp_primary",
        modelId: PRIMARY_MODEL_ID,
        usage: { promptTokens: 11, completionTokens: 7 },
      }),
    );
    vi.spyOn(logger, "info").mockImplementation(() => {});

    const result = await generateStructuredWithFailover({
      schema,
      system: "Return JSON.",
      prompt: "ok",
    });

    expect(result.telemetry).toMatchObject({
      provider: "openai",
      inputTokens: 11,
      outputTokens: 7,
      totalTokens: 18,
      failoverTriggered: false,
      providerResponseId: "resp_primary",
    });
    expect(result.telemetry.fallbackReason).toBeUndefined();
    vi.restoreAllMocks();
  });

  it("skips the primary model when forceFallback is set", async () => {
    generateText.mockResolvedValueOnce(
      successResult({
        id: "msg_forced",
        modelId: FALLBACK_MODEL_ID,
        usage: { inputTokens: 4, outputTokens: 3, totalTokens: 7 },
      }),
    );
    vi.spyOn(logger, "info").mockImplementation(() => {});

    const result = await generateStructuredWithFailover({
      schema,
      system: "Return JSON.",
      prompt: "ok",
      forceFallback: true,
    });

    expect(generateText).toHaveBeenCalledTimes(1);
    expect(generateText.mock.calls[0]?.[0].model).toEqual({
      provider: "anthropic",
      modelId: FALLBACK_MODEL_ID,
    });
    expect(result.telemetry.failoverTriggered).toBe(true);
    expect(result.telemetry.fallbackReason).toBe("forceFallback");
    vi.restoreAllMocks();
  });
});
