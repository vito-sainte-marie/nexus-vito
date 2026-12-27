// PULSE-03a (a) : registre canonique des modules (nexus-navigation.js).
// 1. Les vues dérivées (menu latéral, index de recherche, catalogue de raccourcis) égalent la production d'avant le lot, aux écarts nommés près.
// 2. « Explorer NEXUS » (HTML de l'accueil) reste écrit à la main : il est comparé au registre champ par champ.
// 3. Aucune seconde liste dans les fichiers consommateurs ; identifiants stables ; cohérence avec les gardes de page, écarts nommés.
const fs = require('fs'), path = require('path'), assert = require('assert');
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8');
const REF = JSON.parse(lire('test_navigation_reference_20261213.json'));   // figé : les listes de production avant PULSE-03a
const g = {}; new Function('window', lire('nexus-navigation.js'))(g); const N = g.NexusNavigation;
let n = 0; const ok = m => { n++; console.log('OK ' + m); };
const sansMots = (idx) => idx.map(({ mots, ...r }) => r); // PULSE-03a (b) : les mots-clés s'ajoutent, ils sont éprouvés dans test_recherche_universelle
const j = x => JSON.stringify(x);

// ---- 1. Équivalence des vues dérivées ----
// Écarts nommés (fiche PULSE-03a, acceptés par Guardian) : E2 le menu latéral gagne Centre d'Intelligence et Rayon ;
// E1 la recherche gagne Boîte de réception et Objectifs de la station. Rien d'autre ne change.
const attenduL1 = JSON.parse(j(REF.L1));
const ligne = (href) => { const m = N.parHref(href); return { label: m.libelle, module: m.id, href, emoji: m.emoji, desc: m.desc }; };
attenduL1.find(x => x.nom === 'Piloter').items.splice(3, 0, ligne('NEXUS-Centre-Intelligence-v1.html'));
attenduL1.find(x => x.nom === 'Performer').items.unshift(ligne('NEXUS-Rayon-v1.html'));
// E3 (PA-1b, Optima rangé dans Produits, décision du gérant 16/12) : Optima n'est PLUS dans le menu latéral (ni groupe ni rangMenu) ; l'entrée reste au registre pour les liens directs et les droits.
{ const m = N.parHref('NEXUS-Achats-v1.html');
  assert.ok(m && m.id === 'mod-achats' && m.libelle === 'Optima' && m.acces === 'gestion' && m.groupe === undefined && m.rangMenu === undefined, 'Optima : entrée au registre, sans groupe ni rang de menu'); }
