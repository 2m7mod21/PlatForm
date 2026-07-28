import type { Metadata, Viewport } from "next";
import { Cairo } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { LanguageProvider } from "@/components/providers/LanguageContext";
import { SidebarProvider } from "@/components/providers/SidebarContext";
import { ClientGuards } from "@/components/layout/ClientGuards";
import SplashScreen from "@/components/shared/SplashScreen";
import { ThemeProvider as ColorThemeProvider } from "@/context/ThemeContext";
import "./globals.css";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Analytics } from "@vercel/analytics/next";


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
  title: {
    default: "منصة عيون الصقر | الأستاذ مسعود شوقي ",
    template: "%s | منصة عيون الصقر"
  },
  description:
    "المنصة الرسمية للأستاذ مسعود شوقي لتعليم اللغة العربية لطلاب المرحلة الثانوية في مصر. شروحات، اختبارات متقدمة، ومتابعة دقيقة.",
  keywords: [
    "منصة عيون الصقر",
    "الاستاذ مسعود شوقي",
    "مسعود شوقي لغة عربية",
    "تعليم اللغة العربية ثانوية عامة",
    "شرح اللغة العربية للثانوية العامة",
    "امتحانات لغة عربية ثانوية عامة",
    "ثانوية عامة مصر",
    "منصة تعليمية لغة عربية",
    "كورس لغة عربية ثانوية عامة",
    "تحميل تطبيق عيون الصقر"
  ],
  metadataBase: new URL("https://mrmasoud.netlify.app"),
  manifest: "/manifest.json",
  icons: {
    icon: "/icon.png?v=2",
    apple: "/icon.png?v=2",
  },
  alternates: {
    canonical: "/",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "منصة عيون الصقر",
  },
  openGraph: {
    title: "منصة عيون الصقر | الأستاذ مسعود شوقي",
    description:
      "منصة عيون الصقر - المنصة الرسمية للأستاذ مسعود شوقي لتعليم اللغة العربية لطلاب المرحلة الثانوية في مصر",
    url: "https://mrmasoud.netlify.app",
    siteName: "منصة عيون الصقر",
    images: [
      {
        url: "/icon.png?v=2",
        width: 512,
        height: 512,
        alt: "شعار منصة عيون الصقر",
      }
    ],
    type: "website",
    locale: "ar_EG",
  },
  twitter: {
    card: "summary_large_image",
    title: "منصة عيون الصقر | الأستاذ مسعود شوقي",
    description: "المنصة الرسمية للأستاذ مسعود شوقي لتعليم اللغة العربية لطلاب المرحلة الثانوية في مصر.",
    images: ["/icon.png?v=2"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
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
      className={`h-full w-full overflow-x-hidden antialiased font-sans ${arabicFont.variable}`}
    >
      <head>
        {/*
          ─── THEME FOUC PREVENTION ─────────────────────────────────────────────
          This script runs synchronously BEFORE the browser paints a single pixel.
          It reads the stored theme from localStorage and immediately adds the
          correct class to <html>, so the very first paint is always correct.
          This eliminates the "light flash on dark devices" bug entirely.
          It MUST stay as the first child of <head> and MUST be render-blocking.
        ──────────────────────────────────────────────────────────────────────── */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('platform-theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark')}else{document.documentElement.classList.remove('dark')}}catch(e){}})();`,
          }}
        />

        {/* Structured Schema JSON-LD for Google SEO */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "EducationalOrganization",
              "name": "منصة عيون الصقر لتعليم اللغة العربية",
              "description": "المنصة الرسمية للأستاذ مسعود شوقي لتعليم اللغة العربية لطلاب المرحلة الثانوية في مصر. شروحات، اختبارات متقدمة، ومتابعة دقيقة.",
              "url": "https://mrmasoud.netlify.app",
              "logo": "https://mrmasoud.netlify.app/icon.png",
              "image": "https://mrmasoud.netlify.app/icon.png",
              "author": {
                "@type": "Person",
                "name": "الأستاذ مسعود شوقي"
              },
              "offers": {
                "@type": "AggregateOffer",
                "priceCurrency": "EGP",
                "lowPrice": "0",
                "category": "Education"
              }
            })
          }}
        />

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
        {/* Scheherazade New - Ottoman/Quranic Calligraphy Font */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Scheherazade+New:wght@400;700&display=swap" rel="stylesheet" />
      </head>
      <body
        suppressHydrationWarning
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

                <SplashScreen />
                <ClientGuards />
                {children}
                <Toaster position="top-center" richColors />
                <script
                  dangerouslySetInnerHTML={{
                    __html: `
                      (function() {
                        // ── Service Worker Registration ──────────────────
                        if ('serviceWorker' in navigator) {
                          window.addEventListener('load', function() {
                            navigator.serviceWorker.register('/sw.js').then(function(registration) {
                              console.log('ServiceWorker registration successful');
                            }, function(err) {
                              console.log('ServiceWorker registration failed: ', err);
                            });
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
        <SpeedInsights />
        <Analytics />
      </body>
    </html>
  );
}

