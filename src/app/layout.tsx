import type { Metadata } from "next";
import { Bricolage_Grotesque, Inter } from "next/font/google";
import Nav from "@/components/nav";
import { NowPlaying } from "@/components/media";
import { EmbedDrawer } from "@/components/spotify-embed";
import "./globals.css";
import "./polish.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], weight: ["700", "800"], variable: "--font-display" });
const text = Inter({ subsets: ["latin"], variable: "--font-text" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: "Visorr",
  description: "Show off your taste. Find your Taste Monster.",
};

// Sets the saved sidebar state before first paint so the page does not jump.
const NAV_INIT = `try{if(localStorage.getItem("visorr.nav")==="min")document.documentElement.dataset.nav="min"}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable}`} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: NAV_INIT }} />
        <Nav />
        <main>{children}</main>
        <footer className="muted" style={{ maxWidth: "var(--wide)", margin: "0 auto", padding: "2rem var(--edge) 6rem", fontSize: "0.85rem" }}>
          <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a>
        </footer>
        <NowPlaying />
        <EmbedDrawer />
      </body>
    </html>
  );
}
