import { PostHog } from "posthog-node";

let client: PostHog | null = null;
let resolved = false;

export function getPostHogServer(): PostHog | null {
  if (resolved) return client;
  resolved = true;

  const key = process.env.POSTHOG_TOKEN;
  if (!key) return null;

  client = new PostHog(key, {
    host: process.env.POSTHOG_HOST || "https://us.i.posthog.com",
    flushAt: 1,
    flushInterval: 0,
  });
  return client;
}

export interface AiGenerationEvent {
  distinctId: string;
  traceId: string;
  model: string;
  input: unknown;
  outputChoices: unknown;
  inputTokens?: number;
  outputTokens?: number;
  latencySeconds: number;
  feature: string;
  isError?: boolean;
  httpStatus?: number;
}

export function captureAiGeneration(event: AiGenerationEvent): void {
  const posthog = getPostHogServer();
  if (!posthog) return;

  try {
    posthog.capture({
      distinctId: event.distinctId,
      event: "$ai_generation",
      properties: {
        $ai_trace_id: event.traceId,
        $ai_model: event.model,
        $ai_provider: "openai",
        $ai_input: event.input,
        $ai_output_choices: event.outputChoices,
        $ai_input_tokens: event.inputTokens ?? 0,
        $ai_output_tokens: event.outputTokens ?? 0,
        $ai_latency: event.latencySeconds,
        // Derive from isError so failures don't falsely report a 200.
        $ai_http_status: event.httpStatus ?? (event.isError ? 500 : 200),
        $ai_base_url: "https://api.openai.com/v1",
        $ai_is_error: event.isError ?? false,
        feature: event.feature,
      },
    });
  } catch (err) {
    console.warn(
      `PostHog $ai_generation capture failed: ${(err as Error).message}`,
    );
  }
}
