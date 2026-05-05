# Mon Budget Alexandre et Maëva — Application web de gestion de budget personnel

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
  - Catégorie (11 catégories)
  - Date
  - Description (optionnel)
  - **Charge récurrente** (case à cocher) : duplique automatiquement la transaction sur tous les mois suivants de l'année
- Badge ↻ dans l'historique pour identifier les charges récurrentes
- Suppression d'une transaction avec mise à jour immédiate

### Tableau de bord
- Solde du mois (revenus du foyer + revenus ponctuels − dépenses), affiché en vert/rouge
- Cartes KPI : total revenus, total dépenses
- Graphique donut (canvas natif) : répartition des dépenses par catégorie
  - Montant total et pourcentage par catégorie dans la légende
  - Tooltip au survol de chaque tranche (catégorie, montant, pourcentage)
- Historique filtrable par type, catégorie, et période (date de/à)

## Catégories disponibles

| Catégorie | Couleur |
|---|---|
| Alimentation | `#f59e0b` (orange doux) |
| Transport | `#3b82f6` (bleu) |
| Loisirs | `#a855f7` (violet) |
| Santé | `#10b981` (vert menthe) |
| Énergie | `#f97316` (orange vif) |
| Crédit auto | `#6366f1` (indigo) |
| Crédit immobilier | `#0ea5e9` (bleu ciel) |
| Assurance | `#64748b` (gris ardoise) |
| Frais de garde Crèche | `#ec4899` (rose) |
| Téléphone - Internet | `#06b6d4` (cyan) |
| Autres | `#94a3b8` (gris clair) |

## Stack technique

- **Langages** : HTML, CSS, JavaScript pur (vanilla JS, pas de framework)
- **Stockage** : `localStorage` (aucun backend, tout côté client)
- **Interface** : Française, design moderne et épuré, responsive (≤ 600px)

## Fichiers

| Fichier | Rôle |
|---|---|
| `Budget.html` | Structure HTML complète (header mois + 4 sections) |
| `style.css` | Design, palette, responsive, tooltip, checkbox |
| `app.js` | Logique CRUD, calculs par mois, rendu, graphique canvas, tooltip, récurrence |

## Clés localStorage

| Clé | Contenu |
|---|---|
| `budget_transactions` | Liste des transactions `{id, type, amount, category, date, description, recurring, recurringGroupId}` |
| `budget_household_income` | Liste des revenus du foyer `{id, label, amount, frequency}` |

## Conventions

- Pas de bibliothèques externes
- Code lisible et maintenable sans build tool
- Fichiers organisés à plat à la racine du projet
- Ouvrir `Budget.html` directement dans un navigateur ou via un serveur HTTP local
