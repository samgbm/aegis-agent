import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type Accent = "emerald" | "amber" | "rose";

const ACCENT_TEXT: Record<Accent, string> = {
  emerald: "text-emerald-400",
  amber: "text-amber-400",
  rose: "text-rose-500",
};

interface PanelProps {
  title: string;
  icon: LucideIcon;
  accent?: Accent;
  /** Optional content rendered on the right of the panel header. */
  aside?: ReactNode;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}

export function Panel({
  title,
  icon: Icon,
  accent = "emerald",
  aside,
  className,
  bodyClassName,
  children,
}: PanelProps) {
  return (
    <section
      className={cn(
        "flex flex-col rounded-xl border border-slate-800 bg-slate-900/50 shadow-lg shadow-black/20",
        className,
      )}
    >
      <header className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
        <h2 className="flex items-center gap-2 font-mono text-xs font-semibold tracking-widest text-slate-300 uppercase">
          <Icon className={cn("size-4 shrink-0", ACCENT_TEXT[accent])} aria-hidden />
          {title}
        </h2>
        {aside}
      </header>
      <div className={cn("flex-1 p-4", bodyClassName)}>{children}</div>
    </section>
  );
}

export function Tag({ accent = "emerald", children }: { accent?: Accent; children: ReactNode }) {
  return (
    <span
      className={cn(
        "rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium tracking-wider uppercase",
        accent === "emerald" && "border-emerald-400/30 bg-emerald-400/10 text-emerald-400",
        accent === "amber" && "border-amber-400/30 bg-amber-400/10 text-amber-400",
        accent === "rose" && "border-rose-500/30 bg-rose-500/10 text-rose-500",
      )}
    >
      {children}
    </span>
  );
}
