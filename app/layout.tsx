import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Lane Tech College Prep High School Pitching",
  description: "Leverage-count pitching metrics from the LTCPHS scorecard sheet",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="topbar">
          <div className="wrap">
            <Link href="/" className="brand">
              Lane Tech College Prep High School Pitching
            </Link>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/ltcp-logo.png" alt="Lane Tech College Prep crest" className="crest" width={46} height={48} />
          </div>
        </header>
        <main>
          <div className="wrap">{children}</div>
        </main>
      </body>
    </html>
  );
}
