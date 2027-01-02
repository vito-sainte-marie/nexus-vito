'use strict';
// MARGE-COUT-STOCK-DEBUT-MOIS, lot 2 : ORACLE INDÉPENDANT des coûts attendus par les épreuves de la marge. Fictif : « Station A (fictive) ».
// Il applique la règle VALIDÉE par le gérant, sur les lignes brutes de l'instantané, sans aucune ligne de nexus-carburant-cout-couches.js ni de nexus-carburant-marge.js :
//   GO et SP95 : premier entré, premier sorti depuis le stock du point zéro ; chaque livraison s'ajoute derrière le stock existant.
//   GNR : prix moyen pondéré ; une vente sort au prix moyen du moment ; une livraison est intégrée APRÈS les ventes de son jour.
// Les attentes des épreuves viennent d'ici, JAMAIS d'une copie de la sortie du code testé.
// Périmètre : un stock de départ connu (pointZero), des ventes à litrage renseigné, aucune vente supérieure au stock. Hors de ce périmètre, l'oracle refuse (exception).
// Les nombres sont des fractions exactes (BigInt), les coûts en euros.
const pgcd = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) { [a, b] = [b, a % b]; } return a || 1n; };
function fr(n, d) { d = d === undefined ? 1n : BigInt(d); n = BigInt(n); if (d < 0n) { n = -n; d = -d; } const g = pgcd(n, d); return { n: n / g, d: d / g }; }
const plus = (x, y) => fr(x.n * y.d + y.n * x.d, x.d * y.d);
const fois = (x, y) => fr(x.n * y.n, x.d * y.d);
const sur = (x, y) => fr(x.n * y.d, x.d * y.n);
const moins = (x, y) => plus(x, fr(-y.n, y.d));
function decimal(x) {
  const s = String(x).replace(',', '.'); const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(s);
  if (!m) throw new Error('nombre illisible : ' + x);
  const dec = m[3] || ''; return fr((m[1] ? -1n : 1n) * BigInt(m[2] + dec), 10n ** BigInt(dec.length));
}
const COL = { go: 'litrage_gazole', sp95: 'litrage_sp95', gnr: 'litrage_gnr' };

