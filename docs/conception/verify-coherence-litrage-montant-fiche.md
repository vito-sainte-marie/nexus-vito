# Verify : cohérence entre litrages et montant piste, fiche de conception

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (section 3 « Budget du premier écran », section 7 fiche courte, 12.3 quatre états de donnée, 12.4 un seul calcul une seule voix, 12.10 un mutant par épreuve de garde).
Lot : VERIFY-COHERENCE-LITRAGE-MONTANT (brief de Guardian, commentaire 8168315687, arbitré par le gérant le 28/12 à 19 h 50). Cette PR ne contient que cette fiche et sa maquette. Aucun code applicatif, aucune migration, rien n'est exécuté sur une base, aucun outil Supabase n'a servi. Le code viendra après la revue de Guardian, sur GO écrit du gérant.

Le skill `nexus-design-experience` n'est pas dans la liste des skills de cette session. La fiche suit donc le référentiel lu dans le dépôt, sans ce skill. Le texte a été écrit à la main selon le protocole d'écriture naturelle.

**Révision du 29/12/2026** : la fiche intègre les arbitrages de Guardian (commentaire 8168936440 : Q1 à Q14, présentation allégée du message). La table des questions est en section 9. Aucun code avant le « go code » du gérant.

Toutes les lignes citées sont relues sur `origin/production` au `df71e7d1` (fusion de #754), jamais de mémoire. Toutes les valeurs de la maquette et des exemples sont fictives (« Station A (fictive) »). Le cas réel qui a motivé le lot n'est reproduit nulle part.

## 1. Fiche (gabarit section 7)

1. **Utilisateur cible** : le manager (ou le gérant) qui saisit ou corrige un quart dans Verify, puis celui qui valide la caisse piste.
2. **Besoin principal** : être prévenu, avant d'enregistrer ou de valider, quand le litrage saisi par carburant et le montant du ticket pupitre ne racontent pas la même vente.
3. **Trois informations à comprendre en premier** (résultat d'abord, détails à la demande) :
   1. le titre « Montant et litrages à vérifier » ;
   2. une phrase : le montant saisi est inférieur (ou supérieur) de X € (Y %) au montant attendu ;
   3. « Vous pouvez enregistrer et valider quand même. »
   Tout le reste (montant attendu, montant saisi, écart, seuil, litrage indicatif, prix utilisés avec leur date d'effet) est derrière le lien « Voir le détail du calcul », replié par défaut.
4. **Actions possibles** : corriger un litrage ou le montant, puis voir le message se recalculer ; ouvrir ou refermer le détail du calcul ; ou enregistrer et valider quand même. Aucune action nouvelle, aucun bouton ajouté, aucune confirmation supplémentaire.
5. **Canevas** : un bloc de message dans la carte « Ventes théoriques » de `NEXUS-Verify-v1.html`, sous le champ du montant piste (`v_montant_piste`, l.704), donc sous les trois litrages. Même bloc, replié de la même façon, repris dans le panneau de validation de l'historique (l.3916). Pas de nouvelle page, pas de nouvel onglet.
6. **Composants réutilisés** : `.note` (l.81), `label.f` (l.318), `.total-ligne` (l.99), et le style des bandeaux de la carte (`#noteVentePisteLegacy`, `#alertePrixCarburantsVente`, l.686-688, fond teinté, coins de 8 px, mono 11 px). Un seul élément nouveau : le lien de détail, un `button` de 44 px de haut qui porte `aria-expanded` et `aria-controls`. Couleurs : la famille `--t-*` (`--t-panel`, `--t-raised`, `--t-line`, `--t-text`, `--t-mid`, `--t-amber`, `--t-green`), alias des jetons de la page comme dans les autres pages (par exemple `NEXUS-Achats-v1.html` l.38 : `--t-bg:var(--bg); --t-panel:var(--panel); ...`). Verify ne définit pas ces alias aujourd'hui : le lot de code ajoute une ligne `:root` d'alias, sans aucune couleur en dur. Si Verify reçoit un thème un jour, l'alerte le suit.
7. **Réservé aux détails** : tout ce qui est derrière « Voir le détail du calcul » : montant attendu, montant saisi, écart, seuil appliqué, litrage indicatif, prix utilisés avec leur date d'effet. Le message visible tient en trois lignes.
8. **Premier écran** : à 375 × 812 comme à 1 280 × 800, Verify ouvre sur le formulaire du quart. Le message n'est pas sur le premier écran à l'ouverture (il n'existe qu'après saisie). Une fois les litrages et le montant saisis, il apparaît juste sous le champ du montant, dans la même carte. Ce point est à lire sur la maquette (section 6), non mesuré à 375 px.
9. **États** : non applicable (rien à comparer), cohérent, alerte (détail replié ou déplié), comparaison impossible. Détail section 4.
10. **Exceptions à la charte** : aucune. Pas de couleur nouvelle : `--t-amber` pour l'alerte non bloquante (le rouge reste réservé à ce qui bloque).
11. **Maquette** : `docs/conception/maquettes/verify-coherence-litrage-montant-2026-12-29.html` (390 et 1 280 px, Nuit et Jour).

## 2. Ce que le code fait aujourd'hui (VÉRIFIÉ, fichier, ligne, citation courte)

### 2.1 Quel champ porte le montant des ventes piste

Trois noms existent. Ils ne désignent pas la même chose.

| Nom | Où | Preuve |
| --- | --- | --- |
| `v_montant_piste` | champ de saisie, ticket pupitre | `NEXUS-Verify-v1.html` l.704 : `<input type="text" inputmode="decimal" id="v_montant_piste"` ; lu par `lireMontantVente()` l.2632 : `return numFR(document.getElementById('v_montant_piste').value);` |
| `montant_ventes_piste` | colonne de `audits_caisse`, **le montant du ticket pupitre tel que saisi** | l.3471 : `montant_ventes_piste: ventePisteResultat.montantSaisi ? ventePisteResultat.montant_piste : null,` ; relu à la modification l.4080 : `setValFR('v_montant_piste', a.montant_ventes_piste);` |
| `vente_piste` | colonne de `audits_caisse`, **la vente retenue pour le calcul de caisse** | l.3264 : `const vente_piste = ventePisteResultat.vente;` ; écrite l.3451 ; utilisée pour l'écart de caisse l.3337 : `const attenduPiste = vente_piste - transfert - remise_cuve + ...` |

`vente_piste` n'est pas toujours le montant saisi. `calculerVentePiste()` (l.2635) renvoie `vente: montant_piste` quand le montant est saisi (l.2648), mais aussi une valeur historique (`VENTE_PISTE_LEGACY`, l.2657-2658) ou une estimation litrage × prix (l.2664-2671, cas qui bloque l'enregistrement). Dans ces deux derniers cas, comparer `vente_piste` aux litrages comparerait un montant déjà calculé à partir des litrages, donc ne prouverait rien.

**Choix proposé** : le contrôle compare `montant_ventes_piste` (le champ `v_montant_piste` en saisie, la colonne du même nom à la validation et à la modification). Quand ce montant est vide, il n'y a rien à comparer : état « non applicable ».

Les trois litrages sont lus par `lireLitragesVente()` (l.2615-2621), qui écrit `numFR(...) || 0` pour chacun : un champ vide et un zéro sont donc identiques. Ils sont écrits dans `litrage_gazole`, `litrage_sp95`, `litrage_gnr` (l.3459-3461) et relus l.4050 et suivantes.

### 2.2 Les prix que Verify connaît aujourd'hui

Verify lit **un seul prix**, mensuel, sans date d'effet : `chargerPrixCarburants()` (l.2561-2567) lit `station_config.prix_carburants` et ne le retient que si `prix.mois === moisCourant` (l.2566). Il sert à la remise en cuve et à l'estimation de la vente piste (l.2664). Pour un quart d'un mois passé, ce prix est absent : Verify ne sait pas dire le prix qui s'appliquait ce jour-là.

Verify ne charge ni `nexus-carburant-moteur.js` ni `nexus-carburant-donnees.js` (liste des scripts, l.469-493 : aucun des deux).

### 2.3 Le tarif actif de la gestion des tarifs carburants

La gestion des tarifs vit dans `NEXUS-Carburants-Pilotage-v1.html` (bloc « Tarifs actifs ») et dans la table `carburant_tarifs_achat` (migration `20260818005346_carburant_tarifs_achat_prix_snapshot.sql`).

- **Colonnes** : `site`, `carburant`, `date_effet date not null` (l.20), `prix_achat_par_litre`, **`prix_vente_par_litre numeric check (... is null or ... >= 0)`** (l.23, donc **nullable**). Clés de carburant : `CLES_CARBURANT = ['go', 'sp95', 'gnr']` (`nexus-carburant-moteur.js` l.191).
- **Écriture** : `validerTarifAchat()` (Pilotage l.5185-5210) lit `tarif_date_effet`, `tarif_prix_achat`, `tarif_prix_vente`. Le champ du prix de vente porte `placeholder="Optionnel"` (l.5169). Chaque saisie crée une nouvelle ligne (`enregistrerTarifAchat`, `nexus-carburant-donnees.js` l.1433-1445).
- **Choix du tarif à une date** : `resoudreTarifActifParmi(tarifs, dateCibleISO)` (`nexus-carburant-moteur.js` l.1496) : `if (t.date_effet > dateCibleISO) return;` puis garde la ligne de plus grand `date_effet`. Même règle côté base, dans le déclencheur de la migration (l.96-97) : `where site = new.site and carburant = new.carburant and date_effet <= v_date order by date_effet desc, created_at desc limit 1`. La table est commentée ainsi (l.30) : « Le tarif actif à une date = le plus récent avec date_effet <= date. »
- **Lecture** : `chargerHistoriqueTarifsAchat(client, siteId, carburant, limite = 24)` (`nexus-carburant-donnees.js` l.1411-1418), le plus récent en premier, **limité à 24 lignes par carburant**.
- **Accès** : la politique `select_carburant_tarifs_achat` (migration l.36-43) ouvre la lecture à tout employé du site (`site = (select current_employee_site_id())`). Verify peut donc lire, sans migration.
- **Libellé de la source** : `libelleTarifActif(tarif)` (`nexus-carburant-moteur.js` l.1512) écrit `... €/L - effet depuis jj/mm/aaaa (source)` à partir de `date_effet` et `source_type`, mais pour le prix d'**achat**. Rien n'existe pour le prix de vente.

### 2.4 Constat à porter à Guardian : deux « prix de vente » coexistent

Pilotage affiche « Prix de vente » à côté du tarif actif (l.5090-5091), mais ce prix de vente vient de `station_config.prix_carburants` (`prix ? prix[cle] : null`, l.5066), pas de `prix_vente_par_litre`. La colonne `prix_vente_par_litre` n'est lue par aucun écran (recherche dans les `.js` et `.html` hors tests : une seule occurrence, l'écriture à `nexus-carburant-donnees.js` l.1441). Autrement dit, la colonne que le brief désigne (« tarif ACTIF de la gestion des tarifs ») existe et se saisit, mais n'est aujourd'hui consommée nulle part, et rien dans le code ne dit si les stations la renseignent. **Non prouvé ici** : son taux de remplissage en production (aucune lecture sans GO et filtre de site).

## 3. La règle de calcul

Un seul calcul, une seule voix. Une fonction pure `controlerCoherenceLitrageMontant(entree)` est ajoutée à `nexus-verify-moteur.js` (export dans `global.NexusVerifyMoteur`, l.661). La page l'appelle, et n'écrit ni formule ni seuil de son côté. Elle ne modifie aucune règle de caisse, de validation ni d'écart : `calculerVentePiste`, `attenduPiste` (l.3337) et les écrans de validation restent tels quels.

**Entrée** : `litres {go, sp95, gnr}`, `montantPiste` (nombre ou vide), `tarifs {go, sp95, gnr}` où chacun est le tarif actif déjà résolu à la date du quart (`{prixVente, dateEffet, sourceType}`) ou `null`, et, en option, les deux seuils (par défaut les constantes du moteur).

**Constantes du moteur** : `SEUIL_COHERENCE_LITRAGE_POURCENT = 5` et `SEUIL_COHERENCE_LITRAGE_EUROS = 100`. Rien de propre à une station.

**Règles** :

1. Un carburant est « concerné » si son litrage est strictement supérieur à 0. Un carburant à 0 L ne demande aucun tarif et pèse 0 dans le total.
2. `montantAttendu = Σ (litres × prixVente)` sur les carburants concernés, au prix de vente du tarif actif à la date du quart.
3. `ecart = montantPiste - montantAttendu` (signe conservé : négatif, le montant saisi est trop bas pour ces litrages).
4. `seuil = max(5 % × montantPiste, 100 €)`. Alerte si `|ecart| > seuil`, strictement. À l'égalité, pas d'alerte.
5. Tous les calculs se font en centimes entiers (la fonction `centimes`, l.313-317, existe déjà), pour que les cas limites ne dépendent pas des flottants.
6. **Litrage indicatif** pour chaque carburant concerné ou non : le litrage qui, seul changé, ramènerait le montant attendu au montant saisi : `(montantPiste - Σ autres carburants) / prixVente`. Il n'est montré que s'il est positif ou nul. Il reste indicatif.
7. Si un carburant concerné n'a pas de tarif actif, ou si son tarif actif n'a pas de prix de vente, le résultat est « comparaison impossible » et ne porte **aucun** montant attendu. Rien n'est inventé, aucun repli.

**Date du tarif** : la date du quart (`v_date`, l.3251 : `const date = document.getElementById('v_date').value;`), pas la date du jour. Un quart d'un mois passé se compare aux prix de son jour.

**Où résoudre le tarif** (arbitré par Guardian, Q3) : une seule résolution, `resoudreTarifActifParmi`, appelée et jamais recopiée dans Verify. La lecture est bornée par la date du quart : pour chaque carburant, les lignes de `carburant_tarifs_achat` dont `date_effet` est inférieure ou égale à la date du quart, les plus récentes d'abord (`order date_effet desc, created_at desc`), en petit nombre. Ce filtre borne la lecture, il ne choisit rien : c'est `resoudreTarifActifParmi` qui désigne le tarif. À date d'effet égale, elle garde la première ligne rencontrée (`t.date_effet > trouve.date_effet` est strict, l.1500), donc la plus récente par `created_at` quand la lecture est triée ainsi, comme le déclencheur de la base. Pas de limite de 24 lignes. Détail des deux façons d'obtenir la fonction : question Q3, section 9.

## 4. États (référentiel 12.3) et textes exacts

| État | Quand | Texte (provisoire, à valider par Guardian) |
| --- | --- | --- |
| Non applicable | montant vide, ou aucun litrage supérieur à 0, ou saisie en cours | rien d'affiché |
| Mesuré, cohérent | `abs(ecart) <= seuil` | « Montant et litrages cohérents. » (une ligne neutre, sans chiffre, sans lien) |
| Mesuré, alerte | `abs(ecart) > seuil` | trois lignes visibles, détail replié (voir ci-dessous) |
| Non disponible | tarif absent ou sans prix de vente pour un carburant concerné | voir ci-dessous |
| Chargement des tarifs | lecture en cours | rien d'affiché, le message n'apparaît qu'une fois les tarifs lus |
| Erreur de lecture des tarifs | échec de la requête | « Comparaison impossible : les tarifs n'ont pas pu être lus. Vous pouvez enregistrer. » |

**Alerte, ce qui est visible** (résultat d'abord, exemple fictif) :

> **Montant et litrages à vérifier**
> Le montant saisi est inférieur de 1 950,00 € (48,7 %) au montant attendu.
> Vous pouvez enregistrer et valider quand même.
> [Voir le détail du calcul]

Variante pour un écart positif : « Le montant saisi est supérieur de X (Y %) au montant attendu. »

**Alerte, ce qui est derrière le lien** (replié par défaut ; le lien devient « Masquer le détail du calcul » une fois ouvert) :

> Montant attendu : 5 955,00 €
> Montant saisi : 4 005,00 €
> Écart : moins 1 950,00 € (moins 48,7 %)
> Seuil d'alerte : 200,25 € (5 % du montant saisi, 100 € au minimum)
> Litrage qui expliquerait le montant, un carburant à la fois (indicatif) : SP95 environ 800 L au lieu de 1 800 L ; Gasoil environ 53 L au lieu de 1 200 L. À vérifier sur le ticket pupitre.
> Prix de vente utilisés : Gasoil 1,700 €/L, actif depuis le 01/12/2026 ; SP95 1,950 €/L, actif depuis le 01/12/2026 ; GNR 1,350 €/L, actif depuis le 15/11/2026.

Variante pour un écart positif : « Écart : plus X (plus Y %) ». Le pourcentage est calculé sur le montant saisi, comme le seuil. Les mots « moins » et « plus » sont écrits, le signe n'est jamais seul. Montants au format français : virgule décimale, espace pour les milliers, deux décimales ; litres arrondis au litre. Rien n'est perdu par rapport à la première version de la fiche : tout ce qui a quitté le premier niveau est dans le détail.

**Accessibilité du lien** : un `button` de type `button`, `aria-expanded="false"` à l'ouverture de la page, `aria-controls` vers le bloc de détail ; le bloc de détail porte l'attribut `hidden` tant qu'il est replié. 44 px de haut au minimum. Le bloc entier garde `role="status"`. L'état déplié ou replié ne survit pas à un recalcul : après une correction, le détail se referme. Le même bloc, avec le même lien, apparaît dans le panneau de validation.

**Comparaison impossible** (le préfixe est celui du brief) :

- aucun tarif à la date : « Comparaison impossible : pas de tarif actif pour SP95 au 28/12/2026. »
- plusieurs carburants : « Comparaison impossible : pas de tarif actif pour Gasoil, SP95 au 28/12/2026. »
- tarif sans prix de vente : « Comparaison impossible : le tarif actif de SP95 (depuis le 01/12/2026) n'a pas de prix de vente. »
- les deux cas mêlés : une phrase par cause, séparées par un point.
- toujours la fin : « Vous pouvez enregistrer. »

**Cas jamais affichés comme un zéro** : tarif absent, montant absent, tarif lu en erreur. Un GNR à 0 L est un zéro réel pour ce contrôle (règle 1), pas une donnée manquante.

## 5. Où et quand le message apparaît

- **Saisie et modification d'un quart** : le message se met à jour à la fin de la saisie d'un des quatre champs (événement `change`, au départ du champ), pas à chaque frappe, pour ne pas faire clignoter une alerte pendant qu'on tape « 1200 ». Même chose pour la date (le tarif dépend de la date). Les quatre champs sont ceux de `majAffichageVentePiste` (l.2685 et suivantes).
- **Avant l'enregistrement** : au clic sur `btnCalculer` (l.844, gestionnaire l.3250 et suivantes), le résultat est recalculé et le message reste affiché. Il n'y a ni `alert`, ni confirmation, ni blocage. Le contrôle existant du montant obligatoire (l.3259-3262) ne change pas.
- **Avant la validation de la caisse piste** : dans le panneau de confirmation de l'historique (bouton `btnConfirmerValidation`, l.3916), le même message est calculé à partir des colonnes de l'audit (`litrage_gazole`, `litrage_sp95`, `litrage_gnr`, `montant_ventes_piste`, `date`) et affiché au-dessus du bouton. Le bouton reste actif.
- **Une seule fonction, deux appelants** (formulaire, panneau). Un test garde l'absence de second calcul (section 7).

## 6. Mesures de la maquette (Chromium sans écran, Playwright)

Maquette révisée le 29/12/2026 (détail replié par défaut, états replié et déplié). Mesurées sur le DOM, quatre cadres : 390 et 1 280 px, Nuit et Jour. Aucun jugement d'apparence, c'est à Guardian de regarder.

- Largeurs des cadres : 390 et 1 280 px. Aucun défilement horizontal (largeur de contenu de 388 et 1 278 px, soit la largeur moins les deux bordures). Aucune erreur de console.
- Cibles tactiles : champs, lien « Voir le détail du calcul », bouton d'enregistrement et bouton de validation : 44 px de haut au minimum, 139 px de large au minimum (le lien, le plus étroit).
- Lien de détail : `button` avec `aria-expanded` (`false` replié, `true` déplié), `aria-controls` vers le bloc de détail, qui porte `hidden` quand il est replié. La maquette n'a aucun script : le dépli n'est pas actionnable, les deux états sont montrés côte à côte.
- Taille de police minimale : 11 px.
- Contrastes de texte, sur fond composé : minimum 5,34 en Nuit et 4,75 en Jour, sur tous les styles de texte des quatre cadres (détail replié compris, mesuré même masqué).
- Hauteur de l'alerte repliée : environ 148 px à 390 px dans le cadre de la maquette (elle en faisait environ 316 dans la première version, détail visible). Elle commence à 353 px depuis le haut du cadre, bouton d'enregistrement à 604 px. **Le cadre ne contient pas l'en-tête, les onglets ni le bandeau de contexte du quart de Verify** : la position réelle sur un écran de 812 px de haut est donc plus basse et n'est **pas mesurée**. À lire par Guardian.
- À 1 280 px : carte du formulaire à gauche, autres états à droite, hauteur du cadre de 994 px. En vue bureau, Verify range ses cartes en deux colonnes dans une largeur de 1 180 px au plus (`body.nexus-desktop .verify-grid`, l.441-443) : la carte réelle est donc plus étroite que dans ce cadre. Le cadre 1 280 px est une vue de conception, à confirmer en recette.
- Couleurs du message : jetons `--t-*` uniquement (alias de ceux de la page). Les cadres Jour redéfinissent les jetons de base comme Pilotage (l.556), les alias les suivent.
- Aucune valeur réelle : « Station A (fictive) », prix et litres inventés.

## 7. Tests à écrire dans le lot de code (listés, non écrits)

Fichier prévu : `test_verify_coherence_litrage_montant_<date>.js`. Un mutant par cas (référentiel 12.10), cité entre parenthèses. Les valeurs sont fictives.

**Seuil, côté pourcentage (montant 10 000,00 €, seuil 500,00 €)**
1. écart de 500,00 € : pas d'alerte. (mutant : `>` remplacé par `>=`)
2. écart de 500,01 € : alerte. (mutant : seuil à 6 % au lieu de 5 %)

**Seuil, côté euros (montant 1 000,00 €, 5 % = 50,00 €, seuil 100,00 €)**
3. écart de 100,00 € : pas d'alerte ; écart de 100,01 € : alerte. (mutant : `max` remplacé par `min`, le seuil tombe à 50 €)
4. pivot : montant 2 000,00 € (5 % = 100,00 €), écarts de 100,00 € et 100,01 €. (mutant : seuil en euros à 10 €)

**Signe**
5. écart négatif et écart positif de même valeur absolue : même verdict, texte « inférieur » puis « supérieur ». (mutant : valeur absolue retirée, seuls les écarts positifs alertent)

**Carburant sans tarif**
6. SP95 saisi, aucun tarif SP95 : « comparaison impossible », `montantAttendu` absent, aucune alerte. (mutant : tarif absent traité comme prix 0)
7. tarif SP95 présent mais `prixVente` nul : « comparaison impossible » avec la phrase dédiée. (mutant : repli sur le prix d'achat)
8. plusieurs carburants sans tarif : tous nommés dans la phrase. (mutant : seul le premier est nommé)

**GNR à 0**
9. GNR à 0 L et aucun tarif GNR : la comparaison se fait normalement. (mutant : tout carburant exige un tarif)
10. GNR à 0 L avec un tarif GNR : il pèse 0 € dans le total. (mutant : GNR compté au prix sans litres)

**Litrage non corrigé après correction du montant** (cas du lot, valeurs fictives)
11. montant et Gasoil corrigés, SP95 non corrigé : alerte, le litrage indicatif de SP95 est le plus proche du litrage saisi et vaut le litrage corrigé attendu à 1 L près. (mutant : litrage indicatif calculé avec le mauvais carburant)
12. un litrage indicatif négatif n'est pas montré. (mutant : valeur négative affichée)

**Date du tarif**
13. deux tarifs pour un carburant, le plus récent à une date d'effet postérieure à la date du quart : c'est l'ancien qui sert. (mutant : tarif le plus récent pris sans condition de date)
14. quart antérieur à tout tarif : « pas de tarif actif ». (mutant : premier tarif pris par défaut)

**Montant absent, litrages absents**
15. montant vide : état non applicable, rien d'affiché. (mutant : montant vide traité comme 0, alerte permanente)
16. aucun litrage : non applicable. (mutant : attendu à 0 comparé au montant saisi)

**Saisie possible malgré l'alerte** (banc navigateur)
17. alerte affichée : `btnCalculer` reste actif, aucun `alert` natif, l'enregistrement se poursuit. (mutant : alerte qui désactive le bouton)
18. panneau de validation : alerte affichée, `btnConfirmerValidation` reste actif. (mutant : bouton désactivé)

**Une seule voix**
19. la page appelle `NexusVerifyMoteur.controlerCoherenceLitrageMontant` et ne contient aucune formule `litres * prix` supplémentaire. (mutant : second calcul recopié dans la page)
20. constantes des seuils uniquement dans `nexus-verify-moteur.js`. (mutant : `5` ou `100` en dur dans la page)

**Règles existantes inchangées**
21. empreintes figées de `calculerVentePiste` et de la ligne `attenduPiste`, et de la liste des champs écrits par l'upsert. (mutant : une des trois modifiées)

**Banc d'état**
22. tarifs en erreur de lecture : texte d'erreur, enregistrement possible. (mutant : erreur avalée, aucun message)

**Présentation allégée (détail replié)**
23. alerte affichée : seuls le titre, la phrase d'écart et « Vous pouvez enregistrer et valider quand même. » sont visibles ; le bloc de détail est masqué (`hidden`) et le lien « Voir le détail du calcul » porte `aria-expanded="false"`. (mutant : détail visible par défaut)
24. clic sur le lien : `aria-expanded="true"`, le détail apparaît et contient les six éléments (attendu, saisi, écart, seuil, litrage indicatif, prix utilisés avec leur date d'effet) ; un second clic le referme. (mutant : un des six éléments retiré du détail)
25. rien de perdu : chaque nombre du texte complet de la première version de la fiche se retrouve soit dans la phrase visible, soit dans le détail. (mutant : seuil absent du détail)
26. le lien et les boutons d'enregistrement et de validation mesurent 44 px de haut au minimum, à 390 et à 1 280 px, sans défilement horizontal. (mutant : lien à 24 px de haut)
27. le panneau de validation affiche le même bloc replié par défaut, avec le même lien. (mutant : panneau sans lien, détail toujours visible)
28. après une correction d'un litrage, le détail se referme et le résultat est recalculé. (mutant : état ouvert conservé avec un détail périmé)
29. l'alerte n'utilise que des jetons `--t-*` : aucune couleur en dur dans le bloc. (mutant : une couleur hexadécimale en dur)

**Résolution du tarif (Q3)**
30. la page n'appelle que `resoudreTarifActifParmi` pour choisir le tarif ; aucune comparaison de `date_effet` ailleurs dans Verify. (mutant : seconde comparaison recopiée dans la page)
31. la lecture est bornée par la date du quart (filtre `date_effet` inférieur ou égal) et ne porte aucune limite de 24 lignes ; un quart dont le tarif est plus ancien que la 24e ligne trouve quand même son tarif. (mutant : limite de 24 lignes rétablie)
32. à date d'effet égale, la ligne la plus récente par `created_at` est retenue. (mutant : lecture triée à l'envers)
33. option A seulement (chargement du moteur Carburants dans Verify) : le chargement de `nexus-carburant-moteur.js` dans un contexte vide n'émet aucune requête, n'écrit rien dans le DOM et ne programme aucun minuteur (faux client, faux `document` qui enregistre tout appel, faux `setTimeout` qui enregistre). (mutant : une écriture du DOM ajoutée au chargement)
34. option B seulement (module pur partagé) : les exports et les résultats du moteur sont identiques avant et après l'extraction, sur un jeu de cas figé. (mutant : fonction extraite modifiée d'un cas limite)

Les épreuves de navigateur construisent la page à partir des vrais blocs `<style>` de Verify, jamais d'une copie.

## 8. Plan du code futur (non écrit)

- `nexus-verify-moteur.js` : la fonction, les deux constantes, le formatage des phrases (un seul endroit pour les textes).
- `NEXUS-Verify-v1.html` : un conteneur sous `v_montant_piste`, le lien de détail et son bloc replié, une ligne d'alias `--t-*` dans `:root`, un chargeur de tarifs borné par la date du quart (une lecture par carburant, mise en mémoire par date), l'appel au moteur depuis le formulaire et depuis le panneau de validation. Les balises `script` du moteur Carburants, ou du module pur extrait (question Q3).
- Un fichier de test, une entrée dans la liste des scripts différés si la garde l'exige.
- **Aucune migration** : la colonne et la politique de lecture existent. Un réglage par station demanderait une migration (question Q12), proposé seulement.
- Périmètre figé : les pages gelées ne sont pas touchées (Contrôle inventaire, Contrôle catalogue, Anomalies, Dates courtes et son Relevé, `nexus-lecture-code.js`). Verify n'est pas gelée ; elle n'est pas modifiée par cette PR.

## 9. Questions et arbitrages (arbitrées par Guardian le 29/12/2026, commentaire 8168936440)

| Q | Sujet | Décision |
| --- | --- | --- |
| Q1 | Source du prix de vente | **Accepté.** `carburant_tarifs_achat.prix_vente_par_litre` au tarif actif à la date du quart. Verify n'utilise pas `station_config.prix_carburants` pour ce contrôle : les deux « prix de vente » ne parlent pas en même temps. |
| Q2 | Tarif actif sans prix de vente | **Accepté.** « Comparaison impossible », sans repli. Pour mémoire (Guardian) : la carte « Économie du stock » de Carburants Performance affiche déjà un prix de vente pour les trois tarifs actifs du site pilote, donc le champ est renseigné au moins pour les tarifs en cours. Le rendre obligatoire est hors de ce lot. |
| Q3 | Résolution et lecture du tarif | **Accepté dans son principe**, choix de l'option ci-dessous à confirmer. |
| Q4 | Quart sans montant piste | **Accepté** tel que recommandé : non applicable, rien d'affiché. |
| Q5 | Litrage 0 et litrage absent | **Accepté** : traités pareil dans ce lot (indiscernables aujourd'hui, l.2617). |
| Q6 | Arrondi du litrage indicatif | **Accepté** : calcul sans arrondi, affichage au litre, « environ », du plus proche au plus éloigné du litrage saisi, jamais négatif. |
| Q7 | Quart ancien, tarif plus actif aujourd'hui | **Accepté** : « actif » veut dire actif à la date du quart, avec sa date d'effet affichée dans le détail. |
| Q8 | Quatrième carburant | **Accepté** : liste unique, aucun nom de carburant dans la logique ; en ajouter un est hors de ce lot. |
| Q9 | Base du pourcentage | **Accepté** : le montant saisi, pour le seuil et pour le pourcentage affiché. |
| Q10 | Moment d'affichage | **Accepté** : fin de saisie du champ, aucune confirmation à l'enregistrement ; dans le panneau de validation, au-dessus du bouton. |
| Q11 | Emplacement | **Accepté** : sous le champ du montant, dans la carte « Ventes théoriques ». |
| Q12 | Seuils par station | **Accepté** : constantes du moteur seulement. Un réglage par station resterait un lot séparé avec migration. |
| Q13 | Thème Jour | **Accepté** : Verify n'a pas de thème Jour, aucun n'est créé dans ce lot. Les couleurs de l'alerte passent par les jetons `--t-*` (alias de ceux de la page), pour qu'elle suive un thème que Verify recevrait un jour. |
| Q14 | Confirmation positive | **Accepté** : une ligne neutre et courte quand tout est cohérent (« Montant et litrages cohérents. »). |

### Q3 en détail : deux façons d'obtenir `resoudreTarifActifParmi` dans Verify

La règle de résolution vit dans `nexus-carburant-moteur.js` (l.1496). Verify ne charge pas ce fichier. Guardian demande une seule résolution, pas de copie. Deux options, que je ne tranche pas seul faute d'une preuve d'exécution :

- **Option A : charger `nexus-carburant-moteur.js` dans Verify.** Lecture du fichier : l'en-tête annonce « Aucune dépendance DOM/Supabase, pures fonctions de calcul » (l.63), c'est une fonction anonyme qui ne pose que `window.NexusCarburantMoteur` (l.1721), et une recherche de `document.`, `fetch(`, `setTimeout`, `setInterval`, `.from(`, `addEventListener` et `require(` dans ses 1 752 lignes ne trouve rien. Cela rend l'option plausible. **Preuve manquante** : aucune exécution ici. Le test 33 doit la fournir (aucune requête, aucune écriture du DOM, aucun minuteur au chargement). Coût : environ 1 750 lignes de plus chargées sur Verify, utilisées pour une seule fonction.
- **Option B : extraire la fonction dans un petit module pur partagé** que le moteur importe. Une seule définition, un fichier minuscule à charger dans Verify. Coût : toucher `nexus-carburant-moteur.js` (une ligne de moins, un import de plus), donc un risque de régression sur Pilotage et le moteur de commande, à écarter par le test 34 (exports et résultats identiques). Le moteur étant un fichier de l'environnement partagé, tout changement y mérite une revue séparée.

**Recommandation** : option A, si le test 33 passe. Elle ne modifie aucun fichier existant et prouve l'absence d'effet de bord par un test. Si le test 33 échoue ou si Guardian préfère ne pas charger 1 750 lignes, option B.

La lecture bornée par la date du quart (section 3) demande une fonction de lecture qui n'existe pas encore : `chargerHistoriqueTarifsAchat` porte la limite de 24 lignes (l.1411-1418). Recommandation : une fonction voisine dans `nexus-carburant-donnees.js` (même fichier, même style, client passé en paramètre), qui ajoute le filtre de date et réutilise la résolution. Ce fichier ne contient lui non plus aucun appel au DOM ni aucun minuteur au chargement (recherche faite, mêmes motifs), et se charge avec le moteur ; le test 33 couvre les deux fichiers.

## 10. Risques

- **Contrôle muet si le prix de vente n'est pas saisi** (Q2). Atténué : Guardian signale que « Économie du stock » affiche déjà un prix de vente pour les trois tarifs actifs du site pilote. Reste à confirmer pour les autres sites et pour les quarts anciens (tarifs plus anciens, éventuellement sans prix de vente).
- **Faux « pas de tarif actif » pour un quart ancien** : écarté par la lecture bornée par la date du quart, sans limite de 24 lignes (Q3, test 31).
- **Deux prix de vente dans le code** (section 2.4) : un message qui cite un prix différent de celui affiché dans Pilotage ferait douter. D'où la mention de la source et de la date d'effet dans le message.
- **Alerte lue comme un blocage** : le texte dit « Vous pouvez enregistrer et valider quand même », la couleur est `--t-amber`, le rouge reste aux blocages.
- **Détail replié non lu** : le détail n'est pas nécessaire pour décider d'enregistrer ; il l'est pour comprendre. Le lien est un bouton de 44 px, et la phrase visible dit déjà le sens et l'ampleur de l'écart.
- **Fausse alerte sur une remise en cuve ou un règlement à la caisse** : non, ces montants ne sont pas dans `v_montant_piste`. Ils n'entrent que dans `attenduPiste` (l.3337), que ce lot ne touche pas.
- **Ticket pupitre arrondi** : un écart de quelques centimes est normal (commentaire l.2622-2630). Le plancher de 100 € l'absorbe.

## 11. VÉRIFIÉ, DÉCLARÉ

- **VÉRIFIÉ** (lu dans le dépôt, section 2) : les champs `v_montant_piste`, `montant_ventes_piste`, `vente_piste` et leurs lignes ; la lecture du prix mensuel ; la table `carburant_tarifs_achat`, sa colonne `prix_vente_par_litre` nullable, sa politique de lecture ; la règle de résolution du tarif à une date côté JS et côté base ; la limite de 24 lignes ; l'absence de lecteur de `prix_vente_par_litre` ; la liste des scripts de Verify ; l'absence de DOM, de requête et de minuteur dans le texte de `nexus-carburant-moteur.js` et de `nexus-carburant-donnees.js` (recherche de motifs, non une exécution) ; la famille de jetons `--t-*` et ses alias dans les autres pages.
- **DÉCLARÉ, non vérifié ici** : le taux de remplissage de `prix_vente_par_litre` en production et sur Test (aucune base interrogée) ; l'exécution de `nexus-carburant-moteur.js` une fois chargé dans Verify (test 33 à écrire) ; le comportement de Verify avec un carburant désactivé ; l'affichage sur téléphone réel (la maquette est mesurée en Chromium sans écran).
- Aucun chiffre réel, aucun nom de station, aucun nom d'employé dans cette fiche ni dans la maquette.
