ALTER TABLE "MailerConfig"
ADD COLUMN "googleClientId" TEXT,
ADD COLUMN "googleClientSecret" TEXT,
ADD COLUMN "googleRefreshToken" TEXT,
ADD COLUMN "googleRedirectUri" TEXT;
