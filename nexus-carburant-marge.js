'use strict';
// MARGE-STOCK-CARBURANT (lot 2, code) : marge sur les ventes de carburant, variation (effets Vente, Achat, Volume), état « estimée » et périodes.
// LECTURE SEULE : ce module ne lit rien dans la base et n'écrit rien (aucun réseau, aucune horloge : « aujourd'hui » est un paramètre).
//
// NOYAU : copie TEXTUELLE des fonctions de référence de la fiche (docs/conception/maquettes/marge-stock-carburant-calculs.js, fiche #789 6d5a3744) :
// fractions exactes, agreger, variationCarburant, arrondi, analyser, fenetres, qualifierPeriode, cmpAuxVentes, intervallesDepuisQuarts, deduirePrixDuMois.
// Aucune seconde formule : le CMP de chaque vente vient de NexusCarburantMoteur.calculerCmpApresLivraison (via cmpAuxVentes).
// L'épreuve test_carburant_marge_identique_reference.js compare le TEXTE de chaque fonction et ses résultats à ceux de la référence.
// ASSEMBLAGE (après le noyau) : transforme les lignes lues (quarts, livraisons, tarifs) en intervalles ; il ne contient aucune formule de marge.
(function (global) {
// ÉCHELLE DU COÛT ET DU PRIX (LOT D, décision 5 du gérant, 30/12) : le noyau compte en CENT-MILLIÈMES d'euro par litre (5 décimales), au lieu des millièmes de la référence.
// C'est la SEULE constante d'échelle. Elle n'apparaît que dans trois lignes du noyau (euros(), arrondirEuros, analyser : 14 ct/L) ; l'épreuve
// test_carburant_marge_identique_reference.js retrouve le texte de la référence APRÈS substitution de ces trois lignes et rejoue ses cas à cette échelle.
const UNITE = 100000;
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
  // valeur en euros (le calcul interne est en cent-millièmes d'euro) ; pour l'AFFICHAGE seulement
  euros() { return Number(this.n) / Number(this.d) / UNITE; }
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
function arrondirEuros(f) { // f en cent-millièmes d'euro (Fr) -> euros entiers (BigInt), demi vers l'extérieur de zéro
  const num = f.n, den = f.d * BigInt(UNITE), neg = num < 0n, a = neg ? -num : num;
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
  const ref14 = BigInt(referenceCtParLitre === undefined ? 14 : referenceCtParLitre) * BigInt(UNITE / 100); // 14 ct/L = 14 000 cent-millièmes d'euro par litre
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
// quarts : [{ date, quart, go_l, sp95_l, gnr_l }] ; prix et cout : { go, sp95, gnr } dans l'unité du noyau, le cent-millième d'euro par litre (valeur unique pour le rejeu).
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


// ======================================================================================================================
// ASSEMBLAGE (propre à ce module) : des lignes lues vers les intervalles du noyau. Aucune formule de marge ici.
// ======================================================================================================================
const CLES = ['go', 'sp95', 'gnr'];
const CHAMP_LITRAGE = { go: 'litrage_gazole', sp95: 'litrage_sp95', gnr: 'litrage_gnr' };
const NOM_CARBURANT = { go: 'GO', sp95: 'SP95', gnr: 'GNR' };
const enUnite = (euros) => Math.round(Number(euros) * UNITE);                // €/L -> cent-millièmes d'euro par litre (entier ; un coût à 5 décimales est conservé, LOT D)
const litresEntiers = (l) => Math.round(Number(l));                          // le noyau exige des litres entiers (BigInt) : ANCIEN chemin seulement, le chemin exact ne l'utilise plus
// LITRES EXACTS (décision du gérant du 01/01, défaut « CA sur litres arrondis ») : le CA, le coût, la marge et la marge au litre portent sur les litres EXACTS de chaque quart ; l'arrondi est celui de l'affichage.
// FrL : une fraction exacte qui se lit aussi comme un nombre (valueOf), si bien que `V > 0n`, `Number(V)` et les affichages existants continuent de fonctionner sans aucune conversion.
class FrL extends Fr { valueOf() { return Number(this.n) / Number(this.d); } toString() { return String(this.valueOf()); } }
const enFrL = (f) => new FrL(f.n, f.d);
function litresExacts(l) {   // nombre décimal (ou texte, ou fraction, ou BigInt) -> FrL exact ; absent = 0, comme l'ancien chemin
  if (l === null || l === undefined || l === '') return new FrL(0n);
  if (typeof l === 'bigint') return new FrL(l);
  if (typeof l === 'object' && l.n !== undefined && l.d !== undefined) return new FrL(BigInt(l.n), BigInt(l.d));
  let t = String(typeof l === 'number' ? l : String(l).trim().replace(',', '.'));
  if (/e/i.test(t)) t = Number(t).toFixed(12).replace(/0+$/, '').replace(/\.$/, '');
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(t); if (!m) throw new Error('litres invalides : ' + String(l));
  const dec = m[3] || ''; return new FrL(BigInt((m[1] || '') + m[2] + dec), 10n ** BigInt(dec.length));
}

function joursDe(debut, fin) { const out = []; for (let d = debut; d <= fin; d = (() => { const x = dt(d); x.setUTCDate(x.getUTCDate() + 1); return iso(x); })()) out.push(d); return out; }

// État du coût d'UNE ligne de réception (règle de la fiche 5.2, point 4, DÉCLARÉE par le gérant et Guardian ; la décision finale est la question 12 de la fiche).
// Confirmé : coût saisi à la main sur la ligne (prix choisi), ou tarif source « facture_fournisseur » du MÊME mois que la visite.
// Estimé : tarif « bareme » du même mois (repli sur le prix de référence du fournisseur), et tout tarif d'un mois antérieur (reconduction : jamais confirmé),
// « saisie_manager » ou « autre » (non revalorisés). Sans coût : la livraison n'a pas de coût (jamais zéro).
function etatCoutLigne(ligne, tarifSource, dateVisite) {
  if (ligne == null || ligne.cout == null) return { sansCout: true, estime: false, cas: null };
  if (ligne.override) return { sansCout: false, estime: false, cas: null };
  const memeMois = !!(tarifSource && tarifSource.date_effet && dateVisite && String(tarifSource.date_effet).slice(0, 7) === String(dateVisite).slice(0, 7));
  if (tarifSource && tarifSource.source_type === 'facture_fournisseur' && memeMois) return { sansCout: false, estime: false, cas: null };
  if (tarifSource && tarifSource.source_type === 'bareme' && memeMois) return { sansCout: false, estime: true, cas: 'cout_repli_reference_fournisseur' };
  return { sansCout: false, estime: true, cas: 'cout_non_revalorise' };
}

// Prix de vente applicable à une date : le tarif de vente en vigueur CE MOIS-LÀ (jamais le tarif d'aujourd'hui, jamais reconduit d'un mois antérieur : règle 2.2 de 5.2).
function prixVenteDuJour(M, tarifsCle, dateISO) {
  const avecPrix = (tarifsCle || []).filter(t => t && t.prix_vente_par_litre != null && String(t.date_effet).slice(0, 7) === dateISO.slice(0, 7));
  const t = M.resoudreTarifActifParmi(avecPrix, dateISO);
  return t ? enUnite(t.prix_vente_par_litre) : null;
}

// Prix retrouvés des quarts, mois par mois (deduirePrixDuMois, pure : elle PROPOSE, n'écrit rien). Rend { 'AAAA-MM': { go, sp95 } } dans l'unité du noyau (prix arrondis au millième avant conversion), seulement pour les mois exploitables.
function prixRetrouvesParMois(quarts) {
  const parMois = {};
  (quarts || []).forEach(q => { const m = String(q.date).slice(0, 7); (parMois[m] = parMois[m] || []).push({ date: q.date, quart: q.quart, go_l: q.litrage_gazole, sp95_l: q.litrage_sp95, gnr_l: q.litrage_gnr, montant: q.vente_piste }); });
  const out = {};
  Object.keys(parMois).forEach(m => { const r = deduirePrixDuMois(parMois[m]); if (r.statut === 'deduit' && r.exploitable && r.prix) out[m] = { go: enUnite(r.prix.go), sp95: enUnite(r.prix.sp95), qualite: r.qualite }; });
  return out;
}

function fusionnerCas(base, cas) { return base.cas ? { ...base, cas2: cas } : { ...base, cas }; }

// entrees : { aujourdhui, type, quarts, quartsAttendus, tarifs: {cle:[{id, date_effet, source_type, prix_vente_par_litre}]} (prix de vente),
//             instantane (format nexus-cout-stock-debut-mois/1 : stock du 1er, réceptions, relevés, tarifs d'achat), I (NexusCarburantCoutInstantane), cles, M, Q }.
// COÛT DES VENTES (lot 2 de MARGE-COUT-STOCK-DEBUT-MOIS, arbitrage A (ii) de Guardian) : le coût de chaque vente vient de la fonction pure coutDesVentesDuMois, par le module partagé I,
// depuis le stock du 1er du mois (premier entré, premier sorti pour GO et SP95, prix moyen pondéré pour le GNR). Aucune seconde formule de coût ici : ce texte assemble, il ne calcule pas le coût.
// Même forme de résultat qu'avant. Les causes nouvelles (chaîne interrompue, origine du prix à confirmer, écart de jauge, ventes manquantes) sont TRANSMISES dans `info.causesCout`, jamais affichées.
function analyserMarge(entrees) {
  const { aujourdhui, type, M, Q, instantane, I } = entrees;
  const cles = (entrees.cles || CLES).filter(c => CLES.indexOf(c) >= 0);
  const f = fenetres(type, aujourdhui);
  const quartsAttendus = entrees.quartsAttendus && entrees.quartsAttendus.length ? entrees.quartsAttendus : ['1', '2'];
  const parDate = {};
  (entrees.quarts || []).forEach(q => { (parDate[q.date] = parDate[q.date] || []).push(q); });
  const retrouves = prixRetrouvesParMois((entrees.quarts || []).filter(q => q.date >= f.refDebut && q.date <= f.fin));
  const calcul = entrees.calcul || I.calculer(instantane, { qualifier: Q.qualifierJourVentes });
  const parCle = {}, donnees = {};
  const dansFenetre = (d) => d >= f.refDebut && d <= f.fin;
  const fermes = I && typeof I.joursFermes === 'function' ? I.joursFermes(instantane) : {};
  const ligneAVendu = (r) => CLES.some(c => r[CHAMP_LITRAGE[c]] != null && Number(r[CHAMP_LITRAGE[c]]) > 0);
  // MOIS NON CALCULABLES (décision 5 du gérant, 01/01 : « Marge partielle · 5 mois sur 6 · Novembre non calculable »). Un mois dont le coût n'est pas calculable sort de la période POUR TOUS LES CARBURANTS
  // (les litres, la marge par litre et l'effet des tarifs portent alors sur les MÊMES mois). Un carburant sans aucun mois calculable reste écarté du total (motif « aucun coût »), comme avant.
  const moisDeFenetre = (d1, d2) => { const o = []; let [a, m] = d1.slice(0, 7).split('-').map(Number); const fin = d2.slice(0, 7); for (;;) { const k = a + '-' + pad(m); o.push(k); if (k >= fin) break; m++; if (m > 12) { m = 1; a++; } } return o; };
  const moisPer = moisDeFenetre(f.debut, f.fin);
  const moisAvecVentes = (cle, d1, d2) => { const s = new Set(); Object.keys(parDate).forEach(d => { if (d >= d1 && d <= d2 && parDate[d].some(r => r[CHAMP_LITRAGE[cle]] != null && Number(r[CHAMP_LITRAGE[cle]]) > 0)) s.add(d.slice(0, 7)); }); return Array.from(s).sort(); };
  const ncPer = {}, aucunCoutPer = {}, exclusPer = new Set(), qui = {};
  cles.forEach(c => { const cpc = coutsParVente(calcul, c), mv = moisAvecVentes(c, f.debut, f.fin); ncPer[c] = mv.filter(m => cpc.moisNonCalculables[m]); aucunCoutPer[c] = mv.length > 0 && ncPer[c].length === mv.length; });
  cles.filter(c => !aucunCoutPer[c]).forEach(c => ncPer[c].forEach(m => { exclusPer.add(m); (qui[m] = qui[m] || []).push(c); }));

  cles.forEach(cle => {
    const champ = CHAMP_LITRAGE[cle];
    const info = { cle, disponible: true, motifIndisponible: null, jours: { per: { total: 0, exclus: 0, motifs: {} }, ref: { total: 0, exclus: 0, motifs: {} } }, litresParCas: {}, quartsEstimes: 0, quartsTotal: 0, livraisonsSansCout: 0, joursEcartes: [], joursValorises: 0, moisSansPrix: [], litresVendusPer: 0n, valorise: null,
      coutsAbsents: { per: 0, ref: 0 }, causesCout: [], moisNonCalculables: {}, joursFermes: [], contradictions: [] };
    const cp = coutsParVente(calcul, cle);
    info.moisNonCalculables = cp.moisNonCalculables;
    const pz = instantane && instantane.pointZero && instantane.pointZero.lignes && instantane.pointZero.lignes[cle];
    if (pz && !Object.keys(info.moisNonCalculables || {}).some((m) => info.moisNonCalculables[m] === 'stock_depart_incoherent')) info.stockInitial = { cout: Number(pz.cout), litresStock: Math.round(Number(pz.litres)), dateRef: String(instantane.pointZero.date) };
    info.livraisonsSansCout = ((instantane && instantane.receptions) || []).filter(r => r.carburant === cle && dansFenetre(r.date_visite) && ['en_cours', 'annulee_doublon'].indexOf(r.statut) < 0 && r.cout_achat_par_litre == null).length;
    // 2. ventes retenues (jours complets pour ce carburant), période et référence ; jours écartés comptés avec leur motif
    const ventes = [];
    [['per', f.debut, f.fin], ['ref', f.refDebut, f.refFin]].forEach(([cote, d1, d2]) => {
      joursDe(d1, d2).forEach(d => {
        if (cote === 'per' && exclusPer.has(d.slice(0, 7))) return;   // mois non calculable : hors période pour tous les carburants (voir exclusPer)
        const rows = parDate[d] || [];
        // FERMETURE DÉCLARÉE (station_fermetures, ligne non annulée) : ce jour n'a ni caisse, ni shift, ni relevé. Il n'est PAS attendu : ni « quart manquant », ni jour compté, ni caisse à zéro créée.
        // Des ventes malgré la fermeture sont une CONTRADICTION : transmise (jamais ignorée en silence) ; le jour est alors traité comme un jour ordinaire (aucune vente n'est écartée sans le dire).
        const ferme = fermes[d];
        if (ferme) {
          if (!rows.some(ligneAVendu)) { info.joursFermes.push({ date: d, cote, motif: 'fermeture_declaree', fermeture: ferme }); return; }
          info.contradictions.push({ date: d, cote, motif: 'ventes_un_jour_ferme', fermeture: ferme, quarts: rows.filter(ligneAVendu).map(r => String(r.quart)).filter((q, i, a) => a.indexOf(q) === i).sort() });
        }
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
            info.joursEcartes.push({ date: d, quarts, motif, quartsSaisis: quartsLignes, journeeEntiere: true });   // la journée ENTIÈRE est hors marge, y compris les quarts bien saisis (quartsSaisis) : aucune vente n'est reconstituée sans pièce
          }
          return;
        }
        rows.forEach(r => { ventes.push({ date: d, quart: Number(r.quart), quartTexte: String(r.quart), litres: litresExacts(r[champ]), cote }); });
      });
    });
    info.litresVendusPer = ventes.filter(v => v.cote === 'per').reduce((s, v) => enFrL(s.plus(v.litres)), new FrL(0n));   // MARGE-DETAIL : les litres des jours retenus, pour un carburant sans coût (aucune marge)
    // Aucune vente de ce carburant n'a de coût dans la fonction pure (ni stock du 1er, ni mois calculable) : pas de marge, motif existant « aucun coût ».
    if (!Object.keys(cp.parVente).length) { info.disponible = false; info.motifIndisponible = 'aucun_cout'; parCle[cle] = info; return; }
    const intervalles = { per: [], ref: [] };
    let sansPrix = 0;
    const parJour = {}, parMois = {}, causes = new Set(), causesQte = new Set(), moisVendus = new Set();   // MARGE-DETAIL : par jour de la période, quarts retenus et quarts valorisés ; par mois, quarts sans prix de vente
    ventes.forEach(v => {
      if (v.cote === 'per') { const pj = parJour[v.date] = parJour[v.date] || { n: 0, ok: 0 }; pj.n++; }
      const c = cp.parVente[v.date + '#' + v.quartTexte];
      let base = { litres: v.litres, prixVente: null, coutExact: c ? c.coutExact : null };
      const cas = c ? c.cas.slice() : [];
      if (c) { c.causes.forEach(x => causes.add(x)); c.causesQuantite.forEach(x => causesQte.add(x)); }
      // prix de vente
      const pv = prixVenteDuJour(M, entrees.tarifs && entrees.tarifs[cle], v.date);
      if (pv != null) base.prixVente = pv;
      else {
        const r = retrouves[v.date.slice(0, 7)];
        if (r && r[cle] != null) { base.prixVente = r[cle]; cas.push('prix_retrouve_non_confirme'); }
      }
      if (base.prixVente == null) {
        if (v.litres.n === 0n) { base.prixVente = 0; base.coutExact = ZERO; }        // une vente nulle n'a pas besoin de prix : jamais un jour écarté pour rien
        else { sansPrix++; info.jours[v.cote].motifs.prix_vente_absent = (info.jours[v.cote].motifs.prix_vente_absent || 0) + 1; if (v.cote === 'per') parMois[v.date.slice(0, 7)] = (parMois[v.date.slice(0, 7)] || 0) + 1; return; }
      }
      if (base.coutExact == null) { if (v.litres.n === 0n) base.coutExact = ZERO; else { info.coutsAbsents[v.cote]++; return; } }   // vente sans coût (mois non calculable) : jamais un coût inventé
      const uniques = Array.from(new Set(cas));
      let iv = { ...base };
      uniques.forEach(x => { iv = intervalleDepuisCas(iv, x); });
      if (c && c.estime) iv.coutEstime = true;                              // un mois estimé rend ses ventes estimées (la MENTION), même sans cas affichable ; la part confirmée, elle, vient des couches (ci-dessous)
      if (c && c.litresConfirmes) iv.litresConfirmesCout = c.litresConfirmes;   // litres venus de couches confirmées : une cause de quantité ne les efface pas
      iv.cas = uniques;
      info.quartsTotal++;
      if ((uniques.length || iv.coutEstime) && v.litres.n > 0n) { info.quartsEstimes++; uniques.forEach(x => { info.litresParCas[x] = (info.litresParCas[x] || 0) + Number(v.litres); }); }
      intervalles[v.cote].push(iv);
      if (v.cote === 'per') { parJour[v.date].ok++; if (v.litres.n > 0n) moisVendus.add(v.date.slice(0, 7)); }
    });
    info.causesCout = Array.from(causes).sort();
    info.moisVendus = Array.from(moisVendus).sort();   // les mois de la période où ce carburant a des ventes retenues (pour l'effet des tarifs)
    info.causesQuantite = Array.from(causesQte).sort();   // NOUVEAU : les causes de QUANTITÉ ou de STOCK (écart de jauge d'origine inconnue, relevé pendant un quart, ventes manquantes...), sous-ensemble de causesCout, dites à part
    if (info.coutsAbsents.per > 0) { info.disponible = false; info.motifIndisponible = 'aucun_cout'; parCle[cle] = info; return; }
    info.joursValorises = Object.keys(parJour).filter(d => parJour[d].ok === parJour[d].n).length;   // jours dont TOUS les quarts retenus sont entrés dans `valorise`
    info.moisSansPrix = Object.keys(parMois).sort().map(m => ({ mois: m, quarts: parMois[m] }));
    info.sansPrix = sansPrix;
    donnees[cle] = { per: intervalles.per, ref: intervalles.ref };
    // MARGE-DETAIL : la marge « sur les ventes valorisées » de CE carburant, par la MÊME fonction d'agrégation exacte (aucune seconde formule), sur ses seuls jours retenus.
    info.valorise = analyserExact({ [cle]: { ref: [], per: intervalles.per } }).parCarburant[cle].per;
    parCle[cle] = info;
  });

  // 4. total : un carburant incomplet sur la période sort du total (jamais un total partiel présenté comme total de la station)
  // Un jour exclu (quart manquant, litrage non renseigné, doublon) n'écarte PLUS le carburant du total : le jour est hors marge, le total est dit PARTIEL (décision 5 et consigne de Guardian 8292394277).
  const completPer = (c) => parCle[c].disponible && !(parCle[c].jours.per.motifs.prix_vente_absent) && parCle[c].jours.per.total - parCle[c].jours.per.exclus > 0;   // au moins un jour retenu : un carburant dont TOUS les jours sont exclus n'a aucune vente à compter
  const completRef = (c) => parCle[c].disponible && parCle[c].jours.ref.exclus === 0 && !(parCle[c].jours.ref.motifs.prix_vente_absent) && !parCle[c].coutsAbsents.ref;
  const aucunMois = moisPer.length > 0 && exclusPer.size === moisPer.length;   // aucun mois calculable : « Marge indisponible »
  const dansTotal = aucunMois ? [] : cles.filter(completPer);
  const ecartes = cles.filter(c => dansTotal.indexOf(c) < 0).map(c => ({ cle: c, nom: NOM_CARBURANT[c], motif: parCle[c].disponible ? (aucunMois ? 'mois_non_calculables' : 'jours_incomplets') : parCle[c].motifIndisponible, jours: parCle[c].jours.per.exclus, motifs: parCle[c].jours.per.motifs }));
  // PARTIEL (décision 5) : mois non calculables et jours exclus de la période. Un total partiel n'est JAMAIS comparé à une période complète (ni l'inverse) : la variation n'est pas calculée.
  const joursExclus = [].concat(...dansTotal.map(c => parCle[c].joursEcartes.map(j => ({ cle: c, date: j.date, quarts: j.quarts, motif: j.motif, quartsSaisis: j.quartsSaisis, journeeEntiere: j.journeeEntiere }))));
  const moisNonCalculables = Array.from(exclusPer).sort().map(m => ({ mois: m, cles: qui[m].slice(), motifs: qui[m].reduce((o, c) => { o[c] = (coutsParVente(calcul, c).moisNonCalculables || {})[m] || null; return o; }, {}) }));
  const partiel = { actif: moisNonCalculables.length > 0 || joursExclus.length > 0, aucunMois, mois: { total: moisPer.length, calculables: moisPer.length - exclusPer.size, nonCalculables: moisNonCalculables }, jours: joursExclus };
  const refPartielle = dansTotal.some(c => !completRef(c));
  const comparable = dansTotal.length > 0 && !partiel.actif && dansTotal.every(completRef);
  const motifsComparaison = comparable ? [] : dansTotal.filter(c => !completRef(c)).map(c => ({ cle: c, nom: NOM_CARBURANT[c], jours: parCle[c].jours.ref.exclus, motifs: parCle[c].jours.ref.motifs }));
  let analyse = null;
  if (dansTotal.length) {
    const d = {};
    dansTotal.forEach(c => { d[c] = comparable ? donnees[c] : { ref: [], per: donnees[c].per }; });
    analyse = analyserExact(d);
  }
  // MARGE-DETAIL : signal « à vérifier : saisi à 0 », sans effet sur le calcul. Un quart de la période où GO ou SP95 est saisi à 0 alors que l'autre (GO ou SP95)
  // est vendu sur ce même quart. Le GNR (ventes rares) n'est ni porteur du zéro ni référence. Le litrage reste compté à 0 ; une valeur absente (null) n'est jamais un zéro.
  // EFFET DES CHANGEMENTS DE TARIF (décision 3) : addition, mois par mois, des effets EXACTS de la fonction pure (aucun calcul de coût ici), sur les mêmes mois que le total. Un effet non calculable : « Indisponible », jamais 0.
  const FrN = (x) => new Fr(BigInt(x.n) * BigInt(UNITE), BigInt(x.d));   // euros exacts de la fonction pure -> cent-millièmes d'euro du noyau (changement d'unité, pas un calcul)
  const parCarbEffet = {};
  dansTotal.forEach(c => {
    const syn = coutsParVente(calcul, c).syntheses || {};
    // Une seule voix : la mention de source suit la CONFIRMATION couche par couche (trace `facture` de la ligne), jamais la source du tarif du mois. Classement sans calcul : 'facture' | 'partielle' | 'non_confirmee' | 'aucune_livraison'.
    const classerSourceConfirmation = (pc) => {
      const liv = (pc || []).filter(x => x.origine === 'livraison' && x.litres > 0), fact = liv.filter(x => x.source && x.source.code === 'facture_fournisseur'), autres = liv.filter(x => !(x.source && x.source.code === 'facture_fournisseur'));
      if (!liv.length) return { etat: 'aucune_livraison', autre: null };
      return { etat: !autres.length ? 'facture' : (fact.length ? 'partielle' : 'non_confirmee'), autre: autres.length ? autres[0].source : null };
    };
    const parMois = (parCle[c].moisVendus || []).map(m => { const s = syn[m], e = s && s.effetTarif; return e && e.disponible && e.exact ? { mois: m, disponible: true, marge: FrN(e.exact.margeEur), source: e.sourceTarif || null, parCouche: e.parCouche || null, confirmationSource: classerSourceConfirmation(e.parCouche) } : { mois: m, disponible: false, motif: e && e.motif ? e.motif : 'synthese_absente' }; });
    const ok = parMois.length > 0 && parMois.every(x => x.disponible);
    parCarbEffet[c] = { disponible: ok, marge: ok ? parMois.reduce((s, x) => s.plus(x.marge), ZERO) : null, parMois, motif: ok ? null : (parMois.length ? (parMois.find(x => !x.disponible) || {}).motif : 'aucune_vente') };
  });
  // RÈGLE (décision du gérant relayée par Guardian sur #817, 02/01/2027) : un carburant SANS VENTE sur la période (aucun mois vendu) sort du total de l'effet des tarifs comme des litres, il est NOMMÉ (`sansVente`),
  // et il ne rend JAMAIS le total indisponible. « Indisponible » reste réservé au cas où AUCUN carburant vendu n'a d'effet calculable. Un carburant VENDU dont l'effet n'est pas calculable est NOMMÉ (`nonCalculables`,
  // avec son motif) : le total est alors celui des autres carburants, marqué partiel (`partiel`), jamais un zéro ni un silence.
  const nomDe = (c) => NOM_CARBURANT[c] || c;
  const sansVente = dansTotal.filter(c => parCarbEffet[c].parMois.length === 0).map(c => ({ cle: c, nom: nomDe(c) }));
  const vendus = dansTotal.filter(c => parCarbEffet[c].parMois.length > 0);
  const calculables = vendus.filter(c => parCarbEffet[c].disponible);
  const nonCalculables = vendus.filter(c => !parCarbEffet[c].disponible).map(c => ({ cle: c, nom: nomDe(c), motif: parCarbEffet[c].motif }));
  // un carburant vendu mais écarté du total de la marge (jours incomplets, coût absent, mois non calculable) n'a pas d'effet calculable non plus : nommé lui aussi
  cles.filter(c => dansTotal.indexOf(c) < 0 && parCle[c].litresVendusPer && Number(parCle[c].litresVendusPer) > 0).forEach(c => { const e = ecartes.find(x => x.cle === c); nonCalculables.push({ cle: c, nom: nomDe(c), motif: e ? e.motif : 'ecarte_du_total' }); });
  const effetOk = calculables.length > 0;
  const effetTarif = { disponible: effetOk, partiel: effetOk && nonCalculables.length > 0, marge: effetOk ? calculables.reduce((s, c) => s.plus(parCarbEffet[c].marge), ZERO) : null, parCarburant: parCarbEffet, sansVente, nonCalculables };
  // JAUGEAGES à vérifier (écart de plus de 3 % du stock attendu, décision 2), par carburant et par mois de la période ; la date est celle du relevé du 1er
  const jaugeages = [];
  dansTotal.forEach(c => { const syn = coutsParVente(calcul, c).syntheses || {}; moisPer.filter(m => !exclusPer.has(m)).forEach(m => { const ee = syn[m] && syn[m].effetEcart; if (ee && ee.disponible && ee.jaugeageAVerifier) jaugeages.push({ cle: c, mois: m, date: m + '-01', ecartL: ee.ecartL, ecartPct: ee.ecartPct }); }); });
  const syntheses = {}; cles.forEach(c => { syntheses[c] = coutsParVente(calcul, c).syntheses || {}; });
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
  // Jours de fermeture déclarée et contradictions, une seule fois par jour (tous carburants confondus), transmis tels quels
  const uniques = (liste) => { const vus = {}; return liste.filter(x => { const k = x.cote + '#' + x.date; if (vus[k]) return false; vus[k] = true; return true; }).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)); };
  const joursFermes = uniques([].concat(...cles.map(c => parCle[c].joursFermes))), contradictions = uniques([].concat(...cles.map(c => parCle[c].contradictions)));
  return { fenetre: f, cles, parCarburant: parCle, dansTotal, ecartes, comparable, motifsComparaison, partiel, refPartielle, effetTarif, jaugeages, syntheses, moisPer, analyse, quartsAttendus, retrouves, signaux, joursFermes, contradictions };
}


