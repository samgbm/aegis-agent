import { anthropic } from "@ai-sdk/anthropic";
import { openai } from "@ai-sdk/openai";
import { generateText, Output, type LanguageModel } from "ai";
import type { z } from "zod";
import { logger } from "@/lib/logger";
import { LlmTelemetrySchema, type LlmTelemetry } from "./schemas";

export const PRIMARY_MODEL_ID = "gpt-6.2-sol";
export const FALLBACK_MODEL_ID = "claude-haiku-5-5";
const PRIMARY_TIMEOUT_MS = 12_000;

export class LlmUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LlmUnavailableError";
  }
}

interface GenerateArgs<SCHEMA extends z.ZodType> {
  schema: SCHEMA;
  system: string;
  prompt: string;
  forceFallback?: boolean;
  outputName?: string;
}

function errorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.slice(0, 300);
}

function tokenCount(usage: object | undefined, modernKey: string, legacyKey: string): number {
  if (!usage) return 0;
  const record = usage as Record<string, unknown>;
  const modern = record[modernKey];
  if (typeof modern === "number" && Number.isFinite(modern)) return modern;
  const legacy = record[legacyKey];
  if (typeof legacy === "number" && Number.isFinite(legacy)) return legacy;
  return 0;
}

function readUsage(usage: object | undefined): Pick<LlmTelemetry, "inputTokens" | "outputTokens" | "totalTokens"> {
  const inputTokens = tokenCount(usage, "inputTokens", "promptTokens");
  const outputTokens = tokenCount(usage, "outputTokens", "completionTokens");
  const record = (usage ?? {}) as Record<string, unknown>;
  const reported = record.totalTokens;
  const totalTokens =
    typeof reported === "number" && Number.isFinite(reported) ? reported : inputTokens + outputTokens;
  return { inputTokens, outputTokens, totalTokens };
}

function readResponse(response: unknown): { id: string; modelId: string; timestamp: string } {
  const record = (response ?? {}) as Record<string, unknown>;
  const id = typeof record.id === "string" && record.id.length > 0 ? record.id : "unavailable";
  const modelId = typeof record.modelId === "string" ? record.modelId : "";
  const timestampValue = record.timestamp;
  const timestamp =
    timestampValue instanceof Date && !Number.isNaN(timestampValue.getTime())
      ? timestampValue.toISOString()
      : typeof timestampValue === "string" && timestampValue.length > 0
        ? timestampValue
        : new Date().toISOString();
  return { id, modelId, timestamp };
}

async function callProvider<SCHEMA extends z.ZodType>(args: {
  provider: LlmTelemetry["provider"];
  requestedModel: string;
  model: LanguageModel;
  schema: SCHEMA;
  system: string;
  prompt: string;
  outputName: string;
  failoverTriggered: boolean;
  fallbackReason?: string;
}): Promise<{ data: z.infer<SCHEMA>; telemetry: LlmTelemetry }> {
  const started = Date.now();
  const result = await generateText({
    model: args.model,
    instructions: args.system,
    prompt: args.prompt,
    output: Output.object({ schema: args.schema, name: args.outputName }),
    abortSignal: AbortSignal.timeout(PRIMARY_TIMEOUT_MS),
    maxRetries: 0,
  });

  const response = readResponse(result.response);
  const usage = readUsage(result.usage);
  const telemetry = LlmTelemetrySchema.parse({
    provider: args.provider,
    requestedModel: args.requestedModel,
    resolvedModelId: response.modelId || args.requestedModel,
    providerResponseId: response.id,
    timestamp: response.timestamp,
    latencyMs: Math.max(0, Date.now() - started),
    ...usage,
    finishReason: String(result.finishReason || "unknown"),
    failoverTriggered: args.failoverTriggered,
    ...(args.fallbackReason ? { fallbackReason: args.fallbackReason } : {}),
  });

  logger.info("LLM_API_CALL_VERIFIED", { ...telemetry });
  return { data: args.schema.parse(result.output) as z.infer<SCHEMA>, telemetry };
}

export async function generateStructuredWithFailover<SCHEMA extends z.ZodType>({
  schema,
  system,
  prompt,
  forceFallback = false,
  outputName = "Structured",
}: GenerateArgs<SCHEMA>): Promise<{ data: z.infer<SCHEMA>; telemetry: LlmTelemetry }> {
  const shared = { schema, system, prompt, outputName };

  if (!forceFallback) {
    try {
      return await callProvider({
        ...shared,
        provider: "openai",
        requestedModel: PRIMARY_MODEL_ID,
        model: openai(PRIMARY_MODEL_ID),
        failoverTriggered: false,
      });
    } catch (error) {
      const reason = errorMessage(error);
      logger.warn("LLM_PRIMARY_FAILED_FAILING_OVER", {
        requestedModel: PRIMARY_MODEL_ID,
        error: reason,
      });
      try {
        return await callProvider({
          ...shared,
          provider: "anthropic",
          requestedModel: FALLBACK_MODEL_ID,
          model: anthropic(FALLBACK_MODEL_ID),
          failoverTriggered: true,
          fallbackReason: reason,
        });
      } catch (fallbackError) {
        throw new LlmUnavailableError(
          `Primary model failed (${reason}) and fallback failed (${errorMessage(fallbackError)})`,
        );
      }
    }
  }

  try {
    return await callProvider({
      ...shared,
      provider: "anthropic",
      requestedModel: FALLBACK_MODEL_ID,
      model: anthropic(FALLBACK_MODEL_ID),
      failoverTriggered: true,
      fallbackReason: "forceFallback",
    });
  } catch (error) {
    throw new LlmUnavailableError(`Fallback model failed: ${errorMessage(error)}`);
  }
}
