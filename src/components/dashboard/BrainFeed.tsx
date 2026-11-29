"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { LlmTelemetry } from "@/lib/ai/schemas";
import { formatTelemetryPill } from "@/lib/ai/telemetryFormat";
import { DEFAULT_RISK_SCORE } from "@/lib/risk";
import type { AgentThought, ThoughtLevel, ThoughtChannel } from "@/lib/types";

const BOOT: AgentThought[] = [
  {
    id: "boot-ml",
    time: "T+00:00",
    channel: "ML",
    level: "info",
    message: "Z-score detector standing by on a 10-interval window.",
  },
  {
    id: "boot-402",
    time: "T+00:01",
    channel: "402-PAY",
    level: "info",
    message: "HTTP 402 oracle idle. Brain tests replay a fixture payload and do not submit a new payment.",
  },
  {
    id: "boot-ai",
    time: "T+00:02",
    channel: "AI-BRAIN",
    level: "info",
    message: "Primary gpt-6.2-sol. Automatic fallback claude-haiku-5-5.",
  },
  {
    id: "boot-tel",
    time: "T+00:03",
    channel: "LLM-TELEMETRY",
    level: "info",
    message: "No verified call yet. Provider response ids appear after a live request.",
  },
  {
    id: "boot-tx",
    time: "T+00:04",
    channel: "SOLANA-TX",
    level: "info",
    message: "No evacuation transaction. Rescue execution is the next increment.",
  },
];

interface ThoughtDraft {
  channel: ThoughtChannel;
  level: ThoughtLevel;
  message: string;
}

interface BrainFeedValue {
  thoughts: AgentThought[];
  telemetry: LlmTelemetry | null;
  score: number;
  push: (draft: ThoughtDraft) => void;
  recordTelemetry: (telemetry: LlmTelemetry) => void;
  setScore: (score: number) => void;
}

const BrainFeedContext = createContext<BrainFeedValue | null>(null);

function clock(): string {
  return new Date().toLocaleTimeString("en-GB", { hour12: false });
}

export function BrainFeedProvider({ children }: { children: ReactNode }) {
  const [thoughts, setThoughts] = useState<AgentThought[]>(BOOT);
  const [telemetry, setTelemetry] = useState<LlmTelemetry | null>(null);
  const [score, setScore] = useState(DEFAULT_RISK_SCORE);

  const push = useCallback((draft: ThoughtDraft) => {
    setThoughts((current) =>
      [
        ...current,
        { ...draft, id: crypto.randomUUID(), time: clock() },
      ].slice(-80),
    );
  }, []);

  const recordTelemetry = useCallback(
    (next: LlmTelemetry) => {
      setTelemetry(next);
      push({
        channel: "LLM-TELEMETRY",
        level: next.failoverTriggered ? "warn" : "info",
        message: `${formatTelemetryPill(next)} · ${next.failoverTriggered ? `FAILOVER (${next.fallbackReason ?? "primary failed"})` : "PRIMARY"}`,
      });
    },
    [push],
  );

  const value = useMemo(
    () => ({ thoughts, telemetry, score, push, recordTelemetry, setScore }),
    [thoughts, telemetry, score, push, recordTelemetry],
  );

  return <BrainFeedContext.Provider value={value}>{children}</BrainFeedContext.Provider>;
}

export function useBrainFeed(): BrainFeedValue {
  const value = useContext(BrainFeedContext);
  if (!value) throw new Error("useBrainFeed must be used inside BrainFeedProvider");
  return value;
}
