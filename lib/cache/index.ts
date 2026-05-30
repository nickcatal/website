import { getEnv } from "../env";
import type { CacheStore } from "./types";
import { createLocalCache } from "./local";
import { createUpstashCache } from "./upstash";

export type { CacheStore } from "./types";

function createNoopCache(): CacheStore {
  return {
    async get() {
      return null;
    },
    async set() {},
  };
}

let store: CacheStore | null = null;

export function getCache(): CacheStore {
  if (store) return store;

  const { redis } = getEnv();
  switch (redis.kind) {
    case "local":
      store = createLocalCache(redis.url);
      break;
    case "upstash":
      store = createUpstashCache(redis.url, redis.token);
      break;
    case "none":
      store = createNoopCache();
      break;
  }
  return store;
}
