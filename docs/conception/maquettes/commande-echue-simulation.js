'use strict';
// COMMANDE-ECHUE : SIMULATION JOUR PAR JOUR (recette demandée par le gérant, comme DIR-4d). Rejoue le VRAI moteur de production
// (nexus-carburant-commande-moteur.js, chargé tel quel) AVANT, et le même moteur avec la règle proposée posée EN MÉMOIRE APRÈS
// (commande-echue-calculs.js, appliquerRegle). Rien n'est écrit dans le dépôt. Aucune lecture de base, valeurs fictives (SP95, « Station A (fictive) »).
// Usage : node docs/conception/maquettes/commande-echue-simulation.js          (assertions, tableaux)
//         node docs/conception/maquettes/commande-echue-simulation.js --lignes (une ligne par jour qui change, tous les scénarios)
//
// MONDE ET SYSTÈME. Le « monde » est le stock physique et les camions réels. Le « système » est ce que NEXUS sait : jaugeage de 08:00 (le stock physique),
// commandes ouvertes (la plus récente seulement : chargerCommandeEnCoursParCarburant ne retient que la plus récente par carburant), réceptions saisies.
// Le gérant commande le volume proposé quand l'état est « moment idéal » ou « sécurité » (une commande par jour), livrée à la date prévue, après le
// jaugeage (09:20), réception saisie. Les ventes du jour sont retirées en fin de journée.
//
// COUCHE DONNÉES (réimplémentée ici en trois lignes, PAS le vrai p0-fixes ; voir commande-echue-p0.js pour le vrai) :
//  - AVANT : stock du système = jaugeage de 08:00 + tous les bons de livraison saisis aujourd'hui, sans comparer les heures (p0-fixes l.427 et l.466) ;
//  - APRÈS : jaugeage + les seuls bons postérieurs au jaugeage (règle 2.3 de la fiche).
// Ce qui change en APRÈS : (a) l'heure du jaugeage est comparée, (b) une commande échue n'est pas comptée (règle du moteur), (c) une livraison partielle
// laisse la commande ouverte pour le solde (décision 6), (d) le report met à jour la date structurée (décision 4).
// Deux politiques en APRÈS : « moteur » (le gérant suit le moteur, sans vérifier la réception) et « verif » (le gérant vérifie quand la carte le demande :
// il apprend si le camion arrive, saisit la nouvelle date sur la commande, ou sait qu'il ne viendra pas).
const assert = require('assert');
const C = require('./commande-echue-calculs.js');
// MUTANT (épreuve de l'épreuve, 12.10) : MUTANT=regle remplace la règle du moteur par le moteur de production ; MUTANT=heure fait ignorer l'heure du jaugeage à la couche données APRÈS.
// Le script DOIT alors échouer ; sans MUTANT il doit réussir.
const MUTANT = process.env.MUTANT || '';
const PROD = C.chargerMoteur(false), REGLE = MUTANT === 'regle' ? C.chargerMoteur(false) : C.chargerMoteur(true);
const add = C.plus, jj = C.jjmm;
const CONFIG = C.CONFIG;
const VENTES = 3000;

