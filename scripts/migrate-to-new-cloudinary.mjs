/**
 * Direct Cloudinary-to-Cloudinary migration script.
 * Migrates images from old account (uc21s70w) to new account (yistclaf).
 * Usage: node scripts/migrate-to-new-cloudinary.mjs [--limit=100]
 */
import { v2 as cloudinary } from "cloudinary";
import { PrismaClient } from "@prisma/client";
import { config } from "dotenv";

config({ path: ".env.local", override: true });
config({ path: ".env" });

const NEW_CLOUDINARY_URL = "cloudinary://553299783542527:RPIJy3vEpr6SkeSD2tUMSZ1iQNs@yistclaf";
process.env.CLOUDINARY_URL = NEW_CLOUDINARY_URL;
cloudinary.config(true);

const prisma = new PrismaClient();

function getPublicIdFromUrl(url) {
  try {
    const cleanUrl = url.split("?")[0];
    const match = cleanUrl.match(/\/upload\/(?:v\d+\/)?(.+?)(?:\.[a-zA-Z0-9]+)?$/);
    if (match && match[1]) {
      return match[1];
    }
    const parts = cleanUrl.split("/");
    const filename = parts[parts.length - 1].replace(/\.[^.]+$/, "");
    return `parafikra/catalog/${filename}`;
  } catch {
    return `parafikra/catalog/img_${Date.now()}`;
  }
}

async function uploadToNewCloudinary(oldUrl) {
  const publicId = getPublicIdFromUrl(oldUrl);
  const result = await cloudinary.uploader.upload(oldUrl, {
    public_id: publicId,
    overwrite: true,
    resource_type: "image",
  });
  return result.secure_url;
}

// Concurrency pool helper
async function pMap(items, mapper, concurrency = 10) {
  const results = new Array(items.length);
  let index = 0;
  async function worker() {
    while (index < items.length) {
      const i = index++;
      try {
        results[i] = await mapper(items[i], i);
      } catch (err) {
        console.error(`Error processing item ${i} (${items[i]}):`, err.message);
        results[i] = null;
      }
    }
  }
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

async function main() {
  const args = process.argv.slice(2);
  const limitArg = args.find((a) => a.startsWith("--limit="));
  const limit = limitArg ? parseInt(limitArg.split("=")[1], 10) : undefined;

  console.log(`=== Migration vers Cloudinary yistclaf ===`);
  const oldImages = await prisma.productImage.findMany({
    where: {
      url: { contains: "uc21s70w" },
    },
    take: limit,
  });

  console.log(`Trouvé ${oldImages.length} images à migrer vers yistclaf...`);
  if (oldImages.length === 0) {
    console.log("Aucune image à migrer.");
    return;
  }

  // Deduplicate URLs to avoid re-uploading identical files
  const uniqueUrls = Array.from(new Set(oldImages.map((img) => img.url)));
  console.log(`${uniqueUrls.length} URLs uniques à transférer...`);

  const urlMap = new Map();
  let doneCount = 0;

  await pMap(
    uniqueUrls,
    async (url, idx) => {
      try {
        const newUrl = await uploadToNewCloudinary(url);
        urlMap.set(url, newUrl);
        doneCount++;
        if (doneCount % 50 === 0 || doneCount === uniqueUrls.length) {
          console.log(`Transféré ${doneCount}/${uniqueUrls.length} images...`);
        }
      } catch (err) {
        console.error(`Échec upload: ${url}`, err.message);
      }
    },
    15,
  );

  console.log(`Uploads terminés. Mise à jour de la base de données...`);
  let updatedCount = 0;
  for (const img of oldImages) {
    const newUrl = urlMap.get(img.url);
    if (newUrl && newUrl !== img.url) {
      await prisma.productImage.update({
        where: { id: img.id },
        data: { url: newUrl },
      });
      updatedCount++;
    }
  }

  // Also check product landing page images
  const landingProducts = await prisma.product.findMany({
    where: { landingPageImage: { contains: "uc21s70w" } },
  });
  for (const p of landingProducts) {
    if (p.landingPageImage) {
      let newUrl = urlMap.get(p.landingPageImage);
      if (!newUrl) {
        newUrl = await uploadToNewCloudinary(p.landingPageImage).catch(() => null);
      }
      if (newUrl) {
        await prisma.product.update({
          where: { id: p.id },
          data: { landingPageImage: newUrl },
        });
      }
    }
  }

  console.log(`✓ Migration terminée avec succès ! ${updatedCount} lignes mises à jour dans la base de données.`);
}

main()
  .catch((err) => {
    console.error("Erreur critique:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
