import type { Metadata } from "next";
import { Bricolage_Grotesque, Fragment_Mono, Inter } from "next/font/google";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const fragmentMono = Fragment_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: "400",
});

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "TrioPlan — Multi-Agent Event Planning War Room",
  description:
    "Mastermind, Workhorse, and Devil's Advocate multi-agent AI event planning war room with hybrid deterministic + AI audit verification.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${bricolage.variable} ${fragmentMono.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col bg-[#0F1012] text-[#F3F4F6] font-sans selection:bg-[#FF8A3D]/25 selection:text-[#F3F4F6]">
        {children}
      </body>
    </html>
  );
}