function simuler(M, version, sc, politique) {
  const apres = version === 'apres';
  let phys = sc.stock0; const hist = [], journal = [], commandes = [];
  const feries = sc.feries || [];
  for (let i = 60; i >= 1; i--) hist.push({ date: add(sc.debut, -i), ventes: { go: null, sp95: VENTES, gnr: null } });
  (sc.pre || []).forEach((c, i) => commandes.push({ id: 'P' + i, volume: c.volume, prevue: c.prevue, arrivee: c.arrivee || null, moment: c.moment || 'apres', saisie: c.saisie !== false,
    recu: c.recu == null ? c.volume : c.recu, ouverte: true, arrive: false, placeeLe: add(sc.debut, -3 + i), pre: true }));
  let doubles = 0, commandesPassees = 0, litres = 0, debordements = 0, maxStock = 0;
  const detailDoubles = [];
  for (let j = 0; j < sc.jours; j++) {
    const d = add(sc.debut, j), receptions = [];
    const arriver = moment => commandes.filter(c => c.arrivee === d && !c.arrive && c.moment === moment).forEach(c => {
      c.arrive = true; phys += c.recu;
      if (!c.saisie) return;                       // camion venu, réception non saisie : la commande reste ouverte, aucun bon connu
      receptions.push({ volume: c.recu, moment });
      if (!apres || c.recu >= c.volume) c.ouverte = false;       // AVANT : la page Réception ferme toute la commande. APRÈS : seulement si tout est reçu
      else { c.volume = c.volume - c.recu; c.solde = true; c.arrivee = null; }   // solde : reste ouverte, non comptée tant que sa date est échue
    });
    arriver('avant');
    const G = phys; if (phys > sc.cap) debordements++; maxStock = Math.max(maxStock, phys);
    const heures = sc.soir ? ['08:00', '20:30'] : ['08:00'];
    let commandeDuJour = false; const lignesJour = [];
    heures.forEach((h, k) => {
      if (k === 1) arriver('apres'); else if (!sc.soir) { /* arrivées « après » traitées en fin de journée */ }
      const bl = receptions.filter(r => (apres && MUTANT !== 'heure') ? r.moment === 'apres' : true).reduce((a, r) => a + r.volume, 0);
      const S = G + bl;
      const ouvertes = commandes.filter(c => c.ouverte); const cmd = ouvertes.length ? ouvertes[ouvertes.length - 1] : null;
      // Politique « verif » (APRÈS) : le gérant vérifie une commande échue non rapprochée et saisit la date réelle du camion sur la même ligne.
      const echue = !!(cmd && (cmd.prevue < d || (cmd.prevue === d && h >= '20:00')) && !cmd.arrive);
      if (apres && politique === 'verif' && echue) {
        if (cmd.arrivee && cmd.arrivee >= d) cmd.prevue = cmd.arrivee;               // le camion arrive : nouvelle date saisie sur la même ligne (date structurée)
        else if (cmd.arrive && !cmd.saisie) cmd.ouverte = false;                      // le camion est venu : la réception est saisie, la commande se ferme
        else if (!cmd.arrivee && !cmd.arrive) cmd.ouverte = false;                    // le camion ne viendra pas : clôture manuelle (annulée)
      }
      const cmdApres = commandes.filter(c => c.ouverte); const cmdEff = cmdApres.length ? cmdApres[cmdApres.length - 1] : null;
      const cm = hist.slice(-14).reduce((a, x) => a + x.ventes.sp95, 0) / 14;
      const args = { carburant: 'sp95', maintenantISO: d, heureMaintenantHHMM: h, config: CONFIG, joursFeriesISO: feries, joursFermesISO: sc.fermes || [], stockActuelL: S, limiteRemplissageL: sc.cap,
        consommationMoyenneJour: cm, historiqueParJour: hist, stockFiable: true, commandeEnCoursVolumeL: cmdEff ? cmdEff.volume : 0, commandeEnCoursLivraisonPrevueLe: cmdEff ? cmdEff.prevue : null };
      const ev = M.evaluerCarburant(args);
      const g = M.construireEvaluationGlobale({ evaluationsParCarburant: { sp95: ev }, config: CONFIG, capacitesDisponiblesL: { sp95: ev.capaciteDisponibleL }, viserCamionComplet: !M.estFinDeMois(d) });
      const v = g.commandeRecommandee ? (g.commandeRecommandee.volumes.sp95 || 0) : 0;
      const cc = ev.commandeEnCoursComptee;
      let place = 0;
      if (v > 0 && (ev.etat === 'moment_ideal' || ev.etat === 'securite') && ev.scenarioMaintenant && ev.scenarioMaintenant.livraisonISO && !commandeDuJour) {
        {
          place = v; commandeDuJour = true;
          commandes.forEach(o => { if (o.ouverte && !o.arrive && o.arrivee && o.arrivee >= d) { doubles++; detailDoubles.push(d + ' ' + h + ' : ' + v + ' L commandés, camion de ' + o.volume + ' L encore attendu le ' + o.arrivee); } });
          commandes.push({ id: 'E' + commandesPassees, volume: v, prevue: ev.scenarioMaintenant.livraisonISO, arrivee: ev.scenarioMaintenant.livraisonISO, moment: 'apres', saisie: true, recu: v, ouverte: true, arrive: false, placeeLe: d });
          commandesPassees++; litres += v;
        }
      }
      lignesJour.push({ date: d, heure: h, jaugeage: G, stockSysteme: S, etat: ev.etat, volumeProposeL: v, commande: place, comptee: cc ? cc.comptee : null, motif: cc ? cc.motif : null, prevue: cmdEff ? cmdEff.prevue : null, livraisonScenario: ev.scenarioMaintenant ? ev.scenarioMaintenant.livraisonISO : null });
    });
    if (!sc.soir) arriver('apres');
    else arriver('apres');                         // sans effet si déjà arrivé
    const ventes = VENTES; phys -= ventes; hist.push({ date: d, ventes: { go: null, sp95: ventes, gnr: null } });
    journal.push({ date: d, stockFin: phys, evals: lignesJour });
  }
  const ruptures = journal.filter(x => x.stockFin < 0).map(x => x.date);
  return { journal, ruptures, minStock: Math.min(...journal.map(x => x.stockFin)), commandes: commandesPassees, litres, doubles, detailDoubles, debordements, maxStock };
}

