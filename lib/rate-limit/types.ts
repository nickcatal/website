export interface RateLimitParams {
  namespace: string;
  identifier: string;
  limit: number;
  windowSeconds: number;
}

export interface RawRateLimiter {
  check(params: RateLimitParams): Promise<{ success: boolean }>;
}
