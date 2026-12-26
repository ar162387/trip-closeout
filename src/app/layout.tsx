import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { ConnectAi } from "@/components/connect-ai";
import { formatTime } from "@/lib/format";
import { DEMO_NOW } from "@/lib/trips";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Trip Closeout",
  description: "Settle a returned rental car while you can still use the deposit.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
      <body>
        <header className="no-print border-b border-line bg-white">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-3">
            <Link href="/" className="text-lg font-semibold">Trip Closeout</Link>
            <ConnectAi />
            <p className="w-full text-sm text-muted">Demo with sample trips. Clock set to {formatTime(DEMO_NOW)}.</p>
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
