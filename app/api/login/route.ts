import { NextResponse } from "next/server";
import { AUTH_COOKIE, AUTH_DAYS, safeNext, sameText, sitePassword, tokenFor } from "@/lib/auth";

export async function POST(request: Request) {
  const form = await request.formData();
  const given = String(form.get("password") ?? "");
  const next = safeNext(String(form.get("next") ?? "/"));
  const password = sitePassword();

  if (!password) return NextResponse.redirect(new URL(next, request.url), 303);

  if (!sameText(await tokenFor(given), await tokenFor(password))) {
    const back = new URL("/login", request.url);
    back.searchParams.set("error", "1");
    if (next !== "/") back.searchParams.set("next", next);
    return NextResponse.redirect(back, 303);
  }

  const res = NextResponse.redirect(new URL(next, request.url), 303);
  res.cookies.set(AUTH_COOKIE, await tokenFor(password), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: AUTH_DAYS * 24 * 60 * 60,
  });
  return res;
}
