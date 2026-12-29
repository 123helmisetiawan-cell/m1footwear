import type { Metadata } from "next";
import { Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";
import { CartProvider } from "@/components/cart/cart-context";
import { SiteChrome } from "@/components/layout/site-chrome";
import { ToastProvider } from "@/components/ui/toast";
import "./globals.css";

const cormorantGaramond = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-cormorant",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "M1 Footwear — Sepatu Editorial Modern Indonesia",
    template: "%s | M1 Footwear",
  },
  description:
    "Platform e-commerce resmi M1 Footwear. Sneakers, formal, dan running minimalis berkualitas untuk pemuda Indonesia.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "id_ID",
    siteName: "M1 Footwear",
    title: "M1 Footwear — Sepatu Editorial Modern Indonesia",
    description:
      "Siluet minimalis, konstruksi disiplin, dan kenyamanan sehari-hari dalam rentang Rp 200.000 – Rp 500.000.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${cormorantGaramond.variable} ${plusJakartaSans.variable}`}
    >
      <body className="flex min-h-screen flex-col bg-background font-sans text-foreground antialiased">
        <ToastProvider>
          <CartProvider>
            <SiteChrome>{children}</SiteChrome>
          </CartProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
