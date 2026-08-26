import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Raksha · Your calm in the chaos",
  description: "A private scam coach for every family.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en"><body>{children}</body></html>
  );
}
