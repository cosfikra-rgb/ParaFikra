import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// 1. Test Storefront Settings Route logic
test('Storefront Settings: returns defaults including 5 new products by default', async () => {
  const { GET, DEFAULTS } = await import('../../src/app/api/storefront/settings/route.ts');
  assert.equal(DEFAULTS.newProductsCount, 5, 'Default new products count must be 5');
  assert.equal(DEFAULTS.newProductsEnabled, true, 'Default new products must be enabled');
  assert.equal(DEFAULTS.bestSellersCount, 8, 'Default best sellers count must be 8');
  assert.equal(DEFAULTS.bestSellersEnabled, true, 'Default best sellers must be enabled');
  assert.equal(DEFAULTS.brandsCarouselEnabled, true, 'Default brands carousel must be enabled');
  assert.equal(DEFAULTS.newProductsTitle, 'Nouveautés');
  assert.equal(DEFAULTS.bestSellersTitle, 'Meilleures Ventes');
  assert.equal(DEFAULTS.brandsCarouselTitle, 'Nos Marques Partenaires');
});

// 2. Test Brands Route validation & logic
test('Brands Route: slug generation & validation', async () => {
  const { slugify } = await import('../../src/lib/format.ts');
  assert.equal(slugify('La Roche-Posay'), 'la-roche-posay');
  assert.equal(slugify('Avène Laboratoire'), 'avene-laboratoire');
  assert.equal(slugify('CeraVe DZ'), 'cerave-dz');
});

// 3. Test Empty Carousel behavior (Requirement: "if they empty dont show an enpty carousel")
test('ProductCarousel: returns null and renders NOTHING when products list is empty', async () => {
  const { ProductCarousel } = await import('../../src/components/store/product-carousel.tsx');

  // Empty array
  const htmlEmpty = renderToStaticMarkup(
    React.createElement(ProductCarousel, {
      id: 'nouveautes',
      eyebrow: 'NOUVEAUTÉS',
      title: 'Nouveautés',
      products: [],
    })
  );
  assert.equal(htmlEmpty, '', 'Empty products array must produce zero HTML output');

  // Null products
  const htmlNull = renderToStaticMarkup(
    React.createElement(ProductCarousel, {
      id: 'nouveautes',
      eyebrow: 'NOUVEAUTÉS',
      title: 'Nouveautés',
      products: null,
    })
  );
  assert.equal(htmlNull, '', 'Null products must produce zero HTML output');
});

test('BrandsCarousel: returns null and renders NOTHING when brands list is empty', async () => {
  const { BrandsCarousel } = await import('../../src/components/store/brands-carousel.tsx');

  // Empty array
  const htmlEmpty = renderToStaticMarkup(
    React.createElement(BrandsCarousel, {
      title: 'Nos Marques Partenaires',
      brands: [],
    })
  );
  assert.equal(htmlEmpty, '', 'Empty brands array must produce zero HTML output');

  // Null brands
  const htmlNull = renderToStaticMarkup(
    React.createElement(BrandsCarousel, {
      title: 'Nos Marques Partenaires',
      brands: null,
    })
  );
  assert.equal(htmlNull, '', 'Null brands must produce zero HTML output');
});

// 4. Test Carousel rendering when items are present
test('ProductCarousel: renders slides and title when products exist', async () => {
  const { ProductCarousel } = await import('../../src/components/store/product-carousel.tsx');
  const { AppRouterContext } = await import('next/dist/shared/lib/app-router-context.shared-runtime.js');

  const mockProduct = {
    id: 'prod-1',
    name: 'Sérum Éclat Vitamine C',
    slug: 'serum-eclat-vitamine-c',
    description: 'Sérum illuminateur',
    longDescription: null,
    brand: 'Laboratoire DZ',
    ingredients: null,
    usage: null,
    price: 3200,
    compareAtPrice: 4000,
    sku: 'SER-001',
    rating: 4.8,
    reviewCount: 12,
    salesCount: 45,
    isFeatured: true,
    isBestseller: true,
    isNew: true,
    prescriptionRequired: false,
    tags: 'soin,visage',
    landingPageImage: null,
    categoryId: 'cat-1',
    images: [{ id: 'img-1', url: '/placeholder.jpg', position: 0 }],
    brands: [],
    colors: [],
    sizes: [],
    variantGroups: [],
    inventory: { id: 'inv-1', quantity: 15, reserved: 0, lowStockThreshold: 5, location: null },
  };

  const mockRouter = {
    back: () => {},
    forward: () => {},
    refresh: () => {},
    push: () => {},
    replace: () => {},
    prefetch: () => {},
  };

  const html = renderToStaticMarkup(
    React.createElement(
      AppRouterContext.Provider,
      { value: mockRouter },
      React.createElement(ProductCarousel, {
        id: 'nouveautes',
        eyebrow: 'NOUVEAUTÉS',
        title: 'Nos Nouveautés Soins',
        subtitle: 'Les dernières innovations',
        products: [mockProduct],
      })
    )
  );

  assert.ok(html.includes('Nos Nouveautés Soins'), 'Title should be present');
  assert.ok(html.includes('NOUVEAUTÉS'), 'Eyebrow should be present');
  assert.ok(html.includes('Sérum Éclat Vitamine C'), 'Product name should be rendered in slide');
  assert.ok(html.includes('data-slot="carousel"'), 'Carousel region should be present');
});

