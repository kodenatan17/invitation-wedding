import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@repo/types', '@repo/utils', '@repo/validation', '@repo/database'],
};

export default nextConfig;
