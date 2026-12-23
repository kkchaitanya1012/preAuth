import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const sans = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: { default: "Pre-Auth", template: "%s | Pre-Auth" },
  description: "Find out what stands between you and a working Connect button before you write any code.",
};
export const viewport: Viewport = { themeColor: "#14171a", colorScheme: "dark" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={sans.variable}>
      <body>
        <header className="mx-auto flex h-16 max-w-[1200px] items-center px-5 md:px-8">
          <Link href="/" className="inline-flex min-h-11 items-center gap-2.5 text-title font-bold">
            <span aria-hidden className="flex items-center">
              <span className="size-3 rounded-full border-[3px] border-agent" />
              <span className="h-[3px] w-3.5 bg-agent" />
              <span className="size-3 rounded-full bg-signal" />
            </span>
            Pre-Auth
          </Link>
        </header>
        {children}
      </body>
    </html>
  );
}
