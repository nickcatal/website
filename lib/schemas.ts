import { z } from "zod";

export const SuggestionResponseSchema = z.object({
  suggestions: z.array(
    z.object({
      title: z.string(),
      prompt: z.string(),
    }),
  ),
});
type SuggestionResponse = z.infer<typeof SuggestionResponseSchema>;
export type Suggestion = SuggestionResponse["suggestions"][number];

export const RewriteResponseSchema = z.object({
  rewrittenBio: z.string(),
});

// Untrusted and analytics-only — trimmed and length-bounded.
export const DistinctIdSchema = z.string().trim().max(200).optional();

export const RewriteRequestSchema = z.object({
  prompt: z.string().min(1).max(2000),
  token: z.string().min(1).max(4096),
  distinctId: DistinctIdSchema,
});
export type RewriteRequest = z.infer<typeof RewriteRequestSchema>;
