// Lot TEMPO-V1-ERREURS (U3, guardian #409, 7396107807) : NEXUS-Tempo-v1.html levait deux erreurs de page, inscrites
// dans le banc de fumée (reference.json) : « fuseauStation is not defined » (renderSaisonnier lisait une variable
// locale de la fonction de chargement) et « Cannot set properties of null (setting 'value') » (un setTimeout lancé par
// renderComparateur visait des champs absents quand le rendu s'interrompait). Effet : « Analyse du rythme en cours… »
// ne se terminait jamais. On joue les fonctions de la page telle que servie ; chaque mutant doit rougir.
'use strict';
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const HTML = fs.readFileSync('NEXUS-Tempo-v1.html', 'utf8');
let n = 0; const ok = (nom, f) => { f(); n++; console.log('  ok —', nom); };

function fonction(src, nom) {
  const d = src.indexOf('  function ' + nom + '('); assert.ok(d >= 0, nom + ' introuvable');
  let i = src.indexOf('{', src.indexOf(')', d)), prof = 0, j = i;
  for (; j < src.length; j++) { const c = src[j]; if (c === '{') prof++; else if (c === '}') { prof--; if (!prof) break; } }
  return src.slice(d, j + 1);
}
const Tempo = (() => { const c = { window: {}, console: { log() {}, warn() {}, error() {} } }; c.global = c.window; vm.createContext(c); vm.runInContext(fs.readFileSync('nexus-tempo.js', 'utf8'), c); return c.NexusTempo || c.window.NexusTempo; })();

// Contexte de la page : seuls les assistants d'affichage et la valeur espionnée de NexusTempo.prochainsPonts.
function page(src, extra = {}) {
  const appels = [], minuteries = [];
  const ctx = Object.assign({ NexusTempo: Object.assign({}, Tempo, { prochainsPonts: (...a) => { appels.push(a); return []; } }),
    setTimeout: (f, ms) => { minuteries.push(ms); return 1; }, alert() {}, console }, extra);
  vm.createContext(ctx);
  vm.runInContext(['fmtEur', 'fmtPct', 'fmtDateCourt', 'renderSaisonnier', 'renderComparateur', 'brancherComparateur']
    .map(f => { try { return fonction(src, f); } catch (e) { return ''; } }).join('\n'), ctx);
  return { ctx, appels, minuteries };
}
const SAISON = { disponible: false, message: 'Pas encore assez de mois.' };
const DEBUTFIN = { comparaisonDisponible: false };
const VACANCES = { disponible: false, message: 'Vacances : pas de donnée.' };

ok('renderSaisonnier se termine sans « fuseauStation is not defined » et passe le fuseau reçu à prochainsPonts', () => {
  const { ctx, appels } = page(HTML);
  const html = ctx.renderSaisonnier(SAISON, DEBUTFIN, VACANCES, 'America/Martinique');
  assert.ok(typeof html === 'string' && html.includes('saison-'), 'rendu vide');
  assert.deepStrictEqual(appels.map(a => a[2]), ['America/Martinique']);
});
ok('mutant « fuseau lu hors de la fonction » : ReferenceError (épreuve rouge)', () => {
  const mut = HTML.replace('function renderSaisonnier(saisonnier, debutFinMois, analyseVacances, fuseauStation) {', 'function renderSaisonnier(saisonnier, debutFinMois, analyseVacances) {');
  assert.notStrictEqual(mut, HTML);
  const { ctx } = page(mut);
  assert.throws(() => ctx.renderSaisonnier(SAISON, DEBUTFIN, VACANCES, 'America/Martinique'), /fuseauStation is not defined/);
});
ok('l\'appel de renderSaisonnier transmet fuseauStation (déclaré dans le chargement, lu ici seulement par paramètre)', () => {
  assert.ok(/renderSaisonnier\(saisonnier, debutFinMois, analyseVacances, fuseauStation\)/.test(HTML));
});

