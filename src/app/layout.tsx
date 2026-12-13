import type { Metadata } from "next";
import "@fontsource-variable/inter/index.css";
import "./globals.css";
import { Shell } from "@/components/shell";

export const metadata: Metadata = { title: "Ad Launcher", description: "Private bulk ad launcher" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `try { if (localStorage.getItem('ad-launcher-theme') === 'dark') document.documentElement.dataset.theme = 'dark' } catch {}` }} />
      </head>
      <body><Shell>{children}</Shell></body>
    </html>
  );
}
