import "server-only";

import crypto from "node:crypto";

/**
 * Vapi exposes two webhook auth styles. Most setups use the shared-secret
 * header (configured via "Custom Credentials" in the dashboard); a smaller
 * subset use HMAC-SHA256 of the raw body. This verifier accepts either.
 *
 * If your dashboard is configured one way and you want to harden, drop
 * the other branch.
 */
export function verifyVapiSignature(
  rawBody: string,
  headers: Headers,
  secret: string,
): boolean {
  // Shared secret in header — Vapi forwards whatever custom header you
  // configure. We accept x-vapi-secret or a Bearer authorization header.
  const headerSecret =
    headers.get("x-vapi-secret") ??
    headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    null;

  if (headerSecret) {
    return constantTimeEqual(headerSecret, secret);
  }

  // HMAC-SHA256 of the raw body, hex-encoded, in x-vapi-signature.
  const signature = headers.get("x-vapi-signature");
  if (signature) {
    const expected = crypto
      .createHmac("sha256", secret)
      .update(rawBody)
      .digest("hex");
    return constantTimeEqual(signature, expected);
  }

  return false;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
}
