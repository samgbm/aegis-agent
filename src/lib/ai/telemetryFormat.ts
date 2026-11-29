export function shortResponseId(id: string): string {
  if (id.length <= 16) return id;
  return `${id.slice(0, 12)}…`;
}

/** Compact proof line, e.g. `openai • gpt-6.2-sol • id: resp_… • 640ms • 312 tok`. */
export function formatTelemetryPill(telemetry: {
  provider: string;
  resolvedModelId: string;
  providerResponseId: string;
  latencyMs: number;
  totalTokens: number;
}): string {
  return `${telemetry.provider} • ${telemetry.resolvedModelId} • id: ${shortResponseId(telemetry.providerResponseId)} • ${telemetry.latencyMs}ms • ${telemetry.totalTokens} tok`;
}
