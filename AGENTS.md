# AGENTS.md

Conventions for working in this repo — for humans and AI assistants alike. This
is the canonical guide; `CLAUDE.md` points here.

## What this is

A personal portfolio site (Next.js 16, App Router, TypeScript, Tailwind v4) with
one feature: an AI that rewrites the biography in funny voices. It is **not** a
SaaS product, chatbot, or AI playground. Keep it small, cheap, and tasteful.
When in doubt, do less.

## Commands

```bash
npm run dev        # dev server
npm run build      # production build
npm run lint       # ESLint
npm run typecheck  # tsc --noEmit
npm test           # Jest
docker compose up -d   # local Redis on :6379
```

Before opening a PR, make sure `lint`, `typecheck`, and `test` pass — CI runs all
three on `main` and on PRs.

## Hard rules

1. **`lib/bio.ts` is the single source of truth for content.** The biography,
   profile, links, and analytics ID live there. Never hard-code that copy
   anywhere else, and never duplicate the bio text — the homepage and the AI
   feature both read from this module.

2. **Never trust client input for prompts.** The browser may display a rewrite
   prompt but must never be able to submit an arbitrary one. Every prompt is
   signed (HMAC-SHA256, `lib/signing.ts`) when generated and re-verified before
   any rewrite runs. The signed payload — not the request body — is
   authoritative. Don't add a code path that rewrites from an unsigned prompt.

3. **Structured Outputs only.** AI responses come back through OpenAI Structured
   Outputs with Zod schemas (`zodTextFormat`, see `lib/schemas.ts` and
   `lib/openai.ts`). Do not hand-parse model JSON.

4. **Don't scatter Redis code.** All cache access goes through `getCache()`
   (`lib/cache/`) and all rate limiting through `enforceRateLimit()`
   (`lib/rate-limit/`). No `ioredis` or `@upstash/*` imports outside those two
   folders. The environment picks the implementation.

5. **No extra AI infrastructure.** Use the OpenAI SDK directly. Do **not** add
   the Vercel AI SDK, LangChain, other orchestration frameworks, or additional
   model providers. (This is also why LLM analytics use `posthog-node` directly
   rather than `@posthog/ai`, which hard-depends on LangChain et al.)

6. **Env: lenient in dev, strict in prod.** `lib/env.ts` allows a fallback
   signing secret and optional Redis in development; in production it throws on
   missing required config. Add new required variables to both `lib/env.ts` and
   `.env.example`.

7. **Analytics are optional and gated on `POSTHOG_TOKEN`.** Both web analytics
   and the server-side `$ai_generation` capture must stay a complete no-op when
   the token is unset (local dev). Browser events go through the first-party
   `/ingest` proxy; server events flush via `next/server`'s `after()` so they
   never add request latency. PostHog access lives in `lib/posthog.ts` and the
   `components/posthog-*` files — keep it there.

## Failure behavior (don't regress this)

- **Caching fails open** — a Redis error is treated as a cache miss. Caching is
  an optimization, never a guarantee.
- **Rate limiting fails closed in production** — if the limiter errors, deny
  (`reason: "unavailable"`, surfaced as a friendly "overloaded" message). It
  must never silently disable protection. In development it degrades to "allow
  with a warning."
- **Server actions never leak internals** — they catch everything and return a
  typed `{ ok: false, error }` with a friendly message. No stack traces to the
  client.

## Style

- Match the existing visual tone; this is a faithful port of the original static
  site, not a redesign. Don't add marketing copy.
- Keep modules small and single-purpose. Within `lib/`, prefer relative imports;
  in `app/` and `components/`, use the `@/` alias.
- Family-friendly, non-offensive AI output is a product requirement — the
  suggestion system prompt enforces it. Keep those guardrails intact.

## Local planning docs

`docs/superpowers/` holds local design/planning notes and is gitignored — it is
not part of the published project.
