'use strict';
// MARGE-COUT-STOCK-DEBUT-MOIS, incrément 1 : le COÛT DES VENTES D'UN MOIS, calculé à partir du stock du 1er.
// Fiche : docs/conception/marge-cout-stock-debut-mois-fiche.md (PR #807, tête 5d1efd7d acceptée par Guardian), sections 3.1 à 3.13.
//
// MODULE PUR : aucune lecture, aucune écriture, aucune horloge, aucun réseau, aucun DOM. Il n'est BRANCHÉ NULLE PART
// (ni analyserMarge, ni écran, ni Brief, ni Rapport, ni nexus-carburant-moteur.js). Seuls l'outil de lecture seule
// outils/tableau-cout-stock-debut-mois.js et l'épreuve test_carburant_cout_couches_20261231.js l'appellent.
//
// Règle (décisions du gérant du 31/12) :
//   - GO et SP95 : premier entré, premier sorti. Le stock du 1er sort d'abord, à son coût, puis les livraisons du mois à leur coût (tarif du mois de réception).
//   - GNR : prix moyen pondéré (une seule couche, recalculée à chaque livraison).
//   - La méthode est une CONSTANTE EXPORTÉE, identique pour toutes les stations, sans réglage local : METHODES_COUT_CARBURANT.
//   - Méthode absente ou inconnue : non_calculable / methode_non_definie, AUCUN repli.
//   - Le relevé du 1er est pris à l'heure de sa mesure ; il ne modifie jamais les couches ; l'écart n'est affecté à aucune couche.
//   - Valorisation sur la pile ATTENDUE, provisoire ; plafond pour un manque (litres d'ancien stock limités au volume mesuré) ;
//     les DEUX scénarios de l'écart (couches les plus récentes / les plus anciennes) sont toujours calculés (section 3.11).
//   - Trois composantes séparées dans la synthèse : effet des changements de tarif, effet de l'écart, ventes manquantes (section 3.12).
//
// ARITHMÉTIQUE : fractions exactes (BigInt), EN EUROS. Les coûts d'entrée (cout, prix) sont des décimaux en euros par litre ; l'échelle
// déclarée du dépôt est UNITE = 100000 (5 décimales, lot D) ; un prix moyen pondéré est une fraction exacte, arrondie au centime seulement à l'AFFICHAGE.
(function (global) {
const UNITE = 100000;
const FIFO = 'premier_entre_premier_sorti', PMP = 'prix_moyen';
const METHODES_COUT_CARBURANT = Object.freeze({ go: FIFO, sp95: FIFO, gnr: PMP });
const SEUIL_ECART_PCT = 0.03;   // même seuil que SEUIL_ECART_PCT_CORRIGER du moteur (0,03) ; « au-delà de 3 % » : strictement supérieur

// ---------- fractions exactes ----------
const pgcd = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) { [a, b] = [b, a % b]; } return a; };
class Fr {
  constructor(n, d = 1n) { if (d === 0n) throw new Error('dénominateur nul'); if (d < 0n) { n = -n; d = -d; } const g = pgcd(n, d) || 1n; this.n = n / g; this.d = d / g; }
  plus(o) { return new Fr(this.n * o.d + o.n * this.d, this.d * o.d); }
  moins(o) { return new Fr(this.n * o.d - o.n * this.d, this.d * o.d); }
  fois(o) { return new Fr(this.n * o.n, this.d * o.d); }
  sur(o) { return new Fr(this.n * o.d, this.d * o.n); }
  cmp(o) { const x = this.n * o.d, y = o.n * this.d; return x < y ? -1 : x > y ? 1 : 0; }
  egal(o) { return this.n === o.n && this.d === o.d; }
  signe() { return this.n < 0n ? -1 : this.n > 0n ? 1 : 0; }
  abs() { return this.n < 0n ? new Fr(-this.n, this.d) : this; }
  oppose() { return new Fr(-this.n, this.d); }
  nombre() { return Number(this.n) / Number(this.d); }
  centimes() { const n2 = this.n * 200n, q = (n2 + (this.n < 0n ? -this.d : this.d)) / (2n * this.d); return q; }   // arrondi au centime, demi éloigné de zéro
  euros() { return Number(this.centimes()) / 100; }
  toJSON() { return { n: this.n.toString(), d: this.d.toString() }; }
}
const ZERO = new Fr(0n), UN = new Fr(1n);
function decimal(s) {
  let t = String(s).trim().replace(/[\s\u00a0\u202f]/g, '').replace(',', '.');
  if (/e/i.test(t)) t = Number(t).toFixed(12).replace(/0+$/, '').replace(/\.$/, '');
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(t);
  if (!m) throw new Error('nombre invalide : ' + String(s));
  const dec = m[3] || '';
  return new Fr(BigInt((m[1] || '') + m[2] + dec), 10n ** BigInt(dec.length));
}
function fr(x) {
  if (x instanceof Fr) return x;
  if (x && typeof x === 'object' && x.n !== undefined && x.d !== undefined) return new Fr(BigInt(x.n), BigInt(x.d));
  if (typeof x === 'number') { if (!isFinite(x)) throw new Error('nombre invalide : ' + x); return decimal(String(x)); }
  return decimal(x);
}
const estNul = (x) => x === null || x === undefined || x === '';
const sommeFr = (liste) => liste.reduce((a, x) => a.plus(x), ZERO);
const minFr = (a, b) => (a.cmp(b) <= 0 ? a : b);
const maxFr = (a, b) => (a.cmp(b) >= 0 ? a : b);

