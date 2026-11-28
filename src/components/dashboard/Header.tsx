import { ShieldCheck } from "lucide-react";
import { WalletButton } from "@/components/WalletButton";

export function Header() {
  return (
    <header className="sticky top-0 z-10 border-b border-slate-800 bg-slate-950/80 backdrop-blur">
      <div className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3 lg:px-6">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-lg border border-emerald-400/30 bg-emerald-400/10">
            <ShieldCheck className="size-5 text-emerald-400" aria-hidden />
          </span>
          <div className="leading-tight">
            <p className="text-lg font-semibold tracking-tight text-slate-50">
              Aegis<span className="text-emerald-400">Agent</span>
            </p>
            <p className="font-mono text-[10px] tracking-[0.25em] text-slate-500 uppercase">
              Mission Control
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1.5 font-mono text-xs font-medium tracking-wider text-emerald-400">
            <span className="relative flex size-2" aria-hidden>
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-emerald-400" />
            </span>
            DEVNET
          </span>
          <WalletButton />
        </div>
      </div>
    </header>
  );
}
