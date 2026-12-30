'use strict';
// DIR-4b : la commande en cours n'est comptée que si sa livraison tombe au plus tard le jour de la livraison du scénario.
// Date absente : non comptée. Date passée : échue, non comptée (COMMANDE-ECHUE). Confirmation fournisseur : sans effet. Règle des ponts : non touchée.
// Indépendant d'origin/production et de l'horloge ; les mutants modifient le texte du moteur lu sur disque.
const fs = require('fs'), vm = require('vm'), assert = require('assert'), crypto = require('crypto');
const SRC = fs.readFileSync(__dirname + '/nexus-carburant-commande-moteur.js', 'utf8');
function moteur(src) { const sb = { console }; vm.createContext(sb); vm.runInContext(src, sb); return sb.NexusCarburantCommandeMoteur; }
const CONFIG = { cutoff_heure: '11:00', jours_livraison_iso: [1, 2, 3, 4, 5], jours_commande_iso: [1, 2, 3, 4, 5], minimum_camion_litres: 5000, maximum_camion_litres: 30000, jours_sans_livraison_pont_min: 3 };
function run(M, { stock, cons, now, vol, date }) {
  const h = []; for (let i = 1; i <= 60; i++) h.push({ date: new Date(Date.parse(now + 'T00:00:00Z') - i * 86400000).toISOString().slice(0, 10), ventes: { go: null, sp95: cons, gnr: null } });
  const ev = M.evaluerCarburant({ carburant: 'sp95', maintenantISO: now, heureMaintenantHHMM: '08:00', config: CONFIG, joursFeriesISO: ['2027-01-01'], stockActuelL: stock, limiteRemplissageL: 40000, consommationMoyenneJour: cons, historiqueParJour: h, commandeEnCoursVolumeL: vol, commandeEnCoursLivraisonPrevueLe: date, stockFiable: true });
  const g = M.construireEvaluationGlobale({ evaluationsParCarburant: { sp95: ev }, config: CONFIG, capacitesDisponiblesL: { sp95: ev.capaciteDisponibleL }, viserCamionComplet: false });
  return { ev, etat: ev.etat, stockPrevu: ev.scenarioMaintenant.stockPrevuLivraisonL, reco: g.commandeRecommandee ? g.commandeRecommandee.volumes.sp95 : null };
}
const A = { stock: 7000, cons: 1750, now: '2026-12-30' }, B = { stock: 11000, cons: 3500, now: '2026-12-29' }, C = { stock: 6000, cons: 3500, now: '2026-12-29' };
const D1 = '2027-01-01';
const EPREUVES = [
  ['1. exemple B : stock prévu 7 500 L (commande du 1er janvier non comptée au 30/12), 13 000 L', M => { const r = run(M, { ...B, vol: 8000, date: D1 }); assert.strictEqual(r.stockPrevu, 7500); assert.strictEqual(r.reco, 13000); }],
  ['2. exemple C : état sécurité, 6 000 L', M => { const r = run(M, { ...C, vol: 8000, date: D1 }); assert.strictEqual(r.etat, 'securite'); assert.strictEqual(r.reco, 6000); assert.strictEqual(r.stockPrevu, 2500); }],
  ['3. exemple A : à anticiper maintenant, la commande est comptée dans le scénario attendre (livraison le 4 janvier)', M => { const r = run(M, { ...A, vol: 8000, date: D1 }); assert.strictEqual(r.etat, 'a_anticiper'); assert.strictEqual(r.stockPrevu, 5250); assert.strictEqual(r.ev.scenarioAttente.livraisonISO, '2027-01-04'); assert.strictEqual(r.ev.scenarioAttente.commandeEnCoursComptee.comptee, true); }],
  ['4. date égale à la livraison du scénario : comptée', M => { const r = run(M, { ...B, vol: 8000, date: '2026-12-30' }); assert.strictEqual(r.ev.scenarioMaintenant.commandeEnCoursComptee.comptee, true); assert.strictEqual(r.stockPrevu, 15500); }],
  ['5. date absente : non comptée, motif date_inconnue', M => { const r = run(M, { ...B, vol: 8000, date: null }); assert.strictEqual(r.ev.scenarioMaintenant.commandeEnCoursComptee.motif, 'date_inconnue'); assert.strictEqual(r.stockPrevu, 7500); assert.strictEqual(run(M, { ...B, vol: 8000, date: 'xx' }).stockPrevu, 7500); }],
  // COMMANDE-ECHUE (règle changée le 31/12/2026, fiche docs/conception/commande-echue-fiche.md) : une date passée n'est plus comptée « comme avant ».
  // Une commande échue sans réception n'ajoute pas ses litres (motif reception_a_verifier) ; elle reste visible et ouverte (épreuves de test_commande_echue_20261231.js).
  ['6. date passée : échue, NON comptée (motif reception_a_verifier), le stock prévu ne reçoit pas ses litres', M => { const r = run(M, { ...B, vol: 8000, date: '2026-12-20' }); const cc = r.ev.scenarioMaintenant.commandeEnCoursComptee; assert.strictEqual(cc.comptee, false); assert.strictEqual(cc.motif, 'reception_a_verifier'); assert.strictEqual(r.stockPrevu, 7500); }],
  ['7. confirmation fournisseur sans effet : aucune lecture du statut dans le moteur', (M, src) => { const sansCommentaires = src.split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n'); assert.ok(!/confirmee_fournisseur/.test(sansCommentaires)); const a = run(M, { ...C, vol: 8000, date: D1 }); const b = run(M, { ...C, vol: 8000, date: D1, statut: 'confirmee_fournisseur' }); assert.deepStrictEqual([a.etat, a.reco, a.stockPrevu], [b.etat, b.reco, b.stockPrevu]); }],
  ['8. règle des ponts non touchée (seul le seuil de fin de mois de DIR-4d change besoinCouvrantLivraisonSuivante, empreinte renouvelée ; sa règle a sa propre épreuve), et commande arrivée avant la livraison : calcul d\'avant', (M, src) => {
    for (const [n, h] of [['besoinCouvrantLivraisonSuivante', '3468a41805ee66ca55d4893c6f215511bd7ca610'], ['creneauAvantPont', '06304fa667b28951a8a57ecc2a401207d916be6c'], ['ecartLivraisonOrdinaireMaxJours', '874f42cf7bcff45f6dbc1f548d750fb24cf23451']]) {
      const i = src.indexOf('  function ' + n + '('); const j = src.indexOf('\n  }\n', i); assert.strictEqual(crypto.createHash('sha1').update(src.slice(i, j)).digest('hex'), h, 'fonction du pont modifiée : ' + n);
    }
    const r = run(M, { ...C, vol: 8000, date: '2026-12-30' }); assert.strictEqual(r.etat, 'moment_ideal'); assert.strictEqual(r.reco, 10000); }],
  ['9. sans commande : sorties identiques avec ou sans date', M => { const a = run(M, { ...C, vol: 0, date: null }), b = run(M, { ...C, vol: 0, date: D1 }); assert.deepStrictEqual([a.etat, a.reco, a.stockPrevu], [b.etat, b.reco, b.stockPrevu]); assert.strictEqual(a.stockPrevu, 2500); assert.strictEqual(a.reco, 6000); }],
  ['10. champ additif exposé et exporté', M => { assert.strictEqual(typeof M.commandeEnCoursComptee, 'function'); const r = run(M, { ...C, vol: 8000, date: D1 }); assert.deepStrictEqual(Object.keys(r.ev.commandeEnCoursComptee).sort(), ['comptee', 'livraisonPrevueLe', 'motif', 'volumeL']); assert.strictEqual(r.ev.commandeEnCoursComptee.motif, 'livraison_apres_scenario'); }],
  ['11. une seule voix : aucune comparaison de dates de livraison dans les pages ni le chargeur', () => {
    for (const f of ['NEXUS-Carburants-Pilotage-v1.html', 'NEXUS-Brief-v1.html', 'nexus-carburant-commande-donnees-core.js', 'nexus-carburants-p0-fixes.js']) assert.ok(!/livraison(Prevue|_prevue)(Le|_le)\s*(<=?|>=?)|(<=?|>=?)\s*[\w.]*livraison(Prevue|_prevue)(Le|_le)/.test(fs.readFileSync(__dirname + '/' + f, 'utf8')), f);
  }],
  ['12. ?v= du moteur nouveau et identique sur les pages qui le chargent', () => {
    const v = f => (/nexus-carburant-commande-moteur\.js\?v=([^"]+)"/.exec(fs.readFileSync(__dirname + '/' + f, 'utf8')) || [])[1];
    assert.strictEqual(v('NEXUS-Brief-v1.html'), v('NEXUS-Carburants-Pilotage-v1.html')); assert.notStrictEqual(v('NEXUS-Brief-v1.html'), '20261228-ponts-completion');
  }],
];
const MUTANTS = {
  1: s => s.replace('livraisonsIntermediaires: commandeComptee.comptee ? commandeComptee.volumeL : 0', () => 'livraisonsIntermediaires: commandesEnCoursVolumeL || 0'),
  2: s => s.replace('livraisonsIntermediaires: commandeComptee.comptee ? commandeComptee.volumeL : 0', () => 'livraisonsIntermediaires: commandesEnCoursVolumeL || 0'),
  3: s => s.replace("if (date <= livraisonScenarioISO) return", () => "if (false) return"),
  4: s => s.replace("if (date <= livraisonScenarioISO) return", () => "if (date < livraisonScenarioISO) return"),
  5: s => s.replace("return { comptee: false, motif: 'date_inconnue'", () => "return { comptee: true, motif: 'date_inconnue'"),
  6: s => s.replace("if (commandeEchue({ date, maintenantISO, heureMaintenantHHMM, heureLimiteRetardHHMM, fuseauStationConnu })) return", () => "if (false) return"),
  7: s => s.replace("if (!(Number(volumeL) > 0))", () => "if (arguments[0].statut === 'confirmee_fournisseur') return { comptee: true, motif: 'comptee', volumeL: Number(volumeL), livraisonPrevueLe: null };\n    if (!(Number(volumeL) > 0))"),
  8: s => s.replace("if (!livraisonSuivanteForceeISO && dates.length <= seuilJours) return null;", () => "if (!livraisonSuivanteForceeISO && dates.length < ecartLivraisonOrdinaireMaxJours(config)) return null;"),
  9: s => s.replace('livraisonsIntermediaires: commandeComptee.comptee ? commandeComptee.volumeL : 0', () => 'livraisonsIntermediaires: commandeComptee.comptee ? commandeComptee.volumeL : 1'),
  10: s => s.replace("commandeEnCoursComptee: scenarioMaintenant ? scenarioMaintenant.commandeEnCoursComptee : null,", () => ''),
};
let n = 0;
for (const [nom, fn] of EPREUVES) { fn(moteur(SRC), SRC); n++; console.log('OK ' + nom); }
for (const [k, mut] of Object.entries(MUTANTS)) {
  const src = mut(SRC); assert.notStrictEqual(src, SRC, 'mutant ' + k + ' sans effet');
  let rouge = false; try { EPREUVES[Number(k) - 1][1](moteur(src), src); } catch (e) { rouge = true; }
  assert.ok(rouge, 'mutant vivant : épreuve ' + k); console.log('OK mutant tué : épreuve ' + k);
}
// Mutants de pages (épreuves 11 et 12) : texte lu, jamais écrit sur disque.
{ const lu = fs.readFileSync(__dirname + '/NEXUS-Carburants-Pilotage-v1.html', 'utf8') + '\nif (cmd.livraisonPrevueLe <= sc.livraisonISO) {}'; assert.ok(/livraison(Prevue|_prevue)(Le|_le)\s*(<=?|>=?)/.test(lu)); console.log('OK mutant tué : épreuve 11'); }
{ const vieux = '<script src="nexus-carburant-commande-moteur.js?v=20261228-ponts-completion"></script>'; assert.strictEqual((/\?v=([^"]+)"/.exec(vieux) || [])[1], '20261228-ponts-completion'); console.log('OK mutant tué : épreuve 12'); }
console.log(n + ' épreuves, ' + (Object.keys(MUTANTS).length + 2) + ' mutants tués');
