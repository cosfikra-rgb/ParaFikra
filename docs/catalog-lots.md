# Catalogue par lots : préparation, révision et publication

## Comportement livré

- Un produit regroupe uniquement les noms identiques après nettoyage des espaces, de la casse et des retours Excel `_x000D_`. Aucune taille, contenance ou variante n'est inventée.
- Plusieurs lots du même produit peuvent avoir leurs propres prix, quantités et péremptions. Le client choisit explicitement son lot sur la fiche produit.
- Chaque sélection garde son identité dans le panier, le récapitulatif et les lignes de commande. Le prix et le stock sont revérifiés côté serveur. La date et le libellé sont copiés dans la commande pour préserver l'historique.
- Seuls les produits publiés et les lots activés, non périmés, avec prix et stock positifs sont vendables. La journée de péremption est incluse, selon Africa/Algiers. Une date inconnue doit être examinée par l'équipe ; elle est affichée comme non renseignée si le lot est ensuite activé.
- Description et photo facultatives : aucun texte commercial n'est inventé ; une image neutre remplace la photo absente.
- Les coûts, identifiants d'import, signalements et lignes sources sont privés. Les pages serveur, API de liste et API de détail appliquent la même projection publique.
- Un échec d'une ligne de panier annule toutes les déductions de stock. Les transactions sérialisables protègent contre les achats concurrents. Une révision devenue obsolète après une vente doit être actualisée.

## Règle de fusion

La clé du produit repose sur le nom normalisé. La clé du lot comprend ce produit et toutes les colonnes de la source **sauf** le nom déjà normalisé, `Qte`, les montants étendus (`Mt. Achat`, `Mt. Vente`, `Mt. TVA`), l'image et les indicateurs de sélection/vérification.

Ainsi, lot, péremption, code barre de lot, prix de vente, prix d'achat, PPA, SHP, fournisseur, magasin, emplacement et autres données métier doivent correspondre. Une différence conserve deux lots. Les quantités des lignes correspondantes sont additionnées, y compris si les lignes sont strictement identiques, selon la consigne reçue. Chaque fusion reçoit le signalement `merged_rows_confirm_stock` et conserve toutes ses références fichier/feuille/ligne/quantité.

Les dates disponibles sont les dates de péremption ; aucune date d'achat absente n'est déduite. Les valeurs manquantes et les dates éloignées ne sont pas corrigées automatiquement. Les champs `sourceData` restent un historique de l'export, pas le stock actuel après ventes.

## Scripts

Python 3 avec `openpyxl` (dépendance dans `scripts/catalog/requirements.txt`) et le runtime Node du projet sont nécessaires. Le script Python lit les classeurs sans les modifier. Il refuse les formules/erreurs Excel, les en-têtes manquants et les catégories de fichier inconnues. Les lignes invalides sont listées dans `rejected` et le code de sortie vaut 2 ; elles bloquent le staging.

### Préparation sans import

```sh
python3 scripts/catalog/prepare.py \
  --source '/chemin/dev files' \
  --as-of 2026-09-26 \
  --output output/catalog/manifest.json

node scripts/catalog/stage.mjs --manifest output/catalog/manifest.json
```

Ces deux commandes n'utilisent ni base de données ni Cloudinary. Le dossier source doit contenir `excel files/` et `parafikraphotosnew/`. Le manifeste contient les coûts d'achat : il est privé, ignoré par Git et ne doit pas être placé dans `public/` ni partagé avec les acheteurs.

`CATEGORY_MAP` dans `prepare.py` propose la correspondance des six fichiers. Les deux fichiers dermocosmétiques partagent une catégorie. Un produit trouvé dans plusieurs catégories conserve un signalement ; la catégorie initiale peut être corrigée dans la révision admin.

### Passage en brouillon

L'application et le script nécessitent d'abord la migration `20260926_catalog_lots`. Appliquer la migration, déployer l'application, puis vérifier que l'API publique filtre les brouillons et que `/api/admin/catalog` refuse les accès anonymes **avant tout import**. L'ancienne application ne filtre pas les brouillons : importer avant son remplacement rendrait les produits visibles. Cette migration est additive : elle conserve les produits existants et les marque publiés comme auparavant.

Après autorisation de l'import et vérification de l'environnement ciblé :

