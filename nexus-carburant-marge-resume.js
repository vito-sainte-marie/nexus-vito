'use strict';
// MARGE-STOCK-CARBURANT (lot 3c, décision 8 du gérant, 01/01/2027) : le RÉSUMÉ « Effet des changements de tarif sur la marge » lu par le Brief et le Rapport de direction (PDF).
// Même lecture que la carte Marge de Pilotage, une seule fois : chargerDonneesMarge, puis chargerInstantane avec la SESSION DU COMPTE (refus de rôle avant toute lecture), puis analyserMarge (fonction pure).
// Aucune formule ici : le montant est `effetTarif.marge` d'analyserMarge (exact, arrondi une seule fois à l'affichage), la période est `fenetre`, l'état est celui de la carte (partiel, estimé).
// LECTURE SEULE : aucune écriture, aucun rpc. Un refus, une lecture échouée ou un calcul impossible rend { disponible: false, motif } : JAMAIS 0 €, jamais un silence.
(function (global) {
  const G = () => global;
  // deps (tests) : { chargerDonneesMarge, chargerInstantane, lectureAutorisee, analyserMarge, fenetres, I, M, Q, cles }
  async function chargerResumeEffetTarif(client, siteId, opts) {
    opts = opts || {};
    const g = G(), deps = opts.deps || {};
    const CH = deps.CH || g.NexusCarburantCoutChargement, MD = deps.MD || g.NexusCarburantMargeDonnees, MG = deps.MG || g.NexusCarburantMarge;
    const I = deps.I || g.NexusCarburantCoutInstantane, M = deps.M || g.NexusCarburantMoteur, Q = deps.Q || g.NexusCarburantsQualification;
    const type = opts.type || 'mois', aujourdhui = opts.aujourdhui;
    if (!CH || !MD || !MG || !I || !M || !Q) return { disponible: false, motif: 'modules_absents' };
    if (!aujourdhui) return { disponible: false, motif: 'jour_inconnu' };
    // La base refuse EN SILENCE (0 ligne) les ventes à un compte qui n'est ni gérant ni manager du site : le rôle est vérifié AVANT toute lecture.
    if (!CH.lectureAutorisee(opts.compte, siteId)) return { disponible: false, motif: 'lecture_non_autorisee' };
    try {
      const fenetre = MG.fenetres(type, aujourdhui);
      const cles = opts.cles || M.CLES_CARBURANT;
      const d = await MD.chargerDonneesMarge(client, siteId, fenetre);
      if (d.erreurs.length) { if (g.console) g.console.warn('Effet des tarifs : lecture échouée (' + d.erreurs.join(', ') + ')'); return { disponible: false, motif: 'lecture_echouee' }; }
      const inst = await CH.chargerInstantane(client, siteId, { jusquAu: fenetre.fin, moteur: M, compte: opts.compte });
      if (!inst.instantane) { if (g.console) g.console.warn('Effet des tarifs : lecture échouée (' + (inst.erreurs || []).join(', ') + ')'); return { disponible: false, motif: inst.refus ? 'lecture_non_autorisee' : 'lecture_echouee' }; }
      const r = MG.analyserMarge({ aujourdhui, type, quarts: d.quarts, quartsAttendus: d.quartsAttendus, tarifs: d.tarifs, instantane: inst.instantane, I, cles, M, Q });
      const periode = { debut: r.fenetre.debut, fin: r.fenetre.fin, libelle: MG.libelleDates(r.fenetre.debut, r.fenetre.fin) };
      if (!r.analyse || !r.effetTarif || !r.effetTarif.disponible) return { disponible: false, motif: r.analyse ? 'effet_non_calculable' : 'marge_indisponible', periode };
      const E = r.analyse.etats;
      // partiel : marge partielle de la carte, OU un carburant vendu dont l'effet n'est pas calculable (nommé, `nonCalculables`). Un carburant sans vente ne rend rien partiel : il sort du total, comme des litres.
      const nonCalculables = (r.effetTarif.nonCalculables || []).map((x) => x.nom);
      return { disponible: true, marge: r.effetTarif.marge, periode, partiel: !!((r.partiel && r.partiel.actif) || r.effetTarif.partiel), nonCalculables, estime: !!E.totalEstime, tronque: !!(d.tronque || inst.tronque) };
    } catch (e) {
      if (g.console) g.console.error('Effet des tarifs (résumé) :', e);
      return { disponible: false, motif: 'calcul_impossible' };
    }
  }
  const API = { chargerResumeEffetTarif };
  global.NexusCarburantMargeResume = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
