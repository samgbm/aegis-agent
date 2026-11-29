"use client";

import { useEffect, useRef } from "react";
import { Terminal } from "lucide-react";
import type { AgentThought, ThoughtChannel } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Panel, Tag } from "./dashboard/Panel";

const CHANNEL_TEXT: Record<ThoughtChannel, string> = {
  ML: "text-emerald-400",
  "402-PAY": "text-amber-400",
  "AI-BRAIN": "text-rose-400",
  "LLM-TELEMETRY": "text-sky-400",
  "SOLANA-TX": "text-emerald-300",
};

export function AgentThoughtStream({ events, live }: { events: AgentThought[]; live: boolean }) {
  const endRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [events.length]);

  return (
    <Panel
      title="Agent Thought Stream"
      icon={Terminal}
      aside={<Tag accent={live ? "emerald" : "amber"}>{live ? "Live" : "Idle"}</Tag>}
      className="min-h-72 flex-1"
      bodyClassName="flex min-h-0 p-0"
    >
      <div
        role="log"
        aria-live="polite"
        aria-label="Agent thought stream"
        className="max-h-[28rem] min-h-64 flex-1 overflow-y-auto rounded-b-xl bg-black/50 p-4 font-mono text-xs leading-relaxed"
      >
        <ol className="space-y-1.5">
          {events.map((event, index) => (
            <li
              key={event.id}
              ref={index === events.length - 1 ? endRef : undefined}
              className="flex gap-3"
            >
              <span className="shrink-0 text-slate-600 tabular-nums">{event.time}</span>
              <span className={cn("w-36 shrink-0", CHANNEL_TEXT[event.channel])}>[{event.channel}]</span>
              <span className={cn(event.level === "error" ? "text-rose-300" : "text-slate-300")}>
                {event.message}
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-2 flex items-center gap-2 text-emerald-400">
          <span aria-hidden>&gt;</span>
          <span className="h-3.5 w-2 animate-pulse bg-emerald-400" aria-hidden />
        </p>
      </div>
    </Panel>
  );
}
