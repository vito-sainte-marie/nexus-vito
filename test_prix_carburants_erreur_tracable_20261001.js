// Test — anomalie terrain Production du 01/10/2026 : enregistrement des prix
// carburants (Conseiller/Directeur d'Exploitation) échouait avec le seul
// message « Erreur — réessayez. », sans que la cause technique (RLS, schéma,
// contrainte...) ne soit jamais visible ailleurs qu'en console — inaccessible
// depuis un simple signalement terrain (capture d'écran, pas de devtools).
//
// Depuis PRIX-DU-MOIS-HISTORISES (lot A, #788), les deux écrans (la carte de Pulse et le formulaire de Paramètres Station) écrivent par UN SEUL
// écrivain partagé : nexus-prix-du-mois.js (enregistrerPrixDuMois), et la carte (nexus-prix-du-mois-carte.js) montre son message.
// Ce test exécute le vrai module contre un client simulé dont l'écriture échoue avec une erreur Postgrest, et vérifie que le message
// montré au manager reste simple EN TÊTE mais porte le détail technique réel (message, code, hint), jamais le mot « undefined » :
// un signalement par simple capture d'écran suffit à diagnostiquer sans accès Production.

'use strict';
const fs = require('fs');
const assert = require('assert');
const vm = require('vm');

let passes = 0;
async function verifier(nom, fn) { await fn(); passes++; console.log('OK : ' + nom); }
const lire = (f) => fs.readFileSync(__dirname + '/' + f, 'utf8');

function charger() {
  const cx = { console }; cx.globalThis = cx; cx.window = cx; vm.createContext(cx);
  vm.runInContext(lire('nexus-carburant-moteur.js'), cx); vm.runInContext(lire('nexus-prix-du-mois.js'), cx);
  return cx.NexusPrixDuMois;
}
// Client simulé : lecture vide ; l'écriture visée échoue avec `erreur`.
function client(ou, erreur) {
  const ok = { data: [], error: null };
  const q = (table) => {
    const o = { _t: table };
    ['select', 'eq', 'lte', 'order', 'limit', 'in', 'gte', 'lt', 'is'].forEach((m) => { o[m] = () => o; });
    o.then = (res) => res(ok);
    o.insert = () => ({ select: () => Promise.resolve(ou === 'historique' ? { data: null, error: erreur } : ok) });
    o.upsert = () => Promise.resolve(ou === 'config' ? { data: null, error: erreur } : ok);
    return o;
  };
  return { from: q };
}
const TEXTES = { sp: { vente: '1,850', achat: '1,700' }, go: { vente: '1,520', achat: '1,400' }, gnr: { vente: '1,300', achat: '1,200' } };
async function enregistrer(ou, erreur) {
  const P = charger();
  return P.enregistrerPrixDuMois({ client: client(ou, erreur), siteId: 'site-a', employeId: '00000000-0000-0000-0000-000000000001', instant: new Date('2026-12-10T15:00:00Z'), fuseau: 'America/Martinique', jourDansFuseau: (i) => i.toISOString().slice(0, 10), textes: JSON.parse(JSON.stringify(TEXTES)), mode: 'complet', confirme: false });
}

(async () => {
  for (const ou of ['historique', 'config']) {
    await verifier(`${ou} : le message reste simple en tête et échoue franchement`, async () => {
      const r = await enregistrer(ou, { message: 'new row violates row-level security policy for table "station_config"', code: '42501' });
      assert.ok(/^echec_/.test(r.statut), 'statut : ' + r.statut);
      assert.ok(r.message.length > 0 && !/^Détail/.test(r.message), r.message);
    });
    await verifier(`${ou} : le détail technique réel (message) est transmis`, async () => {
      const r = await enregistrer(ou, { message: 'new row violates row-level security policy for table "station_config"', code: '42501' });
      assert.ok(r.message.includes('new row violates row-level security policy'), r.message);
    });
    await verifier(`${ou} : le hint, quand il existe, est transmis sans fabriquer "undefined"`, async () => {
      const r = await enregistrer(ou, { message: 'colonne manquante', code: '42703', hint: 'Rechargez le schéma PostgREST.' });
      assert.ok(r.message.includes('Rechargez le schéma PostgREST.'), r.message); assert.ok(!/\bundefined\b/.test(r.message), r.message);
    });
    await verifier(`${ou} : absence de message et de hint : repli sur le code, jamais "undefined"`, async () => {
      const r = await enregistrer(ou, { code: '23502' });
      assert.ok(r.message.includes('23502'), r.message); assert.ok(!/\bundefined\b/.test(r.message), r.message);
    });
  }
  // Contre-épreuve : plus aucun ancien masquage (alerte fixe juste après une erreur d'écriture de prix) dans les deux écrans ni dans l'écrivain.
  for (const f of ['NEXUS-App-v1.html', 'NEXUS-Parametres-Station-v1.html', 'nexus-prix-du-mois.js', 'nexus-prix-du-mois-carte.js']) {
    await verifier(`${f} : aucun masquage de l'erreur d'enregistrement des prix (ni console seule, ni alerte fixe)`, async () => {
      assert.ok(!/Enregistrement prix_carburants:/.test(lire(f)), 'ancien bloc encore présent dans ' + f);
    });
  }
  console.log(`\n${passes} vérification(s) passée(s).`);
})().catch((e) => { console.error(e); process.exit(1); });
