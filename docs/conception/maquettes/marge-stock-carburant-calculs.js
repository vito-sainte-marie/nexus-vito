'use strict';
// MARGE-STOCK-CARBURANT : fonctions de RÉFÉRENCE de la fiche (docs/conception/marge-stock-carburant-fiche.md).
// Ce n'est PAS du code livré : aucun moteur de production n'est modifié. Ces fonctions servent à prouver l'identité des effets sur le cas de recette
// de Guardian (8203237299) et à alimenter la maquette. Valeurs fictives. Aucun accès réseau, aucune horloge : « aujourd'hui » est un paramètre.
//
// Arithmétique EXACTE : litres entiers, prix en millièmes d'euro par litre (1,764 €/L = 1764), fractions de BigInt. Aucune virgule flottante dans les
// effets : la somme des trois effets retrouve la variation SANS ÉCART avant arrondi (la preuve est une égalité de fractions).
// Usage : node docs/conception/maquettes/marge-stock-carburant-calculs.js   (rejoue les cas et échoue au premier écart)
const path = require('path');
const vm = require('vm');
const fs = require('fs');

// ---------- fractions exactes ----------
const pgcd = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) { [a, b] = [b, a % b]; } return a; };
class Fr {
  constructor(n, d = 1n) {
    if (d === 0n) throw new Error('dénominateur nul');
    if (d < 0n) { n = -n; d = -d; }
    const g = pgcd(n, d) || 1n; this.n = n / g; this.d = d / g;
  }
  plus(o) { return new Fr(this.n * o.d + o.n * this.d, this.d * o.d); }
  moins(o) { return new Fr(this.n * o.d - o.n * this.d, this.d * o.d); }
  fois(o) { return new Fr(this.n * o.n, this.d * o.d); }
  egal(o) { return this.n === o.n && this.d === o.d; }
  // valeur en euros (le calcul interne est en millièmes d'euro) ; pour l'AFFICHAGE seulement
  euros() { return Number(this.n) / Number(this.d) / 1000; }
}
const E = (x) => new Fr(BigInt(x));
const ZERO = E(0);

// ---------- 1. Marge d'une période, pour UN carburant ----------
// intervalles : [{ litres, prixVente, cout }] ; chaque intervalle est un quart (ou une partie de quart) où le prix de vente applicable ET le CMP sont connus.
// Un litrage non renseigné (null) n'entre JAMAIS ici : l'appelant l'écarte et le signale (jamais un zéro à la place d'une donnée absente).
function agreger(intervalles) {
  let V = 0n, R = 0n, K = 0n;
  intervalles.forEach(i => {
    const l = BigInt(i.litres);
    V += l; R += l * BigInt(i.prixVente); K += l * BigInt(i.cout);
  });
  if (V === 0n) return { V: 0n, R: 0n, K: 0n, marge: ZERO, P: null, C: null, vide: true };
  return { V, R, K, marge: new Fr(R - K), P: new Fr(R, V), C: new Fr(K, V), vide: false };
}

// ---------- 2. Variation de marge entre une référence (0) et une période (1), pour UN carburant ----------
//   Effet Vente  = V1 x (P1 - P0)
//   Effet Achat  = V1 x (C0 - C1)
//   Effet Volume = (V1 - V0) x (P0 - C0)
// Somme = V1xP1 - V1xC1 - V0xP0 + V0xC0 = M1 - M0, identiquement.
// Sans vente en référence (V0 = 0) ou sans vente sur la période (V1 = 0) : AUCUN prix moyen inventé, AUCUN effet calculé ; le carburant est traité à part.
function variationCarburant(ref, per) {
  if (per.vide && ref.vide) return { statut: 'sans_vente', variation: ZERO, effets: null };
  if (ref.vide) return { statut: 'sans_vente_reference', variation: per.marge, effets: null };
  if (per.vide) return { statut: 'sans_vente_periode', variation: ZERO.moins(ref.marge), effets: null };
  const V1 = new Fr(per.V), V0 = new Fr(ref.V);
  const vente = V1.fois(per.P.moins(ref.P));
  const achat = V1.fois(ref.C.moins(per.C));
  const volume = V1.moins(V0).fois(ref.P.moins(ref.C));
  const variation = per.marge.moins(ref.marge);
  const somme = vente.plus(achat).plus(volume);
  if (!somme.egal(variation)) throw new Error('IDENTITÉ ROMPUE : la somme des effets ne retrouve pas la variation');
  return { statut: 'comparable', variation, effets: { vente, achat, volume } };
}

