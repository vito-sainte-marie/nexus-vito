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
// ÉTAT « ESTIMÉE » (règle verrouillée avec le gérant, voir la fiche, section 3.1) : chaque intervalle peut porter `coutEstime` (le CMP repose sur un cas d'estimation : livraison dans le quart,
// livraison sans coût, coût non revalorisé d'un mois sans tarif propre, stock initial sans coût propre) et/ou `prixEstime` (prix de vente retrouvé des quarts, pas encore confirmé par le gérant).
// Un agrégat est estimé dès que la MOINDRE part l'est. Les litres estimés sont comptés pour écrire la couverture. Aucune valeur n'est modifiée par l'état : seule la mention change.
function agreger(intervalles) {
  let V = 0n, R = 0n, K = 0n, Vcout = 0n, Vprix = 0n, Vconf = 0n;
  intervalles.forEach(i => {
    const l = BigInt(i.litres);
    V += l; R += l * BigInt(i.prixVente); K += l * BigInt(i.cout);
    if (i.coutEstime) Vcout += l;
    if (i.prixEstime) Vprix += l;
    if (!i.coutEstime && !i.prixEstime) Vconf += l;
  });
  const etat = { coutEstime: Vcout > 0n, prixEstime: Vprix > 0n, estimee: Vcout > 0n || Vprix > 0n, litresConfirmes: Vconf };
  if (V === 0n) return { V: 0n, R: 0n, K: 0n, marge: ZERO, P: null, C: null, vide: true, ...etat };
  return { V, R, K, marge: new Fr(R - K), P: new Fr(R, V), C: new Fr(K, V), vide: false, ...etat };
}


// Liste EXACTE des cas d'estimation de la fiche (section 3.1) : chacun rend l'intervalle « estimé » ; tout autre cas est « confirmé ».
// L'état d'un intervalle ne change jamais sa valeur : seule la mention « estimée » apparaît à côté du chiffre.
const CAS_ESTIMATION = {
  livraison_dans_le_quart: { porte: 'cout', libelle: 'livraison reçue pendant le même quart que la vente (ordre inconnu)' },
  livraison_sans_cout: { porte: 'cout', libelle: 'livraison sans coût : le coût moyen d\'avant est repris' },
  cout_non_revalorise: { porte: 'cout', libelle: 'coût non revalorisé d\'un mois sans tarif propre (tarif d\'août repris)' },
  stock_initial_sans_cout: { porte: 'cout', libelle: 'stock d\'avant la première livraison coûtée : le coût de cette livraison est repris' },
  cout_repli_reference_fournisseur: { porte: 'cout', libelle: 'coût de repli : prix de référence (plafond) du fournisseur, faute de prix facturé' },
  prix_retrouve_non_confirme: { porte: 'prix', libelle: 'prix de vente retrouvé des quarts, pas encore confirmé par le gérant' },
};
function intervalleDepuisCas(base, cas) {
  if (!cas) return { ...base };
  if (!CAS_ESTIMATION[cas]) throw new Error('cas d\'estimation inconnu : ' + cas);
  return { ...base, [CAS_ESTIMATION[cas].porte === 'cout' ? 'coutEstime' : 'prixEstime']: true, cas };
}

// ---------- 2. Variation de marge entre une référence (0) et une période (1), pour UN carburant ----------
//   Effet Vente  = V1 x (P1 - P0)
//   Effet Achat  = V1 x (C0 - C1)
//   Effet Volume = (V1 - V0) x (P0 - C0)
// Somme = V1xP1 - V1xC1 - V0xP0 + V0xC0 = M1 - M0, identiquement.
// Sans vente en référence (V0 = 0) ou sans vente sur la période (V1 = 0) : AUCUN prix moyen inventé, AUCUN effet calculé ; le carburant est traité à part.
function variationCarburant(ref, per) {
  if (per.vide && ref.vide) return { statut: 'sans_vente', variation: ZERO, effets: null, variationEstimee: false };
  if (ref.vide) return { statut: 'sans_vente_reference', variation: per.marge, effets: null, variationEstimee: per.estimee };
  if (per.vide) return { statut: 'sans_vente_periode', variation: ZERO.moins(ref.marge), effets: null, variationEstimee: ref.estimee };
  const V1 = new Fr(per.V), V0 = new Fr(ref.V);
  const vente = V1.fois(per.P.moins(ref.P));
  const achat = V1.fois(ref.C.moins(per.C));
  const volume = V1.moins(V0).fois(ref.P.moins(ref.C));
  const variation = per.marge.moins(ref.marge);
  const somme = vente.plus(achat).plus(volume);
  if (!somme.egal(variation)) throw new Error('IDENTITÉ ROMPUE : la somme des effets ne retrouve pas la variation');
  // Mention « estimé » par effet : un effet est estimé dès qu'UNE de ses entrées l'est. Vente = V1 x (P1 - P0) : prix de vente des deux côtés.
  // Achat = V1 x (C0 - C1) : coûts des deux côtés. Volume = (V1 - V0) x (P0 - C0) : prix et coût de la RÉFÉRENCE. La variation est estimée dès que M0 ou M1 l'est.
  const estimes = {
    vente: per.prixEstime || ref.prixEstime,
    achat: per.coutEstime || ref.coutEstime,
    volume: ref.prixEstime || ref.coutEstime,
  };
  return { statut: 'comparable', variation, effets: { vente, achat, volume }, effetsEstimes: estimes, variationEstimee: per.estimee || ref.estimee };
}

