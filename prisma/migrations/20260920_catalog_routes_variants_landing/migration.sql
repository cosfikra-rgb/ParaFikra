-- Product-specific Meta landing pages and attribution
ALTER TABLE "Product" ADD COLUMN "landingPageImage" TEXT;
ALTER TABLE "Order" ADD COLUMN "landingPath" TEXT;
ALTER TABLE "OrderItem" ADD COLUMN "sizeName" TEXT;

-- Flexible sizes support both named clothing sizes and numeric shoe sizes.
CREATE TABLE "SizeVariant" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "position" INTEGER NOT NULL DEFAULT 0,
    "productId" TEXT NOT NULL,
    CONSTRAINT "SizeVariant_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SizeVariant_productId_idx" ON "SizeVariant"("productId");

ALTER TABLE "SizeVariant"
ADD CONSTRAINT "SizeVariant_productId_fkey"
FOREIGN KEY ("productId") REFERENCES "Product"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
