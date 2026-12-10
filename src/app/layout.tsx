import type { Metadata, Viewport } from "next";
import { Shippori_Mincho, Zen_Kaku_Gothic_New } from "next/font/google";
import { cookies } from "next/headers";
import { VersionMenu } from "@/components/version-menu";
import { ServiceWorker } from "@/components/client";
import "./globals.css";

// A Japanese brush-serif for headings, and a clean Japanese gothic for everything else.
const body = Zen_Kaku_Gothic_New({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-body" });
const display = Shippori_Mincho({ subsets: ["latin"], weight: ["500", "700", "800"], variable: "--font-display-face" });

export const metadata: Metadata = {
  title: { default: "Trailmates", template: "%s · Trailmates" },
  description: "Find the weekend everyone is free, then pick a trail.",
  appleWebApp: { capable: true, title: "Trailmates", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = { themeColor: "#f5efe3", viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const theme = (await cookies()).get("theme")?.value === "dusk" ? "dusk" : "day";
  return (
    <html lang="en" data-theme={theme} className={`${body.variable} ${display.variable}`} suppressHydrationWarning>
      <body>
        {children}
        <VersionMenu />
        <ServiceWorker />
      </body>
    </html>
  );
}