const BASE = { debut: '2027-01-05', jours: 12, stock0: 12000, cap: 28000, feries: [], soir: false };
const SCENARIOS = {
  'S1 passage de 20 h (camion en retard d\'un jour, réception saisie)': { ...BASE, soir: true, pre: [{ volume: 15000, prevue: '2027-01-07', arrivee: '2027-01-08', moment: 'apres' }] },
  'S1b risque de rupture avant 20 h (stock bas, livraison du jour attendue)': { ...BASE, stock0: 8000, soir: true, pre: [{ volume: 15000, prevue: '2027-01-07', arrivee: '2027-01-08', moment: 'apres' }] },
  'S2 report (camion annoncé le 13/01, six jours après la date prévue)': { ...BASE, stock0: 18000, pre: [{ volume: 15000, prevue: '2027-01-07', arrivee: '2027-01-13', moment: 'apres' }] },
  'S7 limite connue : report à une date comptée mais après le creux (camion annoncé le 11/01, stock 15 000 L)': { ...BASE, stock0: 15000, pre: [{ volume: 15000, prevue: '2027-01-07', arrivee: '2027-01-11', moment: 'apres' }] },
  'S3 livraison partielle (9 000 L reçus sur 15 000 L, le solde ne vient pas)': { ...BASE, pre: [{ volume: 15000, prevue: '2027-01-07', arrivee: '2027-01-07', moment: 'apres', recu: 9000 }] },
  'S4a jaugeage AVANT la livraison (camion à 06:10, jaugeage à 08:00, réception saisie)': { ...BASE, pre: [{ volume: 9000, prevue: '2027-01-07', arrivee: '2027-01-07', moment: 'avant' }] },
  'S4b jaugeage puis livraison (camion à 09:20, réception saisie)': { ...BASE, pre: [{ volume: 9000, prevue: '2027-01-07', arrivee: '2027-01-07', moment: 'apres' }] },
  'S5 commande échue, le camion n\'est jamais venu': { ...BASE, stock0: 18000, pre: [{ volume: 15000, prevue: '2027-01-07', arrivee: null }] },
  'S6 commande échue, le camion est venu avant le jaugeage mais la réception n\'a pas été saisie': { ...BASE, pre: [{ volume: 15000, prevue: '2027-01-07', arrivee: '2027-01-07', moment: 'avant', saisie: false }] },
};
// Non-régression : aucune commande préexistante, commandes du moteur livrées à l'heure : les deux versions doivent donner le MÊME journal.
const SANS_ECHUE = {
  'N1 mi-janvier, 3 000 L par jour': { ...BASE, stock0: 14000, jours: 20 },
  'N2 cuve de 16 000 L': { ...BASE, stock0: 9000, cap: 16000, jours: 20 },
  'N3 fin de mois (pont de mois), 01/02 : fin janvier': { ...BASE, debut: '2027-01-20', stock0: 14000, jours: 18 },
  'N4 soir évalué chaque jour': { ...BASE, stock0: 14000, jours: 14, soir: true },
};
const sim = (sc) => ({ avant: simuler(PROD, 'avant', sc, 'moteur'), moteur: simuler(REGLE, 'apres', sc, 'moteur'), verif: simuler(REGLE, 'apres', sc, 'verif') });
const decisionsQuiChangent = (r, c) => lignesQuiChangent(r, c, true).filter(l => l.avant.etat !== l.apres.etat || l.avant.commande !== l.apres.commande || l.avant.stockSysteme !== l.apres.stockSysteme || l.avant.stockFin !== l.apres.stockFin);
const memeJournal = (a, b) => JSON.stringify(a.journal) === JSON.stringify(b.journal);

