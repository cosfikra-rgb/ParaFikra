-- CreateTable
CREATE TABLE "ShippingOffer" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "minSubtotal" DOUBLE PRECISION NOT NULL,
    "wilaya" TEXT NOT NULL DEFAULT 'ALL',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShippingOffer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ShippingOffer_active_idx" ON "ShippingOffer"("active");