// ---------- 3. Tous les carburants ----------
// donnees : { go: { ref: [intervalles], per: [intervalles] }, ... }. Pas de prix moyen qui mélange les carburants : tout est calculé carburant par carburant.
function analyser(donnees, referenceCtParLitre) {
  const ref14 = BigInt(referenceCtParLitre === undefined ? 14 : referenceCtParLitre) * 10n; // 14 ct/L = 140 millièmes d'euro par litre
  const parCarburant = {};
  let margeRef = ZERO, margePer = ZERO, litresPer = 0n, litresRef = 0n, varTotale = ZERO, sommeEffets = ZERO, sommeAPart = ZERO;
  Object.keys(donnees).forEach(cle => {
    const a0 = agreger(donnees[cle].ref), a1 = agreger(donnees[cle].per);
    const v = variationCarburant(a0, a1);
    parCarburant[cle] = { ref: a0, per: a1, ...v, ecartReference: a1.marge.moins(new Fr(a1.V * ref14)) };
    margeRef = margeRef.plus(a0.marge); margePer = margePer.plus(a1.marge);
    litresPer += a1.V; litresRef += a0.V;
    varTotale = varTotale.plus(v.variation);
    if (v.effets) sommeEffets = sommeEffets.plus(v.effets.vente).plus(v.effets.achat).plus(v.effets.volume);
    else sommeAPart = sommeAPart.plus(v.variation);
  });
  if (!sommeEffets.plus(sommeAPart).egal(varTotale)) throw new Error('IDENTITÉ TOTALE ROMPUE');
  if (!varTotale.egal(margePer.moins(margeRef))) throw new Error('variation totale différente de M1 - M0');
  const ctParLitre = litresPer > 0n ? margePer.fois(new Fr(100n, litresPer)).euros() * 1000 / 1000 : null;
  return {
    parCarburant, margeRef, margePer, litresPer, litresRef, variation: varTotale, sommeEffets, sommeAPart,
    ctParLitre: litresPer > 0n ? (margePer.euros() * 100) / Number(litresPer) : null,
    ecartReference: margePer.moins(new Fr(litresPer * ref14)),
  };
}

