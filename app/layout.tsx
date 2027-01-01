import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import SoundEffects from "@/components/SoundEffects";
import StartMenu from "@/components/StartMenu";
import IntroLoader from "@/components/IntroLoader";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "KaaLz API",
  description:
    "REST API Gateway untuk data anime, drama, melolo, komik, donghua, dan novel.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <StartMenu targetRoute="/" />
        <IntroLoader />
        <SoundEffects />
        {children}
      </body>
    </html>
  );  
}