# CLAUDE.md

This project's conventions live in **[AGENTS.md](AGENTS.md)** — read it first.
It's the single source of truth for commands, architecture, and the hard rules
(content lives in `lib/bio.ts`; never trust client prompts; Structured Outputs
only; all Redis access goes through `lib/cache/` and `lib/rate-limit/`; no extra
AI frameworks).

A few Claude-specific notes:

- `docs/superpowers/` contains local planning/spec docs and is gitignored. Don't
  rely on it being present, and don't commit it.
- Before claiming work is done, actually run `npm run lint`, `npm run typecheck`,
  and `npm test` and confirm they pass.
- This is a deliberately small personal site. Resist scope creep — a change that
  adds a framework, a provider, or a new "platform" feature is almost certainly
  wrong here.
