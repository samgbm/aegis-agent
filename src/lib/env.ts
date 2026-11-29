export const DEFAULT_SOLANA_RPC_URL = "https://api.devnet.solana.com";

/** Server-only variables. They are optional in Increment 1. Never prefix them with NEXT_PUBLIC_. */
export const SERVER_ENV_KEYS = [
  "AGENT_PRIVATE_KEY",
  "OPENAI_API_KEY",
  "ANTHROPIC_API_KEY",
  "UPSTASH_REDIS_REST_URL",
  "UPSTASH_REDIS_REST_TOKEN",
] as const;

export type ServerEnvKey = (typeof SERVER_ENV_KEYS)[number];

/** Optional treasury that receives the HTTP 402 micro-fee. Falls back to the agent wallet. */
export const OPTIONAL_ENV_KEYS = ["ORACLE_RECIPIENT_PUBKEY"] as const;

export const ENV_KEYS = ["NEXT_PUBLIC_SOLANA_RPC_URL", ...OPTIONAL_ENV_KEYS, ...SERVER_ENV_KEYS] as const;

export interface EnvConfig {
  solanaRpcUrl: string;
  agentPrivateKey?: string;
  oracleRecipientPubkey?: string;
  openaiApiKey?: string;
  anthropicApiKey?: string;
  upstashRedisRestUrl?: string;
  upstashRedisRestToken?: string;
}

export interface EnvHealth {
  status: "ok" | "degraded";
  solanaRpcUrl: string;
  usingDefaultRpc: boolean;
  missing: ServerEnvKey[];
}

export type EnvSource = Record<string, string | undefined>;

function read(source: EnvSource, key: string): string | undefined {
  const value = source[key]?.trim();
  return value ? value : undefined;
}

function parseRpcUrl(raw: string | undefined): string {
  if (!raw) return DEFAULT_SOLANA_RPC_URL;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("NEXT_PUBLIC_SOLANA_RPC_URL is not a valid URL");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("NEXT_PUBLIC_SOLANA_RPC_URL must use http or https");
  }
  return raw;
}

export function parseEnv(source: EnvSource = process.env): EnvConfig {
  return {
    solanaRpcUrl: parseRpcUrl(read(source, "NEXT_PUBLIC_SOLANA_RPC_URL")),
    agentPrivateKey: read(source, "AGENT_PRIVATE_KEY"),
    oracleRecipientPubkey: read(source, "ORACLE_RECIPIENT_PUBKEY"),
    openaiApiKey: read(source, "OPENAI_API_KEY"),
    anthropicApiKey: read(source, "ANTHROPIC_API_KEY"),
    upstashRedisRestUrl: read(source, "UPSTASH_REDIS_REST_URL"),
    upstashRedisRestToken: read(source, "UPSTASH_REDIS_REST_TOKEN"),
  };
}

/** Reports which variables are set without ever exposing their values. */
export function checkEnvHealth(source: EnvSource = process.env): EnvHealth {
  const config = parseEnv(source);
  const missing = SERVER_ENV_KEYS.filter((key) => read(source, key) === undefined);

  return {
    status: missing.length === 0 ? "ok" : "degraded",
    solanaRpcUrl: config.solanaRpcUrl,
    usingDefaultRpc: read(source, "NEXT_PUBLIC_SOLANA_RPC_URL") === undefined,
    missing,
  };
}
