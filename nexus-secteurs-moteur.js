// ============================================================
// NEXUS Secteurs — moteur de calcul partagé (11/08/2026)
//
// Née de l'audit stratégique de Frédéric
// ("NEXUS_Audit_Strategique_Brief_Rapport_Direction.pdf") : Brief NEXUS et
// Rapport NEXUS s'organisent désormais autour du "contrat commun d'un
// secteur" (Annexe A de l'audit : statut, évolution, indicateurs
// structurants, principale cause, principale force, principale fragilité,
// niveau de confiance, décision éventuelle, route vers le moteur/la preuve)
// — jamais un tableau de bord supplémentaire, l'équivalent numérique d'un
// directeur d'exploitation qui consolide l'information avant le dirigeant.
//
// Article 11 ("une seule vérité") : ce fichier ne RECALCULE jamais un
// résultat métier qui existe déjà ailleurs. Chaque constructeur de secteur
// assemble uniquement des valeurs déjà produites par nexus-boussole-moteur.js
// (Commerce/Marge/Opérations/Équipe), nexus-carburant-moteur.js (Carburants)
// ou déjà chargées par NEXUS-Brief-v1.html (FDJ, via chargerCandidatsFdj).
// Aucun accès Supabase ici (comme tout moteur NEXUS) — pures fonctions.
//
// Granularité stratégique (audit, "Règle de granularité" section 2 et
// critères d'acceptation section 20) : "Une référence produit ne remonte au
// Brief que si elle est structurante." estDecisionStrategique() est le
// filtre appliqué par NEXUS-Brief-v1.html AVANT de normaliser/fusionner les
// candidats Produits/Marge (nexus-conseiller.js) — ce fichier ne modifie
// jamais nexus-conseiller.js lui-même, la granularité est une politique
// d'affichage propre à Brief NEXUS, pas une règle générale du Conseiller
// (le Cockpit/Produits doit continuer à voir CHAQUE décision, y compris au
// niveau SKU).
//
// Inclure : <script src="nexus-secteurs-moteur.js?v=20260904-0104"></script>
// (après nexus-boussole-moteur.js et nexus-carburant-moteur.js)
// ------------------------------------------------------------