// ---------- 4. Périodes (dates réelles, jour de la STATION passé en paramètre) ----------
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
const dt = (s) => { const [a, m, j] = s.split('-').map(Number); return new Date(Date.UTC(a, m - 1, j)); };
const jourPrecedent = (s) => { const d = dt(s); d.setUTCDate(d.getUTCDate() - 1); return iso(d); };
const premierDuMois = (a, m) => iso(new Date(Date.UTC(a, m - 1, 1)));       // m de 1 à 12, débordement géré par Date
const finDuMois = (a, m) => iso(new Date(Date.UTC(a, m, 0)));
const decalerMois = (a, m, k) => { const d = new Date(Date.UTC(a, m - 1 + k, 1)); return [d.getUTCFullYear(), d.getUTCMonth() + 1]; };
const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
function libelleDates(debut, fin) {
  const [a1, m1, j1] = debut.split('-').map(Number), [a2, m2, j2] = fin.split('-').map(Number);
  const jj = (j) => (j === 1 ? '1er' : String(j));
  if (a1 === a2 && m1 === m2) return 'du ' + jj(j1) + ' au ' + jj(j2) + ' ' + MOIS_COURTS[m2 - 1] + ' ' + a2;
  if (a1 === a2) return 'du ' + jj(j1) + ' ' + MOIS_COURTS[m1 - 1] + ' au ' + jj(j2) + ' ' + MOIS_COURTS[m2 - 1] + ' ' + a2;
  return 'du ' + jj(j1) + ' ' + MOIS_COURTS[m1 - 1] + ' ' + a1 + ' au ' + jj(j2) + ' ' + MOIS_COURTS[m2 - 1] + ' ' + a2;
}
// type : 'mois' | '3m' | '6m' | '12m' | 'annee' ; aujourdhui : 'AAAA-MM-JJ', JOUR DE LA STATION (fuseau de la station, jamais l'appareil ni l'UTC).
// Rend { debut, fin, refDebut, refFin, genre, plafonnee } ; genre : 'en_cours' (jours terminés) ou 'clos'.
function fenetres(type, aujourdhui) {
  const [A, M, J] = aujourdhui.split('-').map(Number);
  if (type === 'mois') {
    if (J === 1) { // aucun jour terminé ce mois : le dernier mois clos, comparé au mois civil précédent
      const [a, m] = decalerMois(A, M, -1), [ra, rm] = decalerMois(A, M, -2);
      return { debut: premierDuMois(a, m), fin: finDuMois(a, m), refDebut: premierDuMois(ra, rm), refFin: finDuMois(ra, rm), genre: 'clos', plafonnee: false };
    }
    const fin = jourPrecedent(aujourdhui), jourFin = Number(fin.slice(8));
    const [ra, rm] = decalerMois(A, M, -1), finRefMois = Number(finDuMois(ra, rm).slice(8));
    const jourRef = Math.min(jourFin, finRefMois);
    return { debut: premierDuMois(A, M), fin, refDebut: premierDuMois(ra, rm), refFin: ra + '-' + pad(rm) + '-' + pad(jourRef), genre: 'en_cours', plafonnee: jourRef < jourFin };
  }
  if (type === '3m' || type === '6m' || type === '12m') {
    const N = Number(type.slice(0, -1));
    const [fa, fm] = decalerMois(A, M, -1);            // dernier mois civil complet
    const [da, dm] = decalerMois(fa, fm, -(N - 1));
    const [rfa, rfm] = decalerMois(da, dm, -1), [rda, rdm] = decalerMois(rfa, rfm, -(N - 1));
    return { debut: premierDuMois(da, dm), fin: finDuMois(fa, fm), refDebut: premierDuMois(rda, rdm), refFin: finDuMois(rfa, rfm), genre: 'clos', plafonnee: false };
  }
  if (type === 'annee') {
    if (M === 1 && J === 1) return { debut: (A - 1) + '-01-01', fin: (A - 1) + '-12-31', refDebut: (A - 2) + '-01-01', refFin: (A - 2) + '-12-31', genre: 'clos', plafonnee: false };
    const fin = jourPrecedent(aujourdhui), [fa, fm, fj] = fin.split('-').map(Number);
    const refFinMois = Number(finDuMois(fa - 1, fm).slice(8)), jRef = Math.min(fj, refFinMois);
    return { debut: A + '-01-01', fin, refDebut: (A - 1) + '-01-01', refFin: (fa - 1) + '-' + pad(fm) + '-' + pad(jRef), genre: 'en_cours', plafonnee: jRef < fj };
  }
  throw new Error('type de période inconnu : ' + type);
}

// ---------- 5. Qualité des ventes d'une période (réutilise la VRAIE règle de qualification d'une journée, nexus-carburants-p0-fixes.js) ----------
function chargerQualification() {
  const ctx = { console, setInterval() { return 0; }, clearInterval() {}, setTimeout() { return 0; }, clearTimeout() {} }; ctx.globalThis = ctx; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'nexus-carburants-p0-fixes.js'), 'utf8'), ctx);
  if (!ctx.NexusCarburantsQualification) throw new Error('NexusCarburantsQualification introuvable');
  return ctx.NexusCarburantsQualification;
}
// Un carburant est « complet » sur la période si TOUS ses jours le sont ; sinon il est écarté du total, avec le motif et le nombre de jours.
function qualifierPeriode(Q, jours, quartsAttendus) { // jours : { 'AAAA-MM-JJ': [lignes audits_caisse] } (toutes les dates de la période doivent être présentes en clés)
  const res = { go: { jours: 0, incomplets: 0, motifs: {} }, sp95: { jours: 0, incomplets: 0, motifs: {} }, gnr: { jours: 0, incomplets: 0, motifs: {} } };
  Object.keys(jours).forEach(d => {
    const q = Q.qualifierJourVentes(jours[d], quartsAttendus);
    Object.keys(res).forEach(cle => {
      res[cle].jours++;
      if (q.ventes[cle] == null) {
        res[cle].incomplets++;
        const motif = q.qualite === 'suspicion_duplication' ? 'suspicion_duplication' : (q.quartsManquants.length ? 'quart_manquant' : 'litrage_non_renseigne');
        res[cle].motifs[motif] = (res[cle].motifs[motif] || 0) + 1;
      }
    });
  });
  Object.keys(res).forEach(cle => { res[cle].complet = res[cle].incomplets === 0 && res[cle].jours > 0; });
  return res;
}

