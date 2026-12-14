// Dates courtes, « Liste de priorité » : filtre d'horizon, groupes du cahier des charges v4, tri, recherche, dix premières lignes.
// Module pur (aucune lecture, aucune écriture) : la page lui donne les lignes déjà calculées par le serveur et il les range.
// Demande du gérant du 14/12/2026 relayée par Guardian (409, 7704324659 et 7704567128). Règle de référence : cahier des charges v4, l. 60 (moins de 2 mois, 60 jours, par défaut).
(function (global) {
  'use strict';
  const PAGE = 10;
  // `max` : dernier jour inclus ; `min` : premier jour inclus. Les périmés (jours < 0) sont toujours dans « Moins de… » et dans « Tout », jamais dans « Plus de 6 mois ».
  const HORIZONS = [
    { id: '2m', libelle: 'Moins de 2 mois', max: 60 },
    { id: '3m', libelle: 'Moins de 3 mois', max: 90 },
    { id: '6m', libelle: 'Moins de 6 mois', max: 180 },
    { id: 'plus6m', libelle: 'Plus de 6 mois', min: 181 },
    { id: 'tout', libelle: 'Tout' },
  ];
  const HORIZON_DEFAUT = '2m';
  const TRIS = [
    { id: 'date', libelle: 'Date limite' },
    { id: 'quantite', libelle: 'Quantité' },
    { id: 'valeur', libelle: 'Valeur' },
    { id: 'anciennete', libelle: 'Ancienneté du relevé' },
  ];
  const TRI_DEFAUT = 'date';
  // Groupes du cahier des charges v4 pour « Moins de 2 mois ».
  const GROUPES = [
    { id: 'perime', libelle: 'Périmés' },
    { id: 'j0_7', libelle: '0 à 7 jours' },
    { id: 'j8_30', libelle: '8 à 30 jours' },
    { id: 'j31_60', libelle: '31 à 60 jours' },
  ];

  const jours = (it) => (typeof it.jours_restants === 'number' ? it.jours_restants : Number(it.jours_restants));
  function horizon(id) { return HORIZONS.find(function (h) { return h.id === id; }) || HORIZONS[0]; }
  function dansHorizon(it, id) {
    const h = horizon(id), j = jours(it);
    if (!Number.isFinite(j)) return id === 'tout';   // une date limite illisible n'est classée dans aucun horizon : seulement dans « Tout »
    if (h.id === 'tout') return true;
    if (h.min !== undefined) return j >= h.min;
    return j <= h.max;
  }
  function groupeDe(j) {
    if (j < 0) return 'perime';
    if (j <= 7) return 'j0_7';
    if (j <= 30) return 'j8_30';
    if (j <= 60) return 'j31_60';
    return null;
  }
  const sansAccent = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function correspondRecherche(it, q) {
    const t = sansAccent(q).trim();
    if (!t) return true;
    return sansAccent(it.libelle).includes(t) || sansAccent(it.ean).includes(t);
  }
  const nombre = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  // Comparaisons : toujours stables (ex æquo : date limite, puis libellé, puis EAN), jamais d'ordre qui dépende de l'ordre d'arrivée.
  function parDateCdc(a, b) {
    const d = jours(a) - jours(b);   // périmés d'abord (jours négatifs), puis jours croissants
    if (d) return d;
    const q = (nombre(b.quantite) || 0) - (nombre(a.quantite) || 0);   // puis quantité décroissante
    return q;
  }
  function departage(a, b) {
    const l = sansAccent(a.libelle).localeCompare(sansAccent(b.libelle), 'fr');
    return l || String(a.ean || '').localeCompare(String(b.ean || ''));
  }
  function comparateur(tri) {
    if (tri === 'quantite') return function (a, b) { return ((nombre(b.quantite) || 0) - (nombre(a.quantite) || 0)) || (jours(a) - jours(b)) || departage(a, b); };
    if (tri === 'valeur') return function (a, b) {
      const va = nombre(a.valeur), vb = nombre(b.valeur);
      if (va === null && vb !== null) return 1;   // une valeur non calculable passe après toutes les valeurs connues
      if (vb === null && va !== null) return -1;
      return ((vb || 0) - (va || 0)) || (jours(a) - jours(b)) || departage(a, b);
    };
    if (tri === 'anciennete') return function (a, b) { return ((nombre(b.age_jours) || 0) - (nombre(a.age_jours) || 0)) || (jours(a) - jours(b)) || departage(a, b); };
    return function (a, b) { return parDateCdc(a, b) || departage(a, b); };
  }
  // Compte, pour chaque horizon, les lignes qui resteraient visibles (recherche et compteur déjà appliqués par l'appelant).
  function compter(items) {
    const r = {};
    HORIZONS.forEach(function (h) { r[h.id] = items.filter(function (it) { return dansHorizon(it, h.id); }).length; });
    return r;
  }
  // items : lignes déjà filtrées par le compteur (À traiter, À vérifier) ; etat : { horizon, tri, rech, plus }.
  // Retourne { base, vues, visibles, restantes, groupes } ; `index` conserve la position d'origine pour ouvrir la fiche.
  function preparer(items, etat) {
    const e = etat || {};
    const base = items.map(function (it, i) { return { it: it, index: i }; }).filter(function (x) { return correspondRecherche(x.it, e.rech); });
    const compteurs = compter(base.map(function (x) { return x.it; }));
    const cmp = comparateur(e.tri || TRI_DEFAUT);
    const vues = base.filter(function (x) { return dansHorizon(x.it, e.horizon || HORIZON_DEFAUT); }).sort(function (a, b) { return cmp(a.it, b.it); });
    const visibles = e.plus ? vues : vues.slice(0, PAGE);
    const avecGroupes = (e.horizon || HORIZON_DEFAUT) === '2m' && (e.tri || TRI_DEFAUT) === 'date';
    const nbParGroupe = {};
    if (avecGroupes) vues.forEach(function (x) { const g = groupeDe(jours(x.it)); nbParGroupe[g] = (nbParGroupe[g] || 0) + 1; });
    return { compteurs: compteurs, vues: vues, visibles: visibles, restantes: vues.length - visibles.length, avecGroupes: avecGroupes, nbParGroupe: nbParGroupe, total: base.length };
  }
  const api = { PAGE, HORIZONS, HORIZON_DEFAUT, TRIS, TRI_DEFAUT, GROUPES, dansHorizon, groupeDe, correspondRecherche, compter, preparer };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.NexusDatesCourtesListe = api;
})(typeof window !== 'undefined' ? window : globalThis);
