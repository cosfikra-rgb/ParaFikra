-- CreateTable
CREATE TABLE "CarrierSetting" (
    "id" TEXT NOT NULL,
    "carrier" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "useCustom" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CarrierSetting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CarrierFee" (
    "id" TEXT NOT NULL,
    "carrier" TEXT NOT NULL,
    "wilayaCode" INTEGER NOT NULL,
    "home" DOUBLE PRECISION NOT NULL,
    "stopdesk" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "CarrierFee_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CarrierSetting_carrier_key" ON "CarrierSetting"("carrier");

-- CreateIndex
CREATE INDEX "CarrierFee_carrier_idx" ON "CarrierFee"("carrier");

-- CreateIndex
CREATE UNIQUE INDEX "CarrierFee_carrier_wilayaCode_key" ON "CarrierFee"("carrier", "wilayaCode");