test('FeaturedBannerCarousel: returns null and renders NOTHING when products list is empty', async () => {
  const { FeaturedBannerCarousel } = await import('../../src/components/store/featured-banner-carousel.tsx');
  const { AppRouterContext } = await import('next/dist/shared/lib/app-router-context.shared-runtime.js');

  const mockRouter = {
    back: () => {},
    forward: () => {},
    refresh: () => {},
    push: () => {},
    replace: () => {},
    prefetch: () => {},
  };

  // Empty array
  const htmlEmpty = renderToStaticMarkup(
    React.createElement(
      AppRouterContext.Provider,
      { value: mockRouter },
      React.createElement(FeaturedBannerCarousel, {
        id: 'nouveautes',
        title: 'Nouveautés',
        products: [],
      })
    )
  );
  assert.equal(htmlEmpty, '', 'Empty products array must produce zero HTML output in FeaturedBannerCarousel');

  // Null products
  const htmlNull = renderToStaticMarkup(
    React.createElement(
      AppRouterContext.Provider,
      { value: mockRouter },
      React.createElement(FeaturedBannerCarousel, {
        id: 'nouveautes',
        title: 'Nouveautés',
        products: null,
      })
    )
  );
  assert.equal(htmlNull, '', 'Null products must produce zero HTML output in FeaturedBannerCarousel');
});

test('FeaturedBannerCarousel: renders large image, title, and auto-slide structure when products exist', async () => {
  const { FeaturedBannerCarousel } = await import('../../src/components/store/featured-banner-carousel.tsx');
  const { AppRouterContext } = await import('next/dist/shared/lib/app-router-context.shared-runtime.js');

  const mockProduct = {
    id: 'prod-featured-1',
    name: 'Crème Hydratante Intense 50ML',
    slug: 'creme-hydratante-intense-50ml',
    description: 'Soin nourrissant aux céramides essentiels',
    longDescription: null,
    brand: 'CeraVe Laboratoire',
    ingredients: null,
    usage: null,
    price: 2800,
    compareAtPrice: 3500,
    sku: 'CR-001',
    rating: 4.9,
    reviewCount: 24,
    salesCount: 88,
    isFeatured: true,
    isBestseller: false,
    isNew: true,
    prescriptionRequired: false,
    tags: 'hydratation,visage',
    landingPageImage: null,
    categoryId: 'cat-1',
    images: [{ id: 'img-1', url: 'https://res.cloudinary.com/yistclaf/image/upload/sample.png', position: 0 }],
    brands: [{ id: 'b-1', name: 'CeraVe Laboratoire', position: 0, productId: 'prod-featured-1' }],
    colors: [],
    sizes: [],
    variantGroups: [],
    inventory: { id: 'inv-1', quantity: 10, reserved: 0, lowStockThreshold: 5, location: null },
  };

  const mockRouter = {
    back: () => {},
    forward: () => {},
    refresh: () => {},
    push: () => {},
    replace: () => {},
    prefetch: () => {},
  };

  const html = renderToStaticMarkup(
    React.createElement(
      AppRouterContext.Provider,
      { value: mockRouter },
      React.createElement(FeaturedBannerCarousel, {
        id: 'nouveautes',
        eyebrow: 'NOUVEAUTÉS',
        title: 'Nouveautés d\'Exception',
        subtitle: 'Grandes images et défilement automatique',
        products: [mockProduct],
      })
    )
  );

  assert.ok(html.includes('Nouveautés d&#x27;Exception') || html.includes('Nouveautés d\'Exception'), 'Title must be present');
  assert.ok(html.includes('Crème Hydratante Intense 50ML'), 'Product title must be present in slide');
  assert.ok(html.includes('Commander maintenant'), 'CTA button should be present');
  assert.ok(html.includes('sample.png'), 'Product image URL must be rendered in the slide');
});

test('BrandsCarousel: renders brand names and cards when brands exist', async () => {
  const { BrandsCarousel } = await import('../../src/components/store/brands-carousel.tsx');

  const mockBrand = {
    id: 'b-1',
    name: 'La Roche-Posay',
    slug: 'la-roche-posay',
    logo: 'https://example.com/lrp.png',
    website: 'https://laroche-posay.fr',
    order: 1,
    isActive: true,
  };

  const html = renderToStaticMarkup(
    React.createElement(BrandsCarousel, {
      title: 'Nos Marques & Laboratoires',
      subtitle: 'Partenaires officiels',
      brands: [mockBrand],
    })
  );

  assert.ok(html.includes('Nos Marques &amp; Laboratoires') || html.includes('Nos Marques & Laboratoires'), 'Title should be present');
  assert.ok(html.includes('La Roche-Posay'), 'Brand name should be rendered');
  assert.ok(html.includes('data-slot="carousel"'), 'Carousel structure should be present');
});
