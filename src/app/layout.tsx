import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import { ConnectAi } from "@/components/connect-ai";
import "./globals.css";
import logo from "./icon.svg";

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
        <header className="no-print sticky top-0 z-20 border-b border-line bg-white">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
            <Link href="/" className="flex items-center gap-2.5 whitespace-nowrap font-semibold tracking-tight sm:text-lg"><Image src={logo} alt="" width={30} height={30} unoptimized />Trip Closeout</Link>
            <ConnectAi />
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6">{children}</main>
      </body>
    </html>
  );
}
