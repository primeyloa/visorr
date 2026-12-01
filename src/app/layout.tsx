import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: "Visorr",
  description: "Show off your taste. Find your Taste Monster.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <nav className="nav">
          <Link href="/" className="brand">Visorr</Link>
          <Link href="/feed">Feed</Link>
          <Link href="/search">Search</Link>
          <Link href="/hum">Hum</Link>
          <Link href="/monster">Monster</Link>
          <Link href="/genre/lab">Genre Lab</Link>
          <Link href="/login">Login</Link>
        </nav>
        <main>{children}</main>
      </body>
    </html>
  );
}
