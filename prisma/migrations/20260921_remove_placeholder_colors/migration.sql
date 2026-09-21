-- Older product forms created a zero-stock "Standard" color even when the
-- merchant did not configure color variants. It incorrectly blocked checkout.
DELETE FROM "ColorVariant" AS placeholder
WHERE placeholder."name" = 'Standard'
  AND placeholder."stock" = 0
  AND NOT EXISTS (
    SELECT 1
    FROM "ColorVariant" AS other
    WHERE other."productId" = placeholder."productId"
      AND other."id" <> placeholder."id"
  )
  AND EXISTS (
    SELECT 1
    FROM "Inventory"
    WHERE "Inventory"."productId" = placeholder."productId"
      AND "Inventory"."quantity" > 0
  );