// ---------- 6. Coût moyen en cuve au moment de chaque vente (réutilise le VRAI calcul de nexus-carburant-moteur.js) ----------
function chargerMoteurCarburant() {
  const ctx = { console }; ctx.globalThis = ctx; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'nexus-carburant-moteur.js'), 'utf8'), ctx);
  return ctx.NexusCarburantMoteur;
}
// livraisons : [{ date, quartDuJour (ou null si l'heure n'est pas connue), stockAvantL, quantiteL, cout (null si sans coût) }], triées par date.
// ventes : [{ date, quart, litres }]. Rend, pour chaque vente, { cmpAvant, cmpApres, estime }. Le CMP ne change qu'à une livraison COÛTÉE (la vente ne le change pas).
// Livraison et ventes dans le MÊME quart : l'ordre à l'intérieur du quart n'est pas connu (audits_caisse n'a ni heure ni ordre) : le quart est « estimé »,
// borné par le CMP d'avant et le CMP d'après la livraison. Livraison SANS COÛT : le CMP n'est pas inventé ; les ventes qui suivent sont « estimées » (CMP d'avant) et comptées.
function cmpAuxVentes(M, livraisons, ventes) {
  const ordre = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.quart || 0) - (b.quart || 0));
  const evts = livraisons.map(l => ({ ...l, type: 'liv' })).concat(ventes.map(v => ({ ...v, type: 'vente' }))).sort((a, b) => ordre(
    { date: a.date, quart: a.type === 'liv' ? (a.quartDuJour || 0) : a.quart }, { date: b.date, quart: b.type === 'liv' ? (b.quartDuJour || 0) : b.quart }));
  let cmp = null, sansCoutDepuis = 0;
  const sorties = [];
  const parQuart = {};
  livraisons.forEach(l => { if (l.quartDuJour != null) parQuart[l.date + '|' + l.quartDuJour] = l; });
  evts.forEach(e => {
    if (e.type === 'liv') {
      if (e.cout == null) { sansCoutDepuis++; return; }
      cmp = M.calculerCmpApresLivraison({ cmpPrecedent: cmp, stockAvantL: e.stockAvantL, quantiteLivreeL: e.quantiteL, coutAchatParLitre: e.cout });
      sansCoutDepuis = 0;
      return;
    }
    const memeQuart = parQuart[e.date + '|' + e.quart];
    sorties.push({ ...e, cmp, estime: !!memeQuart || sansCoutDepuis > 0, motif: memeQuart ? 'livraison_dans_le_quart' : (sansCoutDepuis > 0 ? 'livraison_sans_cout' : null) });
  });
  // borne d'incertitude des quarts à livraison interne : litres x |CMP après - CMP avant|
  return sorties;
}

module.exports = { Fr, E, ZERO, agreger, variationCarburant, analyser, fenetres, libelleDates, qualifierPeriode, chargerQualification, chargerMoteurCarburant, cmpAuxVentes };

