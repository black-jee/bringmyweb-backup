// Dedicated secret for keyed hashing of client identifiers in public endpoint rate limits.
// Never derive this value from a public URL, project key, or service-role credential.
export function getRateLimitPepper(): string | null {
  const value = Deno.env.get("RATE_LIMIT_PEPPER")?.trim();
  if (!value || value.length < 32) return null;
  return value;
}

export async function hashRateLimitIdentifier(identifier: string, pepper: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pepper),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(identifier));
  return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
