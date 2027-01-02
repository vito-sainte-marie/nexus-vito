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

  const TXT_ESTIMEE = 'Détail des marges donne la raison des parts estimées.';   // note acceptée (recette de Guardian, point 4) ; « Expliquer l\'écart » reste pour la carte Variation seulement
  const LIBELLES_CAS = {
    livraison_dans_le_quart: 'livraison reçue pendant le quart de la vente (ordre inconnu)',
    livraison_sans_cout: 'prix d\'achat manquant : calcul estimé à partir du coût du stock avant livraison',
    cout_non_revalorise: 'coût non revalorisé (tarif d\'un mois antérieur repris)',
    stock_initial_sans_cout: 'stock d\'avant la première livraison coûtée',
    cout_repli_reference_fournisseur: 'coût estimé : prix de référence du fournisseur, faute de prix facturé enregistré',
    prix_retrouve_non_confirme: 'prix de vente retrouvé des quarts, pas encore confirmé',
  };
  const LIBELLES_MOTIFS = { quart_manquant: 'quart manquant', litrage_non_renseigne: 'litrage non renseigné', suspicion_duplication: 'quarts identiques (suspicion de doublon)', prix_vente_absent: 'prix de vente absent' };
  const TYPES = [['mois', 'Mois'], ['3m', '3 mois'], ['6m', '6 mois'], ['12m', '12 mois'], ['annee', 'Année civile']];

  // LOT 3 (décisions 1, 2, 3 et 5 du gérant, 01/01/2027). UNE constante pour la mention de méthode provisoire : le FIFO est validé pour le GO et le SP95, elle passe à FAUX et la mention disparaît partout (premier niveau et détail).
  // Le mot « provisoire » n'apparaît QUE dans la fonction gardée par cette constante (épreuve de source).
  const METHODE_A_PROVISOIRE = false;
  function mentionProvisoire(r) {
    if (!METHODE_A_PROVISOIRE) return '';
    return (r.dansTotal || []).some(c => c === 'go' || c === 'sp95') ? 'GO et SP95 : méthode de calcul provisoire.' : '';
  }
  const NOMS_MOIS_LONGS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const MOIS_COURTS_AFF = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const liste = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1]);
  const majuscule = (s) => s.replace(/^./, c => c.toUpperCase());
  const jourMois = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7);
  const litresSignes = (n) => (n < 0 ? MOINS : (n > 0 ? '+' : '')) + F().nombre(Math.abs(n), 0) + '\u00a0L';
  const pctSigne = (p) => (p < 0 ? MOINS : (p > 0 ? '+' : '')) + F().nombre(Math.abs(p), 2) + '\u00a0%';
  // Mois non calculables, en toutes lettres ; l'année seulement quand la période en couvre deux.
  function nomsMois(mois, periodeMois) {
    const annees = new Set((periodeMois || mois).map(m => m.slice(0, 4)));
    return mois.map(m => NOMS_MOIS_LONGS[Number(m.slice(5, 7)) - 1] + (annees.size > 1 ? ' ' + m.slice(0, 4) : ''));
  }
  // UNE SEULE source de libellé pour les jours de ventes manquants (carte Marge ET carte Variation) : « quart 2 du 31/12 manquant » (validé) ou « ventes manquantes : 12/12 et 13/12 » (proposé).
  function textesJoursManquants(r) {
    const P = r.partiel; if (!P || !P.jours.length) return '';
    const parDate = {};
    P.jours.forEach(j => { const o = parDate[j.date] = parDate[j.date] || { quarts: new Set(), motifs: new Set() }; j.quarts.forEach(q => o.quarts.add(String(q))); o.motifs.add(j.motif); });
    const dates = Object.keys(parDate).sort();
    if (dates.length === 1 && parDate[dates[0]].motifs.size === 1 && parDate[dates[0]].motifs.has('quart_manquant')) {
      const q = Array.from(parDate[dates[0]].quarts).sort();
      return 'quart' + (q.length > 1 ? 's ' : ' ') + liste(q) + ' du ' + jourMois(dates[0]) + (q.length > 1 ? ' manquants' : ' manquant');   // libellé VALIDÉ pour un quart
    }
    const vus = dates.slice(0, 3).map(jourMois), reste = dates.length - 3;
    return 'ventes manquantes : ' + (reste > 0 ? vus.join(', ') + ' et ' + reste + ' autre' + (reste > 1 ? 's jours' : ' jour') : liste(vus));   // PROPOSÉ (fiche 6)
  }
  // Mention de période PARTIELLE (au-dessus du montant). Valeurs tirées de `r.partiel` (fonction pure), jamais relues dans une phrase.
  function mentionsPartielles(r) {
    const P = r.partiel; if (!P || !P.actif) return [];
    const out = [];
    const nc = P.mois.nonCalculables;
    if (nc.length) {
      const noms = nomsMois(nc.map(x => x.mois), r.moisPer);
      out.push('Marge partielle \u00b7 ' + P.mois.calculables + (P.mois.calculables > 1 ? ' mois' : ' mois') + ' sur ' + P.mois.total + ' \u00b7 ' + majuscule(liste(noms)) + (nc.length > 1 ? ' non calculables' : ' non calculable'));
    }
    const jm = textesJoursManquants(r); if (jm) out.push('Marge partielle \u00b7 ' + jm);
    return out;
  }
  // Lignes de JAUGEAGE à vérifier (validé, décision 2) : « GO · Jaugeage du 1er déc. à vérifier : −300 L (−3,75 %). » ; jamais le mot « perte ».
  function lignesJaugeage(r) {
    const M = MG();
    return (r.jaugeages || []).map(g => {
      const jour = Number(g.date.slice(8, 10)), d = (jour === 1 ? '1er' : String(jour)) + ' ' + MOIS_COURTS_AFF[Number(g.date.slice(5, 7)) - 1];
      const nom = M.NOM_CARBURANT[g.cle];
      if (g.ecartL && typeof g.ecartL === 'object') {   // relevé pris pendant un quart : intervalle, avec les deux pourcentages de la fonction pure (PROPOSÉ, même forme que le libellé validé)
        const p = g.ecartPct && typeof g.ecartPct === 'object' ? g.ecartPct : {}; const pc = (v) => (v == null ? '' : ' (' + pctSigne(v) + ')');
        return nom + ' \u00b7 Jaugeage du ' + d + ' à vérifier : entre ' + litresSignes(g.ecartL.min) + pc(p.min) + ' et ' + litresSignes(g.ecartL.max) + pc(p.max) + '.';
      }
      return nom + ' \u00b7 Jaugeage du ' + d + ' à vérifier : ' + litresSignes(g.ecartL) + (g.ecartPct == null ? '' : ' (' + pctSigne(g.ecartPct) + ')') + '.';
    });
  }
  // Effet des changements de tarif sur la marge (décision 3) : montant signé, ou « Indisponible », jamais 0 € par défaut.
  function texteEffetTarif(r) {
    const e = r.effetTarif;
    // Un carburant sans vente ne change rien ici (il est nommé au détail). Un carburant vendu dont l'effet n'est pas calculable : total « Marge partielle », carburant nommé (libellé PROPOSÉ).
    const partiel = e && e.disponible && e.partiel ? ' \u00b7 Marge partielle : ' + e.nonCalculables.map(x => x.nom).join(', ') + ' non calculable' + (e.nonCalculables.length > 1 ? 's' : '') : '';
    return 'Effet des changements de tarif sur la marge : ' + (e && e.disponible ? eurosSignes(e.marge) + partiel : 'Indisponible');
  }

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
    const mentions = mentionsPartielles(r).map(x => '<div class="marge-mention-partielle" data-etat="partiel">' + esc(x) + '</div>').join('');
    const jaug = lignesJaugeage(r).map(x => '<div class="marge-ligne marge-jaugeage" data-etat="jaugeage">' + esc(x) + '</div>').join('');
    const prov = mentionProvisoire(r);
    return '<section class="marge-carte" aria-labelledby="marge-t-marge"><div class="marge-tete"><h3 id="marge-t-marge" class="marge-carte-titre">Marge brute sur les ventes</h3>' + mentions
      + '<div class="marge-ligne-gros"><div class="marge-gros ' + (marge > 0 ? 'marge-nul' : classeSigne(marge)) + '">' + eurosTexte(A.margePer) + '</div>'
      + (A.litresPer > 0n ? '<div class="marge-ct">' + ctTexte(A.ctParLitre) + '</div>' : '') + '</div>'
      + '<div class="marge-ligne-bas"><div class="marge-ligne">' + litresTexte(A.litresPer) + ' vendus</div>'
      + (A.litresPer > 0n ? '<div class="marge-ligne marge-effet-tarif" data-etat="' + (r.effetTarif && r.effetTarif.disponible ? 'effet-tarif' : 'effet-tarif-indisponible') + '">' + esc(texteEffetTarif(r)) + '</div>' : '') + '</div>'
      + jaug + '</div>'
      + '<table class="marge-table"><thead><tr><th scope="col">Carburant</th><th scope="col" class="marge-col-num">Ventes</th><th scope="col" class="marge-col-num">Marge/L</th><th scope="col" class="marge-col-num">Marge</th></tr></thead><tbody>' + lignes + '</tbody></table>'
      + (A.litresPer > 0n ? '<div class="marge-ligne marge-ecart ' + (ecartRef === 0 ? 'marge-nul' : 'marge-ambre') + '" data-etat="repere-14">' + eurosSignes(A.ecartReference) + ' par rapport à 14\u00a0ct/L</div>' : '')   // repère de gestion, sur sa propre ligne (PROPOSÉ, fiche 3)
      + (prov ? '<div class="marge-note" data-etat="methode-a-confirmer">' + esc(prov) + '</div>' : '')
      + '<div class="marge-pied-carte">' + detailMarge(r, couv) + '</div>'
      + '</section>';
  }

  function carteVariation(r, dates) {
    const A = r.analyse, M = MG(), E = A.etats;
    if (!r.comparable && r.partiel && r.partiel.actif) {
      // Un total PARTIEL n'est jamais comparé à une période complète (décision 5) : aucun montant de variation, la raison est dite (phrases PROPOSÉES, fiche 6).
      const causes = []; const nc = r.partiel.mois.nonCalculables;
      if (nc.length) causes.push(liste(nomsMois(nc.map(x => x.mois), r.moisPer)) + (nc.length > 1 ? ' non calculables' : ' non calculable'));
      if (r.partiel.jours.length) causes.push(textesJoursManquants(r));
      return '<section class="marge-carte" aria-labelledby="marge-t-var"><div class="marge-tete"><h3 id="marge-t-var" class="marge-carte-titre">Variation de la marge</h3>'
        + '<div class="marge-gros marge-nul" data-etat="indisponible">Comparaison indisponible</div>'
        + '<div class="marge-ligne" data-etat="partiel">' + esc('Total partiel : ' + causes.join(' ; ') + '. La variation n\'est pas calculée.') + '</div></div>'
        + '<div class="marge-pied-carte">' + detailVariation(r, dates) + '</div></section>';
    }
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
  // Méthode (libellé PROPOSÉ, recette de Guardian 8294560379, point 1) : le coût des ventes part du stock du 1er du mois ; l'ancienne phrase (coût moyen du stock, quart par quart) est fausse depuis le lot 2.
  const TXT_METHODE = 'Méthode : le coût des ventes part du stock du 1er du mois, en premier entré, premier sorti pour le GO et le SP95, en prix moyen pondéré pour le GNR. La marge est le prix de vente moins ce coût, multipliée par les litres vendus.';
  const METHODE_MARGE = '<li>' + esc(TXT_METHODE) + '</li>';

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
    detailPartiel(r).forEach(x => parts.push('<li>' + esc(x) + '</li>'));
    detailEffetTarif(r).forEach(x => parts.push('<li>' + esc(x) + '</li>'));
    return lienDetail('Détail des marges', parts, sectionCarburants(r));
  }

  // Détail de la PÉRIODE PARTIELLE, des jours de fermeture déclarée (« Station fermée ») et des CONTRADICTIONS (ventes un jour déclaré fermé : signalées, jamais ignorées). Valeurs tirées de `r`, aucune lecture de phrase.
  function detailPartiel(r) {
    const out = [], P = r.partiel, M = MG();
    if (P && P.mois.nonCalculables.length) P.mois.nonCalculables.forEach(x => out.push('Marge partielle : ' + nomsMois([x.mois], r.moisPer)[0] + ' non calculable pour ' + liste(x.cles.map(c => M.NOM_CARBURANT[c])) + ', le mois est hors de la période ; litres, marge par litre et effet des tarifs portent sur les mêmes mois.'));
    if (P && P.jours.length) {
      const parDate = {}; P.jours.forEach(j => { (parDate[j.date] = parDate[j.date] || []).push(j); });
      Object.keys(parDate).sort().forEach(d => {
        const j = parDate[d][0], q = j.quarts.join(' et ');
        if (j.motif === 'quart_manquant') out.push('Marge partielle : quart' + (j.quarts.length > 1 ? 's ' : ' ') + q + ' du ' + jourMois(d) + (j.quarts.length > 1 ? ' manquants' : ' manquant') + '.' + (j.journeeEntiere && j.quartsSaisis && j.quartsSaisis.length ? ' Le quart ' + j.quartsSaisis.join(' et ') + ' a été saisi mais n\'entre pas dans la marge : la journée entière est exclue, aucune vente n\'est reconstituée sans pièce.' : ' La journée est exclue de la marge.'));   // phrase PROPOSÉE
        else out.push('Marge partielle : ' + jourMois(d) + ' exclu (' + (LIBELLES_MOTIFS[j.motif] || j.motif) + ').');
      });
    }
    (r.joursFermes || []).forEach(j => out.push(jourMois(j.date) + ' \u00b7 Station fermée : ni ventes attendues, ni quart manquant.'));
    (r.contradictions || []).forEach(c => out.push(jourMois(c.date) + ' \u00b7 Fermeture déclarée mais des ventes sont saisies (quart' + (c.quarts.length > 1 ? 's ' : ' ') + c.quarts.join(' et ') + ') : à vérifier par le manager. Les ventes restent comptées.'));   // libellé PROPOSÉ
    return out;
  }
  // Détail de l'effet des changements de tarif : cumulé, par mois et carburant, avec la source du tarif (libellé de la fonction pure). Jamais 0 € quand il n'est pas calculable.
  function detailEffetTarif(r) {
    const e = r.effetTarif, M = MG(); if (!e) return [];
    const out = [];
    out.push(e.disponible ? 'Effet cumulé des changements de tarif sur la marge : ' + eurosSignes(e.marge) + ', par rapport au tarif d\'achat du mois de vente' + (e.partiel ? ' (Marge partielle)' : '') + '.' : 'Effet des changements de tarif sur la marge : non disponible sur cette période.');
    (e.sansVente || []).forEach(x => out.push(x.nom + ' : aucune vente sur la période.'));   // PROPOSÉ : sort du total de l'effet comme des litres, sans le rendre indisponible
    (e.nonCalculables || []).forEach(x => out.push(x.nom + ' : effet des changements de tarif non calculable, exclu du total de l\'effet.'));   // PROPOSÉ
    Object.keys(e.parCarburant).forEach(c => {
      const nom = M.NOM_CARBURANT[c], longues = [];
      e.parCarburant[c].parMois.forEach(x => {
        const mois = NOMS_MOIS_LONGS[Number(x.mois.slice(5, 7)) - 1], s = x.source;
        // UNE SEULE VOIX (Guardian, #815) : la mention suit la confirmation calculée couche par couche (`confirmationSource` de analyserMarge), pas la source du tarif du mois. Libellés PROPOSÉS.
        const cs = x.confirmationSource, autreCourt = cs && cs.autre ? (SOURCE_COURTE[cs.autre.code] || cs.autre.libelle) : null;
        let court = s ? (SOURCE_COURTE[s.code] || s.libelle) : null, longueOk = true;
        if (cs && cs.etat === 'facture') { court = 'Facture vérifiée'; longueOk = false; }
        else if (cs && cs.etat === 'partielle') { court = 'Facture vérifiée pour une part, ' + (autreCourt || 'source non établie').toLowerCase() + ' pour le reste'; longueOk = false; }
        else if (cs && cs.etat === 'aucune_livraison') { court = null; longueOk = false; }
        if (longueOk && s && s.libelle && s.libelle !== court && longues.indexOf(s.libelle) < 0) longues.push(s.libelle);   // la source LONGUE se donne UNE fois par carburant, seulement si aucune ligne n'est confirmée
        out.push(nom + ' \u00b7 ' + (x.disponible ? 'Effet des changements de tarif sur la marge : ' + eurosSignes(x.marge) + ' en ' + mois + (court ? ' (' + court + ')' : '') + '.' : 'Effet des changements de tarif : non disponible en ' + mois + (x.motif === 'tarif_du_mois_absent' ? ' (tarif d\'achat du mois absent).' : '.')));
      });
      longues.forEach(l => out.push(nom + ' \u00b7 ' + l + '.'));
    });
    return out;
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
      parts.push('<li>' + esc(r.partiel && r.partiel.actif ? 'Couverture : le total de la période est partiel, la comparaison n\'est pas calculée.' : 'Couverture : la période de référence n\'a pas toutes ses données, la comparaison n\'est pas calculée.') + '</li>');
    }
    return lienDetail('Expliquer l\'écart', parts);
  }

  // ---------- MARGE-DETAIL : motif réel du total indisponible, détail par carburant toujours accessible ----------
  const MOTIFS_JOUR = { quart_manquant: 'caisse non saisie', litrage_non_renseigne: 'litrages non saisis', suspicion_duplication: 'quarts identiques (doublon possible)' };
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
      else if (e.motif === 'mois_non_calculables') txt = 'coût non calculable';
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

  // Causes d'estimation d'un carburant : libellés de la fonction pure (synthese.libellesCauses) de chaque mois de la période, sans doublon. Aucune cause n'est déduite ici.
  // `quantite` : true rend les causes de QUANTITÉ ou de STOCK (écart de jauge d'origine inconnue, relevé pris pendant un quart, ventes manquantes), qui n'effacent pas la part confirmée ;
  // false rend les causes d'ORIGINE du prix. Le classement vient de la fonction pure (synthese.causesQuantite), jamais d'ici. libellesCauses suit l'ordre de causesEstime.
  function causesEstimees(r, c, quantite) {
    const syn = (r.syntheses && r.syntheses[c]) || {}, out = [];
    (r.moisPer || Object.keys(syn)).forEach(m => {
      const s = syn[m];
      if (s && Array.isArray(s.libellesCauses)) s.libellesCauses.forEach((l, i) => {
        const q = Array.isArray(s.causesQuantite) && Array.isArray(s.causesEstime) && s.causesQuantite.indexOf(s.causesEstime[i]) >= 0;
        if (quantite === undefined || q === !!quantite) { if (out.indexOf(l) < 0) out.push(l); }
      });
    });
    return out;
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
        if (v.estimee || Number(v.litresConfirmes) < Number(v.V)) {
          // La CAUSE vient des libellés de la fonction pure (causes de chaque mois de la période) : origine du prix à confirmer, écart de jauge, relevé pendant un quart, ventes manquantes, chaîne interrompue, etc.
          // Repli (cas d'estimation propres au noyau) seulement si la fonction pure ne donne aucune cause.
          // Les causes de quantité ou de stock sont dites À PART : elles rendent la marge estimée mais ne réduisent pas la part confirmée du prix d'achat.
          const origine = causesEstimees(r, c, false), quantite = causesEstimees(r, c, true), toutes = causesEstimees(r, c);
          const repli = [v.coutEstime && !quantite.length ? 'coût repris ou estimé' : null, v.prixEstime ? 'prix de vente déduit' : null].filter(Boolean);
          const partEstimee = origine.length ? origine : (toutes.length ? [] : repli);
          h += '<p class="marge-detail-ligne marge-detail-part">' + (partEstimee.length ? 'Part estimée : ' + partEstimee.map(esc).join(' ; ') + '. ' : '') + 'Part confirmée : ' + litresTexte(v.litresConfirmes) + ' sur ' + litresTexte(v.V) + ' valorisés.</p>';
          quantite.forEach(l => { h += '<p class="marge-detail-ligne marge-detail-quantite" data-etat="estime-quantite">' + esc(l) + '.</p>'; });   // PROPOSÉ : une ligne par cause de quantité, libellé de la fonction pure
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

  // ---------- PIED « Tarifs en vigueur » (décision 7 du gérant) : par carburant, prix d'achat, prix de vente, date d'effet, source. Aucun coût moyen, aucune valeur de stock. ----------
  // `lignes` vient de NexusCarburantCoutInstantane.tarifsEnVigueur (fonction pure) ; `prixVente` : { go, sp95, gnr } (€/L) lu par la page ; rien n'est calculé ici.
  const SOURCE_COURTE = { gros_maximal_lettre: 'Prix de gros maximal', gros_maximal_bareme: 'Prix de gros maximal', facture_fournisseur: 'Facture fournisseur', origine_a_confirmer: 'Origine du prix à confirmer' };
  const NOMS_CARB_PIED = { go: 'GO', sp95: 'SP95', gnr: 'GNR' };
  const dateJJMMAAAA = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4);
  const prixLitre = (v) => F().nombre(Number(v), 5) + '\u00a0\u20ac/L';   // 5 décimales : le prix d'achat comme sur les lettres et les factures, et le prix de vente comme le noyau le compte (décision 5 du lot D)
  function piedTarifs(lignes, prixVente) {
    return '<div class="historique-souszone">Tarifs en vigueur</div>' + lignes.map(l => {
      const nom = NOMS_CARB_PIED[l.cle] || l.cle, pv = prixVente && prixVente[l.cle] != null ? prixLitre(prixVente[l.cle]) : 'Indisponible';
      const ligne = (k, v) => '<div class="controle-ligne"><span>' + k + '</span><span>' + v + '</span></div>';
      if (!l.disponible) return '<div class="controle-carburant-bloc" data-carb="' + esc(l.cle) + '"><div class="controle-carburant-titre"><span>' + esc(nom) + '</span></div>' + ligne('Prix d\'achat', 'Indisponible') + ligne('Prix de vente', pv) + '<div class="controle-vide" style="margin:0;">Aucun tarif d\'achat en vigueur.</div></div>';
      const src = l.source ? (SOURCE_COURTE[l.source.code] || l.source.libelle) : 'Source non établie';
      return '<div class="controle-carburant-bloc" data-carb="' + esc(l.cle) + '"><div class="controle-carburant-titre"><span>' + esc(nom) + '</span></div>'
        + ligne('Prix d\'achat', prixLitre(l.prix)) + ligne('Prix de vente', pv) + ligne('Date d\'effet', dateJJMMAAAA(l.dateEffet)) + ligne('Source', esc(src)) + '</div>';
    }).join('');
  }
  function piedIndisponible(refus) {
    return '<div class="historique-souszone">Tarifs en vigueur</div><div class="controle-vide" data-etat="' + (refus ? 'refuse' : 'erreur') + '">' + (refus ? 'Indisponible : lecture non autorisée pour ce compte.' : 'Indisponible : la lecture des tarifs a échoué. Réessayez plus tard.') + '</div>';
  }

  // ---------- LIGNE du Brief et du Rapport PDF (décision 8) : « Effet des changements de tarif sur la marge », montant, période et état de la carte ; « Indisponible » sinon, jamais 0 € ----------
  // `res` vient de NexusCarburantMargeResume.chargerResumeEffetTarif. Libellés : « Marge partielle » et « Marge estimée » sont ceux de la carte ; la précision « lecture non autorisée pour ce compte » est PROPOSÉE.
  const TITRE_EFFET_TARIF = 'Effet des changements de tarif sur la marge';
  function texteEffetTarifResume(res) {   // sans le titre (le Rapport PDF le porte en sous-section)
    if (!res || !res.disponible) {
      const refus = res && res.motif === 'lecture_non_autorisee';
      return 'Indisponible' + (refus ? ' (lecture non autorisée pour ce compte)' : '') + (res && res.periode ? ' \u00b7 ' + majuscule(res.periode.libelle) : '');
    }
    return eurosSignes(res.marge) + ' \u00b7 ' + majuscule(res.periode.libelle) + (res.partiel ? ' \u00b7 Marge partielle' : '') + (res.estime ? ' \u00b7 Marge estimée' : '');
  }
  const ligneEffetTarifResume = (res) => TITRE_EFFET_TARIF + ' : ' + texteEffetTarifResume(res);

  const MESSAGE_REFUS = 'Marge indisponible : lecture non autorisée pour ce compte.';
  const MESSAGE_LECTURE = 'Marge indisponible : la lecture des données de carburant a échoué. Réessayez plus tard.';
  const AIDE_BASE = 'Prix sans taxe : la marge est la différence entre le prix de vente et le coût d\'achat, avant remises fournisseur.';

  // etat : { type, chargement, erreur, resultat, aujourdhui }
  function rendre(etat) {
    const M = MG();
    const barre = barrePeriodes(etat.type);
    if (etat.chargement) return barre + '<div class="loading marge-etat" data-etat="chargement">Chargement…</div>';
    if (etat.erreur) {
      // Message MÉTIER au premier niveau ; le code technique ne va que dans l'attribut data-code (lu par la console de la page), jamais dans le texte.
      const refuse = etat.erreur === 'lecture_non_autorisee';
      return barre + '<div class="controle-vide marge-etat" data-etat="' + (refuse ? 'refuse' : 'erreur') + '" data-code="' + esc(etat.code || etat.erreur) + '">'
        + (refuse ? MESSAGE_REFUS : (etat.erreur === 'lecture_echouee' ? MESSAGE_LECTURE : 'Marge indisponible : ' + esc(etat.erreur))) + '</div>';
    }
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

  const API = { rendre, brancher, ligneEffetTarifResume, texteEffetTarifResume, TITRE_EFFET_TARIF, piedTarifs, piedIndisponible, METHODE_A_PROVISOIRE, MESSAGE_REFUS, MESSAGE_LECTURE, mentionsPartielles, lignesJaugeage, texteEffetTarif, detailPartiel, detailEffetTarif, eurosTexte, eurosSignes, litresTexte, ctTexte, ctCourt, barrePeriodes, TXT_ESTIMEE, AIDE_BASE, BULLES, TYPES };
  global.NexusCarburantMargeAffichage = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
