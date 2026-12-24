import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist, Geist_Mono, Caveat } from "next/font/google";
import "./globals.css";
import { ClerkProvider } from "@clerk/nextjs";
import { globalClerkAppearance } from "@/lib/clerkAppearance";
import ConvexClientProvider from "@/components/ConvexClientProvider";
import { PwaRegister } from "@/components/pwa-register";
import UserBootstrap from "@/components/auth/UserBootstrap";
import { ToastProvider } from "@/components/ui/toast";
import { OfflineIndicator } from "@/components/ui/error";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Headline voice for the public pages.
const display = Bricolage_Grotesque({
  variable: "--font-display",
  subsets: ["latin"],
});

// Handwriting accent — used sparingly on the public pages for warmth.
const caveat = Caveat({
  variable: "--font-caveat",
  subsets: ["latin"],
  weight: ["600", "700"],
});

// Zoom stays on here so low-vision readers can enlarge the public pages. The
// camera and app screens lock it again in their own layouts.
export const viewport: Viewport = {
  themeColor: "#fdfcf9",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover", // iOS safe area support
  interactiveWidget: "resizes-content", // iOS Safari bottom bar handling
};

export const metadata: Metadata = {
  title: {
    default: "OpenAisle: find it cheaper nearby",
    template: "%s · OpenAisle",
  },
  description:
    "Search the grocery prices shoppers have logged at stores near you, before you leave home. Free, with no account.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/icon-192.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <ClerkProvider appearance={globalClerkAppearance}>
      <html lang="en">
        <head>
          {/* iOS-specific meta tags */}
          <meta name="apple-mobile-web-app-capable" content="yes" />
          <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
          <meta name="apple-mobile-web-app-title" content="OpenAisle" />
          <meta name="format-detection" content="telephone=no" />
          
          {/* iOS touch icons */}
          <link rel="apple-touch-icon" href="/icons/icon-192.png" />
          <link rel="apple-touch-icon" sizes="180x180" href="/icons/icon-192.png" />
          
          {/* iOS splash screens - will be generated for different iPhone models */}
          <link rel="apple-touch-startup-image" href="/icons/icon-512.png" />
          
          {/* PWA manifest */}
          <link rel="manifest" href="/manifest.webmanifest" />
        </head>
        <body className={`${geistSans.variable} ${geistMono.variable} ${display.variable} ${caveat.variable} antialiased`}>
          <PwaRegister />
          <ConvexClientProvider>
            <ToastProvider>
              <OfflineIndicator />
              <UserBootstrap />
              {children}
            </ToastProvider>
          </ConvexClientProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
