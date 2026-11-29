"use client";

import { useCallback, useEffect, useState } from "react";
import { CreditCard, TriangleAlert } from "lucide-react";
import { truncateAddress } from "@/lib/utils";
import { Tag } from "./Panel";

interface AgentStatus {
  configured: boolean;
  publicKey: string | null;
  lamports: number | null;
  sol: number | null;
  solscanUrl?: string;
  error?: string;
}

interface ChainLink {
  signature: string;
  solscanUrl: string;
}

interface MicroPaymentResult {
  payment: ChainLink;
  memo: ChainLink & { hash: string };
  intel: {
    protocol: string;
    eventType: string;
    telemetry: {
      tvlDeltaUsd: number;
      contractDrain: boolean;
      verifiedAuditAlert: string;
      summary: string;
    };
  };
}

const solFormat = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
});

const usdFormat = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

async function readJson(response: Response): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await response.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function AgentDebitCard() {
  const [status, setStatus] = useState<AgentStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<MicroPaymentResult | null>(null);
  const [payError, setPayError] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const response = await fetch("/api/agent/status", { cache: "no-store" });
      const body = await readJson(response);
      if (!response.ok) {
        setStatusError(typeof body.error === "string" ? body.error : "Could not read the agent wallet");
        return;
      }
      setStatusError(null);
      setStatus({
        configured: body.configured === true,
        publicKey: typeof body.publicKey === "string" ? body.publicKey : null,
        lamports: typeof body.lamports === "number" ? body.lamports : null,
        sol: typeof body.sol === "number" ? body.sol : null,
        solscanUrl: typeof body.solscanUrl === "string" ? body.solscanUrl : undefined,
        error: typeof body.error === "string" ? body.error : undefined,
      });
    } catch {
      setStatusError("Could not reach the agent status endpoint");
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  async function runMicroPayment() {
    setRunning(true);
    setPayError(null);
    setResult(null);
    try {
      const response = await fetch("/api/agent/micro-payment", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ protocol: "jupiter-perps", eventType: "exploit" }),
      });
      const body = await readJson(response);
      if (!response.ok) {
        setPayError(typeof body.error === "string" ? body.error : "Micro-payment failed");
        return;
      }
      setResult(body as unknown as MicroPaymentResult);
      await loadStatus();
    } catch {
      setPayError("Could not reach the micro-payment endpoint");
    } finally {
      setRunning(false);
    }
  }

  const configured = status?.configured === true;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-mono text-[10px] tracking-widest text-slate-500 uppercase">
          <CreditCard className="size-3.5 text-emerald-400" aria-hidden />
          Agent debit card
        </p>
        <Tag accent="emerald">Devnet</Tag>
      </div>

      <div className="rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2.5">
        {status === null && !statusError ? (
          <p className="font-mono text-sm text-slate-500">Reading agent wallet…</p>
        ) : statusError ? (
          <p role="alert" className="text-xs text-rose-500">
            {statusError}
          </p>
        ) : configured && status?.publicKey ? (
          <>
            <a
              href={status.solscanUrl}
              target="_blank"
              rel="noreferrer"
              className="font-mono text-sm text-emerald-400 underline-offset-2 hover:underline"
              title={status.publicKey}
            >
              {truncateAddress(status.publicKey, 6)}
            </a>
            <p className="mt-1 font-mono text-xl font-semibold text-emerald-400 tabular-nums">
              {status.sol == null ? "—" : `${solFormat.format(status.sol)} SOL`}
            </p>
          </>
        ) : (
          <p className="text-sm text-amber-400">{status?.error ?? "AGENT_PRIVATE_KEY is not set"}</p>
        )}
      </div>

      <button
        type="button"
        onClick={() => void runMicroPayment()}
        disabled={!configured || running}
        className="w-full rounded border border-emerald-400/40 bg-emerald-400/10 px-3 py-2 font-mono text-[10px] tracking-wider text-emerald-400 uppercase hover:bg-emerald-400/20 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {running ? "Paying…" : "Test 402 Micro-Payment"}
      </button>

      {payError && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/5 px-3 py-2.5 text-xs text-rose-500"
        >
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span>{payError}</span>
        </p>
      )}

      {result && (
        <div className="space-y-2 rounded-lg border border-emerald-400/30 bg-emerald-400/5 px-3 py-2.5 text-xs text-slate-300">
          <p className="font-mono text-[10px] tracking-widest text-emerald-400 uppercase">Intel unlocked</p>
          <p>{result.intel.telemetry.summary}</p>
          <dl className="grid grid-cols-2 gap-2 font-mono text-[11px]">
            <div>
              <dt className="text-slate-500">TVL delta</dt>
              <dd className="text-rose-500">{usdFormat.format(result.intel.telemetry.tvlDeltaUsd)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Contract drain</dt>
              <dd className={result.intel.telemetry.contractDrain ? "text-rose-500" : "text-emerald-400"}>
                {result.intel.telemetry.contractDrain ? "yes" : "no"}
              </dd>
            </div>
          </dl>
          <p className="text-slate-400">
            Audit alert: <span className="text-amber-400">{result.intel.telemetry.verifiedAuditAlert}</span>
          </p>
          <p className="flex flex-col gap-1">
            <a
              href={result.payment.solscanUrl}
              target="_blank"
              rel="noreferrer"
              className="text-emerald-400 underline-offset-2 hover:underline"
            >
              Payment on Solscan
            </a>
            <a
              href={result.memo.solscanUrl}
              target="_blank"
              rel="noreferrer"
              className="text-emerald-400 underline-offset-2 hover:underline"
            >
              Memo proof on Solscan
            </a>
          </p>
        </div>
      )}
    </div>
  );
}
