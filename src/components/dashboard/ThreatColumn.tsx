"use client";

import { AgentThoughtStream } from "@/components/AgentThoughtStream";
import { useBrainFeed } from "./BrainFeed";
import { InferenceInspector } from "./InferenceInspector";
import { RiskGauge } from "./RiskGauge";

export function ThreatColumn() {
  const { thoughts, telemetry, score } = useBrainFeed();

  return (
    <div className="flex flex-1 flex-col gap-4 lg:gap-6">
      <RiskGauge score={score} />
      <AgentThoughtStream events={thoughts} live={telemetry !== null} />
      <InferenceInspector />
    </div>
  );
}
