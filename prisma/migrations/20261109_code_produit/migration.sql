-- Code produit (code du logiciel de la pharmacie) : cle de synchronisation des lots.
-- Nullable et unique : les produits historiques le recoivent par backfill
-- (depuis ProductLot.sourceData -> identity -> Code) ou par la synchronisation.
ALTER TABLE "Product" ADD COLUMN "codeProduit" TEXT;

CREATE UNIQUE INDEX "Product_codeProduit_key" ON "Product"("codeProduit");
