/**
 * Returns a same-site path to redirect to after sign-in, or the fallback.
 * Blocks open redirects such as "//evil.example", "https://evil.example" and "/\\evil".
 */
export function safeNextPath(next: string | null | undefined, fallback = "/dashboard"): string {
  if (!next || typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f]/.test(next)) return fallback;
  try {
    const url = new URL(next, "http://n.invalid");
    if (url.origin !== "http://n.invalid") return fallback;
    return url.pathname + url.search;
  } catch {
    return fallback;
  }
}
