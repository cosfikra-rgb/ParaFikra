import { db } from "@/lib/db";
import { publishedProductWhere, publicProduct } from "@/lib/catalog/public";
import { getProductMicrodata, SITE_URL } from "@/lib/catalog/microdata";

/**
 * Meta (Facebook/Instagram) product catalog feed — RSS 2.0 + g: namespace.
 *
 * Add it once in Commerce Manager → Catalog → Data sources → Data feed →
 * "Scheduled feed", URL: https://<site>/feeds/meta.xml (refresh hourly).
 * Then product sets / dynamic ads can target whole groups of products at once.
 *
 * <g:id> is the product id, identical to the `content_ids` the Pixel and the
 * Conversions API send, so catalog items match pixel events automatically.
 */
export const dynamic = "force-dynamic";

const xml = (value: unknown) =>
  String(value ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const money = (n: number) => `${Number(n).toFixed(2)} DZD`;

export async function GET() {
  const products = await db.product.findMany({
    where: publishedProductWhere(),
    orderBy: { createdAt: "desc" },
    include: {
      images: { orderBy: { position: "asc" } },
      brands: { orderBy: { position: "asc" } },
      category: true,
      lots: true,
      inventory: true,
    },
  });

  const items: string[] = [];
  for (const raw of products) {
    const p: any = publicProduct(raw);
    if (!(Number(p.price) > 0)) continue;

    const m = getProductMicrodata(p);
    const description = m.description.replace(/\s+/g, " ").trim().slice(0, 5000);
    const onSale = p.compareAtPrice && p.compareAtPrice > p.price;
    const extraImages = m.images.slice(1, 11);

    items.push(
      [
        "<item>",
        `<g:id>${xml(p.id)}</g:id>`,
        `<g:title>${xml(String(p.name).slice(0, 200))}</g:title>`,
        `<g:description>${xml(description)}</g:description>`,
        `<g:link>${xml(m.productUrl)}</g:link>`,
        `<g:image_link>${xml(m.primaryImage)}</g:image_link>`,
        ...extraImages.map((u) => `<g:additional_image_link>${xml(u)}</g:additional_image_link>`),
        `<g:availability>${m.availability}</g:availability>`,
        `<g:condition>new</g:condition>`,
        `<g:price>${money(onSale ? p.compareAtPrice : p.price)}</g:price>`,
        onSale ? `<g:sale_price>${money(p.price)}</g:sale_price>` : "",
        `<g:brand>${xml(m.brandName)}</g:brand>`,
        `<g:mpn>${xml(m.sku)}</g:mpn>`,
        `<g:google_product_category>Health &amp; Beauty</g:google_product_category>`,
        p.category?.name ? `<g:product_type>${xml(p.category.name)}</g:product_type>` : "",
        p.category?.name ? `<g:custom_label_0>${xml(p.category.name)}</g:custom_label_0>` : "",
        p.isBestseller ? `<g:custom_label_1>bestseller</g:custom_label_1>` : "",
        p.isNew ? `<g:custom_label_2>nouveau</g:custom_label_2>` : "",
        "</item>",
      ]
        .filter(Boolean)
        .join(""),
    );
  }

  const body =
    `<?xml version="1.0" encoding="UTF-8"?>` +
    `<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel>` +
    `<title>ParaFikra</title><link>${xml(SITE_URL)}</link>` +
    `<description>Catalogue ParaFikra</description>` +
    items.join("") +
    `</channel></rss>`;

  return new Response(body, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600",
    },
  });
}
