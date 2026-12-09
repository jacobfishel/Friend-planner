import type { Metadata, Viewport } from "next";
import { Figtree, Fraunces } from "next/font/google";
import { cookies } from "next/headers";
import { VersionMenu } from "@/components/version-menu";
import { ServiceWorker } from "@/components/client";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree" });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", axes: ["SOFT", "opsz"] });

export const metadata: Metadata = {
  title: { default: "Trailmates", template: "%s · Trailmates" },
  description: "Find the weekend everyone is free, then pick a trail.",
  appleWebApp: { capable: true, title: "Trailmates", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = { themeColor: "#f6f3ec", viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const theme = (await cookies()).get("theme")?.value === "dusk" ? "dusk" : "day";
  return (
    <html lang="en" data-theme={theme} className={`${figtree.variable} ${fraunces.variable}`} suppressHydrationWarning>
      <body>
        {children}
        <VersionMenu />
        <ServiceWorker />
      </body>
    </html>
  );
}
