'use strict';
// MARGE-STOCK-CARBURANT (lot 2, code) : rendu HTML de la rubrique « Marge et stock carburant » (chaînes de caractères, aucun accès à la base).
// Entrée : le résultat de NexusCarburantMarge.analyserMarge. Le module ne calcule aucune marge : il arrondit UNE fois à l'affichage
// (arrondirEuros du noyau), écrit le signe, et écrit l'état « estimée » / « confirmée » (chiffre féminin) ou « estimé » / « confirmé » (masculin) à côté de chaque chiffre DANS LE DÉTAIL.
// Règles de la fiche : section 2.2 (signe écrit, zéro sans signe, aucun mot interdit par la fiche, 14 ct/L = référence) et 3.1 (un coût estimé n'est jamais une marge confirmée),
// avec l'exception décidée par le gérant le 30/12/2026 à 19 h 58, limitée à cette carte : au premier niveau UNE seule note d'aide, les états par chiffre dans le détail.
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
  // Marge au litre dans le tableau : UNE décimale (maquette : « 14,4 ct »). Le total garde ses deux décimales (ctTexte).
  function ctCourt(ct) { return ct == null ? '' : (ct < 0 ? MOINS : '') + F().nombre(Math.abs(ct), 1) + '\u00a0ct'; }
  // Pastille d'identité du carburant : jetons existants de la page (--carb-id-go, --carb-id-sp95, --carb-id-gnr). Décorative : le nom est écrit.
  const puce = (c) => '<span class="marge-puce" data-carb="' + esc(c) + '" aria-hidden="true"></span>';
  const cellNom = (c, nom) => '<th scope="row" class="marge-nom">' + puce(c) + esc(nom) + '</th>';
  function classeSigne(n) { return n > 0 ? 'marge-pos' : (n < 0 ? 'marge-neg' : 'marge-nul'); }

  // Décision du gérant (30/12, 19:58, exception à la règle 3.1 limitée à cette carte) : AUCUNE pastille « estimé(e) » au premier niveau ; l'état de chaque chiffre est écrit dans « Détail des marges »
  // et « Expliquer l'écart » (etatMontant). Le premier niveau ne porte, quand une part est estimée, que UNE note d'aide (TXT_ESTIMEE).

  const BULLES = {
    vente: 'Effet du prix de vente sur la marge, en euros',
    achat: 'Effet du coût d\'achat sur la marge, en euros',
    volume: 'Effet des litres vendus en plus ou en moins, en euros',
  };
  function enteteAide(cle, libelle) {
    return '<th scope="col" class="marge-col-num"><button type="button" class="marge-aide" data-marge-aide="' + cle + '" aria-expanded="false" aria-describedby="marge-bulle-' + cle + '">' + libelle
      + '<span class="marge-aide-i" aria-hidden="true">i</span></button><span role="tooltip" id="marge-bulle-' + cle + '" class="marge-bulle" hidden>' + esc(BULLES[cle]) + '</span></th>';
  }

  const TXT_ESTIMEE = 'Une part est estimée (coût d\'achat ou prix de vente pas encore connu avec certitude) : l\'état de chaque chiffre est indiqué dans « Détail des marges » et « Expliquer l\'écart ».';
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
      return '<tr>' + cellNom(c, M.NOM_CARBURANT[c]) + '<td class="marge-col-num">' + (V > 0 ? litresTexte(V) : '0\u00a0L')
        + '</td><td class="marge-col-num">' + (ct == null ? 'sans vente' : ctCourt(ct)) + '</td><td class="marge-col-num">'
        + (V > 0 ? eurosTexte(p.per.marge) : '0\u00a0\u20ac') + '</td></tr>';
    }).join('');
    const ecartRef = eurosEntiers(A.ecartReference);
    const couv = E.litresTotal > 0n ? 'Part confirmée : ' + litresTexte(E.litresConfirmes) + ' sur ' + litresTexte(E.litresTotal) + ' (' + F().nombre(Number(E.litresConfirmes) / Number(E.litresTotal) * 100, 1) + '\u00a0%)' : '';
    return '<section class="marge-carte" aria-labelledby="marge-t-marge"><div class="marge-tete"><h3 id="marge-t-marge" class="marge-carte-titre">Marge brute sur les ventes</h3>'
      + '<div class="marge-ligne-gros"><div class="marge-gros ' + (marge > 0 ? 'marge-nul' : classeSigne(marge)) + '">' + eurosTexte(A.margePer) + '</div>'
      + (A.litresPer > 0n ? '<div class="marge-ct">' + ctTexte(A.ctParLitre) + '</div>' : '') + '</div>'
      + '<div class="marge-ligne-bas"><div class="marge-ligne">' + litresTexte(A.litresPer) + ' vendus</div>'
      + (A.litresPer > 0n ? '<div class="marge-ligne marge-ecart ' + (ecartRef === 0 ? 'marge-nul' : 'marge-ambre') + '">' + eurosSignes(A.ecartReference) + ' par rapport à 14\u00a0ct/L' + '</div>' : '') + '</div>'
      + '</div>'
      + '<table class="marge-table"><thead><tr><th scope="col">Carburant</th><th scope="col" class="marge-col-num">Ventes</th><th scope="col" class="marge-col-num">Marge/L</th><th scope="col" class="marge-col-num">Marge</th></tr></thead><tbody>' + lignes + '</tbody></table>'
      + '<div class="marge-pied-carte">' + detailMarge(r, couv) + '</div>'
      + '</section>';
  }

  function carteVariation(r, dates) {
    const A = r.analyse, M = MG(), E = A.etats;
    if (!r.comparable) {
      const motifs = r.motifsComparaison.map(m => esc(m.nom) + ' : ' + m.jours + '\u00a0jour' + (m.jours > 1 ? 's' : '') + ' de la référence sans donnée complète (' + esc(texteMotifs(m.motifs)) + ')');
      return '<section class="marge-carte" aria-labelledby="marge-t-var"><div class="marge-tete"><h3 id="marge-t-var" class="marge-carte-titre">Variation de la marge</h3>'
        + '<div class="marge-gros marge-nul" data-etat="indisponible">Comparaison indisponible</div>'
        + (motifs.length ? '<ul class="marge-liste">' + motifs.map(x => '<li>' + x + '</li>').join('') + '</ul>' : '<div class="marge-ligne">Aucune période de référence exploitable.</div>') + '</div>'
        + '<div class="marge-pied-carte">' + detailVariation(r, dates) + '</div></section>';
    }
    const v = eurosEntiers(A.variation);
    const lignes = r.dansTotal.map(c => {
      const p = A.parCarburant[c];
      if (!p.effets) {
        const txt = p.statut === 'sans_vente' ? 'sans vente' : (p.statut === 'sans_vente_reference' ? 'sans vente en référence : variation ' + eurosSignes(p.variation) : 'sans vente sur la période : variation ' + eurosSignes(p.variation));
        return '<tr>' + cellNom(c, M.NOM_CARBURANT[c]) + '<td class="marge-col-num marge-sans-comparaison" colspan="3">' + esc(txt) + '</td></tr>';
      }
      const cel = (k) => '<td class="marge-col-num ' + classeSigne(eurosEntiers(p.effets[k])) + '">' + eurosSignes(p.effets[k]) + '</td>';
      return '<tr>' + cellNom(c, M.NOM_CARBURANT[c]) + cel('vente') + cel('achat') + cel('volume') + '</tr>';
    }).join('');
    return '<section class="marge-carte" aria-labelledby="marge-t-var"><div class="marge-tete"><h3 id="marge-t-var" class="marge-carte-titre">Variation de la marge</h3>'
      + '<div class="marge-ligne-gros"><div class="marge-gros ' + classeSigne(v) + '">' + eurosSignes(A.variation) + '</div></div>'
      + '<div class="marge-ligne-bas"><div class="marge-ligne">' + esc(dates.reference.replace(/^./, c => c.toUpperCase())) + ' : ' + eurosTexte(A.margeRef) + '</div></div></div>'
      + '<table class="marge-table"><thead><tr><th scope="col">Carburant</th>' + enteteAide('vente', 'Vente') + enteteAide('achat', 'Achat') + enteteAide('volume', 'Volume') + '</tr></thead><tbody>' + lignes + '</tbody></table>'
      + '<div class="marge-pied-carte">' + detailVariation(r, dates) + '</div>'
      + '</section>';
  }

  // Détail de chaque carte : un lien dans SA carte, une destination réelle (méthode, écart d'arrondi, couverture, exclusions).
  const lienDetail = (libelle, parts, apres) => '<details class="marge-detail"><summary class="marge-lien">' + libelle + ' \u203a</summary><ul class="marge-liste">' + parts.join('') + '</ul>' + (apres || '') + '</details>';
  const METHODE_MARGE = '<li>' + esc('Méthode : la marge est le prix de vente moins le coût moyen du stock, multiplié par les litres vendus, calculée quart par quart puis additionnée.') + '</li>';

  function detailMarge(r, couv) {
    const A = r.analyse, M = MG(), parts = [];
    parts.push(METHODE_MARGE);
    const lignesM = {}; r.dansTotal.forEach(c => { lignesM[c] = A.parCarburant[c].per.marge; });
    const dM = M.detailArrondi(lignesM, A.margePer), eM = M.libelleEcartArrondi(dM.ecartArrondi);
    const E = A.etats;
    // ÉTAT DE CHAQUE CHIFFRE (décision du gérant, 30/12 19:58) : les mentions estimé / confirmé ne sont plus au premier niveau, elles vivent ICI.
    parts.push('<li>Marge brute : ' + eurosTexte(A.margePer) + etatMontant(E.totalEstime, 'f') + (A.litresPer > 0n ? ' \u00b7 ' + ctTexte(A.ctParLitre) + etatMontant(E.ctEstime, 'f') + ' \u00b7 ' + eurosSignes(A.ecartReference) + ' par rapport à 14\u00a0ct/L' + etatMontant(E.ecartReferenceEstime, 'm') : '') + '</li>');
    if (eM) parts.push('<li>' + esc('Marge : ' + eM) + '</li>');
    if (couv) parts.push('<li>' + esc('Couverture : ' + couv.replace(/^Part confirmée : /, '') + ' avec un coût confirmé') + '</li>');
    r.dansTotal.concat(r.ecartes.map(e => e.cle).filter(c => r.parCarburant[c] && r.parCarburant[c].disponible)).forEach(c => {
      const info = r.parCarburant[c];
      Object.keys(info.litresParCas).forEach(cas => parts.push('<li>' + esc(M.NOM_CARBURANT[c] + ' : ' + litresTexte(info.litresParCas[cas]) + ', ' + (LIBELLES_CAS[cas] || cas)) + '</li>'));
      if (info.livraisonsSansCout) parts.push('<li>' + esc(M.NOM_CARBURANT[c] + ' : ' + info.livraisonsSansCout + ' livraison' + (info.livraisonsSansCout > 1 ? 's' : '') + ' sans coût') + '</li>');
    });
    // Prix de vente retrouvés des quarts : proposés, jamais écrits ; le gérant les confirme dans un lot séparé (écriture par le chemin de #788).
    const mois = Object.keys(r.retrouves || {}).filter(m => r.dansTotal.concat(r.ecartes.map(e => e.cle)).some(c => r.parCarburant[c] && r.parCarburant[c].litresParCas && r.parCarburant[c].litresParCas.prix_retrouve_non_confirme > 0));
    mois.forEach(m => { const p = r.retrouves[m]; parts.push('<li>' + esc('Prix de vente retrouvé des quarts de ' + m.slice(5) + '/' + m.slice(0, 4) + ' (à confirmer, rien n\'est enregistré) : GO ' + F().nombre(p.go / M.UNITE, 3) + '\u00a0\u20ac/L, SP95 ' + F().nombre(p.sp95 / M.UNITE, 3) + '\u00a0\u20ac/L') + '</li>'); });
    phraseEcartes(r).forEach(x => parts.push('<li>' + x + '</li>'));
    return lienDetail('Détail des marges', parts, sectionCarburants(r));
  }

  function detailVariation(r, dates) {
    const A = r.analyse, M = MG(), parts = [];
    parts.push('<li>' + esc('Méthode : la variation est la marge de la période moins celle de la période de référence (' + dates.reference + '), répartie en trois effets : Vente (prix de vente), Achat (coût d\'achat) et Volume (litres vendus).') + '</li>');
    if (r.comparable) {
      const lignesV = {}; r.dansTotal.forEach(c => { const p = A.parCarburant[c]; if (p.effets) { lignesV[c + '_v'] = p.effets.vente; lignesV[c + '_a'] = p.effets.achat; lignesV[c + '_o'] = p.effets.volume; } else lignesV[c] = p.variation; });
      const dV = M.detailArrondi(lignesV, A.variation), eV = M.libelleEcartArrondi(dV.ecartArrondi);
      if (eV) parts.push('<li>' + esc('Variation : ' + eV) + '</li>');
      const E = A.etats;
      parts.push('<li>Variation : ' + eurosSignes(A.variation) + etatMontant(E.variationEstimee, 'm') + ' \u00b7 ' + esc(dates.reference) + ' : ' + eurosTexte(A.margeRef) + etatMontant(E.referenceEstimee, 'f') + '</li>');
      r.dansTotal.forEach(c => {
        const p = A.parCarburant[c];
        if (p.effets) parts.push('<li>' + esc(M.NOM_CARBURANT[c]) + ' : Vente ' + eurosSignes(p.effets.vente) + etatMontant(p.effetsEstimes.vente, 'm') + ', Achat ' + eurosSignes(p.effets.achat) + etatMontant(p.effetsEstimes.achat, 'm') + ', Volume ' + eurosSignes(p.effets.volume) + etatMontant(p.effetsEstimes.volume, 'm') + '</li>');
        else parts.push('<li>' + esc(M.NOM_CARBURANT[c]) + ' : variation ' + eurosSignes(p.variation) + etatMontant(p.variationEstimee, 'm') + '</li>');
      });
      parts.push('<li>' + esc(A.etats.referenceEstimee ? 'Couverture : la période de référence repose en partie sur un coût estimé.' : 'Couverture : la période de référence repose sur des coûts confirmés.') + '</li>');
    } else {
      parts.push('<li>' + esc('Couverture : la période de référence n\'a pas toutes ses données, la comparaison n\'est pas calculée.') + '</li>');
    }
    return lienDetail('Expliquer l\'écart', parts);
  }

  // ---------- MARGE-DETAIL : motif réel du total indisponible, détail par carburant toujours accessible ----------
  const MOTIFS_JOUR = { quart_manquant: 'audit absent', litrage_non_renseigne: 'litrages non saisis', suspicion_duplication: 'quarts identiques (doublon possible)' };
  const NOMS_MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const jjmm = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7);
  const nomsEt = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1]);

  // La ligne de motif, sous « Marge indisponible » : un fragment par groupe de carburants au même motif, tiré de `ecartes` (jamais un texte fixe).
  function ligneMotifs(r) {
    if (!r.ecartes.length) return 'aucune vente exploitable sur la période';
    const groupes = [];
    r.ecartes.forEach(e => {
      let txt;
      if (e.motif === 'aucun_cout') txt = 'coût du stock inconnu';
      else if (e.jours > 0) txt = e.jours + '\u00a0jour' + (e.jours > 1 ? 's' : '') + ' à compléter';
      else txt = 'prix de vente absent';
      const g = groupes.find(x => x.txt === txt);
      if (g) g.noms.push(e.nom); else groupes.push({ txt, noms: [e.nom] });
    });
    return groupes.map(g => nomsEt(g.noms) + ' : ' + g.txt).join(' \u00b7 ');
  }

  // « estimée » ou « confirmée » écrit à côté de CHAQUE montant du détail (genre : 'f' pour la marge, 'm' pour le ct/L « estimé »).
  function etatMontant(estimee, genre) {
    return ' <span class="marge-mention' + (estimee ? '' : ' marge-confirme') + '" data-etat="' + (estimee ? 'estime' : 'confirme') + '">' + (estimee ? ['estimée', 'estimé'] : ['confirmée', 'confirmé'])[genre === 'm' ? 1 : 0] + '</span>';
  }

  function blocCarburant(r, c) {
    const M = MG(), info = r.parCarburant[c], nom = M.NOM_CARBURANT[c];
    const sig = (r.signaux || []).filter(x => x.cle === c);
    const annees = new Set((info.moisSansPrix || []).map(x => x.mois.slice(0, 4)));
    const moisTxt = (info.moisSansPrix || []).map(x => NOMS_MOIS[Number(x.mois.slice(5, 7)) - 1] + (annees.size > 1 ? ' ' + x.mois.slice(0, 4) : ''));
    const verifier = (moisTxt.length ? [moisTxt.join(', ') + ' : prix de vente non retrouvé (prix du mois à renseigner)'] : []).concat(info.joursEcartes.map(j => jjmm(j.date) + ' \u00b7 quart' + (j.quarts.length > 1 ? 's ' : ' ') + j.quarts.join(', ') + ' \u00b7 ' + (MOTIFS_JOUR[j.motif] || j.motif)))
      .concat(sig.map(x => jjmm(x.date) + ' \u00b7 quart ' + x.quart + ' \u00b7 saisi à 0, à vérifier'));
    let h = '<section class="marge-detail-carb" data-carb="' + esc(c) + '"><h4 class="marge-detail-titre">' + puce(c) + esc(nom) + '</h4>';
    if (!info.disponible) {
      h += '<p class="marge-detail-ligne" data-etat="non-calculable">Marge non calculable : coût du stock inconnu.</p>';
      h += '<p class="marge-detail-ligne">' + litresTexte(info.litresVendusPer) + ' vendus sur les jours retenus.</p>';
    } else {
      const v = info.valorise, T = info.jours.per.total, C = T - info.jours.per.exclus, N = info.joursValorises;
      h += '<p class="marge-detail-ligne">' + N + '\u00a0jour' + (N > 1 ? 's' : '') + ' valorisé' + (N > 1 ? 's' : '') + ' sur ' + T + '.'
        + (C !== N ? ' ' + C + '\u00a0jour' + (C > 1 ? 's' : '') + ' complet' + (C > 1 ? 's' : '') + ' sur ' + T + ' (litrages saisis) : le prix de vente manque aux autres.' : '') + '</p>';
      if (v.V > 0n) {
        const ct = v.marge.euros() * 100 / Number(v.V);
        h += '<p class="marge-detail-ligne">Marge sur les ventes valorisées : <strong>' + eurosTexte(v.marge) + '</strong>' + etatMontant(v.estimee, 'f')
          + ' \u00b7 <strong>' + ctTexte(ct) + '</strong>' + etatMontant(v.estimee, 'm') + ' (sur ' + litresTexte(v.V) + ' valorisés, ' + litresTexte(info.litresVendusPer) + ' vendus).</p>';
        if (v.estimee) {
          const causes = [v.coutEstime ? 'coût repris ou estimé' : null, v.prixEstime ? 'prix de vente déduit' : null].filter(Boolean);
          h += '<p class="marge-detail-ligne marge-detail-part">Part estimée : ' + causes.join(' et ') + '. Part confirmée : ' + litresTexte(v.litresConfirmes) + ' sur ' + litresTexte(v.V) + ' valorisés.</p>';
        }
      } else {
        h += '<p class="marge-detail-ligne">Aucune vente valorisée sur la période.</p>';
      }
      const sp = info.jours.per.motifs.prix_vente_absent || 0;   // quarts de la PÉRIODE seulement (le compteur `sansPrix` mêle période et référence)
      if (sp) h += '<p class="marge-detail-ligne">' + sp + '\u00a0quart' + (sp > 1 ? 's' : '') + ' sans prix de vente, non valorisé' + (sp > 1 ? 's' : '') + '.</p>';
    }
    if (verifier.length) h += '<p class="marge-detail-ligne marge-detail-titre-liste">Dates à vérifier :</p><ul class="marge-liste marge-detail-dates">' + verifier.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>';
    return h + '</section>';
  }

  function sectionCarburants(r) {
    const quartNonRenseigne = '<p class="marge-detail-ligne marge-detail-note">Un quart non renseigné reste « non renseigné » : il n\'est jamais compté à zéro. Une vente saisie à zéro reste zéro.</p>';
    const cles = (r.cles || []).filter(c => r.parCarburant && r.parCarburant[c] && r.parCarburant[c].joursEcartes);
    if (!cles.length) return '';
    return '<div class="marge-detail-carburants">' + cles.map(c => blocCarburant(r, c)).join('') + quartNonRenseigne + '</div>';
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
    let html = '<div class="marge-barre">' + barre + '<div class="marge-dates">' + esc(dates.periode.replace(/^du /, '').replace(/^./, c => c.toUpperCase())) + '</div></div>';
    if (f.plafonnee) html += '<div class="marge-note">Référence plafonnée : ' + esc(dates.reference) + ' (le mois de référence est plus court).</div>';
    if (!r.analyse) {
      // Total indisponible : une ligne dit le motif RÉEL par carburant (tiré de `ecartes`), et le détail par carburant reste accessible.
      return html + '<div class="controle-vide marge-etat" data-etat="indisponible">Marge indisponible</div>'
        + '<p class="marge-motif-ligne" data-etat="motif">' + esc(ligneMotifs(r)) + '.</p>'
        + '<div class="marge-pied-carte">' + lienDetail('Détail des marges', [METHODE_MARGE], sectionCarburants(r)) + '</div>';
    }    html += '<div class="marge-cartes">' + carteMarge(r) + carteVariation(r, dates) + '</div>';
    const EE = r.analyse.etats;
    if (EE.totalEstime || EE.variationEstimee || EE.referenceEstimee || EE.ctEstime || EE.ecartReferenceEstime) html += '<div class="marge-note" data-etat="aide-estimee">' + esc(TXT_ESTIMEE) + '</div>';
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

  const API = { rendre, brancher, eurosTexte, eurosSignes, litresTexte, ctTexte, ctCourt, barrePeriodes, TXT_ESTIMEE, AIDE_BASE, BULLES, TYPES };
  global.NexusCarburantMargeAffichage = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