// Lignes des jours où quelque chose change entre AVANT et APRÈS (une par jour et par évaluation).
function lignesQuiChangent(r, cle, large) {
  const out = []; let premiereDivergenceStock = false;
  r.avant.journal.forEach((ja, i) => {
    const jb = r[cle].journal[i];
    ja.evals.forEach((ea, k) => {
      const eb = jb.evals[k];
      const decision = ea.etat !== eb.etat || ea.commande !== eb.commande || ea.volumeProposeL !== eb.volumeProposeL || (eb.motif === 'reception_a_verifier' && ea.motif !== eb.motif);
      const stock = ea.stockSysteme !== eb.stockSysteme || ja.stockFin !== jb.stockFin;
      const premier = stock && !premiereDivergenceStock; if (stock) premiereDivergenceStock = true;
      if (large ? (decision || stock) : (decision || premier))
        out.push({ date: ea.date, heure: ea.heure, avant: { stockSysteme: ea.stockSysteme, etat: ea.etat, commande: ea.commande, comptee: ea.comptee, stockFin: ja.stockFin },
          apres: { stockSysteme: eb.stockSysteme, etat: eb.etat, commande: eb.commande, comptee: eb.comptee, motif: eb.motif, stockFin: jb.stockFin } });
    });
  });
  return out;
}
const resume = r => ({ minStock: r.minStock, joursDeRupture: r.ruptures.length, premiereRupture: r.ruptures[0] || null, commandes: r.commandes, litres: r.litres, doubles: r.doubles, debordements: r.debordements, maxStock: r.maxStock });

module.exports = { simuler, sim, SCENARIOS, SANS_ECHUE, resume, lignesQuiChangent, memeJournal, PROD, REGLE };

