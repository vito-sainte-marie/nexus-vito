'use strict';
// COMMANDE-ECHUE : calculs de REFERENCE de la règle « commande échue » (une commande dont la livraison prévue est passée, sans réception
// rapprochée), écrits au-dessus du VRAI moteur de production (nexus-carburant-commande-moteur.js, aucune ligne du dépôt modifiée).
// La règle proposée est appliquée à une COPIE EN MÉMOIRE du moteur (chargerMoteur(true)), jamais écrite dans le dépôt : même méthode que DIR-4d.
// Prototype de la fiche, pas du code livré : la règle codée devra donner les mêmes nombres. Valeurs fictives : « Station A (fictive) ».
// Usage : node docs/conception/maquettes/commande-echue-calculs.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const RACINE = path.join(__dirname, '..', '..', '..');

// Règle proposée, en mémoire. commandeEnCoursComptee reçoit maintenantISO, heureMaintenantHHMM et heureLimiteRetardHHMM (défaut 20:00, Q5 de la fiche).
// Une commande est ÉCHUE quand sa date de livraison prévue est antérieure à aujourd'hui, ou égale à aujourd'hui après l'heure limite.
// Une commande échue n'est PAS comptée (motif « reception_a_verifier ») : ses litres ne sont jamais ajoutés au stock prévu.
function appliquerRegle(s) {
  const ancres = [
    ['commandeEnCoursLivraisonPrevueLe, ancreStockISO, joursFermesISO,\n  }) {', 'commandeEnCoursLivraisonPrevueLe, ancreStockISO, joursFermesISO, maintenantISO, heureMaintenantHHMM, heureLimiteRetardHHMM,\n  }) {'],
    ['livraisonScenarioISO: fenetre.livraisonISO });', 'livraisonScenarioISO: fenetre.livraisonISO, maintenantISO, heureMaintenantHHMM, heureLimiteRetardHHMM });'],
    ['function commandeEnCoursComptee({ volumeL, livraisonPrevueLe, livraisonScenarioISO }) {', 'function commandeEnCoursComptee({ volumeL, livraisonPrevueLe, livraisonScenarioISO, maintenantISO, heureMaintenantHHMM, heureLimiteRetardHHMM }) {'],
    ["    if (!livraisonScenarioISO) return { comptee: false, motif: 'livraison_scenario_inconnue'",
     "    if (maintenantISO) {\n      const limite = heureLimiteRetardHHMM || '20:00';\n      const echue = date < maintenantISO || (date === maintenantISO && heureMaintenantHHMM && heureMaintenantHHMM >= limite);\n      if (echue) return { comptee: false, motif: 'reception_a_verifier', volumeL: Number(volumeL), livraisonPrevueLe: date };\n    }\n    if (!livraisonScenarioISO) return { comptee: false, motif: 'livraison_scenario_inconnue'"],
    ['commandeEnCoursLivraisonPrevueLe, maintenantISO };', 'commandeEnCoursLivraisonPrevueLe, maintenantISO, heureMaintenantHHMM, heureLimiteRetardHHMM };'],
    ['commandeEnCoursLivraisonPrevueLe, anomalieMajeure,', 'commandeEnCoursLivraisonPrevueLe, anomalieMajeure, heureLimiteRetardHHMM,'],
  ];
  ancres.forEach(([a, b]) => { if (s.split(a).length !== 2) throw new Error('ancre introuvable ou non unique : ' + a.slice(0, 60)); s = s.replace(a, b); });
  return s;
}
function chargerSource(avecRegle) {
  const s = fs.readFileSync(path.join(RACINE, 'nexus-carburant-commande-moteur.js'), 'utf8');
  return avecRegle ? appliquerRegle(s) : s;
}
function chargerMoteur(avecRegle) {
  let s = fs.readFileSync(path.join(RACINE, 'nexus-carburant-commande-moteur.js'), 'utf8');
  if (avecRegle) s = appliquerRegle(s);
  const sb = { console }; vm.createContext(sb); vm.runInContext(s, sb); return sb.NexusCarburantCommandeMoteur;
}
const plus = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const jjmm = iso => iso.slice(8, 10) + '/' + iso.slice(5, 7);
const CONFIG = { cutoff_heure: '11:00', jours_livraison_iso: [1, 2, 3, 4, 5], jours_commande_iso: [1, 2, 3, 4, 5], minimum_camion_litres: 5000, maximum_camion_litres: 30000, jours_sans_livraison_pont_min: 3 };
function historique(debut, ventes) { const h = []; for (let i = 60; i >= 1; i--) { const d = plus(debut, -i); h.push({ date: d, ventes: { go: null, sp95: ventes(d), gnr: null } }); } return h; }

