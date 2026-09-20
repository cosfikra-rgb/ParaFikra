ALTER TABLE "OrderItem" ADD COLUMN "brandName" TEXT;

CREATE TABLE "BrandVariant" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "position" INTEGER NOT NULL DEFAULT 0,
    "productId" TEXT NOT NULL,
    CONSTRAINT "BrandVariant_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "BrandVariant_productId_idx" ON "BrandVariant"("productId");

ALTER TABLE "BrandVariant"
ADD CONSTRAINT "BrandVariant_productId_fkey"
FOREIGN KEY ("productId") REFERENCES "Product"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
