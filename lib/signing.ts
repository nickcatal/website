// The signed payload — not the request body — is the source of truth; the browser is never trusted to supply a prompt.
import { createHmac, timingSafeEqual } from "crypto";
import { z } from "zod";
import { getEnv } from "./env";

const EXPIRATION_MS = 15 * 60 * 1000; // 15 minutes

const PayloadSchema = z.object({
  prompt: z.string(),
  exp: z.number(),
});
type Payload = z.infer<typeof PayloadSchema>;

export type VerifyResult =
  | { ok: true; prompt: string }
  | { ok: false; reason: "malformed" | "bad_signature" | "expired" };

function hmac(body: Buffer): Buffer {
  return createHmac("sha256", getEnv().signingSecret).update(body).digest();
}

export function signPrompt(prompt: string, now: number = Date.now()): string {
  const payload: Payload = { prompt, exp: now + EXPIRATION_MS };
  const body = Buffer.from(JSON.stringify(payload), "utf8");
  const signature = hmac(body);
  return `${body.toString("base64url")}.${signature.toString("base64url")}`;
}

export function verifyToken(token: string, now: number = Date.now()): VerifyResult {
  if (typeof token !== "string") return { ok: false, reason: "malformed" };

  const parts = token.split(".");
  if (parts.length !== 2) return { ok: false, reason: "malformed" };

  const [bodyPart, signaturePart] = parts;
  let body: Buffer;
  let provided: Buffer;
  try {
    body = Buffer.from(bodyPart, "base64url");
    provided = Buffer.from(signaturePart, "base64url");
  } catch {
    return { ok: false, reason: "malformed" };
  }

  const expected = hmac(body);
  // Compare lengths first; timingSafeEqual throws on length mismatch.
  if (
    provided.length !== expected.length ||
    !timingSafeEqual(provided, expected)
  ) {
    return { ok: false, reason: "bad_signature" };
  }

  let json: unknown;
  try {
    json = JSON.parse(body.toString("utf8"));
  } catch {
    return { ok: false, reason: "malformed" };
  }
  const payload = PayloadSchema.safeParse(json);
  if (!payload.success) return { ok: false, reason: "malformed" };

  if (now > payload.data.exp) return { ok: false, reason: "expired" };

  return { ok: true, prompt: payload.data.prompt };
}