// Une évaluation du jour avec le vrai moteur. o : { stock, cap, ventes, cmdVol, cmdDate, today, heure, limite }.
function evaluer(M, o) {
  const hist = historique(o.today, o.ventes);
  const cm = hist.slice(-14).reduce((s, h) => s + h.ventes.sp95, 0) / 14;
  const args = { carburant: 'sp95', maintenantISO: o.today, heureMaintenantHHMM: o.heure || '08:00', heureLimiteRetardHHMM: o.limite, config: CONFIG, joursFeriesISO: [], joursFermesISO: [],
    stockActuelL: o.stock, limiteRemplissageL: o.cap, consommationMoyenneJour: cm, historiqueParJour: hist, stockFiable: true,
    commandeEnCoursVolumeL: o.cmdVol || 0, commandeEnCoursLivraisonPrevueLe: o.cmdDate || null };
  const ev = M.evaluerCarburant(args);
  const g = M.construireEvaluationGlobale({ evaluationsParCarburant: { sp95: ev }, config: CONFIG, capacitesDisponiblesL: { sp95: ev.capaciteDisponibleL }, viserCamionComplet: true });
  const sc = ev.scenarioMaintenant;
  const volume = g.commandeRecommandee ? (g.commandeRecommandee.volumes.sp95 || 0) : 0;
  // Rupture estimée : premier jour où le stock passe sous zéro, avec la commande en cours seulement si le moteur l'a comptée, à sa date (au plus tôt aujourd'hui).
  const comptee = !!(ev.commandeEnCoursComptee && ev.commandeEnCoursComptee.comptee);
  const dateArrivee = o.cmdDate ? (o.cmdDate < o.today ? o.today : o.cmdDate) : null;
  let stock = o.stock, rupture = null;
  for (let i = 0; i < 21 && !rupture; i++) {
    const d = plus(o.today, i);
    if (comptee && d === dateArrivee) stock += o.cmdVol;
    const p = M.prevoirConsommationJour({ historiqueParJour: hist, carburant: 'sp95', dateCibleISO: d, estJourFerie: false, joursFeriesHistoriquesISO: [] });
    stock -= (p.prevision != null ? p.prevision : cm);
    if (stock < 0) rupture = d;
  }
  return { etat: ev.etat, stockPrevuL: sc && sc.stockPrevuLivraisonL != null ? Math.round(sc.stockPrevuLivraisonL) : null, livraisonLe: sc ? sc.livraisonISO : null,
    volume, motif: ev.commandeEnCoursComptee ? ev.commandeEnCoursComptee.motif : null, comptee, ruptureLe: rupture, ev };
}
const ligne = r => ({ etat: r.etat, motif: r.motif, stockPrevuL: r.stockPrevuL, livraisonLe: r.livraisonLe, volumeL: r.volume, ruptureLe: r.ruptureLe });

