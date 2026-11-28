import { ReceiptText } from "lucide-react";
import type { OnChainReceipt } from "@/lib/types";
import { cn, truncateAddress } from "@/lib/utils";
import { Panel } from "./Panel";

export function ReceiptsList({ receipts }: { receipts: OnChainReceipt[] }) {
  return (
    <Panel
      title="On-Chain Receipts"
      icon={ReceiptText}
      aside={
        <span className="font-mono text-xs text-slate-500 tabular-nums">{receipts.length}</span>
      }
      className="flex-1"
    >
      {receipts.length === 0 ? (
        <div className="flex h-full min-h-32 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-slate-700 px-4 py-6 text-center">
          <ReceiptText className="size-5 text-slate-600" aria-hidden />
          <p className="text-sm text-slate-300">No receipts yet</p>
          <p className="text-xs text-slate-500">
            Agent transactions will be listed here with their Devnet signatures.
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {receipts.map((receipt) => (
            <li
              key={receipt.signature}
              className="rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2.5"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="truncate text-sm text-slate-200">{receipt.label}</p>
                <span
                  className={cn(
                    "shrink-0 font-mono text-[10px] tracking-wider uppercase",
                    receipt.status === "confirmed" ? "text-emerald-400" : "text-rose-500",
                  )}
                >
                  {receipt.status}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between gap-3 font-mono text-xs text-slate-500">
                <span title={receipt.signature}>{truncateAddress(receipt.signature, 8)}</span>
                <span className="shrink-0 tabular-nums">{receipt.time}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
