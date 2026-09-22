"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, Mail, Phone } from "lucide-react";
import { useLanguage } from "@/components/store/language-provider";
import { useStorefrontSettings } from "@/components/store/storefront-settings-provider";

const content = {
  fr: {
    back: "Retour à la boutique",
    title: "Politique de confidentialité",
    intro: "Cette page explique comment ParaFikra collecte, utilise et protège les informations liées à la boutique, aux commandes, au programme d’affiliation et aux campagnes publicitaires.",
    updated: "Dernière mise à jour : 22 septembre 2026",
    contact: "Contact",
    question: "Questions sur vos données ?",
    sections: [
      ["1. Responsable du traitement", "ParaFikra exploite une boutique en ligne de parapharmacie en Algérie. Cette politique décrit les informations traitées lorsque vous consultez le site, passez une commande, rejoignez notre programme d’affiliation ou interagissez avec nos publicités."],
      ["2. Données que nous collectons", "Nous pouvons collecter votre nom, numéro de téléphone, wilaya, commune, adresse lorsqu’elle est fournie et les informations de commande. Pour l’affiliation, nous collectons l’adresse email et, si vous le renseignez, votre nom. Nous pouvons aussi recevoir les pages consultées, la source de trafic et les événements utiles à la mesure publicitaire."],
      ["3. Utilisation des données", "Ces informations servent à traiter et confirmer les commandes, organiser la livraison, répondre aux demandes, gérer le programme d’affiliation, envoyer aux affiliés les communications demandées, améliorer la boutique et mesurer l’efficacité des campagnes."],
      ["4. Publicités Meta et suivi", "Le site peut utiliser le pixel Meta et l’API Conversions pour mesurer les consultations de produits et catégories, les ajouts au panier et les achats. Meta peut traiter ces données selon ses propres politiques."],
      ["5. Partage des données", "Nous ne vendons pas vos données. Les informations strictement nécessaires peuvent être confiées à nos prestataires d’hébergement, de livraison, d’email, d’analyse ou de publicité pour assurer le service demandé."],
      ["6. Conservation et sécurité", "Nous conservons les données pendant la durée nécessaire à la gestion des ventes, du service client, de l’affiliation et de nos obligations administratives. Des mesures raisonnables protègent ces informations contre l’accès non autorisé."],
      ["7. Vos droits", "Vous pouvez demander l’accès, la rectification ou la suppression de vos données lorsque cela est applicable. Contactez-nous avec les informations nécessaires pour identifier votre demande."],
      ["8. Mise à jour de cette politique", "Cette politique peut évoluer avec nos services, nos outils publicitaires ou nos obligations. La version affichée sur cette page est la version applicable."],
    ],
  },
  ar: {
    back: "العودة إلى المتجر",
    title: "سياسة الخصوصية",
    intro: "توضح هذه الصفحة كيف تجمع بارافكرة المعلومات المتعلقة بالمتجر والطلبات وبرنامج الشراكة والحملات الإعلانية، وكيف تستخدمها وتحميها.",
    updated: "آخر تحديث: 22 سبتمبر 2026",
    contact: "التواصل",
    question: "لديكم سؤال حول بياناتكم؟",
    sections: [
      ["1. المسؤول عن معالجة البيانات", "تدير بارافكرة متجراً إلكترونياً لمنتجات البارافارماسي في الجزائر. تشرح هذه السياسة البيانات التي نعالجها عند تصفح الموقع أو تقديم طلب أو الانضمام إلى برنامج الشراكة أو التفاعل مع إعلاناتنا."],
      ["2. البيانات التي نجمعها", "قد نجمع الاسم ورقم الهاتف والولاية والبلدية والعنوان عند تقديمه ومعلومات الطلب. وفي برنامج الشراكة نجمع البريد الإلكتروني والاسم إن تم إدخاله. وقد نستقبل أيضاً الصفحات التي تمت زيارتها ومصدر الزيارة والأحداث اللازمة لقياس الإعلانات."],
      ["3. كيف نستخدم البيانات", "نستخدم المعلومات لمعالجة الطلبات وتأكيدها وتنظيم التوصيل والرد على العملاء وإدارة برنامج الشراكة وإرسال الرسائل المطلوبة للشركاء وتحسين المتجر وقياس أداء الحملات."],
      ["4. إعلانات ميتا والتتبع", "قد يستخدم الموقع بيكسل ميتا وواجهة Conversions API لقياس زيارات المنتجات والفئات والإضافة إلى السلة وعمليات الشراء. وقد تعالج ميتا هذه البيانات وفق سياساتها الخاصة."],
      ["5. مشاركة البيانات", "لا نبيع بياناتكم. يمكن مشاركة المعلومات الضرورية فقط مع خدمات الاستضافة والتوصيل والبريد الإلكتروني والتحليل والإعلانات لتنفيذ الخدمة المطلوبة."],
      ["6. الحفظ والأمان", "نحتفظ بالبيانات للمدة اللازمة لإدارة المبيعات وخدمة العملاء وبرنامج الشراكة والالتزامات الإدارية، ونتخذ إجراءات معقولة لحمايتها من الوصول غير المصرح به."],
      ["7. حقوقكم", "يمكنكم طلب الاطلاع على بياناتكم أو تصحيحها أو حذفها عندما يكون ذلك قابلاً للتطبيق. تواصلوا معنا مع المعلومات اللازمة لتحديد طلبكم."],
      ["8. تحديث السياسة", "قد تتغير هذه السياسة مع تطور خدماتنا أو أدواتنا الإعلانية أو التزاماتنا. النسخة المعروضة هنا هي النسخة المعمول بها."],
    ],
  },
} as const;

