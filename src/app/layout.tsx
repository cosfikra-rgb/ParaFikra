import type { Metadata } from "next";
import { Geist, Fraunces } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/theme-provider";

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
  title: "Pharma DZ — Parapharmacie Algérienne | Soins & Bien-être",
  description:
    "Pharma DZ, votre parapharmacie algérienne de confiance. Cosmétiques, compléments alimentaires, soins bébé et dermocosmétique. Livraison ZR Express & Yalidine dans les 58 wilayas.",
  keywords: [
    "parapharmacie",
    "Algérie",
    "cosmétique",
    "dermocosmétique",
    "compléments alimentaires",
    "livraison Yalidine",
    "ZR Express",
    "Pharma DZ",
  ],
  authors: [{ name: "Pharma DZ" }],
  openGraph: {
    title: "Pharma DZ — Parapharmacie Algérienne",
    description:
      "Soins, cosmétiques et bien-être. Livraison partout en Algérie via ZR Express & Yalidine.",
    siteName: "Pharma DZ",
    type: "website",
    locale: "fr_DZ",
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
          enableSystem={false}
          disableTransitionOnChange
        >
          {children}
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
