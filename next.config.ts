import type { NextConfig } from "next";

const RAG_API_URL = process.env.RAG_API_URL ?? "http://localhost:8000";
const CHAT_API_URL = process.env.CHAT_API_URL ?? "http://localhost:8001";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/rag/:path*",
        destination: `${RAG_API_URL}/:path*`,
      },
      {
        source: "/api/chat/:path*",
        destination: `${CHAT_API_URL}/:path*`,
      },
    ];
  },
};

export default nextConfig;
