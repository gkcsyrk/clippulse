import type { Metadata } from "next";
import { Instrument_Sans } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const font = Instrument_Sans({ subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: "ClipPulse",
  description: "Track clipping campaigns: breakout clips, suspicious views and creator payouts.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className={font.className}>{children}</body>
    </html>
  );
}