// ---------- 2 bis. Arrondi : UNE seule fois, à l'affichage (réponse du gérant à la question 6) ----------
// Les valeurs restent des fractions exactes de bout en bout. L'affichage arrondit chaque nombre affiché UNE fois (euro entier, demi vers l'extérieur de zéro).
// Le total affiché est l'arrondi du total EXACT, jamais la somme des lignes arrondies. L'écart éventuel est RENDU pour être écrit dans le détail.
function arrondirEuros(f) { // f en millièmes d'euro (Fr) -> euros entiers (BigInt), demi vers l'extérieur de zéro
  const num = f.n, den = f.d * 1000n, neg = num < 0n, a = neg ? -num : num;
  const q = (2n * a + den) / (2n * den);
  return neg ? -q : q;
}
function detailArrondi(lignes, total) { // lignes : { cle: Fr }, total : Fr (exact, déjà sommé en pleine précision)
  const aff = {}; let somme = 0n;
  Object.keys(lignes).forEach(k => { aff[k] = arrondirEuros(lignes[k]); somme += aff[k]; });
  const totalAffiche = arrondirEuros(total);
  return { lignesAffichees: aff, totalAffiche, sommeDesLignesAffichees: somme, ecartArrondi: totalAffiche - somme };
}
function libelleEcartArrondi(e) { // libellé PROPOSÉ pour le détail ; rien n'est écrit quand l'écart est nul
  if (e === 0n) return null;
  return 'Écart d\'arrondi : ' + (e > 0n ? '+' : '−') + String(e < 0n ? -e : e) + ' € (chaque montant est arrondi une seule fois à l\'affichage ; le total est calculé sans arrondi)';
}

