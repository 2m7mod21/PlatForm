import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  compress: true,             // Enable Gzip/Brotli compression
  poweredByHeader: false,     // Remove X-Powered-By header (security + saves bytes)
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**", 
      },
      {
        protocol: "http",
        hostname: "localhost",
      }
    ],
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
  },
  async headers() {
    return [
      {
        // Add secure headers to all routes
        source: "/(.*)",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            // SAMEORIGIN allows our app to be framed by itself (e.g. portals),
            // while still preventing third-party framing.
            // Using DENY here would NOT affect outgoing iframes to youtube-nocookie.com,
            // but SAMEORIGIN is safer for platforms that embed their own pages.
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "X-XSS-Protection",
            value: "1; mode=block",
          },
          {
            // Allow loading YouTube IFrame API script and youtube-nocookie embeds.
            // frame-src controls which origins can be loaded in <iframe>.
            // script-src-elem allows the YouTube IFrame API JS.
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.youtube.com https://www.youtube-nocookie.com",
              "frame-src 'self' https://www.youtube-nocookie.com https://www.youtube.com",
              "img-src 'self' data: blob: https:",
              "media-src 'self' blob:",
              "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://www.youtube.com",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "font-src 'self' https://fonts.gstatic.com data:",
            ].join("; "),
          },
        ],
      },
      {
        // JS/CSS chunks — hashed filenames, safe to cache 1 year
        source: '/_next/static/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/_next/image(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/fonts/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        // Static public assets (images, icons, manifest)
        source: '/(.*\.(?:png|jpg|jpeg|gif|webp|avif|svg|ico|woff2?))',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=2592000',  // 30 days
          },
        ],
      },
    ];
  },
  experimental: {
    optimizePackageImports: ["lucide-react", "framer-motion"],
    // Inline small CSS into HTML to reduce render-blocking requests
    inlineCss: false,
  },
};

export default nextConfig;