const ETAT = { securite: 'Sécurité', moment_ideal: 'Moment idéal', a_anticiper: 'À anticiper', confortable: 'Confortable', non_calculable: 'Non calculable' };
const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const lib = e => ETAT[e.etat] + ', ' + (e.commande > 0 ? 'commande de ' + fmt(e.commande) + ' L' : 'aucune commande') + (e.comptee === true ? ', commande en cours comptée' : (e.motif === 'reception_a_verifier' ? ', non comptée (réception à vérifier)' : (e.motif === 'livraison_apres_scenario' ? ', non comptée (livraison après la nôtre)' : '')));
function markdown(RES) {
  let out = '';
  Object.keys(RES).forEach(k => {
    const r = RES[k];
    out += '\n#### ' + k + '\n\n| Version | Stock minimum | Jours de rupture | Commandes | Litres commandés | Commandes passées avec un camion encore attendu | Jours au-dessus de la cuve |\n|---|---|---|---|---|---|---|\n';
    [['Avant (production)', 'avant'], ['Après, le gérant suit le moteur', 'moteur'], ['Après, le gérant vérifie la réception', 'verif']].forEach(([n, c]) => { const x = resume(r[c]); out += '| ' + n + ' | ' + fmt(x.minStock) + ' L | ' + x.joursDeRupture + ' | ' + x.commandes + ' | ' + fmt(x.litres) + ' L | ' + x.doubles + ' | ' + x.debordements + ' |\n'; });
    const L = lignesQuiChangent(r, 'moteur'), V = lignesQuiChangent(r, 'verif');
    if (!L.length && !V.length) { out += '\nAucun jour ne change.\n'; return; }
    out += '\nJours qui changent (décision, ou mention « réception à vérifier » ; plus le premier jour où le stock retenu diverge ; stock retenu = ce que NEXUS utilise, jaugeage compris) :\n\n| Jour | Stock retenu avant | Avant | Stock retenu après | Après (gérant suit le moteur) |\n|---|---|---|---|---|\n';
    L.forEach(l => { out += '| ' + jj(l.date) + ' ' + l.heure + ' | ' + fmt(l.avant.stockSysteme) + ' L | ' + lib(l.avant) + ' | ' + fmt(l.apres.stockSysteme) + ' L | ' + lib(l.apres) + ' |\n'; });
    const cle = l => l.date + ' ' + l.heure + ' ' + JSON.stringify([l.apres.etat, l.apres.commande, l.apres.comptee]);
    const memes = V.length === L.length && V.every((v, i) => cle(v) === cle(L[i]));
    out += !V.length ? '\nSi le gérant vérifie la réception, aucun jour ne diffère de l\'avant.\n' : (memes ? '\nLe gérant qui vérifie la réception obtient les mêmes lignes.\n' : '\nSi le gérant vérifie la réception, les jours qui diffèrent de l\'avant sont : ' + [...new Set(V.map(x => jj(x.date) + ' ' + x.heure))].join(', ') + '.\n');
  });
  return out;
}
function assertions(RES) {
  const R = k => RES[Object.keys(RES).find(n => n.startsWith(k))];
  const ok = (t, f) => { f(); console.log('OK  ' + t); };
  Object.keys(SANS_ECHUE).forEach(k => ok('non-régression ' + k + ' : journaux identiques avant et après (deux politiques)', () => { const r = sim(SANS_ECHUE[k]); assert.ok(memeJournal(r.avant, r.moteur) && memeJournal(r.avant, r.verif), k); }));
  const ev = (r, c, jour, h) => r[c].journal.find(j => j.date === jour).evals.find(e => e.heure === h);
  ok('S1 : jusqu\'à 20 h le jour prévu, état et commande identiques (le risque visible avant 20 h ne change pas) ; à 20:30 la commande n\'est plus comptée', () => {
    ['S1 ', 'S1b'].forEach(k => { const r = R(k); const a = ev(r, 'avant', '2027-01-07', '08:00'), b = ev(r, 'moteur', '2027-01-07', '08:00'); assert.deepStrictEqual([a.etat, a.volumeProposeL, a.comptee], [b.etat, b.volumeProposeL, b.comptee]); });
    const r = R('S1 '), a = ev(r, 'avant', '2027-01-07', '20:30'), b = ev(r, 'moteur', '2027-01-07', '20:30');
    assert.ok(a.comptee === true && b.comptee === false && b.motif === 'reception_a_verifier' && b.etat === 'securite' && a.etat !== 'securite');
  });
  ok('S1 : sans vérification, la règle fait passer une commande de trop (camion en retard d\'un jour) ; en vérifiant la réception, 0 commande de trop', () => { const r = R('S1 '); assert.deepStrictEqual([r.avant.doubles, r.moteur.doubles, r.verif.doubles], [0, 1, 0]); assert.ok(r.moteur.debordements > 0 && r.verif.debordements === 0); });
  ok('S2 : report, la règle supprime la rupture (avant : au moins un jour de rupture)', () => { const r = R('S2'); assert.ok(r.avant.ruptures.length >= 1 && r.moteur.ruptures.length === 0 && r.verif.ruptures.length === 0 && r.avant.minStock < 0 && r.verif.minStock >= 0); });
  ok('S7 : limite du moteur actuel : le stock tombe à zéro avant un camion dont la date est comptée, et rien ne passe en sécurité avant la rupture (avant et gérant qui vérifie) ; sans vérifier, la règle alerte avant la rupture', () => { const r = R('S7');
    const alerteAvant = c => { const rup = r[c].ruptures[0]; return r[c].journal.some(j => j.date < rup && j.evals.some(e => e.etat === 'securite' || e.etat === 'moment_ideal')); };
    ['avant', 'moteur', 'verif'].forEach(c => assert.ok(r[c].ruptures.length >= 1, c + ' rompt'));
    assert.ok(!alerteAvant('avant') && !alerteAvant('verif') && alerteAvant('moteur')); });
  ok('S3 : livraison partielle, ni état, ni commande, ni stock ne changent ; le solde reste visible (réception à vérifier) et n\'est jamais compté', () => { const r = R('S3'); assert.deepStrictEqual(decisionsQuiChangent(r, 'moteur'), []); assert.ok(lignesQuiChangent(r, 'moteur', true).some(l => l.apres.motif === 'reception_a_verifier')); });
  ok('S4a : jaugeage avant la livraison, le moteur actuel compte le bon deux fois (stock retenu 24 000 L au lieu de 15 000 L) et commande plus tard', () => { const r = R('S4a'); const a = ev(r, 'avant', '2027-01-07', '08:00'), b = ev(r, 'moteur', '2027-01-07', '08:00');
    assert.ok(a.stockSysteme === b.stockSysteme + 9000); const prem = c => r[c].journal.map(j => j.evals.find(e => e.commande > 0)).filter(Boolean)[0].date; assert.ok(prem('avant') > prem('moteur')); assert.ok(r.moteur.minStock > r.avant.minStock); });
  ok('S4b : livraison après le jaugeage, aucun jour ne change (la règle de l\'heure ne dégrade pas le cas ordinaire)', () => { const r = R('S4b'); assert.deepStrictEqual(decisionsQuiChangent(r, 'moteur'), []); });
  ok('S5 : camion jamais venu, la règle évite la rupture (3 jours de rupture avant, aucun après), sans commande de trop', () => { const r = R('S5'); assert.ok(r.avant.ruptures.length >= 3 && r.moteur.ruptures.length === 0 && r.moteur.doubles === 0 && r.avant.commandes === r.moteur.commandes); });
  ok('S6 : camion venu, réception non saisie : le moteur actuel compte les litres deux fois (rupture, une commande de plus) ; la règle non', () => { const r = R('S6'); assert.ok(r.avant.ruptures.length >= 1 && r.moteur.ruptures.length === 0 && r.avant.commandes === r.moteur.commandes + 1 && r.moteur.minStock > r.avant.minStock); });
  ok('toute ligne « réception à vérifier » vient d\'une commande échue (jamais dans les scénarios sans commande échue)', () => { Object.keys(SANS_ECHUE).forEach(k => { const r = sim(SANS_ECHUE[k]); assert.ok(!r.moteur.journal.some(j => j.evals.some(e => e.motif === 'reception_a_verifier'))); }); });
}

if (require.main === module) {
  const RES = {}; Object.keys(SCENARIOS).forEach(k => { RES[k] = sim(SCENARIOS[k]); });
  if (process.argv.includes('--markdown')) { process.stdout.write(markdown(RES)); process.exit(0); }
  Object.keys(RES).forEach(k => {
    console.log('\n== ' + k);
    ['avant', 'moteur', 'verif'].forEach(c => console.log('  ' + c.padEnd(7), JSON.stringify(resume(RES[k][c]))));
    if (process.argv.includes('--lignes')) ['moteur', 'verif'].forEach(c => { console.log('  jours qui changent, après (' + c + ') :'); lignesQuiChangent(RES[k], c).forEach(l => console.log('    ' + jj(l.date) + ' ' + l.heure + ' avant ' + JSON.stringify(l.avant) + ' | après ' + JSON.stringify(l.apres))); });
  });
  console.log('');
  assertions(RES);
}
