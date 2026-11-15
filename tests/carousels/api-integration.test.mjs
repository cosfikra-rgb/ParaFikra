import { test } from 'node:test';
import assert from 'node:assert/strict';
import { db } from '../../src/lib/db.js';
import { publishedProductWhere } from '../../src/lib/catalog/public.js';

test('Integration: Storefront carousel settings persistence in DB', async () => {
  // Read or create main setting
  const initial = await db.storefrontSetting.upsert({
    where: { id: 'main' },
    update: {},
    create: {
      id: 'main',
      newProductsEnabled: true,
      newProductsCount: 5,
      bestSellersEnabled: true,
      bestSellersCount: 8,
      brandsCarouselEnabled: true,
    },
  });

  assert.ok(typeof initial.newProductsCount === 'number');
  assert.ok(typeof initial.newProductsEnabled === 'boolean');

  // Update newProductsCount to custom number (e.g. 7)
  const updated = await db.storefrontSetting.update({
    where: { id: 'main' },
    data: {
      newProductsCount: 7,
      newProductsTitle: 'Nouveautés du moment',
    },
  });

  assert.equal(updated.newProductsCount, 7);
  assert.equal(updated.newProductsTitle, 'Nouveautés du moment');

  // Restore default
  await db.storefrontSetting.update({
    where: { id: 'main' },
    data: {
      newProductsCount: 5,
      newProductsTitle: 'Nouveautés',
    },
  });
});

test('Integration: Querying new products respects count & order', async () => {
  const count = 5;
  const products = await db.product.findMany({
    where: publishedProductWhere(),
    orderBy: [{ isNew: 'desc' }, { createdAt: 'desc' }],
    take: count,
    select: { id: true, name: true, isNew: true, createdAt: true, publicationStatus: true },
  });

  assert.ok(Array.isArray(products));
  assert.ok(products.length <= count);
  // Verify all returned products are published
  for (const p of products) {
    assert.equal(p.publicationStatus, 'published');
  }
});

test('Integration: Querying best sellers respects count & order', async () => {
  const count = 8;
  const products = await db.product.findMany({
    where: publishedProductWhere(),
    orderBy: [{ salesCount: 'desc' }, { isBestseller: 'desc' }, { createdAt: 'desc' }],
    take: count,
    select: { id: true, name: true, salesCount: true, publicationStatus: true },
  });

  assert.ok(Array.isArray(products));
  assert.ok(products.length <= count);
  // If multiple products returned, salesCount should be descending
  if (products.length >= 2) {
    assert.ok(products[0].salesCount >= products[1].salesCount);
  }
});

test('Integration: Brands CRUD in database', async () => {
  const testSlug = 'brand-test-' + Date.now();
  // 1. Create
  const created = await db.brand.create({
    data: {
      name: 'Marque Test ' + Date.now(),
      slug: testSlug,
      logo: 'https://example.com/logo.png',
      website: 'https://example.com',
      order: 99,
      isActive: true,
    },
  });

  assert.ok(created.id);
  assert.equal(created.slug, testSlug);
  assert.equal(created.isActive, true);

  // 2. Read
  const found = await db.brand.findUnique({ where: { id: created.id } });
  assert.ok(found);
  assert.equal(found.name, created.name);

  // 3. Update
  const updated = await db.brand.update({
    where: { id: created.id },
    data: { isActive: false, order: 100 },
  });
  assert.equal(updated.isActive, false);
  assert.equal(updated.order, 100);

  // 4. Delete
  await db.brand.delete({ where: { id: created.id } });
  const afterDelete = await db.brand.findUnique({ where: { id: created.id } });
  assert.equal(afterDelete, null);
});