// ---------- formats d'affichage (virgule décimale, aucun tiret long) ----------
const MOIS_NOMS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
function groupes(s) { return s.replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
function fmtEur(f) { const c = f.abs().centimes(), ent = c / 100n, cts = c % 100n; return groupes(ent.toString()) + (cts === 0n ? '' : ',' + String(cts).padStart(2, '0')) + ' €'; }
function fmtL(f) { const a = f.abs(); const ent = a.n / a.d; if (a.d === 1n) return groupes(ent.toString()); const x = Math.round(a.nombre() * 1000) / 1000; return groupes(String(Math.trunc(x))) + ',' + String(x).split('.')[1]; }
function dateFr(iso) { return Number(iso.slice(8, 10)) + (iso.slice(8, 10) === '01' ? 'er' : '') + ' ' + MOIS_NOMS[Number(iso.slice(5, 7)) - 1]; }

// ---------- libellés (exacts, fiche 3.7, 3.12, 7.2) ----------
const LIBELLE_PRIX_ACHAT_MANQUANT = 'Prix d\'achat manquant. Calcul estimé à partir du coût du stock avant livraison.';
const LIBELLE_GROS_MAXIMAL = 'Prix de gros maximal, tant que la facture de cette livraison ne confirme pas le coût';
const LIBELLES_SOURCE_TARIF = Object.freeze({
  gros_maximal_lettre: LIBELLE_GROS_MAXIMAL,
  gros_maximal_bareme: LIBELLE_GROS_MAXIMAL,
  facture_fournisseur: 'Facture fournisseur',   // réservé à UNE LIGNE dont la trace dit « facture » (jamais un tarif)
  origine_a_confirmer: 'Origine du prix à confirmer',
  saisie_non_etablie: 'Saisie manager : source non établie',
  non_etablie: 'Source non établie',
});
const SOURCES_QUI_NE_CONFIRMENT_JAMAIS = ['gros_maximal_bareme', 'saisie_non_etablie', 'gros_maximal_lettre'];   // décision du gérant (fiche #813, réponse 4) : une lettre du fournisseur, un barème ou une saisie du manager ne confirment jamais ; seule une facture vérifiée confirme SES lignes
const LIBELLES_CAUSES = Object.freeze({
  ecart_jaugeage: 'Marge estimée : écart de jauge d\'origine inconnue',
  prix_achat_manquant: LIBELLE_PRIX_ACHAT_MANQUANT,
  repartition_estimee: 'Répartition estimée entre l\'ancien et le nouveau stock : un jour de ventes manque',
  livraison_dans_le_quart: 'livraison reçue pendant le même quart que la vente (ordre inconnu)',
  origine_prix_a_confirmer: 'Origine du prix à confirmer',
  ventes_manquantes: 'Marge partielle : des jours de ventes manquent',
  quart_du_point_zero: 'Ventes du quart en cours lors de la mesure du point zéro (ou d\'heure inconnue) : écartées du coût, intervalle donné lorsque l\'heure de mesure est connue',
  point_zero_sans_heure: 'Point zéro sans heure de mesure : la livraison et les ventes du jour du point zéro sont écartées. Fournir pointZero.mesure_le',
  livraison_du_point_zero: 'Livraison de la date du point zéro écartée : le stock du point zéro la contient déjà',
  ecart_non_determine: 'Écart de jauge non déterminé : des ventes manquent avant l\'heure de la mesure',
});
const LIBELLE_JAUGEAGE = 'Jaugeage à vérifier';
// SÉPARATION DES CAUSES (décision du gérant, 02/01/2027, relayée par Guardian, #814) : le coût d'achat CONFIRMÉ dépend seulement de l'ORIGINE du prix (une facture vérifiée sur la ligne, couche par couche).
// Les causes de QUANTITÉ ou de STOCK ne touchent jamais la confirmation : elles rendent le mois « estimé » (état et libellé conservés) et sont portées à part, dans synthese.causesQuantite.
// Toute autre cause d'estimation est une cause d'ORIGINE DU COÛT (synthese.causesOrigineCout).
const CAUSES_QUANTITE = Object.freeze(['ecart_jaugeage', 'ecart_non_determine', 'quart_du_point_zero', 'point_zero_sans_heure', 'livraison_du_point_zero', 'ventes_manquantes', 'repartition_estimee']);
// « Chaîne des coûts interrompue au <mois> » : <mois> au format MM/AAAA, celui du mois où la chaîne s'est rompue
function libelleChaineInterrompue(mois) { return 'Chaîne des coûts interrompue au ' + String(mois).slice(5, 7) + '/' + String(mois).slice(0, 4); }
function libelleMotif(motif, ctx) {
  ctx = ctx || {};
  const nom = ctx.nom || ctx.carburant || '', dj = ctx.dateRelevee ? dateFr(ctx.dateRelevee) : 'du mois';
  switch (motif) {
    case 'methode_non_definie': return 'Coût non calculable : aucune méthode de coût n\'est définie pour le ' + nom + '.';
    case 'stock_du_1er_absent': return 'Coût non calculable : le niveau des cuves du ' + dj + ' n\'est pas relevé. Saisissez le relevé du 1er pour obtenir le coût.';
    case 'stock_avant_livraison_inconnu': return 'Coût non calculable : le stock de ' + nom + ' avant la livraison du ' + (ctx.dateLivraison ? dateFr(ctx.dateLivraison) : '') + ' n\'est pas connu. Saisissez le relevé du 1er ou complétez les ventes.';
    case 'ventes_superieures_au_stock': return 'Coût non calculable pour ' + (ctx.litres || '') + ' L : les ventes du mois dépassent le stock connu (stock du 1er et livraisons).';
    case 'tarif_mois_precedent_absent': return 'Coût non calculable : la chaîne des coûts est interrompue et le tarif d\'achat du mois précédent est absent.';
    case 'stock_initial_absent': return 'Coût non calculable : aucun stock initial ni couche du mois précédent.';
    case 'stock_depart_incoherent': return 'Coût non calculable : le stock de départ du ' + nom + ' est incohérent.';
    case 'cout_livraison_inconnu': return 'Coût non calculable : une livraison sans coût n\'a aucun stock avant elle dont reprendre le coût.';
    default: return motif;
  }
}

// ---------- classement des ventes par rapport à l'heure de la mesure (section 3.10) ----------
// ventes : [{ id, date, quart, litres }] ; options : { mesureLe (ISO UTC) | null, dateReleve 'AAAA-MM-JJ', fuseau, quarts: { '1': { debut: 'HH:MM', fin: 'HH:MM' }, ... } }.
// Rend { dateMesure, ventes: [... position] }. position : 'avant' | 'apres' | 'en_cours' | 'inconnue'. Aucun repli silencieux : pas d'heure = 'inconnue'.
function heureLocale(isoUtc, fuseau) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: fuseau, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(isoUtc));
  const g = (t) => p.find((x) => x.type === t).value;
  return { date: g('year') + '-' + g('month') + '-' + g('day'), minutes: Number(g('hour')) * 60 + Number(g('minute')) };
}
const minutesDe = (hhmm) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(hhmm || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
function classerVentes(ventes, opt) {
  opt = opt || {};
  let dateMesure = opt.dateReleve || null, minutesMesure = null;
  if (opt.mesureLe) {
    if (!opt.fuseau) throw new Error('classerVentes : fuseau horaire requis avec mesureLe');
    const h = heureLocale(opt.mesureLe, opt.fuseau); dateMesure = h.date; minutesMesure = h.minutes;
  }
  if (!dateMesure) throw new Error('classerVentes : date du relevé requise');
  const quarts = opt.quarts || {};
  return {
    dateMesure,
    ventes: (ventes || []).map((v) => {
      let position;
      if (v.date < dateMesure) position = 'avant';
      else if (v.date > dateMesure) position = 'apres';
      else {
        const q = quarts[String(v.quart)], d = q ? minutesDe(q.debut) : null, f = q ? minutesDe(q.fin) : null;
        if (minutesMesure == null || d == null || f == null || f <= d) position = 'inconnue';   // heure de mesure, de début ou de fin inconnue, ou quart à cheval sur minuit
        else if (f <= minutesMesure) position = 'avant';
        else if (d >= minutesMesure) position = 'apres';
        else position = 'en_cours';
      }
      return Object.assign({}, v, { position });
    }),
  };
}

// ---------- piles de couches ----------
// couche : { litres: Fr, cout: Fr | null, cas: string | null, origine: 'stock_du_1er' | 'livraison', ligneId }
const copierPile = (p) => p.map((c) => Object.assign({}, c));
const litresDe = (pile) => sommeFr(pile.map((c) => c.litres));
// CONFIRMATION D'UNE COUCHE (partConfirmee, fraction exacte entre 0 et 1) : 1 pour une couche de livraison dont la ligne porte la trace `facture`, et SEULEMENT celle-là ;
// 0 pour toute autre livraison (lettre du fournisseur, barème, saisie du manager, tarif sans trace, source non établie : seule une facture vérifiée confirme, Q16 et décision du gérant, fiche #813 réponse 4),
// 0 pour une couche de reprise de chaîne interrompue (Q18) ; le stock du point zéro et une couche sans information d'origine gardent 1 (comportement d'avant, à arbitrer par le gérant). Chaque couche GARDE sa part d'un mois sur l'autre
// (couchesFin -> couchesAttendues). Au prix moyen pondéré (GNR), la part est la fraction des litres du stock qui vient de couches confirmées.
function partDeCouche(c) {
  if (c.partConfirmee !== undefined && c.partConfirmee !== null) return fr(c.partConfirmee);
  if (c.confirmee === false) return ZERO;
  return (c.cas || (c.etat && c.etat !== 'confirme' ? c.etat : null)) ? ZERO : UN;
}
function lireCouches(liste, origine) {
  return (liste || []).map((c) => ({ litres: fr(c.litres), cout: estNul(c.cout) ? null : fr(c.cout), cas: c.cas || (c.etat && c.etat !== 'confirme' ? c.etat : null) || null, origine: c.origine || origine, ligneId: c.ligneId || null, partConfirmee: partDeCouche(c) }));
}
const partDe = (c) => (c.partConfirmee === undefined || c.partConfirmee === null ? UN : c.partConfirmee);
// UNE SEULE routine de sortie (fiche 3.6, règle 6) : sert à la valorisation affichée, à la pile attendue, aux scénarios et à la référence.
// Fait sortir `litres` à partir de la position `debut` de la pile ; rend les parts, la position suivante et les litres sans couche.
function sortir(pile, debut, litres) {
  const parts = []; let pos = ZERO, reste = litres, cur = debut;
  for (const c of pile) {
    if (reste.signe() <= 0) break;
    const finC = pos.plus(c.litres);
    if (finC.cmp(cur) > 0) {
      const de = maxFr(pos, cur), dispo = finC.moins(de), pris = minFr(dispo, reste);
      if (pris.signe() > 0) { parts.push({ litres: pris, cout: c.cout, cas: c.cas, origine: c.origine, ligneId: c.ligneId, partConfirmee: partDe(c) }); reste = reste.moins(pris); cur = cur.plus(pris); }
    }
    pos = finC;
  }
  return { parts, suivant: cur, sansCouche: reste.signe() > 0 ? reste : ZERO };
}
// retire `m` litres à partir de la position `debut` (manque) ; rend une nouvelle pile
function retirer(pile, debut, m) {
  const out = []; let pos = ZERO, aRetirer = m;
  for (const c of pile) {
    const finC = pos.plus(c.litres);
    let litres = c.litres;
    if (aRetirer.signe() > 0 && finC.cmp(debut) > 0) {
      const dispo = finC.moins(maxFr(pos, debut)), pris = minFr(dispo, aRetirer);
      litres = litres.moins(pris); aRetirer = aRetirer.moins(pris);
    }
    if (litres.signe() > 0) out.push(Object.assign({}, c, { litres }));
    pos = finC;
  }
  return out;
}
// ajoute `e` litres (excédent) au coût de la couche qui contient la position `pos` (ou la dernière couche avant `borne`)
function indexCouche(pile, pos) {
  let cum = ZERO;
  for (let i = 0; i < pile.length; i++) { cum = cum.plus(pile[i].litres); if (cum.cmp(pos) > 0) return i; }
  return pile.length - 1;
}
function ajouter(pile, index, e) { const out = copierPile(pile); if (out[index]) out[index].litres = out[index].litres.plus(e); return out; }

// valorise une liste de ventes (déjà triées) sur une pile ; rend par vente ses parts, le coût total, les litres sans couche
function valoriser(pile, ventes, opt) {
  opt = opt || {};
  let cur = ZERO, total = ZERO, sansCouche = ZERO, coutInconnu = false;
  const out = ventes.map((v) => {
    const s = sortir(pile, cur, v.litres); cur = s.suivant; sansCouche = sansCouche.plus(s.sansCouche);
    let cout = ZERO; const cas = new Set();
    s.parts.forEach((p) => { if (p.cout === null) { coutInconnu = true; return; } cout = cout.plus(p.litres.fois(p.cout)); if (p.cas) cas.add(p.cas); });
    total = total.plus(cout);
    return { id: v.id, date: v.date, quart: v.quart, litres: v.litres, parts: s.parts, cout, cas: [...cas], debut: cur.moins(v.litres) };
  });
  return { ventes: out, total, sansCouche, coutInconnu, vendus: cur };
}
function coutsDistinctsApres(pile, debut) {
  let pos = ZERO; const vus = new Set();
  for (const c of pile) { const finC = pos.plus(c.litres); if (finC.cmp(debut) > 0) vus.add(c.cout === null ? 'null' : c.cout.n + '/' + c.cout.d); pos = finC; }
  return vus.size > 1;
}
function restant(pile, vendus) {   // couches restantes après la sortie de `vendus` litres depuis le début, fusion des couches de même coût adjacentes
  const out = []; let pos = ZERO;
  for (const c of pile) {
    const finC = pos.plus(c.litres);
    if (finC.cmp(vendus) > 0) {
      const reste = finC.moins(maxFr(pos, vendus));
      const l = out[out.length - 1];
      if (l && ((l.cout === null && c.cout === null) || (l.cout && c.cout && l.cout.egal(c.cout))) && l.partConfirmee.egal(partDe(c))) { l.litres = l.litres.plus(reste); if (c.cas) l.cas = l.cas || c.cas; }
      else out.push({ litres: reste, cout: c.cout, cas: c.cas, origine: 'stock_du_1er', ligneId: null, partConfirmee: partDe(c) });
    }
    pos = finC;
  }
  return out;
}

// ---------- source du tarif (fiche 3.12, règle VÉRIFIÉE dans le code du lot D) ----------
// tarif : { prix, sourceType, traceSource, referenceTarif }. traceSource : valeur de `source` de la DERNIÈRE trace carburant_cout_revalorisations de ce tarif (jointure par tarif_id) ou null.
function sourceDuTarif(t) {
  const ts = t && t.traceSource || null, st = t && t.sourceType || null, ref = t && typeof t.referenceTarif === 'string' ? t.referenceTarif.trim() : '';
  let code;
  if (ts === 'lettre_fournisseur') code = 'gros_maximal_lettre';
  else if (ts === 'correction_tarif' && ref !== '') code = 'gros_maximal_lettre';
  else if (ts === 'retour' || ts === 'non_precise') code = 'non_etablie';
  else if (st === 'bareme') code = 'gros_maximal_bareme';
  else if (st === 'facture_fournisseur') code = 'origine_a_confirmer';   // « facture » par défaut, sans trace de lettre ni de pièce identifiée : jamais présenté comme confirmé (décision du gérant du 01/01, question 16)
  else if (st === 'saisie_manager') code = 'saisie_non_etablie';
  else code = 'non_etablie';
  return { code, libelle: LIBELLES_SOURCE_TARIF[code] };
}

// ---------- chaîne du prix moyen pondéré (GNR, fiche 3.3 et 3.5) ----------
// stockBase : litres au point de départ (niveau mesuré L ou niveau attendu A). Rend { ok, ventes, couts, coutFinal, stockFin } ou { ok:false, motif, ... }.
function chaineGnr(ctx, stockBase, coutInitial, partInitiale) {
  const livs = ctx.livraisons, ventes = ctx.ventes;
  let cout = coutInitial, stock = stockBase, part = partInitiale === undefined ? UN : partInitiale;   // part : fraction des litres du stock qui vient de couches confirmées
  const res = [], casGlobaux = new Set(), controles = []; let total = ZERO;
  const ordre = livs.slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  let iv = 0;
  const sortirVentesJusqua = (date) => {
    while (iv < ventes.length && ventes[iv].date <= date) {
      const v = ventes[iv++];
      if (cout === null) return { ok: false, motif: 'stock_initial_absent' };
      const cas = v.litres.signe() > 0 && ordre.some((l) => l.date === v.date) ? ['livraison_dans_le_quart'] : [];
      cas.forEach((c) => casGlobaux.add(c));
      const c = v.litres.fois(cout); total = total.plus(c);
      res.push({ id: v.id, date: v.date, quart: v.quart, litres: v.litres, parts: [{ litres: v.litres, cout, cas: null, origine: 'stock_du_1er', ligneId: null, partConfirmee: cas.length ? ZERO : part }], cout: c, cas });   // livraison dans le quart : ordre inconnu, vente non confirmée
      if (v.position === 'apres') stock = stock.moins(v.litres);
    }
    return { ok: true };
  };
  for (const l of ordre) {
    const r = sortirVentesJusqua(l.date); if (!r.ok) return r;
    // le stock avant la livraison doit être connu : ni vente dont le litrage manque, ni vente d'un quart en cours ou d'heure inconnue, avant ou le jour de la livraison
    const flou = ventes.some((v) => v.litres.signe() > 0 && v.date <= l.date && (v.position === 'en_cours' || v.position === 'inconnue') && v.date >= ctx.dateMesure);
    const manquant = ctx.manquantes.filter((m) => m.date >= ctx.dateMesure && m.date <= l.date);
    if (flou || manquant.length) return { ok: false, motif: 'stock_avant_livraison_inconnu', dateLivraison: l.date, datesManquantes: manquant.map((m) => m.date) };
    if (stock.signe() < 0) return { ok: false, motif: 'ventes_superieures_au_stock', dateLivraison: l.date };
    // CONTRÔLE (décision du gérant du 01/01, question 19) : le jaugeage pris juste avant la livraison est COMPARÉ au stock de la chaîne ; il n'entre JAMAIS dans le calcul du coût.
    if (l.jaugeAvantL !== null && l.jaugeAvantL !== undefined) {
      const memeJour = ventes.some((v) => v.date === l.date && v.litres.signe() > 0);
      controles.push({ date: l.date, ligneId: l.ligneId, stockChaineL: stock.nombre(), jaugeAvantL: l.jaugeAvantL.nombre(), ecartL: l.jaugeAvantL.moins(stock).nombre(), approximatif: memeJour });
    }
    let cl = l.cout;
    if (cl === null) { if (cout === null) return { ok: false, motif: 'cout_livraison_inconnu', dateLivraison: l.date }; cl = cout; casGlobaux.add('livraison_sans_cout'); }
    else if (l.cas) casGlobaux.add(l.cas);
    const nouveauStock = stock.plus(l.litres);
    const confirmesAvant = stock.signe() > 0 ? stock.fois(part) : ZERO, confirmesApres = confirmesAvant.plus(l.confirmee ? l.litres : ZERO);
    if (nouveauStock.signe() > 0) part = confirmesApres.sur(nouveauStock);
    cout = (cout === null || stock.signe() === 0) ? cl : stock.fois(cout).plus(l.litres.fois(cl)).sur(nouveauStock);
    stock = nouveauStock;
  }
  const r = sortirVentesJusqua('9999-12-31'); if (!r.ok) return r;
  return { ok: true, ventes: res, total, coutFinal: cout, partFinale: part, cas: [...casGlobaux], controles };
}

// ---------- la fonction ----------
function coutDesVentesDuMois(e) {
  e = e || {};
  const carburant = e.carburant, mois = e.mois, methode = e.methode;
  const nom = { go: 'Gazole', sp95: 'Sans plomb 95', gnr: 'GNR' }[carburant] || carburant;
  const graine = e.grainePointZero ? { date: e.grainePointZero.date, litres: fr(e.grainePointZero.litres), cout: fr(e.grainePointZero.cout), avecHeure: !!e.grainePointZero.avecHeure } : null;
  const tarif = e.tarifDuMois && !estNul(e.tarifDuMois.prix) ? Object.assign({}, e.tarifDuMois, { prixFr: fr(e.tarifDuMois.prix) }) : null;
  const traces = e.tracesLignes || {};

  // ----- ventes : exclusions, manquantes, tri -----
  const brutes = (e.ventes || []).map((v) => ({ id: v.id, date: v.date, quart: String(v.quart == null ? '' : v.quart), litres: estNul(v.litres) ? null : fr(v.litres), position: v.position || 'inconnue' }));
  const exclues = []; const incluses = [];
  brutes.forEach((v) => {
    if (graine && v.date < graine.date) { exclues.push(Object.assign({}, v, { motif: 'avant_point_zero' })); return; }
    if (graine && v.date === graine.date && v.position !== 'apres') {
      exclues.push(Object.assign({}, v, { motif: v.position === 'avant' ? 'avant_point_zero' : 'quart_du_point_zero' })); return;
    }
    if (v.litres === null) return;
    incluses.push(v);
  });
  const ordreVentes = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (Number(a.quart) - Number(b.quart)) || String(a.id).localeCompare(String(b.id)));
  incluses.sort(ordreVentes);
  const quartPointZeroEcarte = exclues.some((v) => v.motif === 'quart_du_point_zero' && v.litres !== null);

  // ----- couverture (iii) -----
  const jours = (e.joursAttendus || [...new Set(brutes.map((v) => v.date))].sort()).filter((d) => !(graine && d <= graine.date));
  const horsPeriode = graine ? (e.joursAttendus || []).filter((d) => d <= graine.date) : [];
  const manquantes = []; // { date, quart|null }
  jours.forEach((d) => {
    const lignes = brutes.filter((v) => v.date === d);
    if (!lignes.length) manquantes.push({ date: d, quart: null });
    else lignes.filter((v) => v.litres === null).forEach((v) => manquantes.push({ date: d, quart: v.quart }));
  });
  const joursManquants = [...new Set(manquantes.map((m) => m.date))].sort();
  const joursCouverts = jours.filter((d) => joursManquants.indexOf(d) < 0);
  const couverture = { de: joursCouverts[0] || null, a: joursCouverts[joursCouverts.length - 1] || null, joursAttendus: jours.length, joursCouverts: joursCouverts.length, joursManquants, horsPeriode };
  const premierManquant = manquantes.slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))[0] || null;

  const litresVendusConnus = sommeFr(incluses.map((v) => v.litres));
  const litresHorsCalcul = sommeFr(exclues.filter((v) => v.litres !== null).map((v) => v.litres));

  const sortieBase = { carburant, mois, methode: methode || null };
  const refus = (motif, extra) => {
    extra = extra || {};
    return {
      statut: 'non_calculable', motif, ventes: [], couchesFin: null, couchesFinEnregistrees: null, chaineEnregistreeComplete: false, litresAExpliquer: null,
      synthese: Object.assign({}, sortieBase, {
        etat: 'non_calculable', motifs: [motif], libelleMotif: libelleMotif(motif, Object.assign({ nom, carburant }, extra.ctx || {})), causesEstime: [], causesQuantite: [], causesOrigineCout: [], couverture,
        litresVendusConnus: extra.litresVendusConnus || ZERO.nombre(), litresNonCouverts: litresHorsCalcul.nombre(), coutReference: null, coutCalcule: null,
        effetTarif: { disponible: false, motif }, effetEcart: { disponible: false, motif },
        soldeAExpliquer: { litres: null, ecartNouveauL: null, historique: (e.historiqueSoldes || []).slice(), motif },
        ventesManquantes: { jours: joursManquants, marginePartielle: joursManquants.length > 0 },
      }),
    };
  };

  // ----- 0. stock de départ incohérent (décision 5 du gérant, arbitrage de Guardian du 01/01) : SEUL ce carburant est non calculable, et SEULEMENT le mois du point zéro (chaîne interrompue là : la Q18 reprend aux mois suivants), avec un motif nommé ; jamais ignoré en silence, jamais tout l'écran -----
  if (e.stockDepartIncoherent) return refus('stock_depart_incoherent');
  // ----- 1. méthode : aucun défaut -----
  if (methode !== FIFO && methode !== PMP) return refus('methode_non_definie');

  // ----- 2. pile de départ -----
  const relv = e.releveDu1er && !estNul(e.releveDu1er.litres) ? { litres: fr(e.releveDu1er.litres), date: e.releveDu1er.date || null, dateMesure: e.releveDu1er.dateMesure || e.releveDu1er.date || null } : null;
  let attendues, enregistrees, repriseChaine = false, controleJauge = [];
  if (graine) {
    attendues = [{ litres: graine.litres, cout: graine.cout, cas: null, origine: 'stock_du_1er', ligneId: null, partConfirmee: UN }];
    enregistrees = copierPile(attendues);
  } else if (e.couchesAttendues && e.couchesAttendues.length) {
    attendues = lireCouches(e.couchesAttendues, 'stock_du_1er');
    enregistrees = e.couchesEnregistrees && e.couchesEnregistrees.length ? lireCouches(e.couchesEnregistrees, 'stock_du_1er') : copierPile(attendues);
  } else if (e.chaineInterrompue) {
    // CHAÎNE INTERROMPUE (décision du gérant du 01/01, question 18) : repartir du RELEVÉ MESURÉ du 1er, valorisé au TARIF DU MOIS PRÉCÉDENT ; marge estimée.
    // Sans relevé du 1er (un 1er non travaillé fournit sa valeur dérivée, comme ailleurs) : le mois reste non calculable.
    if (!relv) return refus('stock_du_1er_absent', { ctx: { dateRelevee: mois + '-01' } });
    if (estNul(e.chaineInterrompue.prixMoisPrecedent)) return refus('tarif_mois_precedent_absent');
    const fermee = sommeFr(incluses.filter((v) => v.position === 'avant').map((v) => v.litres));   // ventes déjà sorties du niveau mesuré : le stock d'ouverture les contient
    attendues = [{ litres: relv.litres.plus(fermee), cout: fr(e.chaineInterrompue.prixMoisPrecedent), cas: 'chaine_interrompue:' + e.chaineInterrompue.mois, origine: 'stock_du_1er', ligneId: null, partConfirmee: ZERO }];
    enregistrees = copierPile(attendues);
    repriseChaine = true;
  } else return refus('stock_initial_absent');

  // livraisons du mois (hors point zéro si premier mois)
  const livraisonsBrutes = (e.livraisons || []).map((l) => ({ date: l.date, litres: fr(l.litres), cout: estNul(l.cout) ? null : fr(l.cout), cas: l.cas || (l.etat && l.etat !== 'confirme' ? l.etat : null) || null, ligneId: l.ligneId || null, confirmee: !estNul(l.cout) && !!l.ligneId && traces[l.ligneId] === 'facture', position: l.position || null, jaugeAvantL: estNul(l.jaugeAvantL) ? null : fr(l.jaugeAvantL) }));
  // Point zéro (3.9) : une livraison POSTÉRIEURE à la mesure du point zéro compte ; une livraison d'avant la mesure est déjà dans le stock mesuré ; sans heure, elle est écartée et signalée.
  const livraisonComptee = (l) => !graine || l.date > graine.date || (l.date === graine.date && l.position === 'apres');
  const livraisonDuPointZero = graine ? livraisonsBrutes.some((l) => l.date === graine.date && l.position !== 'apres' && l.position !== 'avant') : false;
  const livraisons = livraisonsBrutes.filter(livraisonComptee).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  // relevé du 1er
  const T = litresDe(attendues);
  const dateMesure = graine ? graine.date : (relv && relv.dateMesure);
  const base = graine ? { litres: graine.litres, dateMesure: graine.date } : relv;
  const causes = new Set();
  const manquantesAvantMesure = dateMesure ? manquantes.some((m) => m.date <= dateMesure) : false;

  // ----- 3. exigences propres à chaque méthode -----
  if (methode === FIFO && !base) return refus('stock_du_1er_absent', { ctx: { dateRelevee: mois + '-01' } });
  if (methode === PMP && !base) {
    if (livraisons.length) return refus('stock_avant_livraison_inconnu', { ctx: { dateLivraison: livraisons[0].date } });
    if (joursManquants.length) return refus('stock_du_1er_absent', { ctx: { dateRelevee: mois + '-01' } });   // sans relevé, les ventes du mois doivent être complètes (fiche 3.5)
  }

  // ----- 4. écart entre le niveau mesuré et le niveau attendu à l'heure de la mesure (3.10) -----
  const Sclos = sommeFr(incluses.filter((v) => v.position === 'avant').map((v) => v.litres));
  const Sflou = sommeFr(incluses.filter((v) => v.position === 'en_cours' || v.position === 'inconnue').map((v) => v.litres));
  const Amax = T.moins(Sclos), Amin = T.moins(Sclos).moins(Sflou);
  let ecart = { disponible: false };
  if (base && !graine) {
    if (manquantesAvantMesure) { ecart = { disponible: false, motif: 'ventes_manquantes_avant_la_mesure' }; causes.add('ecart_non_determine'); }
    else {
      const L = base.litres;
      ecart = { disponible: true, L, intervalle: Sflou.signe() > 0, ecartMin: L.moins(Amax), ecartMax: L.moins(Amin), A: Amax, Amin };
    }
  }

  // ----- 5. valorisation -----
  const litresLivres = sommeFr(livraisons.map((l) => l.litres));
  let sansCouche = ZERO;
  let quartPZ = null, valAffichee, valPile, scen = null, ventesSortie, coutTotal, pileAffichee, pileEnr, alt = null, cas = new Set(), coutFinalPmp = null, partFinalePmp = UN;

  // livraisons -> couches
  const pileLivraisons = (pileDepart) => {
    const p = copierPile(pileDepart);
    livraisons.forEach((l) => {
      let cout = l.cout, c = l.cas;
      if (cout === null) { const prec = p.length ? p[p.length - 1].cout : null; cout = prec; c = 'livraison_sans_cout'; }
      p.push({ litres: l.litres, cout, cas: c, origine: 'livraison', ligneId: l.ligneId, partConfirmee: l.confirmee ? UN : ZERO });
    });
    return p;
  };

  const ctxGnr = { livraisons, ventes: incluses, dateMesure: dateMesure || '0000-00-00', manquantes };
  if (methode === FIFO) {
    const pileAtt = pileLivraisons(attendues);
    pileEnr = pileLivraisons(enregistrees);
    valPile = valoriser(pileAtt, incluses);
    pileAffichee = pileAtt; valAffichee = valPile;
    if (ecart.disponible) {
      const emin = ecart.ecartMin, emax = ecart.ecartMax;
      const sd = Sclos;   // position du début du stock encore en cuve à l'heure de la mesure
      const pourE = (ev) => {   // les deux scénarios pour un écart `ev` : { recent: pile, ancien: pile }
        if (ev.signe() === 0) return { recent: pileAtt, ancien: pileAtt };
        const nAtt = attendues.length;
        if (ev.signe() < 0) {
          const m = ev.oppose();
          return { recent: retirer(pileAtt, T.moins(m), m), ancien: retirer(pileAtt, minFr(sd, T), m) };
        }
        const iRec = nAtt - 1, iAnc = indexCouche(pileAtt.slice(0, nAtt), sd);
        return { recent: ajouter(pileAtt, iRec, ev), ancien: ajouter(pileAtt, iAnc, ev) };
      };
      ecart.pourE = pourE;
      if (!ecart.intervalle && emin.signe() < 0) pileAffichee = pourE(emin).recent;   // manque : plafond maintenu (3.11)
      if (pileAffichee !== pileAtt) valAffichee = valoriser(pileAffichee, incluses);
    }
    if (valAffichee.coutInconnu || valPile.coutInconnu) return refus('cout_livraison_inconnu');
    sansCouche = valAffichee.sansCouche;
    // quart en cours au moment de la mesure du point zéro : la part vendue avant la mesure est inconnue ; on donne l'INTERVALLE du coût (aucun quart compté / tout le quart compté)
    const quartsPZ = exclues.filter((v) => v.motif === 'quart_du_point_zero' && v.litres !== null && v.position === 'en_cours');
    if (graine && quartsPZ.length) {
      const tous = incluses.concat(quartsPZ).sort(ordreVentes), vt = valoriser(pileAffichee, tous);
      const a = valAffichee.total, b = vt.total;
      quartPZ = { litres: sommeFr(quartsPZ.map((v) => v.litres)).nombre(), intervalleCoutEur: { de: minFr(a, b).euros(), a: maxFr(a, b).euros() } };
    }
    // mention : répartition estimée après un jour manquant (question 7)
    if (premierManquant) {
      valAffichee.ventes.forEach((v) => {
        const apres = v.date > premierManquant.date || (v.date === premierManquant.date && premierManquant.quart !== null && Number(v.quart) > Number(premierManquant.quart));
        if (apres && coutsDistinctsApres(pileAffichee, v.debut)) { v.cas.push('repartition_estimee'); }
      });
    }
    ventesSortie = valAffichee.ventes; coutTotal = valAffichee.total;
  } else {
    // GNR : prix moyen pondéré. Le coût de départ est le coût moyen des couches attendues.
    const Tl = T; const coutInit = Tl.signe() > 0 ? sommeFr(attendues.map((c) => c.litres.fois(c.cout || ZERO))).sur(Tl) : null;
    if (attendues.some((c) => c.cout === null)) return refus('stock_initial_absent');
    const depart = base ? (base.litres) : Tl.moins(Sclos);
    const partInit = Tl.signe() > 0 ? sommeFr(attendues.map((c) => c.litres.fois(partDe(c)))).sur(Tl) : UN;
    const chaine = chaineGnr(ctxGnr, depart, coutInit, partInit);
    if (!chaine.ok) return refus(chaine.motif, { ctx: { dateLivraison: chaine.dateLivraison } });
    (chaine.cas || []).forEach((c) => cas.add(c));
    ventesSortie = chaine.ventes; coutTotal = chaine.total; coutFinalPmp = chaine.coutFinal; partFinalePmp = chaine.partFinale; controleJauge = chaine.controles;
    const total = litresDe(attendues).plus(litresLivres);
    if (litresVendusConnus.cmp(total) > 0) sansCouche = litresVendusConnus.moins(total);
    // la chaîne calculée sur le niveau ATTENDU (A) sert à mesurer l'effet de l'écart : même routine, autre point de départ
    if (ecart.disponible && livraisons.length) {
      const chA = chaineGnr(ctxGnr, Amax, coutInit, partInit);
      if (chA.ok) alt = chA;
    }
    pileAffichee = null;
  }

  if (sansCouche.signe() > 0) {
    const r = refus('ventes_superieures_au_stock', { ctx: { litres: fmtL(sansCouche) }, litresVendusConnus: litresVendusConnus.moins(sansCouche).nombre() });
    r.synthese.litresNonCouverts = litresHorsCalcul.plus(sansCouche).nombre();
    return r;
  }

  // litres de chaque vente qui viennent de couches confirmées (fraction exacte) : la part CONFIRMÉE du coût d'achat, indépendante des causes de quantité
  ventesSortie.forEach((v) => { v.litresConfirmes = sommeFr(v.parts.map((p) => p.litres.fois(partDe(p)))); });

  // ----- 6. causes d'estimation -----
  ventesSortie.forEach((v) => v.cas.forEach((c) => cas.add(c)));
  livraisons.forEach((l) => { if (l.cout === null) cas.add('livraison_sans_cout'); });
  if (quartPointZeroEcarte) causes.add('quart_du_point_zero');
  if (livraisonDuPointZero) causes.add('livraison_du_point_zero');
  if (graine && !graine.avecHeure && (livraisonDuPointZero || quartPointZeroEcarte)) causes.add('point_zero_sans_heure');
  if (joursManquants.length) causes.add('ventes_manquantes');
  let moisInterrompu = null;
  if (repriseChaine) moisInterrompu = e.chaineInterrompue.mois;
  const casCouchePmp = methode === PMP ? (attendues.map((c) => c.cas).find((c) => c && c.indexOf('chaine_interrompue:') === 0) || null) : null;
  if (casCouchePmp) cas.add(casCouchePmp);
  [...cas].forEach((c) => { if (c.indexOf('chaine_interrompue:') === 0) { moisInterrompu = moisInterrompu || c.split(':')[1]; cas.delete(c); } });
  if (moisInterrompu) causes.add('chaine_interrompue');
  [...cas].forEach((c) => { causes.add(c === 'livraison_sans_cout' ? 'prix_achat_manquant' : c); });

  // ----- 7. effet de l'écart (3.11) -----
  const litresVendusCouverts = litresVendusConnus;
  const effetEcart = { disponible: false };
  let coutScen = null;
  if (ecart.disponible) {
    const emin = ecart.ecartMin, emax = ecart.ecartMax, A = ecart.A;
    const pct = (x, niveau) => (niveau.signe() > 0 ? Math.round(x.sur(niveau).nombre() * 10000) / 100 : null);   // l'écart se rapporte au niveau attendu QUI LUI CORRESPOND
    effetEcart.disponible = true;
    effetEcart.intervalle = ecart.intervalle;
    effetEcart.ecartL = ecart.intervalle ? { min: emin.nombre(), max: emax.nombre() } : emin.nombre();
    effetEcart.ecartPct = ecart.intervalle ? { min: pct(emin, A), max: pct(emax, ecart.Amin) } : pct(emin, A);
    effetEcart.niveauMesureL = ecart.L.nombre(); effetEcart.niveauAttenduL = ecart.intervalle ? { min: ecart.Amin.nombre(), max: A.nombre() } : A.nombre();
    // « Jaugeage à vérifier » : TOUT l'intervalle dépasse le seuil, du même côté
    const seuil = A.signe() > 0 ? A.fois(decimal(String(SEUIL_ECART_PCT))) : null;
    effetEcart.jaugeageAVerifier = !!seuil && ((emin.cmp(seuil) > 0) || (emax.oppose().cmp(seuil) > 0));
    effetEcart.litresAExpliquer = ecart.intervalle ? null : emin.nombre();
    if (methode === FIFO) {
      const cout = (pile) => valoriser(pile, incluses).total;
      const coutPile = valPile.total, coutAff = valAffichee.total;
      const bornes = ecart.intervalle ? [emin, emax] : [emin];
      const res = bornes.map((ev) => { const s = ecart.pourE(ev); return { ev, recent: cout(s.recent), ancien: cout(s.ancien) }; });
      if (!ecart.intervalle) {
        const r = res[0], ev = r.ev;
        // marge du scénario - marge affichée = coût affiché - coût du scénario
        const affEstRecent = ev.signe() < 0;
        const ecR = coutAff.moins(r.recent), ecA = coutAff.moins(r.ancien);
        effetEcart.scenarios = {
          couchesRecentes: { coutEur: r.recent.euros(), margeEur: r.recent.oppose().euros(), ecartMargeVsAffiche: ecR.euros(), exact: { cout: r.recent, ecart: ecR } },
          couchesAnciennes: { coutEur: r.ancien.euros(), margeEur: r.ancien.oppose().euros(), ecartMargeVsAffiche: ecA.euros(), exact: { cout: r.ancien, ecart: ecA } },
        };
        if (ev.signe() === 0) effetEcart.scenarios = null;
        effetEcart.affiche = ev.signe() < 0 ? 'couchesRecentes' : 'pileAttendue';
        effetEcart.coutPileAttendueEur = coutPile.euros();
        effetEcart.margeAfficheeVsPileAttendue = coutPile.moins(coutAff).euros();
        const nonNul = ev.signe() !== 0 && (!ecR.egal(ZERO) || !ecA.egal(ZERO) || !coutPile.egal(coutAff));
        effetEcart.effetNonNul = nonNul;
        if (nonNul) causes.add('ecart_jaugeage');
        effetEcart.phrase = ev.signe() === 0 ? null : phraseEcart(ev, { affEstRecent, ecR, ecA, unique: r.recent.egal(r.ancien), vsPile: coutPile.moins(coutAff) });
        effetEcart.intervalleMargeEur = nonNul ? { de: minFr(ecR, ecA).euros(), a: maxFr(ecR, ecA).euros() } : null;
      } else {
        // écart en intervalle : rien n'est affecté ; l'effet se lit entre les bornes, par rapport à la pile attendue (jamais un chiffre unique inventé)
        const valeurs = [];
        res.forEach((r) => { valeurs.push(coutPile.moins(r.recent), coutPile.moins(r.ancien)); });
        if (emin.signe() <= 0 && emax.signe() >= 0) valeurs.push(ZERO);
        const bas = valeurs.reduce(minFr), haut = valeurs.reduce(maxFr);
        effetEcart.affiche = 'pileAttendue'; effetEcart.scenarios = null;
        effetEcart.intervalleMargeEur = { de: bas.euros(), a: haut.euros() };
        effetEcart.effetNonNul = !(bas.egal(ZERO) && haut.egal(ZERO));
        effetEcart.phrase = { texte: 'Écart de jauge entre ' + signeL(emin) + ' L et ' + signeL(emax) + ' L : le relevé a été pris pendant un quart. Effet possible sur la marge entre ' + fmtEurSigne(bas) + ' et ' + fmtEurSigne(haut) + '.', borne: null };
        if (effetEcart.effetNonNul) causes.add('ecart_jaugeage');
      }
    } else {
      // GNR : une seule couche ; l'effet de l'écart passe par le poids de la livraison (3.5). Affiché : chaîne sur le niveau mesuré ; comparée à la chaîne sur le niveau attendu.
      effetEcart.affiche = 'niveauMesure'; effetEcart.scenarios = null;
      if (alt && !ecart.intervalle) {
        // marge(chaîne sur A) - marge(affichée) = coût affiché - coût de la chaîne sur A
        const margeAlt = coutTotal.moins(alt.total);
        effetEcart.chaineSurNiveauAttendu = { coutEur: alt.total.euros(), ecartMargeVsAffiche: margeAlt.euros() };
        effetEcart.effetNonNul = !margeAlt.egal(ZERO);
        effetEcart.phrase = margeAlt.egal(ZERO) ? null : { texte: 'Si le stock de GNR avant la livraison était le niveau attendu (et non le niveau mesuré), la marge serait ' + (margeAlt.signe() > 0 ? 'supérieure' : 'inférieure') + ' de ' + fmtEur(margeAlt) + '.', borne: margeAlt.euros() };
        if (effetEcart.effetNonNul) causes.add('ecart_jaugeage');
      } else { effetEcart.effetNonNul = false; effetEcart.phrase = null; }
    }
  }

  // ----- 8. effet des changements de tarif (3.12) : composante séparée -----
  let effetTarif;
  const parts = [].concat(...ventesSortie.map((v) => v.parts));
  if (!tarif) effetTarif = { disponible: false, motif: 'tarif_du_mois_absent' };
  else {
    const src = sourceDuTarif(tarif);
    const cles = [], idx = {};
    parts.forEach((p) => {
      const cle = (p.cout ? p.cout.n + '/' + p.cout.d : 'null') + '|' + p.origine + '|' + (p.ligneId || '');
      if (!(cle in idx)) { idx[cle] = cles.length; cles.push({ cout: p.cout, litres: ZERO, origine: p.origine, ligneId: p.ligneId }); }
      cles[idx[cle]].litres = cles[idx[cle]].litres.plus(p.litres);
    });
    const parCouche = cles.map((c) => {
      const ce = c.litres.fois(c.cout.moins(tarif.prixFr));
      const source = c.origine === 'livraison' ? (traces[c.ligneId] === 'facture' ? { code: 'facture_fournisseur', libelle: LIBELLES_SOURCE_TARIF.facture_fournisseur } : src) : { code: 'stock_du_1er', libelle: 'Stock du 1er : coût de la couche' };
      return { origine: c.origine, cout: c.cout, litres: c.litres.nombre(), coutEur: ce.euros(), source, exact: { coutEur: ce } };
    });
    const coutEurExact = sommeFr(parCouche.map((c) => c.exact.coutEur));
    const coutRef = litresVendusConnus.fois(tarif.prixFr);
    if (src.code === 'origine_a_confirmer' && !coutEurExact.egal(ZERO)) causes.add('origine_prix_a_confirmer');   // le montant reste dans le calcul ; le mois n'est plus « calculé »
    // Un barème, ou une saisie du manager sans lettre ni barème, ne CONFIRME JAMAIS un coût (Q16 et décision 4 du gérant, arbitrage de Guardian du 01/01) : seule une facture vérifiée confirme, et seulement les lignes qu'elle couvre.
    // Tant qu'une livraison vendue ce mois-là tire son coût d'un tel tarif sans trace « facture » sur sa ligne, le mois est estimé (source « Prix de gros maximal »), que le coût de la ligne égale ou non le prix du tarif.
    if (parCouche.some((c) => c.origine === 'livraison' && c.litres > 0 && SOURCES_QUI_NE_CONFIRMENT_JAMAIS.indexOf(c.source.code) >= 0)) causes.add('origine_prix_a_confirmer');
    effetTarif = { disponible: true, sourceTarif: src, coutEur: coutEurExact.euros(), margeEur: coutEurExact.oppose().euros(), parCouche, exact: { coutEur: coutEurExact, margeEur: coutEurExact.oppose(), coutReference: coutRef } };
  }

  // ----- 9. couches de fin de mois -----
  let couchesFin, couchesFinEnr, chaineComplete = joursManquants.length === 0 && !manquantesAvantMesure;
  if (methode === FIFO) {
    couchesFin = restant(pileAffichee, litresVendusConnus);
    couchesFinEnr = restant(pileEnr, litresVendusConnus);
  } else {
    const fin = litresDe(attendues).plus(litresLivres).moins(litresVendusConnus);
    const finEnr = litresDe(enregistrees).plus(litresLivres).moins(litresVendusConnus);
    couchesFin = [{ litres: fin, cout: coutFinalPmp, cas: casCouchePmp, origine: 'stock_du_1er', ligneId: null, partConfirmee: partFinalePmp }];
    couchesFinEnr = [{ litres: finEnr, cout: coutFinalPmp, cas: casCouchePmp, origine: 'stock_du_1er', ligneId: null, partConfirmee: partFinalePmp }];
  }
  // fin de mois « estimée » : le coût d'une couche porte son cas
  const sortieCouches = (p) => p.map((c) => ({ litres: c.litres, cout: c.cout, cas: c.cas || null, partConfirmee: partDe(c) }));

  // ----- 10. solde à expliquer (3.13) : L - A_enr - E, jamais une somme -----
  const historique = (e.historiqueSoldes || []).map((h) => ({ mois: h.mois, litres: h.litres }));
  let solde = { litres: null, ecartNouveauL: null, historique, motif: null };
  const E = fr(e.litresExpliquesCumules == null ? 0 : e.litresExpliquesCumules);
  const chaineEnrOk = e.chaineEnregistreeComplete !== false;
  if (repriseChaine) { solde = { litres: 0, ecartNouveauL: 0, historique: historique.concat([{ mois, litres: 0 }]), motif: 'chaine_interrompue' }; }
  else if (graine) { solde = { litres: 0, ecartNouveauL: 0, historique: historique.concat([{ mois, litres: 0 }]), motif: 'point_zero' }; }
  else if (!base) solde.motif = 'releve_absent';
  else if (!chaineEnrOk) solde.motif = 'chaine_incomplete';
  else if (manquantesAvantMesure) solde.motif = 'ventes_manquantes_avant_la_mesure';
  else if (ecart.disponible && ecart.intervalle) solde.motif = 'releve_pris_pendant_un_quart';
  else {
    const Tenr = litresDe(enregistrees);
    const Aenr = Tenr.moins(Sclos);
    const s = base.litres.moins(Aenr).moins(E);
    const prec = historique.length ? fr(historique[historique.length - 1].litres) : ZERO;
    solde = { litres: s.nombre(), ecartNouveauL: s.moins(prec).nombre(), historique: historique.concat([{ mois, litres: s.nombre() }]), motif: null };
  }

  // ----- 11. synthèse -----
  const causesListe = [...causes];
  const etat = causesListe.length ? 'estime' : 'calcule';
  const causesQuantite = causesListe.filter((c) => CAUSES_QUANTITE.indexOf(c) >= 0), causesOrigineCout = causesListe.filter((c) => CAUSES_QUANTITE.indexOf(c) < 0);
  const litresConfirmesCout = sommeFr(ventesSortie.map((v) => v.litresConfirmes));
  const coutReference = tarif ? litresVendusConnus.fois(tarif.prixFr) : null;
  const synthese = Object.assign({}, sortieBase, {
    etat, motifs: [], causesEstime: causesListe, causesQuantite, causesOrigineCout, confirmationCout: { litresConfirmes: litresConfirmesCout.nombre(), litresVendus: litresVendusConnus.nombre(), exact: { litresConfirmes: litresConfirmesCout } }, libellesCauses: causesListe.map((c) => (c === 'chaine_interrompue' ? libelleChaineInterrompue(moisInterrompu) : (LIBELLES_CAUSES[c] || c))), couverture,
    litresVendusConnus: litresVendusConnus.nombre(), litresNonCouverts: litresHorsCalcul.nombre(),
    coutReference: coutReference ? coutReference.euros() : null, coutCalcule: coutTotal.euros(),
    effetTarif, effetEcart, soldeAExpliquer: solde, quartDuPointZero: quartPZ, controleJaugeAvantLivraison: controleJauge,
    ventesManquantes: { jours: joursManquants, marginePartielle: joursManquants.length > 0 },
    exact: { coutCalcule: coutTotal, coutReference },
  });
  return {
    statut: 'ok', motif: null,
    ventes: ventesSortie.map((v) => ({ id: v.id, date: v.date, quart: v.quart, litres: v.litres.nombre(), litresConfirmes: v.litresConfirmes.nombre(), coutEur: v.cout.euros(), coutParLitre: v.litres.signe() ? v.cout.sur(v.litres) : null, parts: v.parts.map((p) => ({ litres: p.litres, cout: p.cout, cas: p.cas })), cas: v.cas, exact: { cout: v.cout, litresConfirmes: v.litresConfirmes } })),
    couchesFin: sortieCouches(couchesFin), couchesFinEnregistrees: sortieCouches(couchesFinEnr), chaineEnregistreeComplete: chaineComplete && chaineEnrOk,
    litresAExpliquer: effetEcart.disponible && !effetEcart.intervalle ? effetEcart.litresAExpliquer : null,
    synthese,
  };
}

