import type { Metadata, Viewport } from "next";
import { Cairo } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { LanguageProvider } from "@/components/providers/LanguageContext";
import { SidebarProvider } from "@/components/providers/SidebarContext";
import { ClientGuards } from "@/components/layout/ClientGuards";
import { ThemeProvider as ColorThemeProvider } from "@/context/ThemeContext";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";

// Only load the 4 weights actually used in the UI (drop 200, 300, 500)
const arabicFont = Cairo({
  subsets: ["latin", "arabic"],
  weight: ["400", "600", "700", "800"],
  display: "swap",
  variable: "--font-playpen",
  preload: true,
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#020617" },
  ],
};

export const metadata: Metadata = {
  title: "مستر أحمد سامي | منصة اللغة الإنجليزية",
  description:
    "المنصة الرسمية لمستر أحمد سامي لتعليم اللغة الإنجليزية لطلاب المرحلة الثانوية في مصر. شروحات فيديو، اختبارات، مذكرات حصرية.",
  metadataBase: new URL("https://mrahmed0.netlify.app"),
  manifest: "/manifest.json",
  icons: {
    icon: "/icon.png",
    apple: "/icon.png",
  },
  openGraph: {
    title: "مستر أحمد سامي | منصة اللغة الإنجليزية",
    description:
      "المنصة الرسمية لمستر أحمد سامي لتعليم اللغة الإنجليزية لطلاب المرحلة الثانوية في مصر",
    type: "website",
    locale: "ar_EG",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const supabaseOrigin = supabaseUrl ? new URL(supabaseUrl).origin : "";

  return (
    <html
      lang="ar"
      dir="rtl"
      suppressHydrationWarning
      className={`h-full w-full overflow-x-hidden antialiased font-sans bg-background ${arabicFont.variable}`}
    >
      <head>
        {/* Preconnect: shave 100–300ms off first Supabase auth call */}
        {supabaseOrigin && (
          <>
            <link rel="preconnect" href={supabaseOrigin} />
            <link rel="dns-prefetch" href={supabaseOrigin} />
          </>
        )}
        {/* DNS prefetch for YouTube embeds */}
        <link rel="dns-prefetch" href="https://www.youtube-nocookie.com" />
        <link rel="dns-prefetch" href="https://img.youtube.com" />
        {/* Preconnect for Google Fonts (fallback CDN) */}
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body
        className={`${arabicFont.className} font-sans m-0 p-0 w-full min-h-full flex flex-col overflow-x-hidden`}
      >
        <ThemeProvider>
          <LanguageProvider>
            <ColorThemeProvider>
              <SidebarProvider>
                <div className="bg-mesh-container">
                  <div className="bg-mesh-glow" />
                  <div className="bg-mesh-grid" />
                </div>
                <div className="bg-noise" />

                <ClientGuards />
                {children}
                <Toaster position="top-center" richColors />
                <SpeedInsights />
                <script
                  dangerouslySetInnerHTML={{
                    __html: `
                      (function() {
                        // ── Service Worker Registration ──────────────────
                        if ('serviceWorker' in navigator && location.hostname !== 'localhost') {
                          window.addEventListener('load', function() {
                            var register = function() {
                              navigator.serviceWorker.register('/sw.js').catch(function() {});
                            };
                            if ('requestIdleCallback' in window) {
                              window.requestIdleCallback(register, { timeout: 5000 });
                            } else {
                              setTimeout(register, 3000);
                            }
                          });
                        }

                        // ── Core Web Vitals Monitoring ───────────────────
                        // LCP — Largest Contentful Paint (target < 2.5s)
                        try {
                          new PerformanceObserver(function(list) {
                            var entries = list.getEntries();
                            var lcp = entries[entries.length - 1];
                            if (lcp) console.debug('[CWV] LCP:', Math.round(lcp.startTime) + 'ms');
                          }).observe({ type: 'largest-contentful-paint', buffered: true });
                        } catch(e) {}

                        // CLS — Cumulative Layout Shift (target < 0.1)
                        try {
                          var clsValue = 0;
                          new PerformanceObserver(function(list) {
                            list.getEntries().forEach(function(entry) {
                              if (!entry.hadRecentInput) clsValue += entry.value;
                            });
                            console.debug('[CWV] CLS:', clsValue.toFixed(4));
                          }).observe({ type: 'layout-shift', buffered: true });
                        } catch(e) {}

                        // FID / INP — First Input Delay (target < 100ms)
                        try {
                          new PerformanceObserver(function(list) {
                            list.getEntries().forEach(function(entry) {
                              var delay = Math.round(entry.processingStart - entry.startTime);
                              console.debug('[CWV] FID/INP:', delay + 'ms');
                            });
                          }).observe({ type: 'first-input', buffered: true });
                        } catch(e) {}
                      })();
                    `,
                  }}
                />
              </SidebarProvider>
            </ColorThemeProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
