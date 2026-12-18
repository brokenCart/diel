import type { Metadata } from "next";
import { BrandMark } from "@/components/ui/brand-mark";
import { buttonClasses } from "@/components/ui/button";
import { PageTransition } from "@/components/ui/motion";

export const metadata: Metadata = { title: "Offline - Diel" };

/** Shown by the service worker when a page is neither online nor cached. */
export default function OfflinePage() {
  return (
    <PageTransition>
      <main className="flex min-h-dvh flex-col items-center justify-center gap-5 px-6 text-center">
        <BrandMark />
        <div>
          <h1 className="text-large font-bold">Offline</h1>
          <p className="mt-1.5 text-headline text-secondary">
            This page is not saved on this device.
          </p>
        </div>
        {/* A full page load, so the service worker can answer it. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className={buttonClasses({ size: "lg" })}>
          Open Today
        </a>
      </main>
    </PageTransition>
  );
}
