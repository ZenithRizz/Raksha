import type { Metadata, Viewport } from "next";
import "./globals.css";
import PwaRegister from "./pwa-register";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "Raksha",
  title: "Raksha · Your calm in the chaos",
  description: "A private, zero-permission scam coach for every family.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
  appleWebApp: { capable: true, title: "Raksha", statusBarStyle: "default" },
  openGraph: {
    type: "website",
    title: "Raksha · Your calm in the chaos",
    description: "A private, zero-permission scam coach for every family.",
    url: siteUrl,
    siteName: "Raksha",
  },
  twitter: { card: "summary", title: "Raksha", description: "A private, zero-permission scam coach for every family." },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#155e56",
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
