import type { Metadata, Viewport } from "next";
import { withBasePath } from "@/lib/basePath";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Skill Tree 2027",
  description:
    "Every AI skill for 2027, mapped to free resources. Explore 17 disciplines, 76 skills, 33,480+ verified free lessons, projects, and AI tools.",
  icons: {
    icon: [
      { url: withBasePath("/favicon.svg"), type: "image/svg+xml" },
      { url: withBasePath("/favicon-32x32.png"), sizes: "32x32", type: "image/png" },
      { url: withBasePath("/favicon-16x16.png"), sizes: "16x16", type: "image/png" },
    ],
    shortcut: withBasePath("/favicon.ico"),
    apple: [{ url: withBasePath("/apple-touch-icon.png"), sizes: "180x180" }],
  },
  manifest: withBasePath("/site.webmanifest"),
};

export const viewport: Viewport = {
  themeColor: "#070b14",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Plus+Jakarta+Sans:wght@300;400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