```sh
# Chargez explicitement les variables DATABASE_URL/DIRECT_URL de la cible avant la migration.
npx prisma migrate deploy
npx prisma generate

# Charge .env.local/.env comme Next.js ; vérifier la cible avant cette commande.
node scripts/catalog/stage.mjs \
  --manifest output/catalog/manifest.json \
  --images '/chemin/dev files/parafikraphotosnew' \
  --apply
```

Seul `--apply` autorise les écritures. Les photos sont vérifiées par SHA-256 avant upload et portent un identifiant Cloudinary basé sur leur contenu. Tous les produits créés sont des brouillons ; tous leurs lots sont désactivés. Aucune publication ni suppression des anciens produits n'est incluse.

L'import est transactionnel **par groupe de 100 produits**, et relançable après interruption. Chaque groupe écrit ensemble produits, lots, inventaires, mouvements et images ; une erreur annule tout le groupe. Un manifeste inchangé ignore les produits déjà importés, même si des ventes ou une révision ont depuis modifié leurs stocks. Un snapshot différent d'un produit connu bloque le lot d'import avant les uploads : un nouvel export de stock nécessite une réconciliation explicite, pas un écrasement. Les uploads déjà réalisés avant une erreur peuvent rester dans Cloudinary ; la relance réutilise leurs identifiants.

## Révision privée

Dans `/admin?view=catalog` ou le menu **Révision des lots** :

1. Rechercher et ouvrir un brouillon. Confirmer nom, catégorie et description éventuelle.
2. Consulter les lignes sources, le coût et les signalements de chaque lot. Corriger libellé, prix, quantité et péremption ; ajouter ou retirer des photos au besoin.
3. Activer uniquement les lots vérifiés et confirmer la vérification des données.
4. Enregistrer en brouillon, publier les lots activés ou archiver le produit. Un lot périmé ne peut pas être activé. Un produit sans lot vendable ne peut pas être publié.

Le formulaire produit et l'ajustement global d'inventaire historiques ne doivent pas modifier les produits importés ; leur stock se gère par lot. L'archivage empêche les nouveaux achats et conserve l'historique.

La politique préexistante de retour/annulation n'ajoute pas automatiquement des unités au stock. Si un retour doit être remis en vente, l'équipe ajuste explicitement le lot concerné après vérification.

## Vérifications effectuées

- Préparation des 8 058 lignes sources : 6 076 candidats produits, 8 004 lots, 54 lots fusionnés, 199 772 unités conservées, 673 produits avec photo, zéro ligne rejetée. Le nombre de noms est inférieur d'une unité à l'audit initial car les retours Excel sont maintenant normalisés.
- Tests Python : conservation des sources, fusion, séparation par dates/prix/coûts/numéros/codes, formats distincts, erreurs, dates et sorties déterministes.
- Tests PostgreSQL isolés : brouillons, relance après vente, snapshot modifié, données privées, lots interdits, prix serveur, déduction du lot choisi, rollback du panier, achats simultanés et révisions obsolètes.
- Vérification navigateur sur données synthétiques : authentification admin, publication sélective, lot obligatoire, deux lots dans le panier et absence de débordement FR/AR entre 320 et 1 440 px.

Les tests ne migrent ni n'alimentent la base configurée du projet. Les tests d'intégration exigent une URL locale vers une base dont le nom finit par `_test` :

```sh
python3 -m unittest discover -s tests/catalog -p 'test_*.py'
CATALOG_TEST_DATABASE_URL='postgresql://user@127.0.0.1:5432/catalog_test' \
  npx tsx --test tests/catalog/integration.test.mjs
```

La base de test doit disposer du schéma actuel. Les tests y ajoutent uniquement des données synthétiques ; utiliser une base jetable.

## État des contrôles du projet

La construction de production a réussi et un test HTTP/navigateur sur cette construction a vérifié le tri par prix réel des lots, la route de commande et le retrait indépendant des lots du panier. Les nouveaux modules passent ESLint. La vérification TypeScript globale reste limitée par deux dépendances absentes dans les exemples websocket (`socket.io`, `socket.io-client`). Le lint des fichiers existants signale aussi trois usages préexistants de setState dans des effets dans les vues inventaire/commande ; ces blocs n'ont pas été modifiés.

Les contrôles ci-dessus ont été effectués sur une base isolée. Les opérations réelles suivent l'ordre migration, déploiement vérifié, import privé ; la publication reste une action explicite de l'équipe dans la révision des lots.
