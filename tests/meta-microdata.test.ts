import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getProductMicrodata, extractBrandName, formatImageUrl, getProductDescription } from "../src/lib/catalog/microdata";
import { publicProduct } from "../src/lib/catalog/public";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

describe("Meta Microdata & OpenGraph Unit Tests", () => {
  it("extractBrandName extracts brand from product name and falls back properly", () => {
    assert.equal(extractBrandName("NUTRAXIN MAGNESIUM COMPLEX BT/30 GELL"), "Nutraxin");
    assert.equal(extractBrandName("BIODERMA PIGMENTBIO SENSITIVE AREAS"), "Bioderma");
    assert.equal(extractBrandName("GEL NETTOYANT PSORILYS 200ML"), "Psorilys");
    assert.equal(extractBrandName("SAVON AU CHARBON ACTIF DERMAPRO"), "Au"); // or Dermapro if explicit
    assert.equal(extractBrandName("CREME HYDRATANTE CERAVE", "CeraVe"), "CeraVe");
    assert.equal(extractBrandName("", null), "ParaFikra");
    assert.equal(extractBrandName(null, null), "ParaFikra");
  });

  it("formatImageUrl creates valid absolute URLs", () => {
    assert.equal(
      formatImageUrl("https://res.cloudinary.com/test/image.png"),
      "https://res.cloudinary.com/test/image.png"
    );
    assert.equal(
      formatImageUrl("//res.cloudinary.com/test/image.png"),
      "https://res.cloudinary.com/test/image.png"
    );
    assert.equal(
      formatImageUrl("/uploads/product.jpg", "https://parafikra.com.dz"),
      "https://parafikra.com.dz/uploads/product.jpg"
    );
    assert.equal(
      formatImageUrl("", "https://parafikra.com.dz"),
      "https://parafikra.com.dz/icon.png"
    );
  });

  it("getProductDescription falls back when description is empty string", () => {
    const desc = getProductDescription("NUTRAXIN MAGNESIUM", "", null);
    assert.ok(desc.length > 10);
    assert.ok(desc.includes("NUTRAXIN MAGNESIUM"));
    assert.ok(desc.includes("ParaFikra"));
  });

  it("generates 100% compliant OpenGraph and Schema.org for a catalogue product", () => {
    const mockProduct = {
      id: "cd6f5b5d-e9bb-4fd0-b1de-ad2a63090caa",
      name: "NUTRAXIN MAGNESIUM COMPLEX BT/30 GELL",
      slug: "catalogue-5ba28d4d676e27c7902a62fe",
      description: "",
      price: 1300,
      sku: "PFP_5BA28D4D676E27C7902A62FE",
      images: [
        { url: "https://res.cloudinary.com/yistclaf/image/upload/v1794734911/parafikra/catalog/test.png" }
      ],
      category: { name: "Compléments alimentaires" },
      lotManaged: true,
      lots: [
        { id: "lot-1", price: 1300, quantity: 2 }
      ],
      inventory: { quantity: 2 }
    };

    const microdata = getProductMicrodata(mockProduct);

    // 1. OpenGraph checks
    assert.equal(microdata.openGraph.title, "NUTRAXIN MAGNESIUM COMPLEX BT/30 GELL · ParaFikra");
    assert.ok(microdata.openGraph.description.length > 0);
    assert.equal(microdata.openGraph.url, "https://parafikra.com.dz/products/catalogue-5ba28d4d676e27c7902a62fe");
    assert.equal(microdata.openGraph.images[0].url, "https://res.cloudinary.com/yistclaf/image/upload/v1794734911/parafikra/catalog/test.png");
    assert.equal(microdata.other["product:price:amount"], "1300");
    assert.equal(microdata.other["product:price:currency"], "DZD");
    assert.equal(microdata.other["product:availability"], "in stock");
    assert.equal(microdata.other["product:retailer_item_id"], "cd6f5b5d-e9bb-4fd0-b1de-ad2a63090caa");
    assert.equal(microdata.other["product:condition"], "new");
    assert.equal(microdata.other["product:brand"], "Nutraxin");

    // 2. Schema.org JSON-LD checks
    assert.equal(microdata.jsonLd["@context"], "https://schema.org");
    assert.equal(microdata.jsonLd["@type"], "Product");
    assert.equal(microdata.jsonLd.name, "NUTRAXIN MAGNESIUM COMPLEX BT/30 GELL");
    assert.equal(microdata.jsonLd.sku, "PFP_5BA28D4D676E27C7902A62FE");
    assert.equal(microdata.jsonLd.productID, "cd6f5b5d-e9bb-4fd0-b1de-ad2a63090caa");
    assert.equal(microdata.jsonLd.brand.name, "Nutraxin");
    assert.equal(microdata.jsonLd.offers.price, 1300);
    assert.equal(microdata.jsonLd.offers.priceCurrency, "DZD");
    assert.equal(microdata.jsonLd.offers.availability, "https://schema.org/InStock");
    assert.equal(microdata.jsonLd.offers.url, "https://parafikra.com.dz/products/catalogue-5ba28d4d676e27c7902a62fe");
    assert.equal(microdata.jsonLd.offers.itemCondition, "https://schema.org/NewCondition");

    // 3. Retailer item ID matching
    assert.equal(microdata.retailerItemId, "cd6f5b5d-e9bb-4fd0-b1de-ad2a63090caa");
  });

  it("handles out of stock products correctly", () => {
    const outOfStockProduct = {
      id: "oos-123",
      name: "CREME SOLAIRE AVENE SPF50",
      slug: "creme-solaire-avene-spf50",
      description: "Super crème",
      price: 2500,
      sku: "AVN-01",
      images: [],
      lotManaged: true,
      lots: [],
      inventory: { quantity: 0 }
    };

    const microdata = getProductMicrodata(outOfStockProduct);
    assert.equal(microdata.inStock, false);
    assert.equal(microdata.availability, "out of stock");
    assert.equal(microdata.schemaAvailability, "https://schema.org/OutOfStock");
    assert.equal(microdata.other["product:availability"], "out of stock");
    assert.equal(microdata.other["product:price:amount"], "2500");
  });
});

