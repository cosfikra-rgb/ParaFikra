-- Abandoned-cart tracking: one row per storefront cart (written via /api/cart-sessions).
CREATE TABLE "CartSession" (
    "id" TEXT NOT NULL,
    "items" JSONB NOT NULL,
    "itemCount" INTEGER NOT NULL DEFAULT 0,
    "total" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "customerName" TEXT,
    "customerPhone" TEXT,
    "wilaya" TEXT,
    "status" TEXT NOT NULL DEFAULT 'open',
    "orderId" TEXT,
    "fbp" TEXT,
    "fbc" TEXT,
    "utmSource" TEXT,
    "utmCampaign" TEXT,
    "utmAd" TEXT,
    "contactedAt" TIMESTAMP(3),
    "lastActivityAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CartSession_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CartSession_status_lastActivityAt_idx" ON "CartSession"("status", "lastActivityAt");
CREATE INDEX "CartSession_customerPhone_idx" ON "CartSession"("customerPhone");

-- Same lock-down as every other table (Prisma connects as the owner role, API roles get nothing).
ALTER TABLE "CartSession" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "CartSession" FROM anon, authenticated;
