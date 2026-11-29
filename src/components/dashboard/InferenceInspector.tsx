"use client";

import { useState } from "react";
import { Brain, ShieldAlert } from "lucide-react";
import type { LlmTelemetry } from "@/lib/ai/schemas";
import type { NumericAnomalyResult } from "@/lib/ml/anomalyDetector";
import { cn } from "@/lib/utils";
import { useBrainFeed } from "./BrainFeed";
import { Panel, Tag } from "./Panel";

type Scenario = "fud" | "exploit";

interface VerifyResponse {
  mlResult?: NumericAnomalyResult;
  decision?: {
    threatScore: number;
    classification: string;
    action: "HOLD" | "EVACUATE";
    reasoningSummary: string;
  };
  telemetry?: LlmTelemetry;
  policy?: { evacuateThreshold: number };
  policySource?: "stored" | "default";
  socialHeadline?: string;
  paidIntelPayload?: { telemetry?: { summary?: string; contractDrain?: boolean } };
  error?: string;
}

export function InferenceInspector() {
  const { push, recordTelemetry, setScore, telemetry } = useBrainFeed();
  const [scenario, setScenario] = useState<Scenario>("exploit");
  const [forceFallback, setForceFallback] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(true);

  async function onTest() {
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/ai/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenario, forceFallback }),
      });
      const body = (await response.json().catch(() => ({}))) as VerifyResponse;
      if (!response.ok || !body.decision || !body.telemetry || !body.mlResult) {
        throw new Error(body.error ?? "Brain test failed");
      }

      setScore(body.decision.threatScore);
      setOpen(true);
      push({
        channel: "ML",
        level: body.mlResult.isAnomaly ? "warn" : "info",
        message: body.mlResult.summary,
      });
      push({
        channel: "402-PAY",
        level: body.paidIntelPayload?.telemetry?.contractDrain ? "error" : "info",
        message: body.paidIntelPayload?.telemetry?.summary ?? "Paid intel fixture attached.",
      });
      push({
        channel: "AI-BRAIN",
        level: body.decision.action === "EVACUATE" ? "error" : "info",
        message: `${body.decision.action} · ${body.decision.classification} · ${body.decision.threatScore}/100. ${body.decision.reasoningSummary}`,
      });
      recordTelemetry(body.telemetry);
      push({
        channel: "SOLANA-TX",
        level: "info",
        message:
          body.decision.action === "EVACUATE"
            ? "EVACUATE decided. Signing the rescue transaction is the next increment."
            : "HOLD. No transaction submitted.",
      });
      if (body.socialHeadline) {
        push({
          channel: "AI-BRAIN",
          level: "info",
          message: `Headline in evidence: ${body.socialHeadline}`,
        });
      }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Brain test failed";
      setError(message);
      push({ channel: "AI-BRAIN", level: "error", message: `Brain test failed. ${message}` });
    } finally {
      setPending(false);
    }
  }

  return (
    <Panel
      title="LLM Proof-of-Inference"
      icon={Brain}
      accent={telemetry?.failoverTriggered ? "amber" : "emerald"}
      aside={
        telemetry ? (
          <Tag accent={telemetry.failoverTriggered ? "amber" : "emerald"}>
            {telemetry.failoverTriggered ? "Failover" : "Primary"}
          </Tag>
        ) : (
          <Tag accent="amber">Awaiting call</Tag>
        )
      }
      bodyClassName="space-y-3"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="flex rounded-lg border border-slate-800 p-0.5" role="group" aria-label="Brain scenario">
          {(["fud", "exploit"] as const).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={scenario === id}
              disabled={pending}
              onClick={() => setScenario(id)}
              className={cn(
                "rounded-md px-2.5 py-1 font-mono text-[10px] tracking-wider uppercase",
                scenario === id
                  ? id === "exploit"
                    ? "bg-rose-500/15 text-rose-400"
                    : "bg-amber-400/15 text-amber-400"
                  : "text-slate-500",
              )}
            >
              {id === "fud" ? "FUD" : "Exploit"}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 font-mono text-[11px] text-slate-400">
          <input
            type="checkbox"
            checked={forceFallback}
            disabled={pending}
            onChange={(event) => setForceFallback(event.target.checked)}
            className="accent-amber-400"
          />
          Test Failover
        </label>
        <button
          type="button"
          onClick={onTest}
          disabled={pending}
          className={cn(
            "rounded-lg border px-3 py-2 font-mono text-xs font-semibold tracking-wide disabled:cursor-wait disabled:opacity-60 sm:ml-auto",
            forceFallback
              ? "border-amber-400/40 bg-amber-400/10 text-amber-400 hover:bg-amber-400/20"
              : "border-emerald-400/40 bg-emerald-400/10 text-emerald-400 hover:bg-emerald-400/20",
          )}
        >
          {pending ? "Calling live LLM…" : "Test Brain (Live LLM)"}
        </button>
      </div>

      {error && (
        <p className="flex items-start gap-2 text-xs text-rose-500">
          <ShieldAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      )}

      <details
        open={open}
        onToggle={(event) => setOpen(event.currentTarget.open)}
        className="rounded-lg border border-slate-800 bg-black/40"
      >
        <summary className="cursor-pointer px-3 py-2 font-mono text-[10px] tracking-widest text-slate-400 uppercase">
          LLM Proof-of-Inference Inspector
        </summary>
        {telemetry ? (
          <dl className="grid grid-cols-1 gap-x-4 gap-y-2 border-t border-slate-800 px-3 py-3 font-mono text-[11px] sm:grid-cols-2">
            <Field label="Provider" value={telemetry.provider} />
            <Field label="Path" value={telemetry.failoverTriggered ? "FAILOVER" : "PRIMARY"} />
            <Field label="Resolved model" value={telemetry.resolvedModelId} />
            <Field label="Requested model" value={telemetry.requestedModel} />
            <Field label="Response id" value={telemetry.providerResponseId} wide />
            <Field label="Latency" value={`${telemetry.latencyMs} ms`} />
            <Field
              label="Tokens"
              value={`${telemetry.inputTokens} in · ${telemetry.outputTokens} out · ${telemetry.totalTokens} total`}
            />
            <Field label="Finish" value={telemetry.finishReason} />
            <Field label="Timestamp" value={telemetry.timestamp} wide />
            {telemetry.fallbackReason && <Field label="Fallback reason" value={telemetry.fallbackReason} wide />}
          </dl>
        ) : (
          <p className="border-t border-slate-800 px-3 py-3 text-xs text-slate-500">
            No live call yet. Parse a policy or run Test Brain to capture a provider response id.
          </p>
        )}
      </details>
    </Panel>
  );
}

function Field({ label, value, wide = false }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={cn(wide && "sm:col-span-2")}>
      <dt className="text-[10px] tracking-widest text-slate-500 uppercase">{label}</dt>
      <dd className="break-all text-slate-200">{value}</dd>
    </div>
  );
}
