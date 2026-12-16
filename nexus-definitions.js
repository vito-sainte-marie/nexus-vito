// ============================================================
// NEXUS : référentiel commun de définitions métier (lot R5-1, 16/12/2026)
//
// Module de DONNÉES pur : aucun calcul, aucune règle décisionnelle, aucun moteur chargé, aucun accès réseau ni DOM.
// Il DÉCRIT des règles qui existent dans les moteurs ; il n'en crée aucune. Une bulle d'aide lit une entrée par identifiant
// et affiche son texte, sans rien y ajouter (fiche #633, section 9).
//
// Règles :
//  - Les textes sont ceux validés par le gérant, mot pour mot (fiche #633, section 10 ; commentaires 409#7752117029,
//    409#7752119832 et 409#7752500397). Toute modification d'un texte exige une nouvelle `revision`, une nouvelle
//    `valideePar` et la nouvelle empreinte dans l'épreuve : sinon l'épreuve rougit.
//  - Un nombre ne figure jamais dans un texte de définition (ni chiffre, ni « € », ni « % », ni nombre écrit en lettres).
//  - Un identifiant inconnu rend `null`, jamais un texte de repli. Une entrée réservée (`reserve: true`) rend `null`.
//  - Les deux « Anomalie » ont deux identifiants : l'appelant, qui connaît son contexte, choisit le bon
//    (`anomalie_risques` pour le moteur des risques, `anomalie_verify` pour la caisse de Verify).
//  - `contexte` ne sert qu'à choisir une PRÉCISION de l'entrée (aujourd'hui, celle de `occurrence` par domaine).
//    Sans précision pour le domaine : la définition générique seule, `precision: null`, aucun texte inventé.
//  - `moteur` cite le fichier et la fonction qui portent la règle décrite (contrôlés par l'épreuve) ; `ligne` est un repère
//    de lecture daté (`ligneAu`), jamais une garde.
//
// Le module rend du texte brut : l'échappement HTML reste à l'appelant.
// Inclure avec son estampille : <script src="nexus-definitions.js?v=20261216r51"></script>
// ============================================================
(function (global) {
  'use strict';

  var VERSION = '20261216-1';
  var LIGNE_AU = '2026-12-16';

  function ref(fichier, fonction, ligne, role) { return Object.freeze({ fichier: fichier, fonction: fonction, ligne: ligne, ligneAu: LIGNE_AU, role: role }); }
  function entree(o) {
    o.moteur = Object.freeze(o.moteur || []);
    if (o.precisions) o.precisions = Object.freeze(o.precisions);
    return Object.freeze(o);
  }

  var RISQUES = 'nexus-risques-moteur.js';
  var VERIFY = 'nexus-verify-moteur.js';
  var ECARTS = 'nexus-ecarts-moteur.js';

  var ENTREES = Object.freeze({
    risque_avere: entree({
      id: 'risque_avere', domaine: 'Risques', libelle: 'Risque avéré',
      definition: 'Risque établi par un impact constaté, soit important, soit répété, ou par une situation grave.',
      moteur: [ref(RISQUES, 'classifierNiveau', 171, 'règle de niveau'), ref(RISQUES, 'qualifierEcartCaisse', 325, 'événement grave de la caisse'),
        ref(RISQUES, 'qualifierEcartFdj', 365, 'événement grave de la FDJ'), ref(RISQUES, 'qualifierAutonomieCarburant', 586, 'rupture observée de carburant')],
      revision: 1, valideePar: '409#7752117029'
    }),
    anomalie_risques: entree({
      id: 'anomalie_risques', domaine: 'Risques', libelle: 'Anomalie',
      definition: 'Fait inhabituel observé, pour lequel les éléments disponibles ne suffisent pas encore à établir un risque.',
      moteur: [ref(RISQUES, 'classifierNiveau', 171, 'niveau « anomalie »'), ref(RISQUES, 'LABEL_NIVEAU', 67, 'libellé affiché du niveau')],
      revision: 1, valideePar: '409#7752117029'
    }),
    anomalie_verify: entree({
      id: 'anomalie_verify', domaine: 'Caisse (Verify)', libelle: 'Anomalie',
      definition: 'Écart d\'un côté du quart (piste ou boutique), classé à un niveau de gravité intermédiaire entre « À surveiller » et « Critique ».',
      moteur: [ref(VERIFY, 'classifierEcart', 16, 'classement d\'un écart par côté'), ref(VERIFY, 'STATUT_LABEL', 23, 'libellés de statut')],
      revision: 1, valideePar: '409#7752500397'
    }),
    critique: entree({
      id: 'critique', domaine: 'Caisse (Verify)', libelle: 'Critique',
      definition: 'Écart d\'un côté du quart (piste ou boutique), manque ou excédent, classé au niveau de gravité le plus élevé.',
      moteur: [ref(VERIFY, 'classifierEcart', 16, 'classement d\'un écart par côté'), ref(VERIFY, 'STATUT_LABEL', 23, 'libellés de statut')],
      revision: 1, valideePar: '409#7752500397'
    }),
    manques_cumules: entree({
      id: 'manques_cumules', domaine: 'Caisse', libelle: 'Manques cumulés',
      definition: 'Total des manques de caisse retenus sur la période, sans déduction des excédents.',
      moteur: [ref(ECARTS, 'cumulEcartsCaisseMois', 331, 'cumul des manques par côté'), ref(RISQUES, 'decomposerManquesExcedents', 301, 'manques et excédents d\'une agrégation')],
      revision: 1, valideePar: '409#7752500397'
    }),
    rupture_observee: entree({
      id: 'rupture_observee', domaine: 'Stock', libelle: 'Rupture observée',
      definition: 'Produit actif dont le stock réel est nul ou négatif, selon le dernier comptage physique récent et les transferts internes enregistrés depuis.',
      moteur: [ref('nexus-conseiller-stock-v3.js', 'candidatDepuisEtat', 16, 'règle R-STOCK-REEL-RUPTURE'),
        ref('nexus-conseiller-classement.js', 'RUPTURE_FRAICHEUR_JOURS', 17, 'borne de fraîcheur du comptage (classement du Cockpit)')],
      revision: 1, valideePar: '409#7752117029'
    }),
    occurrence: entree({
      id: 'occurrence', domaine: 'Transverse', libelle: 'Occurrence',
      definition: 'Une observation retenue par le moteur dans la période analysée. Ce qui compte comme une observation dépend du domaine.',
      // `fdj: null` : arbitrage 409#7781718962, aucune précision FDJ jusqu'à la fusion du lot RISQUES-FDJ-OCCURRENCES, puis texte soumis au gérant.
      // Inventaire, équipe, stock : aucune précision tant qu'ils n'affichent pas d'occurrences dans le Cockpit (décision 6 du gérant).
      precisions: {
        caisse: 'Un audit classé Anomalie ou Critique dans la période analysée.',
        fdj: null,
        marge: 'une période où la marge est sous sa moyenne habituelle',
        carburant: 'Un jour sous le seuil de vigilance. Le moteur compte également le jour en cours comme une occurrence.'
      },
      moteur: [ref(RISQUES, 'classifierNiveau', 171, 'recurrenceCount, calculé par domaine')],
      revision: 1, valideePar: '409#7752117029'
    }),
    signal_faible: entree({
      id: 'signal_faible', domaine: 'Risques', libelle: 'Signal faible',
      definition: 'Plusieurs observations vont dans le même sens, mais ne suffisent pas encore à établir un risque avéré.',
      moteur: [ref(RISQUES, 'classifierNiveau', 171, 'règle C, récurrence minimale')],
      revision: 1, valideePar: '409#7752119832'
    }),
    exposition: entree({
      id: 'exposition', domaine: 'Risques', libelle: 'Exposition',
      definition: 'Situation susceptible de provoquer une perte ou une difficulté si elle persiste.',
      moteur: [ref(RISQUES, 'classifierNiveau', 171, 'règle B et règles qualitatives')],
      revision: 1, valideePar: '409#7752119832'
    }),
    attribution_non_confirmee: entree({
      id: 'attribution_non_confirmee', domaine: 'Caisse', libelle: 'Attribution individuelle non confirmée',
      definition: 'Les informations du quart ne permettent pas d\'identifier une seule personne avec certitude.',
      moteur: [ref(ECARTS, 'resoudreEmployeCaisseVerify', 294, 'une personne confirmée seulement si une seule est affectée')],
      revision: 1, valideePar: '409#7752119832'
    }),
    // Identifiants contextuels réservés (409#7752500397) : aucun texte tant qu'ils ne sont pas validés ; `definition()` rend null.
    rupture_observee_reappro: entree({ id: 'rupture_observee_reappro', domaine: 'Stock', libelle: null, definition: null, reserve: true, moteur: [], revision: 0, valideePar: null }),
    rupture_observee_carburant: entree({ id: 'rupture_observee_carburant', domaine: 'Carburants', libelle: null, definition: null, reserve: true, moteur: [], revision: 0, valideePar: null })
  });

  // Rend { id, libelle, definition, precision, version, revision } ou null (identifiant inconnu ou réservé).
  function definition(id, contexte) {
    var e = Object.prototype.hasOwnProperty.call(ENTREES, id) ? ENTREES[id] : null;
    if (!e || e.reserve) return null;
    var precision = null;
    var domaine = contexte && typeof contexte.domaine === 'string' ? contexte.domaine : null;
    if (e.precisions && domaine && Object.prototype.hasOwnProperty.call(e.precisions, domaine) && typeof e.precisions[domaine] === 'string') precision = e.precisions[domaine];
    return { id: e.id, libelle: e.libelle, definition: e.definition, precision: precision, version: VERSION, revision: e.revision };
  }

  function liste() { return Object.keys(ENTREES).map(function (k) { return ENTREES[k]; }); }

  var API = Object.freeze({ VERSION: VERSION, definition: definition, liste: liste });
  global.NexusDefinitions = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
