import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "RepoRadar — AI repository discovery", template: "%s · RepoRadar" },
  description: "A local-first dashboard for discovering promising new AI repositories.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <header className="site-header">
          <div className="header-inner">
            <Link href="/" className="brand" aria-label="RepoRadar home">
              <span className="radar-mark" aria-hidden="true"><span /></span>
              <span>RepoRadar</span>
            </Link>
            <nav className="main-nav" aria-label="Main navigation">
              <Link href="/">This Week</Link>
              <Link href="/index">Full Index</Link>
              <Link href="/promising">Promising</Link>
              <Link href="/trending">Trending</Link>
              <Link href="/bookmarks">Bookmarks</Link>
              <Link href="/settings">Settings</Link>
            </nav>
            <Link href="/digest" className="digest-link">Weekly digest <span aria-hidden="true">↗</span></Link>
          </div>
        </header>
        <main className="page-shell">{children}</main>
        <footer className="site-footer">Local-first. Your bookmarks and reading state never leave this machine.</footer>
      </body>
    </html>
  );
}
