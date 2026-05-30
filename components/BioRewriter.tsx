"use client";

import { useId, useState } from "react";
import dynamic from "next/dynamic";
import { usePostHog } from "posthog-js/react/slim";
import { generateSuggestions, rewriteBio } from "@/app/actions";
import type { SuggestionDTO } from "@/lib/dto";

const Markdown = dynamic(() => import("@/components/markdown"), { ssr: false });

interface RewrittenResult {
  title: string;
  bio: string;
}

export function BioRewriter() {
  const [suggestions, setSuggestions] = useState<SuggestionDTO[] | null>(null);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [rewritingPrompt, setRewritingPrompt] = useState<string | null>(null);
  const [result, setResult] = useState<RewrittenResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const posthog = usePostHog();
  const headingId = useId();
  const statusId = useId();
  const resultId = useId();

  const busy = loadingSuggestions || rewritingPrompt !== null;

  async function handleGenerate() {
    setLoadingSuggestions(true);
    setError(null);
    posthog?.capture("bio_fun_versions_requested");
    try {
      const res = await generateSuggestions(posthog?.get_distinct_id?.());
      if (res.ok) {
        setSuggestions(res.suggestions);
      } else {
        setError(res.error);
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoadingSuggestions(false);
    }
  }

  async function handlePick(suggestion: SuggestionDTO) {
    setRewritingPrompt(suggestion.prompt);
    setError(null);
    posthog?.capture("bio_rewrite_selected", { title: suggestion.title });
    try {
      const res = await rewriteBio({
        prompt: suggestion.prompt,
        token: suggestion.token,
        distinctId: posthog?.get_distinct_id?.(),
      });
      if (res.ok) {
        setResult({ title: suggestion.title, bio: res.rewrittenBio });
      } else {
        setError(res.error);
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setRewritingPrompt(null);
    }
  }

  const statusMessage = loadingSuggestions
    ? "Dreaming up some fun versions…"
    : rewritingPrompt !== null
      ? "Rewriting the bio…"
      : "";

  return (
    <section aria-labelledby={headingId} className="mt-6">
      <h2 id={headingId} className="sr-only">
        Reimagine this biography
      </h2>

      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-2">
        <button
          type="button"
          onClick={handleGenerate}
          disabled={busy}
          aria-busy={loadingSuggestions}
          className="inline-flex items-center gap-2 rounded-full bg-[var(--link)] px-4 py-2 text-[0.95em] font-medium text-white transition-colors duration-200 hover:bg-[var(--link-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--link)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loadingSuggestions && <Spinner />}
          {suggestions ? "Shuffle new ideas" : "Generate fun versions"}
        </button>
        <span className="text-[0.9em] text-[#7a7264]">
          Same facts, a sillier voice — the original stays put.
        </span>
      </div>

      <p id={statusId} role="status" aria-live="polite" className="sr-only">
        {statusMessage}
      </p>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-[0.95em] text-red-800"
        >
          {error}
        </p>
      )}

      {suggestions && suggestions.length > 0 && (
        <div className="mt-6">
          <p className="mb-3 text-[0.9em] font-medium tracking-wide text-[var(--accent)] uppercase">
            Pick a vibe
          </p>
          <ul className="flex flex-wrap gap-2.5 p-0">
            {suggestions.map((suggestion) => {
              const isRewriting = rewritingPrompt === suggestion.prompt;
              return (
                <li key={suggestion.token} className="list-none">
                  <button
                    type="button"
                    onClick={() => handlePick(suggestion)}
                    disabled={busy}
                    aria-busy={isRewriting}
                    title={suggestion.prompt}
                    className="inline-flex items-center gap-2 rounded-full border border-[var(--link)] px-4 py-2 text-[0.95em] text-[var(--link)] transition-colors duration-200 hover:bg-[var(--link)] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--link)] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent disabled:hover:text-[var(--link)]"
                  >
                    {isRewriting && <Spinner />}
                    {suggestion.title}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {result && (
        <article
          aria-labelledby={resultId}
          className="mt-8 rounded-r-lg border-l-4 border-[var(--accent)] bg-[var(--accent-soft)] p-5"
        >
          <p
            id={resultId}
            className="mb-3 text-[0.85em] font-semibold tracking-wide text-[var(--accent)] uppercase"
          >
            An alternate telling · {result.title}
          </p>
          <div className="rewritten-bio text-[1.05em] leading-[1.8] text-[#333]">
            <Markdown>{result.bio}</Markdown>
          </div>
        </article>
      )}
    </section>
  );
}

function Spinner() {
  return (
    <svg
      className="h-4 w-4 animate-spin"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-90"
        fill="currentColor"
        d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
      />
    </svg>
  );
}