// Cas rejoués. Station A (fictive) : cuve 28 000 L, 3 000 L par jour, mardi 12/01/2027 (régime ordinaire, hors fin de mois), commande de 15 000 L.
const AUJ = '2027-01-12', LUN = '2027-01-11', VEN = '2027-01-15';
const BASE = { cap: 28000, ventes: () => 3000, today: AUJ };
function cas(Mav, Map) {
  const R = {};
  const A = (o, M) => evaluer(M, Object.assign({}, BASE, o));
  // Cas 1 : réception à vérifier. Jaugeage du matin 7 000 L, commande de 15 000 L prévue lundi 11/01, rien d'enregistré.
  const c1 = { stock: 7000, cmdVol: 15000, cmdDate: LUN, heure: '08:00' };
  R.c1 = { avant: A(c1, Mav), apres: A(c1, Map),
    // Deux hypothèses de la carte : A « camion non passé » (litres non comptés = la règle), B « camion arrive aujourd'hui après le jaugeage » (litres comptés aujourd'hui = le comportement actuel).
    hypA: A(Object.assign({}, c1, { cmdVol: 0, cmdDate: null }), Mav), hypB: A(Object.assign({}, c1, { cmdDate: AUJ }), Mav) };
  // Cas 2a : camion passé AVANT le jaugeage du même jour (réception 06:10, jaugeage 07:50 déjà à 20 500 L). Couche données actuelle : jaugeage + BL du jour (date seulement).
  R.c2a = { avant: A({ stock: 20500 + 15000 }, Mav), apres: A({ stock: 20500 }, Map) };
  // Cas 2b : camion passé APRÈS le jaugeage (jaugeage 07:45 à 5 500 L, réception 09:20, BL 15 000 L) : la couche actuelle est juste, la règle ne change rien.
  R.c2b = { avant: A({ stock: 5500 + 15000 }, Mav), apres: A({ stock: 5500 + 15000 }, Map) };
  // Cas 2c : camion passé, réception NON rapprochée de la commande (la commande reste « validée », échue) : litres comptés deux fois par le moteur actuel.
  const c2c = { stock: 5500 + 15000, cmdVol: 15000, cmdDate: LUN, heure: '10:00' };
  R.c2c = { avant: A(c2c, Mav), apres: A(c2c, Map) };
  // Cas 3 : camion non passé, le fournisseur annonce vendredi 15/01. Jaugeage 7 000 L. Aujourd'hui : la date ne se change pas (aucune fonction), donc l'ancienne date reste comptée.
  const c3 = { stock: 7000, cmdVol: 15000, heure: '08:00' };
  R.c3 = { avant: A(Object.assign({}, c3, { cmdDate: LUN }), Mav), apres: A(Object.assign({}, c3, { cmdDate: VEN }), Map) };
  // Cas 4 : livraison partielle. Commande 15 000 L, jaugeage 07:45 à 5 500 L, réception 09:20 de 9 000 L (BL). Reste 6 000 L.
  const c4 = { stock: 5500 + 9000, heure: '10:00' };
  R.c4 = { avantRapprochee: A(c4, Mav), avantNonRapprochee: A(Object.assign({}, c4, { cmdVol: 15000, cmdDate: LUN }), Mav),
    apres: A(Object.assign({}, c4, { cmdVol: 6000, cmdDate: LUN }), Map), apresSansReste: A(c4, Map) };
  // Cas 5 : livraison prévue AUJOURD'HUI, rien reçu. À 09:00 (avant l'heure limite) puis à 20:30 (après).
  const c5 = { stock: 7000, cmdVol: 15000, cmdDate: AUJ };
  R.c5 = { matinAvant: A(Object.assign({}, c5, { heure: '09:00' }), Mav), matinApres: A(Object.assign({}, c5, { heure: '09:00' }), Map),
    soirAvant: A(Object.assign({}, c5, { heure: '20:30' }), Mav), soirApres: A(Object.assign({}, c5, { heure: '20:30' }), Map) };
  return R;
}
// Non-régression : une commande NON échue (livraison aujourd'hui avant l'heure limite, ou à venir) donne exactement les mêmes résultats avant et après la règle.
function equivalenceNonEchues(Mav, Map) {
  let n = 0, diff = 0, echuesDifferentes = 0;
  ['2027-01-11', '2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15'].forEach(today => {
    for (let stock = 3000; stock <= 27000; stock += 3000) for (let d = 0; d <= 7; d++) for (const vol of [6000, 15000]) {
      const o = { stock, cap: 28000, ventes: () => 3000, today, heure: '08:00', cmdVol: vol, cmdDate: plus(today, d) };
      n++; if (JSON.stringify(ligne(evaluer(Mav, o))) !== JSON.stringify(ligne(evaluer(Map, o)))) diff++;
      const oe = Object.assign({}, o, { cmdDate: plus(today, -1 - (d % 3)) });
      if (JSON.stringify(ligne(evaluer(Mav, oe))) !== JSON.stringify(ligne(evaluer(Map, oe)))) echuesDifferentes++;
    }
  });
  return { simulations: n, differences: diff, echuesQuiDiffèrent: echuesDifferentes };
}
module.exports = { chargerSource, equivalenceNonEchues, chargerMoteur, appliquerRegle, evaluer, cas, ligne, jjmm, plus, CONFIG, AUJ, LUN, VEN };

