"use server";

import { createHash, randomUUID } from "crypto";
import { headers } from "next/headers";
import { after } from "next/server";
import { BIOGRAPHY_TEXT } from "@/lib/bio";
import { getCache } from "@/lib/cache";
import {
  generateSuggestions as generateSuggestionsAI,
  rewriteBio as rewriteBioAI,
  type AiCallContext,
} from "@/lib/openai";
import { getPostHogServer } from "@/lib/posthog";
import { enforceRateLimit } from "@/lib/rate-limit";
import {
  DistinctIdSchema,
  RewriteRequestSchema,
  type RewriteRequest,
} from "@/lib/schemas";
import { signPrompt, verifyToken } from "@/lib/signing";
import type {
  GenerateSuggestionsResult,
  RewriteResult,
  SuggestionDTO,
} from "@/lib/dto";

const REWRITE_CACHE_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

const SUGGEST_LIMIT = 5;
const REWRITE_LIMIT = 25;
const DAY_SECONDS = 60 * 60 * 24;

const MESSAGES = {
  rateLimited: "Looks like you've had enough fun for today. Try again tomorrow.",
  busy: "We're a bit overloaded right now. Please try again in a moment.",
  generic: "Something went sideways on our end. Please try again in a moment.",
  badToken:
    "We couldn't verify that suggestion. Generate fresh ideas and try again.",
  expired:
    "That suggestion expired. Generate fresh ideas and pick one within 15 minutes.",
} as const;

function analyticsContext(distinctId?: string): AiCallContext {
  const parsed = DistinctIdSchema.safeParse(distinctId);
  const id = parsed.success ? parsed.data : undefined;
  return { distinctId: id || randomUUID(), traceId: randomUUID() };
}

function flushAnalytics(): void {
  const posthog = getPostHogServer();
  if (!posthog) return;
  after(async () => {
    try {
      await posthog.flush();
    } catch {
      // best-effort
    }
  });
}

async function getClientIp(): Promise<string> {
  // x-real-ip is set by Vercel's proxy and not client-forgeable, so the rate limit can't be dodged by rotating it.
  return (await headers()).get("x-real-ip") ?? "127.0.0.1";
}

function rewriteCacheKey(biography: string, prompt: string): string {
  const digest = createHash("sha256")
    .update(biography)
    .update("\u0000")
    .update(prompt)
    .digest("hex");
  return `rewrite:v1:${digest}`;
}

export async function generateSuggestions(
  distinctId?: string,
): Promise<GenerateSuggestionsResult> {
  try {
    const ip = await getClientIp();
    const outcome = await enforceRateLimit({
      namespace: "suggest",
      identifier: ip,
      limit: SUGGEST_LIMIT,
      windowSeconds: DAY_SECONDS,
    });
    if (!outcome.allowed) {
      return {
        ok: false,
        error:
          outcome.reason === "unavailable"
            ? MESSAGES.busy
            : MESSAGES.rateLimited,
      };
    }

    const suggestions = await generateSuggestionsAI(analyticsContext(distinctId));
    const dto: SuggestionDTO[] = suggestions.map((s) => ({
      title: s.title,
      prompt: s.prompt,
      token: signPrompt(s.prompt),
    }));
    return { ok: true, suggestions: dto };
  } catch (err) {
    console.error("generateSuggestions failed:", err);
    return { ok: false, error: MESSAGES.generic };
  } finally {
    flushAnalytics();
  }
}

export async function rewriteBio(input: RewriteRequest): Promise<RewriteResult> {
  try {
    const parsed = RewriteRequestSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: MESSAGES.badToken };
    }
    const { prompt, token, distinctId } = parsed.data;

    // Verify signature, expiry, and that the prompt matches the signed payload.
    const verified = verifyToken(token);
    if (!verified.ok) {
      return {
        ok: false,
        error:
          verified.reason === "expired" ? MESSAGES.expired : MESSAGES.badToken,
      };
    }
    if (verified.prompt !== prompt) {
      return { ok: false, error: MESSAGES.badToken };
    }
    const verifiedPrompt = verified.prompt;

    const ip = await getClientIp();
    const outcome = await enforceRateLimit({
      namespace: "rewrite",
      identifier: ip,
      limit: REWRITE_LIMIT,
      windowSeconds: DAY_SECONDS,
    });
    if (!outcome.allowed) {
      return {
        ok: false,
        error:
          outcome.reason === "unavailable"
            ? MESSAGES.busy
            : MESSAGES.rateLimited,
      };
    }

    const cache = getCache();
    const key = rewriteCacheKey(BIOGRAPHY_TEXT, verifiedPrompt);
    const cached = await cache.get(key);
    if (cached) {
      return { ok: true, rewrittenBio: cached };
    }

    const rewrittenBio = await rewriteBioAI(
      verifiedPrompt,
      BIOGRAPHY_TEXT,
      analyticsContext(distinctId),
    );
    await cache.set(key, rewrittenBio, REWRITE_CACHE_TTL_SECONDS);
    return { ok: true, rewrittenBio };
  } catch (err) {
    console.error("rewriteBio failed:", err);
    return { ok: false, error: MESSAGES.generic };
  } finally {
    flushAnalytics();
  }
}
