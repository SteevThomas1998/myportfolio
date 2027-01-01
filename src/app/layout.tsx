import type { Metadata } from "next";
import { Bungee, Chakra_Petch, JetBrains_Mono, Silkscreen } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { cn } from "@/lib/utils";
import { JsonLd } from "@/components/json-ld";
import { siteGraph } from "@/lib/seo";
import { GameLayer } from "@/components/game/game-layer";
import { RooftopReturn } from "@/components/game/rooftop-return";
import { Analytics } from "@vercel/analytics/next";

// Titles in a city sign face, reading text in a game menu face, labels in pixels
const display = Bungee({ subsets: ["latin"], weight: "400", variable: "--font-display" });
const body = Chakra_Petch({ subsets: ["latin"], weight: ["400", "600"], style: ["normal", "italic"], variable: "--font-sans" });
const pixel = Silkscreen({ subsets: ["latin"], weight: "400", variable: "--font-pixel" });
// Code in blog posts only
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", preload: false });

const siteDescription =
  "Steev Thomas, a full stack developer in Manchester building production web apps across JavaScript frameworks, Shopify, WordPress and the cloud.";

export const metadata: Metadata = {
  metadataBase: new URL("https://steevthomas.com"),
  title: "Steev Thomas — Full Stack Developer",
  description: siteDescription,
  openGraph: {
    type: "website",
    siteName: "Steev Thomas",
    title: "Steev Thomas — Full Stack Developer",
    description: siteDescription,
    url: "/",
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "Steev Thomas, Full Stack Developer, Manchester" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Steev Thomas — Full Stack Developer",
    description: siteDescription,
    images: ["/og.jpg"],
  },
};

import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { ChatBot } from "@/components/chat-bot";
import { CommandPalette } from "@/components/command-palette";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={cn(
          "min-h-screen bg-reel-page font-sans antialiased",
          display.variable,
          body.variable,
          pixel.variable,
          mono.variable
        )}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
        >
          <div className="cinema relative flex min-h-screen flex-col">
            <div className="film-grain" aria-hidden />
            <Header />
            <main className="flex-1">{children}</main>
            <RooftopReturn />
            <Footer />
            <ChatBot />
            <CommandPalette />
            <GameLayer />
          </div>
        </ThemeProvider>
        <JsonLd data={siteGraph} />
        <Analytics />
      </body>
    </html>
  );
}
