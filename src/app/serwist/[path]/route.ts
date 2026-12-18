import { randomUUID } from "node:crypto";
import { createSerwistRoute } from "@serwist/turbopack";

/** Serves the service worker, built from `src/app/sw.ts`, at `/serwist/sw.js`. */
export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } =
  createSerwistRoute({
    swSrc: "src/app/sw.ts",
    useNativeEsbuild: true,
    globPatterns: [
      ".next/static/**/*.{js,css,woff2,png,svg,webp,ico}",
      "public/icons/*.png",
    ],
    additionalPrecacheEntries: [{ url: "/offline", revision: randomUUID() }],
  });
