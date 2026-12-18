import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { ThemeProvider } from "@/components/providers/theme-provider";
import "./globals.css";

// Latin + Latin Extended subset of Inter (SIL OFL, see ./fonts/OFL.txt).
const inter = localFont({
  src: "./fonts/inter-latin.woff2",
  variable: "--font-inter",
  weight: "100 900",
  style: "normal",
  display: "swap",
  fallback: [
    "-apple-system",
    "BlinkMacSystemFont",
    "Segoe UI",
    "Roboto",
    "sans-serif",
  ],
});

export const metadata: Metadata = {
  title: "Diel - Daily Health Tracker",
  description:
    "Track water intake, nutrition, exercise, and sleep in one clean daily dashboard.",
  appleWebApp: { capable: true, title: "Diel", statusBarStyle: "default" },
  icons: {
    icon: "/icons/icon-192.svg",
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f2f7" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={inter.variable}
    >
      <body suppressHydrationWarning className="min-h-dvh bg-canvas font-sans text-label">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
