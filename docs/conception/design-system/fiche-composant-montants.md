# Fiche : composant commun d'affichage des montants (NEXUS Design System)

Statut : **proposition, document seul** (request-46). Aucune page NEXUS n'est modifiée. Décision du gérant relayée par Guardian (7738965501) ; réalisation dans Cockpit en R3b, puis généralisation page par page seulement après validation de la planche.
Planche de proposition : `outils/recette/planche-montants/planche.html` (`?theme=jour|nuit`, à ouvrir à 320 et 1280 px). Valeurs fictives, aucune requête, hors artefact public (`outils/` n'est jamais publié, comme `docs/`).

## 1. Règles décidées (rappel)
- Partie entière en taille et graisse principales ; **centimes légèrement plus petits**, contraste AA ; symbole € proportionné, solidaire (insécable), même ligne de base ; chiffres tabulaires ; conventions françaises (virgule, milliers en espace fine insécable U+202F, espace insécable U+00A0 avant €, vrai signe moins U+2212).
- **Centimes toujours conservés** pour écarts, prix, marges, valeurs de stock, montants opérationnels.
- k€ et M€ **seulement** pour les grands indicateurs de synthèse et les graphiques ; un montant approché est identifiable et sa **valeur exacte reste accessible** (survol bureau, appui mobile). Rapports, exports, fiches détaillées gardent la précision.
- **Jamais** d'arrondi des données sources ; l'arrondi d'affichage n'entre ni dans une qualification, ni dans une comparaison de seuil, ni dans une agrégation.
- Dans une **phrase** de moteur, le montant garde une seule taille au format français (R2) : le composant hiérarchisé n'y est jamais appliqué.

## 2. Inventaire des formateurs existants (lecture du code, `origin/production` au 15/12/2026, rien modifié)
Comptage par fichier : `loc` = `toLocaleString('fr-FR'…)`, `fix` = `toFixed(`, `nb` = espaces insécables écrites, `€` = lignes contenant « € ». Les `toFixed` comprennent aussi des coordonnées SVG et des pourcentages : le tableau situe les pages, il ne mesure pas des montants.

| Page ou module | loc | fix | nb | € | Formateur(s) de montant constaté(s) |
|---|---|---|---|---|---|
| `NEXUS-Cockpit-v2.html` | 5 | 2 | 6 | 10 | `euros` (entier arrondi, U+00A0) ; R2 ajoute `pctFr`, `texteFr` ; restes composés à la main avant R2 : succès, évolution, top ventes, pires produits |
| `NEXUS-Tempo-v2.html` | 7 | 0 | 0 | 31 | `fmtNb` (entier arrondi), `fmtPct` et `signe` (1 décimale, vrai signe moins), `fmtDec(x, n)` ; unité collée par une **espace ordinaire** |
| `NEXUS-Brief-v1.html` | 5 | 4 | 5 | 10 | `fmtEur` (`Math.round(x).toLocaleString('fr-FR') + ' €'`, espace ordinaire) ; `toFixed(0)` pour des pourcentages |
| `nexus-brief-performance.js` | 1 | 12 | 0 | 3 | un `fmt(n, d)` local qui remplace les espaces par `NBSP` (le seul qui insère déjà) ; `toFixed(1)` surtout pour des coordonnées de graphique |
| `NEXUS-Produits-v1.html` | 2 | 4 | 1 | 12 | `fmtEur` (**2 décimales**), `fmtN(v, d)` (`toFixed` + remplacement du point), `fmtPct` (U+00A0) |
| `NEXUS-Paye-v1.html`, `nexus-paye-moteur.js` | 0 | 4 + 6 | 0 | 6 + 2 | `euros(c)` : centimes ÷ 100 en `toFixed(2)` : **point décimal**, signe `+` explicite ; libellés d'écart `montantRetenu.toFixed(2)` |
| `NEXUS-Carburants-Pilotage-v1.html` | 18 | 19 | 0 | 15 | `toLocaleString('fr-FR')` entier et `toFixed` mêlés (litres, euros, pourcentages) |
| `NEXUS-FDJ-Manager-v1.html` | 9 | 1 | 0 | 18 | `toLocaleString('fr-FR')` |
| `NEXUS-Verify-v1.html` | 4 | 31 | 0 | 52 | `toFixed` en majorité (page de contrôle interne) |
| `NEXUS-Rapport-v1.html`, `nexus-rapport-moteur.js` | 1 + 2 | 15 + 7 | 0 | 0 + 1 | `toFixed` (rapports : précision à conserver) |
| `nexus-conseiller.js` | 3 | 3 | 0 | 18 | `fmt` entier, `… €` espace ordinaire, `toLocaleString` sur `risqueEur` ; texte partagé Brief, Pulse, Tempo, Cockpit |
| `nexus-risques-moteur.js` | 0 | 3 | 0 | 19 | `impactMesure.toFixed(0) + ' €'` : **sans séparateur de milliers** ; texte partagé |
| `nexus-vocabulaire.js` | 3 | 4 | 0 | 9 | `feriesNb`, `moisNb` (entiers), `litres` avec vrai signe moins |
| `nexus-secteurs-moteur.js` | 4 | 7 | 0 | 13 | mix `toLocaleString` / `toFixed` |
| `NEXUS-Capital-v1.html`, `NEXUS-Campagne-v2.html`, `NEXUS-Centre-Intelligence-v1.html` | 1 / 7 / 6 | 4 / 1 / 2 | 0 | 5 / 4 / 12 | formateurs locaux |
| Pulse (`nexus-pulse-pilotage.js`, `-priorites.js`, `-reprise.js`) | 0 | 0 | 0 | 0 | **aucun formateur de montant** : Pulse ne fait que relayer des textes de moteurs |

Constats :
1. **Au moins six manières** d'écrire un montant : entier arrondi (`Math.round`), deux décimales (`toLocaleString` avec `minimumFractionDigits: 2`), `toFixed(2)` à point décimal, `toFixed(0)` sans milliers, centimes entiers ÷ 100, texte de moteur.
2. **Une seule** copie insère déjà des espaces insécables (`nexus-brief-performance.js`) ; Tempo et Brief collent l'unité par une espace ordinaire (coupure possible entre chiffre et €).
3. Les **textes de moteurs partagés** (`nexus-conseiller.js`, `nexus-risques-moteur.js`) fixent le rendu dans Brief, Pulse, Tempo et Cockpit : Cockpit les reformate à l'affichage (R2) ; la correction à la source reste un lot distinct, noté en dette.
4. Aucune page ne hiérarchise entier et centimes aujourd'hui.

## 3. API proposée (module partagé à venir, `nexus-montant.js`)
Deux fonctions pures, aucune dépendance, aucun accès DOM :
- `texte(v, opts)` renvoie la chaîne française : `119,63 €` (U+00A0 avant €, U+202F pour les milliers, `−` pour le négatif). Sert aux **phrases**, aux `aria-label`, aux exports et aux tests.
- `html(v, opts)` renvoie le balisage hiérarchisé : `<span class="mnt"><span class="mnt-ent">119</span><span class="mnt-dec">,63</span><span class="mnt-dev">&nbsp;€</span></span>`.
- `opts` : `signe` (affiche « + » devant un positif), `abrege` (k€, M€ pour un grand indicateur de synthèse, produit un montant approché).
- CSS : **une classe racine** `.mnt` et trois sous-éléments ; la taille de base vient du conteneur (`font-size`), jamais du composant ; `.mnt-dec` et `.mnt-dev` à 0,72 em, graisse 500, couleur `--text-mid`. `font-variant-numeric: tabular-nums`, `white-space: nowrap`, même ligne de base (aucun `vertical-align` décalé).
- La valeur passée est **le nombre de la source** : la fonction n'arrondit qu'au centime pour le rendu et ne renvoie jamais un nombre. Aucune comparaison ni aucun calcul n'a besoin d'elle.
- Le composant n'est **jamais** appliqué dans un conteneur de texte de moteur (`data-texte-moteur` dans Cockpit) : une épreuve le vérifiera en R3b, avec un mutant.

## 4. Cas limites (tous montrés sur la planche)
| Cas | Rendu proposé |
|---|---|
| Négatif | `−48,50 €` (vrai signe moins, entier en `--red` ; la couleur seule ne porte jamais le sens) |
| Nul | `0,00 €` |
| Moins d'un centime (0,004) | `0,00 €` ; la valeur n'est pas modifiée, seul le rendu est au centime |
| Moins zéro (−0,004) | `0,00 €` sans signe (jamais « −0,00 ») |
| Décimal | `119,63 €` avec `119` en valeur principale |
| Entier | `120,00 €` : les centimes sont conservés (décision du gérant). **Tension avec R2** : R2 écrit `120 €` dans les phrases de moteurs (« un entier reste sans décimale », Guardian 7737693174). À arbitrer : un seul rendu pour les entiers, ou deux (composant hiérarchisé avec centimes, phrases sans) |
| Grande amplitude | `12 345 678,90 €` ; `nowrap`, et le conteneur peut défiler horizontalement ou réduire l'espace, jamais couper entre chiffre et € |
| Absent (`null`, `undefined`, `NaN`) | `—` avec `aria-label="montant non disponible"`, **jamais** `0,00 €` (une absence de donnée n'est pas un zéro) |
| Abrégé | `≈ 1,2 M€` ou `≈ 48,2 k€`, sous 1 000 € le montant reste exact (`842,10 €`), jamais d'abréviation dans une fiche détaillée ou un rapport |
| Négatif abrégé | `≈ −2,8 M€` |
| Pourcentages, litres | hors périmètre de ce composant (autre fiche) ; l'unité resterait insécable |

## 5. Montant approché : identifiable et exact accessible
- Identifiable : préfixe `≈`, soulignement pointillé, curseur d'aide ; l'abréviation seule ne suffit pas.
- Exact : au **survol** (bureau, `@media (hover: hover) and (pointer: fine)`), à l'**appui** sur mobile (bouton, bulle ouverte, refermée par un second appui, un appui ailleurs ou Échap), au **clavier** (le bouton est focalisable, Entrée ou Espace ouvre).
- Le survol seul ne porte jamais l'information : l'`aria-label` du bouton contient « environ … , valeur exacte … ».
- La bulle est à la demande : aucun saut de mise en page (position absolue), aucune animation.

## 6. Accessibilité
- `aria-label` complet sur chaque montant hiérarchisé (« 119,63 € ») : un lecteur d'écran ne lit pas « 119 » puis « 63 » séparément ; les sous-éléments visuels restent la présentation.
- Contraste des centimes (`--text-mid`) : Nuit 6,85:1 sur `--panel` et 6,55:1 sur `--panel-raised` ; Jour 7,58:1 et 6,73:1 (calculés sur les jetons, seuil AA 4,5:1). `--text-dim` n'est **pas** retenu pour les centimes (4,85:1 à 5,07:1 en Nuit : admis, mais sans marge).
- Aucune couleur seule ne porte le signe : `−` est écrit ; la couleur rouge du négatif ne dépend ni de l'ambre ni du Jour (rien d'ambre sur `--panel-raised` en Jour).
- Taille : les centimes à 0,72 em restent à au moins 12 px dès que le chiffre principal fait 17 px ; sous 17 px, utiliser le format phrase (une seule taille).
- `prefers-reduced-motion` : le composant n'anime rien.

## 7. Plan de généralisation proposé (non engagé)
1. R3b : composant unique dans Cockpit (une fonction de rendu, une classe), épreuves : valeurs identiques, jamais dans `data-texte-moteur`, négatif, nul, décimal, grande amplitude à 320 px.
2. Extraction en `nexus-montant.js` partagé après validation de la planche ; chaque page l'adopte séparément (un lot par page, `?v=` incrémenté sur toutes les pages qui le chargent).
3. Tempo, Brief, Produits, Paye (centimes ÷ 100 sans erreur d'arrondi), Carburants, FDJ ensuite ; aucun changement de calcul à aucune étape.
4. Correction des textes de moteurs partagés : lot séparé (Brief, Pulse, Tempo, Cockpit changent ensemble).

## 8. Ce qui n'est pas fait ni vérifié
- La planche a été **chargée** dans Chromium local (Nuit et Jour, 320 et 1280 px) : aucune erreur de script, aucune requête externe, ouverture de la bulle d'un montant approché confirmée par l'état du DOM. **Je n'ai pas regardé le rendu** : rien n'est affirmé sur l'apparence, les hauteurs, l'alignement de ligne de base ni le défilement.
- Le contraste est calculé sur les jetons, pas mesuré à l'écran.
- L'inventaire est une lecture du code : les `toFixed` de coordonnées de graphique n'ont pas été triés un à un.
- Montants en autres devises, litres, pourcentages : hors périmètre.

## 9. Points à arbitrer
1. Entiers : `120,00 €` (centimes toujours conservés) ou `120 €` ; accord à trouver avec la règle R2 des phrases.
2. Seuil d'abréviation (proposé : 1 000 € ; k€ de 1 000 à 999 999, M€ au-delà) et pages autorisées à abréger.
3. Rouge du négatif : conservé, ou négatif en `--text` avec le seul signe.
4. Nom du module partagé et place dans le Design System (aucun dossier de Design System n'existe encore : `docs/conception/design-system/` est créé par cette fiche).
