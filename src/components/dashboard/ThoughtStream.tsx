import { Terminal } from "lucide-react";
import type { ThoughtEvent, ThoughtLevel } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Panel, Tag } from "./Panel";

const LEVEL_TEXT: Record<ThoughtLevel, string> = {
  info: "text-emerald-400",
  warn: "text-amber-400",
  error: "text-rose-500",
};

export function ThoughtStream({ events }: { events: ThoughtEvent[] }) {
  return (
    <Panel
      title="Agent Thought Stream"
      icon={Terminal}
      aside={<Tag accent="amber">Idle</Tag>}
      className="min-h-72 flex-1"
      bodyClassName="flex p-0"
    >
      <div
        role="log"
        aria-label="Agent thought stream"
        className="flex-1 overflow-y-auto rounded-b-xl bg-black/50 p-4 font-mono text-xs leading-relaxed"
      >
        <ol className="space-y-1.5">
          {events.map((event) => (
            <li key={event.id} className="flex gap-3">
              <span className="shrink-0 text-slate-600 tabular-nums">{event.time}</span>
              <span className={cn("w-10 shrink-0 uppercase", LEVEL_TEXT[event.level])}>
                {event.level}
              </span>
              <span className="text-slate-300">{event.message}</span>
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
