-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "importFingerprint" TEXT,
ADD COLUMN     "importKey" TEXT,
ADD COLUMN     "publicationStatus" TEXT NOT NULL DEFAULT 'published',
ADD COLUMN     "reviewFlags" JSONB,
ALTER COLUMN "description" SET DEFAULT '';

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "lotExpiresAt" DATE,
ADD COLUMN     "lotId" TEXT,
ADD COLUMN     "lotLabel" TEXT;

-- CreateTable
CREATE TABLE "ProductLot" (
    "id" TEXT NOT NULL,
    "importKey" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "lotNumber" TEXT,
    "barcode" TEXT,
    "expiresAt" DATE,
    "price" DOUBLE PRECISION NOT NULL,
    "costPrice" DOUBLE PRECISION NOT NULL,
    "quantity" INTEGER NOT NULL,
    "isEnabled" BOOLEAN NOT NULL DEFAULT false,
    "reviewFlags" JSONB NOT NULL,
    "sourceData" JSONB NOT NULL,
    "reviewedAt" TIMESTAMP(3),
    "reviewedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductLot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProductLot_importKey_key" ON "ProductLot"("importKey");

-- CreateIndex
CREATE INDEX "ProductLot_productId_isEnabled_idx" ON "ProductLot"("productId", "isEnabled");

-- CreateIndex
CREATE UNIQUE INDEX "Product_importKey_key" ON "Product"("importKey");

-- AddForeignKey
ALTER TABLE "ProductLot" ADD CONSTRAINT "ProductLot_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_lotId_fkey" FOREIGN KEY ("lotId") REFERENCES "ProductLot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


CREATE INDEX "Product_publicationStatus_idx" ON "Product"("publicationStatus");
ALTER TABLE "Product" ADD CONSTRAINT "Product_publicationStatus_check" CHECK ("publicationStatus" IN ('draft', 'published', 'archived'));
ALTER TABLE "ProductLot" ADD CONSTRAINT "ProductLot_stock_price_check" CHECK ("quantity" >= 0 AND "price" >= 0 AND "costPrice" >= 0);
