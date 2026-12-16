/**
 * Simple shared-password gate for the whole site.
 *
 * Set SITE_PASSWORD in Vercel to turn it on; leave it unset and the site stays open.
 * After the right password, the browser keeps a cookie for 30 days. The cookie holds a hash
 * of the password, never the password, so changing SITE_PASSWORD signs everyone out.
 */
export const AUTH_COOKIE = "ltcphs_auth";
export const AUTH_DAYS = 30;

export const sitePassword = () => process.env.SITE_PASSWORD || "";

export async function tokenFor(password: string): Promise<string> {
  const data = new TextEncoder().encode(`ltcphs-site:${password}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Constant-time comparison so the check doesn't leak how much of a guess was right. */
export function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Only allow redirects back to a path on this site. */
export function safeNext(next: string | null | undefined): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}