export function PrivacyPolicyContent() {
  const { language } = useLanguage();
  const settings = useStorefrontSettings();
  const page = content[language];
  const sections: ReadonlyArray<readonly [string, string]> = page.sections;
  const BackIcon = language === "ar" ? ArrowRight : ArrowLeft;

  return (
    <main className="flex-1">
      <section className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-5 py-14 sm:px-8 lg:py-20">
        <div className="flex flex-col gap-5">
          <Link href="/" className="inline-flex w-fit items-center gap-2 text-sm font-semibold uppercase tracking-[0.18em] text-muted-foreground transition hover:text-foreground">
            <BackIcon size={16} /> {page.back}
          </Link>
          <div className="max-w-3xl">
            <p className="pf-eyebrow">ParaFikra</p>
            <h1 className="font-serif text-4xl leading-tight text-[#24372b] sm:text-5xl">{page.title}</h1>
            <p className="mt-5 text-base leading-8 text-muted-foreground sm:text-lg">{page.intro}</p>
            <p className="mt-3 text-sm text-muted-foreground">{page.updated}</p>
          </div>
        </div>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px]">
          <article className="space-y-5">
            {sections.map(([title, body]) => (
              <section key={title} className="rounded-lg border border-[#e6dfd3] bg-white p-6 shadow-sm">
                <h2 className="text-xl font-semibold text-[#24372b]">{title}</h2>
                <p className="mt-4 text-sm leading-7 text-muted-foreground sm:text-base">{body}</p>
              </section>
            ))}
          </article>
          <aside className="h-fit rounded-lg border border-[#e6dfd3] bg-white p-6 shadow-sm lg:sticky lg:top-28">
            <p className="pf-eyebrow">{page.contact}</p>
            <h2 className="mt-2 text-xl font-semibold text-[#24372b]">{page.question}</h2>
            <div className="mt-5 space-y-3 text-sm text-muted-foreground">
              <a href={`tel:${settings.phone}`} className="flex items-center gap-3 rounded-md border border-[#ede7dd] px-3 py-2 transition hover:border-[#24372b] hover:text-[#24372b]"><Phone size={16} />{settings.phone}</a>
              {settings.affiliateEmail && <a href={`mailto:${settings.affiliateEmail}`} className="flex items-center gap-3 rounded-md border border-[#ede7dd] px-3 py-2 transition hover:border-[#24372b] hover:text-[#24372b]"><Mail size={16} />{settings.affiliateEmail}</a>}
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}
