"use client";

import { useState, type FormEvent } from "react";
import { ScrollText } from "lucide-react";
import type { GuardianPolicy, LlmTelemetry } from "@/lib/ai/schemas";
import { formatTelemetryPill } from "@/lib/ai/telemetryFormat";
import { useBrainFeed } from "./BrainFeed";

const SAMPLE_RULE = "Evacuate if risk > 80, ignore Twitter FUD, max $1/day API spend";

export function PolicyEditor() {
  const { push, recordTelemetry } = useBrainFeed();
  const [ruleText, setRuleText] = useState(SAMPLE_RULE);
  const [policy, setPolicy] = useState<GuardianPolicy | null>(null);
  const [telemetry, setTelemetry] = useState<LlmTelemetry | null>(null);
  const [storage, setStorage] = useState<"redis" | "memory" | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/policy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ruleText }),
      });
      const body = (await response.json().catch(() => ({}))) as {
        policy?: GuardianPolicy;
        telemetry?: LlmTelemetry;
        storage?: "redis" | "memory";
        error?: string;
      };
      if (!response.ok || !body.policy || !body.telemetry) {
        throw new Error(body.error ?? "Policy parse failed");
      }
      setPolicy(body.policy);
      setTelemetry(body.telemetry);
      setStorage(body.storage ?? null);
      recordTelemetry(body.telemetry);
      push({
        channel: "AI-BRAIN",
        level: "info",
        message: `Policy parsed. Evacuate at ${body.policy.evacuateThreshold}, daily API cap $${body.policy.maxDailyApiSpendUsd}, ignore unverified FUD ${body.policy.ignoreUnverifiedSocialFud ? "on" : "off"}.`,
      });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Policy parse failed";
      setError(message);
      push({ channel: "AI-BRAIN", level: "error", message: `Policy parse failed. ${message}` });
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <label htmlFor="guardian-rule" className="flex items-center gap-2 font-mono text-[10px] tracking-widest text-slate-500 uppercase">
        <ScrollText className="size-3.5 text-emerald-400" aria-hidden />
        Natural language policy
      </label>
      <textarea
        id="guardian-rule"
        value={ruleText}
        onChange={(event) => setRuleText(event.target.value)}
        rows={4}
        required
        maxLength={2000}
        disabled={pending}
        className="w-full resize-y rounded-lg border border-slate-800 bg-slate-950/80 px-3 py-2 font-mono text-xs leading-relaxed text-slate-200 outline-none placeholder:text-slate-600 focus:border-emerald-400/50"
      />
      <button
        type="submit"
        disabled={pending || ruleText.trim().length === 0}
        className="w-full rounded-lg border border-emerald-400/40 bg-emerald-400/10 px-3 py-2 font-mono text-xs font-semibold tracking-wide text-emerald-400 hover:bg-emerald-400/20 disabled:cursor-wait disabled:opacity-60"
      >
        {pending ? "Parsing with live LLM…" : "Parse guardrails"}
      </button>

      {error && <p className="text-xs text-rose-500">{error}</p>}

      {policy && (
        <ul aria-label="Parsed guardrails" className="flex flex-wrap gap-1.5">
          <Pill>{`Spend cap $${policy.maxDailyApiSpendUsd}/day`}</Pill>
          <Pill>{`Evacuate ≥ ${policy.evacuateThreshold}`}</Pill>
          <Pill>{policy.ignoreUnverifiedSocialFud ? "Ignore unverified FUD" : "Social FUD counts"}</Pill>
          <Pill>{`Safe haven ${policy.safeHavenAsset}`}</Pill>
          {storage && <Pill tone="amber">{storage}</Pill>}
        </ul>
      )}

      {telemetry && (
        <p
          title={`${telemetry.providerResponseId} · ${telemetry.failoverTriggered ? "FAILOVER" : "PRIMARY"}`}
          className="rounded-full border border-sky-400/30 bg-sky-400/10 px-2.5 py-1 font-mono text-[10px] leading-relaxed tracking-wide text-sky-300"
        >
          {formatTelemetryPill(telemetry)}
        </p>
      )}
    </form>
  );
}

function Pill({ children, tone = "emerald" }: { children: string; tone?: "emerald" | "amber" }) {
  return (
    <li
      className={
        tone === "amber"
          ? "rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 font-mono text-[10px] tracking-wide text-amber-400"
          : "rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 font-mono text-[10px] tracking-wide text-emerald-400"
      }
    >
      {children}
    </li>
  );
}
