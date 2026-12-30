'use strict';
// Lot 0 bis de Cockpit (accord de Guardian, 7704002953) : option `{ signalerErreur: true }` des chargeurs de nexus-conseiller-donnees.js.
// Sans l'option, les sorties sont celles d'avant (erreur dans la console, liste vide) : Brief, Pulse et les autres lecteurs ne changent pas.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const SRC = fs.readFileSync(path.join(__dirname, 'nexus-conseiller-donnees.js'), 'utf8');
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };

function charger(code) {
  const erreurs = [];
  const g = { console: { error: (...a) => erreurs.push(a.join(' ')), log() {}, warn() {} }, nexusAujourdhuiStation: async () => '2026-12-14',
    NexusConseiller: { normaliserCaissePersonne: (x) => x, normaliserStockRayon: (x) => x, normaliserRappel: (x) => x }, NexusStock: {}, location: { search: '' } };
  g.window = g; vm.createContext(g); vm.runInContext(code, g);
  return { D: g.NexusConseillerDonnees, erreurs };
}
// Un client dont toute lecture échoue.
const enPanne = () => { const b = {}; ['select', 'eq', 'order', 'limit', 'in', 'is', 'not', 'gte', 'lte'].forEach((k) => { b[k] = () => b; }); b.range = () => Promise.resolve({ data: null, error: { message: 'panne simulée' } });
  b.then = (res) => res({ data: null, error: { message: 'panne simulée' } }); return { from: () => b, rpc: () => b }; };
const enCharge = () => { const b = {}; ['select', 'eq', 'order', 'limit', 'in', 'is', 'not', 'gte', 'lte'].forEach((k) => { b[k] = () => b; }); b.range = () => Promise.resolve({ data: [], error: null }); b.then = (res) => res({ data: [], error: null }); return { from: () => b, rpc: () => b }; };

async function essayer(D, nom, opts) {
  try { const r = await D[nom](enPanne(), 'site-fictif', opts); return { ok: true, r }; } catch (e) { return { ok: false, e }; }
}
(async () => {
  const { D } = charger(SRC);
  const VIDES = { chargerCandidatsCaisse: { raw: [], normalises: [] }, chargerCandidatsStock: [], chargerCandidatsRappels: [], chargerProduitsBrut: [] };
  for (const nom of Object.keys(VIDES)) {
    const sans = await essayer(D, nom);
    ok(sans.ok && JSON.stringify(sans.r) === JSON.stringify(VIDES[nom]), nom + ' : sans l\'option, une erreur de lecture rend la même sortie vide qu\'avant');
    const avecFaux = await essayer(D, nom, { signalerErreur: false });
    ok(avecFaux.ok && JSON.stringify(avecFaux.r) === JSON.stringify(VIDES[nom]), nom + ' : `{ signalerErreur: false }` ne change rien');
    const avec = await essayer(D, nom, { signalerErreur: true });
    ok(!avec.ok && /Lecture impossible/.test(avec.e.message) && avec.e.source, nom + ' : avec l\'option, l\'erreur remonte et nomme la source (' + (avec.e && avec.e.source) + ')');
  }
  const chargeGlobal = await D.chargerCandidatsRappels(enCharge(), 'site-fictif', { signalerErreur: true });
  ok(Array.isArray(chargeGlobal) && chargeGlobal.length === 0, 'une lecture réussie mais vide ne lève rien, même avec l\'option : « vide » reste distinct de « en erreur »');
  ok(/chargerProduitsBrut\(client, siteId, opts\)/.test(SRC) && /if \(opts && opts\.signalerErreur\) o\.signalerErreur = true;/.test(SRC) && /if \(opts && opts\.partage\) o\.partage = true;/.test(SRC), 'chargerProduitsBrut ne transmet `partage` que si l\'appelant le demande (lot 2b : Cockpit seulement ; Brief et Pulse inchangés)');
  // DIR-1 : le Brief lit désormais ses signaux de risque avec `signalerErreur` (chargerSignauxSite, autre module : nexus-risques-donnees.js). L'option du Conseiller
  // (chargerCandidats*) reste inutilisée par Brief et Pulse : on retire la lecture des signaux avant de chercher l'option.
  const sansSignauxRisque = f => fs.readFileSync(path.join(__dirname, f), 'utf8').split("chargerSignauxSite(nexusClient, SITE_ACTUEL, { statut: 'surveille', signalerErreur: true })").join('');
  ok(!/signalerErreur/.test(sansSignauxRisque('NEXUS-Brief-v1.html').replace(/lectureSignauxOk[^\n]*\n/g, '').replace(/`signalerErreur`/g, '')) && !/signalerErreur/.test(sansSignauxRisque('NEXUS-App-v1.html')), 'Brief et Pulse n\'utilisent pas l\'option du Conseiller : leur comportement est inchangé (hors lecture des signaux de risque du Brief, DIR-1)');
  // Mutants.
  const M = [
    ['l\'option est ignorée', SRC.split('opts && opts.signalerErreur').join('false'), async (D2) => (await essayer(D2, 'chargerCandidatsCaisse', { signalerErreur: true })).ok === false],
    ['l\'erreur est levée même sans option', SRC.split('if (opts && opts.signalerErreur) throw erreurLecture(\'rappels\', error);').join('throw erreurLecture(\'rappels\', error);'), async (D2) => (await essayer(D2, 'chargerCandidatsRappels')).ok === true],
  ];
  for (const [nom, code, saine] of M) {
    assert.notStrictEqual(code, SRC, 'mutant sans effet : ' + nom);
    const { D: D2 } = charger(code);
    ok(!(await saine(D2)), 'mutant « ' + nom + ' » : détecté');
  }
  console.log(n + ' épreuves');
})().catch((e) => { console.error(e); process.exit(1); });
