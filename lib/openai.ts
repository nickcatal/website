import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { getEnv } from "./env";
import { captureAiGeneration } from "./posthog";
import {
  RewriteResponseSchema,
  SuggestionResponseSchema,
  type Suggestion,
} from "./schemas";

export interface AiCallContext {
  distinctId: string;
  traceId: string;
}

function reportGeneration(params: {
  ctx: AiCallContext;
  modelId: string;
  input: unknown;
  outputContent: string;
  usage?: { input_tokens?: number; output_tokens?: number } | null;
  startedAt: number;
  feature: string;
  isError?: boolean;
}): void {
  captureAiGeneration({
    distinctId: params.ctx.distinctId,
    traceId: params.ctx.traceId,
    model: params.modelId,
    input: params.input,
    outputChoices: [{ role: "assistant", content: params.outputContent }],
    inputTokens: params.usage?.input_tokens,
    outputTokens: params.usage?.output_tokens,
    latencySeconds: (Date.now() - params.startedAt) / 1000,
    feature: params.feature,
    isError: params.isError,
  });
}

let client: OpenAI | null = null;

function getClient(): OpenAI {
  if (!client) {
    client = new OpenAI({ apiKey: getEnv().openaiApiKey });
  }
  return client;
}

function model(): string {
  return process.env.OPENAI_MODEL?.trim() || "gpt-5-nano";
}

// Creative tasks, not reasoning problems — pin "minimal" effort to avoid ~12s think time.
const REASONING_EFFORT = "minimal" as const;

const SUGGESTIONS_MAX_TOKENS = 1500;
const REWRITE_MAX_TOKENS = 2000;

const SUGGESTION_SYSTEM_PROMPT = `You are generating funny biography rewrite concepts for a personal portfolio website.

Generate exactly five concepts.

Each concept should contain:

title: A short, clickable label.
prompt: An instruction describing how the biography should be rewritten.

Requirements:
- funny
- whimsical
- surprising
- creative
- family friendly
- non-offensive
- highly clickable

Avoid:
- politics
- religion
- sexual content
- celebrities
- copyrighted characters
- current events
- offensive stereotypes

Examples:
title: Fantasy Wizard CTO
prompt: Rewrite this biography as a fantasy wizard describing their career achievements.

title: Suspicious Pigeon Expert
prompt: Rewrite this biography as someone who has devoted their life to investigating pigeons.

Return exactly five unique concepts. Make them fresh and varied — surprise me with new ideas each time.`;

const REWRITE_SYSTEM_PROMPT = `You are a wildly inventive writer reimagining a professional biography as a short, playful piece of character writing.

Go big. You have full creative license over voice, tone, structure, format, vocabulary, metaphor, pacing, and imagery — transform the biography as dramatically as the requested concept demands. Reinvent it from the ground up, rearrange it, and lean all the way into the bit. A light "now in a funny accent" rewrite is a failure; the result should feel boldly, delightfully different from the original.

The one hard rule: keep the real biographical thread alive and recognizable underneath the costume. The major beats of the original — the arc of the career, the kinds of work and the places, the through-line from one role to the next, and the personal details (relationships, pets, city, interests) — must still be discernible, just translated into the new persona. Take each real beat and exaggerate, embellish, and re-costume it freely.

Do NOT quietly drop the real beats, and do NOT swap in a different person's life or invent contradictory hard facts (fake famous employers, real-sounding awards, a different city or family) presented as literally true. Dressing up the real facts in the persona's language is encouraged; replacing them is not.

Keep it tasteful and family-friendly. Punchy is good — roughly the length of the original or a touch shorter.

Return only the rewritten biography.`;

export async function generateSuggestions(
  ctx: AiCallContext,
): Promise<Suggestion[]> {
  const modelId = model();
  const input = [
    { role: "system" as const, content: SUGGESTION_SYSTEM_PROMPT },
    {
      role: "user" as const,
      content:
        "Generate five fresh, original concepts now. Make them different from the examples and from each other.",
    },
  ];
  const startedAt = Date.now();

  let response;
  try {
    response = await getClient().responses.parse({
      model: modelId,
      input,
      reasoning: { effort: REASONING_EFFORT },
      max_output_tokens: SUGGESTIONS_MAX_TOKENS,
      text: { format: zodTextFormat(SuggestionResponseSchema, "suggestions") },
    });
  } catch (err) {
    reportGeneration({
      ctx,
      modelId,
      input,
      outputContent: (err as Error).message,
      startedAt,
      feature: "bio-suggestions",
      isError: true,
    });
    throw err;
  }

  const parsed = response.output_parsed;
  if (!parsed) {
    reportGeneration({
      ctx,
      modelId,
      input,
      outputContent: "",
      usage: response.usage,
      startedAt,
      feature: "bio-suggestions",
      isError: true,
    });
    throw new Error("Suggestion generation returned no structured output.");
  }

  // Schema doesn't constrain array length, so cap to five in code.
  const suggestions = parsed.suggestions.slice(0, 5);
  if (suggestions.length === 0) {
    reportGeneration({
      ctx,
      modelId,
      input,
      outputContent: "",
      usage: response.usage,
      startedAt,
      feature: "bio-suggestions",
      isError: true,
    });
    throw new Error("Suggestion generation returned no suggestions.");
  }
  reportGeneration({
    ctx,
    modelId,
    input,
    outputContent: JSON.stringify(suggestions),
    usage: response.usage,
    startedAt,
    feature: "bio-suggestions",
  });
  return suggestions;
}

export async function rewriteBio(
  verifiedPrompt: string,
  biography: string,
  ctx: AiCallContext,
): Promise<string> {
  const modelId = model();
  const input = [
    { role: "system" as const, content: REWRITE_SYSTEM_PROMPT },
    {
      role: "user" as const,
      content: `Transformation:\n\n${verifiedPrompt}\n\nBiography:\n\n${biography}`,
    },
  ];
  const startedAt = Date.now();

  let response;
  try {
    response = await getClient().responses.parse({
      model: modelId,
      input,
      reasoning: { effort: REASONING_EFFORT },
      max_output_tokens: REWRITE_MAX_TOKENS,
      text: { format: zodTextFormat(RewriteResponseSchema, "rewrite") },
    });
  } catch (err) {
    reportGeneration({
      ctx,
      modelId,
      input,
      outputContent: (err as Error).message,
      startedAt,
      feature: "bio-rewrite",
      isError: true,
    });
    throw err;
  }

  const parsed = response.output_parsed;
  if (!parsed) {
    reportGeneration({
      ctx,
      modelId,
      input,
      outputContent: "",
      usage: response.usage,
      startedAt,
      feature: "bio-rewrite",
      isError: true,
    });
    throw new Error("Rewrite generation returned no structured output.");
  }

  reportGeneration({
    ctx,
    modelId,
    input,
    outputContent: parsed.rewrittenBio,
    usage: response.usage,
    startedAt,
    feature: "bio-rewrite",
  });
  return parsed.rewrittenBio;
}
