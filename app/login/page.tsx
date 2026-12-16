import { redirect } from "next/navigation";
import { safeNext, sitePassword } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const { error, next } = await searchParams;
  if (!sitePassword()) redirect("/");
  return (
    <div className="login">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/ltcp-logo.png" alt="" width={72} height={75} />
      <h1>Enter password</h1>
      <p className="lede">This site is for the Lane Tech pitching staff.</p>
      <form method="post" action="/api/login">
        <input type="hidden" name="next" value={safeNext(next)} />
        <input
          type="password"
          name="password"
          aria-label="Password"
          placeholder="Password"
          autoComplete="current-password"
          autoFocus
          required
        />
        <button type="submit">Enter</button>
      </form>
      {error && <p className="login-error">That password isn&apos;t right. Try again.</p>}
    </div>
  );
}
