import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true,
  reactStrictMode: true,
  images: { unoptimized: true },
  experimental: {
    optimizePackageImports: ['@react-three/drei', 'three'],
  },
};

export default function config(phase: string): NextConfig {
  if (phase !== PHASE_DEVELOPMENT_SERVER) return nextConfig;
  return {
    ...nextConfig,
    output: undefined,
    async rewrites() {
      return [
        { source: '/api/:path*', destination: 'http://127.0.0.1:3101/api/:path*' },
        { source: '/media/:path*', destination: 'http://127.0.0.1:3101/media/:path*' },
      ];
    },
  };
}