// E4 (MODULES-RETRAIT, 17/12/2026, décision du gérant) : Centre d'Intelligence, Scanner NEXUS et Scanner Stock sont RETIRÉS (`retire: true`) : ils sortent du menu, de la recherche et des raccourcis.
// Leur entrée, leur id et leur page restent (adresse directe) ; l'instantané figé n'est pas modifié, l'écart est retiré ici et déclaré.
const RETIRES = ['NEXUS-Centre-Intelligence-v1.html', 'NEXUS-Scanner-v1.html', 'NEXUS-Scanner-Stock-v1.html'];
RETIRES.forEach(h => { const m = N.parHref(h); assert.ok(m && m.retire === true && m.id && m.href === h, h + ' : entrée gardée au registre, retire: true'); });
attenduL1.forEach(g => { g.items = g.items.filter(i => !RETIRES.includes(i.href)); });
// RAYON-RETRAIT (27/12/2026, décision du gérant) : Rayon est RETIRÉ à son tour (`retire: true`, même mécanisme). Son entrée, son id et sa page restent ; il sort du menu, de la recherche et des raccourcis.
// L'instantané figé n'est pas modifié : l'écart est posé ici, en toutes lettres, et déclaré.
RETIRES.push('NEXUS-Rayon-v1.html');
{ const m = N.parHref('NEXUS-Rayon-v1.html'); assert.ok(m && m.retire === true && m.retireLe === '2026-12-27' && m.id === 'mod-rayon', 'Rayon : entrée gardée au registre, retire: true'); }
attenduL1.forEach(g => { g.items = g.items.filter(i => i.href !== 'NEXUS-Rayon-v1.html'); });
// E5 (JOURNAL-REFONTE, 26/12/2026, décision du gérant) : la description du Journal devient « Ce qui s'est passé à la station ». L'instantané figé n'est pas modifié, l'écart est posé ici, en toutes lettres, et déclaré.
attenduL1.forEach(g => g.items.forEach(i => { if (i.href === 'NEXUS-Journal-v1.html') i.desc = 'Ce qui s\'est passé à la station'; }));
// CAPITAL-REFONTE (26/12/2026, fiche Q7, décision du gérant) : la description de Capital NEXUS devient « Valeur estimée de vos décisions validées » (plus de « générée »). Écart posé ici, en toutes lettres, et déclaré.
attenduL1.forEach(g => g.items.forEach(i => { if (i.href === 'NEXUS-Capital-v1.html') i.desc = 'Valeur estimée de vos décisions validées'; }));
assert.strictEqual(j(N.groupesMenu()), j(attenduL1)); ok('menu latéral : identique à la production, au seul écart E2 (Centre d\'Intelligence, Rayon) près ; Optima n\'y figure pas (E3)');
const attenduL3 = REF.L3.concat([
  { label: 'Boîte de réception', desc: N.parHref('NEXUS-Boite-Reception-v1.html').desc, href: 'NEXUS-Boite-Reception-v1.html', role: 'manager', forfait: 'professional' },
  { label: 'Objectifs de la station', desc: N.parHref('NEXUS-Objectifs-Station-v1.html').desc, href: 'NEXUS-Objectifs-Station-v1.html', role: 'manager' },
]);
attenduL3.splice(0, attenduL3.length, ...attenduL3.filter(i => !RETIRES.includes(i.href)));
// E5 (SUIVI-PAGES-MENU, 21/12/2026, décision du gérant) : « Pages consultées » entre à l'index (role 'gerant' : gérant du site ou créateur, jamais le manager) ; l'écart est déclaré ici, l'instantané figé n'est pas modifié.
attenduL3.splice(attenduL3.findIndex(i => i.href === 'NEXUS-Boite-Reception-v1.html'), 0, { label: 'Pages consultées', desc: 'Qui a ouvert NEXUS, et quand.', href: 'NEXUS-Pages-Consultees-v1.html', role: 'gerant' });
assert.strictEqual(j(sansMots(N.indexRecherche())), j(attenduL3)); ok('index de recherche : identique à la production, aux écarts E1 près (Boîte de réception, Objectifs)');
const attenduL4 = JSON.parse(j(REF.L4)); RETIRES.forEach(h => { delete attenduL4[h]; });
assert.strictEqual(j(N.catalogueRaccourcis()), j(attenduL4)); ok('catalogue de raccourcis : identique à la production (E13 : Tempo exige Professional, le catalogue ne le dit pas, non modifié)');