// ======================================================================================================================
// Rejeu des cas (exécution directe seulement)
// ======================================================================================================================
if (require.main === module) {
  const assert = require('assert');
  const eur = (f) => Math.round(f.euros() * 1e6) / 1e6;
  // ---- CAS DE RECETTE de Guardian (8203237299) : 28 premiers jours, litres et €/L ----
  const mk = (litres, vente, cout) => [{ litres, prixVente: vente, cout }];
  const recette = {
    go: { ref: mk(70000, 1764, 1600), per: mk(70000, 1754, 1610) },
    sp95: { ref: mk(80000, 1775, 1650), per: mk(88000, 1765, 1630) },
    gnr: { ref: mk(2000, 1200, 1060), per: mk(2000, 1200, 1100) },
  };
  const r = analyser(recette);
  assert.strictEqual(eur(r.margeRef), 21760, 'novembre');
  assert.strictEqual(eur(r.margePer), 22160, 'décembre');
  assert.strictEqual(r.litresPer, 160000n, 'litres');
  assert.strictEqual(Math.round(r.ctParLitre * 100) / 100, 13.85, 'ct/L');
  assert.strictEqual(eur(r.ecartReference), -240, 'écart à 14 ct/L');
  assert.strictEqual(eur(r.variation), 400, 'variation');
  const att = { go: [10080, -700, -700, 0], sp95: [11880, -880, 1760, 1000], gnr: [200, 0, -80, 0] };
  Object.keys(att).forEach(c => {
    const p = r.parCarburant[c];
    assert.deepStrictEqual([eur(p.per.marge), eur(p.effets.vente), eur(p.effets.achat), eur(p.effets.volume)], att[c], c);
    assert.ok(p.effets.vente.plus(p.effets.achat).plus(p.effets.volume).egal(p.variation), 'identité ' + c);
  });
  assert.strictEqual(eur(r.sommeEffets), 400, 'somme des effets');
  console.log('OK : cas de recette (novembre 21 760 ; décembre 22 160 ; 160 000 L ; 13,85 ct/L ; -240 contre 14 ct/L ; +400 ; effets par carburant ; somme +400)');

  // ---- Carburant sans vente (le GNR n'a rien vendu en décembre) : traité à part, aucun prix moyen inventé ----
  const sansVente = analyser({ go: recette.go, gnr: { ref: mk(2000, 1200, 1060), per: [] } });
  assert.strictEqual(sansVente.parCarburant.gnr.statut, 'sans_vente_periode'); assert.strictEqual(sansVente.parCarburant.gnr.effets, null);
  assert.strictEqual(eur(sansVente.parCarburant.gnr.variation), -280);
  assert.strictEqual(eur(sansVente.variation), eur(sansVente.sommeEffets) + -280);
  const nouveau = analyser({ go: recette.go, gnr: { ref: [], per: mk(2000, 1200, 1100) } });
  assert.strictEqual(nouveau.parCarburant.gnr.statut, 'sans_vente_reference'); assert.strictEqual(eur(nouveau.parCarburant.gnr.variation), 200);
  console.log('OK : carburant sans vente (en période ou en référence) : à part, sans effets, sans prix moyen');

  // ---- Plusieurs prix de vente dans la période (changement de tarif au 15) : moyenne pondérée, identité exacte ----
  const deuxPrix = analyser({ go: { ref: mk(70000, 1764, 1600), per: [{ litres: 30000, prixVente: 1754, cout: 1610 }, { litres: 40000, prixVente: 1790, cout: 1612 }] } });
  const g = deuxPrix.parCarburant.go;
  assert.ok(g.effets.vente.plus(g.effets.achat).plus(g.effets.volume).egal(g.variation));
  assert.ok(!(g.per.P.d === 1n), 'prix moyen pondéré non entier : la fraction exacte est conservée');
  console.log('OK : plusieurs prix de vente et de coût dans la période : identité exacte (fractions)');

  // ---- Périodes, jour de la station ----
  const f = (t, d) => fenetres(t, d);
  assert.deepStrictEqual(f('mois', '2026-12-29'), { debut: '2026-12-01', fin: '2026-12-28', refDebut: '2026-11-01', refFin: '2026-11-28', genre: 'en_cours', plafonnee: false });
  assert.strictEqual(libelleDates('2026-12-01', '2026-12-28'), 'du 1er au 28 déc. 2026');
  assert.deepStrictEqual(f('mois', '2026-12-01'), { debut: '2026-11-01', fin: '2026-11-30', refDebut: '2026-10-01', refFin: '2026-10-31', genre: 'clos', plafonnee: false });
  assert.deepStrictEqual(f('mois', '2026-03-31'), { debut: '2026-03-01', fin: '2026-03-30', refDebut: '2026-02-01', refFin: '2026-02-28', genre: 'en_cours', plafonnee: true });
  assert.deepStrictEqual(f('3m', '2026-12-29'), { debut: '2026-09-01', fin: '2026-11-30', refDebut: '2026-06-01', refFin: '2026-08-31', genre: 'clos', plafonnee: false });
  assert.deepStrictEqual(f('6m', '2026-12-29'), { debut: '2026-06-01', fin: '2026-11-30', refDebut: '2025-12-01', refFin: '2026-05-31', genre: 'clos', plafonnee: false });
  assert.deepStrictEqual(f('12m', '2026-12-29'), { debut: '2025-12-01', fin: '2026-11-30', refDebut: '2024-12-01', refFin: '2025-11-30', genre: 'clos', plafonnee: false });
  assert.deepStrictEqual(f('annee', '2026-12-29'), { debut: '2026-01-01', fin: '2026-12-28', refDebut: '2025-01-01', refFin: '2025-12-28', genre: 'en_cours', plafonnee: false });
  assert.deepStrictEqual(f('annee', '2024-03-01'), { debut: '2024-01-01', fin: '2024-02-29', refDebut: '2023-01-01', refFin: '2023-02-28', genre: 'en_cours', plafonnee: true });
  assert.deepStrictEqual(f('annee', '2027-01-01'), { debut: '2026-01-01', fin: '2026-12-31', refDebut: '2025-01-01', refFin: '2025-12-31', genre: 'clos', plafonnee: false });
  assert.deepStrictEqual(f('3m', '2027-01-15'), { debut: '2026-10-01', fin: '2026-12-31', refDebut: '2026-07-01', refFin: '2026-09-30', genre: 'clos', plafonnee: false });
  console.log('OK : périodes (mois en cours, mois clos, mois plafonné, 3, 6, 12 mois, année en cours, année clos, bissextile)');

  // ---- Qualité des ventes : zéro vente, quart manquant, litrage non renseigné (vraie règle de qualification) ----
  const Q = chargerQualification();
  const quarts = Q.quartsAttendusDepuisHoraires({ quart1: {}, quart2: {} });
  const L = (quart, go, sp95, gnr) => ({ quart: String(quart), litrage_gazole: go, litrage_sp95: sp95, litrage_gnr: gnr });
  const jours = {
    '2026-12-01': [L(1, 900, 1000, 20), L(2, 800, 900, 10)],       // complet
    '2026-12-02': [L(1, 900, 1000, 20)],                           // quart 2 manquant
    '2026-12-03': [L(1, 900, 1000, null), L(2, 800, 900, null)],   // GNR non renseigné
    '2026-12-04': [L(1, 900, 1000, 0), L(2, 800, 900, 0)],         // GNR : zéro vente (0 renseigné)
  };
  const q = qualifierPeriode(Q, jours, quarts);
  assert.deepStrictEqual([q.go.incomplets, q.sp95.incomplets, q.gnr.incomplets], [1, 1, 2]);
  assert.deepStrictEqual(q.gnr.motifs, { quart_manquant: 1, litrage_non_renseigne: 1 });
  assert.strictEqual(q.go.complet, false);
  console.log('OK : qualité des ventes : quart manquant et litrage non renseigné distingués ; 0 renseigné reste une vente nulle');

  // ---- CMP au moment de la vente (vrai calcul du moteur) ----
  const M = chargerMoteurCarburant();
  const liv = [
    { date: '2026-12-02', quartDuJour: null, stockAvantL: 10000, quantiteL: 10000, cout: 1.2 },
    { date: '2026-12-05', quartDuJour: 2, stockAvantL: 12000, quantiteL: 10000, cout: 1.1 },
    { date: '2026-12-09', quartDuJour: null, stockAvantL: 9000, quantiteL: 10000, cout: null },   // livraison SANS coût
  ];
  const ventes = [{ date: '2026-12-03', quart: 1, litres: 8000 }, { date: '2026-12-05', quart: 1, litres: 4000 }, { date: '2026-12-05', quart: 2, litres: 4000 }, { date: '2026-12-06', quart: 1, litres: 6000 }, { date: '2026-12-10', quart: 1, litres: 5000 }];
  const cmpv = cmpAuxVentes(M, liv, ventes).map(s => [s.date + ' Q' + s.quart, s.cmp == null ? null : Math.round(s.cmp * 1e6) / 1e6, s.estime ? s.motif : 'sûr']);
  assert.deepStrictEqual(cmpv, [
    ['2026-12-03 Q1', 1.2, 'sûr'],                       // 1ère livraison coûtée : CMP = son coût (aucun CMP antérieur, M.calculerCmpApresLivraison)
    ['2026-12-05 Q1', 1.2, 'sûr'],                       // avant la livraison du quart 2
    ['2026-12-05 Q2', 1.154545, 'livraison_dans_le_quart'],  // (12000 x 1,2 + 10000 x 1,1) / 22000 = 1,1545 : le quart est ESTIMÉ (CMP avant 1,2 ou après 1,1545)
    ['2026-12-06 Q1', 1.154545, 'sûr'],
    ['2026-12-10 Q1', 1.154545, 'livraison_sans_cout'],
  ].map(x => x), 'CMP aux ventes');
  console.log('OK : CMP à chaque vente reconstitué ; quart avec livraison et livraison sans coût marqués estimés');
}