const signeL = (f) => (f.signe() > 0 ? '+' : f.signe() < 0 ? '−' : '') + fmtL(f);
const fmtEurSigne = (f) => (f.signe() > 0 ? '+' : f.signe() < 0 ? '−' : '') + fmtEur(f);
// La phrase de borne (3.11) : une seule borne, en clair ; le sens vient du signe calculé, jamais écrit d'avance.
function phraseEcart(ev, k) {
  const N = fmtL(ev.abs()), sens = (f) => (f.signe() > 0 ? 'supérieure' : 'inférieure');
  if (ev.signe() > 0) {   // excédent : affiché = pile attendue ; deux scénarios
    const a = k.ecR, b = k.ecA;
    if (a.egal(ZERO) && b.egal(ZERO)) return null;
    if (a.signe() * b.signe() < 0) return { texte: 'Selon la couche d\'origine, la marge serait entre ' + fmtEurSigne(minFr(a, b)) + ' et ' + fmtEurSigne(maxFr(a, b)) + '.', borne: null };
    const proche = a.abs().cmp(b.abs()) <= 0 ? a : b, loin = proche === a ? b : a;
    let texte = 'Si les ' + N + ' L proviennent de l\'ancien stock, la marge serait ' + sens(proche) + ' de ' + fmtEur(proche) + '.';
    if (!a.egal(b)) texte += ' Selon la couche d\'origine : de ' + fmtEur(proche) + ' à ' + fmtEur(loin) + (proche.signe() < 0 ? ' de moins.' : '.');
    return { texte, borne: proche.euros(), sens: proche.signe() > 0 ? 'superieure' : 'inferieure', auPlus: false };
  }
  // manque : le chiffre affiché est déjà le scénario des couches récentes ; la phrase prend l'autre borne, avec « au plus »
  if (k.unique) {
    const vs = k.vsPile;
    if (vs.egal(ZERO)) return null;
    return { texte: 'Les ' + N + ' L manquants sont retirés du stock du 1er : la marge est ' + sens(vs) + ' de ' + fmtEur(vs) + ' à celle du stock attendu.', borne: vs.euros(), sens: vs.signe() > 0 ? 'superieure' : 'inferieure', auPlus: false };
  }
  const o = k.ecA;
  if (o.egal(ZERO)) return null;
  return { texte: 'Si les ' + N + ' L manquants provenaient de l\'ancien stock, la marge serait ' + sens(o) + ' de ' + fmtEur(o) + ' au plus.', borne: o.euros(), sens: o.signe() > 0 ? 'superieure' : 'inferieure', auPlus: true };
}

const API = { CAUSES_QUANTITE, libelleChaineInterrompue, coutDesVentesDuMois, classerVentes, heureLocale, minutesDe, sourceDuTarif, sortir, retirer, METHODES_COUT_CARBURANT, LIBELLES_SOURCE_TARIF, LIBELLES_CAUSES, LIBELLE_PRIX_ACHAT_MANQUANT, LIBELLE_JAUGEAGE, libelleMotif, Fr, fr, UNITE, SEUIL_ECART_PCT, MOIS_NOMS };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
global.NexusCarburantCoutCouches = API;
})(typeof window !== 'undefined' ? window : globalThis);