ok('chaîne complète : fuseauStation (déclaré dans le chargement) atteint renderSaisonnier via renderTout', () => {
  assert.ok(/renderTout\(\{[^}]*\bfuseauStation\b[^}]*\}\);/.test(HTML), 'absent de l\'appel de renderTout');
  assert.ok(/function renderTout\(\{[^}]*\bfuseauStation\b[^}]*\}\)/.test(HTML), 'absent de la signature de renderTout');
});
ok('mutant « fuseauStation retiré de renderTout » : la chaîne rougit', () => {
  const mut = HTML.replace(/(function renderTout\(\{[^}]*?), fuseauStation( \}\))/, '$1$2');
  assert.notStrictEqual(mut, HTML);
  assert.ok(!/function renderTout\(\{[^}]*\bfuseauStation\b[^}]*\}\)/.test(mut));
});
ok('toute lecture de fuseauStation est dans une portée qui le déclare (chargement ou paramètre)', () => {
  // Les neuf occurrences (sept avant MULTISITE-B1, plus les deux de la météo) : la déclaration du chargement et son usage voisin, l'appel de renderTout, la signature de
  // renderTout, l'appel de renderSaisonnier, la signature de renderSaisonnier et sa lecture pour prochainsPonts.
  // Une huitième lecture (nouvelle fonction qui le lirait hors portée) fait rougir ce compte : il faut alors la vérifier.
  const lignes = HTML.split('\n').filter(l => /\bfuseauStation\b/.test(l)).map(l => l.trim().slice(0, 60));
  // ÉCART DÉCLARÉ (MULTISITE-B1, 18/12/2026) : la météo décide son motif (coordonnées, fuseau) sur fuseauStation : deux lectures de plus, dans la portée du chargement.
  assert.strictEqual(lignes.length, 9, lignes.join(' | '));
});
ok('renderComparateur ne programme aucun minuteur et rend les champs', () => {
  const { ctx, minuteries } = page(HTML);
  const html = ctx.renderComparateur();
  for (const id of ['compDebutA', 'compFinA', 'compDebutB', 'compFinB', 'compJour', 'btnComparer', 'compResultat']) assert.ok(html.includes('id="' + id + '"'), id);
  assert.deepStrictEqual(minuteries, []);
});
ok('brancherComparateur pose les dates et le bouton une fois le DOM présent', () => {
  const champs = {}; const el = id => champs[id] || (champs[id] = { value: '', style: {}, addEventListener(t, f) { this.ecoute = [t, f]; } });
  const { ctx } = page(HTML, { document: { getElementById: el } });
  ctx.brancherComparateur([]);
  assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(champs.compDebutA.value) && /^\d{4}-\d{2}-\d{2}$/.test(champs.compFinB.value));
  assert.strictEqual(champs.btnComparer.ecoute[0], 'click');
});
ok('brancherComparateur est appelé APRÈS l\'insertion du rendu (root.innerHTML)', () => {
  const i = HTML.indexOf('root.innerHTML = `'), j = HTML.indexOf('brancherComparateur(joursAgreges);', i);
  assert.ok(i > 0 && j > i, 'ordre');
});
ok('mutant « minuteur dans renderComparateur » : un minuteur est programmé (épreuve rouge)', () => {
  const mut = HTML.replace('  function renderComparateur() {', '  function renderComparateur() {\n    setTimeout(() => document.getElementById(\'compDebutA\').value = 1, 0);');
  assert.notStrictEqual(mut, HTML);
  const { ctx, minuteries } = page(mut); ctx.renderComparateur();
  assert.notDeepStrictEqual(minuteries, []);
});
ok('mutant « branchement avant l\'insertion » : l\'ordre rougit', () => {
  const mut = HTML.replace('    brancherComparateur(joursAgreges);\n', '').replace('    root.innerHTML = `', '    brancherComparateur(joursAgreges);\n    root.innerHTML = `');
  assert.notStrictEqual(mut, HTML);
  const i = mut.indexOf('root.innerHTML = `'), j = mut.indexOf('brancherComparateur(joursAgreges);', i);
  assert.ok(!(j > i), 'le mutant devrait être détecté');
});
ok('reference.json ne tolère plus ces deux erreurs pour Tempo v1', () => {
  const ref = JSON.parse(fs.readFileSync('outils/banc-fumee/reference.json', 'utf8'));
  const motifs = (ref.erreursConnues || []).filter(e => e.page === 'NEXUS-Tempo-v1.html').map(e => e.motif);
  assert.deepStrictEqual(motifs, []);
});
console.log(n + ' contrôles, 0 KO');
