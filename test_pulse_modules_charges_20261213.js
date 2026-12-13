'use strict';
// Recette du 13/12 (B1) : en Production, NEXUS-App-v1.html n'chargeait pas nexus-fdj-moteur.js, alors que chargerCandidatsFdj (Brief) l'appelle.
// Le résumé FDJ plantait, Pulse affichait « Données insuffisantes » pendant que Brief disait « À corriger ».
// Épreuve 1 : chaque module global appelé par les lectures que Pulse déclenche est chargé par la page (analyse des balises <script>).
// Épreuve 2 : le vrai chemin chargerCandidatsFdj, avec les scripts de la page, donne à Pulse le même état FDJ que Brief, « À corriger » compris.
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const lire = f => fs.readFileSync(f, 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };

const APP = lire('NEXUS-App-v1.html'), BRIEF = lire('NEXUS-Brief-v1.html');
const scriptsLocaux = html => [...html.matchAll(/<script[^>]*\ssrc="([^"?]+)(?:\?[^"]*)?"/g)].map(m => m[1]).filter(s => !/^https?:/.test(s));
const SRC_APP = scriptsLocaux(APP), SRC_BRIEF = scriptsLocaux(BRIEF);

// ---- Épreuve 1 : les modules appelés sont chargés ----
const OBJETS = { NexusBriefDonnees: 'nexus-brief-donnees.js', NexusAppDonnees: 'nexus-app-donnees.js', NexusConseillerDonnees: 'nexus-conseiller-donnees.js' };
function fonctions(src) {
  const out = {}; const re = /\n  (?:async )?function (\w+)\(/g; const pos = [];
  let m; while ((m = re.exec(src))) pos.push([m[1], m.index]);
  pos.forEach(([nom, i], k) => { out[nom] = src.slice(i, k + 1 < pos.length ? pos[k + 1][1] : src.length); });
  return out;
}
const FONCTIONS = {}; Object.entries(OBJETS).forEach(([o, f]) => { FONCTIONS[o] = fonctions(lire(f)); });
function racinesDeLaPage(html) {
  const r = []; Object.keys(OBJETS).forEach(o => { [...html.matchAll(new RegExp('\\b' + o + '\\.(\\w+)\\(', 'g'))].forEach(m => r.push([o, m[1]])); });
  return r;
}
function modulesRequis(racines) {
  const requis = new Map(), vus = new Set();
  const visiter = (objet, nom, via) => {
    const cle = objet + '.' + nom; if (vus.has(cle)) return; vus.add(cle);
    const corps = (FONCTIONS[objet] || {})[nom]; if (!corps) return;
    [...corps.matchAll(/\bglobal\.(Nexus\w+)\b/g)].forEach(m => { if (!requis.has(m[1])) requis.set(m[1], cle); });
    [...corps.matchAll(/\bglobal\.(Nexus\w+)\.(\w+)\(/g)].forEach(m => { if (FONCTIONS[m[1]]) visiter(m[1], m[2]); });
    [...corps.matchAll(/(?<![.\w])(\w+)\(/g)].forEach(m => { if (FONCTIONS[objet][m[1]] && m[1] !== nom) visiter(objet, m[1]); });
  };
  racines.forEach(([o, f]) => visiter(o, f));
  return requis;
}
function fournis(srcs) {
  const s = new Set(); srcs.forEach(f => { if (!fs.existsSync(f)) return; const t = lire(f);
    [...t.matchAll(/\b(?:global|window|globalThis)\.(Nexus\w+)\s*=/g)].forEach(m => s.add(m[1]));
    [...t.matchAll(/\b(?:const|let|var)\s+(Nexus\w+)\s*=/g)].forEach(m => s.add(m[1])); }); return s;
}
function manquants(srcs) {
  const requis = modulesRequis(racinesDeLaPage(APP)), f = fournis(srcs);
  return [...requis.keys()].filter(k => !f.has(k) && !/typeof global\.\s*/.test(k)).sort();
}
const racines = racinesDeLaPage(APP);
ok(racines.some(r => r[0] === 'NexusBriefDonnees' && r[1] === 'chargerCandidatsFdj'), 'la page appelle bien chargerCandidatsFdj (l\'épreuve regarde le bon chemin)');
const requis = modulesRequis(racines);
ok(requis.has('NexusFdjMoteur') && requis.get('NexusFdjMoteur').includes('chargerCandidatsFdj'), 'chargerCandidatsFdj requiert NexusFdjMoteur');
ok(manquants(SRC_APP).length === 0, 'chaque module global appelé par les lectures de Pulse est chargé par NEXUS-App-v1.html : manquants = [' + manquants(SRC_APP).join(', ') + ']');
ok(SRC_APP.includes('nexus-fdj-moteur.js') && SRC_APP.indexOf('nexus-fdj-moteur.js') < SRC_APP.indexOf('nexus-brief-donnees.js'), 'nexus-fdj-moteur.js est chargé par la page, avant nexus-brief-donnees.js');
const sansFdj = SRC_APP.filter(s => s !== 'nexus-fdj-moteur.js');
ok(manquants(sansFdj).includes('NexusFdjMoteur'), 'mutant « fdj-moteur absent » : détecté');
ok(manquants(SRC_APP.filter(s => s !== 'nexus-carburant-moteur.js')).includes('NexusCarburantMoteur'), 'mutant « carburant-moteur absent » : détecté (l\'analyse n\'est pas propre au FDJ)');
ok(SRC_BRIEF.includes('nexus-fdj-moteur.js'), 'Brief charge nexus-fdj-moteur.js (la référence)');

// ---- Épreuve 2 : Pulse égal Brief pour FDJ, par le vrai chemin de lecture ----
const J = '2026-12-14';
function bacASable(srcs) {
  const ctx = { console: { log() {}, error() {}, warn() {} }, Date, Math, JSON, Intl, Array, Object, Number, String, Promise, Map, Set, RegExp, Error };
  ctx.window = ctx; ctx.globalThis = ctx; ctx.global = ctx; vm.createContext(ctx);
  ctx.nexusAujourdhuiStation = async () => J;
  ctx.nexusDecalerJour = (j, k) => { const [a, m, d] = j.split('-').map(Number); return new Date(Date.UTC(a, m - 1, d + k)).toISOString().slice(0, 10); };
  const UTILES = ['nexus-site-requis.js', 'nexus-boussole-moteur.js', 'nexus-ecarts-moteur.js', 'nexus-fdj-moteur.js', 'nexus-carburant-moteur.js', 'nexus-conseiller.js', 'nexus-brief-donnees.js', 'nexus-secteurs-catalogue.js', 'nexus-secteurs-moteur.js'];
  srcs.filter(s => UTILES.includes(s)).forEach(f => vm.runInContext(lire(f), ctx, { filename: f }));
  vm.runInContext(lire('nexus-pulse-etats.js'), ctx, { filename: 'nexus-pulse-etats.js' });
  return ctx;
}
function client(tables) {
  const mk = rows => { const p = new Proxy(function () {}, { get: (t, k) => (k === 'then' ? res => res({ data: rows, error: null }) : () => p), apply: () => p }); return p; };
  return { from: t => mk(tables[t] || []) };
}
const jours = ecartsParJour => Array.from({ length: 14 }, (_, i) => ({ date: new Date(Date.UTC(2026, 11, 14 - i)).toISOString().slice(0, 10), ca_grattage: 1000, nb_ecarts_non_nuls: ecartsParJour(i), nb_quarts_controles: 2 }));
const TABLES = e => ({ fdj_games: [{ id: 'g1', nom: 'Jeu' }], view_fdj_daily_summary: jours(e), view_fdj_game_daily: [], fdj_locations: [{ id: 'l1', type: 'carnet' }], fdj_stock_movements: [] });
const ENTREES = fdjResume => ({ jourStation: J, carburants: null, facteurs: null, margePlusResultat: null, fdjResume, constatTempo: { detailOperations: 0, totalJours: 0, statutOperations: 'Sous contrôle', constatLitres: null }, controlesVerifyRestants: 0, nbCritiquesCaisse: 0, siteId: 'site-test' });
async function etatFdj(srcs, tables) {
  const ctx = bacASable(srcs);
  let resume = null;
  try { const r = await ctx.NexusBriefDonnees.chargerCandidatsFdj(client(tables), 'site-test'); resume = r ? r.resume : null; } catch (e) { resume = null; }   // même repli que la page : `.catch(() => null)`
  const act = ctx.NexusSecteursCatalogue.secteursActifsSite({ type_commerce: 'station-service', secteurs: null });
  const brief = ctx.NexusSecteursMoteur.construireSecteurs(act.secteurs, ENTREES(resume));
  const pulse = ctx.NexusPulseEtats.etatsPulse(brief, act.secteurs.map(s => s.id), { jourStation: J, equipeDetail: 'x' });
  return { resume, statutBrief: brief.find(s => s.id === 'fdj').statut, libellePulse: ctx.NexusPulseEtats.libelleStatut(pulse.find(x => x.cle === 'fdj').statut) };
}
(async () => {
  const corriger = await etatFdj(SRC_APP, TABLES(i => (i < 7 ? 1 : 0)));
  ok(corriger.resume && corriger.resume.nbEcarts === 7, 'chemin réel chargerCandidatsFdj avec les scripts de la page : résumé FDJ lu (7 écarts)');
  ok(corriger.statutBrief === 'À corriger' && corriger.libellePulse === 'À corriger', 'FDJ « À corriger » : Brief et Pulse disent le même mot (' + corriger.libellePulse + ')');
  const brief = await etatFdj(SRC_BRIEF, TABLES(i => (i < 7 ? 1 : 0)));
  ok(brief.libellePulse === corriger.libellePulse && brief.statutBrief === corriger.statutBrief, 'avec les scripts de Brief ou ceux de la page : même état FDJ');
  const sain = await etatFdj(SRC_APP, TABLES(() => 0));
  ok(sain.libellePulse === sain.statutBrief && sain.libellePulse !== 'Non mesuré', 'FDJ sans écart : Pulse égal Brief (' + sain.libellePulse + ')');
  const mut = await etatFdj(sansFdj, TABLES(i => (i < 7 ? 1 : 0)));
  ok(mut.resume === null && mut.libellePulse !== 'À corriger', 'mutant « fdj-moteur absent » : le résumé tombe à null et Pulse ne dit plus « À corriger » : détecté (' + mut.libellePulse + ')');
  console.log(n + ' épreuves OK');
})().catch(e => { console.error(e); process.exit(1); });
