// Optima : la ligne « n produits à contrôler avant réassort » et son dépli (OPTIMA-CONTROLE-STOCK, fiche #674, incrément 2).
// Cette couche ne calcule RIEN : `nombre` et `produits` viennent du moteur de stock (NexusStock.aControlerAvantReassort), la page les donne tels quels.
// Aucun mot en dur : les phrases viennent de NexusVocabStockControle (nexus-vocabulaire-stock-controle.js). Aucune couleur en dur, aucun emoji.
// Chargé à la demande par la page, seulement quand il y a quelque chose à dire (n > 0 ou erreur de lecture) : à n = 0, ce fichier n'est pas demandé.
// Règle de la maison : on ne réécrit jamais le bloc entre l'appui et le relâchement ; une mise à jour reçue pendant un appui attend le relâchement.
(function (global) {
  'use strict';
  const ID = 'achControleStock';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function creer(opts) {
    const racine = opts.racine, doc = opts.document || global.document;
    const L = () => opts.lexique || global.NexusVocabStockControle;
    const liste = () => opts.liste || global.NexusReapproCarteListe;
    let etat = { nombre: 0, produits: [], erreur: false };   // dernier état reçu du moteur
    let ouvert = false, appui = false, enAttente = false, signature = '';

    const hote = () => doc.getElementById(ID);
    const retirer = () => { const h = hote(); if (h && h.parentNode) h.parentNode.removeChild(h); signature = ''; ouvert = false; };
    const cle = () => etat.erreur ? 'erreur' : (etat.nombre > 0 ? 'n' + etat.nombre + ':' + (etat.produits || []).map(p => p.produit_id).join(',') : '');

    function ligneHtml(v) {
      return '<div class="oc-ligne"><p class="oc-texte" data-controle-ligne="1">' + esc(v.ligne.texte(etat.nombre)) + '</p>'
        + '<button type="button" class="ach-btn oc-voir" data-controle-voir="1" aria-expanded="false" aria-controls="ocDepli">' + esc(v.ligne.voir) + '</button></div>'
        + '<div class="oc-depli" id="ocDepli" role="region" aria-labelledby="ocDepliTitre" hidden></div>';
    }
    function remplirDepli() {
      const v = L(), r = doc.getElementById('ocDepli'); if (!v || !r) return;
      r.innerHTML = '<h3 class="oc-depli-titre" id="ocDepliTitre">' + esc(v.depli.titre) + '</h3><p class="oc-depli-texte">' + esc(v.depli.explication) + '</p><div class="oc-liste" data-controle-liste="1"></div>';
      const l = liste(); if (l && l.brancher) l.brancher(r.querySelector('.oc-liste'), { nombre: etat.nombre, produits: etat.produits }, v.liste);
    }
    function basculer(voulu) {
      const b = doc.querySelector('#' + ID + ' [data-controle-voir]'), r = doc.getElementById('ocDepli'); if (!b || !r) return;
      ouvert = voulu; b.setAttribute('aria-expanded', voulu ? 'true' : 'false');
      if (voulu) { remplirDepli(); r.hidden = false; } else { r.hidden = true; r.innerHTML = ''; }
    }
    function brancher(h) {
      const b = h.querySelector('[data-controle-voir]'); if (!b) return;
      b.addEventListener('pointerdown', () => { appui = true; });
      b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') appui = true; });
      b.addEventListener('keyup', () => { relacher(); });
      b.addEventListener('click', () => { basculer(!ouvert); relacher(); });
      h.addEventListener('keydown', e => { if (e.key === 'Escape' && ouvert) { basculer(false); b.focus(); } });
    }
    function relacher() { appui = false; if (enAttente) { enAttente = false; monter(); } }

    // Pose ou retire le bloc en tête du Simulateur ; ne réécrit rien si l'état affiché est déjà le bon.
    function monter() {
      if (appui) { enAttente = true; return; }
      const v = L(), k = cle(); let h = hote();
      if (!k || !v) { if (h) retirer(); return; }
      if (h && k === signature) return;
      const avait = h && h.contains && doc.activeElement && h.contains(doc.activeElement), rouvrir = ouvert && !etat.erreur;
      if (!h) { h = doc.createElement('div'); h.id = ID; h.setAttribute('data-controle-stock', '1'); const a = racine.querySelector('.ach-sim'); racine.insertBefore(h, a || null); }
      ouvert = false; signature = k;
      if (etat.erreur) h.innerHTML = '<p class="oc-erreur" role="status" data-controle-erreur="1">' + esc(v.erreur) + '</p>';
      else { h.innerHTML = ligneHtml(v); brancher(h); if (rouvrir) basculer(true); }
      if (avait) { const b = h.querySelector('[data-controle-voir]'); if (b) b.focus(); }
    }
    const relache = () => { if (appui) relacher(); };
    // Après le relâchement, pas avant : le clic part juste après pointerup et doit retrouver son bouton.
    doc.addEventListener('pointerup', () => { setTimeout(relache, 0); }); doc.addEventListener('pointercancel', () => { setTimeout(relache, 0); });
    // `mettre` reçoit le résultat du moteur ({ nombre, produits }) ou { erreur: true } ; jamais un calcul de la page.
    function mettre(e) { etat = e && e.erreur ? { nombre: 0, produits: [], erreur: true } : { nombre: (e && e.nombre) || 0, produits: (e && e.produits) || [], erreur: false }; monter(); }
    return { mettre, monter, ouvert: () => ouvert };
  }

  const api = { ID, creer };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.NexusOptimaControleStock = api;
})(typeof window !== 'undefined' ? window : globalThis);
