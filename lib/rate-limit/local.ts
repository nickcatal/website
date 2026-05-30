import Redis from "ioredis";
import type { RawRateLimiter } from "./types";

export function createLocalRateLimiter(url: string): RawRateLimiter {
  const redis = new Redis(url, {
    maxRetriesPerRequest: 1,
    lazyConnect: true,
    enableOfflineQueue: false,
  });
  // Prevent unhandled 'error' events from crashing the process; the thrown
  // error from a command is what drives the failure policy.
  redis.on("error", () => {});

  return {
    async check({ namespace, identifier, limit, windowSeconds }) {
      const bucket = Math.floor(Date.now() / (windowSeconds * 1000));
      const key = `rl:${namespace}:${identifier}:${bucket}`;
      const count = await redis.incr(key);
      if (count === 1) {
        await redis.expire(key, windowSeconds);
      }
      return { success: count <= limit };
    },
  };
}