// Rend { 'AAAA-MM-JJ#quart': fraction (euros, pour TOUTE la vente) } pour un carburant, après la date du point zéro.
function coutsDesVentes(inst, cle) {
  const pz = inst.pointZero && inst.pointZero.lignes && inst.pointZero.lignes[cle];
  if (!pz) throw new Error('oracle : pas de stock de départ pour ' + cle);
  const d0 = inst.pointZero.date;
  const ventes = inst.ventes.filter((v) => v.date > d0 && v[COL[cle]] != null).map((v) => ({ id: v.date + '#' + v.quart, date: v.date, quart: Number(v.quart), litres: decimal(v[COL[cle]]) }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.quart - b.quart));
  const livs = inst.receptions.filter((r) => r.carburant === cle && r.date_visite > d0 && ['en_cours', 'annulee_doublon'].indexOf(r.statut) < 0)
    .map((r) => ({ date: r.date_visite, litres: decimal(r.quantite_mesuree_l), cout: r.cout_achat_par_litre == null ? null : decimal(r.cout_achat_par_litre) }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const out = {};
  if (cle === 'gnr') {
    let stock = decimal(pz.litres), cout = decimal(pz.cout), iv = 0;
    const vendreJusqua = (date) => { while (iv < ventes.length && ventes[iv].date <= date) { const v = ventes[iv++]; out[v.id] = fois(v.litres, cout); stock = moins(stock, v.litres); } };
    livs.forEach((l) => {
      vendreJusqua(l.date);
      const cl = l.cout === null ? cout : l.cout, nouveau = plus(stock, l.litres);
      cout = sur(plus(fois(stock, cout), fois(l.litres, cl)), nouveau); stock = nouveau;
    });
    vendreJusqua('9999-12-31');
    return out;
  }
  const pile = [{ litres: decimal(pz.litres), cout: decimal(pz.cout) }];
  livs.forEach((l) => pile.push({ litres: l.litres, cout: l.cout === null ? pile[pile.length - 1].cout : l.cout }));
  let i = 0;
  ventes.forEach((v) => {
    let reste = v.litres, total = fr(0);
    while (reste.n > 0n) {
      if (i >= pile.length) throw new Error('oracle : vente supérieure au stock (' + v.id + ')');
      const c = pile[i], pris = c.litres.n * reste.d <= reste.n * c.litres.d ? c.litres : reste;
      total = plus(total, fois(pris, c.cout)); c.litres = moins(c.litres, pris); reste = moins(reste, pris);
      if (c.litres.n === 0n) i++;
    }
    out[v.id] = total;
  });
  return out;
}
// Somme des coûts et des litres des ventes dont la date est dans [d1, d2] : { cout (euros), litres }.
function coutEntre(inst, cle, d1, d2) {
  const c = coutsDesVentes(inst, cle); let cout = fr(0), litres = fr(0);
  Object.keys(c).forEach((id) => { const d = id.slice(0, 10); if (d >= d1 && d <= d2) cout = plus(cout, c[id]); });
  inst.ventes.forEach((v) => { if (v.date >= d1 && v.date <= d2 && v.date > inst.pointZero.date && v[COL[cle]] != null) litres = plus(litres, decimal(v[COL[cle]])); });
  return { cout, litres };
}
// RÈGLE D'ORIGINE (Q16, décision 4 du gérant, arbitrage de Guardian du 01/01) : un barème ou une saisie du manager ne CONFIRME JAMAIS un coût ; seule une facture sur la ligne confirme, et seulement cette ligne.
// Rend l'ensemble des mois d'un carburant premier entré, premier sorti (GO, SP95) où une livraison DU MÊME MOIS est vendue ce mois-là sans facture sur sa ligne, alors que le tarif du mois vient d'un barème ou d'une saisie du manager.
// Une lettre du fournisseur (trace lettre_fournisseur, ou correction_tarif avec référence) n'entre pas dans cette règle ; les traces retour et non_precise non plus.
function moisEstimesParOrigine(inst, cle) {
  if (cle === 'gnr') throw new Error('oracle : règle d\'origine écrite pour le premier entré, premier sorti seulement');
  const pz = inst.pointZero.lignes[cle], d0 = inst.pointZero.date;
  const ventes = inst.ventes.filter((v) => v.date > d0 && v[COL[cle]] != null).map((v) => ({ date: v.date, quart: Number(v.quart), litres: decimal(v[COL[cle]]) })).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.quart - b.quart));
  const livs = inst.receptions.filter((r) => r.carburant === cle && r.date_visite > d0 && ['en_cours', 'annulee_doublon'].indexOf(r.statut) < 0).sort((a, b) => (a.date_visite < b.date_visite ? -1 : a.date_visite > b.date_visite ? 1 : 0));
  const pile = [{ litres: decimal(pz.litres), ligne: null }].concat(livs.map((r) => ({ litres: decimal(r.quantite_mesuree_l), ligne: r })));
  const facture = (id) => inst.traces.filter((t) => t.cible_type === 'ligne_reception' && t.ligne_id === id).sort((a, b) => (String(a.created_at) < String(b.created_at) ? 1 : -1)).some((t, k) => k === 0 && t.source === 'facture');
  const classe = (mois) => {
    const [a, m] = mois.split('-').map(Number), dernier = new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10), premier = mois + '-01';
    const cands = inst.tarifs.filter((t) => t.carburant === cle && t.date_effet <= dernier && (t.date_fin == null || t.date_fin >= premier)).sort((x, y) => (x.date_effet < y.date_effet ? 1 : x.date_effet > y.date_effet ? -1 : String(x.created_at || '') < String(y.created_at || '') ? 1 : -1));
    if (!cands.length) return null;
    const t = cands[0], tr = inst.traces.filter((x) => x.cible_type === 'tarif_achat' && x.tarif_id === t.id).sort((x, y) => (String(x.created_at) < String(y.created_at) ? 1 : -1))[0];
    if (tr && (tr.source === 'lettre_fournisseur' || (tr.source === 'correction_tarif' && String(tr.reference_tarif || '').trim() !== '') || tr.source === 'retour' || tr.source === 'non_precise')) return null;
    return t.source_type === 'bareme' || t.source_type === 'saisie_manager' ? t.source_type : null;
  };
  const out = {}; let i = 0;
  ventes.forEach((v) => {
    let reste = v.litres;
    while (reste.n > 0n) {
      if (i >= pile.length) throw new Error('oracle : vente supérieure au stock');
      const c = pile[i], pris = c.litres.n * reste.d <= reste.n * c.litres.d ? c.litres : reste;
      const mois = v.date.slice(0, 7);
      if (c.ligne && c.ligne.date_visite.slice(0, 7) === mois && pris.n > 0n && !facture(c.ligne.id) && classe(mois)) out[mois] = classe(mois);
      c.litres = moins(c.litres, pris); reste = moins(reste, pris); if (c.litres.n === 0n) i++;
    }
  });
  return out;
}
// PART CONFIRMÉE DU COÛT D'ACHAT (décision du gérant, 02/01/2027), écrite sans une ligne du code testé. Règle : chaque COUCHE a une origine et la garde d'un mois sur l'autre.
//   - le stock du point zéro : confirmé (comportement d'avant, à arbitrer) ;
//   - une livraison : confirmée si sa ligne porte la trace `facture`, ou si le tarif de son mois vient d'une lettre du fournisseur (règle validée inchangée) ; sinon NON confirmée (barème, saisie du manager, tarif sans trace) ;
//   - GO et SP95 : premier entré, premier sorti, chaque litre vendu garde l'origine de sa couche ;
//   - GNR : prix moyen pondéré, la part confirmée du stock est la fraction des litres venus de couches confirmées ; une vente en confirme autant que cette fraction, le stock garde la même fraction ; une livraison l'ajoute à ses litres.
// Rend { 'AAAA-MM-JJ#quart': litres confirmés (fraction) }. Périmètre de coutsDesVentes (stock de départ connu, chaîne ininterrompue).
function litresConfirmesDesVentes(inst, cle) {
  const pz = inst.pointZero && inst.pointZero.lignes && inst.pointZero.lignes[cle];
  if (!pz) throw new Error('oracle : pas de stock de départ pour ' + cle);
  const d0 = inst.pointZero.date;
  const derniereTrace = (pred) => inst.traces.filter(pred).sort((a, b) => (String(a.created_at) < String(b.created_at) ? 1 : -1))[0] || null;
  const lettreDuMois = (mois) => {
    const [a, m] = mois.split('-').map(Number), dernier = new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10), premier = mois + '-01';
    const cands = inst.tarifs.filter((t) => t.carburant === cle && t.date_effet <= dernier && (t.date_fin == null || t.date_fin >= premier)).sort((x, y) => (x.date_effet < y.date_effet ? 1 : x.date_effet > y.date_effet ? -1 : String(x.created_at || '') < String(y.created_at || '') ? 1 : -1));
    if (!cands.length) return false;
    const tr = derniereTrace((x) => x.cible_type === 'tarif_achat' && x.tarif_id === cands[0].id);
    return !!tr && (tr.source === 'lettre_fournisseur' || (tr.source === 'correction_tarif' && String(tr.reference_tarif || '').trim() !== ''));
  };
  const livs = inst.receptions.filter((r) => r.carburant === cle && r.date_visite > d0 && ['en_cours', 'annulee_doublon'].indexOf(r.statut) < 0)
    .map((r) => {
      const tr = derniereTrace((x) => x.cible_type === 'ligne_reception' && x.ligne_id === r.id);
      return { date: r.date_visite, litres: decimal(r.quantite_mesuree_l), confirmee: r.cout_achat_par_litre != null && ((!!tr && tr.source === 'facture') || lettreDuMois(r.date_visite.slice(0, 7))) };
    }).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const ventes = inst.ventes.filter((v) => v.date > d0 && v[COL[cle]] != null).map((v) => ({ id: v.date + '#' + v.quart, date: v.date, quart: Number(v.quart), litres: decimal(v[COL[cle]]) }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.quart - b.quart));
  const out = {};
  if (cle === 'gnr') {
    let stock = decimal(pz.litres), conf = stock, iv = 0;
    const vendreJusqua = (date) => { while (iv < ventes.length && ventes[iv].date <= date) { const v = ventes[iv++]; const part = stock.n > 0n ? sur(conf, stock) : fr(1); const sortie = fois(v.litres, part); out[v.id] = livs.some((l) => l.date === v.date) && v.litres.n > 0n ? fr(0) : sortie; conf = moins(conf, sortie); stock = moins(stock, v.litres); } };
    // (une vente le jour d'une livraison : ordre inconnu, coût estimé, cas validé « livraison dans le quart » : jamais confirmée)
    livs.forEach((l) => { vendreJusqua(l.date); stock = plus(stock, l.litres); if (l.confirmee) conf = plus(conf, l.litres); });
    vendreJusqua('9999-12-31');
    return out;
  }
  const pile = [{ litres: decimal(pz.litres), confirmee: true }].concat(livs.map((l) => ({ litres: l.litres, confirmee: l.confirmee })));
  let i = 0;
  ventes.forEach((v) => {
    let reste = v.litres, confirmes = fr(0);
    while (reste.n > 0n) {
      if (i >= pile.length) throw new Error('oracle : vente supérieure au stock (' + v.id + ')');
      const c = pile[i], pris = c.litres.n * reste.d <= reste.n * c.litres.d ? c.litres : reste;
      if (c.confirmee) confirmes = plus(confirmes, pris);
      c.litres = moins(c.litres, pris); reste = moins(reste, pris); if (c.litres.n === 0n) i++;
    }
    out[v.id] = confirmes;
  });
  return out;
}
// Somme des litres confirmés des ventes dont la date est dans [d1, d2] : fraction.
function litresConfirmesEntre(inst, cle, d1, d2) {
  const c = litresConfirmesDesVentes(inst, cle); let t = fr(0);
  Object.keys(c).forEach((id) => { const d = id.slice(0, 10); if (d >= d1 && d <= d2) t = plus(t, c[id]); });
  return t;
}
module.exports = { fr, plus, moins, fois, sur, decimal, coutsDesVentes, coutEntre, moisEstimesParOrigine, litresConfirmesDesVentes, litresConfirmesEntre };