// ---------- 3. Tous les carburants ----------
// donnees : { go: { ref: [intervalles], per: [intervalles] }, ... }. Pas de prix moyen qui mélange les carburants : tout est calculé carburant par carburant.
function analyser(donnees, referenceCtParLitre) {
  const ref14 = BigInt(referenceCtParLitre === undefined ? 14 : referenceCtParLitre) * 10n; // 14 ct/L = 140 millièmes d'euro par litre
  const parCarburant = {};
  let margeRef = ZERO, margePer = ZERO, litresPer = 0n, litresRef = 0n, varTotale = ZERO, sommeEffets = ZERO, sommeAPart = ZERO;
  let estimeePer = false, estimeeRef = false, litresConfirmesPer = 0n, varEstimee = false;
  Object.keys(donnees).forEach(cle => {
    const a0 = agreger(donnees[cle].ref), a1 = agreger(donnees[cle].per);
    const v = variationCarburant(a0, a1);
    parCarburant[cle] = { ref: a0, per: a1, ...v, ecartReference: a1.marge.moins(new Fr(a1.V * ref14)) };
    margeRef = margeRef.plus(a0.marge); margePer = margePer.plus(a1.marge);
    litresPer += a1.V; litresRef += a0.V;
    estimeePer = estimeePer || a1.estimee; estimeeRef = estimeeRef || a0.estimee; litresConfirmesPer += a1.litresConfirmes; varEstimee = varEstimee || v.variationEstimee;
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
    // états : le total, le ct/L et l'écart à 14 ct/L sont estimés dès que la moindre vente de la période l'est ; la variation dès que la période OU la référence l'est
    etats: { totalEstime: estimeePer, ctEstime: estimeePer, ecartReferenceEstime: estimeePer, referenceEstimee: estimeeRef, variationEstimee: varEstimee,
      litresConfirmes: litresConfirmesPer, litresTotal: litresPer, couvertureConfirmee: litresPer > 0n ? Number(litresConfirmesPer) / Number(litresPer) : null },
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



// ---------- 6 bis. Des quarts vers les intervalles de la marge : AUCUN quart n'est exclu parce qu'il vend du GNR ----------
// Un quart qui vend du GNR n'est écarté QUE de deduirePrixDuMois (l'équation à deux prix ne tient plus). Pour la marge, ses litres de GO, de SP95 ET de GNR comptent,
// chacun à son prix de vente et à son coût moyen. Seuls les litrages absents (null) sortent d'un carburant, jamais un zéro fabriqué.
// quarts : [{ date, quart, go_l, sp95_l, gnr_l }] ; prix et cout : { go, sp95, gnr } en millièmes d'euro par litre (valeur unique pour le rejeu).
function intervallesDepuisQuarts(quarts, prix, cout) {
  const out = { go: [], sp95: [], gnr: [] }, champ = { go: 'go_l', sp95: 'sp95_l', gnr: 'gnr_l' };
  quarts.forEach(q => Object.keys(out).forEach(c => {
    if (q[champ[c]] == null) return;                       // litrage non renseigné : ce carburant ne compte pas ce quart (signalé par la qualification)
    out[c].push({ litres: q[champ[c]], prixVente: prix[c], cout: cout[c] });
  }));
  return out;
}

// ---------- 7. Prix de vente du passé déduits des quarts (Guardian 8203590673, point 3) ----------
// Dans un mois SANS changement de prix : montant piste = litres GO x prix GO + litres SP95 x prix SP95 (sans terme constant). Une régression par moindres carrés
// sur les quarts du mois retrouve les deux prix. Fonction PURE : aucune lecture, aucune écriture, aucune horloge. Elle PROPOSE, elle n'écrit jamais ; la présentation au
// gérant « à confirmer » est une étape humaine. Les quarts qui s'écartent sont SIGNALÉS (motif), jamais corrigés, jamais retirés des données d'origine.
// quarts : [{ date: 'AAAA-MM-JJ', quart, go_l, sp95_l, gnr_l, montant }] (null = non renseigné). Un quart avec GNR > 0 est écarté (le GNR est un 3e prix inconnu).
// Rend { statut: 'deduit' | 'impossible', motif, prix: { go, sp95 } (millièmes arrondis) | null, qualite: { utilises, ecartes, residuMaxEuros, ecartTypeEuros },
//        ecartes: [{ date, quart, motif }], prixProbablementChange, exploitable }
const TOLERANCE_EUROS = 0.10;         // un montant arrondi au centime : l'écart normal d'un quart sain est inférieur à 1 centime ; au-delà de 10 centimes le quart est suspect
const SEUIL_COLINEARITE = 1e-3;       // 1 - cos² entre la colonne GO et la colonne SP95 ; sous ce seuil les deux carburants sont vendus dans la même proportion
function moindresCarres(qs) {
  let sgg = 0, sss = 0, sgs = 0, sgm = 0, ssm = 0;
  qs.forEach(q => { sgg += q.go_l * q.go_l; sss += q.sp95_l * q.sp95_l; sgs += q.go_l * q.sp95_l; sgm += q.go_l * q.montant; ssm += q.sp95_l * q.montant; });
  const det = sgg * sss - sgs * sgs;
  const colin = sgg > 0 && sss > 0 ? det / (sgg * sss) : 0;   // 0 = colonnes proportionnelles, 1 = indépendantes
  if (!(colin > SEUIL_COLINEARITE)) return { colineaire: true, mesure: colin };
  return { colineaire: false, mesure: colin, go: (sgm * sss - ssm * sgs) / det, sp95: (ssm * sgg - sgm * sgs) / det };
}
function deduirePrixDuMois(quarts) {
  const ecartes = [];
  let util = [];
  (quarts || []).forEach(q => {
    const id = { date: q.date, quart: q.quart };
    // TROIS cas pour le GNR : 0 saisi (vente nulle normale : le quart est UTILISÉ, le terme GNR vaut zéro), litrage absent null (on ne sait pas si du GNR a été vendu : écarté),
    // quart manquant (absent de l'entrée : ni utilisé ni écarté ici, c'est la qualification du jour qui le compte).
    if (q.gnr_l == null && q.go_l != null && q.sp95_l != null && q.montant != null) ecartes.push({ ...id, motif: 'gnr_non_renseigne' });
    else if (q.go_l == null || q.sp95_l == null || q.montant == null) ecartes.push({ ...id, motif: 'donnee_non_renseignee' });
    else if (Number(q.gnr_l) > 0) ecartes.push({ ...id, motif: 'vend_du_gnr' });
    else if (Number(q.go_l) === 0 && Number(q.sp95_l) === 0) ecartes.push({ ...id, motif: 'aucune_vente' });
    else util.push({ ...id, go_l: Number(q.go_l), sp95_l: Number(q.sp95_l), montant: Number(q.montant) });
  });
  const fin = (statut, motif, extra) => ({ statut, motif, prix: null, qualite: { utilises: util.length, ecartes: ecartes.length, residuMaxEuros: null, ecartTypeEuros: null }, ecartes, prixProbablementChange: false, exploitable: false, ...extra });
  if (util.length < 2) return fin('impossible', 'moins_de_2_quarts_utilisables');
  const rob = ajusterRobuste(util);
  if (rob.colineaire) return fin('impossible', rob.motif === 'colinearite' ? 'colinearite' : 'colinearite_apres_retrait', { mesureColinearite: rob.mesure });
  rob.retires.forEach(r => ecartes.push({ date: r.date, quart: r.quart, motif: 'ecart_aberrant' }));
  util = rob.util;
  const fit = rob.fit;
  const res = util.map(q => Math.abs(q.montant - (fit.go * q.go_l + fit.sp95 * q.sp95_l)));
  const rMax = Math.max.apply(null, res), sigma = Math.sqrt(res.reduce((a, r) => a + r * r, 0) / res.length);
  // prix changé en cours de mois : ajustement robuste séparé sur la 1re et la 2e moitié chronologique (le tri robuste est fait DANS chaque moitié, donc une faute de frappe ne passe pas
  // pour un changement) ; un écart de plus d'un demi-centime par litre entre les deux moitiés trahit un changement.
  const tousUtilisables = (quarts || []).filter(q => q.go_l != null && q.sp95_l != null && q.montant != null && q.gnr_l != null && !(Number(q.gnr_l) > 0) && !(Number(q.go_l) === 0 && Number(q.sp95_l) === 0))
    .map(q => ({ date: q.date, quart: q.quart, go_l: Number(q.go_l), sp95_l: Number(q.sp95_l), montant: Number(q.montant) }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : String(a.quart).localeCompare(String(b.quart))));
  const m = Math.floor(tousUtilisables.length / 2), r1 = ajusterRobuste(tousUtilisables.slice(0, m)), r2 = ajusterRobuste(tousUtilisables.slice(m));
  const change = m >= 2 && !r1.colineaire && !r2.colineaire && (Math.abs(r1.fit.go - r2.fit.go) > 0.005 || Math.abs(r1.fit.sp95 - r2.fit.sp95) > 0.005);
  const nAber = ecartes.filter(e => e.motif === 'ecart_aberrant').length, part = nAber / (util.length + nAber);
  const exploitable = !change && rMax <= TOLERANCE_EUROS && part <= 0.25;
  const r3 = (x) => Math.round(x * 1000) / 1000;
  return {
    statut: 'deduit', motif: change ? 'prix_probablement_change_en_cours_de_mois' : (part > 0.25 ? 'trop_de_quarts_aberrants' : null),
    prix: change ? null : { go: r3(fit.go), sp95: r3(fit.sp95) },
    parMoitie: change ? { premiere: { go: r3(r1.fit.go), sp95: r3(r1.fit.sp95) }, seconde: { go: r3(r2.fit.go), sp95: r3(r2.fit.sp95) } } : null,
    qualite: { utilises: util.length, ecartes: ecartes.length, residuMaxEuros: rMax, ecartTypeEuros: sigma },
    ecartes, prixProbablementChange: change, exploitable,
  };
}
// Ajustement avec retrait un par un du pire résidu tant qu'il dépasse la tolérance et qu'il reste au moins 2 quarts ; chaque retrait est rendu pour être signalé.
function ajusterRobuste(qs) {
  let util = qs.slice(); const retires = [];
  let fit = moindresCarres(util);
  if (fit.colineaire) return { colineaire: true, motif: 'colinearite', mesure: fit.mesure };
  for (let tour = 0; tour < qs.length; tour++) {
    const res = util.map(q => Math.abs(q.montant - (fit.go * q.go_l + fit.sp95 * q.sp95_l)));
    const pire = res.indexOf(Math.max.apply(null, res));
    if (res[pire] <= TOLERANCE_EUROS || util.length <= 2) break;
    retires.push(util[pire]); util = util.filter((_, i) => i !== pire);
    const f2 = moindresCarres(util);
    if (f2.colineaire) return { colineaire: true, motif: 'colinearite_apres_retrait', mesure: f2.mesure };
    fit = f2;
  }
  return { colineaire: false, fit, util, retires };
}

module.exports = { intervallesDepuisQuarts, arrondirEuros, detailArrondi, libelleEcartArrondi, CAS_ESTIMATION, intervalleDepuisCas, deduirePrixDuMois, Fr, E, ZERO, agreger, variationCarburant, analyser, fenetres, libelleDates, qualifierPeriode, chargerQualification, chargerMoteurCarburant, cmpAuxVentes };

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

  // ---- Prix du mois déduits des quarts (données FICTIVES : Station A) ----
  const jolis = (n, pGo, pSp, dep) => { // n jours, 2 quarts par jour, litres variés non proportionnels, montant au centime
    const out = [];
    for (let j = 1; j <= n; j++) for (let q = 1; q <= 2; q++) {
      const go = 800 + ((j * 137 + q * 311) % 700), sp = 1000 + ((j * 211 + q * 97) % 900);
      const d = '2026-12-' + String(j).padStart(2, '0');
      const p1 = typeof pGo === 'function' ? pGo(j) : pGo, p2 = typeof pSp === 'function' ? pSp(j) : pSp;
      out.push({ date: d, quart: q, go_l: go, sp95_l: sp, gnr_l: 0, montant: Math.round((go * p1 + sp * p2) * 100) / 100 });
    }
    return out;
  };
  const propre = deduirePrixDuMois(jolis(28, 1.754, 1.765));
  assert.deepStrictEqual(propre.prix, { go: 1.754, sp95: 1.765 }); assert.strictEqual(propre.exploitable, true); assert.strictEqual(propre.ecartes.length, 0);
  assert.ok(propre.qualite.residuMaxEuros < 0.01);
  // quart GNR : écarté avec motif, prix inchangés
  const avecGnr = jolis(28, 1.754, 1.765); avecGnr[5].gnr_l = 40; avecGnr[5].montant += 48;
  const rg = deduirePrixDuMois(avecGnr);
  assert.deepStrictEqual(rg.ecartes.map(e => e.motif), ['vend_du_gnr']); assert.deepStrictEqual(rg.prix, { go: 1.754, sp95: 1.765 });
  // GNR zéro partout (cas courant déclaré) : aucun écart
  // prix changé au 15 : indicateur levé, jamais exploitable
  const change = deduirePrixDuMois(jolis(28, j => (j < 15 ? 1.754 : 1.80), j => (j < 15 ? 1.765 : 1.81)));
  assert.strictEqual(change.prixProbablementChange, true); assert.strictEqual(change.exploitable, false);
  // quart aberrant (faute de frappe sur le montant) : signalé, jamais corrigé, prix exacts
  const aber = jolis(28, 1.754, 1.765); const montantSaisi = aber[10].montant; aber[10].montant = montantSaisi + 300;
  const ra = deduirePrixDuMois(aber);
  assert.deepStrictEqual(ra.ecartes, [{ date: aber[10].date, quart: aber[10].quart, motif: 'ecart_aberrant' }]); assert.deepStrictEqual(ra.prix, { go: 1.754, sp95: 1.765 });
  assert.strictEqual(aber[10].montant, montantSaisi + 300, 'la donnée d\'entrée n\'est jamais modifiée');
  // moins de 2 quarts utilisables
  const peu = deduirePrixDuMois(jolis(1, 1.754, 1.765).slice(0, 1));
  assert.strictEqual(peu.statut, 'impossible'); assert.strictEqual(peu.motif, 'moins_de_2_quarts_utilisables'); assert.strictEqual(peu.prix, null);
  const tousGnr = deduirePrixDuMois(jolis(5, 1.754, 1.765).map(q => ({ ...q, gnr_l: 10 })));
  assert.strictEqual(tousGnr.motif, 'moins_de_2_quarts_utilisables');
  // colinéarité : SP95 toujours vendu dans la même proportion que le GO (ou un seul carburant vendu)
  const colin = deduirePrixDuMois(jolis(10, 1.754, 1.765).map(q => ({ ...q, sp95_l: q.go_l * 1.25, montant: Math.round((q.go_l * 1.754 + q.go_l * 1.25 * 1.765) * 100) / 100 })));
  assert.strictEqual(colin.statut, 'impossible'); assert.strictEqual(colin.motif, 'colinearite');
  const unSeul = deduirePrixDuMois(jolis(10, 1.754, 1.765).map(q => ({ ...q, sp95_l: 0, montant: Math.round(q.go_l * 1.754 * 100) / 100 })));
  assert.strictEqual(unSeul.motif, 'colinearite');
  // donnée non renseignée : écartée, jamais un zéro
  const nr = jolis(28, 1.754, 1.765); nr[3].go_l = null;
  assert.deepStrictEqual(deduirePrixDuMois(nr).ecartes.map(e => e.motif), ['donnee_non_renseignee']);
  console.log('OK : prix du mois déduits : mois propre, quart GNR, prix changé en cours de mois, quart aberrant, moins de 2 quarts, colinéarité, donnée absente');

  // ---- ÉTAT « ESTIMÉE » : un coût (ou un prix) estimé ne devient jamais une marge confirmée ----
  const confirme = analyser(recette);
  assert.deepStrictEqual([confirme.etats.totalEstime, confirme.etats.ctEstime, confirme.etats.ecartReferenceEstime, confirme.etats.variationEstimee, confirme.etats.couvertureConfirmee], [false, false, false, false, 1]);
  Object.keys(CAS_ESTIMATION).forEach(cas => {
    const porteCout = CAS_ESTIMATION[cas].porte === 'cout';
    // 10 000 des 70 000 L de GO de DÉCEMBRE reposent sur le cas ; mêmes valeurs que la recette (seule la mention change)
    const go = { ref: recette.go.ref, per: [intervalleDepuisCas({ litres: 10000, prixVente: 1754, cout: 1610 }, cas), { litres: 60000, prixVente: 1754, cout: 1610 }] };
    const e = analyser({ go, sp95: recette.sp95, gnr: recette.gnr });
    assert.ok(e.variation.egal(confirme.variation) && e.margePer.egal(confirme.margePer), 'valeurs inchangées : ' + cas);
    assert.strictEqual(e.etats.totalEstime, true, 'total estimé : ' + cas);
    assert.strictEqual(e.etats.ctEstime && e.etats.ecartReferenceEstime && e.etats.variationEstimee, true, 'ct/L, écart à 14 ct/L, variation estimés : ' + cas);
    assert.strictEqual(e.parCarburant.go.per.estimee, true); assert.strictEqual(e.parCarburant.sp95.per.estimee, false); assert.strictEqual(e.parCarburant.gnr.per.estimee, false);
    assert.strictEqual(e.parCarburant.sp95.effetsEstimes.achat, false, 'un carburant confirmé le reste');
    // effets du GO : Vente dépend des prix, Achat des coûts des deux côtés, Volume du prix et du coût de la RÉFÉRENCE (confirmée ici)
    assert.deepStrictEqual(e.parCarburant.go.effetsEstimes, { vente: !porteCout, achat: porteCout, volume: false }, 'effets : ' + cas);
    assert.strictEqual(e.etats.couvertureConfirmee, 150000 / 160000);
    assert.strictEqual(e.etats.litresConfirmes, 150000n);
    // la même règle de l'autre côté : la RÉFÉRENCE estimée rend la variation estimée et les effets Achat et Volume estimés (coût) ou Vente et Volume (prix), pas le total de la période
    const goRef = { ref: [intervalleDepuisCas({ litres: 10000, prixVente: 1764, cout: 1600 }, cas), { litres: 60000, prixVente: 1764, cout: 1600 }], per: recette.go.per };
    const er = analyser({ go: goRef, sp95: recette.sp95, gnr: recette.gnr });
    assert.strictEqual(er.etats.variationEstimee, true); assert.strictEqual(er.etats.totalEstime, false, 'la marge de la période reste confirmée');
    assert.deepStrictEqual(er.parCarburant.go.effetsEstimes, { vente: !porteCout, achat: porteCout, volume: true });
  });
  // les motifs du CMP à la vente (cmpAuxVentes) sont des cas d'estimation
  ['livraison_dans_le_quart', 'livraison_sans_cout'].forEach(m => assert.ok(CAS_ESTIMATION[m]));
  console.log('OK : état « estimée » : ' + Object.keys(CAS_ESTIMATION).length + ' cas d\'estimation, total, ct/L, écart à 14 ct/L, variation et effets Vente, Achat, Volume ; valeurs inchangées ; couverture 93,75 %');

  // ---- ARRONDI : une seule fois, à l'affichage ; le total n'est jamais la somme des lignes arrondies ----
  const dr = detailArrondi({ go: new Fr(10400n), sp95: new Fr(10400n), gnr: new Fr(10400n) }, new Fr(31200n)); // trois marges de 10,40 € ; total exact 31,20 €
  assert.strictEqual(dr.sommeDesLignesAffichees, 30n); assert.strictEqual(dr.totalAffiche, 31n, 'total = arrondi du total exact, PAS la somme des arrondis (30)');
  assert.strictEqual(dr.ecartArrondi, 1n); assert.ok(libelleEcartArrondi(dr.ecartArrondi).startsWith('Écart d\'arrondi : +1 €'));
  const d2 = detailArrondi({ a: new Fr(10600n), b: new Fr(10600n) }, new Fr(21200n)); // 10,60 + 10,60 = 21,20 ; lignes 11 + 11 = 22 ; total 21 : écart -1
  assert.strictEqual(d2.totalAffiche, 21n); assert.strictEqual(d2.ecartArrondi, -1n); assert.ok(libelleEcartArrondi(d2.ecartArrondi).includes('−1 €'));
  assert.strictEqual(arrondirEuros(new Fr(-10500n)), -11n, 'demi vers l\'extérieur de zéro'); assert.strictEqual(arrondirEuros(new Fr(10500n)), 11n);
  const dRec = detailArrondi({ go: confirme.parCarburant.go.per.marge, sp95: confirme.parCarburant.sp95.per.marge, gnr: confirme.parCarburant.gnr.per.marge }, confirme.margePer);
  assert.strictEqual(dRec.ecartArrondi, 0n); assert.strictEqual(libelleEcartArrondi(dRec.ecartArrondi), null, 'recette : aucun écart, rien d\'écrit');
  // le total affiché de la période ne dépend pas des lignes : même résultat si on change l'ordre ou le nombre de lignes affichées
  assert.strictEqual(detailArrondi({ x: confirme.margePer }, confirme.margePer).totalAffiche, dRec.totalAffiche);
  console.log('OK : arrondi : total = arrondi du total exact (31 et non 30), écart d\'arrondi libellé, demi vers l\'extérieur de zéro, recette sans écart');

  // ---- GNR : 0 saisi, litrage absent, quart manquant : trois cas distincts ----
  const base = jolis(28, 1.754, 1.765);
  const zero = deduirePrixDuMois(base);                                         // gnr_l = 0 partout : vente nulle NORMALE
  assert.strictEqual(zero.qualite.utilises, 56); assert.strictEqual(zero.ecartes.length, 0); assert.strictEqual(zero.exploitable, true);
  const absent = base.map(q => ({ ...q })); absent[7].gnr_l = null;               // litrage GNR non renseigné : on ne sait pas
  const ra2 = deduirePrixDuMois(absent);
  assert.deepStrictEqual(ra2.ecartes, [{ date: absent[7].date, quart: absent[7].quart, motif: 'gnr_non_renseigne' }]); assert.strictEqual(ra2.qualite.utilises, 55);
  const manquant = base.filter((_, i) => i !== 7);                               // quart manquant : absent de l'entrée
  const rm = deduirePrixDuMois(manquant);
  assert.strictEqual(rm.ecartes.length, 0); assert.strictEqual(rm.qualite.utilises, 55);
  assert.deepStrictEqual(rm.prix, zero.prix, 'un quart de moins ne change pas le prix retrouvé');
  // un quart à 0 saisi n'est JAMAIS classé « non confirmé » : sa seule présence ne change ni l'état ni la qualité
  assert.strictEqual(zero.motif, null);
  // qualification du jour (vraie règle) : 0 renseigné = complet ; null = litrage non renseigné ; quart absent = quart manquant
  const QQ = chargerQualification(), qts = QQ.quartsAttendusDepuisHoraires({ quart1: {}, quart2: {} });
  const LL = (quart, g) => ({ quart: String(quart), litrage_gazole: 900 + quart * 50, litrage_sp95: 1000 + quart * 30, litrage_gnr: g });
  const j0 = QQ.qualifierJourVentes([LL(1, 0), LL(2, 0)], qts), jn = QQ.qualifierJourVentes([LL(1, null), LL(2, 0)], qts), jm = QQ.qualifierJourVentes([LL(1, 0)], qts);
  assert.strictEqual(j0.ventes.gnr, 0); assert.strictEqual(JSON.stringify(j0.litrageAbsent), '[]'); assert.strictEqual(j0.qualite, 'complete');
  assert.strictEqual(jn.ventes.gnr, null); assert.strictEqual(JSON.stringify(jn.litrageAbsent), '["gnr"]');
  assert.strictEqual(jm.ventes.gnr, null); assert.strictEqual(JSON.stringify(jm.quartsManquants), '["2"]');
  console.log('OK : GNR : 0 saisi (vente nulle normale, quart utilisé), litrage absent (écarté, motif gnr_non_renseigne), quart manquant (absent) : trois cas distincts');

  // ---- Prix de référence du fournisseur : repli estimé ; prix facturé : confirmé ; jamais de reconduction silencieuse ----
  const repli = analyser({ go: { ref: recette.go.ref, per: [intervalleDepuisCas({ litres: 70000, prixVente: 1754, cout: 1610 }, 'cout_repli_reference_fournisseur')] }, sp95: recette.sp95, gnr: recette.gnr });
  assert.strictEqual(repli.etats.totalEstime, true); assert.strictEqual(repli.parCarburant.go.per.estimee, true); assert.strictEqual(repli.parCarburant.sp95.per.estimee, false);
  assert.strictEqual(repli.etats.couvertureConfirmee, 90000 / 160000);
  assert.ok(repli.margePer.egal(confirme.margePer), 'le repli ne change pas la valeur, seulement la mention');
  console.log('OK : repli sur le prix de référence du fournisseur : marge estimée, couverture 56,25 %, valeur inchangée');

  // ---- UN QUART QUI VEND DU GNR n'est jamais exclu de la marge (seulement de deduirePrixDuMois) ----
  const qm = [
    { date: '2026-12-01', quart: 1, go_l: 900, sp95_l: 1000, gnr_l: 0 },
    { date: '2026-12-01', quart: 2, go_l: 800, sp95_l: 900, gnr_l: 40 },      // vend du GNR
    { date: '2026-12-02', quart: 1, go_l: 700, sp95_l: 1100, gnr_l: 25 },     // vend du GNR
  ];
  const prixM = { go: 1754, sp95: 1765, gnr: 1200 }, coutM = { go: 1610, sp95: 1630, gnr: 1100 };
  const iv = intervallesDepuisQuarts(qm, prixM, coutM);
  const litresDe = (c) => iv[c].reduce((a, i) => a + i.litres, 0);
  assert.deepStrictEqual([litresDe('go'), litresDe('sp95'), litresDe('gnr')], [2400, 3000, 65], 'tous les litres comptent, quarts GNR compris');
  const mq = analyser({ go: { ref: [], per: iv.go }, sp95: { ref: [], per: iv.sp95 }, gnr: { ref: [], per: iv.gnr } });
  assert.strictEqual(eur(mq.parCarburant.gnr.per.marge), 65 * 0.1, 'le GNR vendu compte à son prix et à son coût');
  assert.strictEqual(Number(mq.litresPer), 2400 + 3000 + 65);
  // mutant : exclure de la marge les quarts à GNR > 0 -> les litres de GO et de SP95 de ces quarts disparaîtraient
  const mutant = intervallesDepuisQuarts(qm.filter(q => !(q.gnr_l > 0)), prixM, coutM);
  assert.notStrictEqual(mutant.go.reduce((a, i) => a + i.litres, 0), litresDe('go'), 'le mutant « exclure les quarts GNR » change les litres de GO : l\'épreuve doit le voir');
  // la qualification du jour (vraie règle) ne les écarte pas non plus : le GNR vendu est un total, pas un null
  const QG = chargerQualification(), qG = QG.quartsAttendusDepuisHoraires({ quart1: {}, quart2: {} });
  const jg = QG.qualifierJourVentes([{ quart: '1', litrage_gazole: 900, litrage_sp95: 1000, litrage_gnr: 0 }, { quart: '2', litrage_gazole: 800, litrage_sp95: 900, litrage_gnr: 40 }], qG);
  assert.deepStrictEqual([jg.ventes.go, jg.ventes.sp95, jg.ventes.gnr, jg.qualite], [1700, 1900, 40, 'complete']);
  // et deduirePrixDuMois, lui, l'écarte de SA régression seulement (motif vend_du_gnr), sans toucher aux données
  const dg = deduirePrixDuMois(jolis(28, 1.754, 1.765).map((q, i) => (i === 5 ? { ...q, gnr_l: 40, montant: q.montant + 48 } : q)));
  assert.deepStrictEqual(dg.ecartes.map(e => e.motif), ['vend_du_gnr']);
  console.log('OK : un quart qui vend du GNR compte dans la marge (litres de GO, SP95 et GNR) ; il n\'est écarté que de la déduction des prix');
}
