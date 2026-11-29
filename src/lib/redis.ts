import { Redis } from "@upstash/redis";
import { parseEnv, type EnvSource } from "./env";
import { logger } from "./logger";

let cached: { url: string; token: string; client: Redis } | undefined;
let warned = false;

/** REST Redis client, or null when the Upstash env vars are unset. */
export function getRedis(source: EnvSource = process.env): Redis | null {
  const { upstashRedisRestUrl, upstashRedisRestToken } = parseEnv(source);
  if (!upstashRedisRestUrl || !upstashRedisRestToken) {
    if (!warned) {
      warned = true;
      logger.warn("upstash redis is not configured; payment replay and spend caps use process memory");
    }
    return null;
  }

  if (cached && cached.url === upstashRedisRestUrl && cached.token === upstashRedisRestToken) {
    return cached.client;
  }

  const client = new Redis({ url: upstashRedisRestUrl, token: upstashRedisRestToken });
  cached = { url: upstashRedisRestUrl, token: upstashRedisRestToken, client };
  return client;
}
