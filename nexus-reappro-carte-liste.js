// NEXUS : liste du détail de la carte Conseiller « n produits à contrôler physiquement » (STOCK-RAPPROCHEMENT, A7).
// Cette couche ne calcule RIEN : `carte.nombre` et `carte.produits` viennent du moteur (nexus-reappro-stock-v1.js) ; le nombre affiché est `carte.nombre`.
// Ne sont faits ici que l'affichage : au plus 10 lignes visibles, et, quand le moteur annonce plus de 10 produits, une recherche et un tri.
// Aucun mot en dur : les phrases viennent de NexusVocab.stockRapprochement.liste (nexus-vocabulaire.js). Aucune couleur en dur, aucun emoji.
(function (global) {
  'use strict';
  const LIGNES_VISIBLES = 10;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  // état : { recherche: string, tri: 'article' | 'categorie' } ; V : NexusVocab.stockRapprochement.liste
  function lignesVisibles(carte, etat, V) {
    let l = (carte.produits || []).slice();
    const q = norm((etat && etat.recherche) || '').trim();
    if (q) l = l.filter(p => norm(p.article).includes(q) || norm(p.categorie).includes(q));
    const cle = etat && etat.tri === 'categorie' ? 'categorie' : 'article';
    l.sort((a, b) => String(a[cle] || '').localeCompare(String(b[cle] || ''), 'fr') || String(a.article || '').localeCompare(String(b.article || ''), 'fr'));
    return l.slice(0, LIGNES_VISIBLES);
  }

  function html(carte, etat, V) {
    V = V || (global.NexusVocab && global.NexusVocab.stockRapprochement && global.NexusVocab.stockRapprochement.liste);
    if (!carte || !V || !(carte.nombre > 0)) return '';
    const vis = lignesVisibles(carte, etat || {}, V);
    const plus = carte.nombre > LIGNES_VISIBLES;
    const outils = plus
      ? '<div class="rcl-outils"><input type="search" class="rcl-recherche" aria-label="' + esc(V.rechercher) + '" placeholder="' + esc(V.rechercher) + '" value="' + esc((etat && etat.recherche) || '') + '">' +
        '<label class="rcl-tri">' + esc(V.trierPar) + ' <select class="rcl-tri-choix"><option value="article"' + (etat && etat.tri === 'categorie' ? '' : ' selected') + '>' + esc(V.parArticle) + '</option><option value="categorie"' + (etat && etat.tri === 'categorie' ? ' selected' : '') + '>' + esc(V.parCategorie) + '</option></select></label></div>'
      : '';
    const lignes = vis.length
      ? vis.map(p => '<li class="rcl-ligne"><span class="rcl-article">' + esc(p.article) + '</span><span class="rcl-categorie">' + esc(p.categorie || V.sansCategorie) + '</span></li>').join('')
      : '<li class="rcl-vide">' + esc(V.aucun) + '</li>';
    const pied = plus ? '<p class="rcl-pied">' + esc(V.premiers(LIGNES_VISIBLES, carte.nombre)) + '</p>' : '';
    return '<section class="rcl" aria-label="' + esc(V.titre) + '">' + outils + '<ul class="rcl-liste">' + lignes + '</ul>' + pied + '</section>';
  }

  // Câblage : la recherche et le tri redessinent la liste ; aucun autre état.
  function brancher(racine, carte, V) {
    const etat = { recherche: '', tri: 'article' };
    const dessiner = () => { racine.innerHTML = html(carte, etat, V); const r = racine.querySelector('.rcl-recherche'), t = racine.querySelector('.rcl-tri-choix');
      if (r) { r.addEventListener('input', () => { etat.recherche = r.value; const pos = r.selectionStart; dessiner(); const n = racine.querySelector('.rcl-recherche'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }); }
      if (t) t.addEventListener('change', () => { etat.tri = t.value; dessiner(); }); };
    dessiner();
  }

  const api = { LIGNES_VISIBLES, lignesVisibles, html, brancher };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.NexusReapproCarteListe = api;
})(typeof window !== 'undefined' ? window : globalThis);
