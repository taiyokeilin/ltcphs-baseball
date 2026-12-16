import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { AUTH_COOKIE, sitePassword } from "@/lib/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: "Lane Tech College Prep High School Pitching",
  description: "Leverage-count pitching metrics from the LTCPHS scorecard sheet",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Show "Log out" only when the password gate is on and this browser is signed in.
  const signedIn = Boolean(sitePassword() && (await cookies()).get(AUTH_COOKIE)?.value);
  return (
    <html lang="en">
      <body>
        <header className="topbar">
          <div className="wrap">
            <Link href="/" className="brand">
              Lane Tech College Prep High School Pitching
            </Link>
            <div className="topbar-right">
              {signedIn && (
                <form method="post" action="/api/logout">
                  <button type="submit" className="logout">
                    Log out
                  </button>
                </form>
              )}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/ltcp-logo.png" alt="Lane Tech College Prep crest" className="crest" width={46} height={48} />
            </div>
          </div>
        </header>
        <main>
          <div className="wrap">{children}</div>
        </main>
      </body>
    </html>
  );
}
