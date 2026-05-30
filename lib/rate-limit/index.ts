// Failure policy: fails CLOSED in production (deny on backend error); degrades to allow-with-warning in development.
import { getEnv } from "../env";
import type { RawRateLimiter, RateLimitParams } from "./types";
import { createLocalRateLimiter } from "./local";
import { createUpstashRateLimiter } from "./upstash";

export type { RateLimitParams } from "./types";

export interface RateLimitOutcome {
  allowed: boolean;
  /** Set when `allowed` is false. */
  reason?: "rate_limited" | "unavailable";
}

let limiter: RawRateLimiter | null = null;
let resolved = false;
let warnedDisabled = false;

function getLimiter(): RawRateLimiter | null {
  if (resolved) return limiter;
  resolved = true;

  const { redis } = getEnv();
  if (redis.kind === "local") {
    limiter = createLocalRateLimiter(redis.url);
  } else if (redis.kind === "upstash") {
    limiter = createUpstashRateLimiter(redis.url, redis.token);
  } else {
    limiter = null;
  }
  return limiter;
}

function warnDisabledOnce(): void {
  if (!warnedDisabled) {
    warnedDisabled = true;
    console.warn("WARNING: Redis unavailable. Rate limiting disabled.");
  }
}

export async function enforceRateLimit(
  params: RateLimitParams,
): Promise<RateLimitOutcome> {
  const active = getLimiter();

  if (!active) {
    warnDisabledOnce();
    return { allowed: true };
  }

  try {
    const { success } = await active.check(params);
    return success ? { allowed: true } : { allowed: false, reason: "rate_limited" };
  } catch (err) {
    if (getEnv().isProduction) {
      console.error("Rate limiter error (failing closed):", err);
      return { allowed: false, reason: "unavailable" };
    }
    warnDisabledOnce();
    return { allowed: true };
  }
}
