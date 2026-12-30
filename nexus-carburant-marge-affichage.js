'use strict';
// MARGE-STOCK-CARBURANT (lot 2, code) : rendu HTML de la rubrique « Marge et stock carburant » (chaînes de caractères, aucun accès à la base).
// Entrée : le résultat de NexusCarburantMarge.analyserMarge. Le module ne calcule aucune marge : il arrondit UNE fois à l'affichage
// (arrondirEuros du noyau), écrit le signe, et écrit la mention « estimée » (chiffre féminin) ou « estimé » (chiffre masculin) À CÔTÉ de chaque chiffre estimé.
// Règles de la fiche : section 2.2 (signe écrit, zéro sans signe, aucun mot interdit par la fiche, 14 ct/L = référence) et 3.1 (un coût estimé n'est jamais une marge confirmée).
(function (global) {
  const MOINS = '\u2212';
  const F = () => global.NexusFormats;
  const MG = () => global.NexusCarburantMarge;

  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // Euros affichés : arrondi UNE fois (euro entier, demi vers l'extérieur de zéro), à partir de la fraction exacte du noyau.
  function eurosEntiers(fr) { return Number(MG().arrondirEuros(fr)); }
  function eurosTexte(fr) { const n = eurosEntiers(fr); return (n < 0 ? MOINS : '') + F().nombre(Math.abs(n), 0) + '\u00a0\u20ac'; }
  function eurosSignes(fr) { const n = eurosEntiers(fr); if (n === 0) return '0\u00a0\u20ac'; return (n < 0 ? MOINS : '+') + F().nombre(Math.abs(n), 0) + '\u00a0\u20ac'; }
  function litresTexte(v) { return F().nombre(Number(v), 0) + '\u00a0L'; }
  function ctTexte(ct) { return ct == null ? '' : (ct < 0 ? MOINS : '') + F().nombre(Math.abs(ct), 2) + '\u00a0ct/L'; }
  function classeSigne(n) { return n > 0 ? 'marge-pos' : (n < 0 ? 'marge-neg' : 'marge-nul'); }

  // La mention d'état. `genre` : 'f' (estimée) ou 'm' (estimé). Écrite en toutes lettres : le contour ambre n'est que décoratif.
  function mention(estime, genre) {
    if (!estime) return '';
    return ' <span class="marge-mention" data-etat="estime">' + (genre === 'm' ? 'estimé' : 'estimée') + '</span>';
  }

  const BULLES = {
    vente: 'Effet du prix de vente sur la marge, en euros',
    achat: 'Effet du coût d\'achat sur la marge, en euros',
    volume: 'Effet des litres vendus en plus ou en moins, en euros',
  };
  function enteteAide(cle, libelle) {
    return '<th scope="col" class="marge-col-num"><button type="button" class="marge-aide" data-marge-aide="' + cle + '" aria-expanded="false" aria-describedby="marge-bulle-' + cle + '">' + libelle
      + '<span class="marge-aide-i" aria-hidden="true">i</span></button><span role="tooltip" id="marge-bulle-' + cle + '" class="marge-bulle" hidden>' + esc(BULLES[cle]) + '</span></th>';
  }

  const TXT_ESTIMEE = 'Estimée : une partie du coût d\'achat n\'est pas encore connue avec certitude (livraison pendant le quart, livraison sans coût ou coût non revalorisé).';
  const LIBELLES_CAS = {
    livraison_dans_le_quart: 'livraison reçue pendant le quart de la vente (ordre inconnu)',
    livraison_sans_cout: 'livraison sans coût : coût moyen d\'avant repris',
    cout_non_revalorise: 'coût non revalorisé (tarif d\'un mois antérieur repris)',
    stock_initial_sans_cout: 'stock d\'avant la première livraison coûtée',
    cout_repli_reference_fournisseur: 'coût estimé : prix de référence du fournisseur, faute de prix facturé enregistré',
    prix_retrouve_non_confirme: 'prix de vente retrouvé des quarts, pas encore confirmé',
  };
  const LIBELLES_MOTIFS = { quart_manquant: 'quart manquant', litrage_non_renseigne: 'litrage non renseigné', suspicion_duplication: 'quarts identiques (suspicion de doublon)', prix_vente_absent: 'prix de vente absent' };
  const TYPES = [['mois', 'Mois'], ['3m', '3 mois'], ['6m', '6 mois'], ['12m', '12 mois'], ['annee', 'Année civile']];

  function barrePeriodes(typeActif) {
    return '<div class="marge-periodes" role="group" aria-label="Période de la marge">' + TYPES.map(t =>
      '<button type="button" class="periode-btn marge-periode' + (t[0] === typeActif ? ' actif' : '') + '" data-marge-periode="' + t[0] + '" aria-pressed="' + (t[0] === typeActif ? 'true' : 'false') + '">' + t[1] + '</button>').join('') + '</div>';
  }

  function texteMotifs(motifs) {
    const k = Object.keys(motifs || {});
    return k.map(m => motifs[m] + '\u00a0' + (LIBELLES_MOTIFS[m] || m)).join(', ');
  }

  function phraseEcartes(r) {
    return r.ecartes.map(e => {
      if (e.motif === 'aucun_cout') return esc(e.nom) + ' : aucun coût d\'achat connu, écarté du total';
      return esc(e.nom) + ' : ' + e.jours + '\u00a0jour' + (e.jours > 1 ? 's' : '') + ' incomplet' + (e.jours > 1 ? 's' : '') + ' (' + esc(texteMotifs(e.motifs)) + '), écarté du total';
    });
  }

  function carteMarge(r) {
    const A = r.analyse, M = MG(), E = A.etats;
    const marge = eurosEntiers(A.margePer);
    const lignes = r.dansTotal.map(c => {
      const p = A.parCarburant[c], V = Number(p.per.V);
      const ct = V > 0 ? p.per.marge.euros() * 100 / V : null;
      return '<tr><th scope="row" class="marge-nom">' + esc(M.NOM_CARBURANT[c]) + '</th><td class="marge-col-num">' + (V > 0 ? litresTexte(V) : '0\u00a0L')
        + '</td><td class="marge-col-num">' + (ct == null ? 'sans vente' : ctTexte(ct) + mention(p.per.estimee, 'f')) + '</td><td class="marge-col-num">'
        + (V > 0 ? eurosTexte(p.per.marge) + mention(p.per.estimee, 'f') : '0\u00a0\u20ac') + '</td></tr>';
    }).join('');
    const ecartRef = eurosEntiers(A.ecartReference);
    const couv = E.litresTotal > 0n ? 'Part confirmée : ' + litresTexte(E.litresConfirmes) + ' sur ' + litresTexte(E.litresTotal) + ' (' + F().nombre(Number(E.litresConfirmes) / Number(E.litresTotal) * 100, 1) + '\u00a0%)' : '';
    return '<section class="marge-carte" aria-labelledby="marge-t-marge"><h3 id="marge-t-marge" class="marge-carte-titre">Marge brute sur les ventes</h3>'
      + '<div class="marge-gros ' + classeSigne(marge) + '">' + eurosTexte(A.margePer) + mention(E.totalEstime, 'f') + '</div>'
      + (A.litresPer > 0n ? '<div class="marge-ligne">' + ctTexte(A.ctParLitre) + mention(E.ctEstime, 'f') + '</div>' : '')
      + '<div class="marge-ligne">' + litresTexte(A.litresPer) + ' vendus</div>'
      + (A.litresPer > 0n ? '<div class="marge-ligne marge-ecart ' + (ecartRef === 0 ? 'marge-nul' : 'marge-ambre') + '">' + eurosSignes(A.ecartReference) + ' par rapport à 14\u00a0ct/L' + mention(E.ecartReferenceEstime, 'm') + '</div>' : '')
      + (E.totalEstime ? '<div class="marge-ligne marge-couverture">' + esc(couv) + '</div>' : '')
      + '<table class="marge-table"><thead><tr><th scope="col">Carburant</th><th scope="col" class="marge-col-num">Ventes</th><th scope="col" class="marge-col-num">Marge/L</th><th scope="col" class="marge-col-num">Marge</th></tr></thead><tbody>' + lignes + '</tbody></table>'
      + '</section>';
  }

  function carteVariation(r, dates) {
    const A = r.analyse, M = MG(), E = A.etats;
    if (!r.comparable) {
      const motifs = r.motifsComparaison.map(m => esc(m.nom) + ' : ' + m.jours + '\u00a0jour' + (m.jours > 1 ? 's' : '') + ' de la référence sans donnée complète (' + esc(texteMotifs(m.motifs)) + ')');
      return '<section class="marge-carte" aria-labelledby="marge-t-var"><h3 id="marge-t-var" class="marge-carte-titre">Variation de la marge</h3>'
        + '<div class="marge-gros marge-nul" data-etat="indisponible">Comparaison indisponible</div>'
        + (motifs.length ? '<ul class="marge-liste">' + motifs.map(x => '<li>' + x + '</li>').join('') + '</ul>' : '<div class="marge-ligne">Aucune période de référence exploitable.</div>') + '</section>';
    }
    const v = eurosEntiers(A.variation);
    const lignes = r.dansTotal.map(c => {
      const p = A.parCarburant[c];
      if (!p.effets) {
        const txt = p.statut === 'sans_vente' ? 'sans vente' : (p.statut === 'sans_vente_reference' ? 'sans vente en référence : variation ' + eurosSignes(p.variation) : 'sans vente sur la période : variation ' + eurosSignes(p.variation));
        return '<tr><th scope="row" class="marge-nom">' + esc(M.NOM_CARBURANT[c]) + '</th><td class="marge-col-num marge-sans-comparaison" colspan="3">' + esc(txt) + mention(p.variationEstimee, 'm') + '</td></tr>';
      }
      const cel = (k) => '<td class="marge-col-num ' + classeSigne(eurosEntiers(p.effets[k])) + '">' + eurosSignes(p.effets[k]) + mention(p.effetsEstimes[k], 'm') + '</td>';
      return '<tr><th scope="row" class="marge-nom">' + esc(M.NOM_CARBURANT[c]) + '</th>' + cel('vente') + cel('achat') + cel('volume') + '</tr>';
    }).join('');
    return '<section class="marge-carte" aria-labelledby="marge-t-var"><h3 id="marge-t-var" class="marge-carte-titre">Variation de la marge</h3>'
      + '<div class="marge-gros ' + classeSigne(v) + '">' + eurosSignes(A.variation) + mention(E.variationEstimee, 'm') + '</div>'
      + '<div class="marge-ligne">' + esc(dates.reference) + ' : ' + eurosTexte(A.margeRef) + mention(E.referenceEstimee, 'f') + '</div>'
      + '<table class="marge-table"><thead><tr><th scope="col">Carburant</th>' + enteteAide('vente', 'Vente') + enteteAide('achat', 'Achat') + enteteAide('volume', 'Volume') + '</tr></thead><tbody>' + lignes + '</tbody></table>'
      + '</section>';
  }

  // Détail : écart d'arrondi (écrit seulement s'il n'est pas nul), cas d'estimation, exclusions.
  function detail(r) {
    const A = r.analyse, M = MG(), parts = [];
    const lignesM = {}; r.dansTotal.forEach(c => { lignesM[c] = A.parCarburant[c].per.marge; });
    const dM = M.detailArrondi(lignesM, A.margePer), eM = M.libelleEcartArrondi(dM.ecartArrondi);
    if (eM) parts.push('<li>' + esc('Marge : ' + eM) + '</li>');
    if (r.comparable) {
      const lignesV = {}; r.dansTotal.forEach(c => { const p = A.parCarburant[c]; if (p.effets) { lignesV[c + '_v'] = p.effets.vente; lignesV[c + '_a'] = p.effets.achat; lignesV[c + '_o'] = p.effets.volume; } else lignesV[c] = p.variation; });
      const dV = M.detailArrondi(lignesV, A.variation), eV = M.libelleEcartArrondi(dV.ecartArrondi);
      if (eV) parts.push('<li>' + esc('Variation : ' + eV) + '</li>');
    }
    r.dansTotal.concat(r.ecartes.map(e => e.cle).filter(c => r.parCarburant[c] && r.parCarburant[c].disponible)).forEach(c => {
      const info = r.parCarburant[c];
      Object.keys(info.litresParCas).forEach(cas => parts.push('<li>' + esc(M.NOM_CARBURANT[c] + ' : ' + litresTexte(info.litresParCas[cas]) + ', ' + (LIBELLES_CAS[cas] || cas)) + '</li>'));
      if (info.livraisonsSansCout) parts.push('<li>' + esc(M.NOM_CARBURANT[c] + ' : ' + info.livraisonsSansCout + ' livraison' + (info.livraisonsSansCout > 1 ? 's' : '') + ' sans coût') + '</li>');
    });
    // Prix de vente retrouvés des quarts : proposés, jamais écrits ; le gérant les confirme dans un lot séparé (écriture par le chemin de #788).
    const mois = Object.keys(r.retrouves || {}).filter(m => r.dansTotal.concat(r.ecartes.map(e => e.cle)).some(c => r.parCarburant[c] && r.parCarburant[c].litresParCas && r.parCarburant[c].litresParCas.prix_retrouve_non_confirme > 0));
    mois.forEach(m => { const p = r.retrouves[m]; parts.push('<li>' + esc('Prix de vente retrouvé des quarts de ' + m.slice(5) + '/' + m.slice(0, 4) + ' (à confirmer, rien n\'est enregistré) : GO ' + F().nombre(p.go / 1000, 3) + '\u00a0\u20ac/L, SP95 ' + F().nombre(p.sp95 / 1000, 3) + '\u00a0\u20ac/L') + '</li>'); });
    phraseEcartes(r).forEach(x => parts.push('<li>' + x + '</li>'));
    if (!parts.length) return '';
    return '<details class="marge-detail"><summary class="marge-lien">Détail des marges \u203a</summary><ul class="marge-liste">' + parts.join('') + '</ul></details>';
  }

  const AIDE_BASE = 'Prix sans taxe : la marge est la différence entre le prix de vente et le coût d\'achat, avant remises fournisseur.';

  // etat : { type, chargement, erreur, resultat, aujourdhui }
  function rendre(etat) {
    const M = MG();
    const barre = barrePeriodes(etat.type);
    if (etat.chargement) return barre + '<div class="loading marge-etat" data-etat="chargement">Chargement…</div>';
    if (etat.erreur) return barre + '<div class="controle-vide marge-etat" data-etat="erreur">Marge indisponible : ' + esc(etat.erreur) + '</div>';
    const r = etat.resultat;
    const f = r.fenetre;
    const dates = { periode: M.libelleDates(f.debut, f.fin), reference: M.libelleDates(f.refDebut, f.refFin) };
    let html = barre + '<div class="marge-dates">' + esc(dates.periode.replace(/^du /, '').replace(/^./, c => c.toUpperCase())) + '</div>';
    if (f.plafonnee) html += '<div class="marge-note">Référence plafonnée : ' + esc(dates.reference) + ' (le mois de référence est plus court).</div>';
    if (!r.analyse) {
      const raisons = r.ecartes.length ? phraseEcartes(r) : ['aucune vente exploitable sur la période'];
      return html + '<div class="controle-vide marge-etat" data-etat="indisponible">Marge indisponible</div><ul class="marge-liste">' + raisons.map(x => '<li>' + x + '</li>').join('') + '</ul>';
    }
    html += '<div class="marge-cartes">' + carteMarge(r) + carteVariation(r, dates) + '</div>';
    if (r.analyse.etats.totalEstime || r.analyse.etats.variationEstimee) html += '<div class="marge-note" data-etat="aide-estimee">' + esc(TXT_ESTIMEE) + '</div>';
    html += detail(r);
    html += '<div class="marge-note">' + esc(AIDE_BASE) + '</div>';
    if (etat.avertissement) html += '<div class="marge-note marge-avertissement">' + esc(etat.avertissement) + '</div>';
    return html;
  }

  // Aide des colonnes : survol, focus clavier, toucher (bascule aria-expanded), Échap ferme. Les écouteurs sont posés sur la racine (délégation).
  function brancher(racine) {
    const ouvrir = (btn, oui) => { const b = racine.querySelector('#' + btn.getAttribute('aria-describedby')); if (!b) return; b.hidden = !oui; btn.setAttribute('aria-expanded', oui ? 'true' : 'false'); };
    const fermerTout = () => racine.querySelectorAll('[data-marge-aide]').forEach(b => ouvrir(b, false));
    // Le toucher (et la souris) émet d'abord un survol puis un clic : le clic ÉPINGLE l'aide ouverte ; un second clic l'épingle fermée.
    racine.addEventListener('click', (e) => { const b = e.target.closest('[data-marge-aide]'); if (!b) return; const epingle = b.getAttribute('data-ancre') === '1'; fermerTout(); racine.querySelectorAll('[data-marge-aide]').forEach(x => x.removeAttribute('data-ancre')); if (!epingle) { b.setAttribute('data-ancre', '1'); ouvrir(b, true); } });
    racine.addEventListener('mouseover', (e) => { const b = e.target.closest('[data-marge-aide]'); if (b) ouvrir(b, true); });
    racine.addEventListener('mouseout', (e) => { const b = e.target.closest('[data-marge-aide]'); if (b && b.getAttribute('data-ancre') !== '1') ouvrir(b, false); });
    racine.addEventListener('focusin', (e) => { const b = e.target.closest('[data-marge-aide]'); if (b) ouvrir(b, true); });
    racine.addEventListener('focusout', (e) => { const b = e.target.closest('[data-marge-aide]'); if (b) ouvrir(b, false); });
    racine.addEventListener('keydown', (e) => { if (e.key === 'Escape') { fermerTout(); racine.querySelectorAll('[data-marge-aide]').forEach(x => x.removeAttribute('data-ancre')); } });
  }

  const API = { rendre, brancher, mention, eurosTexte, eurosSignes, litresTexte, ctTexte, barrePeriodes, TXT_ESTIMEE, AIDE_BASE, BULLES, TYPES };
  global.NexusCarburantMargeAffichage = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
