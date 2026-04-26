import type { Metadata, Viewport } from "next";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { LanguageProvider } from "@/components/providers/LanguageContext";
import { SidebarProvider } from "@/components/providers/SidebarContext";
import { ClientGuards } from "@/components/layout/ClientGuards";
import WebVitalsTracker from "@/components/performance/WebVitalsTracker";
import "./globals.css";

import { Cairo } from "next/font/google";

const arabicFont = Cairo({
  subsets: ["latin", "arabic"],
  weight: ["200", "300", "400", "500", "600", "700", "800"],
  display: "swap",
  variable: "--font-playpen",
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
  title: "مستر أحمد سماره | منصة اللغة الإنجليزية",
  description: "المنصة الرسمية لمستر أحمد سماره لتعليم اللغة الإنجليزية لطلاب المرحلة الثانوية في مصر. شروحات فيديو، اختبارات، مذكرات حصرية.",
  metadataBase: new URL("https://samara-english.com"),
  manifest: "/manifest.json",
  icons: {
    apple: "/icons/icon-192x192.png",
  },
  openGraph: {
    title: "مستر أحمد سماره | منصة اللغة الإنجليزية",
    description: "المنصة الرسمية لمستر أحمد سماره لتعليم اللغة الإنجليزية لطلاب المرحلة الثانوية في مصر",
    type: "website",
    locale: "ar_EG",
  },
  robots: {
    index: true,
    follow: true,
  },
};

import { ThemeProvider as ColorThemeProvider } from "@/context/ThemeContext";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning className={`h-full w-full overflow-x-hidden antialiased font-sans bg-background ${arabicFont.variable}`}>
      <body className={`${arabicFont.className} font-sans m-0 p-0 w-full min-h-full flex flex-col overflow-x-hidden`}>
        <ThemeProvider>
          <LanguageProvider>
            <ColorThemeProvider>
              <SidebarProvider>
                <style dangerouslySetInnerHTML={{
                  __html: `
                    :root {
                      --font-playpen: ${arabicFont.style.fontFamily}, sans-serif;
                    }
                    * {
                      font-family: var(--font-playpen) !important;
                    }
                  `
                }} />
                
                {/* ─── DYNAMIC BACKGROUND LAYERS ─── */}
                <div className="bg-mesh-container">
                  <div className="bg-mesh-glow" />
                  <div className="bg-mesh-grid" />
                </div>
                <div className="bg-noise" />

                <ClientGuards />
                <WebVitalsTracker />
                {children}
                <Toaster position="top-center" richColors />
                <script
                  dangerouslySetInnerHTML={{
                    __html: `
                      if ('serviceWorker' in navigator) {
                        window.addEventListener('load', function() {
                          navigator.serviceWorker.register('/sw.js');
                        });
                      }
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
