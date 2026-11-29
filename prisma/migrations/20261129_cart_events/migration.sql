-- Add-to-cart event log (one row per click), written via /api/cart-events.
CREATE TABLE "CartEvent" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "brandName" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unitPrice" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "value" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "utmSource" TEXT,
    "utmCampaign" TEXT,
    "utmAd" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CartEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CartEvent_eventId_key" ON "CartEvent"("eventId");
CREATE INDEX "CartEvent_createdAt_idx" ON "CartEvent"("createdAt");
CREATE INDEX "CartEvent_productId_createdAt_idx" ON "CartEvent"("productId", "createdAt");
CREATE INDEX "CartEvent_sessionId_idx" ON "CartEvent"("sessionId");

ALTER TABLE "CartEvent" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "CartEvent" FROM anon, authenticated;
