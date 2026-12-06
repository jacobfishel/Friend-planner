import type { Metadata, Viewport } from "next";
import { Jost, Libre_Caslon_Condensed } from "next/font/google";
import { cookies } from "next/headers";
import { ServiceWorker } from "@/components/client";
import "./globals.css";

const jost = Jost({ subsets: ["latin"], variable: "--font-jost" });
const caslon = Libre_Caslon_Condensed({ subsets: ["latin"], variable: "--font-caslon", adjustFontFallback: false });

export const metadata: Metadata = {
  title: { default: "Trailmates", template: "%s · Trailmates" },
  description: "Find the weekend everyone is free, then pick a trail.",
  appleWebApp: { capable: true, title: "Trailmates", statusBarStyle: "black-translucent" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = { themeColor: "#1a1310", viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const theme = (await cookies()).get("theme")?.value === "parchment" ? "parchment" : "library";
  return (
    <html lang="en" data-theme={theme} className={`${jost.variable} ${caslon.variable}`} suppressHydrationWarning>
      <body>
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
