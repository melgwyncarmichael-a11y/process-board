import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // The development badge covers the sidebar footer.
  devIndicators: false,
  // Stops `next dev` writing an AGENTS.md file into the repo.
  agentRules: false,
  // Pin the root so a lockfile in a parent folder is never picked up.
  turbopack: { root: __dirname },
};

export default nextConfig;
