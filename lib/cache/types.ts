// Fails open: on any backend error, get() returns null (a miss) and set() is a no-op.
export interface CacheStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
}
