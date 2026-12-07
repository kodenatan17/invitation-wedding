import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  basePath: '/cms',
  transpilePackages: ['@repo/types', '@repo/utils', '@repo/validation', '@repo/database'],
};

export default nextConfig;
