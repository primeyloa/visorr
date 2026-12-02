import type { NextConfig } from "next";

// Enforced CSP is limited to directives that cannot break embeds, images or scripts.
// shortcut: no script-src/img-src policy yet, add one in Report-Only first once it is tested.
const security = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "microphone=(self), camera=(), geolocation=(), payment=()" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
];

const nextConfig: NextConfig = {
  images: { remotePatterns: [{ protocol: "https", hostname: "**.dzcdn.net" }] },
  async headers() {
    return [{ source: "/:path*", headers: security }];
  },
};

export default nextConfig;
