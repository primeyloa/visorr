import type { Metadata } from "next";
import { Bricolage_Grotesque, Inter } from "next/font/google";
import Nav from "@/components/nav";
import { NowPlaying } from "@/components/media";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], weight: ["700", "800"], variable: "--font-display" });
const text = Inter({ subsets: ["latin"], variable: "--font-text" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: "Visorr",
  description: "Show off your taste. Find your Taste Monster.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable}`}>
      <body>
        <Nav />
        <main>{children}</main>
        <NowPlaying />
      </body>
    </html>
  );
}
