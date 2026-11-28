import { Activity } from "lucide-react";
import { RISK_THRESHOLDS, clampScore, riskLevel } from "@/lib/risk";
import type { RiskLevel } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Panel, Tag, type Accent } from "./Panel";

const RADIUS = 84;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
/** The gauge sweeps 270 degrees, leaving a gap at the bottom. */
const ARC_LENGTH = CIRCUMFERENCE * 0.75;

const LEVEL_STYLE: Record<RiskLevel, { accent: Accent; text: string; stroke: string; bg: string }> = {
  SAFE: { accent: "emerald", text: "text-emerald-400", stroke: "stroke-emerald-400", bg: "bg-emerald-400" },
  ELEVATED: { accent: "amber", text: "text-amber-400", stroke: "stroke-amber-400", bg: "bg-amber-400" },
  CRITICAL: { accent: "rose", text: "text-rose-500", stroke: "stroke-rose-500", bg: "bg-rose-500" },
};

export function RiskGauge({ score }: { score: number }) {
  const value = clampScore(score);
  const level = riskLevel(value);
  const style = LEVEL_STYLE[level];

  return (
    <Panel
      title="Live Risk Score Gauge"
      icon={Activity}
      accent={style.accent}
      aside={<Tag accent={style.accent}>{level}</Tag>}
    >
      <div className="flex flex-col items-center gap-5">
        <div
          className="relative size-52"
          role="meter"
          aria-label="Risk score"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={value}
          aria-valuetext={`${value} out of 100, ${level}`}
        >
          <svg viewBox="0 0 200 200" className="size-full" aria-hidden>
            <g transform="rotate(135 100 100)" fill="none" strokeWidth={12} strokeLinecap="round">
              <circle
                cx={100}
                cy={100}
                r={RADIUS}
                className="stroke-slate-800"
                strokeDasharray={`${ARC_LENGTH} ${CIRCUMFERENCE}`}
              />
              {value > 0 && (
                <circle
                  cx={100}
                  cy={100}
                  r={RADIUS}
                  className={cn(style.stroke, "transition-[stroke-dasharray] duration-700 ease-out")}
                  strokeDasharray={`${(ARC_LENGTH * value) / 100} ${CIRCUMFERENCE}`}
                />
              )}
            </g>
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <p className="font-mono leading-none">
              <span className={cn("text-6xl font-bold tabular-nums", style.text)}>{value}</span>
              <span className="text-lg text-slate-500">/100</span>
            </p>
            <p className={cn("mt-2 font-mono text-sm font-semibold tracking-[0.3em]", style.text)}>
              {level}
            </p>
          </div>
        </div>

        <div className="w-full max-w-md" aria-hidden>
          <div className="relative h-1.5">
            <div className="flex h-full gap-0.5 overflow-hidden rounded-full">
              <div className="bg-emerald-400/30" style={{ width: `${RISK_THRESHOLDS.elevated}%` }} />
              <div
                className="bg-amber-400/30"
                style={{ width: `${RISK_THRESHOLDS.critical - RISK_THRESHOLDS.elevated}%` }}
              />
              <div className="flex-1 bg-rose-500/30" />
            </div>
            <div
              className={cn(
                "absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-slate-950",
                style.bg,
              )}
              style={{ left: `${value}%` }}
            />
          </div>
          <div className="mt-2 flex justify-between font-mono text-[10px] tracking-wider text-slate-500 uppercase">
            <span>0 Safe</span>
            <span>{RISK_THRESHOLDS.elevated} Elevated</span>
            <span>{RISK_THRESHOLDS.critical} Critical</span>
            <span>100</span>
          </div>
        </div>
      </div>
    </Panel>
  );
}
