/** Explicit staging only: creates drafts with disabled lots. Never publishes or deletes. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import nextEnv from '@next/env';
import { v2 as cloudinary } from 'cloudinary';

export function validateManifest(manifest) {
  if (manifest.schemaVersion !== 1 || !Array.isArray(manifest.products) || !manifest.products.length || manifest.rejected?.length) throw Error('Manifest invalide ou lignes rejetées non résolues.');
  const productKeys = new Set(), lotKeys = new Set();
  for (const p of manifest.products) {
    if (!/^pfp_[a-f0-9]{24}$/.test(p.importKey) || productKeys.has(p.importKey) || !p.name || !p.fingerprint || !p.lots?.length || p.publicationStatus !== 'draft') throw Error('Produit invalide/dupliqué.');
    productKeys.add(p.importKey);
    if (!p.categories?.length) throw Error(`Catégorie à résoudre avant staging : ${p.name}`);
    for (const lot of p.lots) {
      if (!/^pfl_[a-f0-9]{24}$/.test(lot.importKey) || lotKeys.has(lot.importKey) || !lot.fingerprint || !lot.label || !Array.isArray(lot.reviewFlags) || !lot.sourceData || lot.isEnabled !== false) throw Error('Lot invalide/dupliqué.');
      lotKeys.add(lot.importKey);
      if (![lot.price, lot.costPrice].every(n => Number.isFinite(n) && n >= 0) || !Number.isSafeInteger(lot.quantity) || lot.quantity < 0 || lot.quantity > 2147483647) throw Error('Prix/quantité invalide.');
      if (lot.expiresAt && (!/^\d{4}-\d{2}-\d{2}$/.test(lot.expiresAt) || Number.isNaN(Date.parse(lot.expiresAt)))) throw Error('Date invalide.');
    }
  }
}

export async function stageManifest(db, manifest, imageUrls = new Map(), onProgress = () => {}) {
  validateManifest(manifest);
  // Preflight the complete batch before writes. A changed snapshot must never reset sold stock.
  const previous = await db.product.findMany({ where: { importKey: { in: manifest.products.map(p => p.importKey) } }, select: { importKey: true, importFingerprint: true } });
  const known = new Map(previous.map(p => [p.importKey, p.importFingerprint]));
  for (const p of manifest.products) if (known.has(p.importKey) && known.get(p.importKey) !== p.fingerprint) throw Error(`Snapshot différent : ${p.name}. Réconciliation de stock requise, aucun écrasement automatique.`);
  let created = 0;
  const pending = manifest.products.filter(p => !known.has(p.importKey));
  const skipped = manifest.products.length - pending.length;
  for (let offset = 0; offset < pending.length; offset += 100) {
    const batch = pending.slice(offset, offset + 100);
    await db.$transaction(async tx => {
      const categoryIds = new Map();
      for (const category of new Map(batch.map(p => [p.categories[0].slug, p.categories[0]])).values()) {
        const saved = await tx.category.upsert({ where: { slug: category.slug }, create: { ...category }, update: {} });
        categoryIds.set(category.slug, saved.id);
      }
      const products = [], lots = [], inventories = [], movements = [], images = [];
      for (const p of batch) {
        const productId = crypto.randomUUID(), inventoryId = crypto.randomUUID();
        const quantity = p.lots.reduce((sum, l) => sum + l.quantity, 0);
        if (quantity > 2147483647) throw Error('Quantité totale trop grande');
        products.push({
        id: productId,
        importKey: p.importKey, importFingerprint: p.fingerprint,
        name: p.name, description: p.description ?? '', slug: p.importKey.replace('pfp_', 'catalogue-'), sku: p.importKey.toUpperCase(),
        categoryId: categoryIds.get(p.categories[0].slug), publicationStatus: 'draft', reviewFlags: p.reviewFlags,
        price: Math.min(...p.lots.map(l => l.price)), costPrice: 0,
        });
        lots.push(...p.lots.map(({ importKey, fingerprint, label, lotNumber, barcode, expiresAt, price, costPrice, quantity, reviewFlags, sourceData }) => ({ productId, importKey, fingerprint, label, lotNumber, barcode, expiresAt: expiresAt ? new Date(`${expiresAt}T00:00:00Z`) : null, price, costPrice, quantity, reviewFlags, sourceData, isEnabled: false })));
        inventories.push({ id: inventoryId, productId, quantity, location: 'Import catalogue' });
        movements.push({ inventoryId, type: 'set', delta: quantity, resultingQty: quantity, reason: 'Import initial par lots' });
        images.push(...(p.images ?? []).filter(i => imageUrls.has(i.sha256)).map((i, position) => ({ productId, url: imageUrls.get(i.sha256), alt: p.name, position })));
      }
      await tx.product.createMany({ data: products });
      await tx.productLot.createMany({ data: lots });
      await tx.inventory.createMany({ data: inventories });
      await tx.inventoryMovement.createMany({ data: movements });
      if (images.length) await tx.productImage.createMany({ data: images });
    }, { timeout: 30000 });
    created += batch.length;
    onProgress({ phase: 'products', created, skipped, total: manifest.products.length });
  }
  return { created, skipped };
}

async function main() {
  const args = process.argv.slice(2);
  const get = flag => args[args.indexOf(flag) + 1];
  if (!args.includes('--manifest')) throw Error('Usage: node scripts/catalog/stage.mjs --manifest PRIVATE.json [--apply --images DIR]');
  const manifest = JSON.parse(await fs.readFile(get('--manifest'), 'utf8'));
  validateManifest(manifest);
  if (!args.includes('--apply')) { console.log(JSON.stringify({ mode: 'dry-run', ...manifest.summary, note: 'Aucune connexion en base, aucun upload. --apply crée uniquement des brouillons.' }, null, 2)); return; }
  nextEnv.loadEnvConfig(process.cwd());
  if (!/^postgres(?:ql)?:\/\//.test(process.env.DATABASE_URL ?? '')) throw Error('DATABASE_URL doit cibler PostgreSQL. Vérifier les variables du shell avant import.');
  const db = new PrismaClient();
  try {
    // Do all conflict checks before any external image upload.
    const old = await db.product.findMany({ where: { importKey: { in: manifest.products.map(p => p.importKey) } }, select: { importKey: true, importFingerprint: true } });
    const known = new Map(old.map(p => [p.importKey, p.importFingerprint]));
    for (const p of manifest.products) if (known.has(p.importKey) && known.get(p.importKey) !== p.fingerprint) throw Error(`Snapshot différent : ${p.name}. Staging annulé.`);
    const urls = new Map();
    if (args.includes('--images')) {
      const imageDir = path.resolve(get('--images'));
      const pending = [...new Map(manifest.products.filter(p => !known.has(p.importKey)).flatMap(p => p.images ?? []).map(i => [i.sha256, i])).values()];
      // Verify every image before uploading any of them.
      for (const i of pending) {
        if (path.basename(i.filename) !== i.filename) throw Error('Nom image invalide');
        const bytes = await fs.readFile(path.join(imageDir, i.filename));
        if (bytes.length > 8 * 1024 * 1024 || crypto.createHash('sha256').update(bytes).digest('hex') !== i.sha256) throw Error(`Image modifiée : ${i.filename}`);
      }
      if (!process.env.CLOUDINARY_URL) throw Error('CLOUDINARY_URL manquant');
      let credentials;
      try { credentials = new URL(process.env.CLOUDINARY_URL); } catch { throw Error('CLOUDINARY_URL invalide'); }
      if (credentials.protocol !== 'cloudinary:' || !credentials.username || !credentials.password || !credentials.hostname) throw Error('CLOUDINARY_URL invalide');
      cloudinary.config({ cloud_name: credentials.hostname, api_key: decodeURIComponent(credentials.username), api_secret: decodeURIComponent(credentials.password), secure: true });
      console.log(JSON.stringify({ phase: 'images', total: pending.length }));
      for (const i of pending) {
        const result = await cloudinary.uploader.upload(path.join(imageDir, i.filename), { public_id: `parafikra/catalog/${i.sha256}`, overwrite: false, resource_type: 'image' });
        urls.set(i.sha256, result.secure_url);
        if (urls.size % 25 === 0 || urls.size === pending.length) console.log(JSON.stringify({ phase: 'images', uploaded: urls.size, total: pending.length }));
      }
    } else if (manifest.products.some(p => p.images?.length && !known.has(p.importKey))) {
      throw Error('Fournir --images pour conserver les photos associées. Aucun produit créé.');
    }
    console.log(JSON.stringify(await stageManifest(db, manifest, urls, progress => console.log(JSON.stringify(progress)))));
  } finally { await db.$disconnect(); }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(e => { console.error(e.message); process.exitCode = 1; });
