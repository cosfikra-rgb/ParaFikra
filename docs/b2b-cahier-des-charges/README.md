# Spécification des Exigences Logicielles (SRS) — Paracos

> **Norme de référence** : Conforme aux standards internationaux **IEEE Std 830-1998** et **ISO/IEC/IEEE 29148:2018**.  
> **Nom officiel de la plateforme** : **Paracos** (Plateforme E-Commerce B2B Grossiste & Grands Volumes).  
> **Source du catalogue** : Synchronisé depuis **ParaFikra Admin**.  
> **Budget Forfaitaire Global** : **110 000 DA** (Cent dix mille Dinars Algériens).  
> **Identité Visuelle** : Charte bleue professionnelle et médicale.  
> **Stack Technologique** : Next.js 15+ (App Router), Supabase (PostgreSQL, Auth, RLS), Meta Pixel & CAPI, WhatsApp Business Integration.

---

## 1. Contenu du Dossier

- **Document PDF Principal** : [`srs_paracos.pdf`](./srs_paracos.pdf) (15 pages, document contractuel complet prêt à l'impression ou signature).
- **Code Source LaTeX** : [`srs_paracos.tex`](./srs_paracos.tex) (Structure modulaire en nuances de bleu, compilation directe avec `pdflatex`).
- **Dossier des Diagrammes UML** : [`diagrams/`](./diagrams/)
  - `use_case_b2b.puml` / `use_case_b2b.png` : Diagramme des cas d'utilisation Paracos (Distinction stricte `<<include>>` Auth vs Accès Public, et `<<extend>>`).
  - `class_diagram_b2b.puml` / `class_diagram_b2b.png` : Diagramme de classes (Profils Paracos, Institutions, Produits épurés sans prix ni lots, Clics WhatsApp, Logs de synchronisation).
  - `whatsapp_flow_b2b.puml` / `whatsapp_flow_b2b.png` : Diagramme de séquence du flux de commande WhatsApp et du double traçage Pixel Meta / Supabase.
  - `sync_architecture_b2b.puml` / `sync_architecture_b2b.png` : Architecture de synchronisation et pipeline de sanitization (suppression des prix et lots) depuis ParaFikra Admin.
  - `render_diagrams.py` : Script Python automatique pour convertir tous les fichiers `.puml` en images haute définition `.png` via l'API Kroki.

---

## 2. Synthèse des Exigences Clés de Paracos

### A. Présentation Produits B2B
- Même catalogue que la boutique ParaFikra (compléments, dermocosmétique, puériculture, dispositifs médicaux).
- **Règle absolue** : **Aucun prix affiché**, **aucun lot ni date de péremption**. Seuls les visuels, laboratoires, dénominations et spécifications de conditionnement de gros sont présentés.
- Charte graphique en nuances de **Bleu Royal & Saphir Médical**.

### B. Commande & Devis via WhatsApp
- Suppression intégrale du panier et du paiement en ligne.
- Clic sur le bouton **"Commander en gros via WhatsApp"** générant le message pré-rempli :
  > *"Bonjour, je veux savoir si ce produit [Nom Produit] (Réf: [SKU]) est disponible en gros et pour quel prix ?"*
- Si l'utilisateur est authentifié, le système injecte automatiquement ses coordonnées professionnelles :
  > *Client : [Nom Prénom] | Établissement : [Type Institution - Nom] | Téléphone : [Tél] | Wilaya : [Wilaya]*

### C. Inscription Professionnelle & Types d'Institutions
- Champs obligatoires : Email, Nom, Prénom, Mot de passe, Téléphone, Wilaya.
- **Type d'institution médicale** (menu déroulant) :
  1. **Pharmacie**
  2. **Médecin**
  3. **Médecin dentiste**
  4. **Parapharmacie**
  5. **Autre** *(déclenche un champ de saisie obligatoire pour spécifier l'activité)*
- Confirmation d'adresse email obligatoire par Supabase Auth.
- **Droits Administrateur** : L'administrateur peut créer des comptes manuellement et modifier **n'importe quelle information** d'un compte client (institution, coordonnées, mot de passe, statut).

### D. Moteur de Synchronisation ParaFikra Admin -> Paracos
- **Temps réel** : Webhook Supabase déclenché lors des modifications de produits dans le ParaFikra Admin principal.
- **Sanitization sanitaire** : Élimination stricte des colonnes `price`, `compareAtPrice`, `costPrice` et de la table liée `ProductLot`.
- **Réconciliation manuelle** : Bouton d'administration pour forcer la synchronisation avec journalisation dans `sync_logs`.

### E. Traçabilité des Clics & Pixel Meta
- Décompte statistique précis dans la table `whatsapp_click_leads` (nombre de clics vers WhatsApp par produit et par professionnel).
- Intégration hybride **Meta Pixel** (Navigateur) + **Conversions API** (Serveur) avec événements `ViewContent`, `Lead` (sur clic WhatsApp), `CompleteRegistration` et `Search`.

---

## 3. Budget Global & Modalités

- **Montant Global Forfaitaire** : **110 000 DA** (Cent dix mille Dinars Algériens).
- **Inclus** : Livraison clé en main complète (Frontend Next.js, Backend Supabase PostgreSQL & Auth, module WhatsApp, intégration Meta Pixel / CAPI, moteur de synchronisation ParaFikra Admin, et tableau de bord de statistiques).
- **Délai de réalisation** : 3 à 4 semaines.
- **Garantie** : 3 mois de maintenance corrective incluse.

---

## 4. Commandes Utiles

### Recompiler les diagrammes PlantUML :
```bash
python3 docs/b2b-cahier-des-charges/diagrams/render_diagrams.py
```

### Recompiler le document PDF LaTeX :
```bash
cd docs/b2b-cahier-des-charges
pdflatex -interaction=nonstopmode srs_paracos.tex
pdflatex -interaction=nonstopmode srs_paracos.tex
```
