// Cockpit, lot 2, incrément 2a : LA règle de classement du Conseiller (fiche docs/conception/cockpit/fiche-lot-2.md, réponses de Guardian 7708564110).
// Module pur : aucune lecture, aucune écriture, aucune horloge cachée (la date du jour est un paramètre). Il remplace les décisions que Cockpit prenait page par page
// (périmètre provisoire d'urgence du lot 1, groupe par moteur, fusion à graine du jour) par un tableau de règles et quatre paliers.
//
//   P1  urgence qualifiée : à traiter maintenant, donnée fraîche. Hors accordéon, bornée à trois cartes par la page.
//   P2  à traiter aujourd'hui : dans Agir, sans être une urgence.
//   P3  à planifier : Organiser ou Développer.
//   P4  à suivre : Suivre.
//
// Ordre dans un palier : rang du tableau, puis fraîcheur (la plus récente d'abord), puis impact en euros décroissant, puis identifiant. Jamais de graine du jour :
// une liste qui change d'ordre sans changement de données trompe le lecteur (Guardian). Le résultat ne dépend pas de l'ordre d'entrée.
(function (global) {
  'use strict';

  const PALIERS = ['P1', 'P2', 'P3', 'P4'];
  const GROUPES = ['agir', 'organiser', 'developper', 'suivre'];
  const RUPTURE_FRAICHEUR_JOURS = 7; // comptage de 7 jours ou moins (J-7 oui, J-8 non) ; sans date ou sans jour de station : jamais une urgence
  // Lot 4a (Guardian 7714151986, A2, seuil et plafond PROVISOIRES, à confirmer par le gérant) : Développer ne montre que des baisses de chiffre d'affaires R2 d'au moins 100 € à durée égale, cinq au plus.
  const SEUIL_DEVELOPPER_EUR = 100;
  const PLAFOND_DEVELOPPER = 5;
  const FRAICHEUR_JOURS = 30; // un signal n'est une urgence que si sa dernière détection a moins de 30 jours (J-29 oui, J-30 non)

  // Tableau de règles, lu de haut en bas : la première ligne dont le moteur, le ruleId (absent = tous) et la condition (absente = toujours) conviennent s'applique.
  // `quand` : 'urgent' = état « à agir » ou « critique » (NexusEtatsConseiller.urgent), 'retard' = rappel dont l'échéance est dépassée.
  const TABLEAU = [
    { moteur: 'caisse',  ruleId: 'R-CAISSE-ECART', quand: 'urgent', palier: 'P1', groupe: 'agir', rang: 0 },
    { moteur: 'caisse',  ruleId: 'R-CAISSE-ECART',                   palier: 'P2', groupe: 'agir', rang: 1 },
    // Rupture réelle (lot 2c, Guardian 7709709093) : comptage physique de 7 jours ou moins = urgence ; au-delà, la même carte passe dans Organiser (« à recompter »).
    { moteur: 'stock',   ruleId: 'R-STOCK-REEL-RUPTURE', quand: 'recent7', palier: 'P1', groupe: 'agir', rang: 0 },
    { moteur: 'stock',   ruleId: 'R-STOCK-REEL-RUPTURE',             palier: 'P3', groupe: 'organiser', rang: 0 },
    { moteur: 'stock',   ruleId: 'R-STOCK-RAYON',                    palier: 'P3', groupe: 'organiser', rang: 2 },
    { moteur: 'stock',   ruleId: 'R-STOCK-THEORIQUE-VERIFIER',       palier: 'P3', groupe: 'organiser', rang: 2 },
    { moteur: 'stock',   ruleId: 'R-STOCK-ECART-COMPARABLE',         palier: 'P3', groupe: 'organiser', rang: 2 },
    { moteur: 'rappel',  ruleId: 'RAPPEL-MANUEL', quand: 'retard',   palier: 'P3', groupe: 'organiser', rang: 0 },
    { moteur: 'rappel',  ruleId: 'RAPPEL-MANUEL',                    palier: 'P3', groupe: 'organiser', rang: 1 },
    // Produits (lot 4a, A2 à A4) : seules les baisses de chiffre d'affaires R2 d'au moins SEUIL_DEVELOPPER_EUR vont dans Développer ; R2 plus petites, R3 et R4 ne sont plus dans Cockpit (groupe null : « hors Cockpit »,
    // jamais une carte de remplacement). Elles restent lisibles dans Produits.
    { moteur: 'produits', ruleId: 'R2-BAISSE', quand: 'baisse100',    palier: 'P3', groupe: 'developper', rang: 0 },
    { moteur: 'produits', ruleId: 'R2-BAISSE',                       palier: null, groupe: null, rang: 9 },
    { moteur: 'produits', ruleId: 'R3-HAUSSE',                       palier: null, groupe: null, rang: 9 },
    { moteur: 'produits', ruleId: 'R4-RENFORT-A',                    palier: null, groupe: null, rang: 9 },
    // Dates courtes (lot 2d, Guardian 7710307698) : les périmés sont dans Agir SANS être une urgence (décision du gérant) ; l'échéance proche et le contrôle ancien dans Organiser.
    { moteur: 'dates_courtes', ruleId: 'DC-PERIMES',        palier: 'P2', groupe: 'agir', rang: 0 },
    { moteur: 'dates_courtes', ruleId: 'DC-ECHEANCE-14J',   palier: 'P3', groupe: 'organiser', rang: 0 },
    { moteur: 'dates_courtes', ruleId: 'DC-CONTROLE-ANCIEN', palier: 'P3', groupe: 'organiser', rang: 1 },
    // Moteurs que Cockpit ne charge pas aujourd'hui : rangés dans Suivre, comme avant (groupe par défaut), mais nommés pour que l'épreuve d'exhaustivité les voie.
    { moteur: 'marge',              palier: 'P4', groupe: 'suivre', rang: 2 },
    { moteur: 'scanner_tarifaire',  palier: 'P4', groupe: 'suivre', rang: 2 },
    { moteur: 'tempo',              palier: 'P4', groupe: 'suivre', rang: 2 },
    { moteur: 'advisor',            palier: 'P4', groupe: 'suivre', rang: 2 },
    { moteur: 'fdj',                palier: 'P4', groupe: 'suivre', rang: 2 },
    { moteur: 'coach',              palier: 'P4', groupe: 'suivre', rang: 2 },
    { moteur: 'commande_carburant', palier: 'P4', groupe: 'suivre', rang: 2 },
  ];
  // Signaux de risque (nexus_risk_signals) : leur grammaire est celle du moteur de risques (niveau, niveau_confiance, derniere_detection_le).
  const REGLES_SIGNAL = {
    urgent:   { palier: 'P1', groupe: 'agir',   rang: 0 }, // anomalie ou risque avéré, confiance A ou B, détection de moins de 30 jours
    agir:     { palier: 'P2', groupe: 'agir',   rang: 1 }, // confiance A ou B, niveau moins grave
    suivre:   { palier: 'P4', groupe: 'suivre', rang: 2 }, // confiance C ou D, ou signal grave devenu ancien ou sans date
  };

  function etats() { return global.NexusEtatsConseiller || (typeof require === 'function' ? require('./nexus-etats-conseiller.js') : null); }
  const avertis = {};
  function avertir(cle, msg) { if (!avertis[cle]) { avertis[cle] = true; if (global.console && global.console.warn) global.console.warn(msg); } }

  // Nombre de jours entre le jour de la station (AAAA-MM-JJ) et la date d'un horodatage ISO (ses dix premiers caractères) ; null si l'une des deux est illisible.
  function ageJours(iso, aujourdhui) {
    const a = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/), b = String(aujourdhui || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!a || !b) return null;
    return Math.round((Date.UTC(+b[1], +b[2] - 1, +b[3]) - Date.UTC(+a[1], +a[2] - 1, +a[3])) / 86400000);
  }
  const signalFrais = (s, aujourdhui) => { const a = ageJours(s && s.derniere_detection_le, aujourdhui); return a !== null && a < FRAICHEUR_JOURS; };
  const confianceAB = s => /^[AB]$/i.test(String((s && s.niveau_confiance) || ''));
  const signalGraveAB = s => confianceAB(s) && (s.niveau === 'anomalie' || s.niveau === 'risque_avere');

  const ruptureRecente = (date, aujourdhui) => { const a = ageJours(date, aujourdhui); return a !== null && a >= 0 && a <= RUPTURE_FRAICHEUR_JOURS; };
  function condition(quand, p, aujourdhui) {
    if (!quand) return true;
    if (quand === 'recent7') return ruptureRecente(p.stock_date, aujourdhui);
    if (quand === 'urgent') { const E = etats(); return !!(E && E.urgent(p.etat)); }
    if (quand === 'baisse100') return (Number(p.impact_eur) || 0) >= SEUIL_DEVELOPPER_EUR;
    if (quand === 'retard') return /EN RETARD/i.test(String(p.etat || ''));
    return false;
  }
  function regle(p, aujourdhui) {
    for (let i = 0; i < TABLEAU.length; i++) {
      const r = TABLEAU[i];
      if (r.moteur !== p.moteur) continue;
      if (r.ruleId && r.ruleId !== p.ruleId) continue;
      if (!condition(r.quand, p, aujourdhui)) continue;
      return r;
    }
    return null;
  }
  // Un candidat que le tableau ne connaît pas n'entre jamais dans Agir ni dans les urgences : il tombe dans Suivre, avec un avertissement.
  function classerPlan(p, aujourdhui) {
    const r = regle(p || {}, aujourdhui);
    if (!r) {
      avertir('plan:' + (p && p.moteur) + ':' + (p && p.ruleId), '[classement] candidat inconnu du tableau (moteur ' + (p && p.moteur) + ', règle ' + (p && p.ruleId) + ') : rangé dans Suivre.');
      return { palier: 'P4', groupe: 'suivre', rang: 9, connu: false };
    }
    if (r.groupe === null) return { palier: null, groupe: null, rang: r.rang, connu: true, hors: true };
    return { palier: r.palier, groupe: r.groupe, rang: r.rang, connu: true };
  }
  function classerSignal(s, aujourdhui) {
    const r = signalGraveAB(s) && signalFrais(s, aujourdhui) ? REGLES_SIGNAL.urgent
      : (confianceAB(s) && !signalGraveAB(s)) ? REGLES_SIGNAL.agir
      : REGLES_SIGNAL.suivre;
    return { palier: r.palier, groupe: r.groupe, rang: r.rang, connu: true };
  }

  const impactPlan = p => Number(p && p.impact_eur) || 0;
  const impactSignal = s => Number(s && s.impact_mesure_eur) || Number(s && s.impact_potentiel_eur) || 0;
  const jourDe = v => String(v || '').slice(0, 10);
  const cmpTexte = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

  // Comparateurs : palier, rang du tableau, fraîcheur (plus récent d'abord ; sans date en dernier), impact décroissant, identifiant croissant.
  const rangPalier = c => (c.palier === null ? PALIERS.length : PALIERS.indexOf(c.palier)); // un plan « hors Cockpit » passe après tous les autres
  function comparerPlans(a, b) {
    return rangPalier(a.c) - rangPalier(b.c) || a.c.rang - b.c.rang
      || impactPlan(b.x) - impactPlan(a.x) || cmpTexte(String(a.x.candidate_id), String(b.x.candidate_id));
  }
  function comparerSignaux(a, b) {
    return PALIERS.indexOf(a.c.palier) - PALIERS.indexOf(b.c.palier) || a.c.rang - b.c.rang
      || cmpTexte(jourDe(b.x.derniere_detection_le), jourDe(a.x.derniere_detection_le))
      || impactSignal(b.x) - impactSignal(a.x) || cmpTexte(String(a.x.id), String(b.x.id));
  }
  // Rend les plans dans l'ordre de la règle, indépendamment de l'ordre d'entrée (tri sur une copie).
  function ordonnerPlans(plans, aujourdhui) {
    return (plans || []).map(x => ({ x, c: classerPlan(x, aujourdhui) })).sort(comparerPlans).map(e => e.x);
  }
  // 3a : ordre de la ligne « À venir » : échéance croissante, puis identifiant (stable, indépendant de l'ordre de lecture).
  function ordonnerAVenir(liste) {
    return (liste || []).slice().sort((a, b) => String(a.dateEcheance || '9999').localeCompare(String(b.dateEcheance || '9999')) || String(a.rappelId).localeCompare(String(b.rappelId)));
  }
  // Lot 4a, A2 : Développer = les plans classés « developper », dans l'ordre de la règle (montant de baisse décroissant), PLAFOND_DEVELOPPER au plus. Le résultat ne dépend pas de l'ordre d'entrée.
  function selectionnerDeveloppement(plans, aujourdhui) {
    return ordonnerPlans((plans || []).filter(p => classerPlan(p, aujourdhui).groupe === 'developper'), aujourdhui).slice(0, PLAFOND_DEVELOPPER);
  }
  // Un plan que le tableau écarte de Cockpit (R2 sous le seuil, R3, R4).
  const horsCockpit = (p, aujourdhui) => !!classerPlan(p, aujourdhui).hors;
  function comparerPlan(a, b, aujourdhui) { return comparerPlans({ x: a, c: classerPlan(a, aujourdhui) }, { x: b, c: classerPlan(b, aujourdhui) }); }
  function ordonnerSignaux(signaux, aujourdhui) {
    return (signaux || []).map(x => ({ x, c: classerSignal(x, aujourdhui) })).sort(comparerSignaux).map(e => e.x);
  }

  // Pour l'épreuve d'exhaustivité : le tableau connaît-il ce moteur (et, s'il est nommé, ce ruleId) ?
  function connu(moteur, ruleId) {
    return TABLEAU.some(r => r.moteur === moteur && (!r.ruleId || r.ruleId === ruleId));
  }

  const API = { selectionnerDeveloppement, horsCockpit, SEUIL_DEVELOPPER_EUR, PLAFOND_DEVELOPPER, ordonnerAVenir, PALIERS, GROUPES, FRAICHEUR_JOURS, RUPTURE_FRAICHEUR_JOURS, ruptureRecente, TABLEAU, REGLES_SIGNAL, ageJours, signalFrais, signalGraveAB, confianceAB, classerPlan, classerSignal, comparerPlan, ordonnerPlans, ordonnerSignaux, impactPlan, impactSignal, connu };
  global.NexusClassement = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
