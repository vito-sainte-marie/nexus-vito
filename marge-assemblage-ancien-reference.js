'use strict';
// MARGE-COUT-STOCK-DEBUT-MOIS, lot 2 : l'ASSEMBLAGE D'AVANT (coût moyen pondéré, cmpAuxVentes), déplacé TEL QUEL hors du chemin de l'écran.
// Il n'est lu QUE par test_carburant_marge_identique_reference.js : cette épreuve protège l'ancien noyau verrouillé (analyser, agreger, cmpAuxVentes) contre la référence
// de la fiche, et son cas de recette de bout en bout garde ses attentes d'avant (décision de Guardian, #815 : « garde-lui une entrée qui passe par l'ancien noyau »).
// Aucun lecteur de production (page, module, outil) ne l'appelle : l'épreuve « aucun ancien chemin ne subsiste » le vérifie. Le texte de la fonction est celui de analyserMarge d'avant le lot 2.
// Le retrait physique (cmpAuxVentes dans le noyau, ce fichier) viendra dans un lot dédié.
function assemblageAncien(prod) {
  const { fenetres, joursDe, prixRetrouvesParMois, etatCoutLigne, prixVenteDuJour, intervalleDepuisCas, analyser, cmpAuxVentes, CLES, NOM_CARBURANT, enUnite, UNITE } = prod;
  const CHAMP_LITRAGE = { go: 'litrage_gazole', sp95: 'litrage_sp95', gnr: 'litrage_gnr' };
  const litresEntiers = (l) => Math.round(Number(l));
function stockInitialValide(x) {
  if (!x || x.cout == null || x.litresStock == null || x.dateRef == null) return null;
  const cout = Number(x.cout), litresStock = Number(x.litresStock);
  if (!(cout >= 0) || !(litresStock > 0)) return null;
  return { cout, litresStock: Math.round(litresStock), dateRef: String(x.dateRef) };
}
// entrees : { aujourdhui, type, quarts, quartsAttendus, livraisons: {cle:[{date, stockAvantL, quantiteL, cout, override, sourceId}]}, tarifs: {cle:[{id, date_effet, source_type, prix_vente_par_litre}]}, cles, M, Q,
//             stocksInitiaux: { cle: { cout, litresStock, dateRef } } (optionnel : valeur initiale lue du point zéro ; un carburant sans entrée garde le comportement d'avant) }
// STOCK INITIAL (LOT D) : un carburant qui a une valeur initiale démarre avec ce coût comme coût moyen, CONFIRMÉ (une livraison fictive datée « avant tout », stock avant nul : aucune seconde formule,
// le coût moyen de la livraison suivante est pondéré par calculerCmpApresLivraison). Il ne passe plus par `aucun_cout` ni `stock_initial_sans_cout`. Aucun cas d'estimation n'est ajouté.
function analyserMarge(entrees) {
  const { aujourdhui, type, M, Q } = entrees;
  const cles = (entrees.cles || CLES).filter(c => CLES.indexOf(c) >= 0);
  const f = fenetres(type, aujourdhui);
  const quartsAttendus = entrees.quartsAttendus && entrees.quartsAttendus.length ? entrees.quartsAttendus : ['1', '2'];
  const premierQuart = Number(quartsAttendus[0]) || 1;
  const parDate = {};
  (entrees.quarts || []).forEach(q => { (parDate[q.date] = parDate[q.date] || []).push(q); });
  const retrouves = prixRetrouvesParMois((entrees.quarts || []).filter(q => q.date >= f.refDebut && q.date <= f.fin));
  const parCle = {}, donnees = {};
  const sourceParId = {};
  CLES.forEach(c => (entrees.tarifs && entrees.tarifs[c] || []).forEach(t => { sourceParId[t.id] = t; }));

  cles.forEach(cle => {
    const champ = CHAMP_LITRAGE[cle];
    const info = { cle, disponible: true, motifIndisponible: null, jours: { per: { total: 0, exclus: 0, motifs: {} }, ref: { total: 0, exclus: 0, motifs: {} } }, litresParCas: {}, quartsEstimes: 0, quartsTotal: 0, livraisonsSansCout: 0, joursEcartes: [], joursValorises: 0, moisSansPrix: [], litresVendusPer: 0n, valorise: null };
    // 1. livraisons de ce carburant, avec l'état de leur coût
    const livs = (entrees.livraisons && entrees.livraisons[cle] || []).slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const livsNoyau = livs.map(l => ({ date: l.date, quartDuJour: premierQuart, stockAvantL: l.stockAvantL, quantiteL: l.quantiteL, cout: l.cout == null ? null : Number(l.cout), _etat: etatCoutLigne(l, sourceParId[l.sourceId] || null, l.date) }));
    const si = stockInitialValide(entrees.stocksInitiaux && entrees.stocksInitiaux[cle]);
    const graine = si ? { date: '0000-01-01', quartDuJour: null, stockAvantL: 0, quantiteL: si.litresStock, cout: si.cout } : null;
    const premiereCoutee = graine || livsNoyau.find(l => l.cout != null);
    if (si) info.stockInitial = { cout: si.cout, litresStock: si.litresStock, dateRef: si.dateRef };
    info.livraisonsSansCout = livsNoyau.filter(l => l.cout == null).length;
    // 2. ventes retenues (jours complets pour ce carburant), période et référence ; jours écartés comptés avec leur motif
    const ventes = [], marque = {};
    [['per', f.debut, f.fin], ['ref', f.refDebut, f.refFin]].forEach(([cote, d1, d2]) => {
      joursDe(d1, d2).forEach(d => {
        const rows = parDate[d] || [];
        const qj = Q.qualifierJourVentes(rows, quartsAttendus);
        info.jours[cote].total++;
        if (qj.ventes[cle] == null) {
          info.jours[cote].exclus++;
          const motif = qj.qualite === 'suspicion_duplication' ? 'suspicion_duplication' : (qj.quartsManquants.length ? 'quart_manquant' : 'litrage_non_renseigne');
          info.jours[cote].motifs[motif] = (info.jours[cote].motifs[motif] || 0) + 1;
          // MARGE-DETAIL : la liste des jours écartés de la période (date, quarts concernés, motif), en plus des compteurs. N'entre dans aucun calcul.
          if (cote === 'per') {
            const quartsLignes = rows.map(r => String(r.quart)).filter((q, i, a) => a.indexOf(q) === i).sort();
            const quarts = motif === 'quart_manquant' ? qj.quartsManquants.slice() : (motif === 'litrage_non_renseigne' ? rows.filter(r => r[champ] == null).map(r => String(r.quart)).sort() : quartsLignes);
            info.joursEcartes.push({ date: d, quarts, motif });
          }
          return;
        }
        rows.forEach(r => { const v = { date: d, quart: Number(r.quart), litres: litresEntiers(r[champ]), cote }; ventes.push(v); marque[d + '|' + v.quart] = v; });
      });
    });
    info.litresVendusPer = ventes.filter(v => v.cote === 'per').reduce((s, v) => s + BigInt(v.litres), 0n);   // MARGE-DETAIL : les litres des jours retenus, pour un carburant sans coût (aucune marge)
    if (!premiereCoutee) { info.disponible = false; info.motifIndisponible = 'aucun_cout'; parCle[cle] = info; return; }
    // 3. coût moyen à chaque vente : le calcul du noyau (cmpAuxVentes -> calculerCmpApresLivraison du moteur), jamais une seconde formule
    const sorties = cmpAuxVentes(M, graine ? [graine].concat(livsNoyau) : livsNoyau, ventes.map(v => ({ date: v.date, quart: v.quart, litres: v.litres })));
    const parVente = {}; sorties.forEach(s => { parVente[s.date + '|' + s.quart] = s; });
    const intervalles = { per: [], ref: [] };
    let sansPrix = 0;
    const parJour = {}, parMois = {};   // MARGE-DETAIL : par jour de la période, quarts retenus et quarts valorisés ; par mois, quarts sans prix de vente
    ventes.forEach(v => {
      if (v.cote === 'per') { const pj = parJour[v.date] = parJour[v.date] || { n: 0, ok: 0 }; pj.n++; }
      const s = parVente[v.date + '|' + v.quart];
      let base = { litres: v.litres, prixVente: null, cout: null };
      const cas = [];
      // coût
      if (s.cmp == null) { base.cout = enUnite(premiereCoutee.cout); cas.push('stock_initial_sans_cout'); }
      else base.cout = enUnite(s.cmp);
      if (s.estime && s.motif) cas.push(s.motif);
      else if (livsNoyau.some(l => l.date === v.date && l.quantiteL > 0)) cas.push('livraison_dans_le_quart');   // heure de livraison non rapprochée des quarts : tous les quarts du jour sont estimés
      const chaine = livsNoyau.find(l => l.cout != null && l.date <= v.date && l._etat.estime);
      if (chaine) cas.push(chaine._etat.cas);
      // prix de vente
      let prixEstime = false;
      const pv = prixVenteDuJour(M, entrees.tarifs && entrees.tarifs[cle], v.date);
      if (pv != null) base.prixVente = pv;
      else {
        const r = retrouves[v.date.slice(0, 7)];
        if (r && r[cle] != null) { base.prixVente = r[cle]; prixEstime = true; cas.push('prix_retrouve_non_confirme'); }
      }
      if (base.prixVente == null) {
        if (v.litres === 0) { base.prixVente = 0; base.cout = 0; }                // une vente nulle n'a pas besoin de prix : jamais un jour écarté pour rien
        else { sansPrix++; info.jours[v.cote].motifs.prix_vente_absent = (info.jours[v.cote].motifs.prix_vente_absent || 0) + 1; if (v.cote === 'per') parMois[v.date.slice(0, 7)] = (parMois[v.date.slice(0, 7)] || 0) + 1; return; }
      }
      const uniques = Array.from(new Set(cas));
      let iv = { ...base };
      uniques.forEach(c => { iv = intervalleDepuisCas(iv, c); });             // intervalleDepuisCas ne garde qu'un seul `cas` ; les drapeaux coutEstime / prixEstime sont cumulés
      iv.cas = uniques;
      info.quartsTotal++;
      if (uniques.length && v.litres > 0) { info.quartsEstimes++; uniques.forEach(c => { info.litresParCas[c] = (info.litresParCas[c] || 0) + v.litres; }); }
      intervalles[v.cote].push(iv);
      if (v.cote === 'per') parJour[v.date].ok++;
    });
    info.joursValorises = Object.keys(parJour).filter(d => parJour[d].ok === parJour[d].n).length;   // jours dont TOUS les quarts retenus sont entrés dans `valorise`
    info.moisSansPrix = Object.keys(parMois).sort().map(m => ({ mois: m, quarts: parMois[m] }));
    info.sansPrix = sansPrix;
    donnees[cle] = { per: intervalles.per, ref: intervalles.ref };
    // MARGE-DETAIL : la marge « sur les ventes valorisées » de CE carburant, par la MÊME fonction analyser (aucune seconde formule), sur ses seuls jours retenus.
    info.valorise = analyser({ [cle]: { ref: [], per: intervalles.per } }).parCarburant[cle].per;
    parCle[cle] = info;
  });

  // 4. total : un carburant incomplet sur la période sort du total (jamais un total partiel présenté comme total de la station)
  const completPer = (c) => parCle[c].disponible && parCle[c].jours.per.exclus === 0 && !(parCle[c].jours.per.motifs.prix_vente_absent);
  const completRef = (c) => parCle[c].disponible && parCle[c].jours.ref.exclus === 0 && !(parCle[c].jours.ref.motifs.prix_vente_absent);
  const dansTotal = cles.filter(completPer);
  const ecartes = cles.filter(c => !completPer(c)).map(c => ({ cle: c, nom: NOM_CARBURANT[c], motif: parCle[c].disponible ? 'jours_incomplets' : parCle[c].motifIndisponible, jours: parCle[c].jours.per.exclus, motifs: parCle[c].jours.per.motifs }));
  const comparable = dansTotal.length > 0 && dansTotal.every(completRef);
  const motifsComparaison = comparable ? [] : dansTotal.filter(c => !completRef(c)).map(c => ({ cle: c, nom: NOM_CARBURANT[c], jours: parCle[c].jours.ref.exclus, motifs: parCle[c].jours.ref.motifs }));
  let analyse = null;
  if (dansTotal.length) {
    const d = {};
    dansTotal.forEach(c => { d[c] = comparable ? donnees[c] : { ref: [], per: donnees[c].per }; });
    analyse = analyser(d);
  }
  // MARGE-DETAIL : signal « à vérifier : saisi à 0 », sans effet sur le calcul. Un quart de la période où GO ou SP95 est saisi à 0 alors que l'autre (GO ou SP95)
  // est vendu sur ce même quart. Le GNR (ventes rares) n'est ni porteur du zéro ni référence. Le litrage reste compté à 0 ; une valeur absente (null) n'est jamais un zéro.
  const signaux = [];
  const principaux = ['go', 'sp95'].filter(c => cles.indexOf(c) >= 0);
  if (principaux.length === 2) {
    joursDe(f.debut, f.fin).forEach(d => (parDate[d] || []).forEach(r => {
      principaux.forEach(c => {
        const autre = principaux.find(x => x !== c), mine = r[CHAMP_LITRAGE[c]], lautre = r[CHAMP_LITRAGE[autre]];
        if (mine != null && Number(mine) === 0 && lautre != null && Number(lautre) > 0) signaux.push({ cle: c, date: d, quart: String(r.quart), motif: 'saisi_a_zero' });
      });
    }));
  }
  return { fenetre: f, cles, parCarburant: parCle, dansTotal, ecartes, comparable, motifsComparaison, analyse, quartsAttendus, retrouves, signaux };
}
  return analyserMarge;
}
module.exports = { assemblageAncien };
