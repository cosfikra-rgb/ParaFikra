// Règle client du 24/12/2026 : un produit à 0 reste visible, en rupture, non commandable.
// CATALOG_TEST_DATABASE_URL=postgresql://…/x_test npx tsx --test tests/catalog/zero-stock.test.mjs
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const url = new URL(process.env.CATALOG_TEST_DATABASE_URL || 'http://invalid');
if (!['127.0.0.1','localhost'].includes(url.hostname) || !url.pathname.endsWith('_test')) throw Error('Use an isolated local *_test database via CATALOG_TEST_DATABASE_URL');
process.env.DATABASE_URL = url.href;
const { PrismaClient } = await import('@prisma/client');
const { NextRequest } = await import('next/server.js');
const { reserveCart } = await import('../../src/lib/catalog/checkout.ts');
const { publicProduct, publishedProductWhere } = await import('../../src/lib/catalog/public.ts');
const { reviewProduct } = await import('../../src/lib/catalog/review.ts');
const { planSync } = await import('../../src/lib/catalog/sync-plan.ts');
const { applySyncPlan } = await import('../../src/lib/catalog/sync-apply.ts');
const { GET } = await import('../../src/app/api/products/route.ts');
const db = new PrismaClient({ datasources: { db: { url: url.href } } });
after(() => db.$disconnect());

const include = { lots: true, inventory: true };
const id = () => randomUUID().replaceAll('-', '');
const category = await db.category.upsert({ where: { slug: 'zero-stock' }, update: {}, create: { name: 'Zero stock', slug: 'zero-stock' } });
async function product({ imported = true, price = 100, lots = [] } = {}) {
  const key = id();
  return db.product.create({ include, data: {
    name: `P ${key}`, slug: key, description: '', sku: key, price, categoryId: category.id, codeProduit: key, ...(imported ? { importKey: key } : {}),
    inventory: { create: { quantity: lots.reduce((n, l) => n + l.quantity, 0) } },
    lots: { create: lots.map(l => ({ importKey: id(), fingerprint: id(), label: 'Lot', lotNumber: 'A', price: 100, costPrice: 50, isEnabled: l.quantity > 0, reviewFlags: [], sourceData: {}, ...l })) },
  } });
}
const reload = pid => db.product.findUnique({ where: { id: pid }, include });
const visible = async pid => (await db.product.count({ where: { id: pid, ...publishedProductWhere() } })) === 1;
const buy = (p, lotId) => db.$transaction(tx => reserveCart(tx, [{ productId: p.id, lotId, quantity: 1 }]));
const sync = async (p, quantity) => {
  const site = await reload(p.id);
  const plan = planSync([{ codeProduit: p.codeProduit, name: p.name, lots: [{ lotNumber: 'A', barcode: null, expiresAt: null, quantity, price: 100, costPrice: 50, blocked: false }] }], [site]);
  const report = await db.$transaction(tx => applySyncPlan(tx, plan, 'test'));
  return { plan, report, after: await reload(p.id) };
};

test('depleted products are visible but cannot be ordered', async () => {
  for (const p of [await product({ lots: [{ quantity: 0 }] }), await product({ imported: false, lots: [{ quantity: 0 }] }), await product({ imported: false }),
    await product({ lots: [{ quantity: 4, expiresAt: new Date('2020-01-01') }] })]) {
    assert.ok(await visible(p.id));
    const shown = publicProduct(p);
    assert.equal(shown.inventory.quantity, 0); assert.equal(shown.price, 100);
    await assert.rejects(() => buy(p, p.lots[0]?.id));
  }
});
test('withheld stock and unpriced imports stay hidden', async () => {
  assert.equal(await visible((await product({ lots: [{ quantity: 5, isEnabled: false }] })).id), false);
  assert.equal(await visible((await product({ price: 0, lots: [{ quantity: 0, price: 0 }] })).id), false);
});
test('sync at 0 keeps the product, and the next sync with stock makes it orderable', async () => {
  const p = await product({ lots: [{ quantity: 3 }] });
  const zero = await sync(p, 0);
  assert.equal(zero.report.outOfStock, 1); assert.equal(zero.plan.outOfStock.length, 1);
  assert.equal(zero.after.publicationStatus, 'published'); assert.equal(zero.after.inventory.quantity, 0); assert.equal(zero.after.price, 100);
  assert.ok(await visible(p.id)); await assert.rejects(() => buy(p, p.lots[0].id));
  const back = await sync(p, 7);
  assert.equal(back.report.outOfStock, 0); assert.equal(back.after.inventory.quantity, 7); assert.equal(back.after.lots.length, 1);
  await buy(p, p.lots[0].id);
});
test('a published product at 0 can be edited, but not published without a price', async () => {
  const p = await product({ lots: [{ quantity: 0 }] });
  const body = { name: 'Renamed', categoryId: p.categoryId, publicationStatus: 'published', lots: p.lots.map(l => ({ ...l, updatedAt: l.updatedAt.toISOString() })) };
  const saved = await db.$transaction(tx => reviewProduct(tx, p.id, body, 'test'));
  assert.equal(saved.name, 'Renamed'); assert.equal(saved.price, 100);
  const q = await product({ price: 0, lots: [{ quantity: 0, price: 0 }] });
  await assert.rejects(() => db.$transaction(tx => reviewProduct(tx, q.id, { ...body, lots: q.lots.map(l => ({ ...l, updatedAt: l.updatedAt.toISOString() })) }, 'test')), /prix/);
});
test('listing, price filters and sorting handle products without saleable lots', async () => {
  const cat = await db.category.create({ data: { name: id(), slug: id() } });
  const sold = await product({ price: 40, lots: [{ quantity: 0, price: 40 }] }), stock = await product({ price: 90, lots: [{ quantity: 2, price: 90 }] });
  await db.product.updateMany({ where: { id: { in: [sold.id, stock.id] } }, data: { categoryId: cat.id } });
  const list = async q => (await GET(new NextRequest(`http://x/api/products?category=${cat.slug}${q}`))).json();
  const asc = await list('&sort=price-asc');
  assert.deepEqual(asc.products.map(p => p.id), [sold.id, stock.id]); assert.deepEqual(asc.facets, { priceMin: 40, priceMax: 90 });
  assert.deepEqual((await list('&maxPrice=50')).products.map(p => p.id), [sold.id]);
  assert.deepEqual((await list('&inStock=true')).products.map(p => p.id), [stock.id]);
});
test('sync reuses a lot whose identity was edited by hand instead of failing on its key', async () => {
  const p = await product();
  await sync(p, 5);
  const [lot] = (await reload(p.id)).lots;
  await db.productLot.update({ where: { id: lot.id }, data: { lotNumber: 'EDITED' } });
  const { after: synced } = await sync(p, 8);
  assert.equal(synced.lots.length, 1); assert.equal(synced.lots[0].id, lot.id); assert.equal(synced.lots[0].quantity, 8);
  assert.equal(synced.lots[0].lotNumber, 'A'); assert.equal(synced.inventory.quantity, 8);
});