// ---------- 3 bis. CHEMIN DE COÛT EXACT (décision du gérant du 01/01, arbitrage A (ii) de Guardian) ----------
// AJOUTÉ à côté du noyau, l'ancien chemin (agreger, analyser : coût par litre ENTIER en cent-millièmes) est INCHANGÉ. Le coût du chemin exact vient de la fonction pure
// coutDesVentesDuMois (fractions exactes) : chaque intervalle porte `coutExact` (Fr, cent-millièmes d'euro, pour TOUT l'intervalle) au lieu d'un coût entier par litre.
// Précision de calcul seulement : aucune règle métier (méthode, estimation, prix de vente) n'est touchée. Même forme de résultat que agreger / analyser.
function agregerExact(intervalles) {
  let V = new FrL(0n), R = ZERO, K = ZERO, litresCoutEst = new FrL(0n), litresPrixEst = new FrL(0n), litresSurs = new FrL(0n);
  for (const i of intervalles) {
    const l = litresExacts(i.litres), estimeCout = !!i.coutEstime, estimePrix = !!i.prixEstime;
    V = enFrL(V.plus(l)); R = R.plus(l.fois(new Fr(BigInt(i.prixVente)))); K = K.plus(i.coutExact);
    if (estimeCout) litresCoutEst = enFrL(litresCoutEst.plus(l)); if (estimePrix) litresPrixEst = enFrL(litresPrixEst.plus(l));
    // PART CONFIRMÉE (décision du gérant, 02/01/2027) : quand le moteur donne les litres venus de couches confirmées (`litresConfirmesCout`), seuls ceux-là sont confirmés (le prix de vente estimé les annule) ;
    // une cause de QUANTITÉ ou de STOCK rend l'intervalle « estimé » (coutEstime) sans retirer la confirmation de l'origine du prix. Sans cette donnée (entrées de l'ancien chemin), règle d'avant.
    if (i.litresConfirmesCout !== undefined && i.litresConfirmesCout !== null) { if (!estimePrix) { const c = litresExacts(i.litresConfirmesCout); litresSurs = enFrL(litresSurs.plus(c.n * l.d > l.n * c.d ? l : c)); } }
    else if (!estimeCout && !estimePrix) litresSurs = enFrL(litresSurs.plus(l));
  }
  const etat = { coutEstime: litresCoutEst.n > 0n, prixEstime: litresPrixEst.n > 0n, estimee: litresCoutEst.n > 0n || litresPrixEst.n > 0n, litresConfirmes: litresSurs };
  if (V.n === 0n) return { V, R: ZERO, K: ZERO, marge: ZERO, P: null, C: null, vide: true, ...etat };
  return { V, R, K, marge: R.moins(K), P: R.fois(new Fr(V.d, V.n)), C: K.fois(new Fr(V.d, V.n)), vide: false, ...etat };
}
// Variation (effets Vente, Achat, Volume) sur des litres EXACTS : les mêmes trois formules que variationCarburant du noyau verrouillé, écrites à part car ce dernier exige des litres entiers.
function variationCarburantExact(ref, per) {
  if (per.vide && ref.vide) return { statut: 'sans_vente', variation: ZERO, effets: null, variationEstimee: false };
  if (ref.vide) return { statut: 'sans_vente_reference', variation: per.marge, effets: null, variationEstimee: !!per.estimee };
  if (per.vide) return { statut: 'sans_vente_periode', variation: ZERO.moins(ref.marge), effets: null, variationEstimee: !!ref.estimee };
  const V1 = new Fr(per.V.n, per.V.d), V0 = new Fr(ref.V.n, ref.V.d);
  const vente = V1.fois(per.P.moins(ref.P)), achat = V1.fois(ref.C.moins(per.C)), volume = V1.moins(V0).fois(ref.P.moins(ref.C));
  const variation = per.marge.moins(ref.marge);
  if (!vente.plus(achat).plus(volume).egal(variation)) throw new Error('IDENTITÉ ROMPUE : la somme des effets ne retrouve pas la variation (chemin exact)');
  const estimes = { vente: ref.prixEstime || per.prixEstime, achat: ref.coutEstime || per.coutEstime, volume: ref.coutEstime || ref.prixEstime };
  return { statut: 'comparable', variation, effets: { vente, achat, volume }, effetsEstimes: estimes, variationEstimee: ref.estimee || per.estimee };
}
// Le même calcul que analyser (mêmes champs, mêmes identités), sur agregerExact. Écrit à part, jamais en copie du texte du noyau verrouillé.
function analyserExact(donnees, referenceCtParLitre) {
  const refCt = BigInt(referenceCtParLitre === undefined ? 14 : referenceCtParLitre) * (BigInt(UNITE) / 100n);
  const tot = { ref: ZERO, per: ZERO, litPer: new FrL(0n), litRef: new FrL(0n), varT: ZERO, effets: ZERO, aPart: ZERO, confPer: new FrL(0n) };
  const drap = { estPer: false, estRef: false, estVar: false };
  const parCarburant = {};
  for (const cle of Object.keys(donnees)) {
    const r0 = agregerExact(donnees[cle].ref), r1 = agregerExact(donnees[cle].per), v = variationCarburantExact(r0, r1);
    parCarburant[cle] = { ref: r0, per: r1, ...v, ecartReference: r1.marge.moins(new Fr(r1.V.n * refCt, r1.V.d)) };
    tot.ref = tot.ref.plus(r0.marge); tot.per = tot.per.plus(r1.marge); tot.litPer = enFrL(tot.litPer.plus(r1.V)); tot.litRef = enFrL(tot.litRef.plus(r0.V)); tot.confPer = enFrL(tot.confPer.plus(r1.litresConfirmes));
    drap.estPer = drap.estPer || r1.estimee; drap.estRef = drap.estRef || r0.estimee; drap.estVar = drap.estVar || v.variationEstimee;
    tot.varT = tot.varT.plus(v.variation);
    if (v.effets) tot.effets = tot.effets.plus(v.effets.vente).plus(v.effets.achat).plus(v.effets.volume); else tot.aPart = tot.aPart.plus(v.variation);
  }
  if (!tot.effets.plus(tot.aPart).egal(tot.varT)) throw new Error('IDENTITÉ TOTALE ROMPUE (chemin exact)');
  if (!tot.varT.egal(tot.per.moins(tot.ref))) throw new Error('variation totale différente de M1 - M0 (chemin exact)');
  return {
    parCarburant, margeRef: tot.ref, margePer: tot.per, litresPer: tot.litPer, litresRef: tot.litRef, variation: tot.varT, sommeEffets: tot.effets, sommeAPart: tot.aPart,
    ctParLitre: tot.litPer.n > 0n ? (tot.per.euros() * 100) / Number(tot.litPer) : null,
    ecartReference: tot.per.moins(new Fr(tot.litPer.n * refCt, tot.litPer.d)),
    etats: { totalEstime: drap.estPer, ctEstime: drap.estPer, ecartReferenceEstime: drap.estPer, referenceEstimee: drap.estRef, variationEstimee: drap.estVar,
      litresConfirmes: tot.confPer, litresTotal: tot.litPer, couvertureConfirmee: tot.litPer.n > 0n ? Number(tot.confPer) / Number(tot.litPer) : null },
  };
}

