import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE, sameText, sitePassword, tokenFor } from "@/lib/auth";

/** Sends visitors without the site password to /login (only when SITE_PASSWORD is set). */
export async function proxy(request: NextRequest) {
  const password = sitePassword();
  if (!password) return NextResponse.next();

  const cookie = request.cookies.get(AUTH_COOKIE)?.value ?? "";
  if (cookie && sameText(cookie, await tokenFor(password))) return NextResponse.next();

  const login = new URL("/login", request.url);
  const next = request.nextUrl.pathname + request.nextUrl.search;
  if (next !== "/") login.searchParams.set("next", next);
  return NextResponse.redirect(login);
}

// Everything except the login page and its endpoint, Next's own files, and the crest/icon.
export const config = {
  matcher: ["/((?!login|api/login|_next/static|_next/image|favicon.ico|ltcp-logo.png).*)"],
};
