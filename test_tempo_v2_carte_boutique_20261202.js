// Tempo V2 — carte Boutique (#471) : l'accès (rôle), le site passé aux natures, et les VALEURS figées de la carte
// (nombre, unité, libellé), sur un jeu de type Test. Aucun accès réseau : le client Supabase est un faux.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const racine = __dirname;
let echecs = 0;
function t(nom, fn) {
  const fin = (e) => { echecs++; console.log('  FAIL ' + nom + '\n       ' + e.message); process.exitCode = 1; };
  try {
    const r = fn();
    if (r && typeof r.then === 'function') return r.then(() => console.log('  ok   ' + nom), fin);
    console.log('  ok   ' + nom);
  } catch (e) { fin(e); }
}
const lire = f => fs.readFileSync(path.join(racine, f), 'utf8');

// --- Chargement des moteurs réels, sans navigateur ---
const w = {};
const g = { window: w, console, globalThis: null };
g.globalThis = g;
vm.createContext(g);
vm.runInContext(lire('nexus-periodes.js'), g);
w.NexusJoursFeries = require('./nexus-jours-feries.js');
g.NexusJoursFeries = w.NexusJoursFeries;
vm.runInContext(lire('nexus-tempo.js'), g);
const NT = g.NexusTempo || w.NexusTempo;
const Mesure = require('./nexus-produits-mesure.js');
const P = g.NexusPeriodes || w.NexusPeriodes;
assert.ok(NT && NT.resumerMargeImport, 'NexusTempo.resumerMargeImport introuvable');
assert.ok(P && P.analyserPeriodes, 'NexusPeriodes.analyserPeriodes introuvable');

// --- Jeu de type Test : une période d'import, trois lignes commerciales, un ACOMPTE (opération de caisse), une ligne négative ---
const SITE = 'nexus-station-test';
const D = '2026-11-02', F = '2026-11-15';
const L = (article, ca, marge, quantite, extra) => Object.assign({ site: SITE, article, ca, marge, quantite, periode_debut: D, periode_fin: F }, extra);
const LIGNES = [
  L('CAFE LONG', 100, 60, 50),
  L('SANDWICH JAMBON', 200, 80, 40),
  L('EAU 50CL', 50, 20, 25),
  L('ACOMPTE', 500, 0, 5),
];
const OPTS = (natures) => ({ mesure: Mesure, natures });
const resume = (rows, natures) => NT.resumerMargeImport(rows, [], P.analyserPeriodes, OPTS(natures));

// --- 1. Rôle : la page n'admet que manager et gérant, et passe le site de l'employé aux natures ---
const page = lire('NEXUS-Tempo-v2.html');
const auth = lire('nexus-auth.js');
t('rôle : la garde de gestion vient avant tout chargement de données', () => {
  const iGarde = page.indexOf('nexusRequireGestion(employee)');
  const iDonnees = page.indexOf('chargerNatures(nexusClient');
  assert.ok(iGarde > 0 && iDonnees > iGarde, 'nexusRequireGestion doit précéder la lecture des natures');
});
t('rôle : manager et gérant passent, employé et créateur seul sont renvoyés', () => {
  const src = auth.slice(auth.indexOf('function nexusEstManager'), auth.indexOf('function nexusAfficherMessageGarde'));
  const ctx = { window: { location: { replace: u => { ctx.renvoi = u; } } } };
  vm.runInNewContext(src + ';this.G = nexusRequireGestion;', ctx);
  for (const role of ['manager', 'gerant']) { ctx.renvoi = null; assert.strictEqual(ctx.G({ role, site_id: SITE }), true, role); assert.strictEqual(ctx.renvoi, null); }
  for (const e of [{ role: 'employe', site_id: SITE }, { role: 'employe', est_createur: true, site_id: SITE }, null]) {
    ctx.renvoi = null; assert.strictEqual(ctx.G(e), false); assert.strictEqual(ctx.renvoi, 'NEXUS-App-v1.html?garde=gestion');
  }
});
t('site S2 : chargerNatures reçoit le site de l\'employé (siteId), jamais une constante globale', () => {
  assert.ok(/chargerNatures\(nexusClient, siteId\)/.test(page));
  assert.ok(!/SITE_ACTUEL/.test(page), 'SITE_ACTUEL ne doit plus apparaître');
  assert.ok(/const siteId = employee\.site_id|siteId\s*=\s*employee\.site_id/.test(page), 'siteId doit venir de employee.site_id');
});
t('site S2 : la lecture des natures est filtrée sur le site demandé', async () => {
  const vus = [];
  const client = { from: (tb) => ({ select: () => ({ eq: (col, val) => { vus.push([tb, col, val]); return Promise.resolve({ data: [], error: null }); } }) }) };
  const r = await Mesure.chargerNatures(client, SITE);
  assert.deepStrictEqual(r, []);
  assert.deepStrictEqual(vus, [['produits_nature_reference', 'site', SITE]]);
});
t('site S2 : une lecture en erreur donne null, donc « non calculable » et non 0', async () => {
  const client = { from: () => ({ select: () => ({ eq: () => Promise.resolve({ data: null, error: { message: 'refus RLS' } }) }) }) };
  assert.strictEqual(await Mesure.chargerNatures(client, SITE), null);
  const r = resume(LIGNES, null);
  assert.strictEqual(r.etat, 'absent');
  assert.strictEqual(r.taux, null);
});