// ---- 2. « Explorer NEXUS » comparé au registre ----
const GROUPES_EXPLORER = { piloter: 'Piloter', performer: 'Performer', executer: 'Exécuter', equipe: 'Équipe', administrer: 'Administrer', aide: 'Aide', 'administrer-createur': 'Administrer' };
const ROLE_ACCES = { manager: 'gestion', all: 'tous', createur: 'createur' };
REF.L2.forEach(e => {
  const m = N.parHref(e.href); assert(m, 'Explorer : module absent du registre : ' + e.href);
  assert(m.explorer, e.href + ' : pas de champ explorer'); assert.strictEqual(m.explorer.groupe, e.grp, e.href + ' : groupe Explorer');
  assert.strictEqual(m.explorer.role, e.role, e.href + ' : rôle Explorer'); assert.strictEqual(!!m.brief, !!e.brief, e.href + ' : brief');
  assert.strictEqual(!!m.explorer.apercu, !!e.preview, e.href + ' : aperçu'); assert.strictEqual(e.t.trim(), m.libelle, e.href + ' : titre Explorer = libellé du registre');
  if (e.forfait) assert.strictEqual(m.forfait, e.forfait, e.href + ' : forfait Explorer');
});
assert.strictEqual(N.MODULES.filter(m => m.explorer).length, REF.L2.length); ok('Explorer NEXUS (HTML) : chaque entrée correspond au registre (groupe, rôle, brief, aperçu, titre, forfait) et inversement');
const app = lire('NEXUS-App-v1.html');
REF.L2.forEach(e => assert(app.includes('href="' + e.href + '"'), e.href + ' : absent du HTML de l\'accueil'));
ok('Explorer NEXUS : toutes les destinations sont toujours dans le HTML de l\'accueil');

