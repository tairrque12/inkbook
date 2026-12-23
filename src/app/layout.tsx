import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import { SiteAnalytics } from "./SiteAnalytics";
import { PostHogAnalytics } from "./PostHogAnalytics";
import "./globals.css";

const archivo = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  display: "swap",
  variable: "--font-body",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.ink-book.com"),
  title: "inkbook",
  description: "Professional booking pages for tattoo artists.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={archivo.variable}>
      <body className="bg-paper text-ink font-sans antialiased">
        {children}
        <PostHogAnalytics />
        <SiteAnalytics />
      </body>
    </html>
  );
}
