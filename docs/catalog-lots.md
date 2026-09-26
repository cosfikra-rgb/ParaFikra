# Repeat the photo-only catalogue import

The agreed workflow is: **import only products with a matching photo and publish them directly**. There is no mandatory manual-review step. Shoppers choose the lot on the product page.

The scripts read the Excel files without changing them. A product qualifies when at least one of its rows points to an existing image in the photo folder. All lots belonging to that same product are retained, including rows where the image cell is empty. A filename in Excel without the corresponding file does not qualify.

## Current import — 26 September 2026

- 673 products with photos; 1,084 lots; 19,657 physical units.
- 1,099 source rows included; 6,959 rows belonging to 5,403 products without usable photos excluded.
- 15 groups of matching lot rows merged by summing their quantities.
- Two lots have a zero selling price and remain unavailable. Other lots become available automatically when their price, stock and expiry permit it.
- The mistakenly imported 5,403 products without photos were backed up and removed. They had no order references. The 15 pre-existing products were preserved.

## 1. One-time setup

Run commands from this repository:

```bash
cd '/home/safouane/Downloads/workspace-0e6b15e1-04c1-405f-9f23-c4f69173e557'
```

Use Node.js 22+ and Python 3. Install dependencies if they are not already installed:

```bash
npm ci
python3 -m venv .venv-catalog
.venv-catalog/bin/python -m pip install -r scripts/catalog/requirements.txt
```

The existing `.env.local` must point to the intended database and Cloudinary account. Required values are `DATABASE_URL` (PostgreSQL) and `CLOUDINARY_URL`. Keep credentials out of Git and documentation. The command below explicitly loads `.env.local`, overriding conflicting shell variables such as the old SQLite `DATABASE_URL`.

The lot-supporting application and database migration are already deployed. Repeating a data import does not require another app deployment or migration.

## 2. Arrange the source files

```text
/home/safouane/Downloads/dev files/
├── excel files/
│   ├── autres.xlsx
│   ├── compléments alimentaires.xlsx
│   ├── dermocosmétiques.xlsx
│   ├── dermocosmétiques 2.xlsx
│   ├── espace bebe.xlsx
│   └── parapharmacie.xlsx
└── parafikraphotosnew/
    └── the image files named in the Excel Image column
```

Keep the workbook names and headers. Images are matched using the filename in `Image`, ignoring filename case; they are not guessed from product names. The two dermocosmetics workbooks share one category. For a new workbook category, add its mapping in `CATEGORY_MAP` in `scripts/catalog/prepare.py` first.

## 3. Prepare a photo-only manifest — no database writes

For the current export, use:

```bash
.venv-catalog/bin/python scripts/catalog/prepare.py \
  --source '/home/safouane/Downloads/dev files' \
  --as-of 2026-09-26 \
  --output output/catalog/photos-only.json
```

For a new export, change `--as-of` to its preparation date and use a new output filename, for example `output/catalog/photos-2026-10-01.json`. Keep that manifest for retries of the same import.

The summary lists included products/lots/stock and excluded products/rows. For these files it should show **673 products, 1,084 lots and 5,403 excluded products**. `rejectedRows` must be zero. A rejected row is an invalid value to fix; a product excluded for lacking a photo is intentional. Missing descriptions do not block import.

The manifest contains purchase costs and source rows. It is private and ignored by Git; never put it in `public/` or send it to shoppers.

## 4. Check the import without uploading anything

```bash
node scripts/catalog/stage.mjs \
  --manifest output/catalog/photos-only.json \
  --publish
```

Without `--apply`, this is a dry run: no database connection, photo upload or publication. The importer rejects manifests containing products without photos, including the older full-catalogue manifest.

## 5. Upload and publish directly

```bash
node scripts/catalog/stage.mjs \
  --manifest output/catalog/photos-only.json \
  --env-file .env.local \
  --images '/home/safouane/Downloads/dev files/parafikraphotosnew' \
  --apply \
  --publish
```

This command:

1. Checks existing import keys and fingerprints before uploading.
2. Verifies the image files against the SHA-256 hashes recorded in the manifest, then uploads them to Cloudinary.
3. Creates only missing products, lots, photo associations and stock records, in atomic groups of 100 products.
4. Publishes the imported drafts and enables eligible lots automatically. No admin review is required.

`--publish` is necessary for direct publication. Omitting it deliberately leaves new products as drafts; that is an optional mode, not the normal workflow above.

Photos are mandatory. Descriptions are optional. A lot needs positive stock and selling price and must not be expired. Explicit source flags for blocked items, stock conflicts or restrictions keep that lot disabled. Missing dates, far-future dates and missing lot numbers are preserved without inventing replacements; they do not create a review gate. Products with no eligible lot remain unavailable to shoppers until their data is corrected.

## 6. Verify the result

The terminal reports `created` and `skipped`, then `published` and `enabledLots`. Open the storefront, search for an imported product, and check its photo, lot choices, price and stock. Admin product records remain editable through the lot-management screen; it is not a prerequisite for publication.

For a quick public count:

```bash
node --input-type=module -e "const r = await fetch('https://parafikra.com.dz/api/products?limit=1'); if (!r.ok) throw Error('HTTP ' + r.status); const j = await r.json(); console.log('Public products:', j.total);"
```

This total includes the pre-existing products and only imported products with at least one sellable lot, so it may be lower than the number stored in the database.

## Retry and updated exports

After an interruption, repeat **step 5 with the same manifest**. Completed products are skipped; their stock is never reset. Cloudinary image IDs are based on the file hash, so retries reuse the same assets. Publication completes drafts left by an interruption. Already published or archived products are untouched, including their disabled lots and quantities after sales.

If the source data of an existing product changes, the importer stops with `Snapshot différent`. It is an initial importer, not a stock synchronizer: do not delete existing products or clear import keys to force an update. Adjust an existing product through the admin, or implement an explicit reconciliation for a new stock export.

Adding a photo to a previously excluded product makes that product eligible on the next preparation. A missing/corrupt source path, a changed photo hash, invalid numbers or invalid Excel dates stop the operation; correct the source problem and rerun preparation for a new snapshot.

## How products and lots are grouped

Product names are normalized for whitespace, case and Excel line-break escapes. Different sizes/formats are not guessed to be variants. Lots merge only when their identifying data match, including lot number, expiry, barcode, purchase cost, selling price, supplier, location and other source fields. Quantities and extended monetary totals do not distinguish lots. Matching rows have their quantities added, even if the rows are identical, and every original row reference is retained.

## Developer checks

```bash
.venv-catalog/bin/python -m unittest discover -s tests/catalog -p 'test_*.py'
```

Integration tests use an isolated local PostgreSQL database with the current Prisma schema. Never point them at production:

```bash
CATALOG_TEST_DATABASE_URL='postgresql://user@127.0.0.1:5432/catalog_test' \
  npx tsx --test tests/catalog/integration.test.mjs
```

They cover photo enforcement, batch rollback, repeat imports, automatic publication, preservation of sold stock, lot selection, checkout prices, expiry, concurrent buyers and private data filtering.
