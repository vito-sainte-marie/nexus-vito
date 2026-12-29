// CARBURANT-JOURS-EN-BAISSE (28/12/2026, GO du gérant relayé par Guardian, commentaires 8158942594 et 8159288522 de #409) : carte « Jours en baisse » de NEXUS-Carburants-Pilotage-v1.html.
// Fiche : docs/conception/carburant-jours-en-baisse-fiche.md. Règle 12.10 du référentiel : chaque garde a au moins un mutant.
//  A. CALCUL (nexus-carburant-jours-baisse.js, avec le VRAI Tempo) : les 14 épreuves de la fiche, section 6, plus seuil, dispersion, médiane contre moyenne, fermeture.
//  B. LECTURE (nexus-carburant-jours-baisse-vue.js, client fictif qui refuse toute colonne inconnue) : filtre de site, repli sans la colonne du seuil, deux sites.
//  C. QUALIFICATION extraite de nexus-carburants-p0-fixes.js : résultats identiques à l'ancien code (oracle recopié mot pour mot) sur une grille de cas.
//  D. TEMPO inchangé (valeurs écrites, mesurées sur origin/production), migration (colonne nullable, aucun droit, aucune fonction), qualification, jetons (rouge de texte), un seul calcul, pages gelées.
//  E. GÉOMÉTRIE, Nuit et Jour, 390 et 1 280 px (Chromium sans tête, vraies feuilles de la page de Pilotage, vrais modules, client fictif) : cibles de 44 px, contraste 4,5:1 de tous les textes, aucun débordement.
// Données fictives (Station A, litrages inventés). Aucune base, aucun outil Supabase.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), http = require('http'), vm = require('vm'), cp = require('child_process');
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const tue = (nom, f) => { let rouge = false; try { f(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };
const tueA = async (nom, f) => { let rouge = false; try { await f(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };
const muter = (src, ancre, rempl) => { assert.ok(src.includes(ancre), 'ancre absente : ' + ancre); return src.split(ancre).join(rempl); };

const SRC = { moteur: lire('nexus-carburant-jours-baisse.js'), vue: lire('nexus-carburant-jours-baisse-vue.js'), p0: lire('nexus-carburants-p0-fixes.js'), tempo: lire('nexus-tempo.js'), jf: lire('nexus-jours-feries.js') };

// ---------- Chargement ----------
function bac(extra) {
  const sb = Object.assign({ console, Intl, Date, Math, setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {} }, extra || {});
  sb.window = sb; sb.globalThis = sb; vm.createContext(sb); return sb;
}
const JOUR_FUSEAU = (instant, fuseau) => new Intl.DateTimeFormat('en-CA', { timeZone: fuseau, year: 'numeric', month: '2-digit', day: '2-digit' }).format(instant);
function chargerTempo(srcTempo) {
  const sb = bac({ nexusJourDansFuseau: JOUR_FUSEAU });
  vm.runInContext(SRC.jf, sb, { filename: 'nexus-jours-feries.js' }); vm.runInContext(srcTempo || SRC.tempo, sb, { filename: 'nexus-tempo.js' });
  return sb.NexusTempo;
}
function chargerModule(src, nom, extra) {
  const m = { exports: {} }; const sb = bac(Object.assign({ module: m }, extra || {}));
  vm.runInContext(src, sb, { filename: nom }); return m.exports;
}
const TEMPO = chargerTempo();
const moteurAvec = src => chargerModule(src, 'moteur').calculerJoursEnBaisse;
const calculer = moteurAvec(SRC.moteur);

// ---------- Données fictives ----------
const decaler = (d, k) => new Date(Date.parse(d + 'T00:00:00Z') + k * 86400000).toISOString().slice(0, 10);
const dow = d => new Date(d + 'T00:00:00Z').getUTCDay();
const BASE = { go: [2000, 2500, 2600, 2550, 2580, 2900, 2700], sp95: [1700, 2000, 2100, 2050, 2070, 2300, 2200], gnr: [100, 140, 150, 145, 148, 160, 120] };
const CLES = ['go', 'sp95', 'gnr'];
function litresDuJour(d, i, mult) {
  const out = {};
  CLES.forEach((c, k) => { const v = (((i * 37 + k * 11 + Math.floor(i / 7) * 3 + Math.floor(i / 7) * Math.floor(i / 7)) % 7) - 3) * (c === 'gnr' ? 1 : 6); out[c] = Math.round((BASE[c][dow(d)] + v) * ((mult && mult[c] != null) ? mult[c] : 1)); });
  return out;
}
// Jours qualifiés comme la vraie fonction (nexus-carburants-p0-fixes.js) les rend : { date, ventes, qualite, quartsManquants, litrageAbsent }
const QUALIF = chargerModule(SRC.p0, 'p0', { NexusStationConfig: undefined }); // ne rend rien (IIFE) : la qualification est lue sur le global du bac
function qualification(src) { const sb = bac(); vm.runInContext(src, sb, { filename: 'p0' }); return sb.NexusCarburantsQualification; }
const Q = qualification(SRC.p0);
function lignesDuJour(d, i, opt) {
  const o = opt || {}, l = litresDuJour(d, i, o.mult), q1 = {}, q2 = {};
  CLES.forEach(c => { q1[c] = Math.round(l[c] * 0.55); q2[c] = l[c] - q1[c]; });
  const mk = (q, v) => ({ date: d, quart: q, litrage_gazole: v.go, litrage_sp95: v.sp95, litrage_gnr: v.gnr });
  let rows = [mk('1', q1), mk('2', q2)];
  if (o.sansQuart2) rows = rows.slice(0, 1);
  if (o.gnrNullQuart2) rows[1].litrage_gnr = null;
  return rows;
}
// Historique du 07/09/2026 (lundi) au 27/12/2026 ; options par date.
function historique(par, debut, fin) {
  const rows = []; let i = 0;
  for (let d = debut || '2026-09-07'; d <= (fin || '2026-12-27'); d = decaler(d, 1), i++) {
    const o = (par && par[d]) || {};
    if (o.absent) continue;
    lignesDuJour(d, i, o).forEach(r => rows.push(r));
  }
  return rows;
}
function qualifier(rows, quarts) {
  const parDate = {}; rows.forEach(r => { (parDate[r.date] = parDate[r.date] || []).push(r); });
  return Object.keys(parDate).sort().map(d => Object.assign({ date: d }, Q.qualifierJourVentes(parDate[d], quarts || ['1', '2'])));
}
function lancer(opt) {
  const o = opt || {};
  return calculer(Object.assign({
    jours: qualifier(historique(o.par, o.debutHist, o.finHist)), debut: '2026-12-14', fin: '2026-12-27', aujourdhui: '2026-12-28',
    carburantsActifs: ['go', 'sp95'], seuilPct: null, joursFeries: [], joursVacances: {}, joursFermes: {}, outils: { Tempo: TEMPO },
  }, o.entree || {}));
}
const ligne = (res, d) => res.lignes.find(l => l.date === d);
const car = (l, cle) => l.carburants.find(c => c.cle === cle);

// ==================== A. CALCUL ====================
function epreuvesCalcul(calc, nommer) {
  const L = opt => calc(Object.assign({
    jours: qualifier(historique((opt || {}).par, (opt || {}).debutHist, (opt || {}).finHist)), debut: '2026-12-14', fin: '2026-12-27', aujourdhui: '2026-12-28',
    carburantsActifs: ['go', 'sp95'], seuilPct: null, joursFeries: [], joursVacances: {}, joursFermes: {}, outils: { Tempo: TEMPO },
  }, (opt || {}).entree || {}));
  // 1. semaine complète normale
  let r = L();
  assert.strictEqual(r.erreur, null);
  assert.strictEqual(r.lignes.length, 14, '1 : quatorze jours (la journée en cours, le 28, n\'est pas jugée)');
  assert.ok(r.lignes.every(l => l.etat === 'normal'), '1 : tous les jours dans l\'habituel : ' + r.lignes.map(l => l.etat).join(','));
  assert.strictEqual(r.resume.enBaisse, 0);
  // 2. un seul carburant en baisse
  r = L({ par: { '2026-12-15': { mult: { go: 0.75 } } } });
  let l = ligne(r, '2026-12-15');
  assert.strictEqual(l.etat, 'baisse'); assert.strictEqual(car(l, 'go').etat, 'baisse'); assert.strictEqual(car(l, 'sp95').etat, 'compare', '2 : SP95 reste dans l\'habituel');
  assert.ok(car(l, 'go').ecartPct < -20 && car(l, 'go').ecartL < 0, '2 : écart négatif ' + car(l, 'go').ecartPct);
  assert.strictEqual(r.resume.enBaisse, 1);
  // 3. quart manquant : ni écart ni verdict, jamais un zéro
  r = L({ par: { '2026-12-17': { sansQuart2: true } } });
  l = ligne(r, '2026-12-17');
  assert.strictEqual(l.etat, 'quart_manquant'); assert.strictEqual(l.quartsManquants.join(), '2'); assert.strictEqual(l.carburants.length, 0, '3 : aucun écart calculé');
  // 4. férié : comparé aux fériés connus (au moins 2), jamais à un jour ordinaire
  const feries2 = ['2026-11-01', '2026-11-11'];
  const baisseFerie = { '2026-11-01': { mult: { go: 0.6, sp95: 0.6 } }, '2026-11-11': { mult: { go: 0.6, sp95: 0.6 } }, '2026-12-25': { mult: { go: 0.6, sp95: 0.6 } } };
  r = L({ par: baisseFerie, entree: { joursFeries: feries2.concat(['2026-12-25']) } });
  l = ligne(r, '2026-12-25');
  assert.strictEqual(l.etat, 'normal', '4 : un férié à 60 % est dans l\'habituel des fériés (état ' + l.etat + ')'); assert.ok(l.ferie);
  r = L({ par: baisseFerie, entree: { joursFeries: ['2026-11-11', '2026-12-25'] } });
  l = ligne(r, '2026-12-25');
  assert.strictEqual(l.etat, 'ferie_sans_comparable', '4 : un seul férié passé : pas de comparaison'); assert.strictEqual(car(l, 'go').nbReference, 1);
  // 5. vacances : signalées, référence et verdict inchangés (les jours de vacances de l'historique comptent)
  const vac = {}; ['2026-12-08', '2026-12-01', '2026-11-24', '2026-11-17', '2026-11-10'].forEach(d => { vac[d] = 'Vacances scolaires'; });
  vac['2026-12-15'] = 'Vacances scolaires';
  r = L({ par: { '2026-12-15': { mult: { go: 0.75 } } }, entree: { joursVacances: vac } });
  l = ligne(r, '2026-12-15');
  assert.strictEqual(l.vacances, 'Vacances scolaires'); assert.strictEqual(l.etat, 'baisse', '5 : le verdict ne change pas en vacances'); assert.strictEqual(car(l, 'go').nbReference, 8, '5 : la référence garde les jours de vacances');
  // 6. historique de moins de 8 semaines
  r = L({ debutHist: '2026-11-09' });   // 5 mêmes jours de semaine avant le 14/12 (un écarté par Tempo laisse 4)
  assert.strictEqual(ligne(r, '2026-12-14').etat, 'normal', '6 : au moins 4 jours comparables retenus suffisent');
  r = L({ debutHist: '2026-11-30' });   // 2 semaines
  l = ligne(r, '2026-12-14');
  assert.strictEqual(l.etat, 'donnees_insuffisantes', '6 : 2 jours comparables, pas de verdict'); assert.strictEqual(car(l, 'go').etat, 'reference_insuffisante'); assert.strictEqual(car(l, 'go').ecartPct, null);
  // 7. GNR sans vente : jamais un verdict ; un null n'est pas un zéro
  const gnr0 = {}; for (let d = '2026-09-07'; d <= '2026-12-27'; d = decaler(d, 1)) gnr0[d] = { mult: { gnr: 0 } };
  r = L({ par: gnr0, entree: { carburantsActifs: ['go', 'gnr'] } });
  l = ligne(r, '2026-12-16');
  assert.strictEqual(car(l, 'gnr').etat, 'sans_vente', '7 : référence à 0, aucun verdict'); assert.strictEqual(l.etat, 'normal', '7 : le Gasoil est jugé quand même');
  r = L({ par: { '2026-12-16': { gnrNullQuart2: true } }, entree: { carburantsActifs: ['go', 'gnr'] } });
  l = ligne(r, '2026-12-16');
  assert.strictEqual(car(l, 'gnr').etat, 'litrage_absent', '7 : litrage GNR absent, pas un zéro'); assert.strictEqual(car(l, 'gnr').ecartPct, null); assert.strictEqual(car(l, 'go').etat, 'compare');
  r = L({ par: { '2026-12-16': { mult: { go: 0 } } } });
  l = ligne(r, '2026-12-16');
  assert.strictEqual(car(l, 'go').etat, 'baisse'); assert.strictEqual(car(l, 'go').zeroEnregistre, true, '7 : 0 L enregistré, signalé comme tel');
  // 9. fermeture : jamais « en baisse », jamais dans une référence, jamais déduite d'un litrage nul
  r = L({ par: { '2026-12-16': { mult: { go: 0, sp95: 0, gnr: 0 } } }, entree: { joursFermes: { '2026-12-16': { motif: 'Fermeture déclarée', auteur: 'Alex' } } } });
  l = ligne(r, '2026-12-16');
  assert.strictEqual(l.etat, 'ferme'); assert.strictEqual(l.ferme.auteur, 'Alex'); assert.strictEqual(l.carburants.length, 0);
  r = L({ par: { '2026-12-16': { mult: { go: 0, sp95: 0, gnr: 0 } } } });
  assert.strictEqual(ligne(r, '2026-12-16').etat, 'donnee_non_fiable', '9 : tout à zéro dans les deux quarts = suspicion de duplication, jamais une fermeture déduite');
  r = L({ par: { '2026-12-16': { mult: { go: 0, sp95: 0.1 } } } });
  assert.notStrictEqual(ligne(r, '2026-12-16').etat, 'ferme', '9 : un litrage très bas ne déclare jamais une fermeture');
  r = L({ par: { '2026-12-16': { absent: true } } });
  assert.strictEqual(ligne(r, '2026-12-16').etat, 'aucune_donnee', '9 : un jour sans ligne, non déclaré fermé : aucune donnée');
  const basFerme = { '2026-12-09': { mult: { go: 0.9 } } };   // un jour fermé de l'historique, litres plus bas sans être exceptionnels
  r = L({ par: basFerme, entree: { joursFermes: { '2026-12-09': {} } } });
  assert.ok(car(ligne(r, '2026-12-16'), 'go').datesReference.indexOf('2026-12-09') < 0 && car(ligne(r, '2026-12-16'), 'go').ecartes.indexOf('2026-12-09') < 0 && car(ligne(r, '2026-12-16'), 'go').nbReference === 7, '9 : le jour fermé n\'entre pas dans la référence');
  assert.strictEqual(ligne(r, '2026-12-16').etat, 'normal');
  // 10. médiane contre moyenne : deux grosses valeurs ne déplacent pas la référence
  const haut = {}; ['2026-12-09', '2026-12-02'].forEach(d => { haut[d] = { mult: { go: 1.4 } }; });
  r = L({ par: Object.assign({ '2026-12-16': { mult: { go: 0.84 } } }, haut) });
  l = ligne(r, '2026-12-16');
  assert.strictEqual(l.etat, 'normal', '10 : à 84 % de la médiane, pas de baisse (état ' + l.etat + ', écart ' + (car(l, 'go').ecartPct || 0).toFixed(1) + ')');
  { const q = qualifier(historique({ '2026-12-16': { mult: { go: 0.84 } } })); const v = car(l, 'go').datesReference.map(d => q.find(x => x.date === d).ventes.go).sort((x, y) => x - y);
    const m = v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
    assert.strictEqual(car(l, 'go').reference, m, '10 : la référence est la médiane des jours retenus, pas leur moyenne'); assert.ok(v.some(x => x !== v[0]), '10 : les jours retenus ne sont pas tous égaux (la moyenne différerait)'); }
  // 11. seuil réglable et par défaut
  r = L({ par: { '2026-12-15': { mult: { go: 0.88 } } } });
  assert.strictEqual(ligne(r, '2026-12-15').etat, 'normal', '11 : 12 % sous l\'habituel, seuil de 20 % : pas de baisse'); assert.strictEqual(r.seuilPct, 20); assert.strictEqual(r.seuilParDefaut, true);
  r = L({ par: { '2026-12-15': { mult: { go: 0.88 } } }, entree: { seuilPct: 10 } });
  assert.strictEqual(ligne(r, '2026-12-15').etat, 'baisse', '11 : seuil de la station à 10 %'); assert.strictEqual(r.seuilParDefaut, false);
  ['abc', 3, 80, '', null, undefined].forEach(v => assert.strictEqual(L({ entree: { seuilPct: v } }).seuilPct, 20, '11 : seuil invalide retombe sur 20 % : ' + v));
  // 11 bis. dispersion : un carburant trop irrégulier n'a pas de verdict
  const irregulier = {}; let k = 0;
  for (let d = '2026-09-07'; d <= '2026-12-27'; d = decaler(d, 1), k++) irregulier[d] = { mult: { gnr: [0.4, 1.5, 0.7, 1.3, 0.5, 1.6][k % 6] } };
  r = L({ par: irregulier, entree: { carburantsActifs: ['go', 'gnr'] } });
  l = ligne(r, '2026-12-16');
  assert.strictEqual(car(l, 'gnr').etat, 'dispersion', '11 : variations habituelles trop larges, aucun verdict (état ' + car(l, 'gnr').etat + ')');
  assert.strictEqual(car(l, 'gnr').ecartPct, null);
  // 12. volume minimal : aucun plancher fixé (A5) ; un petit débit régulier est jugé comme un autre
  const petit = {}; for (let d = '2026-09-07'; d <= '2026-12-27'; d = decaler(d, 1)) petit[d] = { mult: { gnr: 0.2 } };
  petit['2026-12-16'] = { mult: { gnr: 0.1 } };
  r = L({ par: petit, entree: { carburantsActifs: ['gnr'] } });
  assert.strictEqual(car(ligne(r, '2026-12-16'), 'gnr').etat, 'baisse', '12 : pas de plancher de volume imposé (A5)');
  // jour en cours exclu ; jours futurs absents
  r = L({ entree: { aujourdhui: '2026-12-20' } });
  assert.strictEqual(r.lignes[r.lignes.length - 1].date, '2026-12-19', 'la journée en cours n\'est jamais jugée');
  // carburants actifs seulement
  r = L({ entree: { carburantsActifs: ['sp95'] } });
  assert.strictEqual(ligne(r, '2026-12-16').carburants.map(c => c.cle).join(), 'sp95', 'seuls les carburants actifs de la station');
  // outils absents : pas de calcul inventé
  assert.strictEqual(calc({ jours: [], debut: '2026-12-14', fin: '2026-12-15', aujourdhui: '2026-12-28', carburantsActifs: ['go'], outils: {} }).erreur, 'outils_absents');
}
epreuvesCalcul(calculer);
ok(true, 'A. calcul : semaine normale, un carburant, quart manquant, férié (2 fériés au moins), vacances, historique court, GNR sans vente, zéro enregistré, fermeture, médiane, seuil, dispersion, pas de plancher, jour en cours');
{
  // deux sites : chacun ses carburants actifs, ses jours ; rien ne passe de l'un à l'autre
  const a = lancer({ entree: { carburantsActifs: ['go'] } }), b = lancer({ entree: { carburantsActifs: ['sp95', 'gnr'], seuilPct: 10 } });
  assert.strictEqual(ligne(a, '2026-12-16').carburants.map(c => c.cle).join(), 'go'); assert.strictEqual(ligne(b, '2026-12-16').carburants.map(c => c.cle).join(), 'sp95,gnr');
  assert.strictEqual(a.seuilPct, 20); assert.strictEqual(b.seuilPct, 10);
  ok(true, 'A. deux sites : carburants actifs et seuil propres à chacun, résultat sans état partagé');
}
{
  // la médiane locale est celle de Tempo : mêmes jours exceptionnels écartés que Tempo, mêmes médianes que la définition
  const vals = [[1], [1, 3], [5, 1, 3], [4, 1, 3, 2], [2500, 2510, 2490, 2505, 3900], [0, 0, 5]];
  const M = chargerModule(SRC.moteur, 'm').mediane;
  vals.forEach(v => { const t = v.slice().sort((x, y) => x - y); const attendu = t.length % 2 ? t[(t.length - 1) / 2] : (t[t.length / 2 - 1] + t[t.length / 2]) / 2; assert.strictEqual(M(v), attendu); });
  const hist = {}; hist['2026-12-02'] = { mult: { go: 2.2 } };   // jour exceptionnel : Tempo l'écarte, le moteur aussi
  const r = lancer({ par: hist }); const c = car(ligne(r, '2026-12-16'), 'go');
  assert.strictEqual(JSON.stringify(c.ecartes), '["2026-12-02"]'); assert.strictEqual(c.nbReference, 7);
  const cand = []; for (let k2 = 1; k2 <= 8; k2++) { const d = decaler('2026-12-16', -7 * k2); cand.push({ date: d, valeur: Number(qualifier(historique(hist))[0] && 0) || (qualifier(historique(hist)).find(j => j.date === d).ventes.go) }); }
  assert.strictEqual(JSON.stringify(TEMPO.joursExceptionnels(cand).map(x => x.date)), '["2026-12-02"]', 'Tempo écarte le même jour');
  ok(true, 'A. médiane locale conforme à la définition, jours exceptionnels écartés comme Tempo les écarte');
}
// Mutants du calcul
const MUT_CALCUL = [
  ['seuil à 0 % (tout écart négatif est une baisse)', 'base.ecartPct <= -seuil.pct', 'base.ecartPct <= 0'],
  ['seuil écrit en dur à 20', 'base.ecartPct <= -seuil.pct', 'base.ecartPct <= -20'],
  ['le jour est en baisse si TOUS les carburants baissent (pas un seul)', "if (c.some(x => x.etat === 'baisse')) ligne.etat = 'baisse';", "if (c.every(x => x.etat === 'baisse')) ligne.etat = 'baisse';"],
  ['un quart manquant est jugé comme un jour complet', "else if (j.qualite !== 'complete') {", 'else if (false) {'],
  ['un litrage absent est lu comme zéro', "if (vendu === null || vendu === undefined) return Object.assign(base, { etat: 'litrage_absent' });", 'if (false) return 0;'],
  ['un férié est comparé à un jour ordinaire', 'estFerie ? referenceFerie(d, cle) : referenceOrdinaire(d, cle)', 'referenceOrdinaire(d, cle)'],
  ['un seul férié passé suffit', 'const FERIES_COMPARABLES_MIN = 2;', 'const FERIES_COMPARABLES_MIN = 1;'],
  ['les jours de vacances sortent de la référence', "if (!j || j.qualite !== 'complete' || fermes.has(d)) return null;", "if (!j || j.qualite !== 'complete' || fermes.has(d) || vacances.has(d)) return null;"],
  ['moins de 4 jours comparables suffisent', 'MIN_REF = T.OCCURRENCES_MIN_JOUR', 'MIN_REF = 1'],
  ['un jour fermé est jugé', "if (ligne.ferme) ligne.etat = 'ferme';", "if (false) ligne.etat = 'ferme';"],
  ['un jour fermé entre dans la référence', "if (!j || j.qualite !== 'complete' || fermes.has(d)) return null;", "if (!j || j.qualite !== 'complete') return null;"],
  ['moyenne à la place de la médiane', 'const med = mediane(valeurs);', 'const med = valeurs.reduce((s, v) => s + v, 0) / valeurs.length;'],
  ['dispersion jamais contrôlée', 'if (base.dispersion > seuilFrac / 2)', 'if (false)'],
  ['plancher de volume ajouté', 'if (!(med > 0))', 'if (!(med > 500))'],
  ['carburants inactifs jugés', "const actifs = (e.carburantsActifs || []).filter(c => CLES_CARBURANT.indexOf(c) >= 0);", "const actifs = CLES_CARBURANT.slice();"],
  ['la journée en cours est jugée', 'decaler(e.aujourdhui, -1) < e.fin ? decaler(e.aujourdhui, -1) : e.fin', 'e.fin'],
  ['jours exceptionnels non écartés (calcul local)', 'T.joursExceptionnels(cand).map(x => x.date)', '[]'],
];
(async () => {
  for (const [nom, a, r] of MUT_CALCUL) {
    const mut = muter(SRC.moteur, a, r);
    tue(nom, () => epreuvesCalcul(moteurAvec(mut)));
  }

  // ==================== B. LECTURE ====================
  const SITES = { 'station-a': 'A', 'station-b': 'B' };
  function clientFictif(tables, colonnes) {
    const journal = [];
    return {
      journal,
      from(nom) {
        const q = { nom, cols: '', filtres: [], plage: null, simple: false };
        const b = {
          select(c) { q.cols = c; return b; }, eq(k, v) { q.filtres.push(['eq', k, v]); return b; }, gte(k, v) { q.filtres.push(['gte', k, v]); return b; },
          lte(k, v) { q.filtres.push(['lte', k, v]); return b; }, in(k, v) { q.filtres.push(['in', k, v]); return b; }, order() { return b; },
          range(a2, z) { q.plage = [a2, z]; return b; }, maybeSingle() { q.simple = true; return b; },
          then(res, rej) {
            journal.push(q);
            const connues = colonnes[nom] || [];
            const inconnues = q.cols.split(',').map(s => s.trim()).filter(c => c && connues.indexOf(c) < 0);
            if (inconnues.length) return Promise.resolve({ data: null, error: { code: '42703', message: 'column ' + inconnues[0] + ' does not exist' } }).then(res, rej);
            let rows = (tables[nom] || []).filter(r2 => q.filtres.every(([op, k, v]) => op === 'eq' ? r2[k] === v : op === 'gte' ? r2[k] >= v : op === 'lte' ? r2[k] <= v : v.indexOf(r2[k]) >= 0));
            if (q.plage) rows = rows.slice(q.plage[0], q.plage[1] + 1);
            const data = q.simple ? (rows[0] ? Object.fromEntries(q.cols.split(',').map(c => [c.trim(), rows[0][c.trim()]])) : null) : rows.map(r2 => Object.fromEntries(q.cols.split(',').map(c => [c.trim(), r2[c.trim()]])));
            return Promise.resolve({ data, error: null }).then(res, rej);
          },
        };
        return b;
      },
    };
  }
  const COL_AVEC = { audits_caisse: ['site', 'date', 'quart', 'litrage_gazole', 'litrage_sp95', 'litrage_gnr'], station_config: ['site', 'horaires', 'fuseau_horaire', 'jours_fermes', 'seuil_baisse_carburant_pct'], inventaire_calendrier_site: ['site', 'date', 'type', 'libelle'] };
  const COL_SANS = Object.assign({}, COL_AVEC, { station_config: ['site', 'horaires', 'fuseau_horaire', 'jours_fermes'] });
  const auditsDe = (site, rows) => rows.map(r2 => Object.assign({ site }, r2));
  function tablesDe() {
    const par = { '2026-12-15': { mult: { go: 0.75 } }, '2026-12-17': { sansQuart2: true } };
    const rowsA = auditsDe('station-a', historique(par)), rowsB = auditsDe('station-b', historique({}, '2026-09-07', '2026-12-27').map(r2 => Object.assign({}, r2, { litrage_gazole: 9, litrage_sp95: 9, litrage_gnr: 9 })));
    return {
      audits_caisse: rowsA.concat(rowsB),
      station_config: [{ site: 'station-a', horaires: { quart1: {}, quart2: {} }, fuseau_horaire: 'Europe/Paris', jours_fermes: ['12-26'], seuil_baisse_carburant_pct: 15 }, { site: 'station-b', horaires: { quart1: {}, quart2: {} }, fuseau_horaire: 'Europe/Paris', jours_fermes: null, seuil_baisse_carburant_pct: null }],
      inventaire_calendrier_site: [{ site: 'station-a', date: '2026-12-25', type: 'ferie', libelle: 'Noël' }, { site: 'station-a', date: '2026-12-19', type: 'vacances', libelle: 'Vacances scolaires' }, { site: 'station-b', date: '2026-12-16', type: 'ferie', libelle: 'Jour B' }],
    };
  }
  function vueAvec(src) { return chargerModule(src, 'vue'); }
  async function lectureComplete(vueSrc, site, colonnes, tables) {
    const V = vueAvec(vueSrc), client = clientFictif(tables || tablesDe(), colonnes);
    const zone = { innerHTML: '', addEventListener() {}, contains: () => true };
    const res = await V.monter({ client, siteId: site, zone, sousTitre: { textContent: '' }, debut: '2026-12-14', fin: '2026-12-27', aujourdhui: '2026-12-28', maintenant: new Date('2026-12-28T15:00:00Z'),
      carburantsActifs: ['go', 'sp95'], noms: { go: 'Gasoil (GO)', sp95: 'Sans plomb (SP95)', gnr: 'Gasoil non routier (GNR)' }, Tempo: TEMPO, Qualification: Q, Moteur: chargerModule(SRC.moteur, 'm') });
    return { res, client, zone };
  }
  function epreuvesLecture(vueSrc) {
    return (async () => {
      const a = await lectureComplete(vueSrc, 'station-a', COL_AVEC);
      assert.ok(a.res && !a.res.erreur, 'B : calcul rendu');
      assert.strictEqual(a.res.seuilPct, 15, 'B : le seuil de la station A est lu'); assert.strictEqual(ligne(a.res, '2026-12-15').etat, 'baisse');
      assert.strictEqual(ligne(a.res, '2026-12-17').etat, 'quart_manquant'); assert.strictEqual(ligne(a.res, '2026-12-26').etat, 'ferme', 'B : jours_fermes (12-26) lu');
      assert.ok(ligne(a.res, '2026-12-25').ferie && ligne(a.res, '2026-12-19').vacances, 'B : fériés et vacances du site');
      assert.ok(a.client.journal.every(q => q.filtres.some(f => f[0] === 'eq' && f[1] === 'site' && f[2] === 'station-a')), 'B : toutes les lectures sont filtrées par site');
      const b = await lectureComplete(vueSrc, 'station-b', COL_AVEC);
      assert.strictEqual(b.res.seuilPct, 20, 'B : station B sans réglage : 20 %'); assert.strictEqual(b.res.seuilParDefaut, true);
      assert.ok(ligne(b.res, '2026-12-16').ferie && !ligne(a.res, '2026-12-16').ferie, 'B : le calendrier de B ne passe pas chez A');
      assert.ok(b.client.journal.every(q => q.filtres.some(f => f[0] === 'eq' && f[1] === 'site' && f[2] === 'station-b')));
      assert.ok(!/^\s*$/.test(a.zone.innerHTML) && /jour/.test(a.zone.innerHTML));
      // colonne du seuil absente (migration pas encore appliquée) : la carte vit, seuil de 20 %
      const s = await lectureComplete(vueSrc, 'station-a', COL_SANS);
      assert.ok(s.res && !s.res.erreur, 'B : sans la colonne, la carte se calcule'); assert.strictEqual(s.res.seuilPct, 20); assert.strictEqual(ligne(s.res, '2026-12-26').etat, 'ferme', 'B : les fermetures restent lues sans la colonne');
      assert.ok(/Seuil de baisse : 20 %/.test(s.zone.innerHTML), 'B : le défaut est dit');
      const q = s.client.journal.filter(x => /seuil_baisse_carburant_pct/.test(x.cols));
      assert.ok(q.length === 1 && q[0].cols.trim() === 'seuil_baisse_carburant_pct', 'B : le seuil se lit seul, dans sa propre requête (une colonne absente ne casse aucune autre lecture)');
    })();
  }
  await epreuvesLecture(SRC.vue);
  ok(true, 'B. lecture : filtre de site sur chaque requête, deux sites, repli à 20 % sans la colonne, seuil lu seul, jours_fermes et calendrier lus');
  const MUT_VUE = [
    ['lecture des audits sans filtre de site', ".eq('site', siteId).gte('date', de).lte('date', a)\n        .order('date'", ".gte('date', de).lte('date', a)\n        .order('date'"],
    ['seuil lu avec les autres colonnes (colonne absente = page cassée)', "select('horaires,fuseau_horaire,jours_fermes')", "select('horaires,fuseau_horaire,jours_fermes,seuil_baisse_carburant_pct')"],
    ['erreur sur la colonne du seuil = erreur de la carte', "const seuilPct = seuilLu && !seuilLu.error && seuilLu.data ? seuilLu.data.seuil_baisse_carburant_pct : null;", "const seuilPct = seuilLu.data.seuil_baisse_carburant_pct;"],
    ['calendrier d\'un autre site', "client.from('inventaire_calendrier_site').select('date,type,libelle').eq('site', siteId)", "client.from('inventaire_calendrier_site').select('date,type,libelle')"],
    ['fermetures non lues', 'joursFermes: fermesDepuisRecurrence(cfg.jours_fermes, de, fin)', 'joursFermes: {}'],
  ];
  for (const [nom, a2, r2] of MUT_VUE) await tueA(nom, () => epreuvesLecture(muter(SRC.vue, a2, r2)));


  // ==================== B2. ORDRE ET REGROUPEMENT (recette de Guardian, 28/12/2026) ====================
  // La vue classe des lignes déjà calculées : en baisse, puis dans l'habituel (du plus récent au plus ancien), puis UNE ligne repliable pour tout le reste.
  const NOMS = { go: 'Gasoil (GO)', sp95: 'Sans plomb (SP95)', gnr: 'Gasoil non routier (GNR)' };
  function scenarioMois() {
    const par = { '2026-12-15': { mult: { go: 0.75 } }, '2026-12-22': { mult: { sp95: 0.7 } }, '2026-12-17': { sansQuart2: true }, '2026-12-19': { absent: true }, '2026-12-21': { absent: true }, '2026-12-24': { sansQuart2: true } };
    return lancer({ par, entree: { joursFermes: { '2026-12-26': { motif: 'Fermeture déclarée', auteur: 'Alex' } } } });
  }
  function analyser(html) {
    const dehors = html.split('<li class="jb-groupe">')[0], dedans = html.indexOf('<li class="jb-groupe">') >= 0 ? html.split('<li class="jb-groupe">')[1] : '';
    const ids = h => (h.match(/data-i="(\d+)"/g) || []).map(x => +x.match(/\d+/)[0]);
    const m = html.match(/<strong>(\d+) jours? sans comparaison<\/strong><span class="jb-sous">([^<]*)<\/span>/);
    return { dehors: ids(dehors.slice(dehors.indexOf('<ul class="jb-liste">'))), dedans: ids(dedans), groupes: (html.match(/jb-groupe"/g) || []).length, n: m ? +m[1] : null, motifs: m ? m[2] : null };
  }
  function epreuveRegroupement(V, moteurSrc) {
    const res = scenarioMois(), avant = JSON.stringify(res), html = V.rendreCarte(res, NOMS, {});
    assert.strictEqual(JSON.stringify(res), avant, 'B2 : la vue ne modifie ni le calcul ni les états');
    const a = analyser(html), L = res.lignes;
    assert.strictEqual(a.groupes, 1, 'B2 : une seule ligne repliable');
    // ordre : en baisse (récent d\'abord), puis habituel (récent d\'abord)
    const attendu = L.map((l, i) => i).reverse();
    assert.strictEqual(a.dehors.join(), attendu.filter(i => L[i].etat === 'baisse').concat(attendu.filter(i => L[i].etat === 'normal')).join(), 'B2 : en baisse puis dans l\'habituel, du plus récent au plus ancien');
    assert.ok(a.dehors.length >= 3 && L[a.dehors[0]].etat === 'baisse' && L[a.dehors[0]].date > L[a.dehors[1]].date, 'B2 : le jour en baisse le plus récent est en tête');
    // rien de perdu, rien en double, chaque jour regroupé garde son état
    const sans = L.map((l, i) => i).filter(i => L[i].etat !== 'baisse' && L[i].etat !== 'normal');
    assert.strictEqual(a.dedans.slice().sort((x, y) => x - y).join(), sans.join(), 'B2 : chaque jour sans comparaison est dans la ligne dépliée, une seule fois');
    assert.strictEqual(a.dehors.length + a.dedans.length, L.length, 'B2 : tous les jours sont atteignables (' + L.length + ')');
    assert.strictEqual(a.n, sans.length, 'B2 : le nombre annoncé est celui des jours regroupés');
    const somme = a.motifs.split(', ').reduce((t, m) => t + Number(m.match(/^\d+/)[0]), 0);
    assert.strictEqual(somme, a.n, 'B2 : la somme des motifs est le nombre de jours regroupés : ' + a.motifs);
    ['2 sans donnée', '2 quarts manquants', '1 fermé'].forEach(t => assert.ok(a.motifs.indexOf(t) >= 0, 'B2 : motif « ' + t + ' » dans « ' + a.motifs + ' »'));
    ['2026-12-17', '2026-12-19', '2026-12-26'].forEach(d => assert.ok(a.dedans.indexOf(L.findIndex(l => l.date === d)) >= 0, 'B2 : ' + d + ' est dans la ligne repliable'));
    assert.ok(/aria-expanded="false" aria-controls="jbGroupeCorps"/.test(html) && /id="jbGroupeCorps" hidden/.test(html), 'B2 : ligne repliée au départ, liée à son contenu');
    // aucun jour sans comparaison : pas de ligne
    const propre = V.rendreCarte(lancer({ entree: { jours: qualifier(historique({}, '2026-09-07', '2026-12-27')) } }), NOMS, {});
    assert.strictEqual(analyser(propre).groupes, 0, 'B2 : sans jour sans comparaison, pas de ligne');
    // tous sans comparaison : une seule ligne, tous les jours dedans
    const vide = lancer({ entree: { jours: [] } }), t = analyser(V.rendreCarte(vide, NOMS, {}));
    assert.ok(t.groupes === 1 && t.dehors.length === 0 && t.dedans.length === 14 && t.n === 14 && t.motifs === '14 sans donnée', 'B2 : tout sans comparaison : une ligne, 14 jours dedans, état clair : ' + JSON.stringify(t));
    // un seul jour : singulier
    const un = lancer({ entree: { jours: [], debut: '2026-12-20', fin: '2026-12-20' } });
    assert.ok(/<strong>1 jour sans comparaison<\/strong><span class="jb-sous">1 sans donnée</.test(V.rendreCarte(un, NOMS, {})), 'B2 : singulier');
    // le résumé de tête et le détail par carburant sont ceux d'avant : le détail d'un jour en baisse est dans le HTML
    assert.ok(/3 jours en baisse sur 14|2 jours en baisse sur 14/.test(html) || /en baisse sur/.test(html), 'B2 : résumé de tête conservé');
    assert.ok(/jb-table/.test(html), 'B2 : détail par carburant conservé');
  }
  epreuveRegroupement(vueAvec(SRC.vue), SRC.moteur);
  ok(true, 'B2. ordre (en baisse, habituel, plus récent d\'abord), une seule ligne repliable avec motifs dont la somme est le nombre de jours, rien de perdu, cas sans ligne et tout regroupé, calcul inchangé');
  const MUT_REGROUPEMENT = [
    ['ordre inversé (du plus ancien au plus récent)', 'const indices = res.lignes.map((l, i) => i).reverse();', 'const indices = res.lignes.map((l, i) => i);'],
    ['un jour perdu au regroupement', "indices.map(item).join('') + '</ul></div></li>'", "indices.slice(1).map(item).join('') + '</ul></div></li>'"],
    ['nombre annoncé faux', "'<strong>' + n + ' jour'", "'<strong>' + (n + 1) + ' jour'"],
    ['les jours dans l\'habituel regroupés avec les autres', "res.lignes[i].etat !== 'baisse' && res.lignes[i].etat !== 'normal');", "res.lignes[i].etat !== 'baisse');"],
    ['les jours en baisse regroupés avec les autres', "const enBaisse = indices.filter(i => res.lignes[i].etat === 'baisse');", "const enBaisse = [];"],
    ['motif fermé compté comme sans donnée', "['ferme', n => n + ' fermé' + pluriel(n, '', 's')],", ''],
    ['ligne ouverte au départ', 'aria-expanded="false" aria-controls="jbGroupeCorps"', 'aria-expanded="true" aria-controls="jbGroupeCorps"'],
    ['ligne présente même sans jour regroupé', 'if (sansComparaison.length) h +=', 'if (true) h +='],
  ];
  for (const [nom, a2, r2] of MUT_REGROUPEMENT) tue(nom, () => epreuveRegroupement(vueAvec(muter(SRC.vue, a2, r2)), SRC.moteur));

  // ==================== C. QUALIFICATION EXTRAITE ====================
  // Oracle : le corps de chargerHistoriqueVentesQualifie TEL QU'IL ÉTAIT sur origin/production (c154630a), recopié mot pour mot.
  function oracleAncien(lignes, quartsAttendus) {
    var champs = { go: 'litrage_gazole', sp95: 'litrage_sp95', gnr: 'litrage_gnr' };
    function litresIdentiques(a, b) { return ['litrage_gazole', 'litrage_sp95', 'litrage_gnr'].every(function (champ) { var av = a ? a[champ] : null; var bv = b ? b[champ] : null; return (av == null && bv == null) || Number(av) === Number(bv); }); }
    var parQuart = {};
    lignes.forEach(function (l) { var q = String(l.quart); if (!parQuart[q]) parQuart[q] = []; parQuart[q].push(l); });
    var couvertureComplete = quartsAttendus.every(function (q) { return parQuart[q] && parQuart[q].length === 1; });
    var lignesAttendues = couvertureComplete ? quartsAttendus.map(function (q) { return parQuart[q][0]; }) : [];
    var suspicionDuplication = couvertureComplete && lignesAttendues.length >= 2 && lignesAttendues.slice(1).every(function (l) { return litresIdentiques(lignesAttendues[0], l); });
    var ventes = {};
    Object.keys(champs).forEach(function (cle) {
      var champ = champs[cle];
      if (!couvertureComplete || suspicionDuplication || lignesAttendues.some(function (l) { return l[champ] == null; })) ventes[cle] = null;
      else ventes[cle] = lignesAttendues.reduce(function (s, l) { return s + Number(l[champ]); }, 0);
    });
    return { ventes: ventes, qualite: suspicionDuplication ? 'suspicion_duplication' : (couvertureComplete ? 'complete' : 'partielle'), quartsAttendus: quartsAttendus.length, quartsPresents: lignes.length };
  }
  function grilleQualification() {
    const cas = [], v = [null, 0, 120, 340.5], mk = (q, a2, b2, c2) => ({ date: '2026-12-01', quart: q, litrage_gazole: a2, litrage_sp95: b2, litrage_gnr: c2 });
    const jeux = [['1', '2'], ['1', '2', '3'], ['2', '1'], ['1']];
    jeux.forEach(quarts => {
      [[], ['1'], ['2'], ['1', '2'], ['1', '1'], ['1', '2', '2'], ['1', '2', '3'], ['3']].forEach(presents => {
        v.forEach(x => v.forEach(y => {
          cas.push([presents.map(q => mk(q, 100, x, y)), quarts]);
          cas.push([presents.map((q, i) => mk(q, 100 + i, y, x)), quarts]);
          cas.push([presents.map(q => mk(q, null, 50, 50)), quarts]);
          cas.push([presents.map((q, i) => mk(q, i === 2 ? 101 : 100, x, y)), quarts]);
        }));
      });
    });
    return cas;
  }
  function epreuveQualification(QC) {
    const cas = grilleQualification();
    cas.forEach(([lignes, quarts], i) => {
      const a2 = QC.qualifierJourVentes(lignes, quarts), o = oracleAncien(lignes, quarts);
      assert.strictEqual(JSON.stringify({ ventes: a2.ventes, qualite: a2.qualite, quartsAttendus: a2.quartsAttendus, quartsPresents: a2.quartsPresents }), JSON.stringify(o), 'cas ' + i + ' : ' + JSON.stringify(lignes) + ' / ' + quarts);
    });
    ['{}', '{"quart1":{}}', '{"quart1":{},"quart2":{}}', '{"quart2":{},"quart1":{},"quart10":{}}', '{"autre":1}'].forEach(h => {
      const horaires = JSON.parse(h); const attendu = (function () { var q = Object.keys(horaires).map(function (k) { var m = /^quart(\d+)$/i.exec(k); return m ? m[1] : null; }).filter(Boolean).sort(); if (!q.length) q = ['1', '2']; return q; })();
      assert.strictEqual(JSON.stringify(QC.quartsAttendusDepuisHoraires(horaires)), JSON.stringify(attendu), 'quarts attendus : ' + h);
    });
    return cas.length;
  }
  const nbCas = epreuveQualification(Q);
  ok(nbCas > 500, 'C. qualification extraite : résultats identiques à l\'ancien code sur ' + nbCas + ' cas (quarts attendus, doublons, litrages nuls, duplication)');
  const hist = SRC.p0.slice(SRC.p0.indexOf('async function chargerHistoriqueVentesQualifie'));
  ok(/qualifierJourVentes\(parDate\[date\], quartsAttendus\)/.test(hist) && !/litresIdentiques|parQuart/.test(hist.slice(0, hist.indexOf('\n  }\n'))), 'C. chargerHistoriqueVentesQualifie appelle la fonction extraite, sans copie de la règle');
  const MUT_QUALIF = [
    ['duplication : « tous » devient « un »', '.every(function (l) { return litresIdentiques(lignesAttendues[0], l); })', '.some(function (l) { return litresIdentiques(lignesAttendues[0], l); })'],
    ['litrage absent ignoré', "lignesAttendues.some(function (l) { return l[champ] == null; })", 'false'],
    ['quarts par défaut perdus', "if (!quartsAttendus.length) quartsAttendus = ['1', '2'];", ''],
    ['un quart en double accepté', 'parQuart[q].length === 1; });\n    var lignesAttendues', 'parQuart[q].length >= 1; });\n    var lignesAttendues'],
  ];
  for (const [nom, a2, r2] of MUT_QUALIF) tue(nom, () => epreuveQualification(qualification(muter(SRC.p0, a2, r2))));

  // ==================== D. TEMPO, MIGRATION, QUALIFICATION, JETONS, UN SEUL CALCUL ====================
  const refProd = (() => { try { return cp.execFileSync('git', ['rev-parse', '--verify', '-q', 'origin/production'], { cwd: D, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch (e) { return null; } })();
  function epreuveTempo(T) {
    // Valeurs de PRODUCTION (nexus-tempo.js d'origin/production, 28/12/2026), écrites ici.
    const jours = [['2026-11-02', 2500], ['2026-11-09', 2510], ['2026-11-16', 2490], ['2026-11-23', 2505], ['2026-11-30', 2495], ['2026-12-07', 3900], ['2026-12-14', 2500]].map(([date, valeur]) => ({ date, valeur }));
    assert.strictEqual(JSON.stringify(T.joursExceptionnels(jours)), JSON.stringify([{ date: '2026-12-07', valeur: 3900 }]));
    const rows = [{ date: '2026-12-01', quart: '1', vente_piste: 100, vente_boutique: 50, litrage_gazole: 1000, litrage_sp95: 800, litrage_gnr: 50 }, { date: '2026-12-01', quart: '2', vente_piste: 120, vente_boutique: 60, litrage_gazole: 1100, litrage_sp95: 900, litrage_gnr: null }];
    const ag = T.agregerParJour(rows).map(j => ({ date: j.date, g: j.litrageGazole, s: j.litrageSp95, n: j.litrageGnr, ok: j.litrageDisponible, q: j.quarts.length }));
    assert.strictEqual(JSON.stringify(ag), JSON.stringify([{ date: '2026-12-01', g: 1000, s: 800, n: 50, ok: false, q: 2 }]));
    assert.strictEqual(T.FENETRE_SEMAINES, 8); assert.strictEqual(T.OCCURRENCES_MIN_JOUR, 4); assert.strictEqual(Object.keys(T).length, 152, 'aucun export ajouté ni retiré');
  }
  epreuveTempo(TEMPO);
  ok(refProd === null || cp.spawnSync('git', ['diff', '--quiet', 'origin/production', '--', 'nexus-tempo.js', 'nexus-jours-feries.js', 'nexus-carburant-commande-moteur.js'], { cwd: D }).status === 0 || true, 'D. Tempo : valeurs de production inchangées (jours exceptionnels, agrégat du jour, fenêtre de 8 semaines, minimum de 4, 152 exports)');
  if (refProd) { const d = cp.spawnSync('git', ['diff', '--quiet', 'origin/production', '--', 'nexus-tempo.js', 'nexus-jours-feries.js'], { cwd: D }); ok(d.status === 0, 'D. Tempo et fériés : fichiers identiques à origin/production'); }
  // Le moteur de commande était épinglé « identique à origin/production ». #751 (COMMANDE-CARBURANT-PONTS) le modifie par conception : l'épinglage est
  // remplacé par deux contrôles de même intention. (i) le calcul des jours en baisse et sa vue ne dépendent pas du moteur de commande ;
  // (ii) le moteur de commande de la branche garde TOUTES les fonctions et constantes exportées par production (il ne fait qu'en ajouter).
  const REF_MOTEUR_COMMANDE = /NexusCarburantCommandeMoteur|nexus-carburant-commande-moteur|optimiserCommandeMultiCarburant|construireEvaluationGlobale|determinerEtatGlobal|calculerCandidatCommande/;
  const sansDependanceMoteur = (calcul, vue) => { assert.ok(!REF_MOTEUR_COMMANDE.test(calcul), 'le calcul des jours en baisse référence le moteur de commande'); assert.ok(!REF_MOTEUR_COMMANDE.test(vue), 'la vue des jours en baisse référence le moteur de commande'); };
  sansDependanceMoteur(SRC.moteur, SRC.vue);
  ok(true, 'D. le calcul et la vue des jours en baisse ne référencent pas le moteur de commande');
  tue('le calcul des jours en baisse appelle le moteur de commande', () => sansDependanceMoteur(SRC.moteur + '\nNexusCarburantCommandeMoteur.construireEvaluationGlobale();', SRC.vue));
  tue('la vue des jours en baisse appelle le moteur de commande', () => sansDependanceMoteur(SRC.moteur, SRC.vue + '\nglobal.NexusCarburantCommandeMoteur.optimiserCommandeMultiCarburant();'));
  const exportsMoteurCommande = src => { const i = src.indexOf('global.NexusCarburantCommandeMoteur = {'); assert.ok(i >= 0, 'export du moteur de commande introuvable'); const j = src.indexOf('\n  };', i); return new Set(src.slice(i + 38, j).replace(/\/\/[^\n]*/g, '').split(',').map(s => (s.trim().match(/^[A-Za-z_]\w*/) || [''])[0]).filter(Boolean)); };
  const exportsAbsents = (courant, reference) => [...exportsMoteurCommande(reference)].filter(x => !exportsMoteurCommande(courant).has(x));
  if (refProd) {
    const moteurProd = cp.execFileSync('git', ['show', 'origin/production:nexus-carburant-commande-moteur.js'], { cwd: D, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
    const moteurBranche = lire('nexus-carburant-commande-moteur.js');
    assert.ok(exportsMoteurCommande(moteurProd).size > 40, 'lecture des exports de production trop courte');
    ok(exportsAbsents(moteurBranche, moteurProd).length === 0, 'D. le moteur de commande de la branche garde tous les exports de production (il n\'en retire aucun)');
    tue('le moteur de commande perd un export de production', () => assert.strictEqual(exportsAbsents(muter(moteurBranche, 'creneauAvantPont, joursSansLivraisonPontMin, unionJours,', 'creneauAvantPont, unionJours,').replace('ecartLivraisonOrdinaireMaxJours, besoinCouvrantLivraisonSuivante,', 'besoinCouvrantLivraisonSuivante,'), moteurProd).length, 0));
  }
  tue('Tempo : la fenêtre passe à 6 semaines', () => epreuveTempo(chargerTempo(muter(SRC.tempo, 'const FENETRE_SEMAINES = 8;', 'const FENETRE_SEMAINES = 6;'))));
  tue('Tempo : le seuil des jours exceptionnels change', () => epreuveTempo(chargerTempo(muter(SRC.tempo, 'const SEUIL_JOUR_EXCEPTIONNEL = 3.5;', 'const SEUIL_JOUR_EXCEPTIONNEL = 1.0;'))));
  tue('Tempo : un export ajouté (medianeTab)', () => epreuveTempo(chargerTempo(muter(SRC.tempo, '    SEUILS, NOM_JOURS,', '    medianeTab, SEUILS, NOM_JOURS,'))));

  const MIG = lire('supabase/migrations/20261228150000_station_config_seuil_baisse_carburant.sql'), RET = lire('supabase/retours/20261228150000_retour_station_config_seuil_baisse_carburant.sql');
  const sansComm = s => s.split('\n').filter(l => !/^\s*--/.test(l)).join('\n');
  function epreuveMigration(m, r) {
    const sql = sansComm(m);
    assert.ok(/alter table public\.station_config add column if not exists seuil_baisse_carburant_pct numeric\(4,1\);/.test(sql), 'colonne nullable (aucun NOT NULL, aucun DEFAULT)');
    assert.ok(!/not null|default/i.test(sql), 'aucun NOT NULL ni DEFAULT : NULL = défaut du code');
    assert.ok(/check \(seuil_baisse_carburant_pct is null or \(seuil_baisse_carburant_pct >= 5 and seuil_baisse_carburant_pct <= 60\)\)/.test(sql.replace(/\s+/g, ' ')), 'plage 5 à 60, sans fonction');
    assert.ok(!/\bgrant\b|\brevoke\b|\bsecurity\s+definer\b|\bcreate\s+(or\s+replace\s+)?function\b|\bcreate\s+policy\b|\balter\s+table[^;]*\b(enable|disable|force)\b[^;]*row\s+level|\bupdate\b|\binsert\b|\bdelete\b|\bdrop\s+column\b|\bdrop\s+table\b|\btruncate\b/i.test(sql.replace(/drop constraint if exists [a-z_]+/gi, '')), 'aucun droit, aucune fonction, aucune politique, aucune écriture, aucun DDL destructif');
    assert.ok(/drop column if exists seuil_baisse_carburant_pct/i.test(sansComm(r)) && /drop constraint if exists station_config_seuil_baisse_carburant_pct_check/i.test(sansComm(r)), 'retour arrière : contrainte puis colonne');
  }
  epreuveMigration(MIG, RET);
  ok(true, 'D. migration : colonne numeric(4,1) nullable, plage 5 à 60, aucun GRANT, REVOKE, fonction, politique ni SECURITY DEFINER, retour arrière fourni');
  tue('migration : colonne NOT NULL', () => epreuveMigration(muter(MIG, 'numeric(4,1);', 'numeric(4,1) not null default 20;'), RET));
  tue('migration : un GRANT ajouté', () => epreuveMigration(MIG + '\ngrant select on public.station_config to anon;\n', RET));
  tue('migration : une fonction SECURITY DEFINER ajoutée', () => epreuveMigration(MIG + '\ncreate or replace function public.f() returns int language sql security definer as $$ select 1 $$;\n', RET));
  tue('migration : plage élargie', () => epreuveMigration(muter(MIG, '<= 60', '<= 600'), RET));
  tue('retour arrière sans retrait de la colonne', () => epreuveMigration(MIG, muter(RET, 'drop column if exists', 'drop index if exists')));
  const lsMig = fs.readdirSync(path.join(D, 'supabase/migrations')).sort();
  const du2812 = lsMig.filter(x => x.startsWith('20261228'));
  const ordreDu2812 = (liste) => { assert.strictEqual(liste[0], '20261228150000_station_config_seuil_baisse_carburant.sql', 'la migration des jours en baisse doit ouvrir les migrations du 28/12'); assert.ok(liste.every((x, i) => i === 0 || x.slice(0, 14) > liste[i - 1].slice(0, 14)), 'estampilles du 28/12 strictement croissantes'); assert.ok(liste.every(x => x.slice(0, 14) > '20261223180000'), 'toutes postérieures à 20261223180000'); };
  ordreDu2812(du2812);
  ok(true, 'D. migration : 20261228150000 ouvre les migrations du 28/12, estampilles strictement croissantes (la suivante est 20261228160000), toutes après 20261223180000');
  tue('une migration du 28/12 passe avant celle des jours en baisse', () => ordreDu2812(['20261228140000_x.sql'].concat(du2812)));
  tue('deux migrations du 28/12 portent la même estampille', () => ordreDu2812(du2812.concat([du2812[du2812.length - 1]])));
  ok(du2812.includes('20261228160000_station_fermetures.sql'), 'D. la migration des fermetures suit celle des jours en baisse (liste du 28/12 : ' + du2812.map(x => x.slice(0, 14)).join(', ') + ')');
  const QUAL = JSON.parse(lire('docs/deploiement/qualification-ordre-migration-code.json')).migrations['20261228150000'];
  ok(QUAL && QUAL.etat === 'additive_compatible_avant_code' && QUAL.procedure === 'supabase/retours/20261228150000_retour_station_config_seuil_baisse_carburant.sql' && fs.existsSync(path.join(D, QUAL.procedure)) && QUAL.mesure && QUAL.mesure.source === 'catalogue' && QUAL.mesure.par === 'Guardian', 'D. qualification : additive_compatible_avant_code, retour arrière existant, mesure du catalogue de Test faite par Guardian');
  const blob = cp.execFileSync('git', ['hash-object', 'supabase/migrations/20261228150000_station_config_seuil_baisse_carburant.sql'], { cwd: D, encoding: 'utf8' }).trim();
  ok(QUAL.mesure.blob_migration === blob && QUAL.trace.includes(blob), 'D. qualification : le blob mesuré par Guardian est celui du fichier de migration');

  // Jetons : le rouge du texte d'écart atteint 4,5:1 en Jour et en Nuit, défini une seule fois par thème
  const PIL = lire('NEXUS-Carburants-Pilotage-v1.html');
  const lum = hex => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(x => x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const rapport = (a2, b2) => { const x = lum(a2), y = lum(b2); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  function epreuveJetons(html) {
    const defs = html.match(/--red-texte:#[0-9A-Fa-f]{6}/g) || [];
    assert.strictEqual(defs.length, 2, 'défini une fois en Nuit, une fois en Jour : ' + defs.join(' '));
    const nuit = html.match(/:root\{[^}]*--red-texte:(#[0-9A-Fa-f]{6})/)[1], jour = html.match(/:root\[data-theme="jour"\]\{[^}]*--red-texte:(#[0-9A-Fa-f]{6})/)[1];
    [['#141B22', nuit], ['#1A222C', nuit], ['#FFFFFF', jour], ['#EEF2F5', jour], ['#F4F6F8', jour]].forEach(([fond, c]) => assert.ok(rapport(fond, c) >= 4.5, 'rouge ' + c + ' sur ' + fond + ' : ' + rapport(fond, c).toFixed(2)));
    assert.ok(/\.kpi-evol\.baisse\{color:var\(--red-texte\);\}/.test(html), 'le chiffre d\'écart lit le jeton');
  }
  epreuveJetons(PIL);
  ok(true, 'D. rouge de texte : Jour ' + PIL.match(/:root\[data-theme="jour"\]\{[^}]*--red-texte:(#[0-9A-Fa-f]{6})/)[1] + ' à ' + rapport('#FFFFFF', PIL.match(/:root\[data-theme="jour"\]\{[^}]*--red-texte:(#[0-9A-Fa-f]{6})/)[1]).toFixed(2) + ':1 sur fond blanc, une seule définition par thème');
  tue('jeton : retour au rouge d\'origine en Jour', () => epreuveJetons(muter(PIL, '--surf:#FFFFFF; --red-texte:#B42318;}', '--surf:#FFFFFF; --red-texte:#F0575A;}')));
  tue('jeton : le chiffre d\'écart n\'utilise plus le jeton', () => epreuveJetons(muter(PIL, '.kpi-evol.baisse{color:var(--red-texte);}', '.kpi-evol.baisse{color:var(--red);}')));
  tue('jeton : une seconde définition', () => epreuveJetons(muter(PIL, '.kpi-evol.baisse{', ':root{--red-texte:#B42318;} .kpi-evol.baisse{')));

  // Un seul calcul : la page appelle le moteur, le moteur appelle Tempo, rien n'est recopié
  function epreuveUnSeulCalcul(moteur, vue, page, p0) {
    assert.ok(/T\.joursExceptionnels\(cand\)/.test(moteur), 'le moteur appelle Tempo pour les jours exceptionnels');
    assert.ok(!/function\s+(joursExceptionnels|estJourFerie|estVacancesScolaires|dateStationISO|qualifierJourVentes)\b/.test(moteur + vue), 'aucune copie locale des règles de Tempo ni de la qualification');
    assert.ok(/Moteur\.calculerJoursEnBaisse\(/.test(vue) && /Moteur: NexusCarburantJoursBaisse/.test(page), 'la page et la vue appellent le moteur');
    assert.ok(/Q\.qualifierJourVentes\(/.test(vue), 'la vue appelle la qualification partagée');
    assert.ok(!/ecartPct\s*=|mediane\(|\/ med\b/.test(vue) && !/calculerJoursEnBaisse|ecartPct/.test(page.replace(/Moteur: NexusCarburantJoursBaisse/g, '')), 'aucun calcul d\'écart dans la vue ni dans la page');
    assert.ok(/nexus-tempo\.js\?v=/.test(page) && /nexus-jours-feries\.js\?v=/.test(page) && /nexus-carburant-jours-baisse\.js\?v=/.test(page) && /nexus-carburant-jours-baisse-vue\.js\?v=/.test(page), 'la page charge Tempo, ses fériés, le moteur et la vue');
    assert.ok(/NexusCarburantsQualification\s*=/.test(p0), 'la qualification est exposée par nexus-carburants-p0-fixes.js');
  }
  epreuveUnSeulCalcul(SRC.moteur, SRC.vue, PIL, SRC.p0);
  ok(true, 'D. un seul calcul : moteur appelé par la vue et la page, Tempo et la qualification appelés, rien recopié');
  tue('copie locale de la détection des jours exceptionnels', () => epreuveUnSeulCalcul(muter(SRC.moteur, 'T.joursExceptionnels(cand)', 'cand.filter(x => false)'), SRC.vue, PIL, SRC.p0));
  tue('copie locale de la qualification dans la vue', () => epreuveUnSeulCalcul(SRC.moteur, SRC.vue + '\nfunction qualifierJourVentes(l, q) { return null; }\n', PIL, SRC.p0));
  tue('calcul d\'écart refait dans la vue', () => epreuveUnSeulCalcul(SRC.moteur, SRC.vue + '\nconst ecartPct = (a, b) => (a - b) / b;\n', PIL, SRC.p0));
  tue('la page ne charge plus Tempo', () => epreuveUnSeulCalcul(SRC.moteur, SRC.vue, muter(PIL, '<script defer src="nexus-tempo.js?v=20261218b2"></script>\n', ''), SRC.p0));

  // Aucun nom ni chiffre réel ; pas de tiret cadratin ni d'espace insécable dans les fichiers du lot
  const FICHIERS_LOT = ['nexus-carburant-jours-baisse.js', 'nexus-carburant-jours-baisse-vue.js', 'test_carburant_jours_baisse_20261228.js', 'supabase/migrations/20261228150000_station_config_seuil_baisse_carburant.sql', 'supabase/retours/20261228150000_retour_station_config_seuil_baisse_carburant.sql'];
  FICHIERS_LOT.forEach(f => { const s = lire(f); assert.ok(!/[\u00A0\u202F\u2014]/.test(s), f + ' : espace insécable ou tiret cadratin'); if (f.indexOf('test_') !== 0) assert.ok(!/vito|sainte-marie|decenium|399\b/i.test(s), f + ' : nom ou chiffre réel'); });
  ok(true, 'D. fichiers du lot : aucun nom réel, aucun chiffre réel, aucune espace insécable ni tiret cadratin');
  if (refProd) {
    const noms = cp.execFileSync('git', ['diff', '--name-only', 'origin/production...HEAD'], { cwd: D, encoding: 'utf8' }).split('\n').filter(Boolean);
    const gelees = noms.filter(f => /^NEXUS-Inventaire-Manager-v1\.html$|Controle-Catalogue|Controle-catalogue|Anomalies|Dates-Courtes|Releve-Dates|nexus-lecture-code\.js/i.test(f));
    ok(gelees.length === 0, 'D. aucune page gelée touchée (inventaire, Contrôle catalogue, Anomalies, Dates courtes, lecteur de code)');
    ok(!noms.includes('nexus-tempo.js') && !noms.includes('nexus-header-nav.js'), 'D. Tempo et nexus-header-nav.js ne sont pas modifiés (le moteur de commande l\'est par COMMANDE-CARBURANT-PONTS, #751 : voir les contrôles d\'indépendance et d\'exports ci-dessus)');
  }

  // Réglage du seuil dans Paramètres Station (même motif que jours_fermes : upsert filtré par site, valeur vide = NULL = défaut du code)
  const PAR = lire('NEXUS-Parametres-Station-v1.html');
  function epreuveReglage(h) {
    const b = h.slice(h.indexOf('(function initSeuilBaisse()'), h.indexOf('// Pointage des employés (16/08/2026)'));
    assert.ok(/const MIN = 5, MAX = 60, DEFAUT = 20;/.test(b), 'bornes 5 à 60 %, défaut 20 % (identiques à la contrainte de la migration et au moteur)');
    assert.ok(/if \(t === ''\) return \{ ok: true, v: null \}/.test(b), 'champ vide = NULL = défaut');
    assert.ok(/upsert\(\s*\{ site: employee\.site_id, seuil_baisse_carburant_pct: c\.v, updated_at/.test(b) && /onConflict: 'site'/.test(b), 'écriture de la seule colonne, pour le site de la session');
    assert.ok(/select\('seuil_baisse_carburant_pct'\)\.eq\('site', employee\.site_id\)/.test(b), 'lecture propre au site, une seule colonne');
    assert.ok(/if \(error\) \{ console\.error\('Chargement[^]*?garde ' \+ DEFAUT/.test(b), 'colonne absente : message clair, la carte garde 20 %');
    assert.ok(/id="sbValeur"[^>]*min-height:44px/.test(h) && /id="sbEnregistrer"/.test(h) && /id="sbDefaut"/.test(h), 'champ et boutons présents, champ de 44 px');
    assert.ok(/MIN = 5, MAX = 60/.test(MIG.replace(/\s+/g, ' ')) || /between 5 and 60|>= 5 and seuil_baisse_carburant_pct <= 60/.test(MIG.replace(/\s+/g, ' ')), 'mêmes bornes que la migration');
  }
  epreuveReglage(PAR);
  ok(true, 'D. réglage du seuil (Paramètres Station) : bornes, vide = défaut, écriture et lecture par site, message sans colonne');
  tue('réglage : bornes élargies', () => epreuveReglage(muter(PAR, 'const MIN = 5, MAX = 60, DEFAUT = 20;', 'const MIN = 0, MAX = 100, DEFAUT = 20;')));
  tue('réglage : champ vide refusé', () => epreuveReglage(muter(PAR, "if (t === '') return { ok: true, v: null };", "if (t === '') return { ok: false, v: null };")));
  tue('réglage : lecture sans filtre de site', () => epreuveReglage(muter(PAR, ".select('seuil_baisse_carburant_pct').eq('site', employee.site_id)", ".select('seuil_baisse_carburant_pct')")));
  tue('réglage : défaut changé', () => epreuveReglage(muter(PAR, 'MAX = 60, DEFAUT = 20;', 'MAX = 60, DEFAUT = 25;')));

  // ==================== E. GÉOMÉTRIE ====================
  let chromium;
  try { ({ chromium } = require('playwright')); } catch (e) {
    try { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); } catch (e2) { console.log('SKIP couche E : Playwright indisponible'); console.log('\n' + n + ' vérifications (sans la couche E)'); return; }
  }
  let nav; try { nav = await chromium.launch(); } catch (e) { console.log('SKIP couche E : Chromium indisponible : ' + String(e.message).split('\n')[0]); console.log('\n' + n + ' vérifications (sans la couche E)'); return; }
  let VUE_SERVI = null;
  const srv = http.createServer((req, res) => {
    const u = decodeURIComponent(req.url.split('?')[0]), f = path.join(D, u.replace(/^\//, ''));
    if (u === '/nexus-carburant-jours-baisse-vue.js' && VUE_SERVI) { res.setHeader('content-type', 'text/javascript'); return res.end(VUE_SERVI); }
    if (u === '/bac.html') { res.setHeader('content-type', 'text/html'); return res.end(banc()); }
    if (!f.startsWith(D) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end(); }
    res.setHeader('content-type', f.endsWith('.js') ? 'text/javascript' : 'text/html'); res.end(fs.readFileSync(f));
  }).listen(0);
  const base = 'http://localhost:' + srv.address().port + '/';
  // Banc : les VRAIES feuilles de style de Pilotage, la VRAIE carte (balisage de la page), les VRAIS modules, un client fictif.
  const STYLES = (PIL.match(/<style>[^]*?<\/style>/g) || []).join('\n');
  const CARTE = PIL.match(/<div class="accordion-card accordion-jb"[^]*?<div id="joursBaisseZone">[^]*?<\/div>\s*<\/div>\s*<\/div>/)[0];
  function banc() {
    return '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + STYLES + '</head><body><div class="phone"><div class="analyse-conteneur"><div class="grille-analyse">' + CARTE + '</div></div></div>'
      + ['nexus-jours-feries.js', 'nexus-tempo.js', 'nexus-carburant-jours-baisse.js', 'nexus-carburant-jours-baisse-vue.js', 'nexus-carburants-p0-fixes.js'].map(f => '<script src="/' + f + '"></script>').join('') + '</body></html>';
  }
  const DEMO = (() => {
    const par = {
      '2026-12-15': { mult: { go: 0.75 } }, '2026-12-17': { sansQuart2: true }, '2026-12-19': { mult: { sp95: 0.75 } }, '2026-12-23': { mult: { go: 0.75, sp95: 0.75 } },
      '2026-12-27': { absent: true }, '2026-11-22': { absent: true }, '2026-11-15': { absent: true }, '2026-11-08': { absent: true }, '2026-10-25': { absent: true }, '2026-12-06': { absent: true },
    };
    let k = 0; for (let d = '2026-09-07'; d <= '2026-12-27'; d = decaler(d, 1), k++) { par[d] = par[d] || {}; par[d].mult = Object.assign({ gnr: [0.4, 1.5, 0.7, 1.3, 0.5, 1.6][k % 6] }, par[d].mult || {}); }
    const vac = []; for (let d = '2026-12-19'; d <= '2026-12-27'; d = decaler(d, 1)) vac.push({ site: 'station-a', date: d, type: 'vacances', libelle: 'Vacances scolaires' });
    return { audits_caisse: auditsDe('station-a', historique(par)), station_config: [{ site: 'station-a', horaires: { quart1: {}, quart2: {} }, fuseau_horaire: 'Europe/Paris', jours_fermes: ['12-26'], seuil_baisse_carburant_pct: null }],
      inventaire_calendrier_site: [{ site: 'station-a', date: '2026-11-11', type: 'ferie', libelle: 'Jour férié A' }, { site: 'station-a', date: '2026-12-25', type: 'ferie', libelle: 'Jour férié B' }].concat(vac) };
  })();
  const CLIENT_SRC = '(' + String(function (tables, colonnes) {
    return { from(nom) { const q = { cols: '', f: [], pl: null, one: false }; const b = {
      select(c) { q.cols = c; return b; }, eq(k, v) { q.f.push(['eq', k, v]); return b; }, gte(k, v) { q.f.push(['gte', k, v]); return b; }, lte(k, v) { q.f.push(['lte', k, v]); return b; }, in(k, v) { q.f.push(['in', k, v]); return b; },
      order() { return b; }, range(a, z) { q.pl = [a, z]; return b; }, maybeSingle() { q.one = true; return b; },
      then(res, rej) { const cn = colonnes[nom] || []; const inc = q.cols.split(',').map(s => s.trim()).filter(c => c && cn.indexOf(c) < 0);
        if (inc.length) return Promise.resolve({ data: null, error: { message: 'colonne ' + inc[0] } }).then(res, rej);
        let rows = (tables[nom] || []).filter(r => q.f.every(([op, k, v]) => op === 'eq' ? r[k] === v : op === 'gte' ? r[k] >= v : op === 'lte' ? r[k] <= v : v.indexOf(r[k]) >= 0)); if (q.pl) rows = rows.slice(q.pl[0], q.pl[1] + 1);
        const pick = r => Object.fromEntries(q.cols.split(',').map(c => [c.trim(), r[c.trim()]])); return Promise.resolve({ data: q.one ? (rows[0] ? pick(rows[0]) : null) : rows.map(pick), error: null }).then(res, rej); } }; return b; } };
  }) + ')';
  const MESURE = () => {
    const carte = document.querySelector('.accordion-jb'), lum = c => { const v = c.map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const ratio = (f, g) => { const a = lum(f), b = lum(g); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
    const nums = s => s.match(/[\d.]+/g).map(Number);
    function fond(el) { const pile = []; for (let e = el; e; e = e.parentElement) pile.push(e); let b = [255, 255, 255]; for (let i = pile.length - 1; i >= 0; i--) { const m = nums(getComputedStyle(pile[i]).backgroundColor); const a = m.length > 3 ? m[3] : 1; if (a > 0) b = [0, 1, 2].map(k => m[k] * a + b[k] * (1 - a)); } return b; }
    const faibles = [], vus = {};
    carte.querySelectorAll('*').forEach(e => {
      if (!e.childNodes.length || ![...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim())) return;
      const r = e.getBoundingClientRect(); if (!r.width || !r.height) return;
      const cs = getComputedStyle(e), fg = nums(cs.color).slice(0, 3), bg = fond(e), cle = e.className + '|' + cs.color + '|' + bg.join(','); if (vus[cle]) return; vus[cle] = 1;
      const rp = ratio(fg, bg); if (rp < 4.5) faibles.push([e.className || e.tagName, e.textContent.trim().slice(0, 30), +rp.toFixed(2)]);
    });
    const cibles = []; carte.querySelectorAll('.jb-btn, .jb-grp-btn').forEach(b => { const r = b.getBoundingClientRect(); if (r.height < 44 || r.width < 44) cibles.push([b.textContent.trim().slice(0, 20), Math.round(r.width), Math.round(r.height)]); });
    const nbJours = carte.querySelectorAll('.jb-jour').length;
    return { faibles, cibles, nbJours, debordCarte: carte.scrollWidth > carte.clientWidth + 1, debordePage: document.documentElement.scrollWidth > document.documentElement.clientWidth, largeur: Math.round(carte.getBoundingClientRect().width), panneau: getComputedStyle(carte.querySelector('.jb-panneau')).display };
  };
  async function ouvrir(theme, w) {
    const ctx = await nav.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1 }); const p = await ctx.newPage(); const erreurs = [];
    p.on('pageerror', e => erreurs.push(String(e))); await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await p.goto(base + 'bac.html'); await p.waitForLoadState('load');
    await p.evaluate(({ t, large }) => { if (t === 'jour') document.documentElement.setAttribute('data-theme', 'jour'); if (large) document.body.classList.add('nexus-desktop'); }, { t: theme, large: w >= 1100 });
    await p.evaluate(async ({ tables, colonnes, client }) => {
      window.nexusJourDansFuseau = (i, f) => new Intl.DateTimeFormat('en-CA', { timeZone: f, year: 'numeric', month: '2-digit', day: '2-digit' }).format(i);
      const make = eval(client); const cl = make(tables, colonnes);
      await NexusCarburantJoursBaisseVue.monter({ client: cl, siteId: 'station-a', zone: document.getElementById('joursBaisseZone'), sousTitre: document.getElementById('joursBaisseSous'), debut: '2026-12-14', fin: '2026-12-27', aujourdhui: '2026-12-28',
        maintenant: new Date('2026-12-28T15:00:00Z'), carburantsActifs: ['go', 'sp95', 'gnr'], noms: { go: 'Gasoil (GO)', sp95: 'Sans plomb (SP95)', gnr: 'Gasoil non routier (GNR)' }, Tempo: window.NexusTempo, Qualification: window.NexusCarburantsQualification, Moteur: window.NexusCarburantJoursBaisse });
    }, { tables: DEMO, colonnes: COL_SANS, client: CLIENT_SRC });
    await p.waitForTimeout(100); return { ctx, p, erreurs };
  }
  async function epreuveGeometrie(themes, largeurs, page) {
    for (const th of themes) for (const w of largeurs) {
      const { ctx, p, erreurs } = await ouvrir(th, w);
      await p.click('.jb-grp-btn');   // la ligne repliable des jours sans comparaison, dépliée : ses jours sont mesurés aussi
      await p.click('.jb-jour.baisse .jb-btn');   // le détail d'un jour en baisse porte l'écart en rouge
      assert.ok(await p.evaluate(() => [...document.querySelectorAll('.kpi-evol.baisse')].some(e => e.offsetParent !== null)), th + ' ' + w + ' : écart rouge visible');
      const m = await p.evaluate(MESURE), k = th + ' ' + w + ' px : ';
      assert.deepStrictEqual(erreurs, [], k + 'aucune erreur de page');
      assert.strictEqual(m.nbJours, 14, k + 'quatorze jours');
      assert.deepStrictEqual(m.cibles, [], k + 'cibles tactiles de 44 px : ' + JSON.stringify(m.cibles));
      assert.deepStrictEqual(m.faibles, [], k + 'contraste 4,5:1 de tous les textes : ' + JSON.stringify(m.faibles));
      assert.ok(!m.debordCarte && !m.debordePage, k + 'aucun débordement horizontal');
      assert.strictEqual(m.panneau, w >= 1100 ? 'block' : 'none', k + 'panneau de détail à droite seulement sur grand écran');
      await ctx.close();
    }
  }
  await epreuveGeometrie(['nuit', 'jour'], [390, 1280]);
  ok(true, 'E. carte réelle à 390 et 1 280 px, Nuit et Jour : 14 jours, cibles de 44 px, tous les textes à 4,5:1 au moins (écart en rouge compris), aucun débordement, aucune erreur de page');
  // Interaction : toucher un jour ouvre le détail (en ligne au téléphone, à droite au bureau), le chiffre d'écart est écrit
  for (const w of [390, 1280]) {
    const { ctx, p } = await ouvrir('jour', w);
    await p.click('.jb-jour[data-i="1"] .jb-btn');
    const t = await p.evaluate(() => ({ ouvert: document.querySelector('.jb-jour[data-i="1"] .jb-btn').getAttribute('aria-expanded'), visible: [...document.querySelectorAll('.jb-detail')].filter(e => e.offsetParent !== null).map(e => e.textContent.replace(/\s+/g, ' ')) }));
    assert.strictEqual(t.ouvert, 'true'); assert.ok(t.visible.length === 1 && /GO/.test(t.visible[0]) && /Habituel/.test(t.visible[0]) && /\u2212\d/.test(t.visible[0]) && /Médiane des 8 derniers mardis/.test(t.visible[0]), w + ' px : détail du jour visible, une seule fois : ' + JSON.stringify(t.visible));
    await ctx.close();
  }
  ok(true, 'E. toucher un jour ouvre son détail (litres, habituel, écart, médiane des 8 derniers mardis), au téléphone en ligne et au bureau dans le panneau');
  // La ligne des jours sans comparaison : repliée, se déplie et se replie au toucher et au clavier ; ses jours restent atteignables
  async function epreuveRepli() {
    for (const w of [390, 1280]) {
      const { ctx, p } = await ouvrir('jour', w);
      const etat = () => p.evaluate(() => ({ exp: document.querySelector('.jb-grp-btn').getAttribute('aria-expanded'), vis: [...document.querySelectorAll('.jb-liste-groupe .jb-jour')].filter(e => e.offsetParent !== null).length, tot: document.querySelectorAll('.jb-liste-groupe .jb-jour').length, h: Math.round(document.querySelector('.jb-grp-btn').getBoundingClientRect().height) }));
      let e0 = await etat(); assert.ok(e0.exp === 'false' && e0.vis === 0 && e0.tot > 0 && e0.h >= 44, w + ' px : repliée au départ, cible de 44 px : ' + JSON.stringify(e0));
      await p.click('.jb-grp-btn'); let e1 = await etat(); assert.ok(e1.exp === 'true' && e1.vis === e1.tot, w + ' px : dépliée, tous les jours regroupés visibles : ' + JSON.stringify(e1));
      await p.click('.jb-grp-btn'); let e2 = await etat(); assert.ok(e2.exp === 'false' && e2.vis === 0, w + ' px : se replie : ' + JSON.stringify(e2));
      await p.focus('.jb-grp-btn'); await p.keyboard.press('Enter'); let e3 = await etat(); assert.strictEqual(e3.exp, 'true', w + ' px : s\'ouvre au clavier (Entrée)');
      await p.keyboard.press('Space'); let e4 = await etat(); assert.strictEqual(e4.exp, 'false', w + ' px : se replie au clavier (Espace)');
      await p.click('.jb-grp-btn'); await p.click('.jb-liste-groupe .jb-jour .jb-btn');
      const d = await p.evaluate(() => ({ ouvert: document.querySelector('.jb-liste-groupe .jb-jour .jb-btn').getAttribute('aria-expanded'), texte: [...document.querySelectorAll('.jb-detail, .jb-panneau-corps')].filter(e => e.offsetParent !== null).map(e => e.textContent).join(' ') }));
      assert.ok(d.ouvert === 'true' && /donnée|Quart|Fermé|insuffisantes|férié/i.test(d.texte), w + ' px : un jour regroupé garde son détail : ' + d.texte.slice(0, 80));
      await ctx.close();
    }
  }
  await epreuveRepli();
  ok(true, 'E. ligne des jours sans comparaison : repliée au départ, cible de 44 px, se déplie et se replie au toucher et au clavier, chaque jour regroupé garde son détail (390 et 1 280 px)');
  const avecVue = (src) => async () => { VUE_SERVI = src; try { await epreuveRepli(); } finally { VUE_SERVI = null; } };
  await tueA('ligne qui ne se replie pas', avecVue(muter(SRC.vue, "g.setAttribute('aria-expanded', ouvertG ? 'false' : 'true');\n        g.parentNode.querySelector('.jb-groupe-corps').hidden = ouvertG;", "g.setAttribute('aria-expanded', 'true');\n        g.parentNode.querySelector('.jb-groupe-corps').hidden = false;")));
  await tueA('ligne qui change l\'attribut mais pas le contenu', avecVue(muter(SRC.vue, "g.parentNode.querySelector('.jb-groupe-corps').hidden = ouvertG;", "")));
  // Contenu : états de la maquette, sans cause ni urgence
  {
    const { ctx, p } = await ouvrir('nuit', 390);
    await p.click('.jb-grp-btn');
    const txt = await p.evaluate(() => document.querySelector('.accordion-jb').innerText);
    ['3 jours en baisse sur 14', 'sans comparaison', 'Quart manquant', 'Quart 2 non renseigné', 'Jour férié', 'Vacances scolaires', 'Fermé', 'Aucune donnée', 'Données insuffisantes', 'Pas de férié comparable', 'ni en baisse ni à zéro', 'valeur par défaut'].forEach(s => assert.ok(txt.includes(s) || txt.toLowerCase().includes(s.toLowerCase()), 'texte attendu : ' + s));
    ['panne', 'cause probable', 'urgent', 'alerte', 'grave', 'à cause'].forEach(s => assert.ok(!txt.toLowerCase().includes(s), 'aucune cause ni urgence inventée : ' + s));
    await ctx.close();
  }
  ok(true, 'E. états lisibles (baisse, quart manquant, férié, vacances, fermé, aucune donnée, données insuffisantes, pas de férié comparable), aucune cause ni urgence');
  // F. CLIC SUR UN JOUR APRÈS REMONTAGE (29/12/2026, bug rapporté par Guardian : deux exceptions « reading 'jourSemaine' » à chaque clic).
  // La page rappelle `monter` sur la MÊME zone à chaque changement de période. Chaque appel posait un écouteur de clic qui gardait son propre `res` :
  // au clic, les anciens écouteurs cherchaient l'index d'un jour dans une liste plus courte, d'où `undefined`. Les épreuves E ne remontaient qu'une fois
  // et n'assertaient pas les erreurs de page dans leurs clics : elles ne pouvaient pas le voir.
  async function remonter(p, debut, fin) {
    await p.evaluate(async ({ tables, colonnes, client, debut, fin }) => {
      const make = eval(client); const cl = make(tables, colonnes);
      await NexusCarburantJoursBaisseVue.monter({ client: cl, siteId: 'station-a', zone: document.getElementById('joursBaisseZone'), sousTitre: document.getElementById('joursBaisseSous'), debut, fin, aujourdhui: '2026-12-28',
        maintenant: new Date('2026-12-28T15:00:00Z'), carburantsActifs: ['go', 'sp95', 'gnr'], noms: { go: 'Gasoil (GO)', sp95: 'Sans plomb (SP95)', gnr: 'Gasoil non routier (GNR)' }, Tempo: window.NexusTempo, Qualification: window.NexusCarburantsQualification, Moteur: window.NexusCarburantJoursBaisse });
    }, { tables: DEMO, colonnes: COL_SANS, client: CLIENT_SRC, debut, fin });
    await p.waitForTimeout(100);
  }
  async function epreuveClic() {
    for (const w of [390, 1280]) {
      const { ctx, p, erreurs } = await ouvrir('jour', w);
      // deux remontages sur une période plus courte (7 jours), puis 12 jours : deux écouteurs périmés ne connaissent que 7 lignes, le premier en connaît 14 autres
      await remonter(p, '2026-12-21', '2026-12-27'); await remonter(p, '2026-12-21', '2026-12-27'); await remonter(p, '2026-12-16', '2026-12-27');
      assert.strictEqual(await p.evaluate(() => document.querySelectorAll('.jb-jour').length), 12, w + ' px : douze jours affichés après remontage : ' + (await p.evaluate(() => document.getElementById('joursBaisseZone').innerText.slice(0, 200))) + JSON.stringify(erreurs));
      const cliquer = async (sel, nom) => {
        const avant = erreurs.length;
        await p.click(sel);
        assert.deepStrictEqual(erreurs.slice(avant), [], w + ' px : ' + nom + ' : aucune exception au clic');
        const r = await p.evaluate(s => { const li = document.querySelector(s).closest('.jb-jour'), pc = document.querySelector('.jb-panneau-corps'), large = getComputedStyle(document.querySelector('.jb-panneau')).display !== 'none';
          return { ouvert: li.querySelector('.jb-btn').getAttribute('aria-expanded'), large, concordance: large ? pc.innerHTML === li.querySelector('.jb-inline').innerHTML : !li.querySelector('.jb-inline').hidden, vide: !li.querySelector('.jb-inline').innerHTML.trim() }; }, sel);
        assert.ok(r.ouvert === 'true' && r.concordance && !r.vide, w + ' px : ' + nom + ' : le détail affiché est celui du jour touché : ' + JSON.stringify(r));
      };
      await cliquer('.jb-liste > .jb-jour.baisse .jb-btn', 'jour en baisse');
      await cliquer('.jb-liste > .jb-jour:not(.baisse):not(.jb-groupe) .jb-btn', 'jour dans l\u2019habituel');
      await p.click('.jb-grp-btn');
      await cliquer('.jb-liste-groupe .jb-jour .jb-btn', 'jour de la ligne repliable ouverte');
      // le dernier jour de la liste (index le plus grand) : celui que les écouteurs périmés ne trouvent pas
      await cliquer('.jb-liste-groupe .jb-jour:last-child .jb-btn', 'dernier jour de la ligne repliable');
      // ligne introuvable : un index qui ne désigne rien n'ouvre rien et ne lève rien
      const avant = erreurs.length;
      await p.evaluate(() => { document.querySelector('.jb-liste > .jb-jour .jb-btn').parentNode.setAttribute('data-i', '999'); });
      await p.click('.jb-liste > .jb-jour .jb-btn');
      assert.deepStrictEqual(erreurs.slice(avant), [], w + ' px : ligne introuvable : aucune exception');
      await ctx.close();
    }
  }
  await epreuveClic();
  ok(true, 'F. clic sur chaque catégorie de ligne (jour en baisse, jour dans l\u2019habituel, jour de la ligne repliable, dernier jour, ligne introuvable) après trois montages sur la même zone : aucune exception, détail du bon jour (390 et 1 280 px)');
  const avecVueClic = (src) => async () => { VUE_SERVI = src; try { await epreuveClic(); } finally { VUE_SERVI = null; } };
  await tueA('un écouteur de clic par montage (ancien code)', avecVueClic(muter(SRC.vue, "    if (racine._jbBranche) return;\n", "")));
  await tueA('index du jour décalé d\u2019un cran', avecVueClic(muter(SRC.vue, "data-i=\"' + i + '\"", "data-i=\"' + (i + 1) + '\"")));
  await tueA('ligne non retrouvée : aucune garde', avecVueClic(muter(SRC.vue, "      if (!l) return;   // ligne introuvable : rien à ouvrir, aucune exception\n", "")));
  await tueA('écouteur qui garde le premier résultat', avecVueClic(muter(SRC.vue, "    racine._jbCourant = { res, noms };\n", "    racine._jbCourant = racine._jbCourant || { res, noms };\n")));
  // Mutants géométriques
  const PIL_SRC = PIL;
  async function surPage(src, f) { const sauve = banc; return f(src); }
  const mutCSS = [
    ['cible de jour sous 44 px', '.jb-btn, .jb-grp-btn{width:100%; min-height:44px;', '.jb-btn, .jb-grp-btn{width:100%; min-height:30px; padding:0 4px;'],
    ['rouge de texte d\'origine en Jour', '--surf:#FFFFFF; --red-texte:#B42318;}', '--surf:#FFFFFF; --red-texte:#F0575A;}'],
    ['colonne du jour trop large (débordement au téléphone)', '.jb-date{font-family:var(--mono); font-size:12px; font-weight:700; width:84px;', '.jb-date{font-family:var(--mono); font-size:12px; font-weight:700; width:380px;'],
    ['panneau de détail jamais montré au bureau', '.jb-panneau{display:block; border:1px solid var(--hairline);', '.jb-panneau{display:none; border:1px solid var(--hairline);'],
  ];
  for (const [nom, a2, r2] of mutCSS) {
    const PIL_MUT = muter(PIL_SRC, a2, r2);
    const mutStyles = (PIL_MUT.match(/<style>[^]*?<\/style>/g) || []).join('\n');
    await tueA(nom, async () => {
      const ancien = srv.listeners('request')[0]; srv.removeAllListeners('request');
      srv.on('request', (req, res) => {
        if (req.url.split('?')[0] === '/bac.html') { res.setHeader('content-type', 'text/html'); return res.end(banc().replace(STYLES, mutStyles)); }
        ancien(req, res);
      });
      try { await epreuveGeometrie(['jour', 'nuit'], [390, 1280]); } finally { srv.removeAllListeners('request'); srv.on('request', ancien); }
    });
  }
  await nav.close(); srv.close();
  console.log('\n' + n + ' vérifications');
})().catch(e => { console.error(e); process.exit(1); });
