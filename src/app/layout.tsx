import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import { DataProvider } from "@/components/DataProvider";
import { AppShell } from "@/components/AppShell";
import { FeedbackProvider } from "@/components/Feedback";

export const metadata: Metadata = {
  title: "ABOUND CREATION 工作台",
  description: "ABOUND CREATION 设计工作室内部工作台",
  manifest: "/manifest.webmanifest",
  icons: { icon: [{ url: "/favicon-48.png", sizes: "48x48" }, { url: "/favicon-192.png", sizes: "192x192" }], apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "ABOUND", statusBarStyle: "black" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#1D1B19" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hans">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Noto+Sans+SC:wght@400;500;700&display=swap"
        />
      </head>
      <body>
        <AuthProvider>
          <FeedbackProvider>
            <DataProvider>
              <AppShell>{children}</AppShell>
            </DataProvider>
          </FeedbackProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
