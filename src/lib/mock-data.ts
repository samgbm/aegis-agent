import type { OnChainReceipt, ThoughtEvent } from "./types";

/** Placeholder data for Increment 1. Replace with live sources in later increments. */

export const MOCK_THOUGHTS: ThoughtEvent[] = [
  { id: "boot-0", time: "T+00:00", level: "info", message: "Mission Control online. Cluster: devnet." },
  { id: "boot-1", time: "T+00:01", level: "info", message: "Wallet adapter ready (Wallet Standard)." },
  { id: "boot-2", time: "T+00:02", level: "info", message: "Risk gauge initialised at baseline 12/100." },
  {
    id: "boot-3",
    time: "T+00:03",
    level: "warn",
    message: "Agent runtime not connected. Showing placeholder output.",
  },
];

export const MOCK_RECEIPTS: OnChainReceipt[] = [];
