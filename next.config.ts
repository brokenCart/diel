import { withSerwist } from "@serwist/turbopack";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // The dev badge sits on top of the tab bar. Build and runtime errors still show.
  devIndicators: false,
  images: {
    unoptimized: true,
  },
};

export default withSerwist(nextConfig);
