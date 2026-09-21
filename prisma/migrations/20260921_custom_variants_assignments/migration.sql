ALTER TABLE "Order" ALTER COLUMN "address" DROP NOT NULL;
ALTER TABLE "Order" DROP COLUMN "customerEmail";
ALTER TABLE "Order" ADD COLUMN "assignedAt" TIMESTAMP(3),
ADD COLUMN "assignedToId" TEXT,
ADD COLUMN "confirmedById" TEXT;

ALTER TABLE "OrderItem" ADD COLUMN "customVariants" JSONB;

CREATE TABLE "ProductVariantGroup" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "productId" TEXT NOT NULL,
    CONSTRAINT "ProductVariantGroup_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ProductVariantOption" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "position" INTEGER NOT NULL DEFAULT 0,
    "groupId" TEXT NOT NULL,
    CONSTRAINT "ProductVariantOption_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ProductVariantGroup_productId_idx" ON "ProductVariantGroup"("productId");
CREATE INDEX "ProductVariantOption_groupId_idx" ON "ProductVariantOption"("groupId");
CREATE INDEX "Order_assignedToId_idx" ON "Order"("assignedToId");
CREATE INDEX "Order_confirmedById_idx" ON "Order"("confirmedById");

ALTER TABLE "ProductVariantGroup" ADD CONSTRAINT "ProductVariantGroup_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProductVariantOption" ADD CONSTRAINT "ProductVariantOption_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "ProductVariantGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Order" ADD CONSTRAINT "Order_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "Profile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Order" ADD CONSTRAINT "Order_confirmedById_fkey" FOREIGN KEY ("confirmedById") REFERENCES "Profile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