// ---- 3. Pas de seconde liste ; identifiants ----
['nexus-desktop.js', 'nexus-recherche.js', 'nexus-raccourcis-catalogue.js'].forEach(f => {
  let s = lire(f); s = s.replace(/const NEXUS_SIDEBAR_REPLI = [\s\S]*?\n\] \}\];\n/, ''); /* repli minimal, voulu */ assert(!/href:\s*'NEXUS-/.test(s) && !/'NEXUS-[A-Za-z0-9-]+\.html':\s*\{/.test(s), f + ' : une liste de modules écrite à la main');
  assert(/NexusNavigation/.test(s), f + ' ne lit pas le registre');
});
ok('menu, recherche et raccourcis ne portent aucune liste de modules écrite à la main');
const ids = N.MODULES.map(m => m.id), hrefs = N.MODULES.map(m => m.href);
assert.strictEqual(new Set(ids).size, ids.length); assert.strictEqual(new Set(hrefs).size, hrefs.length); assert(ids.every(i => /^mod-[a-z0-9-]+$/.test(i)));
ok('identifiants mod-* uniques et stables, destinations uniques');
const ico = lire('nexus-icones.js'); const idsIcones = new Set([...ico.matchAll(/'(mod-[a-z0-9-]+)':\s*\{ libelle/g)].map(m => m[1]));
N.MODULES.filter(m => m.iconeV2).forEach(m => assert(idsIcones.has(m.id), m.id + ' : iconeV2 sans entrée dans nexus-icones.js'));
const SANS_ASSETS = ['mod-objectifs-station'];   // défaut connu (liste des icônes à produire sur #409), rendu en puce
N.MODULES.filter(m => m.iconeV2 && !SANS_ASSETS.includes(m.id)).forEach(m => assert(fs.existsSync(path.join(D, 'assets/icones/v2', m.id)), m.id + ' : dossier d\'assets absent'));
ok('chaque identifiant à icône v2 a son dossier d\'assets, sauf l\'exception nommée (mod-objectifs-station)');
N.MODULES.forEach(m => assert(fs.existsSync(path.join(D, m.href)), m.href + ' : page absente')); ok('chaque destination du registre existe');

// ---- cohérence avec les gardes de page : écarts nommés, à retirer quand ils sont résolus ----
const ECARTS = {
  'mod-dates-courtes-releve': 'gestion-sans-garde',              // ouverte au renfort et au caissier par la station (commentaire de l'index)
  'mod-aide': 'gestion-sans-garde,garde-pro-sans-forfait-registre', // Documentation : page commune
  'mod-fdj': 'gestion-sans-garde', 'mod-reception-carburant': 'gestion-sans-garde', 'mod-missions': 'gestion-sans-garde', 'mod-inventaire': 'gestion-sans-garde', // pages employé aussi (recherche : all)
};
const constate = {};
N.MODULES.forEach(m => {
  const h = lire(m.href), f = [];
  if (m.acces === 'gestion' && !/nexusRequireGestion/.test(h)) f.push('gestion-sans-garde');
  if (m.forfait === 'professional' && !/nexusRequireProfessional/.test(h)) f.push('pro-sans-garde');
  if (!m.forfait && /nexusRequireProfessional/.test(h)) f.push('garde-pro-sans-forfait-registre');
  if (m.brief && !/nexusRequireBriefNexus/.test(h)) f.push('brief-sans-garde');
  if (f.length) constate[m.id] = f.join(',');
});
const trie = o => j(Object.keys(o).sort().map(k => [k, o[k]]));
assert.strictEqual(trie(constate), trie(ECARTS), 'les écarts registre / gardes ont changé : ' + j(constate));
ok('cohérence avec les gardes de page : seuls les écarts nommés subsistent (' + Object.keys(ECARTS).length + ')');
// E9 : avertissement, sans toucher la liste documentaire
const pp = lire('nexus-forfait.js'); const manquantes = N.MODULES.filter(m => m.forfait === 'professional' && /nexusRequireProfessional/.test(lire(m.href)) && !pp.includes(m.href));
if (manquantes.length) console.log('AVERTISSEMENT E9 : gardées Professional dans la page mais absentes de PAGES_PROFESSIONAL : ' + manquantes.map(m => m.href).join(', '));

// ---- chargement : le menu charge le registre à la demande, repli minimal si illisible ----
const desk = lire('nexus-desktop.js');
assert(/nexusChargerScript\('nexus-navigation\.js'\)/.test(desk) && /NEXUS_SIDEBAR_REPLI/.test(desk) && /function nexusGroupesMenu\(\)/.test(desk));
assert(!REF_PAGES_SANS_REGISTRE().length, 'pages chargeant recherche ou raccourcis sans le registre : ' + REF_PAGES_SANS_REGISTRE());
function REF_PAGES_SANS_REGISTRE() { return fs.readdirSync(D).filter(f => /\.html$/.test(f)).filter(f => { const h = lire(f); const re = /<script([^>]*)src="(nexus-recherche|nexus-raccourcis-catalogue)\.js/; const m = re.exec(h); if (!m) return false; const r = /<script([^>]*)src="nexus-navigation\.js/.exec(h); return !r || r.index > m.index || (/\bdefer\b/.test(r[1]) !== /\bdefer\b/.test(m[1])); }); }
ok('menu : registre chargé à la demande, repli minimal ; pages à recherche ou raccourcis : registre avant le consommateur, même mode (défer ou synchrone)');

// ---- mutants ----
const src = lire('nexus-navigation.js');
const mutant = (nom, f, test) => { assert.notStrictEqual(f(src), src, 'mutation sans effet : ' + nom); const gm = {}; new Function('window', f(src))(gm); let rouge = false; try { test(gm.NexusNavigation); } catch (e) { rouge = true; } assert(rouge, 'mutant non tué : ' + nom); ok('mutant tué : ' + nom); };
mutant('un module perd son forfait', s => s.replace(/(href:'NEXUS-Journal-v1\.html',acces:'gestion',)forfait:'professional'/, '$1forfait:null'), M => assert.strictEqual(j(sansMots(M.indexRecherche())), j(attenduL3)));
mutant('l\'ordre du menu change', s => s.replace("'Piloter', 'Performer'", "'Performer', 'Piloter'"), M => assert.strictEqual(j(M.groupesMenu()), j(attenduL1)));
// RAYON-RETRAIT (27/12/2026) : le mutant visait le raccourci de Rayon (rang 7), désormais retiré donc sans effet ; il vise Produits (rang 3).
mutant('un raccourci disparaît', s => s.replace("raccourci:{rang:3,", "raccourciX:{rang:3,"), M => assert.strictEqual(j(M.catalogueRaccourcis()), j(attenduL4)));
console.log(n + ' épreuves OK');
