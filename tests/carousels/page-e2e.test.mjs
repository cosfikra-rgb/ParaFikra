import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { db } from '../../src/lib/db.js';

test('E2E: Home page renders carousels in exact required order', async () => {
  const { default: Home } = await import('../../src/app/page.tsx');
  const { AppRouterContext } = await import('next/dist/shared/lib/app-router-context.shared-runtime.js');

  const mockRouter = {
    back: () => {},
    forward: () => {},
    refresh: () => {},
    push: () => {},
    replace: () => {},
    prefetch: () => {},
  };

  const jsx = await Home();
  const html = renderToStaticMarkup(
    React.createElement(AppRouterContext.Provider, { value: mockRouter }, jsx)
  );

  // 1. Verify Nouveautés carousel is present
  const nouveautesPos = html.indexOf('id="nouveautes"');
  assert.ok(nouveautesPos !== -1, 'Nouveautés carousel section must be present');

  // 2. Verify "À chaque jour, son essentiel" is present
  const chaqueJourPos = html.indexOf('À chaque jour, son essentiel');
  assert.ok(chaqueJourPos !== -1, '"À chaque jour, son essentiel" catalog must be present');

  // 3. Verify Nouveautés is BEFORE "À chaque jour, son essentiel"
  assert.ok(
    nouveautesPos < chaqueJourPos,
    'Requirement violated: Nouveautés carousel MUST appear BEFORE "À chaque jour, son essentiel"'
  );

  // 4. Verify Meilleures Ventes is present and DOWN the products
  const meilleuresVentesPos = html.indexOf('id="meilleures-ventes"');
  assert.ok(meilleuresVentesPos !== -1, 'Meilleures Ventes carousel must be present');
  assert.ok(
    meilleuresVentesPos > chaqueJourPos,
    'Requirement violated: Meilleures Ventes carousel MUST appear DOWN the products'
  );

  // 5. Verify Marques carousel is present and DOWN the products
  const marquesPos = html.indexOf('id="marques"');
  assert.ok(marquesPos !== -1, 'Marques carousel must be present');
  assert.ok(
    marquesPos > chaqueJourPos,
    'Requirement violated: Marques carousel MUST appear DOWN the products'
  );

  // 6. Verify default count is 5 for new products
  // Count items inside nouveautes section
  const nouveautesSection = html.slice(nouveautesPos, chaqueJourPos);
  const slideCount = (nouveautesSection.match(/data-slot="carousel-item"/g) || []).length;
  assert.equal(slideCount, 5, 'Default new products count must be 5');
});

test('E2E: Disabled or empty carousels are completely hidden (never empty carousel)', async () => {
  const { default: Home } = await import('../../src/app/page.tsx');
  const { AppRouterContext } = await import('next/dist/shared/lib/app-router-context.shared-runtime.js');

  const mockRouter = { back: () => {}, forward: () => {}, refresh: () => {}, push: () => {}, replace: () => {}, prefetch: () => {} };

  // Temporarily disable carousels in database
  await db.storefrontSetting.update({
    where: { id: 'main' },
    data: {
      newProductsEnabled: false,
      bestSellersEnabled: false,
      brandsCarouselEnabled: false,
    },
  });

  try {
    const jsx = await Home();
    const html = renderToStaticMarkup(
      React.createElement(AppRouterContext.Provider, { value: mockRouter }, jsx)
    );

    assert.equal(html.indexOf('id="nouveautes"'), -1, 'Disabled nouveautes carousel must not be rendered');
    assert.equal(html.indexOf('id="meilleures-ventes"'), -1, 'Disabled meilleures-ventes carousel must not be rendered');
    assert.equal(html.indexOf('id="marques"'), -1, 'Disabled marques carousel must not be rendered');
    // But the catalog grid still renders
    assert.ok(html.includes('À chaque jour, son essentiel'), 'Main catalog grid must still render');
  } finally {
    // Re-enable carousels
    await db.storefrontSetting.update({
      where: { id: 'main' },
      data: {
        newProductsEnabled: true,
        newProductsCount: 5,
        bestSellersEnabled: true,
        bestSellersCount: 8,
        brandsCarouselEnabled: true,
      },
    });
  }
});