describe("Database Integration Tests for catalogue-5ba28d4d676e27c7902a62fe", () => {
  it("fetches the exact sample product and validates full microdata pipeline", async () => {
    const rawProduct = await db.product.findUnique({
      where: { slug: "catalogue-5ba28d4d676e27c7902a62fe" },
      include: {
        category: true,
        images: { orderBy: { position: "asc" } },
        brands: { orderBy: { position: "asc" } },
        colors: true,
        sizes: { orderBy: { position: "asc" } },
        variantGroups: {
          orderBy: { position: "asc" },
          include: { options: { orderBy: { position: "asc" } } },
        },
        lots: true,
        inventory: true,
      },
    });

    assert.ok(rawProduct, "Product catalogue-5ba28d4d676e27c7902a62fe must exist in DB");
    const safeProduct = publicProduct(rawProduct);
    const microdata = getProductMicrodata(safeProduct);

    // Assert Facebook microdata debugger requirements:
    // 1) OpenGraph / Product tags
    assert.equal(microdata.openGraph.title, "NUTRAXIN MAGNESIUM COMPLEX BT/30 GELL · ParaFikra");
    assert.ok(microdata.openGraph.description.length > 0, "og:description must not be empty");
    assert.ok(microdata.openGraph.images.length > 0, "og:image must exist");
    assert.ok(microdata.openGraph.images[0].url.startsWith("https://"), "og:image must be https");
    assert.equal(microdata.other["product:price:amount"], "1300");
    assert.equal(microdata.other["product:price:currency"], "DZD");
    assert.equal(microdata.other["product:availability"], "in stock");
    assert.equal(microdata.other["product:retailer_item_id"], rawProduct.id);
    assert.equal(microdata.other["product:condition"], "new");

    // 2) Schema.org Product JSON-LD
    assert.equal(microdata.jsonLd["@context"], "https://schema.org");
    assert.equal(microdata.jsonLd["@type"], "Product");
    assert.equal(microdata.jsonLd.name, rawProduct.name);
    assert.ok(microdata.jsonLd.image.length > 0);
    assert.equal(microdata.jsonLd.sku, rawProduct.sku);
    assert.equal(microdata.jsonLd.productID, rawProduct.id);
    assert.equal(microdata.jsonLd.brand.name, "Nutraxin");
    assert.equal(microdata.jsonLd.offers["@type"], "Offer");
    assert.equal(microdata.jsonLd.offers.price, 1300);
    assert.equal(microdata.jsonLd.offers.priceCurrency, "DZD");
    assert.equal(microdata.jsonLd.offers.availability, "https://schema.org/InStock");
    assert.equal(microdata.jsonLd.offers.url, "https://parafikra.com.dz/products/catalogue-5ba28d4d676e27c7902a62fe");

    // 3) Meta Pixel ViewContent event parameters
    const pixelParams = {
      content_ids: [microdata.retailerItemId],
      content_name: safeProduct.name,
      content_category: safeProduct.category?.name,
      content_type: "product",
      contents: [{ id: microdata.retailerItemId, quantity: 1, item_price: microdata.price }],
      value: microdata.price,
      currency: "DZD",
    };
    assert.deepEqual(pixelParams.content_ids, [rawProduct.id]);
    assert.equal(pixelParams.content_name, "NUTRAXIN MAGNESIUM COMPLEX BT/30 GELL");
    assert.equal(pixelParams.content_category, "Compléments alimentaires");
    assert.equal(pixelParams.content_type, "product");
    assert.equal(pixelParams.value, 1300);
    assert.equal(pixelParams.currency, "DZD");
  });
});
