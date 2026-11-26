import type { Metadata } from "next";
import { Geist, Fraunces } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/theme-provider";
import { AuthProvider } from "@/components/auth/auth-provider";
import { Suspense } from "react";
import { AttributionCapture } from "@/components/store/attribution-capture";
import { MetaPixel } from "@/components/store/meta-pixel";
import { CartSync } from "@/components/store/cart-sync";
import { LanguageProvider } from "@/components/store/language-provider";
import { StorefrontSettingsProvider } from "@/components/store/storefront-settings-provider";
import { FloatingContacts } from "@/components/store/floating-contacts";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  display: "swap",
  axes: ["SOFT", "WONK", "opsz"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://parafikra.com.dz"),
  title: "ParaFikra — Parapharmacie Algérienne",
  description:
    "ParaFikra, votre parapharmacie algérienne. Soins, cosmétiques, compléments alimentaires et bien-être. Livraison disponible partout en Algérie.",
  keywords: [
    "parapharmacie",
    "Algérie",
    "dermocosmétique",
    "compléments alimentaires",
    "livraison Algérie",
    "ParaFikra",
  ],
  authors: [{ name: "ParaFikra" }],
  openGraph: {
    title: "ParaFikra — Parapharmacie Algérienne",
    description:
      "Soins, cosmétiques et bien-être. Livraison disponible partout en Algérie.",
    siteName: "ParaFikra",
    type: "website",
    locale: "fr_DZ",
  },
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/icon.png", type: "image/png" },
    ],
    apple: [
      { url: "/icon.png" },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${fraunces.variable} antialiased bg-background text-foreground`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          forcedTheme="light"
          enableSystem={false}
          disableTransitionOnChange
        >
          <LanguageProvider>
            <StorefrontSettingsProvider>
              <AuthProvider>{children}</AuthProvider>
              <FloatingContacts />
            </StorefrontSettingsProvider>
          </LanguageProvider>
          <Suspense fallback={null}><AttributionCapture /></Suspense>
          <Suspense fallback={null}><MetaPixel /></Suspense>
          <CartSync />
          <Toaster
            position="top-center"
            richColors
            toastOptions={{
              style: {
                borderRadius: "0.75rem",
              },
            }}
          />
        </ThemeProvider>
      </body>
    </html>
  );
}
