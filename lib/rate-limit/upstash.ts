import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import type { RawRateLimiter, RateLimitParams } from "./types";

export function createUpstashRateLimiter(
  url: string,
  token: string,
): RawRateLimiter {
  const redis = new Redis({ url, token });
  const limiters = new Map<string, Ratelimit>();

  function limiterFor(params: RateLimitParams): Ratelimit {
    const cacheKey = `${params.namespace}:${params.limit}:${params.windowSeconds}`;
    let limiter = limiters.get(cacheKey);
    if (!limiter) {
      limiter = new Ratelimit({
        redis,
        prefix: `rl:${params.namespace}`,
        // fixedWindow expects a `${number} s` literal, not plain `string`.
        limiter: Ratelimit.fixedWindow(
          params.limit,
          `${params.windowSeconds} s` as `${number} s`,
        ),
      });
      limiters.set(cacheKey, limiter);
    }
    return limiter;
  }

  return {
    async check(params) {
      const { success } = await limiterFor(params).limit(params.identifier);
      return { success };
    },
  };
}
