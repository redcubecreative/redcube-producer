import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const sans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "RedCube Producer",
  description: "Runs every RedCube video project from signed contract to delivery.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Producer", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#b91c1c" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} h-full antialiased`}>
      <body className="min-h-full bg-stone-50 text-stone-900 font-sans">{children}</body>
    </html>
  );
}
