/**
 * Pharma DZ — seed script
 * Run with: bun run src/lib/seed.ts
 */
import { db } from "./db";

async function main() {
  console.log("🌱 Seeding Pharma DZ…");

  // Clean
  await db.inventoryMovement.deleteMany();
  await db.inventory.deleteMany();
  await db.orderItem.deleteMany();
  await db.order.deleteMany();
  await db.colorVariant.deleteMany();
  await db.productImage.deleteMany();
  await db.product.deleteMany();
  await db.category.deleteMany();
  await db.admin.deleteMany();
  await db.metaConnection.deleteMany();
  await db.coupon.deleteMany();

  // ── Admin ──────────────────────────────────────────────
  await db.admin.create({
    data: {
      email: "admin@pharmadz.dz",
      name: "Admin Pharma DZ",
      // NOTE: plaintext for demo only — hash in production with bcrypt
      password: "pharma2025",
      role: "admin",
    },
  });

  // ── Categories ─────────────────────────────────────────
  const categories = [
    { name: "Dermocosmétique", slug: "dermocosmetique", description: "Soins de la peau dermatologiques : Avène, Bioderma, La Roche-Posay.", icon: "Sparkles", color: "#0B5C3B", order: 1 },
    { name: "Visage", slug: "visage", description: "Nettoyants, sérums, crèmes de jour et de nuit.", icon: "Droplet", color: "#1FA374", order: 2 },
    { name: "Compléments alimentaires", slug: "complements-alimentaires", description: "Vitamines, minéraux et compléments pour le bien-être.", icon: "Pill", color: "#C8102E", order: 3 },
    { name: "Solaire", slug: "solaire", description: "Protection solaire SPF 50+ et après-soleil.", icon: "Sun", color: "#E8A33D", order: 4 },
    { name: "Cheveux", slug: "cheveux", description: "Shampoings, soins anti-chute et huiles capillaires.", icon: "Wind", color: "#7C5CBF", order: 5 },
    { name: "Bébé & Maman", slug: "bebe-maman", description: "Soins doux pour bébé et futures mamans.", icon: "Baby", color: "#F2A6B0", order: 6 },
    { name: "Maquillage", slug: "maquillage", description: "Rouges à lèvres, fonds de teint et mascaras.", icon: "Brush", color: "#B23A6E", order: 7 },
    { name: "Hygiène", slug: "hygiene", description: "Gels douche, dentifrices et soins bucco-dentaires.", icon: "ShowerHead", color: "#3D9BC4", order: 8 },
  ];
  for (const c of categories) {
    await db.category.create({ data: c });
  }

  // ── Products ──────────────────────────────────────────
  type SeedProduct = {
    name: string;
    categorySlug: string;
    brand: string;
    price: number;
    compareAt?: number;
    cost: number;
    description: string;
    longDescription: string;
    ingredients: string;
    usage: string;
    img: string;
    colors?: { name: string; hex: string }[];
    flags?: { featured?: boolean; bestseller?: boolean; isNew?: boolean };
    stock: number;
    rating: number;
    reviews: number;
    sales: number;
  };

  const products: SeedProduct[] = [
    {
      name: "Sérum Éclat Vitamine C 30ml",
      categorySlug: "visage",
      brand: "Pharma DZ Lab",
      price: 3200,
      compareAt: 3900,
      cost: 1450,
      description: "Sérum anti-taches concentré en vitamine C pour un teint unifié et lumineux.",
      longDescription: "Ce séreur haute tolérance associe 15% de vitamine C stabilisée à l'acide hyaluronique pour corriger les taches pigmentaires, raviver l'éclat et lisser la peau. Formulé sans parfum ni alcool, il convient aux peaux sensibles.",
      ingredients: "Aqua, Ascorbyl Glucoside, Propylene Glycol, Sodium Hyaluronate, Glycerin, Panthenol, Allantoin, Xanthan Gum, Phenoxyethanol.",
      usage: "Appliquer 4 à 5 gouttes matin et/ou soir sur peau propre, avant la crème hydratante. Éviter le contour des yeux. SPF le jour.",
      img: "/products/serum-1.jpg",
      colors: [{ name: "Boîte Verte", hex: "#0B5C3B" }, { name: "Boîte Blanche", hex: "#F7F4ED" }],
      flags: { featured: true, bestseller: true },
      stock: 84,
      rating: 4.8,
      reviews: 213,
      sales: 540,
    },
    {
      name: "Crème Hydratante Acide Hyaluronique 50ml",
      categorySlug: "dermocosmetique",
      brand: "Avène DZ",
      price: 2750,
      compareAt: 3100,
      cost: 1200,
      description: "Crème hydratante 24h pour peaux sensibles à l'acide hyaluronique.",
      longDescription: "Une formule légère, non grasse, qui réhydrate intensément la peau grâce à un complexe d'acide hyaluronique de bas et haut poids moléculaire. Apaise et repulpe dès la première application.",
      ingredients: "Aqua, Glycerin, Sodium Hyaluronate, Avene Thermal Spring Water, Squalane, Niacinamide, Panthenol, Tocopherol.",
      usage: "Appliquer matin et soir sur le visage et le cou parfaitement nettoyés.",
      img: "/products/cream-1.jpg",
      colors: [{ name: "Pot 50ml", hex: "#1FA374" }],
      flags: { featured: true, bestseller: true },
      stock: 120,
      rating: 4.7,
      reviews: 187,
      sales: 410,
    },
    {
      name: "Vitamine D3 1000UI — 90 Gélules",
      categorySlug: "complements-alimentaires",
      brand: "NutriPharma DZ",
      price: 1900,
      compareAt: 2200,
      cost: 700,
      description: "Complément vitamine D3 pour la santé osseuse et immunitaire.",
      longDescription: "La vitamine D3 contribue au maintien d'une ossature normale et au fonctionnement normal du système immunitaire. Idéale pendant l'hiver et pour les personnes peu exposées au soleil.",
      ingredients: "Huile de tournesol, Cholécalciférol (Vitamine D3), Gélatine, Glycérine.",
      usage: "1 gélule par jour avec un repas, à avaler avec un grand verre d'eau.",
      img: "/products/supplement-1.jpg",
      colors: [{ name: "Boîte 90", hex: "#C8102E" }, { name: "Boîte 180", hex: "#0B5C3B" }],
      flags: { featured: true, bestseller: true },
      stock: 200,
      rating: 4.9,
      reviews: 342,
      sales: 880,
    },
    {
      name: "Écran Solaire SPF50+ Invisible 40ml",
      categorySlug: "solaire",
      brand: "Photoderm DZ",
      price: 3400,
      cost: 1600,
      description: "Protection SPF50+ à finition invisible, résistant à l'eau.",
      longDescription: "Très haute protection UVA/UVB avec une texture fluide, non grasse et invisible. Cellules biologiques protégées contre les radicaux libres. Parfait sous le maquillage.",
      ingredients: "Aqua, Dibutyl Adipate, Diethylamino Hydroxybenzoyl Hexyl Benzoate, Bis-Ethylhexyloxyphenol Methoxyphenyl Triazine, Glycerin.",
      usage: "Appliquer généreusement avant l'exposition. Renouveler toutes les 2 heures et après la baignade.",
      img: "/products/sunscreen-1.jpg",
      colors: [{ name: "Tube 40ml", hex: "#E8A33D" }],
      flags: { isNew: true, featured: true },
      stock: 65,
      rating: 4.6,
      reviews: 98,
      sales: 156,
    },
    {
      name: "Shampoing Anti-Pelliculaire 250ml",
      categorySlug: "cheveux",
      brand: "Kelual DZ",
      price: 1650,
      compareAt: 1950,
      cost: 620,
      description: "Shampoing traitant pellicules et démangeaisons du cuir chevelu.",
      longDescription: "Élimine durablement les pellicules et apaise les démangeaisons dès la première utilisation. Respecte l'équilibre du cuir chevelu sensible.",
      ingredients: "Aqua, Sodium Laureth Sulfate, Piroctone Olamine, Zinc Pyrithione, Glycerin, Citric Acid.",
      usage: "Appliquer sur cheveux humides, masser, laisser agir 3 minutes puis rincer. À utiliser 3 fois par semaine.",
      img: "/products/shampoo-1.jpg",
      colors: [{ name: "Flacon 250ml", hex: "#7C5CBF" }],
      flags: { bestseller: true },
      stock: 95,
      rating: 4.5,
      reviews: 142,
      sales: 320,
    },
    {
      name: "Huile de Soin Bébé Bio 200ml",
      categorySlug: "bebe-maman",
      brand: "Mustela DZ",
      price: 2100,
      cost: 880,
      description: "Huile de soin douce pour la peau fragile du bébé.",
      longDescription: "À base d'huile d'amande douce bio et de vitamine E, cette huile protège, hydrate et enveloppe la peau de bébé d'une couche nourrissante. Sans parfum.",
      ingredients: "Prunus Amygdalus Dulcis Oil, Caprylic/Capric Triglyceride, Tocopherol, Helianthus Annuus Seed Oil.",
      usage: "Masser délicatement sur la peau sèche du bébé, idéalement après le bain.",
      img: "/products/baby-1.jpg",
      colors: [{ name: "Flacon 200ml", hex: "#F2A6B0" }],
      flags: { featured: true, isNew: true },
      stock: 72,
      rating: 4.9,
      reviews: 167,
      sales: 280,
    },
    {
      name: "Masque Tissu Hydratant x5",
      categorySlug: "visage",
      brand: "Pharma DZ Lab",
      price: 1400,
      cost: 480,
      description: "Lot de 5 masques tissu à l'acide hyaluronique pour 15 min d'hydratation intense.",
      longDescription: "Imprégnés d'un sérum concentré en acide hyaluronique et aloe vera, ces masques offrent une hydratation intense en 15 minutes. Peau repulpée et éclatante.",
      ingredients: "Aqua, Aloe Barbadensis Leaf Juice, Sodium Hyaluronate, Glycerin, Panthenol, Niacinamide.",
      usage: "Appliquer sur peau nettoyée, laisser poser 15 minutes, masser l'excédent puis ne pas rincer.",
      img: "/products/mask-1.jpg",
      colors: [{ name: "Lot x5", hex: "#1FA374" }, { name: "Lot x10", hex: "#0B5C3B" }],
      flags: { isNew: true },
      stock: 48,
      rating: 4.4,
      reviews: 76,
      sales: 130,
    },
    {
      name: "Rouge à Lèvres Mat — Teinte Naturelle",
      categorySlug: "maquillage",
      brand: "Lumière DZ",
      price: 1800,
      compareAt: 2100,
      cost: 620,
      description: "Rouge à lèvres mat longue tenue, fini velouté non desséchant.",
      longDescription: "Une formule crémeuse qui glisse et se transforme en voile mat velouté. Tenue 8h sans dessécher les lèvres grâce à l'huile de jojoba.",
      ingredients: "Isododecane, Trimethylsiloxysilicate, Synthetic Wax, Jojoba Oil, Tocopherol.",
      usage: "Appliquer du centre vers l'extérieur. Renouveler selon desired.",
      img: "/products/lipstick-1.jpg",
      colors: [
        { name: "Rouge Alger", hex: "#C8102E" },
        { name: "Nude Sahara", hex: "#C68E5E" },
        { name: "Rose Tlemcen", hex: "#D86A8C" },
        { name: "Prune Kabyle", hex: "#6E2A4E" },
      ],
      flags: { featured: true, bestseller: true },
      stock: 156,
      rating: 4.6,
      reviews: 203,
      sales: 470,
    },
    // Lower stock items to show inventory warnings
    {
      name: "Gel Nettoyant Doux 200ml",
      categorySlug: "hygiene",
      brand: "Avène DZ",
      price: 1250,
      cost: 480,
      description: "Gel nettoyant sans savon pour peaux sensibles.",
      longDescription: "Nettoie en douceur sans dessécher. Protège le film hydrolipidique de la peau.",
      ingredients: "Aqua, Cocamidopropyl Betaine, Coco-Glucoside, Glycerin, Avene Thermal Spring Water.",
      usage: "Faire mousser sur visage humide, rincer abondamment.",
      img: "/products/cream-1.jpg",
      colors: [{ name: "Flacon 200ml", hex: "#3D9BC4" }],
      flags: {},
      stock: 7,
      rating: 4.3,
      reviews: 54,
      sales: 210,
    },
    {
      name: "Dentifrice Blanchissant 75ml",
      categorySlug: "hygiene",
      brand: "Pharma DZ",
      price: 650,
      cost: 230,
      description: "Dentifrice blanchissant au charbon actif.",
      longDescription: "Élimine les taches de café et tabac tout en protégeant l'émail. Goût menthe fraîche.",
      ingredients: "Aqua, Hydrated Silica, Glycerin, Charcoal Powder, Sodium Fluoride, Menthol.",
      usage: "Brosser les dents 2 à 3 fois par jour pendant 2 minutes.",
      img: "/products/supplement-1.jpg",
      colors: [{ name: "Tube 75ml", hex: "#3D9BC4" }],
      flags: {},
      stock: 12,
      rating: 4.2,
      reviews: 31,
      sales: 180,
    },
    {
      name: "Contour des Yeux Anti-Cernes 15ml",
      categorySlug: "visage",
      brand: "Pharma DZ Lab",
      price: 2950,
      compareAt: 3400,
      cost: 1100,
      description: "Soin contour des yeux défatiguant, cernes et poches réduits.",
      longDescription: "Caféine et peptides décongestionnants pour un regard reposé dès le réveil. Acide hyaluronique pour lisser les ridules.",
      ingredients: "Aqua, Caffeine, Niacinamide, Sodium Hyaluronate, Palmitoyl Tripeptide-1, Panthenol.",
      usage: "Tapoter délicatement le matin et le soir autour de l'œil.",
      img: "/products/serum-1.jpg",
      colors: [{ name: "Tube 15ml", hex: "#0B5C3B" }],
      flags: { isNew: true },
      stock: 38,
      rating: 4.7,
      reviews: 89,
      sales: 145,
    },
    {
      name: "Magnésium Marin 300mg — 60 Comprimés",
      categorySlug: "complements-alimentaires",
      brand: "NutriPharma DZ",
      price: 1650,
      cost: 540,
      description: "Magnésium marin contre fatigue et stress.",
      longDescription: "Issu de l'eau de mer, ce magnésium marin contribue à réduire la fatigue et au fonctionnement normal du système nerveux.",
      ingredients: "Magnesium Hydroxide, Bulking Agent, Anti-caking Agent.",
      usage: "2 comprimés par jour avec un grand verre d'eau.",
      img: "/products/supplement-1.jpg",
      colors: [{ name: "Boîte 60", hex: "#C8102E" }],
      flags: { bestseller: true },
      stock: 0,
      rating: 4.5,
      reviews: 121,
      sales: 260,
    },
  ];

  const slugify = (s: string) =>
    s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

  for (const p of products) {
    const category = await db.category.findUnique({ where: { slug: p.categorySlug } });
    if (!category) continue;
    const slug = `${slugify(p.name)}-${Math.random().toString(36).slice(2, 7)}`;
    const product = await db.product.create({
      data: {
        name: p.name,
        slug,
        description: p.description,
        longDescription: p.longDescription,
        brand: p.brand,
        ingredients: p.ingredients,
        usage: p.usage,
        price: p.price,
        compareAtPrice: p.compareAt ?? null,
        costPrice: p.cost,
        sku: `PDZ-${Math.floor(1000 + Math.random() * 9000)}`,
        rating: p.rating,
        reviewCount: p.reviews,
        salesCount: p.sales,
        isFeatured: p.flags?.featured ?? false,
        isBestseller: p.flags?.bestseller ?? false,
        isNew: p.flags?.isNew ?? false,
        prescriptionRequired: false,
        tags: "parapharmacie,algerie",
        categoryId: category.id,
        images: {
          create: [
            { url: p.img, alt: p.name, position: 0 },
            { url: p.img.replace(/(-1\.jpg|-1\.png)$/, "-1.jpg"), alt: `${p.name} 2`, position: 1 },
          ],
        },
        colors: {
          create: (p.colors ?? [{ name: "Standard", hex: "#0B5C3B" }]).map((c) => ({
            name: c.name,
            hex: c.hex,
            stock: p.stock,
          })),
        },
        inventory: {
          create: {
            quantity: p.stock,
            lowStockThreshold: 15,
            location: "Dépôt Alger",
          },
        },
      },
    });
    console.log(`  ✓ ${product.name}`);
  }

  // ── Coupon ────────────────────────────────────────────
  await db.coupon.create({
    data: {
      code: "DZ10",
      type: "percent",
      value: 10,
      active: true,
      expiresAt: new Date(Date.now() + 30 * 86400000),
      usageLimit: 500,
    },
  });

  // ── A few mock orders for KPI charts ───────────────────
  const wilayas = ["Alger", "Oran", "Constantine", "Blida", "Béjaïa", "Sétif", "Annaba", "Tizi Ouzou"];
  const statuses = ["pending", "confirmed", "preparing", "shipped", "delivered", "delivered", "delivered", "cancelled"];
  const carriersList = ["yalidine", "zrexpress", "yalidine", "zrexpress", null];
  const firstNames = ["Yacine", "Amel", "Mohamed", "Fatima", "Karim", "Sofiane", "Nadia", "Riad", "Imene", "Bilal"];
  const lastNames = ["Benali", "Cherif", "Hamdi", "Boumediene", "Saadi", "Khaled", "Mansouri", "Belkacem"];
  const productRows = await db.product.findMany({ include: { images: true } });
  for (let i = 0; i < 60; i++) {
    const daysAgo = Math.floor(Math.random() * 14);
    const createdAt = new Date(Date.now() - daysAgo * 86400000 - Math.random() * 86400000);
    const prod = productRows[Math.floor(Math.random() * productRows.length)];
    const qty = 1 + Math.floor(Math.random() * 3);
    const subtotal = prod.price * qty;
    const shipping = 400 + Math.floor(Math.random() * 400);
    const carrier = carriersList[Math.floor(Math.random() * carriersList.length)];
    const status = statuses[Math.floor(Math.random() * statuses.length)];
    const order = await db.order.create({
      data: {
        orderNumber: `PDZ${createdAt.getFullYear()}${String(i + 1).padStart(4, "0")}`,
        status,
        customerName: `${firstNames[i % firstNames.length]} ${lastNames[i % lastNames.length]}`,
        customerPhone: `0${5 + Math.floor(Math.random() * 5)}${Math.floor(10000000 + Math.random() * 89999999)}`,
        wilaya: wilayas[i % wilayas.length],
        commune: wilayas[i % wilayas.length],
        address: `Cité ${100 + i}, ${wilayas[i % wilayas.length]}`,
        subtotal,
        shippingCost: shipping,
        discount: 0,
        total: subtotal + shipping,
        paymentMethod: "cod",
        carrier,
        trackingNumber: carrier ? `${carrier === "yalidine" ? "YAL" : "ZRE"}${Math.floor(10000000 + Math.random() * 89999999)}` : null,
        deliveryStatus: status === "delivered" ? "delivered" : status === "shipped" ? "in_transit" : "pending",
        utmSource: Math.random() > 0.4 ? "facebook" : "direct",
        utmCampaign: Math.random() > 0.4 ? "DZ — Soins Visage (Prospection)" : null,
        items: {
          create: {
            productId: prod.id,
            productName: prod.name,
            productImage: prod.images[0]?.url,
            unitPrice: prod.price,
            quantity: qty,
          },
        },
      },
    });
    void order;
  }

  console.log("✅ Seed complete!");
  console.log("   Admin: admin@pharmadz.dz / pharma2025");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
