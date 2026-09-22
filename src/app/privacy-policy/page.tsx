import type { Metadata } from "next";
import { Header } from "@/components/store/header";
import { Footer } from "@/components/store/footer";
import { PrivacyPolicyContent } from "@/components/store/privacy-policy-content";

export const metadata: Metadata = {
  title: "Politique de confidentialité | ParaFikra",
  description:
    "Politique de confidentialité de ParaFikra concernant les données collectées sur la boutique, les commandes et les campagnes publicitaires.",
  robots: {
    index: true,
    follow: true,
  },
};

export default function PrivacyPolicyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#fbfaf7] text-foreground">
      <Header />
      <PrivacyPolicyContent />
      <Footer />
    </div>
  );
}
