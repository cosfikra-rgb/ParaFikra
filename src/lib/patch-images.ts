/**
 * Patch: give each product a distinct second image so the gallery actually
 * shows different photos. Run once: `bun run src/lib/patch-images.ts`
 */
import { db } from "./db";

async function main() {
  const products = await db.product.findMany({
    include: { images: { orderBy: { position: "asc" } } },
  });

  // Pool of available product images
  const pool = [
    "/products/serum-1.jpg",
    "/products/cream-1.jpg",
    "/products/supplement-1.jpg",
    "/products/sunscreen-1.jpg",
    "/products/shampoo-1.jpg",
    "/products/baby-1.jpg",
    "/products/mask-1.jpg",
    "/products/lipstick-1.jpg",
  ];

  for (const p of products) {
    const primary = p.images[0]?.url ?? pool[0];
    // pick a different image as secondary
    const primaryIdx = pool.indexOf(primary);
    const secondary = pool[(primaryIdx + 1) % pool.length];

    // delete existing images beyond position 0, then add one distinct secondary
    await db.productImage.deleteMany({
      where: { productId: p.id, position: { gte: 1 } },
    });
    await db.productImage.create({
      data: {
        url: secondary,
        alt: `${p.name} — vue 2`,
        position: 1,
        productId: p.id,
      },
    });
    // a third image for variety
    const tertiary = pool[(primaryIdx + 3) % pool.length];
    await db.productImage.create({
      data: {
        url: tertiary,
        alt: `${p.name} — vue 3`,
        position: 2,
        productId: p.id,
      },
    });
    console.log(`  ✓ ${p.name} → ${primary}, ${secondary}, ${tertiary}`);
  }

  console.log("✅ Images patched");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
