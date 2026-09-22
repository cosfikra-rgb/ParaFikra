import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Mail, Phone } from "lucide-react";
import { Header } from "@/components/store/header";
import { Footer } from "@/components/store/footer";

export const metadata: Metadata = {
  title: "Politique de confidentialité | ParaFikra",
  description:
    "Politique de confidentialité de ParaFikra concernant les données collectées sur la boutique, les commandes et les campagnes publicitaires.",
  robots: {
    index: true,
    follow: true,
  },
};

const sections = [
  {
    title: "1. Responsable du traitement",
    body: [
      "ParaFikra exploite une boutique en ligne de parapharmacie en Algérie. Cette politique explique quelles informations peuvent être collectées lorsque vous consultez notre site, passez une commande ou interagissez avec nos publicités.",
      "Pour toute question liée à vos données personnelles, vous pouvez nous contacter par téléphone au 044 35 44 35.",
    ],
  },
  {
    title: "2. Données que nous collectons",
    body: [
      "Lorsque vous passez une commande, nous pouvons collecter votre nom, votre numéro de téléphone, votre wilaya, votre commune, votre adresse de livraison lorsqu'elle est fournie, les produits commandés et les informations nécessaires au suivi de la commande.",
      "Lorsque vous naviguez sur le site, nous pouvons collecter des informations techniques limitées comme les pages consultées, les paramètres de campagne publicitaire, la source de trafic et les événements de navigation nécessaires pour mesurer la performance de nos campagnes.",
    ],
  },
  {
    title: "3. Utilisation des données",
    body: [
      "Nous utilisons ces informations pour traiter les commandes, confirmer les achats, organiser la livraison, répondre aux demandes client, améliorer la boutique et mesurer l'efficacité de nos publicités.",
      "Les données publicitaires peuvent nous aider à comprendre quelles catégories ou quels produits intéressent les visiteurs afin d'améliorer nos offres et nos campagnes Meta.",
    ],
  },
  {
    title: "4. Publicités Meta et suivi",
    body: [
      "Notre site peut utiliser des outils Meta, comme le pixel Meta ou l'API Conversions, afin de mesurer les visites, les ajouts au panier, les commandes et les performances publicitaires.",
      "Ces outils peuvent traiter des informations techniques, des identifiants publicitaires, des paramètres de campagne et certains événements liés à votre navigation. Meta peut traiter ces données selon ses propres politiques.",
    ],
  },
  {
    title: "5. Partage des données",
    body: [
      "Nous ne vendons pas vos données personnelles. Nous pouvons partager les informations nécessaires avec nos prestataires techniques, services de livraison, outils d'hébergement, outils d'analyse ou plateformes publicitaires uniquement lorsque cela est utile au fonctionnement de la boutique.",
      "Chaque prestataire doit utiliser les informations uniquement pour le service demandé, dans la limite de ses propres obligations de sécurité et de confidentialité.",
    ],
  },
  {
    title: "6. Conservation et sécurité",
    body: [
      "Nous conservons les données de commande aussi longtemps que nécessaire pour gérer les ventes, le service client, les obligations administratives et les analyses internes.",
      "Nous mettons en place des mesures raisonnables pour protéger les informations contre l'accès non autorisé, la perte ou l'utilisation abusive.",
    ],
  },
  {
    title: "7. Vos droits",
    body: [
      "Vous pouvez demander l'accès, la rectification ou la suppression de vos données personnelles lorsque cela est applicable. Vous pouvez aussi nous demander des informations sur l'utilisation de vos données.",
      "Pour exercer ces droits, contactez-nous au 044 35 44 35 en précisant votre demande et les informations nécessaires pour retrouver votre commande.",
    ],
  },
  {
    title: "8. Mise à jour de cette politique",
    body: [
      "Cette politique peut être mise à jour lorsque nos services, nos outils publicitaires ou nos obligations changent. La version affichée sur cette page est la version applicable.",
    ],
  },
];

export default function PrivacyPolicyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#fbfaf7] text-foreground">
      <Header />
      <main className="flex-1">
        <section className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-5 py-14 sm:px-8 lg:py-20">
          <div className="flex flex-col gap-5">
            <Link
              href="/"
              className="inline-flex w-fit items-center gap-2 text-sm font-semibold uppercase tracking-[0.18em] text-muted-foreground transition hover:text-foreground"
            >
              <ArrowLeft size={16} />
              Retour à la boutique
            </Link>
            <div className="max-w-3xl">
              <p className="pf-eyebrow">ParaFikra</p>
              <h1 className="font-serif text-4xl leading-tight text-[#24372b] sm:text-5xl">
                Politique de confidentialité
              </h1>
              <p className="mt-5 text-base leading-8 text-muted-foreground sm:text-lg">
                Cette page explique comment ParaFikra collecte, utilise et protège
                les informations liées à la boutique, aux commandes et aux campagnes
                publicitaires.
              </p>
              <p className="mt-3 text-sm text-muted-foreground">
                Dernière mise à jour : 22 septembre 2026
              </p>
            </div>
          </div>

          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px]">
            <article className="space-y-5">
              {sections.map((section) => (
                <section
                  key={section.title}
                  className="rounded-lg border border-[#e6dfd3] bg-white p-6 shadow-sm"
                >
                  <h2 className="text-xl font-semibold text-[#24372b]">
                    {section.title}
                  </h2>
                  <div className="mt-4 space-y-3 text-sm leading-7 text-muted-foreground sm:text-base">
                    {section.body.map((paragraph) => (
                      <p key={paragraph}>{paragraph}</p>
                    ))}
                  </div>
                </section>
              ))}
            </article>

            <aside className="h-fit rounded-lg border border-[#e6dfd3] bg-white p-6 shadow-sm lg:sticky lg:top-28">
              <p className="pf-eyebrow">Contact</p>
              <h2 className="mt-2 text-xl font-semibold text-[#24372b]">
                Questions sur vos données ?
              </h2>
              <div className="mt-5 space-y-3 text-sm text-muted-foreground">
                <a
                  href="tel:044354435"
                  className="flex items-center gap-3 rounded-md border border-[#ede7dd] px-3 py-2 transition hover:border-[#24372b] hover:text-[#24372b]"
                >
                  <Phone size={16} />
                  044 35 44 35
                </a>
                <a
                  href="mailto:contact@parafikra.dz"
                  className="flex items-center gap-3 rounded-md border border-[#ede7dd] px-3 py-2 transition hover:border-[#24372b] hover:text-[#24372b]"
                >
                  <Mail size={16} />
                  contact@parafikra.dz
                </a>
              </div>
            </aside>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
