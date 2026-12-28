# Verify : cohérence entre litrages et montant piste, fiche de conception

Référentiel appliqué : NEXUS-REFERENTIEL-CONCEPTION v1.3 (section 3 « Budget du premier écran », section 7 fiche courte, 12.3 quatre états de donnée, 12.4 un seul calcul une seule voix, 12.10 un mutant par épreuve de garde).
Lot : VERIFY-COHERENCE-LITRAGE-MONTANT (brief de Guardian, commentaire 8168315687, arbitré par le gérant le 28/12 à 19 h 50). Cette PR ne contient que cette fiche et sa maquette. Aucun code applicatif, aucune migration, rien n'est exécuté sur une base, aucun outil Supabase n'a servi. Le code viendra après la revue de Guardian, sur GO écrit du gérant.

Le skill `nexus-design-experience` n'est pas dans la liste des skills de cette session. La fiche suit donc le référentiel lu dans le dépôt, sans ce skill. Le texte a été écrit à la main selon le protocole d'écriture naturelle.

Toutes les lignes citées sont relues sur `origin/production` au `df71e7d1` (fusion de #754), jamais de mémoire. Toutes les valeurs de la maquette et des exemples sont fictives (« Station A (fictive) »). Le cas réel qui a motivé le lot n'est reproduit nulle part.

## 1. Fiche (gabarit section 7)

1. **Utilisateur cible** : le manager (ou le gérant) qui saisit ou corrige un quart dans Verify, puis celui qui valide la caisse piste.
2. **Besoin principal** : être prévenu, avant d'enregistrer ou de valider, quand le litrage saisi par carburant et le montant du ticket pupitre ne racontent pas la même vente.
3. **Trois informations à comprendre en premier** :
   1. le montant attendu avec les litrages saisis, le montant saisi et l'écart en euros et en pourcentage ;
   2. quel litrage expliquerait le montant, carburant par carburant (indicatif) ;
   3. d'où viennent les prix, avec leur date d'effet.
4. **Actions possibles** : corriger un litrage ou le montant, puis voir le message se recalculer ; ou enregistrer et valider quand même. Aucune action nouvelle, aucun bouton ajouté, aucune confirmation supplémentaire.
5. **Canevas** : un bloc de message dans la carte « Ventes théoriques » de `NEXUS-Verify-v1.html`, sous le champ du montant piste (`v_montant_piste`, l.704), donc sous les trois litrages. Même bloc, repris dans le panneau de validation de l'historique (l.3916). Pas de nouvelle page, pas de nouvel onglet.
6. **Composants réutilisés** : `.note` (l.81), `label.f` (l.318), `.total-ligne` (l.99), et le style des bandeaux de la carte (`#noteVentePisteLegacy`, `#alertePrixCarburantsVente`, l.686-688, fond teinté, coins de 8 px, mono 11 px). Jetons `:root` l.20-31. Aucun composant nouveau.
7. **Réservé aux détails** : le seuil appliqué, le détail des prix par carburant avec leur date d'effet, le litrage indicatif. Le premier écran garde la phrase d'alerte et les trois montants.
8. **Premier écran** : à 375 × 812 comme à 1 280 × 800, Verify ouvre sur le formulaire du quart. Le message n'est pas sur le premier écran à l'ouverture (il n'existe qu'après saisie). Une fois les litrages et le montant saisis, il apparaît juste sous le champ du montant, dans la même carte. Ce point est à lire sur la maquette (section 6), non mesuré à 375 px.
9. **États** : non applicable (rien à comparer), cohérent, alerte, comparaison impossible. Détail section 4.
10. **Exceptions à la charte** : aucune. Pas de couleur nouvelle : l'ambre existant pour l'alerte non bloquante (le rouge reste réservé à ce qui bloque).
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

**Où résoudre le tarif** : la page charge les lignes de `carburant_tarifs_achat` et passe au moteur le tarif déjà résolu. La résolution reste celle qui existe (`resoudreTarifActifParmi`), appelée, pas recopiée. Voir question Q3.

## 4. États (référentiel 12.3) et textes exacts

| État | Quand | Texte (provisoire, à valider par Guardian) |
| --- | --- | --- |
| Non applicable | montant vide, ou aucun litrage supérieur à 0, ou saisie en cours | rien d'affiché |
| Mesuré, cohérent | `abs(ecart) <= seuil` | « Montant et litrages cohérents : écart de 0,40 € sur 3 995,60 €. » |
| Mesuré, alerte | `abs(ecart) > seuil` | voir ci-dessous |
| Non disponible | tarif absent ou sans prix de vente pour un carburant concerné | voir ci-dessous |
| Chargement des tarifs | lecture en cours | rien d'affiché, le message n'apparaît qu'une fois les tarifs lus |
| Erreur de lecture des tarifs | échec de la requête | « Comparaison impossible : les tarifs n'ont pas pu être lus. Vous pouvez enregistrer. » |

**Alerte** (écart négatif, exemple fictif) :

> **Montant et litrages à vérifier**
> Le montant piste saisi est inférieur de 1 950,00 € (48,7 %) au montant attendu avec les litrages saisis.
> Attendu : 5 955,00 € · Saisi : 4 005,00 € · Écart : moins 1 950,00 €
> Seuil d'alerte : 200,25 € (5 % du montant saisi, 100 € au minimum).
> Pour retrouver le montant saisi en ne changeant qu'un litrage : SP95 environ 800 L (saisi : 1 800 L) ; Gasoil environ 53 L (saisi : 1 200 L). Indicatif, à vérifier sur le ticket pupitre.
> Prix de vente utilisés : Gasoil 1,700 €/L (actif depuis le 01/12/2026), SP95 1,950 €/L (actif depuis le 01/12/2026), GNR 1,350 €/L (actif depuis le 15/11/2026).
> Vous pouvez enregistrer et valider quand même.

Variante pour un écart positif : « Le montant piste saisi est supérieur de X (Y %) au montant attendu avec les litrages saisis. » et « Écart : plus X ».

Le pourcentage est calculé sur le montant saisi, comme le seuil (question Q9). Les mots « moins » et « plus » sont écrits, le signe n'est jamais seul. Montants au format français : virgule décimale, espace pour les milliers, deux décimales ; litres arrondis au litre.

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

Mesurées sur le DOM, quatre cadres : 390 et 1 280 px, Nuit et Jour. Aucun jugement d'apparence, c'est à Guardian de regarder.

- Largeurs des cadres : 390 et 1 280 px. Aucun défilement horizontal (largeur de contenu de 388 et 1 278 px, soit la largeur moins les deux bordures). Aucune erreur de console.
- Cibles tactiles : champs, bouton d'enregistrement et bouton de validation de la maquette : 44 px de haut au minimum, 310 px de large au minimum à 390 px.
- Taille de police minimale : 11 px.
- Contrastes de texte, sur fond composé : minimum 5,34 en Nuit et 4,75 en Jour, sur tous les styles de texte des quatre cadres (le minimum Nuit est mesuré sur le libellé « Comparaison impossible », le minimum Jour sur « Cohérent »). Une première version mesurait 4,42 en Nuit sur la ligne de détail de l'alerte (gris sur fond ambré) : le texte de détail et de fin de l'alerte reprend donc la couleur du texte principal.
- Position de l'alerte à 390 px, dans le cadre de la maquette : de 353 à 669 px depuis le haut du cadre, bouton d'enregistrement à 772 px. **Le cadre ne contient pas l'en-tête, les onglets ni le bandeau de contexte du quart de Verify** : la position réelle sur un écran de 812 px de haut est donc plus basse et n'est **pas mesurée**. À 375 × 812, l'utilisateur fait défiler pour atteindre le montant ; l'alerte apparaît à cet endroit, sous le champ qu'il vient de remplir. À lire par Guardian.
- À 1 280 px : carte du formulaire à gauche, autres états à droite, hauteur du cadre de 669 px. En vue bureau, Verify range ses cartes en deux colonnes dans une largeur de 1 180 px au plus (`body.nexus-desktop .verify-grid`, l.441-443) : la carte réelle est donc plus étroite que dans ce cadre. Le cadre 1 280 px est une vue de conception, à confirmer en recette.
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

Les épreuves de navigateur construisent la page à partir des vrais blocs `<style>` de Verify, jamais d'une copie.

## 8. Plan du code futur (non écrit)

- `nexus-verify-moteur.js` : la fonction, les deux constantes, le formatage des phrases (un seul endroit pour les textes).
- `NEXUS-Verify-v1.html` : un conteneur sous `v_montant_piste`, un chargeur de tarifs (une lecture, mise en mémoire), l'appel au moteur depuis le formulaire et depuis le panneau de validation. Les balises `script` du moteur Carburants (question Q3).
- Un fichier de test, une entrée dans la liste des scripts différés si la garde l'exige.
- **Aucune migration** : la colonne et la politique de lecture existent. Un réglage par station demanderait une migration (question Q12), proposé seulement.
- Périmètre figé : les pages gelées ne sont pas touchées (Contrôle inventaire, Contrôle catalogue, Anomalies, Dates courtes et son Relevé, `nexus-lecture-code.js`). Verify n'est pas gelée ; elle n'est pas modifiée par cette PR.

## 9. Arbitrages restants (avec recommandation)

- **Q1. Quelle source pour le « prix de vente actif » ?** Recommandation : `carburant_tarifs_achat.prix_vente_par_litre`, au tarif actif à la date du quart (section 2.3). C'est la seule source qui porte une date d'effet, et le brief demande de l'afficher. L'autre source, `station_config.prix_carburants`, est mensuelle, sans date d'effet, et se perd pour un mois passé (l.2566). À confirmer par Guardian : c'est bien la gestion des tarifs de Pilotage qui est visée (section 2.4 : aujourd'hui, cette colonne n'est lue par aucun écran).
- **Q2. Tarif actif sans prix de vente.** Le champ est facultatif (Pilotage l.5169). Recommandation : « comparaison impossible » avec la phrase dédiée, sans repli sur le tarif précédent ni sur le prix mensuel (deux prix, deux voix). Si les stations ne renseignent pas ce champ, le contrôle sera muet partout : à mesurer avant le lot de code, par Guardian, avec GO et filtre de site. Alternative à arbitrer : rendre le prix de vente obligatoire dans Pilotage (hors de ce lot).
- **Q3. Chargement du tarif dans Verify.** La règle de résolution est dans `nexus-carburant-moteur.js` (l.1496), la lecture dans `nexus-carburant-donnees.js` (l.1411). Verify ne charge ni l'un ni l'autre. Recommandation : charger le moteur Carburants et appeler `resoudreTarifActifParmi`, plutôt que la recopier dans Verify. Risque : poids du fichier (environ 1 700 lignes) et effets de bord au chargement, **non vérifiés ici**. Autre risque réel : `chargerHistoriqueTarifsAchat` limite à 24 lignes par carburant ; un quart ancien dont le tarif est plus vieux que la 24e ligne verrait à tort « pas de tarif actif ». Recommandation : passer une limite large, ou une lecture bornée par la date du quart, tout en gardant la résolution unique.
- **Q4. Quart sans montant piste.** Recommandation : non applicable, rien d'affiché. Le montant reste obligatoire à l'enregistrement, par la règle existante, sauf audit historique (`VENTE_PISTE_LEGACY`).
- **Q5. Litrage 0 et litrage absent.** Indiscernables aujourd'hui (l.2617 : `|| 0`). Recommandation : les traiter pareil dans ce lot ; une case « aucune vente de ce carburant » dans Verify lèverait l'ambiguïté (lot séparé, même remarque que l'arbitrage A6 de la fiche « Jours en baisse »).
- **Q6. Arrondi du litrage indicatif.** Recommandation : calcul sans arrondi, affichage au litre, précédé de « environ », trié du plus proche au plus éloigné du litrage saisi, jamais négatif.
- **Q7. Quart ancien dont le tarif n'est plus actif aujourd'hui.** Recommandation : « actif » veut dire actif à la date du quart (la règle du déclencheur de la base, l.96-97), et la date d'effet est affichée. Un contrôle au tarif du jour fausserait toute correction d'un quart passé. Un quart antérieur au premier tarif : « pas de tarif actif ».
- **Q8. Quatrième carburant.** Le moteur parcourt une liste de clés (`go`, `sp95`, `gnr`), Verify n'a de colonnes que pour trois. Recommandation : liste unique et lue, aucun nom de carburant dans la logique ; en ajouter un demandera une colonne et un champ, hors de ce lot. Non prouvé : le comportement de Verify pour un carburant désactivé dans la configuration des cuves.
- **Q9. Base du pourcentage.** Le brief dit « 5 % du montant piste ». Recommandation : montant saisi, pour l'alerte et pour le pourcentage affiché (une seule base).
- **Q10. Moment d'affichage.** Recommandation : fin de saisie du champ, pas à la frappe ; aucune confirmation à l'enregistrement (le brief la proscrit) ; dans le panneau de validation, le message est au-dessus du bouton.
- **Q11. Emplacement.** Recommandation : sous le champ du montant, dans la carte « Ventes théoriques ». Le brief dit « sous les litrages » : le montant est le champ juste sous eux, et c'est lui qui déclenche la comparaison.
- **Q12. Seuils par station.** Recommandation : constantes du moteur seulement. Si un réglage devient utile, deux colonnes nullables de `station_config` (NULL signifie le défaut), saisies dans « Paramètres station », avec une migration dans un lot séparé. Rien n'est codé ici.
- **Q13. Thème Jour.** Je n'ai trouvé aucun thème Jour défini dans `NEXUS-Verify-v1.html` (un seul `:root`, l.20-31). Les cadres Jour de la maquette reprennent les jetons Jour de Pilotage (l.556). À confirmer par Guardian : Verify s'affiche-t-elle en Jour sur certains appareils ?
- **Q14. Confirmation positive.** Recommandation : une ligne neutre « cohérent » (état Mesuré), pour que l'utilisateur sache que le contrôle a tourné. Alternative : ne rien afficher quand tout va bien.

## 10. Risques

- **Contrôle muet si le prix de vente n'est pas saisi** (Q2). C'est le risque principal : la fonction serait juste et inutile.
- **Faux « pas de tarif actif » pour un quart ancien** si la lecture reste limitée à 24 lignes (Q3).
- **Deux prix de vente dans le code** (section 2.4) : un message qui cite un prix différent de celui affiché dans Pilotage ferait douter. D'où la mention de la source et de la date d'effet dans le message.
- **Alerte lue comme un blocage** : le texte dit « vous pouvez enregistrer et valider quand même », la couleur est l'ambre, le rouge reste aux blocages.
- **Fausse alerte sur une remise en cuve ou un règlement à la caisse** : non, ces montants ne sont pas dans `v_montant_piste`. Ils n'entrent que dans `attenduPiste` (l.3337), que ce lot ne touche pas.
- **Ticket pupitre arrondi** : un écart de quelques centimes est normal (commentaire l.2622-2630). Le plancher de 100 € l'absorbe.

## 11. VÉRIFIÉ, DÉCLARÉ

- **VÉRIFIÉ** (lu dans le dépôt, section 2) : les champs `v_montant_piste`, `montant_ventes_piste`, `vente_piste` et leurs lignes ; la lecture du prix mensuel ; la table `carburant_tarifs_achat`, sa colonne `prix_vente_par_litre` nullable, sa politique de lecture ; la règle de résolution du tarif à une date côté JS et côté base ; la limite de 24 lignes ; l'absence de lecteur de `prix_vente_par_litre` ; la liste des scripts de Verify.
- **DÉCLARÉ, non vérifié ici** : le taux de remplissage de `prix_vente_par_litre` en production et sur Test (aucune base interrogée) ; le comportement de `nexus-carburant-moteur.js` une fois chargé dans Verify ; le comportement de Verify avec un carburant désactivé ; l'existence d'un thème Jour dans Verify ; l'affichage sur téléphone réel (la maquette est mesurée en Chromium sans écran).
- Aucun chiffre réel, aucun nom de station, aucun nom d'employé dans cette fiche ni dans la maquette.