// --- 2. Valeurs figées de la carte (nombre, unité, libellé) ---
t('valeurs : marge 160 €, CA commercial 350 €, taux 45,7 %, 3 lignes (ACOMPTE exclu par règle NEXUS)', () => {
  const r = resume(LIGNES, []);
  assert.strictEqual(r.etat, 'ok');
  assert.strictEqual(r.marge, 160);
  assert.strictEqual(r.ca, 350);
  assert.strictEqual(r.nbArticles, 3);
  assert.strictEqual(r.debut, D);
  assert.strictEqual(r.fin, F);
  assert.ok(Math.abs(r.taux - 160 / 350) < 1e-9);
});
t('valeurs : une nature déclarée « opération de caisse » sort la ligne du calcul', () => {
  const nat = [{ id: 1, site: SITE, article: 'EAU 50CL', nature: 'operation_caisse', declare_le: '2026-11-16', declare_par: 'test' }];
  const r = resume(LIGNES, nat);
  assert.strictEqual(r.etat, 'ok');
  assert.strictEqual(r.marge, 140);
  assert.strictEqual(r.ca, 300);
  assert.strictEqual(r.nbArticles, 2);
});
t('valeurs : libellé du moteur et absence d\'estimation sans marge', () => {
  const d = Mesure.margeDirectrice(LIGNES, []);
  assert.strictEqual(d.libelle, "Marge estimée au PMP Decenium, lignes commerciales, période de l'export");
  const sans = resume(LIGNES.map(l => Object.assign({}, l, { marge: null })), []);
  assert.strictEqual(sans.etat, 'absent');
});
t('valeurs : une ligne négative sans nature est signalée à qualifier, jamais exclue en silence', () => {
  const d = Mesure.margeDirectrice(LIGNES.concat([L('REMBOURSEMENT', -30, -10, -3)]), []);
  assert.strictEqual(d.anomalies_a_qualifier.length, 1);
  assert.strictEqual(d.anomalies_a_qualifier[0].article, 'REMBOURSEMENT');
  assert.strictEqual(d.marge, 150);
});
t('valeurs : la période affichée est la plus récente, et la carte écrit « € » et « marge du … au … »', () => {
  const vieux = LIGNES.map(l => Object.assign({}, l, { periode_debut: '2026-10-01', periode_fin: '2026-10-14', marge: 1 }));
  const r = resume(vieux.concat(LIGNES), []);
  assert.strictEqual(r.debut, D);
  assert.strictEqual(r.marge, 160);
  assert.ok(/nombre: fmtNb\(mi\.marge\) \+ ' €'/.test(page), 'le nombre porte l\'unité €');
  assert.ok(/unite: 'marge du ' \+ fmtDateCourte\(mi\.debut\) \+ ' au ' \+ fmtDateCourte\(mi\.fin\)/.test(page), 'l\'unité nomme la période');
  assert.ok(/total: "Marge de la période d'import · " \+ fmtPct\(mi\.taux\)/.test(page), 'le total nomme le taux');
});

setTimeout(() => { console.log(echecs ? '\n' + echecs + ' échec(s)' : '\nTout est vert'); }, 0);
