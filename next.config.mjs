/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    // Settlement sends a live photo + signature as data URLs to a server action;
    // give it headroom over the 1 MB default.
    serverActions: { bodySizeLimit: "5mb" },
  },
};

export default nextConfig;
