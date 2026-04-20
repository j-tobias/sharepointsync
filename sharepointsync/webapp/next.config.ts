import type { NextConfig } from "next";

const API_URL = process.env.BACKEND_URL ?? "http://localhost:8020";

const nextConfig: NextConfig = {
  output: "standalone",
  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${API_URL}/api/:path*` },
    ];
  },
};

export default nextConfig;
