import type { NextConfig } from "next";
/** /live shows the app's own pages in frames, so framing stays allowed for this site alone. */
const headers = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self'" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];
const config: NextConfig = { reactStrictMode: true, poweredByHeader: false, devIndicators: false, turbopack: { root: __dirname }, headers: async () => [{ source: "/:path*", headers }, { source: "/stills/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] }] };
export default config;
