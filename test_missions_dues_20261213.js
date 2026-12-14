// Lot 2 (décision du gérant du 13/12/2026) : les missions comptées par Brief et Pulse sont celles DUES aujourd'hui
// pour la station : obligatoires, rôle tenu aujourd'hui, fenêtre non close, pas encore faites. Une seule fonction.
'use strict';
const fs = require('fs');
const assert = require('assert');
const vm = require('vm');
let n = 0;
function ok(c, m) { assert.ok(c, m); n++; console.log('ok  ' + m); }
const lire = f => fs.readFileSync(f, 'utf8');
const SRC = lire('nexus-missions-dues.js');
const D = require('./nexus-missions-dues.js');

const M = (id, o) => Object.assign({ mission_id: id, actif: true, ponctuelle: false, disponibilite: 'obligatoire', role_required: ['caissiere'], time_window: null }, o || {});
const MAT = new Date(2026, 11, 13, 5, 30), APRES = new Date(2026, 11, 13, 14, 0);

// ---- Règle
ok(D.missionsDues([M('a')], ['caissiere'], APRES).length === 1, 'obligatoire, rôle tenu : due');
ok(D.missionsDues([M('a', { disponibilite: 'disponible' })], ['caissiere'], APRES).length === 0, 'disponible (recommandée) : jamais due');
ok(D.missionsDues([M('a', { disponibilite: 'conditionnelle' })], ['caissiere'], APRES).length === 0, 'conditionnelle : jamais due');
ok(D.missionsDues([M('a', { role_required: ['pompiste'] })], ['caissiere'], APRES).length === 0, 'rôle non tenu aujourd\'hui : non due');
ok(D.missionsDues([M('a', { role_required: ['pompiste', 'caissiere'] })], ['caissiere'], APRES).length === 1, 'un seul des rôles requis suffit');
ok(D.missionsDues([M('a', { role_required: null })], ['caissiere'], APRES).length === 0, 'role_required absent : non due');
ok(D.missionsDues([M('a', { ponctuelle: true })], ['caissiere'], APRES).length === 0 && D.missionsDues([M('a', { actif: false })], ['caissiere'], APRES).length === 0, 'ponctuelle ou inactive : non due');
ok(D.missionsDues([M('a', { time_window: 'avant-06:00' })], ['caissiere'], APRES).length === 0, 'fenêtre close : non due');
ok(D.missionsDues([M('a', { time_window: 'avant-06:00' })], ['caissiere'], MAT).length === 1, 'fenêtre ouverte : due');
ok(D.missionsDues([M('a', { time_window: 'n importe quoi' })], ['caissiere'], APRES).length === 1 && D.missionsDues([M('a', { time_window: null })], ['caissiere'], APRES).length === 1, 'fenêtre nulle ou mal formée : visible (règle de la page)');

// ---- Restantes
const CAT = [M('a'), M('b'), M('c', { disponibilite: 'disponible' }), M('d', { role_required: ['pompiste'] })];
ok(D.missionsDuesRestantes(CAT, ['caissiere'], [], APRES) === 2, 'dues = a et b');
ok(D.missionsDuesRestantes(CAT, ['caissiere'], ['a'], APRES) === 1, 'une complétion du jour est retranchée');
ok(D.missionsDuesRestantes(CAT, ['caissiere'], ['c', 'd', 'zzz'], APRES) === 2, 'une complétion d\'une mission non due ne retranche rien');
ok(D.missionsDuesRestantes(CAT, [], [], APRES) === 0, 'aucun quart aujourd\'hui, lecture réussie : 0');
ok(D.missionsDuesRestantes(CAT, null, [], APRES) === null && D.missionsDuesRestantes(null, ['caissiere'], [], APRES) === null && D.missionsDuesRestantes(CAT, ['caissiere'], null, APRES) === null, 'lecture échouée (rôles, catalogue ou complétions) : null, « non mesuré »');

