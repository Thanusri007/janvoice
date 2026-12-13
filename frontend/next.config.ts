import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  ...(process.env.FIREBASE_STATIC_EXPORT === "1"
    ? { output: "export" as const, distDir: ".next-firebase" }
    : {}),
};

export default nextConfig;
