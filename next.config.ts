import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      // Meta is configured with https://send-whatss.vercel.app/webhook
      { source: "/webhook", destination: "/api/whatsapp/webhook" },
    ];
  },
};

export default nextConfig;