// ---- Une seule voix : Brief et Pulse appellent la même fonction, qui appelle le module
const BRIEF = lire('NEXUS-Brief-v1.html'), APP = lire('NEXUS-App-v1.html'), DON = lire('nexus-brief-donnees.js');
ok(/NexusBriefDonnees\.chargerMissionsRestantes\(nexusClient, SITE_ACTUEL\)/.test(BRIEF), 'Brief appelle NexusBriefDonnees.chargerMissionsRestantes');
ok(/NexusBriefDonnees\.chargerMissionsRestantes\(nexusClient, SITE_HOME\)/.test(APP), 'Pulse (accueil) appelle la même fonction');
ok(/Dues\.missionsDuesRestantes\(/.test(DON) && /global\.nexusRolesTenusDuJour\(siteId\)/.test(DON), 'la fonction partagée applique la règle du module et lit les rôles tenus');
ok(!/from\('mission_catalog'\)[^;]*count: 'exact'/.test(DON), 'plus de comptage brut du catalogue (tous rôles, toutes disponibilités)');
const compte = (s, re) => (s.match(re) || []).length;
ok(compte(BRIEF, /chargerMissionsRestantes/g) === 1 && compte(APP, /NexusBriefDonnees\.chargerMissionsRestantes/g) === 1, 'aucun autre calcul de missions restantes dans les deux pages');
ok(/nexus-missions-dues\.js\?v=/.test(BRIEF) && /nexus-missions-dues\.js\?v=/.test(APP), 'Brief et Pulse chargent le module');

// ---- La page Missions n'a plus sa propre copie de la fenêtre
const MIS = lire('NEXUS-Missions-v1.html');
ok(/NexusMissionsDues\.missionDansSaFenetreHoraire\(m, maintenant\)/.test(MIS) && !/avant-\(\\d\{2\}\)/.test(MIS), 'la page appelle le module : plus de copie de l\'expression de fenêtre');
ok(/<script src="nexus-missions-dues\.js\?v=/.test(MIS), 'la page charge le module (synchrone, avant son script)');
// Égalité avec l'ancienne fonction de la page, sur des cas
const ANCIENNE = (m, maintenant) => { if (!m.time_window) return true; const x = /^avant-(\d{2}):(\d{2})$/.exec(m.time_window); if (!x) return true; const l = new Date(maintenant); l.setHours(Number(x[1]), Number(x[2]), 0, 0); return maintenant < l; };
const cas = [null, 'avant-06:00', 'avant-14:00', 'avant-6:00', 'xx'].flatMap(w => [MAT, APRES, new Date(2026, 11, 13, 6, 0)].map(t => [w, t]));
ok(cas.every(([w, t]) => D.missionDansSaFenetreHoraire({ time_window: w }, t) === ANCIENNE({ time_window: w }, t)), 'la fenêtre du module égale l\'ancienne fonction de la page sur ' + cas.length + ' cas');

// ---- Primitive des rôles tenus : lecture d'équipe, bornée au site, sans filtre employé
const AUTH = lire('nexus-auth.js');
const prim = /async function nexusRolesTenusDuJour[\s\S]*?\n}\n/.exec(AUTH);
ok(!!prim && /\.eq\('site_id', siteId\)/.test(prim[0]) && !/employee_id'/.test(prim[0].replace(/select\('role, heure_debut'\)/, '')) && !/\.update\(|\.insert\(/.test(prim[0]), 'primitive : bornée au site, sans filtre employé, sans écriture');
ok(/return \{ erreur: true \}/.test(prim[0]), 'primitive : erreur explicite, jamais une liste vide');
// Exécution
async function lance(data, error, jourOK) {
  const ctx = { Date, Set, Array, console: { error() {} } };
  ctx.nexusFuseauSite = async () => 'America/Martinique';
  ctx.nexusJourDansFuseau = (i, f) => { const d = new Date(i); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0'); };
  ctx.nexusClient = { from: () => ({ select: () => ({ eq: () => ({ gte: () => ({ limit: async () => ({ data, error }) }) }) }) }) };
  vm.createContext(ctx); vm.runInContext(prim[0] + ';this.f = nexusRolesTenusDuJour;', ctx);
  return ctx.f('vito-sainte-marie');
}
(async () => {
  const auj = new Date().toISOString(), hier = new Date(Date.now() - 30 * 3600 * 1000).toISOString();
  const r = await lance([{ role: 'caissiere', heure_debut: auj }, { role: 'pompiste', heure_debut: hier }, { role: 'caissiere', heure_debut: auj }, { role: null, heure_debut: auj }], null);
  ok(r.roles.length === 1 && r.roles[0] === 'caissiere', 'primitive : seuls les rôles des quarts du jour, dédoublonnés (le quart d\'hier est ignoré)');
  ok((await lance([], null)).roles.length === 0, 'primitive : aucun quart aujourd\'hui = liste vide, lecture réussie');
  ok((await lance(null, { message: 'x' })).erreur === true, 'primitive : lecture échouée = erreur');

  // ---- Mutants
  const mutants = [
    ['disponibles comptées', s => s.replace("m.disponibilite === 'obligatoire'", "m.disponibilite !== 'conditionnelle'"), 'missionsDues'],
    ['rôle ignoré', s => s.replace(/&& Array\.isArray\(m\.role_required\)[^\n]*\n/, '\n'), 'missionsDues'],
    ['fenêtre ignorée', s => s.replace('&& missionDansSaFenetreHoraire(m, maintenant)', ''), 'missionsDues'],
  ];
  mutants.forEach(([nom, f]) => {
    const m = f(SRC); assert.notStrictEqual(m, SRC, 'mutant inopérant : ' + nom);
    const ctx = { globalThis: {}, module: { exports: {} } }; vm.createContext(ctx); vm.runInContext(m, ctx);
    const A = ctx.globalThis.NexusMissionsDues || ctx.NexusMissionsDues || ctx.module.exports;
    const cat = [M('a'), M('c', { disponibilite: 'disponible' }), M('d', { role_required: ['pompiste'] }), M('e', { time_window: 'avant-06:00' })];
    const attendu = D.missionsDuesRestantes(cat, ['caissiere'], [], APRES);
    ok(A.missionsDuesRestantes(cat, ['caissiere'], [], APRES) !== attendu, 'mutant « ' + nom + ' » : détecté');
  });
  const retranche = SRC.replace('.filter(function (m) { return !faites.has(m.mission_id); })', '');
  const ctx2 = { globalThis: {}, module: { exports: {} } }; vm.createContext(ctx2); vm.runInContext(retranche, ctx2);
  ok(ctx2.module.exports.missionsDuesRestantes([M('a')], ['caissiere'], ['a'], APRES) !== D.missionsDuesRestantes([M('a')], ['caissiere'], ['a'], APRES), 'mutant « complétions non retranchées » : détecté');
  console.log(n + ' épreuves');
})().catch(e => { console.error(e); process.exit(1); });
