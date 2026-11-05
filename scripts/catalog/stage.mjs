/** Photo-only import. --apply writes; --publish enables eligible lots without manual review. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { PrismaClient } from '@prisma/client';
import nextEnv from '@next/env';
import { v2 as cloudinary } from 'cloudinary';

export function validateManifest(manifest) {
  if (manifest.schemaVersion !== 1 || !Array.isArray(manifest.products) || !manifest.products.length || manifest.rejected?.length) throw Error('Manifest invalide ou lignes rejetées non résolues.');
  const productKeys = new Set(), lotKeys = new Set();
  for (const p of manifest.products) {
    if (!/^pfp_[a-f0-9]{24}$/.test(p.importKey) || productKeys.has(p.importKey) || !p.name || !p.fingerprint || !p.lots?.length || p.publicationStatus !== 'draft') throw Error('Produit invalide/dupliqué.');
    productKeys.add(p.importKey);
    if (!p.images?.length || p.images.some(i => !/^[a-f0-9]{64}$/.test(i.sha256) || !i.filename)) throw Error(`Photo obligatoire : ${p.name}`);
    if (!p.categories?.length) throw Error(`Catégorie à résoudre avant staging : ${p.name}`);
    for (const lot of p.lots) {
      if (!/^pfl_[a-f0-9]{24}$/.test(lot.importKey) || lotKeys.has(lot.importKey) || !lot.fingerprint || !lot.label || !Array.isArray(lot.reviewFlags) || !lot.sourceData || lot.isEnabled !== false) throw Error('Lot invalide/dupliqué.');
      lotKeys.add(lot.importKey);
      if (![lot.price, lot.costPrice].every(n => Number.isFinite(n) && n >= 0) || !Number.isSafeInteger(lot.quantity) || lot.quantity < 0 || lot.quantity > 2147483647) throw Error('Prix/quantité invalide.');
      if (lot.expiresAt && (!/^\d{4}-\d{2}-\d{2}$/.test(lot.expiresAt) || Number.isNaN(Date.parse(lot.expiresAt)))) throw Error('Date invalide.');
    }
  }
}

export async function stageManifest(db, manifest, imageUrls = new Map(), onProgress = () => {}, options = {}) {
  validateManifest(manifest);
  const skipExisting = Boolean(options.skipExisting);
  // Preflight the complete batch before writes. A changed snapshot must never reset sold stock.
  const previous = await db.product.findMany({
    where: {
      OR: [
        { importKey: { in: manifest.products.map(p => p.importKey) } },
        ...(skipExisting ? [{ name: { in: manifest.products.map(p => p.name) } }] : [])
      ]
    },
    select: { id: true, name: true, importKey: true, importFingerprint: true }
  });
  const knownKeys = new Set(previous.map(p => p.importKey).filter(Boolean));
  const knownNames = new Set(previous.map(p => p.name.trim().toLowerCase()));
  const knownFingerprints = new Map(previous.filter(p => p.importKey).map(p => [p.importKey, p.importFingerprint]));

  if (!skipExisting) {
    for (const p of manifest.products) {
      if (knownFingerprints.has(p.importKey) && knownFingerprints.get(p.importKey) !== p.fingerprint) {
        throw Error(`Snapshot différent : ${p.name}. Réconciliation de stock requise, aucun écrasement automatique.`);
      }
    }
  }

  const isExisting = (p) => knownKeys.has(p.importKey) || (skipExisting && knownNames.has(p.name.trim().toLowerCase()));
  const pending = manifest.products.filter(p => !isExisting(p));
  for (const p of pending) if (p.images.some(i => !imageUrls.has(i.sha256))) throw Error(`Photo non téléversée : ${p.name}`);
  const skipped = manifest.products.length - pending.length;
  let created = 0;

  // Pre-resolve all categories once before batch transactions
  const categoryIds = new Map();
  for (const category of new Map(pending.map(p => [p.categories[0].slug, p.categories[0]])).values()) {
    const saved = await db.category.upsert({ where: { slug: category.slug }, create: { ...category }, update: {} });
    categoryIds.set(category.slug, saved.id);
  }

  const batchSize = 50;
  for (let offset = 0; offset < pending.length; offset += batchSize) {
    const batch = pending.slice(offset, offset + batchSize);
    await db.$transaction(async tx => {
      const products = [], lots = [], inventories = [], movements = [], images = [];
      for (const p of batch) {
        const productId = crypto.randomUUID(), inventoryId = crypto.randomUUID();
        const quantity = p.lots.reduce((sum, l) => sum + l.quantity, 0);
        if (quantity > 2147483647) throw Error('Quantité totale trop grande');
        products.push({
          id: productId,
          importKey: p.importKey,
          importFingerprint: p.fingerprint,
          name: p.name,
          description: p.description ?? '',
          slug: p.importKey.replace('pfp_', 'catalogue-'),
          sku: p.importKey.toUpperCase(),
          categoryId: categoryIds.get(p.categories[0].slug),
          publicationStatus: 'draft',
          reviewFlags: p.reviewFlags,
          price: Math.min(...p.lots.map(l => l.price)),
          costPrice: 0,
        });
        lots.push(...p.lots.map(({ importKey, fingerprint, label, lotNumber, barcode, expiresAt, price, costPrice, quantity, reviewFlags, sourceData }) => ({
          productId, importKey, fingerprint, label, lotNumber, barcode,
          expiresAt: expiresAt ? new Date(`${expiresAt}T00:00:00Z`) : null,
          price, costPrice, quantity, reviewFlags, sourceData, isEnabled: false
        })));
        inventories.push({ id: inventoryId, productId, quantity, location: 'Import catalogue' });
        movements.push({ inventoryId, type: 'set', delta: quantity, resultingQty: quantity, reason: 'Import initial par lots' });
        images.push(...(p.images ?? []).filter(i => imageUrls.has(i.sha256)).map((i, position) => ({ productId, url: imageUrls.get(i.sha256), alt: p.name, position })));
      }
      await tx.product.createMany({ data: products });
      await tx.productLot.createMany({ data: lots });
      await tx.inventory.createMany({ data: inventories });
      await tx.inventoryMovement.createMany({ data: movements });
      if (images.length) await tx.productImage.createMany({ data: images });
    }, { timeout: 120000, maxWait: 20000 });
    created += batch.length;
    onProgress({ phase: 'products', created, skipped, total: manifest.products.length });
  }
  return { created, skipped };
}

export async function publishManifest(db, manifest, options = {}) {
  validateManifest(manifest);
  const now = options instanceof Date ? options : (options.now instanceof Date ? options.now : new Date());
  const skipExisting = Boolean(options?.skipExisting);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Algiers', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  return db.$transaction(async tx => {
    const products = await tx.product.findMany({ where: { importKey: { in: manifest.products.map(p => p.importKey) } }, include: { images: true, lots: true } });
    if (!skipExisting && products.length !== manifest.products.length) throw Error('Import incomplet : publication annulée.');
    const expected = new Map(manifest.products.map(p => [p.importKey, p.fingerprint]));
    for (const p of products) {
      if (!skipExisting && p.importFingerprint !== expected.get(p.importKey)) throw Error(`Snapshot/photo à résoudre : ${p.name}`);
      if (!p.images.length) throw Error(`Photo manquante : ${p.name}`);
    }
    // Published or archived products are untouched: reruns cannot re-enable a manually disabled lot.
    const drafts = products.filter(p => p.publicationStatus === 'draft');
    const blocked = new Set(['blocked_in_source', 'source_stock_conflict', 'source_restriction_to_verify']);
    const lots = drafts.flatMap(p => p.lots);
    const eligible = lots.filter(l => l.quantity > 0 && l.price > 0 && (!l.expiresAt || l.expiresAt.toISOString().slice(0,10) >= today) && !(Array.isArray(l.reviewFlags) ? l.reviewFlags : []).some(f => blocked.has(f)));
    const enabled = await tx.productLot.updateMany({ where: { id: { in: eligible.map(l => l.id) }, isEnabled: false }, data: { isEnabled: true } });
    const published = await tx.product.updateMany({ where: { id: { in: drafts.map(p => p.id) }, publicationStatus: 'draft' }, data: { publicationStatus: 'published' } });
    return { published: published.count, enabledLots: enabled.count, excludedLots: lots.length - eligible.length, unchanged: products.length - drafts.length };
  }, { isolationLevel: 'Serializable', timeout: 120000, maxWait: 20000 });
}

async function main() {
  const args = process.argv.slice(2);
  const get = flag => args[args.indexOf(flag) + 1];
  if (!args.includes('--manifest')) throw Error('Usage: node scripts/catalog/stage.mjs --manifest PRIVATE.json [--env-file .env.local --images DIR --apply --publish --skip-existing]');
  const manifest = JSON.parse(await fs.readFile(get('--manifest'), 'utf8'));
  validateManifest(manifest);
  const skipExisting = args.includes('--skip-existing');

  if (!args.includes('--apply')) {
    console.log(JSON.stringify({
      mode: 'dry-run',
      ...manifest.summary,
      skipExisting,
      publication: args.includes('--publish') ? 'directe, lots admissibles uniquement' : 'brouillons',
      note: 'Aucune connexion en base, aucun upload. --apply --publish importe et publie sans révision manuelle.'
    }, null, 2));
    return;
  }

  nextEnv.loadEnvConfig(process.cwd());
  if (args.includes('--env-file')) Object.assign(process.env, parseEnv(await fs.readFile(get('--env-file'), 'utf8')));
  if (!/^postgres(?:ql)?:\/\//.test(process.env.DATABASE_URL ?? '')) throw Error('DATABASE_URL doit cibler PostgreSQL. Vérifier les variables du shell avant import.');

  const db = new PrismaClient();
  try {
    // Check existing products in DB
    const old = await db.product.findMany({
      where: {
        OR: [
          { importKey: { in: manifest.products.map(p => p.importKey) } },
          ...(skipExisting ? [{ name: { in: manifest.products.map(p => p.name) } }] : [])
        ]
      },
      select: { id: true, name: true, importKey: true, importFingerprint: true }
    });
    const knownKeys = new Set(old.map(p => p.importKey).filter(Boolean));
    const knownNames = new Set(old.map(p => p.name.trim().toLowerCase()));
    const knownFingerprints = new Map(old.filter(p => p.importKey).map(p => [p.importKey, p.importFingerprint]));

    if (!skipExisting) {
      for (const p of manifest.products) {
        if (knownFingerprints.has(p.importKey) && knownFingerprints.get(p.importKey) !== p.fingerprint) {
          throw Error(`Snapshot différent : ${p.name}. Staging annulé.`);
        }
      }
    }

    const isExisting = (p) => knownKeys.has(p.importKey) || (skipExisting && knownNames.has(p.name.trim().toLowerCase()));
    const pendingProducts = manifest.products.filter(p => !isExisting(p));
    console.log(JSON.stringify({
      totalInManifest: manifest.products.length,
      alreadyInDb: manifest.products.length - pendingProducts.length,
      toCreate: pendingProducts.length
    }));

    // Cache uploaded image URLs in output/catalog/uploaded-images.json
    const cachePath = path.resolve('output/catalog/uploaded-images.json');
    let cachedUrls = {};
    try { cachedUrls = JSON.parse(await fs.readFile(cachePath, 'utf8')); } catch {}
    const urls = new Map(Object.entries(cachedUrls));

    if (args.includes('--images')) {
      const imageDir = path.resolve(get('--images'));
      const pendingImages = [...new Map(
        pendingProducts
          .flatMap(p => p.images ?? [])
          .filter(i => !urls.has(i.sha256))
          .map(i => [i.sha256, i])
      ).values()];

      // Verify each pending image file before uploading
      for (const i of pendingImages) {
        if (path.basename(i.filename) !== i.filename) throw Error('Nom image invalide');
        const bytes = await fs.readFile(path.join(imageDir, i.filename));
        if (bytes.length > 8 * 1024 * 1024 || crypto.createHash('sha256').update(bytes).digest('hex') !== i.sha256) throw Error(`Image modifiée : ${i.filename}`);
      }

      if (!process.env.CLOUDINARY_URL) throw Error('CLOUDINARY_URL manquant');
      let credentials;
      try { credentials = new URL(process.env.CLOUDINARY_URL); } catch { throw Error('CLOUDINARY_URL invalide'); }
      if (credentials.protocol !== 'cloudinary:' || !credentials.username || !credentials.password || !credentials.hostname) throw Error('CLOUDINARY_URL invalide');
      cloudinary.config({ cloud_name: credentials.hostname, api_key: decodeURIComponent(credentials.username), api_secret: decodeURIComponent(credentials.password), secure: true });

      console.log(JSON.stringify({ phase: 'images', alreadyCached: urls.size, remainingToUpload: pendingImages.length }));

      if (pendingImages.length > 0) {
        const concurrency = 15;
        let completed = 0;
        let lastReported = 0;
        async function uploadWithRetry(item, attempts = 3) {
          for (let a = 1; a <= attempts; a++) {
            try {
              const result = await cloudinary.uploader.upload(path.join(imageDir, item.filename), {
                public_id: `parafikra/catalog/${item.sha256}`,
                overwrite: false,
                resource_type: 'image',
                timeout: 60000
              });
              urls.set(item.sha256, result.secure_url);
              cachedUrls[item.sha256] = result.secure_url;
              completed++;
              if (completed - lastReported >= 50 || completed === pendingImages.length) {
                lastReported = completed;
                console.log(JSON.stringify({ phase: 'images', uploaded: completed, total: pendingImages.length }));
                await fs.writeFile(cachePath, JSON.stringify(cachedUrls, null, 2));
              }
              return;
            } catch (err) {
              const msg = err?.message || err?.error?.message || String(err);
              if (a === attempts) throw Error(`Cloudinary upload failed for ${item.filename}: ${msg}`);
              await new Promise(r => setTimeout(r, 2000 * a));
            }
          }
        }

        let idx = 0;
        async function worker() {
          while (idx < pendingImages.length) {
            const current = pendingImages[idx++];
            await uploadWithRetry(current);
          }
        }
        await Promise.all(Array.from({ length: Math.min(concurrency, pendingImages.length) }, worker));
        await fs.writeFile(cachePath, JSON.stringify(cachedUrls, null, 2));
      }
    } else if (pendingProducts.some(p => p.images?.length && !urls.has(p.images[0].sha256))) {
      throw Error('Fournir --images pour conserver les photos associées. Aucun produit créé.');
    }

    console.log(JSON.stringify(await stageManifest(db, manifest, urls, progress => console.log(JSON.stringify(progress)), { skipExisting })));
    if (args.includes('--publish')) console.log(JSON.stringify(await publishManifest(db, manifest, { skipExisting })));
  } finally {
    await db.$disconnect();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(e => { console.error(e.message); process.exitCode = 1; });
