import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "QAIS BILLIARD", description: "Game billiard 8-ball 3D langsung di browser." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 1, themeColor: "#08080a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
