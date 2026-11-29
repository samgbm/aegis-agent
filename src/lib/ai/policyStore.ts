import { getRedis } from "@/lib/redis";
import { logger } from "@/lib/logger";
import { GuardianPolicySchema, normalizeGuardianPolicy, type GuardianPolicy } from "./schemas";

const POLICY_KEY = "aegis:guardian-policy";

let memoryPolicy: GuardianPolicy | undefined;

function coerce(raw: unknown): unknown {
  if (typeof raw !== "string") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

export async function saveGuardianPolicy(policy: GuardianPolicy): Promise<"redis" | "memory"> {
  const parsed = normalizeGuardianPolicy(GuardianPolicySchema.parse(policy));
  memoryPolicy = parsed;
  const redis = getRedis();
  if (!redis) return "memory";

  try {
    await redis.set(POLICY_KEY, parsed);
    return "redis";
  } catch (error) {
    logger.warn("policy redis write failed; using process memory", { error });
    return "memory";
  }
}

export async function loadGuardianPolicy(): Promise<GuardianPolicy | null> {
  const redis = getRedis();
  if (!redis) return memoryPolicy ?? null;

  try {
    const raw = await redis.get<unknown>(POLICY_KEY);
    if (raw == null) return memoryPolicy ?? null;
    const parsed = GuardianPolicySchema.safeParse(coerce(raw));
    if (!parsed.success) {
      logger.warn("stored guardian policy failed validation");
      return memoryPolicy ?? null;
    }
    memoryPolicy = normalizeGuardianPolicy(parsed.data);
    return memoryPolicy;
  } catch (error) {
    logger.warn("policy redis read failed; using process memory", { error });
    return memoryPolicy ?? null;
  }
}
