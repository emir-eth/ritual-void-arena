import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import { getSiteUrl } from "@/lib/site-url";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Ritual Void Arena",
    template: "%s · Ritual Void Arena",
  },
  description:
    "Summon. Compete. Ascend. A Ritual testnet social engagement arena powered by onchain actions.",
  applicationName: "Ritual Void Arena",
  openGraph: {
    title: "Ritual Void Arena",
    description:
      "Summon. Compete. Ascend. Onchain engagement scores on Ritual testnet — no swaps, pure arena clout.",
    url: siteUrl,
    siteName: "Ritual Void Arena",
    type: "website",
    locale: "en",
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
