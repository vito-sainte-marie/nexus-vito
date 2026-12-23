// Historique des imports de la page Import : présentation d'un lot, y compris un lot annulé (IMPORT-LOT-ANNULE).
// Fonctions pures, aucun accès réseau ni DOM. Le lexique est dans ce fichier, à part (nexus-vocabulaire.js n'est pas chargé par la page Import).
// Règle : un lot annulé reste VISIBLE, avec le badge « Annulé » et son motif ; sa période n'est JAMAIS une période couverte (seul un lot publié l'est).
(function (global) {
  'use strict';
  const L = {
    statuts: { draft: 'Brouillon', analyzing: 'Analyse en cours', review_required: 'À vérifier', ready: 'Prêt', publishing: 'Publication en cours', published: 'Publié', failed: 'Échec', superseded: 'Remplacé', cancelled: 'Annulé' },
    intentions: { ventes_catalogue: 'Ventes / catalogue', stock_theorique: 'Stock théorique', panier_moyen: 'Panier moyen', campagne: 'Campagne NEXUS' },
    motif: 'Motif',
    motifAbsent: 'Motif non renseigné',
    periodeNonComptee: function (debut, fin) { return 'période du fichier ' + debut + ' → ' + fin + ', non comptée comme couverte'; },
    sansNom: 'sans nom',
  };
  const esc = function (s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  // Seul un lot publié couvre une période. Un lot annulé, remplacé, en échec ou en cours ne la couvre pas.
  function compteCommePeriodeCouverte(lot) { return !!lot && lot.statut === 'published'; }

  function presenterLot(lot) {
    const annule = lot.statut === 'cancelled';
    const hasPeriode = !!lot.periode_debut;
    let periode = null;
    if (hasPeriode) periode = compteCommePeriodeCouverte(lot) ? lot.periode_debut + ' → ' + lot.periode_fin : (annule ? L.periodeNonComptee(lot.periode_debut, lot.periode_fin) : lot.periode_debut + ' → ' + lot.periode_fin);
    return {
      type: L.intentions[lot.intention] || lot.intention || '',
      fichier: lot.fichier_nom || L.sansNom,
      statut: L.statuts[lot.statut] || lot.statut || '',
      badge: annule ? L.statuts.cancelled : null,
      motif: annule ? (lot.motif && String(lot.motif).trim() ? String(lot.motif).trim() : L.motifAbsent) : null,
      periode: periode,
      dateReleve: lot.date_releve || null,
      couvre: compteCommePeriodeCouverte(lot),
    };
  }

  function lotHtml(lot) {
    const p = presenterLot(lot);
    return '<div class="alias-row" data-statut-lot="' + esc(lot.statut) + '"><div class="adesig"><b>' + esc(p.type) + '</b> \u00b7 ' + esc(p.fichier)
      + (p.badge ? ' <span class="tag" data-badge-lot="annule">' + esc(p.badge) + '</span>' : ' \u00b7 ' + esc(p.statut))
      + (p.periode ? ' \u00b7 ' + esc(p.periode) : '') + (p.dateReleve ? ' \u00b7 ' + esc(p.dateReleve) : '')
      + (p.motif ? '<br><span data-motif-lot>' + esc(L.motif) + ' : ' + esc(p.motif) + '</span>' : '') + '</div></div>';
  }

  const API = { LIBELLES: L, compteCommePeriodeCouverte: compteCommePeriodeCouverte, presenterLot: presenterLot, lotHtml: lotHtml };
  global.NexusImportHistorique = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
