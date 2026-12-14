// Lot R2-b (GO gérant 06/12/2026) : le bloc « Impact des décisions affichées » ne montre plus deux totaux qui additionnent des euros de natures différentes.
// Chaque décision chiffrée est rangée selon la nature de son montant, lue dans son moteur et sa règle (`moteur`, `ruleId`, déjà portés par la décision).
// Aucune formule, aucun seuil, aucun filtre : on regroupe des `impact_eur` existants, et on ne les additionne jamais entre natures.
(function (global) {
  'use strict';
  const AUTRES = { cle: 'autres', libelle: 'Autres décisions chiffrées' };
  const FDJ = {
    'FDJ-ECART-CAISSE': 'écart de caisse', 'FDJ-CROISSANCE': 'croissance du CA', 'FDJ-JOUR-RECUL': 'jour en recul',
    'FDJ-STOCK-RUPTURE': 'rupture de stock', 'FDJ-STOCK-VIGILANCE': 'stock à surveiller',
  };
  const PAR_REGLE = {
    'produits|R4-RENFORT-A': { cle: 'ca_a_securiser', libelle: "Chiffre d'affaires à sécuriser" },
    'produits|R3-HAUSSE': { cle: 'hausse_ca', libelle: 'Hausse de CA constatée' },
    'produits|R2-BAISSE': { cle: 'perte', libelle: "Baisse de chiffre d'affaires" },
    'scanner_tarifaire|S1-VENTE-PERTE': { cle: 'vente_a_perte', libelle: 'Vente à perte constatée' },
    'scanner_tarifaire|S1-HAUSSE-PA': { cle: 'hausse_pa', libelle: "Hausse du prix d'achat, impact estimé" },
  };
  const PAR_MOTEUR = {
    marge: { cle: 'marge_recuperable', libelle: 'Marge récupérable (hypothèse)' },
    caisse: { cle: 'ecarts_caisse', libelle: 'Écarts de caisse' },
    stock: { cle: 'risque_stock', libelle: 'Risque stock estimé, valorisé au prix de vente, avant comptage' },
  };
  // Qualification de chaque nature (Guardian 7461121155) : RÉEL = montant constaté ; ESTIMÉ = hypothèse ou valorisation. Absente = pas d'étiquette.
  const QUALIF = {
    ca_a_securiser: 'reel', hausse_ca: 'reel', perte: 'reel', ecarts_caisse: 'reel', 'fdj_FDJ-ECART-CAISSE': 'reel',
    vente_a_perte: 'reel', 'fdj_FDJ-CROISSANCE': 'reel', 'fdj_FDJ-JOUR-RECUL': 'reel',
    marge_recuperable: 'estime', risque_stock: 'estime', hausse_pa: 'estime', 'fdj_FDJ-STOCK-RUPTURE': 'estime', 'fdj_FDJ-STOCK-VIGILANCE': 'estime',
  };
  function nature(d) {
    const m = d && d.moteur, r = d && d.ruleId;
    if (PAR_REGLE[m + '|' + r]) return PAR_REGLE[m + '|' + r];
    if (PAR_MOTEUR[m]) return PAR_MOTEUR[m];
    if ((m === 'fdj') && FDJ[r]) return { cle: 'fdj_' + r, libelle: 'Impact FDJ : ' + FDJ[r] };
    return AUTRES;
  }
  // Retourne les lignes dans l'ordre d'apparition des natures ; chaque total est la somme des seuls montants de sa nature.
  function ventiler(decisions) {
    const lignes = [];
    (decisions || []).forEach(d => {
      if (!(d && d.impact_eur > 0)) return;
      const n = nature(d);
      let l = lignes.find(x => x.cle === n.cle);
      if (!l) { l = { cle: n.cle, libelle: n.libelle, qualif: QUALIF[n.cle] || null, total: 0, nb: 0 }; lignes.push(l); }
      l.total += d.impact_eur; l.nb++;
    });
    return lignes;
  }
  const MESSAGE_VIDE = 'Aucune des décisions affichées ne porte de montant chiffré. Ce n\'est pas une absence de risque.';
  global.NexusImpactNatures = { nature, ventiler, qualification: cle => QUALIF[cle] || null, MESSAGE_VIDE, AUTRES_CLE: AUTRES.cle };
})(typeof window !== 'undefined' ? window : globalThis);
