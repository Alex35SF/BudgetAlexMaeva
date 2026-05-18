# Mon Budget Alexandre et Maëva — Application web de gestion de budget personnel

## Dépôt GitHub

**[github.com/Alex35SF/BudgetAlexMaeva](https://github.com/Alex35SF/BudgetAlexMaeva)**

## Description

Application web de gestion de budget personnel permettant à l'utilisateur de suivre ses dépenses et revenus au quotidien, avec gestion des revenus réguliers du foyer et navigation par mois.

## Fonctionnalités

### Sélecteur de mois (header)
- Menu déroulant des 12 mois de l'année en header (centre)
- Le mois sélectionné s'affiche en grand au centre du header
- Toutes les données (KPIs, graphique, historique) se filtrent sur le mois actif
- Permet de consulter l'historique des mois passés et de saisir des dépenses à l'avance

### Revenus du foyer
- Saisie de sources de revenus réguliers (salaire, allocations, etc.)
- Fréquence mensuelle ou annuelle (conversion automatique en mensuel)
- Affichage du total mensuel du foyer
- Stocké dans `localStorage` sous la clé `budget_household_income`

### Transactions courantes
- Ajout de dépenses et de revenus ponctuels avec :
  - Type (dépense / revenu ponctuel)
  - Montant
  - Catégorie (13 catégories, générées dynamiquement depuis `CATEGORIES[]`)
  - Date
  - Description (optionnel)
  - **Charge récurrente** (case à cocher) : duplique automatiquement sur 11 mois glissants (franchit le changement d'année, jour clampé en fin de mois)
- Badge ↻ dans l'historique pour identifier les charges récurrentes
- Suppression d'une transaction avec mise à jour immédiate

### Tableau de bord
- Solde du mois (revenus du foyer + revenus ponctuels − dépenses), affiché en vert/rouge
- Cartes KPI : total revenus, total dépenses
- Graphique donut (canvas natif) : répartition des dépenses par catégorie
  - Montant total et pourcentage par catégorie dans la légende
  - Tooltip au survol de chaque tranche (catégorie, montant, pourcentage)
- Historique filtrable par type, catégorie, et période (date de/à)

### Sauvegarde automatique
- **Mode FSA** (Chrome via `http://localhost`) : écriture automatique dans un fichier JSON à chaque saisie via la File System Access API — handle persisté en IndexedDB
- **Mode localStorage** (`file://` ou autres navigateurs) : sauvegarde automatique dans le navigateur à chaque saisie, horodatage de la dernière sauvegarde
- Bannière d'état en haut de page selon le mode détecté
- Boutons **Exporter / Importer** (.json) disponibles en footer comme sauvegarde externe

## Catégories disponibles (15)

| Catégorie | Couleur |
|---|---|
| Alimentation | `#f59e0b` (amber) |
| Transport | `#3b82f6` (bleu) |
| Loisirs | `#ef4444` (rouge) |
| Santé | `#10b981` (vert menthe) |
| Énergie | `#f97316` (orange vif) |
| Crédit auto | `#92400e` (marron) |
| Crédit immobilier | `#1e293b` (noir ardoise) |
| Assurance | `#6b7280` (gris) |
| Frais de garde Crèche | `#ec4899` (rose) |
| Téléphone - Internet | `#0d9488` (teal) |
| École | `#eab308` (jaune) |
| Cantine | `#84cc16` (vert lime) |
| Services Streaming | `#7c3aed` (violet) |
| Banque | `#b45309` (brun doré) |
| Autres | `#94a3b8` (gris clair) |

## Stack technique

- **Langages** : HTML, CSS, JavaScript pur (vanilla JS, pas de framework)
- **Stockage primaire** : `localStorage` (aucun backend, tout côté client)
- **Stockage durable** : File System Access API + IndexedDB (Chrome)
- **Interface** : Française, design moderne et épuré, responsive (≤ 600px)

## Fichiers

| Fichier | Rôle |
|---|---|
| `Budget.html` | Structure HTML complète (header mois + 4 sections + bannières) |
| `style.css` | Design, palette, responsive, tooltip, checkbox, bannières |
| `app.js` | Logique CRUD, calculs par mois, rendu, graphique canvas, tooltip, récurrence, FSA, IndexedDB |
| `AppBudget.md` | Documentation du projet |

## Clés localStorage

| Clé | Contenu |
|---|---|
| `budget_transactions` | Liste des transactions `{id, type, amount, category, date, description, recurring, recurringGroupId}` |
| `budget_household_income` | Liste des revenus du foyer `{id, label, amount, frequency}` |
| `_lastSaved` | Horodatage ISO de la dernière sauvegarde |

## Clé IndexedDB

| Base | Store | Clé | Contenu |
|---|---|---|---|
| `budget_fsa` | `handles` | `main` | `FileSystemFileHandle` du fichier JSON de sauvegarde |

## Corrections appliquées (code review)

| Priorité | Correction |
|---|---|
| 🔴 Bug #1 | `<select>` catégories générés depuis `CATEGORIES[]` — plus de duplication HTML |
| 🔴 Bug #3 | Récurrence inter-annuelle : 11 copies glissantes, franchit le changement d'année |

## Conventions

- Pas de bibliothèques externes
- Code lisible et maintenable sans build tool
- Fichiers organisés à plat à la racine du projet
- **Ajouter une catégorie** : 2 lignes dans `app.js` uniquement (`CATEGORIES[]` + `CATEGORY_COLORS{}`)
- Palette diversifiée : bleu et violet limités à 1 occurrence chacun — rouge, marron, noir, teal, jaune, vert lime et brun doré pour distinguer facilement toutes les catégories
- Ouvrir `Budget.html` via `http://localhost` pour activer la sauvegarde automatique FSA
- Ou ouvrir directement en double-cliquant (mode localStorage)

## Ouvrir l'application en local

```bash
cd chemin/vers/BudgetAlexMaeva
python3 -m http.server 3456
# puis ouvrir http://localhost:3456/Budget.html dans Chrome
```