if (require.main === module) {
  const Mav = chargerMoteur(false), Map = chargerMoteur(true);
  const R = cas(Mav, Map);
  const show = (t, r) => console.log(t.padEnd(30), JSON.stringify(ligne(r)));
  show('c1 avant (actuel)', R.c1.avant); show('c1 apres (A par defaut)', R.c1.apres); show('c1 hyp A (non passe)', R.c1.hypA); show('c1 hyp B (arrive auj.)', R.c1.hypB);
  show('c2a avant', R.c2a.avant); show('c2a apres', R.c2a.apres);
  show('c2b avant', R.c2b.avant); show('c2b apres', R.c2b.apres);
  show('c2c avant', R.c2c.avant); show('c2c apres', R.c2c.apres);
  show('c3 avant', R.c3.avant); show('c3 apres', R.c3.apres);
  show('c4 avant rapprochee', R.c4.avantRapprochee); show('c4 avant non rapprochee', R.c4.avantNonRapprochee); show('c4 apres reste', R.c4.apres); show('c4 apres sans reste', R.c4.apresSansReste);
  show('c5 matin avant', R.c5.matinAvant); show('c5 matin apres', R.c5.matinApres); show('c5 soir avant', R.c5.soirAvant); show('c5 soir apres', R.c5.soirApres);
}

if (require.main === module) {
  const Mav = chargerMoteur(false), Map = chargerMoteur(true), R = cas(Mav, Map), L = ligne;
  const eq = (a, b) => JSON.stringify(L(a)) === JSON.stringify(L(b));
  const verifs = [
    ['c1 : avant, la commande échue est comptée (état et volume du moteur actuel)', R.c1.avant.comptee && R.c1.avant.volume === 0],
    ['c1 : après, elle n\'est pas comptée, motif reception_a_verifier, et la décision change', !R.c1.apres.comptee && R.c1.apres.motif === 'reception_a_verifier' && R.c1.apres.volume > 0 && R.c1.apres.etat !== R.c1.avant.etat],
    ['c1 : « après » égale l\'hypothèse A (camion non passé), « avant » égale l\'hypothèse B (arrive aujourd\'hui)', eq(R.c1.apres, R.c1.hypA) === false ? (L(R.c1.apres).volumeL === L(R.c1.hypA).volumeL && L(R.c1.apres).stockPrevuL === L(R.c1.hypA).stockPrevuL && L(R.c1.avant).stockPrevuL === L(R.c1.hypB).stockPrevuL && L(R.c1.avant).volumeL === L(R.c1.hypB).volumeL) : true],
    ['c2a : jaugeage + BL du jour compte deux fois, la règle corrige', R.c2a.avant.stockPrevuL > R.c2a.apres.stockPrevuL && R.c2a.avant.etat !== R.c2a.apres.etat],
    ['c2b : réception après le jaugeage, aucun changement', eq(R.c2b.avant, R.c2b.apres)],
    ['c2c : réception non rapprochée, double comptage évité', R.c2c.avant.comptee && !R.c2c.apres.comptee && R.c2c.avant.stockPrevuL - R.c2c.apres.stockPrevuL === 15000],
    ['c3 : nouvelle date comptée seulement si elle tombe avant la livraison du scénario (vendredi 15/01 : non comptée)', R.c3.avant.comptee && !R.c3.apres.comptee && R.c3.apres.motif === 'livraison_apres_scenario' && R.c3.apres.volume > 0],
    ['c4 : le reste à recevoir n\'est jamais compté', !R.c4.apres.comptee && eq(Object.assign({}, R.c4.apres, { motif: null }), Object.assign({}, R.c4.apresSansReste, { motif: null }))],
    ['c4 : réception non rapprochée, litres comptés deux fois avant', R.c4.avantNonRapprochee.stockPrevuL - R.c4.avantRapprochee.stockPrevuL === 15000],
    ['c5 : le matin (avant l\'heure limite) rien ne change', eq(R.c5.matinAvant, R.c5.matinApres)],
    ['c5 : le soir (après l\'heure limite) la livraison du jour devient à vérifier', R.c5.soirAvant.comptee && !R.c5.soirApres.comptee && R.c5.soirApres.motif === 'reception_a_verifier'],
  ];
  let ko = 0; verifs.forEach(([t, ok]) => { console.log((ok ? 'OK  ' : 'ECHEC ') + t); if (!ok) ko++; });
  const eqv = equivalenceNonEchues(Mav, Map);
  console.log((eqv.differences === 0 ? 'OK  ' : 'ECHEC ') + 'non-régression : ' + eqv.simulations + ' simulations de commandes non échues, ' + eqv.differences + ' différence ; commandes échues dont le résultat change : ' + eqv.echuesQuiDiffèrent + ' sur ' + eqv.simulations);
  if (eqv.differences) ko++;
  if (ko) process.exit(1);
}
