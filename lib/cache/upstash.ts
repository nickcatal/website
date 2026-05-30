import { Redis } from "@upstash/redis";
import type { CacheStore } from "./types";

export function createUpstashCache(url: string, token: string): CacheStore {
  const redis = new Redis({ url, token });

  return {
    async get(key) {
      try {
        const value = await redis.get<string>(key);
        return value ?? null;
      } catch (err) {
        console.warn(
          `WARNING: cache read failed (treating as miss): ${
            (err as Error).message
          }`,
        );
        return null;
      }
    },
    async set(key, value, ttlSeconds) {
      try {
        await redis.set(key, value, { ex: ttlSeconds });
      } catch {}
    },
  };
}
