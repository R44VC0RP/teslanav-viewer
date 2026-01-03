import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import "./globals.css";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
});

const siteUrl = "https://viewer.teslanav.com";
const siteName = "TeslaNav Viewer";
const siteDescription = "Browser-based Tesla Dashcam viewer with synchronized 6-camera playback, real-time telemetry visualization, and MP4 export. View your TeslaCam footage like never before.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "TeslaNav Viewer - Tesla Dashcam Viewer with Telemetry",
    template: "%s | TeslaNav Viewer",
  },
  description: siteDescription,
  keywords: [
    "Tesla dashcam viewer",
    "TeslaCam viewer",
    "Tesla Sentry Mode viewer",
    "Tesla video viewer",
    "Tesla telemetry",
    "Tesla dashcam footage",
    "TeslaCam browser",
    "Tesla 6 camera view",
    "Tesla dashcam export",
    "Tesla video export MP4",
    "TeslaNav",
    "Tesla Nav Viewer",
  ],
  authors: [{ name: "TeslaNav" }],
  creator: "TeslaNav",
  publisher: "TeslaNav",
  manifest: "/manifest.json",
  icons: {
    icon: "/TeslaNavFavicon.png",
    apple: "/TeslaNavFavicon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "TeslaNav Viewer",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    siteName: siteName,
    title: "TeslaNav Viewer - Tesla Dashcam Viewer with Telemetry",
    description: siteDescription,
    images: [
      {
        url: "/maps-avatar.jpg",
        width: 512,
        height: 512,
        alt: "TeslaNav Viewer - View your Tesla dashcam footage",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "TeslaNav Viewer - Tesla Dashcam Viewer",
    description: "View your Tesla dashcam footage with synchronized 6-camera playback and real-time telemetry. Export to MP4!",
    images: ["/maps-avatar.jpg"],
  },
  robots: {
    index: true,
    follow: true,
  },
  alternates: {
    canonical: siteUrl,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${inter.variable} ${jetbrainsMono.variable} font-sans antialiased`}
      >
        <NuqsAdapter>{children}</NuqsAdapter>
      </body>
    </html>
  );
}
