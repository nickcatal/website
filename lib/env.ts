// Lenient in dev (fallback signing secret, optional Redis); strict in prod (fails fast on missing config).
import { z } from "zod";

const DEV_FALLBACK_SIGNING_SECRET =
  "dev-only-insecure-bio-signing-secret-change-me";

const rawSchema = z.object({
  NODE_ENV: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  BIO_SIGNING_SECRET: z.string().optional(),
  USE_LOCAL_REDIS: z.string().optional(),
  REDIS_URL: z.string().optional(),
  KV_REST_API_URL: z.string().optional(),
  KV_REST_API_TOKEN: z.string().optional(),
});

export type RedisConfig =
  | { kind: "local"; url: string }
  | { kind: "upstash"; url: string; token: string }
  | { kind: "none" };

export interface AppEnv {
  isProduction: boolean;
  openaiApiKey: string;
  signingSecret: string;
  redis: RedisConfig;
}

let cached: AppEnv | null = null;

function truthy(value: string | undefined): boolean {
  return value === "true" || value === "1";
}

function resolveRedis(
  env: z.infer<typeof rawSchema>,
  isProduction: boolean,
  errors: string[],
): RedisConfig {
  if (truthy(env.USE_LOCAL_REDIS)) {
    return { kind: "local", url: env.REDIS_URL || "redis://localhost:6379" };
  }
  if (env.KV_REST_API_URL && env.KV_REST_API_TOKEN) {
    return {
      kind: "upstash",
      url: env.KV_REST_API_URL,
      token: env.KV_REST_API_TOKEN,
    };
  }
  if (isProduction) {
    errors.push(
      "Redis is not configured. Set KV_REST_API_URL and KV_REST_API_TOKEN " +
        "(or USE_LOCAL_REDIS=true with REDIS_URL).",
    );
  }
  return { kind: "none" };
}

export function getEnv(): AppEnv {
  if (cached) return cached;

  const parsed = rawSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Invalid environment: ${parsed.error.message}`);
  }
  const env = parsed.data;
  const isProduction = env.NODE_ENV === "production";
  const errors: string[] = [];

  const openaiApiKey = env.OPENAI_API_KEY ?? "";
  if (!openaiApiKey && isProduction) {
    errors.push("OPENAI_API_KEY is required.");
  }

  let signingSecret = env.BIO_SIGNING_SECRET ?? "";
  if (!signingSecret) {
    if (isProduction) {
      errors.push("BIO_SIGNING_SECRET is required.");
    } else {
      signingSecret = DEV_FALLBACK_SIGNING_SECRET;
      if (env.NODE_ENV !== "test") {
        console.warn(
          "WARNING: BIO_SIGNING_SECRET is not set. Using an insecure " +
            "development fallback. Do not use this in production.",
        );
      }
    }
  }

  const redis = resolveRedis(env, isProduction, errors);

  if (errors.length > 0) {
    throw new Error(
      `Invalid production environment configuration:\n  - ${errors.join(
        "\n  - ",
      )}`,
    );
  }

  cached = { isProduction, openaiApiKey, signingSecret, redis };
  return cached;
}

export function __resetEnvForTests(): void {
  cached = null;
}
