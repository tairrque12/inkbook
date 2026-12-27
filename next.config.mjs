/** Pages for signed-in artists, single clients, or signing in: never a search result. */
const PRIVATE = ["admin", "dashboard", "onboarding", "welcome", "request", "login", "signup"];

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "wzufdoabgureypvkahwn.supabase.co",
      },
    ],
  },
  async headers() {
    return [
      {
        source: `/:root(${PRIVATE.join("|")})/:path*`,
        headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }],
      },
    ];
  },
};

export default nextConfig;
