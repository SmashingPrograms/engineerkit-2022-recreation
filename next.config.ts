import type { NextConfig } from "next";
const config: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  serverExternalPackages: ["sanitize-html"],
  allowedDevOrigins: ["127.0.0.1","localhost"]
};
export default config;
