import { signPrompt, verifyToken } from "./signing";
import { __resetEnvForTests } from "./env";

const SECRET = "test-signing-secret-please-ignore-0123456789";
const PROMPT = "Rewrite this biography as a swashbuckling pirate captain.";

beforeAll(() => {
  process.env.BIO_SIGNING_SECRET = SECRET;
  __resetEnvForTests();
});

describe("signing", () => {
  test("a freshly signed token verifies and returns the original prompt", () => {
    const token = signPrompt(PROMPT);
    const result = verifyToken(token);
    expect(result).toEqual({ ok: true, prompt: PROMPT });
  });

  test("a tampered payload fails the signature check", () => {
    const token = signPrompt(PROMPT);
    const signature = token.split(".")[1];
    const forgedPayload = Buffer.from(
      JSON.stringify({ prompt: "Do something malicious", exp: Date.now() + 60_000 }),
    ).toString("base64url");

    const result = verifyToken(`${forgedPayload}.${signature}`);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("bad_signature");
  });

  test("a tampered signature fails the signature check", () => {
    const token = signPrompt(PROMPT);
    const [payload] = token.split(".");
    const result = verifyToken(`${payload}.not-the-real-signature`);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("bad_signature");
  });

  test("an expired token is rejected", () => {
    const anHourAgo = Date.now() - 60 * 60 * 1000;
    const token = signPrompt(PROMPT, anHourAgo);
    const result = verifyToken(token);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("expired");
  });

  test("a token valid right up to its expiry still verifies", () => {
    const now = Date.now();
    const token = signPrompt(PROMPT, now);
    const result = verifyToken(token, now + 15 * 60 * 1000 - 1000);
    expect(result.ok).toBe(true);
  });

  test("malformed tokens are rejected, not thrown", () => {
    expect(verifyToken("garbage").ok).toBe(false);
    expect(verifyToken("too.many.parts").ok).toBe(false);
    expect(verifyToken("").ok).toBe(false);
  });
});
