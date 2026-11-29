import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_SOLANA_RPC_URL,
  ENV_KEYS,
  SERVER_ENV_KEYS,
  checkEnvHealth,
  parseEnv,
} from "./env";
import { formatLogEntry, logger } from "./logger";

const FULL_ENV = {
  NEXT_PUBLIC_SOLANA_RPC_URL: "https://devnet.example-rpc.com/?api-key=abc",
  AGENT_PRIVATE_KEY: "agent-key",
  ORACLE_RECIPIENT_PUBKEY: "oracle-recipient",
  OPENAI_API_KEY: "openai-key",
  ANTHROPIC_API_KEY: "anthropic-key",
  UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
  UPSTASH_REDIS_REST_TOKEN: "upstash-token",
};

describe("parseEnv", () => {
  it("falls back to the Devnet RPC when the URL is unset", () => {
    expect(parseEnv({}).solanaRpcUrl).toBe(DEFAULT_SOLANA_RPC_URL);
    expect(DEFAULT_SOLANA_RPC_URL).toBe("https://api.devnet.solana.com");
  });

  it("treats empty and whitespace-only values as unset", () => {
    const config = parseEnv({ NEXT_PUBLIC_SOLANA_RPC_URL: "   ", OPENAI_API_KEY: "" });

    expect(config.solanaRpcUrl).toBe(DEFAULT_SOLANA_RPC_URL);
    expect(config.openaiApiKey).toBeUndefined();
  });

  it("reads and trims every configured variable", () => {
    const config = parseEnv({ ...FULL_ENV, AGENT_PRIVATE_KEY: "  agent-key \n" });

    expect(config).toEqual({
      solanaRpcUrl: FULL_ENV.NEXT_PUBLIC_SOLANA_RPC_URL,
      agentPrivateKey: "agent-key",
      oracleRecipientPubkey: "oracle-recipient",
      openaiApiKey: "openai-key",
      anthropicApiKey: "anthropic-key",
      upstashRedisRestUrl: "https://example.upstash.io",
      upstashRedisRestToken: "upstash-token",
    });
  });

  it("rejects RPC URLs that are malformed or not http(s)", () => {
    expect(() => parseEnv({ NEXT_PUBLIC_SOLANA_RPC_URL: "not a url" })).toThrow(
      /not a valid URL/,
    );
    expect(() => parseEnv({ NEXT_PUBLIC_SOLANA_RPC_URL: "ftp://rpc.example.com" })).toThrow(
      /http or https/,
    );
  });
});

describe("checkEnvHealth", () => {
  it("is degraded and lists every missing server variable on an empty environment", () => {
    expect(checkEnvHealth({})).toEqual({
      status: "degraded",
      solanaRpcUrl: DEFAULT_SOLANA_RPC_URL,
      usingDefaultRpc: true,
      missing: [...SERVER_ENV_KEYS],
    });
  });

  it("is ok when everything is configured, and never echoes secret values", () => {
    const health = checkEnvHealth(FULL_ENV);

    expect(health.status).toBe("ok");
    expect(health.usingDefaultRpc).toBe(false);
    expect(health.missing).toEqual([]);
    expect(JSON.stringify(health)).not.toContain("agent-key");
    expect(JSON.stringify(health)).not.toContain("openai-key");
    expect(JSON.stringify(health)).not.toContain("anthropic-key");
    expect(JSON.stringify(health)).not.toContain("upstash-token");
  });
});

describe(".env.example", () => {
  it("documents every variable the app reads", () => {
    const path = fileURLToPath(new URL("../../.env.example", import.meta.url));
    const documented = readFileSync(path, "utf8")
      .split("\n")
      .filter((line) => line.trim() !== "" && !line.trim().startsWith("#"))
      .map((line) => line.split("=")[0].trim());

    expect(documented.sort()).toEqual([...ENV_KEYS].sort());
  });
});

describe("logger", () => {
  it("formats entries as JSON with an ISO timestamp, level and message", () => {
    const now = new Date("2026-11-28T12:00:00.000Z");
    const entry = JSON.parse(formatLogEntry("warn", "risk rising", { score: 61 }, now));

    expect(entry).toEqual({
      timestamp: "2026-11-28T12:00:00.000Z",
      level: "warn",
      message: "risk rising",
      context: { score: 61 },
    });
  });

  it("serializes errors and bigints in context instead of dropping them", () => {
    const entry = JSON.parse(
      formatLogEntry("error", "tx failed", { cause: new Error("boom"), lamports: BigInt(5) }),
    );

    expect(entry.context.cause.message).toBe("boom");
    expect(entry.context.lamports).toBe("5");
  });

  it("routes each level to the matching console method", () => {
    const spies = {
      info: vi.spyOn(console, "info").mockImplementation(() => {}),
      warn: vi.spyOn(console, "warn").mockImplementation(() => {}),
      error: vi.spyOn(console, "error").mockImplementation(() => {}),
    };

    logger.info("a");
    logger.warn("b");
    logger.error("c");

    for (const level of ["info", "warn", "error"] as const) {
      expect(spies[level]).toHaveBeenCalledTimes(1);
      expect(JSON.parse(spies[level].mock.calls[0][0] as string).level).toBe(level);
    }

    vi.restoreAllMocks();
  });
});
