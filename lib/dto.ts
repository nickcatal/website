export interface SuggestionDTO {
  title: string;
  prompt: string;
  token: string;
}

export type GenerateSuggestionsResult =
  | { ok: true; suggestions: SuggestionDTO[] }
  | { ok: false; error: string };

export type RewriteResult =
  | { ok: true; rewrittenBio: string }
  | { ok: false; error: string };