// ---------- 6 bis. Coûts par vente, venus de la fonction pure (chemin exact) ----------
// calcul : la sortie de NexusCarburantCoutInstantane.calculer ; cle : 'go' | 'sp95' | 'gnr'.
// Rend { parVente: { 'AAAA-MM-JJ#quart': { coutExact (Fr, cent-millièmes d'euro), estime, cas (SEULEMENT les cas déjà connus de CAS_ESTIMATION), causes (toutes les causes, transmises sans être affichées) } },
//        moisNonCalculables: { 'AAAA-MM': motif }, causesParMois: { 'AAAA-MM': [causes] } }.
// Un mois « estimé » rend estimées toutes ses ventes. Les causes nouvelles (chaîne interrompue, origine du prix à confirmer, écart de jauge, ventes manquantes) ne sont PAS des cas d'estimation
// affichables : elles sont transmises dans `causes`, leurs libellés viendront avec la PR d'interface (décision B de Guardian).
function coutsParVente(calcul, cle) {
  const out = { parVente: {}, moisNonCalculables: {}, causesParMois: {}, syntheses: {} };
  (calcul.lignes || []).filter(l => l.carburant === cle).forEach(l => {
    const r = l.resultat;
    out.syntheses[l.mois] = r.synthese || null;   // transmise telle quelle (effet des tarifs, écart de jauge, solde, causes, motif) : la page n'en calcule rien
    if (r.statut !== 'ok') { out.moisNonCalculables[l.mois] = r.motif || 'non_calculable'; return; }
    const syn = r.synthese; out.causesParMois[l.mois] = syn.causesEstime.slice();
    r.ventes.forEach(v => {
      if (!v.exact || !v.exact.cout) return;
      const ex = v.exact.cout, coutExact = new Fr(BigInt(ex.n), BigInt(ex.d)).fois(E(UNITE));
      const cas = (v.cas || []).filter(c => CAS_ESTIMATION[c]);
      const causes = Array.from(new Set(syn.causesEstime.concat(v.cas || [])));
      const confirmes = v.exact.litresConfirmes ? new FrL(BigInt(v.exact.litresConfirmes.n), BigInt(v.exact.litresConfirmes.d)) : null;   // litres venus de couches confirmées (fraction exacte)
      const causesQuantite = (syn.causesQuantite || []).slice();   // causes de quantité ou de stock du mois, portées à part (la liste vit dans la fonction pure)
      out.parVente[v.id] = { coutExact, estime: syn.etat === 'estime' || (v.cas || []).length > 0, cas, causes, causesQuantite, litresConfirmes: confirmes };
    });
  });
  return out;
}

const API = { litresExacts, agregerExact, analyserExact, coutsParVente, intervallesDepuisQuarts, arrondirEuros, detailArrondi, libelleEcartArrondi, CAS_ESTIMATION, intervalleDepuisCas, deduirePrixDuMois, Fr, E, ZERO, agreger, variationCarburant, analyser, fenetres, libelleDates, qualifierPeriode, cmpAuxVentes,
  CLES, NOM_CARBURANT, etatCoutLigne, prixVenteDuJour, prixRetrouvesParMois, analyserMarge, joursDe, enUnite, UNITE };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
global.NexusCarburantMarge = API;
})(typeof window !== 'undefined' ? window : globalThis);
