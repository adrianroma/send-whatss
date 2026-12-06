import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      // Same handler answers both /webhook and /api/whatsapp/webhook
      { source: "/webhook", destination: "/api/whatsapp/webhook" },
    ];
  },
};

export default nextConfig;
