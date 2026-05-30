import Redis from "ioredis";
import type { CacheStore } from "./types";

export function createLocalCache(url: string): CacheStore {
  const redis = new Redis(url, {
    maxRetriesPerRequest: 1,
    lazyConnect: true,
    enableOfflineQueue: false,
  });

  let warned = false;
  redis.on("error", (err: unknown) => {
    if (!warned) {
      warned = true;
      console.warn(
        `WARNING: cache Redis error (caching disabled until it recovers): ${
          (err as Error).message
        }`,
      );
    }
  });

  return {
    async get(key) {
      try {
        return await redis.get(key);
      } catch {
        return null;
      }
    },
    async set(key, value, ttlSeconds) {
      try {
        await redis.set(key, value, "EX", ttlSeconds);
      } catch {}
    },
  };
}