(function (global) {
  // Fenêtre de mesure du pointage : celle de NexusPonctualite (A4-4, 30 jours
  // glissants contre les 30 précédents). Le texte du secteur Équipe l'annonce.
  function fenetrePointageJours() { return (global.NexusPonctualite && global.NexusPonctualite.FENETRE_JOURS) || 30; }
  function boussole() { return global.NexusBoussoleMoteur; }
  function carburantMoteur() { return global.NexusCarburantMoteur; }

  // ------------------------------------------------------------
  // Granularité stratégique (Bloc G de l'audit).
  // ------------------------------------------------------------
  //
  // Seuil de matérialité pour qu'une décision au niveau SKU (référence
  // produit individuelle, règles R2-BAISSE/R3-HAUSSE/R5-MARGE-ECART de
  // nexus-conseiller.js) remonte malgré tout au Brief dirigeant : première
  // valeur documentée comme un premier jet à ajuster avec l'usage réel
  // (même esprit que les seuils SEUIL_* de nexus-boussole-moteur.js,
  // "pondération provisoire, non recalibrée").
  const SEUIL_IMPACT_STRATEGIQUE_EUR = 500;
  // Une référence dont la contribution au CA de son rayon dépasse ce seuil
  // est déjà considérée structurante par nexus-conseiller.js lui-même
  // (règle R4-RENFORT-A, contribution >= 0.15) — repris ici à l'identique,
  // jamais une deuxième valeur qui pourrait diverger. Ce seuil est DÉJÀ
  // adaptatif à l'importance du secteur : un pourcentage du CA du rayon,
  // pas un montant fixe (P2.1 ne le touche pas).
  const SEUIL_CONTRIBUTION_STRATEGIQUE = 0.15;

  // Matérialité relative (12/08/2026, cadrage §4/§15, lot P2.1) : "Seuils
  // adaptatifs selon la taille du site et l'importance du secteur."
  // SEUIL_IMPACT_STRATEGIQUE_EUR (500 €, montant ABSOLU) ne s'adaptait pas
  // à la taille du site — vérifié en base sur le site pilote : CA total
  // produits sur 2 semaines (24/07-06/08/2026) = 65 907 €, sur 3 semaines
  // (01/07-23/07) = 113 279 € ; 500 € y représente 0,44 à 0,76 % du CA de
  // la période, une proportion cohérente à CETTE échelle. Le même montant
  // fixe deviendrait dérisoire sur un site bien plus gros (tout
  // paraîtrait "structurant") ou écrasant sur un site bien plus petit
  // (rien ne remonterait jamais) — exactement le défaut que l'audit
  // signale. `PROPORTION_IMPACT_STRATEGIQUE_CA` est calibrée pour
  // retomber près de 500 € à l'échelle réelle du site pilote ; plancher et
  // plafond évitent les deux cas pathologiques (site quasi sans donnée,
  // ou site déjà très grand).
  const PROPORTION_IMPACT_STRATEGIQUE_CA = 0.006; // 0,6 % du CA total de la période
  const PLANCHER_IMPACT_STRATEGIQUE_EUR = 150;
  const PLAFOND_IMPACT_STRATEGIQUE_EUR = 2000;

  // caTotalPeriode : somme du CA de la période affichée, déjà calculée par
  // l'appelant (Brief a déjà `rowsBrut`/`periodeAffichage` en mémoire —
  // aucune nouvelle lecture Supabase). Repli explicite sur le seuil fixe
  // si le CA n'est pas connu (Article 5 : ne jamais laisser un seuil
  // tomber à 0, ce qui ferait paraître n'importe quel euro "structurant").
  function calculerSeuilImpactAdaptatif(caTotalPeriode) {
    if (!caTotalPeriode || caTotalPeriode <= 0) return SEUIL_IMPACT_STRATEGIQUE_EUR;
    const propose = caTotalPeriode * PROPORTION_IMPACT_STRATEGIQUE_CA;
    return Math.min(PLAFOND_IMPACT_STRATEGIQUE_EUR, Math.max(PLANCHER_IMPACT_STRATEGIQUE_EUR, propose));
  }

  // candidatBrut : un candidat AVANT normalisation (ex. un élément de
  // candidatsProduitsBrut, ou margePlusResultat.candidatTop) — c'est-à-dire
  // avant que normaliserProduit()/normaliserMarge() n'aient éventuellement
  // perdu le champ `contribution`. Un candidat sans `article` (Tempo,
  // Caisse, Stock, Rappel, FDJ, Coach, Advisor) est par construction déjà
  // au niveau agrégé/transversal — jamais un SKU — donc toujours considéré
  // stratégique.
  //
  // `seuilImpactEur` (12/08/2026, P2.1) : 2e paramètre optionnel — l'appelant
  // qui connaît le CA de la période doit passer `calculerSeuilImpactAdaptatif(caTotalPeriode)`
  // ici ; à défaut (paramètre omis), repli sur `SEUIL_IMPACT_STRATEGIQUE_EUR`
  // (non-régression totale pour tout appelant existant qui n'a pas encore
  // été mis à jour).
  function estDecisionStrategique(candidatBrut, seuilImpactEur) {
    if (!candidatBrut) return false;
    if (!candidatBrut.article) return true;
    if (candidatBrut.contribution != null && candidatBrut.contribution >= SEUIL_CONTRIBUTION_STRATEGIQUE) return true;
    const seuil = seuilImpactEur != null ? seuilImpactEur : SEUIL_IMPACT_STRATEGIQUE_EUR;
    return (candidatBrut.impact_eur || 0) >= seuil;
  }

  // ------------------------------------------------------------
  // Constructeurs par secteur — chacun assemble le contrat commun à partir
  // de données DÉJÀ calculées par l'appelant (jamais un second calcul).
  // ------------------------------------------------------------

  // Lot A (Brief v4, § 17) : lecture structurée posée sur chaque secteur, lue par NexusLecturesBrief. Aucun calcul : elle reprend ce que
  // le constructeur a déjà établi. États : 'mesuree', 'non_mesuree' (attendue mais indisponible), 'sans_objet' (le secteur n'a pas cette dimension).
  const pctTxt = x => (x >= 0 ? '+' : '−') + Math.abs(x * 100).toFixed(1).replace('.', ',') + ' %';
  const eurTxt = x => Math.round(x).toLocaleString('fr-FR') + ' €';
  // `chiffre` et `reference` (facultatifs) : le chiffre principal de la carte, et sa période / son objectif en ligne secondaire.
  // Lot R2 : `total` (facultatif) est le résultat commercial déjà calculé sur lequel repose le pourcentage, avec sa période ; jamais un calcul nouveau.
  const lecturePerf = (etat, texte, chiffre, reference, total) => ({ etat, texte: texte || null, chiffre: chiffre || null, reference: reference || null, total: total || null });
  // `libelle` (facultatif) : le texte du badge de maîtrise quand l'état seul ne le dit pas (contrôle à actualiser).
  // `libelle` = texte COURT du badge ; `precision` = la date ou le complément, rendu en ligne de texte sous le badge (R2-e : un badge ne porte jamais une phrase).
  const lectureMait = (etat, anomalies, aConfirmer, libelle, precision) => ({ etat, anomalies: anomalies || [], aConfirmer: aConfirmer || [], libelle: libelle || null, precision: precision || null });
  const jjmm = iso => (/^\d{4}-\d{2}-\d{2}/.test(iso || '') ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : null);
  const litresTxt = x => Math.round(x).toLocaleString('fr-FR') + ' L';
  // Lot R2-c : « Données au » d'une carte = date du chiffre affiché. Pour Carburants, ce sont les litres (dernier litrage), distincts de la date du contrôle
  // (`donnees.date`, inchangée : c'est elle que lisent la Maîtrise et le contrôle de fraîcheur). Champ additif, jamais lu par l'Indice.
  const dateVentesCarburants = c => (c && c.ventesFenetre && c.ventesFenetre.dernierLitrageLe) || null;
  // Résultat commercial des carburants : litres des 7 derniers jours (audits_caisse), évolution déjà calculée, et ce sur quoi ils reposent.
  function totalCarburants(carburants) {
    if (!carburants || carburants.volumeSemaine == null) return null;
    const f = carburants.ventesFenetre || null;
    return {
      valeur: carburants.volumeSemaine, unite: 'L', texte: litresTxt(carburants.volumeSemaine),
      periode: f && f.fin ? `7 jours au ${jjmm(f.fin)}, jour en cours inclus` : '7 jours',
      donneesLe: f ? f.dernierLitrageLe : null,
      quarts: f && f.nbQuartsLitrage != null ? f.nbQuartsLitrage : null,
      partielle: !!(f && f.comparaisonPartielle),
    };
  }
  const lectureVide = () => ({ performance: lecturePerf('non_mesuree'), maitrise: lectureMait('non_mesuree'), donnees: { date: null } });

  function secteurVide(entree, raison) {
    return {
      ...entree, type: 'reel', confiance: 'INSUFFISANT', statut: 'Données insuffisantes', valeur: null,
      detail: raison, moteurs: [], changement: null, force: null, frein: null, risques: [], coherence: null,
      activite: null, maitrise: null, couverture: null, lecture: lectureVide(),
    };
  }

  // `confiance` (12/08/2026, corrigé — audit stratégique Brief NEXUS,
  // P0 "sécuriser l'Indice Boussole") : AVANT ce correctif, `confiance`
  // était piloté par `aucunReleve` (fraîcheur du CONTRÔLE — a-t-on un relevé
  // carburant aujourd'hui ?) alors que `valeur` (le score qui alimente
  // l'Indice Boussole) est piloté par `evolution` (la PERFORMANCE — tendance
  // volume sur 7 jours), une donnée totalement indépendante. Résultat
  // observé par l'audit : un site sans relevé du jour affichait "Données
  // insuffisantes" alors que sa valeur (calculée depuis une évolution très
  // négative) tirait quand même l'Indice Boussole vers le bas — exactement
  // ce que la philosophie "vérité avant certitude" interdit ("une donnée
  // insuffisante ne doit jamais dégrader un score comme une mauvaise
  // performance"). Invariant maintenant imposé sur TOUS les secteurs
  // (voir aussi construireSecteurEquipe, construireSecteurFdj) :
  // confiance === 'RÉEL' si et seulement si valeur !== null — c'est ce même
  // champ `confiance` que NEXUS-Brief-v1.html utilise pour décider quels
  // secteurs entrent dans la moyenne de l'Indice Boussole. La fraîcheur du
  // relevé du jour reste une information réelle, mais elle vit uniquement
  // dans `statut`/`detail`/`frein` (contrôle), jamais dans `confiance`
  // (mesurabilité de la performance) — les deux ne sont pas la même
  // question, exactement la distinction demandée par l'audit ("Carburants :
  // non évalué sur la fiabilité stock ; litrage commercial disponible.
  // L'indice n'intègre pas la composante non mesurable").
  // Reformulation Performance/Maîtrise (13/08/2026, remplace le correctif
  // `coherence` de la v2.55 — voir le commentaire détaillé dans
  // nexus-boussole-moteur.js). Carburants est le cas qui a déclenché la
  // reformulation : `evolution` (volumes 7 jours, PERFORMANCE) et
  // `carburants.controle` (jaugeage du jour, MAÎTRISE) restent deux sources
  // indépendantes comme avant P0.1/v2.55, mais elles ne sont plus mélangées
  // dans un seul `valeur` ambigu — chacune devient une contribution bornée
  // à ±25, combinées en `valeur = 50 + performance + maîtrise`. Exemple
  // donné par Frédéric, rejoué dans les tests : volumes -19,9 % (Performance
  // ≈ -25) + jaugeage non fait (Maîtrise = -10) => 50-25-10 = 15/100,
  // "À corriger" — plus aucune contradiction possible entre `statut`
  // (dérivé du même score) et `valeur`.
  // `carburants.fraicheur` (22/08/2026, fallback temporel "dernier état
  // fiable" — voir NEXUS-Data-Dictionary-v2.md v2.214/v2.215) : posé par
  // NexusBriefDonnees.chargerCarburantsBriefAvecFallback(), jamais recalculé
  // ici (Article 11). Absent (undefined) pour tout appelant qui continuerait
  // à utiliser chargerCarburantsBrief() seul — traité alors comme le mode
  // normal 'jour', comportement strictement inchangé (non-régression totale
  // pour un éventuel appelant qui ne serait pas encore migré).
  //
  // Cas 'perime' à part : le seul jour fiable trouvé dépasse le seuil de
  // péremption (Frédéric, "36 ou 48h") — le score ne doit plus être présenté
  // comme un état courant (Article 5), NEXUS bascule sur un statut dédié
  // "À actualiser" plutôt que de continuer à afficher un chiffre de plus en
  // plus périmé. `confiance: 'INSUFFISANT'` exclut volontairement ce
  // secteur de l'Indice Boussole (même invariant que secteurVide) : un état
  // trop vieux pour être montré comme courant ne doit pas non plus peser
  // dans la moyenne globale.
  function construireSecteurCarburants(entree, carburants) {
    if (!carburants) return secteurVide(entree, "Aucune donnée carburant chargée pour l'instant.");
    const fraicheur = carburants.fraicheur || { mode: 'jour' };
    if (fraicheur.mode === 'perime') {
      const dateTxt = (fraicheur.dateReference || '').split('-').reverse().join('/');
      return {
        ...entree, type: 'reel', confiance: 'INSUFFISANT', statut: 'À actualiser', valeur: null,
        detail: `Dernier contrôle fiable trop ancien (${dateTxt}, ${fraicheur.joursEcoules} jour${fraicheur.joursEcoules > 1 ? 's' : ''}) pour être présenté comme un état courant — NEXUS attend une nouvelle donnée complète avant de recalculer.`,
        moteurs: [], changement: null, force: null, frein: null, risques: [], coherence: null,
        activite: null, maitrise: null, couverture: 'perimee', fraicheur, enCours: carburants.enCours || null,
        // Lot R2 (décision du gérant, 06/12) : le contrôle périmé et les ventes sont deux faits distincts. Le statut du secteur et sa sortie de
        // l'Indice ne changent pas (Article 5) ; les ventes enregistrées restent un résultat commercial, et le contrôle dit seulement qu'il est à actualiser.
        lecture: {
          performance: carburants.evolution != null ? lecturePerf('mesuree', pctTxt(carburants.evolution) + ' en volume sur 7 jours', null, null, totalCarburants(carburants)) : lecturePerf('non_mesuree', null, null, null, totalCarburants(carburants)),
          maitrise: lectureMait('non_mesuree', [], [], 'Contrôle à actualiser', `Dernier contrôle fiable au ${jjmm(fraicheur.dateReference) || 'date non disponible'}`),
          donnees: { date: fraicheur.dateReference || null, dateVentes: dateVentesCarburants(carburants) },
        },
      };
    }
    const B = boussole();
    const M = carburantMoteur();
    const { aucunReleve, parCarburant } = carburants.controle;
    const evolution = carburants.evolution;
    // Performance : évolution des volumes sur 7 jours. MÊME slope que
    // l'ancien scoreDepuisEvolution (×250, extrême atteint vers ±20 %) —
    // seul le budget final change (clamp à ±25 au lieu de ±50, la Maîtrise
    // occupant l'autre moitié). Calibrage vérifié sur les deux exemples
    // donnés par Frédéric : -19,9 % => -25 (plafond) ; +6 % => +15 (pas de
    // plafond, 0,06×250=15).
    const contribPerformance = B.clampContribution(evolution != null ? evolution * 250 : null);
    // Maîtrise : 3 situations distinctes (règle fondamentale de Frédéric).
    //  - Contrôle réalisé, conforme -> légère prime (+15).
    //  - Contrôle réalisé, écart à surveiller/corriger -> pénalité graduée.
    //  - Contrôle attendu mais pas encore réalisé (aucunReleve) -> légère
    //    pénalité (-10, valeur exacte donnée par Frédéric) — jamais assimilé
    //    à une "donnée indisponible" : NEXUS SAIT que le jaugeage n'a pas
    //    été fait aujourd'hui, ce n'est pas une absence d'information.
    let contribMaitrise;
    let statutControle = null;
    if (aucunReleve) {
      contribMaitrise = -10;
    } else if (parCarburant) {
      statutControle = M.statutGlobalControle(parCarburant);
      // Recette Guardian 7412171791 (réserve 1) : « Données insuffisantes » (écart non calculable) n'est pas un écart confirmé. La maîtrise
      // est alors inconnue (null), jamais -25 : une seule voix pour Carburants, dans la carte comme dans la lecture.
      contribMaitrise = statutControle === 'Données insuffisantes' ? null
        : statutControle === 'Sous contrôle' ? 15 : statutControle === 'À surveiller' ? -10 : -25;
    } else {
      contribMaitrise = null; // ni relevé ni contrôle explicite : rien à évaluer aujourd'hui.
    }
    const valeur = B.assemblerScoreSecteur(contribPerformance, contribMaitrise);
    // Statut MÉTIER (22/08/2026) : dérivé séparément de chaque contribution
    // via B.statutMetier() — plus de B.statutDepuisScore(valeur). Un
    // jaugeage non fait ou un écart confirmé (Maîtrise mauvaise/mitigée)
    // donne "À corriger"/"À confirmer" quels que soient les volumes ; des
    // volumes en repli SANS problème de contrôle donne "À relancer", jamais
    // "À corriger" (même principe que FDJ ci-dessous).
    const statut = B.statutMetier({
      perfBucket: B.performanceBucket(contribPerformance, B.BUDGET_DIMENSION),
      maitriseBucket: B.maitriseBucket(contribMaitrise, B.BUDGET_DIMENSION),
    });
    const detail = M.texteControleJour(parCarburant, aucunReleve);
    let changement = null;
    if (evolution != null && Math.abs(evolution) >= 0.05) {
      const moteurTxt = carburants.produitMoteur ? ` (moteur : ${M.NOM_CARBURANT_COURT[carburants.produitMoteur.cle] || carburants.produitMoteur.cle})` : '';
      changement = `Les volumes carburant ${evolution >= 0 ? 'progressent' : 'reculent'} de ${Math.abs(evolution * 100).toFixed(1)} % sur 7 jours${moteurTxt}.`;
    }
    const force = (evolution != null && evolution >= 0.05) ? { titre: 'Volumes carburant en hausse', detail: changement, cible: entree.cible } : null;
    const releveValide = !!(!aucunReleve && parCarburant && statutControle !== 'Données insuffisantes');
    const frein = (statut === 'À corriger' || statut === 'À confirmer' || statut === 'À relancer') ? { titre: 'Écart carburant à traiter', detail, cible: entree.cible } : null;
    return {
      ...entree, type: 'reel', confiance: 'RÉEL',
      statut, valeur, detail, moteurs: [], changement, force, frein, risques: [], coherence: null,
      activite: B.scoreDimension(contribPerformance), maitrise: B.scoreDimension(contribMaitrise),
      couverture: (evolution != null && !aucunReleve) ? 'complete' : 'partielle',
      fraicheur, enCours: fraicheur.mode !== 'jour' ? (carburants.enCours || null) : null,
      lecture: {
        performance: evolution != null ? lecturePerf('mesuree', pctTxt(evolution) + ' en volume sur 7 jours', null, null, totalCarburants(carburants)) : lecturePerf('non_mesuree', null, null, null, totalCarburants(carburants)),
        maitrise: releveValide
          ? lectureMait('mesuree',
              // § 17.2 : seul « À corriger » est une anomalie confirmée ; « À surveiller » est un écart à confirmer, compté à part.
              Object.entries(parCarburant).filter(([, r]) => r.statut === 'À corriger').map(([cle, r]) => ({
                texte: `${(M.NOM_CARBURANT_COURT && M.NOM_CARBURANT_COURT[cle]) || cle} ${String(r.statut).toLowerCase()}`, nombre: 1, euros: null })),
              Object.entries(parCarburant).filter(([, r]) => r.statut === 'À surveiller').map(([cle]) => (M.NOM_CARBURANT_COURT && M.NOM_CARBURANT_COURT[cle]) || cle)
                .concat(Object.entries(parCarburant).filter(([, r]) => r.statut === 'Données insuffisantes').map(([cle]) => ((M.NOM_CARBURANT_COURT && M.NOM_CARBURANT_COURT[cle]) || cle) + ' (relevé non validé)')))
          : lectureMait('non_mesuree'),
        // Recette Guardian (réserve 2) : le jour de la station n'est donné qu'à un relevé du jour réellement validé.
        donnees: { date: fraicheur.dateReference || null, jourValide: releveValide, dateVentes: dateVentesCarburants(carburants) },
      },
    };
  }

  // Résultat commercial de la boutique : CA de la période actuelle de la paire comparée, celle de son pourcentage (valeur déjà calculée par calculerFacteurs).
  function totalCommerce(facteurs) {
    if (!facteurs || facteurs.caPaireActuelleTotal == null) return null;
    const pa = facteurs.paireActuelle || null;
    return {
      valeur: facteurs.caPaireActuelleTotal, unite: '€', texte: eurTxt(facteurs.caPaireActuelleTotal),
      periode: pa ? `${jjmm(pa.debut)} → ${jjmm(pa.fin)}${facteurs.periodeEnCours ? ' · période en cours' : ''}` : null,
      donneesLe: facteurs.dateFinPaire || null,
    };
  }

  // Commerce n'a, à ce jour, aucune dimension Maîtrise modélisée (pas de
  // "contrôle" du commerce boutique distinct de son activité elle-même —
  // précision de Frédéric : *"Maîtrise : neutre pour l'instant."*). Il
  // garde donc l'ancienne formule PLEINE ÉCHELLE (`scoreDepuisEvolution`,
  // budget ±50, pas ±25) plutôt que la contribution partagée ±25 des
  // secteurs à double dimension : rien ne justifie de comprimer sa
  // sensibilité de moitié pour une dimension qui n'existe pas encore.
  // `statut` reste piloté par `statutCommerce` (même formule, jamais
  // `statutDepuisScore`) — les deux restent par construction alignés
  // puisque `valeur` et `statut` dérivent tous deux de la seule
  // `evolutionReelle`.
  function construireSecteurCommerce(entree, facteurs) {
    const B = boussole();
    const valeur = B.scoreDepuisEvolution(facteurs ? facteurs.evolutionReelle : null);
    // Statut MÉTIER (22/08/2026) : Commerce n'a pas de dimension Maîtrise
    // modélisée (voir commentaire ci-dessus) — même vocabulaire que les
    // autres secteurs malgré tout (Article 11 : un radar ne doit pas mélanger
    // deux glossaires de statuts). Un repli de CA n'est jamais un problème de
    // contrôle : "En repli" devient "À relancer", cohérent avec la même
    // décision prise pour FDJ ci-dessous (une baisse d'activité appelle une
    // relance, pas une correction).
    const statut = B.statutMetier({
      perfBucket: B.performanceBucket(valeur != null ? valeur - 50 : null, B.BUDGET_DIMENSION_UNIQUE),
      maitriseBucket: 'inconnue',
    });
    const detail = facteurs && facteurs.evolutionReelle != null
      ? `Évolution du CA : ${facteurs.evolutionReelle >= 0 ? '+' : ''}${(facteurs.evolutionReelle * 100).toFixed(1)} % vs période précédente comparable.`
      : "Pas encore de paire de périodes comparables.";
    let changement = null;
    if (facteurs && facteurs.evolutionReelle != null && Math.abs(facteurs.evolutionReelle) >= 0.05) {
      changement = `Le chiffre d'affaires commerce ${facteurs.evolutionReelle >= 0 ? 'progresse' : 'recule'} de ${Math.abs(facteurs.evolutionReelle * 100).toFixed(1)} % par rapport à la période précédente comparable.`;
    }
    const frein = statut === 'À relancer' ? { titre: 'Activité commerciale en repli', detail, cible: entree.cible } : null;
    return {
      ...entree, type: 'reel', confiance: facteurs && facteurs.evolutionReelle != null ? 'RÉEL' : 'INSUFFISANT',
      statut, valeur, detail, moteurs: ['produits'], changement, force: null, frein, risques: [], coherence: null,
      activite: valeur, maitrise: null, couverture: valeur != null ? 'complete' : null,
      lecture: {
        performance: facteurs && facteurs.evolutionReelle != null
          ? lecturePerf('mesuree', pctTxt(facteurs.evolutionReelle) + ' de chiffre d\'affaires par rapport à la période comparable', null, null, totalCommerce(facteurs))
          : lecturePerf('non_mesuree'),
        maitrise: lectureMait('non_mesuree'), donnees: { date: facteurs && facteurs.dateFinPaire ? facteurs.dateFinPaire : null }, // aucune preuve que Commerce n'a pas de maîtrise par nature : le moteur actuel la laissait à null (non mesurée), elle le reste
      },
    };
  }

  // `phrasesRisqueMarge` (12/08/2026, moteur de risques v2.46-v2.49) —
  // phrases déjà formatées par l'appelant (une par catégorie qualifiée
  // signal_faible+ par NexusRisques, comparaison à SA PROPRE référence
  // historique — distinct de `margePlusResultat.nbEcarts` ci-dessus, qui
  // vient de la comparaison à la médiane du groupe économique sur la seule
  // période en cours). Les deux se complètent dans `risques[]`, jamais
  // fusionnés en un seul décompte : une catégorie peut être signalée par
  // l'un sans l'autre.
  // Bloc E, agrégateur Marge (12/08/2026, cadrage §5/§7, lot P1.1) : "La
  // liste actuelle de nombreux signaux faibles de marge est trop détaillée
  // pour un dirigeant. Elle doit être agrégée avant d'être présentée dans
  // Brief." Avant ce lot, `frein.detail` faisait `risques.join(' ')` —
  // concaténait toutes les phrases une par une ("Signal faible — Snacking.
  // Signal faible — Boissons. ..."), exactement la "liste de 30 écarts"
  // que l'audit interdit. Cible donnée par le cadrage, reprise ici : "Marge
  // - dispersion à surveiller : 30 écarts actifs détectés, dont 10
  // catégories avec signal faible récurrent. Les principales concentrations
  // concernent X, Y et Z. Voir Marge+." Combine deux comptages déjà
  // disponibles et déjà distincts (voir commentaire v2.50 : jamais fusionnés
  // en un seul décompte) — `nbEcartsMargePlus` (comparaison de pairs sur la
  // période en cours) et `signauxRisqueMarge` (comparaison à la propre
  // référence historique, qualifiée par NexusRisques) — sans jamais
  // prétendre qu'ils mesurent la même chose.
  function construireSyntheseFreinMarge(nbEcartsMargePlus, signauxRisqueMarge) {
    const nbEcarts = nbEcartsMargePlus || 0;
    const signaux = signauxRisqueMarge || [];
    const nbCategoriesQualifiees = signaux.length;
    if (!nbEcarts && !nbCategoriesQualifiees) return null;
    // B0-perf-2 : ordre déterministe. Le rang de niveau reste la clé principale
    // quand NexusRisques est chargé ; le nom de catégorie départage les égalités
    // (sans lui, l'ordre d'arrivée des lignes en base décidait des trois cités).
    const rangNiveau = (global.NexusRisques && global.NexusRisques.RANG_NIVEAU) || {};
    // B0-perf-3 : à niveau égal, l'importance départage (champs réels de
    // nexus_risk_signals) : impact mesuré en euros d'abord, puis récurrence,
    // puis ancienneté du signal (le plus ancien d'abord), la catégorie
    // n'intervenant qu'en dernier. Un champ absent compte comme 0 (ou comme
    // « le plus récent » pour la date).
    const nb = v => (Number.isFinite(Number(v)) && v !== null && v !== '') ? Number(v) : 0;
    const ts = v => { const t = Date.parse(v); return Number.isFinite(t) ? t : Infinity; };
    const top = signaux.slice()
      .sort((a, b) => ((rangNiveau[b.niveau] || 0) - (rangNiveau[a.niveau] || 0))
        || (nb(b.impact_mesure_eur) - nb(a.impact_mesure_eur))
        || (nb(b.recurrence_count) - nb(a.recurrence_count))
        || (ts(a.premiere_detection_le) === ts(b.premiere_detection_le) ? 0 : (ts(a.premiere_detection_le) < ts(b.premiere_detection_le) ? -1 : 1))
        || String(a.categorie || '').localeCompare(String(b.categorie || ''), 'fr'))
      .slice(0, 3).map(s => s.categorie).filter(Boolean);
    let corps;
    if (nbEcarts && nbCategoriesQualifiees) {
      corps = `${nbEcarts} écart${nbEcarts > 1 ? 's' : ''} actif${nbEcarts > 1 ? 's' : ''} détecté${nbEcarts > 1 ? 's' : ''}, dont ${nbCategoriesQualifiees} catégorie${nbCategoriesQualifiees > 1 ? 's' : ''} confirmée${nbCategoriesQualifiees > 1 ? 's' : ''} par NexusRisques`;
    } else if (nbEcarts) {
      corps = `${nbEcarts} écart${nbEcarts > 1 ? 's' : ''} actif${nbEcarts > 1 ? 's' : ''} détecté${nbEcarts > 1 ? 's' : ''} sur la période`;
    } else {
      corps = `${nbCategoriesQualifiees} catégorie${nbCategoriesQualifiees > 1 ? 's' : ''} avec signal faible ou plus, confirmée${nbCategoriesQualifiees > 1 ? 's' : ''} par NexusRisques`;
    }
    const concentration = top.length ? ` Principale${top.length > 1 ? 's' : ''} concentration${top.length > 1 ? 's' : ''} : ${top.join(', ')}.` : '';
    return `Marge — dispersion à surveiller : ${corps}.${concentration} Voir Marge+.`;
  }

  // Reformulation Performance/Maîtrise (13/08/2026 — voir Carburants
  // ci-dessus et le commentaire détaillé dans nexus-boussole-moteur.js).
  // Performance = niveau de marge globale (`margeReelle`, même formule que
  // l'ancien `scoreDepuisMarge`, désormais bornée à ±25). Maîtrise = écarts
  // Marge+ actifs (`nbEcarts`, comparaison de pairs sur la période en
  // cours) via `contributionMaitriseEcarts()`, partagée avec FDJ (Article
  // 11 : un seul barème écarts -> pénalité). Le cas exact rapporté par
  // Frédéric ("Marge +8, statut à surveiller — le dirigeant se demande si
  // +8 est bon ou mauvais") devient structurellement impossible : `statut`
  // dérive maintenant du même score combiné que `valeur`, jamais d'un
  // signal séparé (`nbEcarts` seul, comme avant ce lot).
  function construireSecteurMarge(entree, { facteurs, margePlusResultat, phrasesRisqueMarge, signauxRisqueMargeQualifies, finPeriodeMargePlus }) {
    const B = boussole();
    const margeReelle = facteurs ? facteurs.margeReelle : null;
    const nbEcarts = margePlusResultat ? margePlusResultat.nbEcarts : null;
    // Lot A0 : sans résultat officiel exploitable, chaque état se dit (attente, refusé, indisponible, non mesuré) ; jamais un calcul de remplacement.
    const MO = global.NexusMargeOfficielle;
    const margeOff = facteurs ? facteurs.margeOfficielle : null;
    if (margeReelle == null) return secteurVide(entree, margeOff && MO ? MO.phraseEtat(margeOff) : "Marge non calculable sur les données actuelles.");
    // Mois civil du résultat officiel, « partiel » et « N jours sur M » : dits dans le détail, jamais devinés.
    const periodeMarge = margeOff && MO ? MO.phrasePeriode(margeOff) : '';
    const aPeriode = periodeMarge ? ` (${periodeMarge})` : '';
    // A4-1 : la cible vient de tarif_seuils (facteurs.cibleMarge, null si absente ou non valide).
    // Sans cible valide, la Marge ne note pas : contribution de performance neutre, dite dans le détail.
    const cibleMarge = facteurs && facteurs.cibleMarge != null ? facteurs.cibleMarge : null;
    const gain = margePlusResultat && margePlusResultat.gainPotentiel > 0 ? margePlusResultat.gainPotentiel : null;
    const tauxTxt = `${(margeReelle * 100).toFixed(1).replace('.', ',')} %`;
    // Lecture 3 (§ 19.2) : « confirmée » seulement là où une source confirme (catégories qualifiées par NexusRisques) ;
    // les écarts actifs de Marge+ seuls sont « détectés », jamais « confirmés ». Un écart déjà confirmé n'est pas recompté.
    const nbConf = (signauxRisqueMargeQualifies || []).length;
    const pl = n => (n > 1 ? 's' : '');
    const anomaliesTxt = nbConf > 0 ? `${nbConf} catégorie${pl(nbConf)} tarifaire${pl(nbConf)} confirmée${pl(nbConf)} par NexusRisques` : null;
    const detectesTxt = nbConf === 0 && nbEcarts > 0 ? `${nbEcarts} écart${pl(nbEcarts)} détecté${pl(nbEcarts)} (Marge+), à confirmer` : null;
    const lecture = {
      performance: lecturePerf('mesuree', cibleMarge == null ? `${tauxTxt}${aPeriode}, objectif à définir` : `${tauxTxt}${aPeriode} pour un objectif de ${Math.round(cibleMarge * 1000) / 10} %`,
        tauxTxt, (cibleMarge == null ? 'objectif à définir' : `objectif ${Math.round(cibleMarge * 1000) / 10} %`) + (periodeMarge ? `, ${periodeMarge}` : ''),
        // Lot R2 : marge brute en euros et CA HT du même résultat officiel (même mois que le taux), valeurs déjà lues par NexusMargeOfficielle.
        margeOff && margeOff.etat === 'ok' && margeOff.marge != null ? { valeur: margeOff.marge, unite: '€', texte: eurTxt(margeOff.marge), periode: periodeMarge || null, donneesLe: finPeriodeMargePlus || null, caHt: margeOff.ca != null ? margeOff.ca : null, caHtTexte: margeOff.ca != null ? eurTxt(margeOff.ca) : null } : null),
      maitrise: nbEcarts == null && !nbConf ? lectureMait('non_mesuree') : lectureMait('mesuree', anomaliesTxt ? [{ texte: anomaliesTxt, nombre: nbConf, euros: null }] : [], detectesTxt ? [detectesTxt] : []),
      // Lecture 2 (évolution sur périodes comparables) : aucun moteur existant ne la fournit ici : « non mesurée », rien d'inventé.
      // Lecture 4 (potentiel) : une seule voix, le gain estimé de Marge+ (écarts à la médiane du groupe), étiqueté « estimé » avec son moteur et sa date ;
      // il ne figure jamais dans le texte des anomalies.
      evolution: { etat: 'non_mesuree', raison: 'historique insuffisant' },
      potentiel: nbEcarts == null ? { etat: 'non_mesuree' }
        : { etat: 'estimee', euros: gain || 0, moteur: 'Marge+', date: finPeriodeMargePlus || null,
            texte: gain ? `gain potentiel estimé ${eurTxt(gain)} (Marge+${finPeriodeMargePlus ? ', données au ' + finPeriodeMargePlus.slice(8, 10) + '/' + finPeriodeMargePlus.slice(5, 7) : ''})` : 'aucun gain potentiel identifié (Marge+)' },
      // Choix assumé (R2-c, décision D10 à venir) : le résultat officiel n'expose pas son dernier jour couvert. Tant que ce champ n'existe pas, la fin de la période
      // lue côté scanner (finPeriodeMargePlus) en tient lieu ; elle coïncide avec la couverture constatée sur Test, mais ce n'est pas la même source.
      // Lot R2-c : `margeOff.fin` est le dernier jour du mois civil, pas celui de la dernière donnée. Si la couverture du mois est incomplète
      // (« N jours sur M »), la date des données est la fin de la période réellement lue (finPeriodeMargePlus) ; sinon la fin du mois est exacte.
      donnees: { date: margeOff && margeOff.couvertureIncomplete && finPeriodeMargePlus ? finPeriodeMargePlus : (margeOff && margeOff.fin ? margeOff.fin : null) },
    };
    // Statut = taux contre cible (§ 21.bis) : « Cible atteinte » ou « Sous la cible » ; sans cible validée, aucun statut de cible.
    // Aucune note sur 100, aucun barème : les anomalies ne se mélangent pas au statut.
    const statut = cibleMarge == null ? 'Non évaluée' : (margeReelle >= cibleMarge ? 'Cible atteinte' : 'Sous la cible');
    const refTexte = cibleMarge == null ? 'objectif à définir dans Produits' : `objectif ${Math.round(cibleMarge * 1000) / 10} %`;
    const detail = `Marge réelle ${tauxTxt}${aPeriode}, ${refTexte}${cibleMarge == null ? '' : margeReelle >= cibleMarge ? ' : cible atteinte' : ' : sous la cible'}.`
      + (anomaliesTxt ? ` ${anomaliesTxt.charAt(0).toUpperCase()}${anomaliesTxt.slice(1)}.` : detectesTxt ? ` ${detectesTxt.charAt(0).toUpperCase()}${detectesTxt.slice(1)}.` : (nbEcarts === 0 ? ' Aucun écart détecté sur la période.' : ''));
    const changement = anomaliesTxt ? `${anomaliesTxt} sur la période.` : nbEcarts > 0 ? `${nbEcarts} écart${pl(nbEcarts)} détecté${pl(nbEcarts)} sur la période.` : null;
    const risques = phrasesRisqueMarge || [];
    const syntheseFrein = construireSyntheseFreinMarge(nbEcarts, signauxRisqueMargeQualifies);
    const frein = (statut === 'Sous la cible' || nbEcarts > 0 || risques.length)
      ? { titre: statut === 'Sous la cible' && !(nbEcarts > 0) ? 'Marge sous la cible' : (nbConf > 0 ? 'Anomalies tarifaires confirmées' : 'Écarts tarifaires détectés'), detail: syntheseFrein || detail, cible: entree.cible }
      : null;
    return {
      ...entree, type: 'reel', confiance: 'RÉEL',
      statut, valeur: null, detail, moteurs: ['marge'], changement, force: null, frein, risques, coherence: null,
      activite: null, maitrise: null,
      couverture: margePlusResultat != null ? 'complete' : 'partielle',
      lecture,
    };
  }

  // Seuil repris à l'identique de nexus-fdj-moteur.js (règles
  // FDJ-JOUR-RECUL / FDJ-CROISSANCE, ±15 %) — jamais une deuxième valeur.
  const SEUIL_FDJ_EVOLUTION = 0.15;
  // Reformulation Performance/Maîtrise (13/08/2026 — voir Carburants/Marge
  // ci-dessus). Performance = évolution du CA FDJ sur 7 jours (même slope
  // ×250 que Carburants, extrême atteint vers ±20 %, clampé au budget ±25).
  // Maîtrise = écarts de caisse FDJ (`nbEcarts`), même
  // barème partagé que Marge (`contributionMaitriseEcarts`). Répond
  // explicitement à la question de Frédéric ("le score -42 vient-il du CA,
  // des écarts de caisse, ou des deux ?") : les deux causes sont maintenant
  // deux nombres visibles séparément (`activite`/`maitrise`) plutôt qu'une
  // seule valeur agrégée à décoder.
  // `resume.fraicheur`/`resume.enCours` (22/08/2026, extension du fallback
  // temporel à FDJ — voir nexus-fdj-moteur.js et chargerCandidatsFdj) :
  // posés par le chargeur, jamais recalculés ici (Article 11), même
  // structure que `carburants.fraicheur` dans construireSecteurCarburants
  // ci-dessus. Absent -> mode `'jour'` par défaut, non-régression totale.
  // Résultat commercial FDJ : CA grattage des 7 derniers jours, valeur déjà calculée par le résumé FDJ (celle du détail « CA FDJ : x € sur 7 jours »).
  function totalFdj(resume, fraicheur) {
    if (!resume || resume.caGrattage == null) return null;
    return { valeur: resume.caGrattage, unite: '€', nature: 'CA grattage', texte: eurTxt(resume.caGrattage), periode: '7 jours', donneesLe: (fraicheur && fraicheur.dateReference) || null };
  }
  function construireSecteurFdj(entree, resume) {
    if (!resume || !resume.nbQuartsControles) return secteurVide(entree, "Pas encore assez de quarts FDJ contrôlés sur 7 jours.");
    const fraicheur = resume.fraicheur || { mode: 'jour' };
    if (fraicheur.mode === 'perime') {
      const dateTxt = (fraicheur.dateReference || '').split('-').reverse().join('/');
      return {
        ...entree, type: 'reel', confiance: 'INSUFFISANT', statut: 'À actualiser', valeur: null,
        detail: `Dernier jour FDJ clôturé fiable trop ancien (${dateTxt}, ${fraicheur.joursEcoules} jour${fraicheur.joursEcoules > 1 ? 's' : ''}) pour être présenté comme un état courant — NEXUS attend une nouvelle clôture avant de recalculer la Maîtrise.`,
        moteurs: ['fdj', 'coach'], changement: null, force: null, frein: null, risques: [], coherence: null,
        activite: null, maitrise: null, couverture: 'perimee', fraicheur, enCours: resume.enCours || null,
        // Lot R2 : même règle que Carburants (contrôle à actualiser distinct du résultat commercial ; statut et Indice inchangés).
        lecture: {
          performance: resume.evolutionCa != null ? lecturePerf('mesuree', pctTxt(resume.evolutionCa) + ' de chiffre d\'affaires sur 7 jours', null, null, totalFdj(resume, fraicheur)) : lecturePerf('non_mesuree', null, null, null, totalFdj(resume, fraicheur)),
          maitrise: lectureMait('non_mesuree', [], [], 'Contrôle à actualiser', `Dernier contrôle fiable au ${jjmm(fraicheur.dateReference) || 'date non disponible'}`),
          donnees: { date: fraicheur.dateReference || null },
        },
      };
    }
    const { caGrattage, evolutionCa, jeuMoteur, nbEcarts } = resume;
    const contribPerformance = boussole().clampContribution(evolutionCa != null ? evolutionCa * 250 : null);
    const contribMaitrise = boussole().contributionMaitriseEcarts(nbEcarts);
    const valeur = boussole().assemblerScoreSecteur(contribPerformance, contribMaitrise);
    // Statut MÉTIER (22/08/2026, demande explicite de Frédéric : "FDJ ne
    // doit pas être automatiquement 'à corriger' uniquement parce que le CA
    // recule : une baisse d'activité relève plutôt de 'à relancer'. 'À
    // corriger' doit être réservé à un problème de maîtrise confirmé.")
    // B.statutMetier() applique exactement cette règle : seuls des écarts de
    // caisse confirmés (Maîtrise mauvaise) donnent "À corriger" ; un CA en
    // recul sans écart de caisse donne "À relancer".
    const statut = boussole().statutMetier({
      perfBucket: boussole().performanceBucket(contribPerformance, boussole().BUDGET_DIMENSION),
      maitriseBucket: boussole().maitriseBucket(contribMaitrise, boussole().BUDGET_DIMENSION),
    });
    const detail = `CA FDJ : ${Math.round(caGrattage).toLocaleString('fr-FR')} € sur 7 jours${evolutionCa != null ? ` (${evolutionCa >= 0 ? '+' : ''}${(evolutionCa * 100).toFixed(1)} % vs 7 jours précédents)` : ''}${jeuMoteur ? ` · Jeu moteur : ${jeuMoteur.nom}` : ''}.`;
    let changement = null;
    if (evolutionCa != null && Math.abs(evolutionCa) >= SEUIL_FDJ_EVOLUTION) {
      changement = `Le CA FDJ ${evolutionCa >= 0 ? 'progresse' : 'recule'} de ${Math.abs(evolutionCa * 100).toFixed(1)} % sur 7 jours.`;
    }
    const force = (evolutionCa != null && evolutionCa >= SEUIL_FDJ_EVOLUTION) ? { titre: 'CA FDJ en forte progression', detail: changement, cible: entree.cible } : null;
    // « Maîtrise non mesurée » n'est pas un recul : jamais de frein « CA FDJ en recul » inventé (revue Guardian #531).
    const frein = !['Sous contrôle', 'En progression', 'Maîtrise non mesurée'].includes(statut)
      ? { titre: nbEcarts > 0 ? `${nbEcarts} écart${nbEcarts > 1 ? 's' : ''} de caisse FDJ non nul${nbEcarts > 1 ? 's' : ''}` : 'CA FDJ en recul', detail, cible: entree.cible }
      : null;
    return {
      ...entree, type: 'reel', confiance: 'RÉEL',
      statut, valeur, detail, moteurs: ['fdj', 'coach'], changement, force, frein, risques: [], coherence: null,
      activite: boussole().scoreDimension(contribPerformance), maitrise: boussole().scoreDimension(contribMaitrise),
      couverture: evolutionCa != null ? 'complete' : 'partielle',
      fraicheur, enCours: fraicheur.mode !== 'jour' ? (resume.enCours || null) : null,
      lecture: {
        performance: evolutionCa != null ? lecturePerf('mesuree', pctTxt(evolutionCa) + ' de chiffre d\'affaires sur 7 jours', null, null, totalFdj(resume, fraicheur)) : lecturePerf('non_mesuree', null, null, null, totalFdj(resume, fraicheur)),
        maitrise: nbEcarts == null ? lectureMait('non_mesuree')
          : lectureMait('mesuree', nbEcarts > 0 ? [{ texte: `${nbEcarts} écart${nbEcarts > 1 ? 's' : ''} de caisse FDJ non nul${nbEcarts > 1 ? 's' : ''}`, nombre: nbEcarts, euros: null }] : []),
        donnees: { date: fraicheur.dateReference || null, jourValide: true },
      },
    };
  }

  // `phrasesRisqueCaisse` (12/08/2026, moteur de risques v2.46-v2.49) —
  // phrases déjà formatées par l'appelant (une par quart qualifié
  // signal_faible+ par NexusRisques.qualifierEcartCaisse, comparaison au
  // propre historique du quart sur une fenêtre glissante — distinct de
  // `nbCritiquesCaisse` ci-dessous, qui compte les écarts individuels
  // encore À TRAITER au sens de v_caisse_ecart_a_traiter). Un quart peut
  // apparaître dans l'un sans l'autre : le moteur de risques répond à "ce
  // quart montre-t-il un vrai motif dans le temps ?", pas "reste-t-il un
  // écart non justifié aujourd'hui ?".
  // Reformulation Performance/Maîtrise (13/08/2026 — voir Carburants/Marge/
  // FDJ ci-dessus). Opérations est, par nature, déjà un secteur de
  // MAÎTRISE (caisse vérifiée, inventaire fait, procédures suivies) — pas
  // d'axe "performance" distinct identifié à ce jour (précision de
  // Frédéric : *"Opérations : principalement Maîtrise"*). `scoreOperations`
  // (écart de caisse moyen, formule inchangée, Article 11) devient donc
  // directement la contribution Maîtrise, recentrée sur le budget ±25 ;
  // Performance reste neutre (null) — pas une absence de donnée, un choix
  // de modélisation assumé (`couverture` reste 'complete' pour ce secteur,
  // un axe non modélisé n'est pas un axe manquant).
  // DIR-2 : destination des alertes d'inventaire (page de contrôle, qui s'ouvre sur le quart du jour ; aucun paramètre n'y est lu).
  const CIBLE_INVENTAIRE = 'NEXUS-Inventaire-Manager-v1.html';
  function construireSecteurOperations(entree, { jourStation, constatTempo, controlesVerifyRestants, nbCritiquesCaisse, alertesInvOuvertes, alertesInvCritiquesOuvertes, risqueStockTotal, phrasesRisqueCaisse }) {
    const B = boussole();
    if (!constatTempo.totalJours) return secteurVide(entree, "Pas encore assez d'audits de caisse enregistrés.");
    const scoreEcart = B.scoreOperations(constatTempo.detailOperations, constatTempo.totalJours);
    const contribMaitrise = B.clampContributionPleine(scoreEcart != null ? scoreEcart - 50 : null);
    const valeur = B.assemblerScoreSecteur(null, contribMaitrise);
    // Statut MÉTIER (22/08/2026) : Opérations n'a pas d'axe Performance
    // (perfBucket toujours 'inconnue') — seul l'écart de caisse (Maîtrise)
    // qualifie l'action attendue : "À corriger" (écart confirmé important),
    // "À confirmer" (écart mineur) ou "Sous contrôle".
    const statutMoteur = B.statutMetier({ perfBucket: 'inconnue', maitriseBucket: B.maitriseBucket(contribMaitrise, B.BUDGET_DIMENSION_UNIQUE) });
    // Recette Guardian (§ 17.2) : un écart de caisse critique, qualifié par le moteur de caisse, est une anomalie confirmée ;
    // un secteur qui en porte une n'affiche jamais « Sous contrôle » (même mot que FDJ pour des écarts confirmés).
    const statut = nbCritiquesCaisse > 0 && statutMoteur === 'Sous contrôle' ? 'À corriger' : statutMoteur;
    // Fraîcheur Opérations (23/08/2026, audit "Anti-dégradation temporelle"
    // §5 Verify — voir nexus-tempo.js, calculerConstatTempo) : contrairement
    // à Carburants/FDJ (un score figé sur UN jour précis, avec un mode
    // 'fallback'/'perime' binaire), Opérations mesure une moyenne glissante
    // sur tout l'historique EXPLOITABLE (qui exclut aujourd'hui par
    // construction, voir le correctif ci-dessus) — il n'y a donc pas de
    // "score du jour" à figer, seulement une date à afficher honnêtement :
    // celle du dernier jour réellement intégré à cette moyenne. Jamais un
    // mode 'perime'/'À actualiser' ici : une moyenne glissante ne devient
    // pas "trop vieille" du jour au lendemain comme un relevé carburant
    // ponctuel — si Verify n'est plus utilisé du tout, `totalJours` finit
    // par retomber à 0 et le secteur repasse par le gardefou
    // `secteurVide` ci-dessus, un signal déjà honnête en soi.
    let dernierControleTxt = null;
    if (constatTempo.dernierJourExploitableLe) {
      // Diff en jours calendaires entre deux dates ISO : le jour de la
      // station vient de l'appelant (nexusAujourdhuiStation, fuseau
      // sites.timezone), jamais de l'horloge UTC ni de la machine
      // (Article 11 — une seule définition de "aujourd'hui" dans NEXUS).
      // Jour indéterminé : on n'affiche pas d'ancienneté plutôt qu'une
      // ancienneté fausse (Article 5).
      if (jourStation) {
        const [ay, am, ad] = constatTempo.dernierJourExploitableLe.split('-').map(Number);
        const [hy, hm, hd] = jourStation.split('-').map(Number);
        const joursEcoules = Math.round((Date.UTC(hy, hm - 1, hd) - Date.UTC(ay, am - 1, ad)) / 86400000);
        dernierControleTxt = joursEcoules <= 1 ? 'dernier contrôle intégré : hier' : `dernier contrôle intégré il y a ${joursEcoules} jours`;
      }
    }
    const detail = `Écart de caisse moyen : ${Math.round(constatTempo.detailOperations)} €/jour${dernierControleTxt ? ` (${dernierControleTxt})` : ''}${controlesVerifyRestants ? ` · ${controlesVerifyRestants} contrôle${controlesVerifyRestants > 1 ? 's' : ''} caisse en attente aujourd'hui` : ''}.`;
    // Risques (Annexe A) : distincts du statut lui-même — Opérations est le
    // secteur transversal qui agrège caisse/inventaire/stock, exactement
    // comme demandé par l'audit ("Opérations est transversal... sans
    // dupliquer les moteurs détaillés").
    const risques = [];
    // DIR-2 (c) : `risques` garde toutes les phrases (le calcul ne change pas) ; les deux listes ci-dessous ne sont que la présentation : une ligne, une destination.
    const risquesCaisse = [];
    const risquesInventaire = [];
    if (nbCritiquesCaisse) { const p = `${nbCritiquesCaisse} écart${nbCritiquesCaisse > 1 ? 's' : ''} de caisse critique${nbCritiquesCaisse > 1 ? 's' : ''}.`; risques.push(p); risquesCaisse.push(p); }
    // Sprint "Cockpit — enrichir Opérations" (29/08/2026) : distingue les
    // alertes inventaire CRITIQUES (catégorie sensible ou gravité critique,
    // cf. NEXUS-Inventaire-Manager-v1.html::depasseSeuilException) du total
    // — jamais un second calcul de gravité (Article 11, même colonne
    // `gravite` déjà posée à l'écriture de l'alerte), uniquement un
    // deuxième comptage optionnel. `alertesInvCritiquesOuvertes` absent
    // (appelant non mis à jour, ou test existant) -> comportement
    // RIGOUREUSEMENT identique à avant (une seule phrase, total brut).
    if (alertesInvOuvertes) {
      const critiques = alertesInvCritiquesOuvertes;
      const phraseCritiques = (critiques != null && critiques > 0)
        ? ` dont ${critiques} critique${critiques > 1 ? 's' : ''}`
        : '';
      risques.push(`${alertesInvOuvertes} alerte${alertesInvOuvertes > 1 ? 's' : ''} inventaire ouverte${alertesInvOuvertes > 1 ? 's' : ''}${phraseCritiques}.`);
      risquesInventaire.push(`${alertesInvOuvertes} ouverte${alertesInvOuvertes > 1 ? 's' : ''}${phraseCritiques ? ',' + phraseCritiques : ''}, tous jours confondus.`);
    }
    if (risqueStockTotal > 0) {
      const phraseStock = `${Math.round(risqueStockTotal).toLocaleString('fr-FR')} € de risque stock estimé, valorisé au prix de vente, avant comptage.`;
      risques.push(phraseStock); risquesInventaire.push(phraseStock);
    }
    (phrasesRisqueCaisse || []).forEach(p => { risques.push(p); risquesCaisse.push(p); });
    // Opérations : « Maîtrise non mesurée » ne crée pas de frein « Écarts de caisse à corriger » (aucun écart n'est constaté).
    const sansEcart = statut === 'Sous contrôle' || statut === 'Maîtrise non mesurée';
    // DIR-2 (c) : « Écarts de caisse à corriger » ne porte que la caisse et mène à Verify ; les alertes d'inventaire et le risque stock ont leur propre ligne, qui mène au contrôle inventaire.
    const frein = (!sansEcart || risquesCaisse.length)
      ? { titre: !sansEcart ? 'Écarts de caisse à corriger' : 'Risques opérationnels ouverts', detail: risquesCaisse.length ? risquesCaisse.join(' ') : detail, cible: entree.cible, libelleLien: 'Ouvrir Verify' }
      : null;
    const freinInventaire = risquesInventaire.length
      ? { titre: 'Alertes d\'inventaire ouvertes', detail: risquesInventaire.join(' '), cible: CIBLE_INVENTAIRE, libelleLien: 'Ouvrir le contrôle inventaire' }
      : null;
    return {
      ...entree, type: 'reel', confiance: 'RÉEL',
      statut, valeur, detail, moteurs: ['caisse', 'stock'], changement: null, force: null, frein, freinInventaire, risques, coherence: null,
      activite: null, maitrise: B.scoreDimension(contribMaitrise), couverture: 'complete',
      lecture: {
        performance: lecturePerf('sans_objet'),
        maitrise: lectureMait('mesuree', [
          ...(B.maitriseBucket(contribMaitrise, B.BUDGET_DIMENSION_UNIQUE) !== 'bonne' ? [{ texte: `écart de caisse moyen ${Math.round(constatTempo.detailOperations)} €/jour`, nombre: null, euros: constatTempo.detailOperations }] : []),
          ...(nbCritiquesCaisse ? [{ texte: `${nbCritiquesCaisse} écart${nbCritiquesCaisse > 1 ? 's' : ''} de caisse critique${nbCritiquesCaisse > 1 ? 's' : ''}`, nombre: nbCritiquesCaisse, euros: null }] : []),
        ], [
          // Une alerte d'inventaire ouverte est « à traiter », un risque de stock est « estimé » : ni l'un ni l'autre n'est une anomalie confirmée.
          ...(alertesInvOuvertes ? [`${alertesInvOuvertes} alerte${alertesInvOuvertes > 1 ? 's' : ''} inventaire ouverte${alertesInvOuvertes > 1 ? 's' : ''} à traiter`] : []),
          ...(risqueStockTotal > 0 ? [`risque stock estimé ${eurTxt(risqueStockTotal)}, valorisé au prix de vente, avant comptage`] : []),
        ]),
        donnees: { date: constatTempo.dernierJourExploitableLe || null },
      },
    };
  }

  // Portée du phénomène Équipe (12/08/2026, cadrage §11, lot P1.4) :
  // *"Un libellé comme « Ponctualité mesurée sur 41 pointages » décrit la
  // quantité de données, pas la performance... Distinguer incident
  // individuel, récurrence individuelle et problème collectif. Ne jamais
  // conclure à un besoin de formation collective à partir d'un seul
  // collaborateur."* `collaborateursRecurrents` réutilise le seuil déjà
  // établi pour `employesASurveiller` (≥3 retards) — jamais un 2e seuil
  // inventé pour la même idée (Article 11). "Collectif" exige AU MOINS 2
  // collaborateurs individuellement récurrents : un seul collaborateur, si
  // récurrent, reste "récurrence individuelle", jamais promu "collectif"
  // — c'est exactement la règle demandée par l'audit.
  function classifierPorteeEquipe(collaborateursConcernes, collaborateursRecurrents) {
    if (!collaborateursConcernes) return null;
    if (collaborateursRecurrents >= 2) return 'collectif';
    if (collaborateursRecurrents === 1 && collaborateursConcernes === 1) return 'recurrence_individuelle';
    if (collaborateursConcernes === 1) return 'incident_individuel';
    // Plusieurs collaborateurs concernés, mais aucun n'atteint seul le
    // seuil de récurrence — des incidents isolés répartis, pas encore une
    // preuve de motif individuel NI collectif (Article 5 : ne pas trancher
    // au-delà de ce que les faits démontrent).
    return 'incidents_isoles';
  }

  function libellePorteeEquipe(portee) {
    switch (portee) {
      case 'collectif': return 'semble collectif';
      case 'recurrence_individuelle': return "concerne un seul collaborateur, de façon récurrente";
      case 'incident_individuel': return 'reste un incident isolé chez un seul collaborateur';
      case 'incidents_isoles': return 'reste ponctuel, réparti sur plusieurs collaborateurs sans récurrence individuelle démontrée';
      default: return null;
    }
  }

  // Reformulation Performance/Maîtrise (13/08/2026 — voir Carburants/Marge/
  // FDJ/Opérations ci-dessus). Équipe, comme Opérations, est fondamentalement
  // un secteur de MAÎTRISE (ponctualité, fiabilité, récurrence des
  // anomalies) — pas d'axe "performance" distinct (précision de Frédéric :
  // *"Performance/maîtrise opérationnelle : ponctualité, missions,
  // fiabilité"*, les deux notions se confondent ici). `equipeScore` (formule
  // inchangée, Article 11) devient la contribution Maîtrise ; Performance
  // reste neutre (null), même logique que Opérations.
  function construireSecteurEquipe(entree, { domaineEquipe, seuilMinPointages }) {
    const B = boussole();
    const mesureSuffisante = domaineEquipe.totalPointages != null && domaineEquipe.totalPointages >= seuilMinPointages;
    // `mesureSuffisante` (12/08/2026, corrigé — même correctif que
    // Carburants, pendant symétrique du même bug) : `domaineEquipe.equipeScore`
    // est calculé dès qu'il existe AU MOINS UN pointage (0 retard sur 1
    // pointage = score 100), sans jamais vérifier `seuilMinPointages` —
    // avant ce correctif, un échantillon minuscule pouvait donc peser dans
    // l'Indice Boussole exactement comme une mesure fiable. Reste, après la
    // reformulation Performance/Maîtrise, le SEUL cas d'exclusion totale de
    // ce secteur (`confiance: 'INSUFFISANT'`) : un échantillon trop petit
    // n'est vraiment "pas assez de données" (situation 1), pas un contrôle
    // non réalisé (situation 2) — NEXUS ne choisit pas de pénaliser une
    // maîtrise qu'il ne peut même pas mesurer.
    if (!mesureSuffisante) return secteurVide(entree, "Pas encore assez de pointages enregistrés.");
    // Décision du gérant (27/11/2026) : aucun jugement sur une équipe tiré du
    // pointage. contribMaitrise = null : le secteur sort de l'Indice Boussole
    // global (invariant confiance === 'RÉEL' ⟺ valeur !== null), statut
    // neutre « Non noté », aucun frein ni force, aucune formulation sur un
    // collaborateur. Seuls les faits mesurés sont exposés.
    const tauxTxt = domaineEquipe.tauxAnomalies != null ? `${Math.round(domaineEquipe.tauxAnomalies * 100)} %` : null;
    const tauxPrecTxt = domaineEquipe.tauxAnomaliesPeriodePrecedente != null ? `${Math.round(domaineEquipe.tauxAnomaliesPeriodePrecedente * 100)} %` : null;
    let comparaison = '';
    if (tauxTxt && tauxPrecTxt != null) {
      const sens = domaineEquipe.tauxAnomalies > domaineEquipe.tauxAnomaliesPeriodePrecedente ? 'en hausse' : (domaineEquipe.tauxAnomalies < domaineEquipe.tauxAnomaliesPeriodePrecedente ? 'en baisse' : 'stable');
      comparaison = ` Taux d'anomalies de pointage ${tauxTxt}, ${sens} vs ${tauxPrecTxt} sur les ${fenetrePointageJours()} jours précédents.`;
    } else if (tauxTxt) {
      comparaison = ` Taux d'anomalies de pointage ${tauxTxt}.`;
    }
    const detail = `Ponctualité mesurée sur ${domaineEquipe.totalPointages} pointages sur ${fenetrePointageJours()} jours.${comparaison} Équipe non notée : données de pointage en cours de fiabilisation.`;
    return {
      ...entree, type: 'reel', confiance: 'INSUFFISANT',
      statut: 'Non noté', valeur: null, detail, moteurs: [], changement: null, force: null, frein: null, risques: [], coherence: null,
      activite: null, maitrise: null, couverture: null,
    };
  }

  const CONSTRUCTEURS_SECTEUR = {
    carburants: (entree, d) => construireSecteurCarburants(entree, d.carburants),
    commerce: (entree, d) => construireSecteurCommerce(entree, d.facteurs),
    marge: (entree, d) => construireSecteurMarge(entree, { facteurs: d.facteurs, margePlusResultat: d.margePlusResultat, finPeriodeMargePlus: d.finPeriodeMargePlus, phrasesRisqueMarge: d.phrasesRisqueMarge, signauxRisqueMargeQualifies: d.signauxRisqueMargeQualifies }),
    fdj: (entree, d) => construireSecteurFdj(entree, d.fdjResume),
    operations: (entree, d) => construireSecteurOperations(entree, {
      jourStation: d.jourStation, constatTempo: d.constatTempo, controlesVerifyRestants: d.controlesVerifyRestants,
      nbCritiquesCaisse: d.nbCritiquesCaisse, alertesInvOuvertes: d.alertesInvOuvertes, alertesInvCritiquesOuvertes: d.alertesInvCritiquesOuvertes, risqueStockTotal: d.risqueStockTotal,
      phrasesRisqueCaisse: d.phrasesRisqueCaisse,
    }),
    // Lot A (Brief v4, décision 1) : plus de constructeur Équipe, donc aucune lecture de `pointages` par le moteur de secteurs.
  };

  // ------------------------------------------------------------
  // Contrat commun de sortie des moteurs (23/08/2026, audit "Anti-
  // dégradation temporelle" §4/9, v2.223) — Frédéric a choisi ce chantier
  // après le recalibrage Carburants/FDJ (v2.220), l'extension Verify
  // (v2.221) et la traçabilité minimale (v2.222). L'audit demande que
  // "chaque moteur expose un contrat commun" pour que Brief/Cockpit/toute
  // future vue dirigeant puissent "brancher demain un moteur de
  // boulangerie, pharmacie ou restauration sans coder en dur les domaines".
  //
  // Périmètre choisi pour ce lot : cette fonction est une NORMALISATION
  // pure, posée ici (le "Registre de secteurs" — exactement la couche que
  // l'audit désigne responsable de "Normaliser score, statut, fraîcheur,
  // qualité", §2, tableau) — elle NE remplace ni ne modifie aucun des 6
  // constructeurs de secteur existants (Carburants, Commerce, Marge, FDJ,
  // Opérations, Équipe), qui continuent à produire exactement le même objet
  // qu'avant (non-régression totale, tous les champs déjà consommés par
  // Brief/Cockpit/PDF restent inchangés). `contrat` est un champ ADDITIF
  // posé sur chaque résultat par `construireSecteurs()` ci-dessous — les
  // appelants qui l'ignorent ne voient aucune différence.
  //
  // Pourquoi ne pas aller plus loin dans ce lot (refactorer les 6
  // constructeurs pour qu'ils appellent une seule fonction de décision
  // `resoudreEtatSecteur`, comme le suggère le §9.1 de l'audit) : seuls
  // Carburants et FDJ ont aujourd'hui un vrai mécanisme de fallback/
  // fraîcheur (`fraicheur.mode`) ; Opérations (v2.221) a une notion de
  // fraîcheur différente (pas de mode 'perime', une moyenne glissante) ;
  // Commerce/Marge/Équipe n'ont aucune notion de fraîcheur du tout.
  // Unifier ces 6 comportements déjà corrects et testés séparément sous une
  // seule fonction de décision aurait été un risque de régression sans
  // bénéfice utilisateur immédiat, pour un lot dont le but est de rendre le
  // contrat DISPONIBLE, pas de réécrire ce qui fonctionne déjà (même
  // doctrine "prématuré à 2 consommateurs" que v2.219/v2.220/v2.222,
  // simplement étendue : la normalisation du CONTRAT DE SORTIE est utile
  // dès aujourd'hui à tout consommateur externe, contrairement à une
  // fusion interne des moteurs de décision).
  //
  // `secteur` = un résultat déjà construit par l'un des 6 constructeurs
  // ci-dessus (jamais un second calcul, Article 11 — cette fonction ne lit
  // que des champs déjà présents sur l'objet). `siteId` est transmis par
  // l'appelant de `construireSecteurs` (Brief connaît déjà SITE_ACTUEL).
  function construireContratCommun(secteur, siteId) {
    const s = secteur || {};
    // Seuls Carburants et FDJ posent `fraicheur` aujourd'hui (v2.215/2.219)
    // — son absence (Commerce/Marge/Équipe/Opérations) signifie "aucun
    // mécanisme de fallback pour ce secteur", jamais une erreur : traité
    // comme le mode 'jour' (état toujours courant).
    const f = s.fraicheur || { mode: 'jour' };
    const fallbackUsed = f.mode === 'fallback' || f.mode === 'perime';
    const freshnessDays = (typeof f.joursEcoules === 'number') ? f.joursEcoules : 0;
    let fallbackReason = null;
    if (f.mode === 'fallback') fallbackReason = 'Dernier état fiable conservé — cycle du jour incomplet.';
    else if (f.mode === 'perime') fallbackReason = 'Dernier état fiable trop ancien (> J-3) — à actualiser.';
    else if (f.mode === 'jour_incomplet_sans_repli') fallbackReason = 'Cycle du jour incomplet, aucun état antérieur fiable disponible.';

    return {
      moteur_id: s.id || null,
      site_id: siteId || null,
      applicable: true, actif: true, // construireSecteurs() ne reçoit déjà que les secteurs actifs du site (secteursActifsSite)
      etat_fiable: {
        score: (typeof s.valeur === 'number') ? s.valeur : null,
        statut: s.statut || null,
        // `calcule_le` : date de la donnée réellement utilisée pour le
        // score (le jour fiable en cas de fallback, sinon aujourd'hui) —
        // jamais une date fabriquée quand elle n'est pas connue (Article 5).
        calcule_le: f.dateReference || null,
        source_version: f.dateReference || null,
      },
      donnees_courantes: {
        // 'en_cours' seulement quand le secteur expose explicitement un
        // bloc "Aujourd'hui — en cours" (Carburants/FDJ en mode fallback) —
        // jamais déduit indirectement d'un autre champ.
        statut_cycle: s.enCours ? 'en_cours' : (fallbackUsed ? 'incomplet' : 'complet'),
        // Pas de pourcentage de complétude inventé : NEXUS ne mesure pas
        // aujourd'hui "combien reste-t-il à saisir" en proportion pour tous
        // les secteurs — seulement si le cycle est complet, en cours, ou
        // incomplet sans détail chiffré fiable.
        completude: null,
        derniere_maj: f.dateReference || null,
      },
      qualite: {
        fiable: s.confiance === 'RÉEL',
        causes: s.confiance === 'RÉEL' ? [] : [s.detail || 'Données insuffisantes pour ce secteur.'],
      },
      // Non alimentés par ce lot (audit §4, champs aspirationnels pour de
      // futurs moteurs type boulangerie/pharmacie) — jamais un signal, une
      // décision ou une preuve fabriqués pour remplir le contrat (Article
      // 5) : ces tableaux restent vides tant qu'aucune source réelle
      // n'existe pour les alimenter.
      signaux: [], decisions: [], preuves: [],
      freshness_days: freshnessDays,
      fallback_used: fallbackUsed,
      fallback_reason: fallbackReason,
    };
  }

  // secteursActifs : le champ `.secteurs` du résultat de
  // NexusSecteursCatalogue.secteursActifsSite() (depuis le 11/08/2026 cette
  // fonction retourne { secteurs, statut, typeCommerce } — c'est à
  // l'appelant de vérifier `.statut === 'ok'` AVANT d'arriver ici ; voir
  // NEXUS-Brief-v1.html) — un secteur du catalogue sans constructeur ici
  // (autres métiers, section 5 de l'audit) est ignoré plutôt que de faire
  // planter le rendu : mieux vaut un secteur absent qu'un secteur affiché
  // sans données.
  //
  // `donnees.siteId` (23/08/2026, v2.223, optionnel) : si fourni, transmis
  // tel quel dans `contrat.site_id` de chaque secteur — jamais requis
  // (non-régression totale pour tout appelant qui ne le fournit pas encore).
  const SECTEURS_DU_JOUR = ['carburants', 'fdj'];
  function construireSecteurs(secteursActifs, donnees) {
    return secteursActifs.map(entree => {
      const constructeur = CONSTRUCTEURS_SECTEUR[entree.id];
      return constructeur ? constructeur(entree, donnees) : null;
    }).filter(Boolean).map(resultat => {
      // Lot A : la date de la donnée d'un secteur mesuré « du jour » est le jour de la station ; jamais une date inventée sans jour connu.
      const l = resultat.lecture;
      // Seuls les secteurs réellement mesurés « du jour » reçoivent le jour de la station ; Commerce (périodes importées) ne le reçoit jamais.
      if (l && l.donnees && !l.donnees.date && l.donnees.jourValide === true && resultat.confiance === 'RÉEL' && SECTEURS_DU_JOUR.includes(resultat.id) && donnees && donnees.jourStation) {
        return { ...resultat, lecture: { ...l, donnees: { ...l.donnees, date: donnees.jourStation } }, contrat: construireContratCommun(resultat, donnees && donnees.siteId) };
      }
      return { ...resultat, contrat: construireContratCommun(resultat, donnees && donnees.siteId) };
    });
  }

  // ------------------------------------------------------------
  // Blocs A/C/D/E/F de la structure Brief V3 (audit, section 4).
  // ------------------------------------------------------------

  // Vocabulaire mis à jour (22/08/2026, refonte statut métier) : 'Stable' et
  // 'En repli' ne sont plus produits par aucun constructeur (Commerce migré
  // vers statutMetier ci-dessus) — conservés en toute fin de liste, sans
  // effet, uniquement en cas d'appelant externe non encore migré (non-
  // régression). STATUTS_ATTENTION regroupe les deux nouveaux statuts
  // intermédiaires ('À confirmer'/'À relancer'), qui remplacent l'ancien
  // 'À surveiller' unique — les deux restent "à regarder" pour le verdict de
  // direction et le tri des freins, sans confondre leurs natures distinctes
  // au niveau du statut lui-même.
  const STATUTS_POSITIFS = ['Sous contrôle', 'En progression', 'Stable', 'Cible atteinte'];
  const STATUTS_DEGRADES = ['À corriger', 'En repli'];
  const STATUTS_ATTENTION = ['À confirmer', 'À relancer', 'À surveiller', 'Sous la cible'];

  // Priorité de direction (13/08/2026, correctif direct — retour d'usage
  // de Frédéric sur l'écran Brief live, "rupture de niveau") : AVANT ce
  // correctif, la phrase "Priorité :" du verdict reprenait verbatim
  // `premiereDecision.decision` — la première décision du Bloc G, qui reste
  // filtrée au stratégique (P0.2) mais peut très bien être une décision
  // SKU individuelle ("renforcez le facing de Vin chavron..."). Le verdict
  // de direction (Bloc A) parle au niveau ENTREPRISE ("Marge, FDJ sont à
  // surveiller") ; faire suivre cette phrase d'une action produit précise
  // rompt le niveau de lecture — exactement le "score global parle
  // d'entreprise ; la priorité descend immédiatement au SKU" rapporté.
  // Cette fonction reste au même niveau que `phrase1` : elle nomme la
  // priorité à partir des secteurs déjà classés en difficulté/à surveiller
  // (mêmes tableaux que ci-dessus, aucun second calcul — Article 11),
  // via `frein.titre` — déjà un texte secteur, jamais un SKU. La décision
  // SKU d'origine n'est pas perdue : elle reste affichée telle quelle,
  // inchangée, dans la carte "Décisions recommandées" juste en dessous du
  // verdict (voir NEXUS-Brief-v1.html/construireBrief).
  function construirePrioriteDirection(enDifficulte, aSurveiller) {
    const cibles = [...enDifficulte, ...aSurveiller].filter(s => s.frein && s.frein.titre).slice(0, 2);
    if (!cibles.length) return '';
    const titres = cibles.map(s => s.frein.titre.charAt(0).toLowerCase() + s.frein.titre.slice(1));
    return ` Priorité : ${titres.join(' et ')}.`;
  }

  // Bloc A — verdict de direction, 2 à 4 lignes maximum. `premiereDecision`
  // (13/08/2026) : paramètre retiré — voir construirePrioriteDirection
  // ci-dessus. Les appelants existants qui passent encore un 2e argument ne
  // cassent rien (simplement ignoré), non-régression totale.
  function construireVerdictDirection(secteurs) {
    const enDifficulte = secteurs.filter(s => STATUTS_DEGRADES.includes(s.statut));
    const aSurveiller = secteurs.filter(s => STATUTS_ATTENTION.includes(s.statut));
    const sousControle = secteurs.filter(s => STATUTS_POSITIFS.includes(s.statut));
    // Une seule voix avec la Maîtrise (§ 17.2) : un secteur qui porte une anomalie confirmée est nommé, quel que soit son statut.
    const confirmes = secteurs.filter(s => s.lecture && s.lecture.maitrise && s.lecture.maitrise.anomalies.length && !enDifficulte.includes(s) && !aSurveiller.includes(s));
    let phrase1;
    if (!enDifficulte.length && !aSurveiller.length && !confirmes.length) {
      phrase1 = sousControle.length
        ? "Aucun secteur à corriger ni à surveiller parmi les secteurs mesurés aujourd'hui."
        : "NEXUS n'a pas encore assez de données pour qualifier la situation globale.";
    } else {
      const noms = l => l.map(s => s.label).join(', ');
      const parts = [];
      // Lot B (recette Guardian, réserve 3, § 17.2) : un constat par statut, sans tendance ni synthèse globale.
      if (enDifficulte.length) parts.push(`À corriger : ${noms(enDifficulte)}`);
      if (aSurveiller.length) parts.push(`À surveiller : ${noms(aSurveiller)}`);
      if (confirmes.length) parts.push(`Anomalie confirmée : ${noms(confirmes)}`);
      phrase1 = `${parts.join(' ; ')}.`;
    }
    const phrase2 = construirePrioriteDirection(enDifficulte, aSurveiller);
    return phrase1 + phrase2;
  }

  // Bloc C — ce qui a changé, 3 évolutions maximum.
  function construireCeQuiAChange(secteurs) {
    return secteurs.map(s => s.changement).filter(Boolean).slice(0, 3);
  }

  // Bloc E — ce qui freine la performance, 3 fragilités maximum. Priorise
  // les secteurs en difficulté avant ceux simplement "à surveiller".
  function construireFreins(secteurs) {
    const tries = [...secteurs].sort((a, b) => {
      const rang = s => STATUTS_DEGRADES.includes(s.statut) ? 0 : (STATUTS_ATTENTION.includes(s.statut) ? 1 : 2);
      return rang(a) - rang(b);
    });
    return tries.flatMap(s => [s.frein, s.freinInventaire]).filter(Boolean).slice(0, 3);
  }

  // Bloc F — lecture du directeur d'exploitation : interprétation courte
  // issue de règles déterministes (jamais une génération de texte libre),
  // sur le modèle des exemples donnés par l'audit. Repli honnête si aucune
  // règle croisée ne s'applique, plutôt qu'une phrase inventée (Article 5).
  function construireLectureDirecteur(secteurs) {
    const parId = {};
    secteurs.forEach(s => { parId[s.id] = s; });
    const { commerce, marge, carburants, operations } = parId;

    if (commerce && marge && commerce.statut === 'En progression' && marge.statut === 'À confirmer') {
      return "La croissance est réelle mais insuffisamment transformée en marge — les écarts de marge actifs méritent d'être vérifiés avant que la croissance ne s'installe sur une base moins rentable.";
    }
    // 'À actualiser' (22/08/2026, fallback temporel carburant) exclu au même
    // titre que 'Données insuffisantes' : un état périmé n'est pas un signal
    // à surveiller, c'est une absence de preuve fraîche — ne doit jamais
    // déclencher la phrase "le signal à surveiller vient du carburant".
    if (carburants && commerce && !['Sous contrôle', 'Maîtrise non mesurée', 'Données insuffisantes', 'À actualiser'].includes(carburants.statut) && STATUTS_POSITIFS.includes(commerce.statut)) {
      return "Le signal à surveiller vient du carburant, pas du commerce boutique — la fréquentation et les ventes en magasin restent le point stable de la période.";
    }
    if (operations && ['À confirmer', 'À corriger'].includes(operations.statut) && operations.risques.length) {
      return "L'exploitation reste globalement stable, mais la récurrence des écarts opérationnels fragilise la fiabilité des données remontées — une correction de procédure limiterait ce bruit.";
    }
    if (secteurs.every(s => STATUTS_POSITIFS.includes(s.statut) || s.statut === 'Données insuffisantes' || s.statut === 'À actualiser' || s.statut === 'Maîtrise non mesurée')) {
      return "Aucun signal croisé ne se distingue aujourd'hui — l'exploitation évolue normalement sur l'ensemble des secteurs mesurés.";
    }
    return "Les signaux ne permettent pas encore de dégager une lecture croisée fiable entre secteurs — historique insuffisant pour relier une cause à une conséquence avec confiance.";
  }

  global.NexusSecteursMoteur = {
    SEUIL_IMPACT_STRATEGIQUE_EUR, SEUIL_CONTRIBUTION_STRATEGIQUE, SEUIL_FDJ_EVOLUTION,
    PROPORTION_IMPACT_STRATEGIQUE_CA, PLANCHER_IMPACT_STRATEGIQUE_EUR, PLAFOND_IMPACT_STRATEGIQUE_EUR,
    calculerSeuilImpactAdaptatif,
    estDecisionStrategique,
    construireSecteurs, construireContratCommun,
    construireVerdictDirection, construirePrioriteDirection, construireCeQuiAChange, construireFreins, construireLectureDirecteur,
    construireSyntheseFreinMarge, classifierPorteeEquipe, libellePorteeEquipe,
  };
})(typeof window !== 'undefined' ? window : globalThis);
