CREATE TABLE "StorefrontSetting" (
    "id" TEXT NOT NULL,
    "phone" TEXT NOT NULL DEFAULT '044354435',
    "whatsappNumber" TEXT,
    "instagramUrl" TEXT,
    "facebookUrl" TEXT,
    "affiliateEmail" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "StorefrontSetting_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MailerConfig" (
    "id" TEXT NOT NULL,
    "gmailAddress" TEXT NOT NULL,
    "appPassword" TEXT NOT NULL,
    "senderName" TEXT NOT NULL DEFAULT 'ParaFikra',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastCheck" TIMESTAMP(3),
    "lastError" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "MailerConfig_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Affiliate" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "notes" TEXT,
    "lastEmailedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Affiliate_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AffiliateEmailLog" (
    "id" TEXT NOT NULL,
    "affiliateId" TEXT,
    "recipient" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'sent',
    "error" TEXT,
    "sentById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AffiliateEmailLog_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Affiliate_email_key" ON "Affiliate"("email");
CREATE INDEX "Affiliate_status_idx" ON "Affiliate"("status");
CREATE INDEX "Affiliate_createdAt_idx" ON "Affiliate"("createdAt");
CREATE INDEX "AffiliateEmailLog_affiliateId_idx" ON "AffiliateEmailLog"("affiliateId");
CREATE INDEX "AffiliateEmailLog_createdAt_idx" ON "AffiliateEmailLog"("createdAt");

ALTER TABLE "AffiliateEmailLog" ADD CONSTRAINT "AffiliateEmailLog_affiliateId_fkey" FOREIGN KEY ("affiliateId") REFERENCES "Affiliate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "StorefrontSetting" ("id", "phone", "updatedAt")
VALUES ('main', '044354435', CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;
