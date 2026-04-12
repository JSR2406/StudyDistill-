import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Allow large PDF uploads (20 MB)
  experimental: {
    serverActions: {
      bodySizeLimit: '25mb',
    },
  },
  // pdf-parse uses Node.js APIs — exclude from edge runtime
  serverExternalPackages: ['pdf-parse'],
}

export default nextConfig
