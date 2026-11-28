import type { NextConfig } from 'next';

const workerOrigin = process.env.WORKER_API_URL?.trim();

const nextConfig: NextConfig = {
  transpilePackages: ['@sparkstep/shared', '@sparkstep/worker'],
  serverExternalPackages: ['@andresaya/edge-tts', 'ws'],
  allowedDevOrigins: [
    'society-out-correction-tune.trycloudflare.com',
    '*.trycloudflare.com',
  ],
  async rewrites() {
    if (!workerOrigin) {
      return [];
    }
    return [
      {
        source: '/webhook',
        destination: `${workerOrigin}/api/webhook`,
      },
      {
        source: '/api/:path*',
        destination: `${workerOrigin}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
