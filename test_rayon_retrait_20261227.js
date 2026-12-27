// RAYON-RETRAIT, lot 1 (27/12/2026, décision du gérant relayée par Guardian, commentaire 8129042428 de #409).
// Retrait RÉVERSIBLE de la page Rayon, même mécanisme que MODULES-RETRAIT du 17/12 (nexus-navigation.js `retire: true`, tuile `data-retire`,
// fiche de Documentation `retire:`). Règle 12.4 : aucun mécanisme nouveau. Règle 12.10 : chaque garde porte au moins un mutant.
//  R1  mod-rayon est retiré : absent du menu, de la recherche, des raccourcis ; entrée, id, href, droits et rang d'Explorer gardés ;
//  R2  l'intention « augmenter-ventes » ne cible plus mod-rayon ; rien d'autre ne bouge dans les intentions ;
//  R3  retirer le drapeau restitue exactement l'état d'avant ; les favoris enregistrés ne sont ni effacés ni réécrits ;
//  R4  la tuile de l'Accueil porte data-retire (masquée, non supprimée : la liste « Explorer » est comparée au registre dans les deux sens) ;
//  R5  la fiche de Documentation dit « Module retiré le 27/12/2026 » ;
//  R6  une visite directe de la page renvoie vers Produits avec le message de garde existant, AVANT toute lecture ; la page reste dans le dépôt ;
//  R7  nexus-rayon-moteur.js reste et le chapitre Commerce du Rapport l'utilise ; aucune migration ;
//  R8  inventaire des citations actives de la page : aucune nouvelle dépendance.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const j = x => JSON.stringify(x);
const mutantTue = (nom, f) => { let rouge = false; try { f(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };
const mutantTueA = async (nom, f) => { let rouge = false; try { await f(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };
function muter(src, ancre, rempl) { assert.ok(src.includes(ancre), 'ancre absente : ' + ancre); return src.split(ancre).join(rempl); }
function chargerNav(src) { const ctx = { console }; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(src, ctx); return ctx.NexusNavigation; }
function chargerFav(srcNav) { const ctx = { console }; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(srcNav, ctx); vm.runInContext(lire('nexus-favoris.js'), ctx); return { N: ctx.NexusNavigation, F: ctx.NexusFavoris }; }
const SRC_NAV = lire('nexus-navigation.js');
const N = chargerNav(SRC_NAV);
const HREF = 'NEXUS-Rayon-v1.html';

// ---------- R1. Registre ----------
function epreuveRegistre(Nav) {
  const m = Nav.parId('mod-rayon');
  assert.ok(m && m.retire === true && m.retireLe === '2026-12-27', 'retire: true et retireLe: 2026-12-27');
  assert.ok(m.href === HREF && m.acces === 'gestion' && m.forfait === null && m.libelle === 'Rayon' && m.groupe === 'Performer', 'entrée, href, droits et groupe gardés');
  assert.ok(m.explorer && m.explorer.groupe === 'performer' && m.explorer.apercu === true, 'rang d\'Explorer gardé (la liste de l\'Accueil est comparée au registre)');
  assert.ok(Nav.estRetire(m), 'estRetire');
  assert.ok(!Nav.groupesMenu().some(g => g.items.some(i => i.href === HREF)), 'absent du menu');
  assert.ok(!Nav.indexRecherche().some(i => i.href === HREF), 'absent de la recherche universelle');
  assert.ok(!(HREF in Nav.catalogueRaccourcis()), 'absent du catalogue de raccourcis');
}
epreuveRegistre(N); ok(true, 'mod-rayon : retire: true (27/12/2026), entrée gardée, absent du menu, de la recherche et des raccourcis');
ok(fs.existsSync(path.join(D, HREF)) && lire(HREF).length > 5000, 'la page NEXUS-Rayon-v1.html reste dans le dépôt, non supprimée');
mutantTue('mod-rayon sans drapeau', () => epreuveRegistre(chargerNav(muter(SRC_NAV, "{id:'mod-rayon',retire:true,retireLe:'2026-12-27',", "{id:'mod-rayon',"))));
mutantTue('date de retrait erronée', () => epreuveRegistre(chargerNav(muter(SRC_NAV, "retireLe:'2026-12-27',libelle:'Rayon'", "retireLe:'2026-12-17',libelle:'Rayon'"))));
mutantTue('mod-rayon reste dans le menu', () => epreuveRegistre(chargerNav(muter(SRC_NAV, 'MODULES.filter(m => !m.retire && m.groupe === nom)', 'MODULES.filter(m => m.groupe === nom)'))));
mutantTue('mod-rayon reste dans la recherche', () => epreuveRegistre(chargerNav(muter(SRC_NAV, 'MODULES.filter(m => !m.retire && m.recherche)', 'MODULES.filter(m => m.recherche)'))));
mutantTue('mod-rayon reste dans les raccourcis', () => epreuveRegistre(chargerNav(muter(SRC_NAV, 'MODULES.filter(m => !m.retire && m.raccourci)', 'MODULES.filter(m => m.raccourci)'))));
mutantTue('retrait destructif : l\'entrée disparaît du registre', () => epreuveRegistre(chargerNav(SRC_NAV.replace(/\s*\{id:'mod-rayon',[^\n]*\n/, '\n'))));
mutantTue('le droit d\'accès est modifié', () => epreuveRegistre(chargerNav(muter(SRC_NAV, "href:'NEXUS-Rayon-v1.html',acces:'gestion'", "href:'NEXUS-Rayon-v1.html',acces:'tous'"))));
ok(N.MODULES.filter(m => m.retire).map(m => m.id).sort().join() === 'mod-centre-intelligence,mod-rayon,mod-scanner,mod-scanner-stock', 'exactement quatre modules retirés : les trois du 17/12 et Rayon (aucun autre module touché)');

// ---------- R2. Intentions ----------
const ATTENDU_INTENTIONS = { 'augmenter-ventes': ['mod-scanner', 'mod-produits', 'mod-tempo', 'mod-campagnes'] };
function epreuveIntentions(Nav) {
  assert.ok(Nav.INTENTIONS.every(i => !i.cibles.includes('mod-rayon')), 'aucune intention ne cible mod-rayon');
  Object.keys(ATTENDU_INTENTIONS).forEach(id => assert.strictEqual(j(Nav.INTENTIONS.find(i => i.id === id).cibles), j(ATTENDU_INTENTIONS[id]), id + ' : les autres cibles restent, dans le même ordre'));
  assert.ok(Nav.INTENTIONS.every(i => i.cibles.every(c => Nav.parId(c))), 'chaque cible d\'intention existe au registre');
}
epreuveIntentions(N); ok(true, 'intention augmenter-ventes : mod-rayon retiré des cibles, les quatre autres cibles gardées dans l\'ordre ; aucune intention ne le cible');
mutantTue('augmenter-ventes cible encore mod-rayon', () => epreuveIntentions(chargerNav(muter(SRC_NAV, "cibles: ['mod-scanner', 'mod-produits'", "cibles: ['mod-scanner', 'mod-rayon', 'mod-produits'"))));
mutantTue('une cible voisine est perdue avec Rayon', () => epreuveIntentions(chargerNav(muter(SRC_NAV, "cibles: ['mod-scanner', 'mod-produits', 'mod-tempo', 'mod-campagnes']", "cibles: ['mod-scanner', 'mod-produits', 'mod-tempo']"))));

// ---------- R3. Retour arrière et favoris ----------
const SANS_DRAPEAU = SRC_NAV.replace("{id:'mod-rayon',retire:true,retireLe:'2026-12-27',", "{id:'mod-rayon',");
ok(SANS_DRAPEAU !== SRC_NAV, 'le drapeau de Rayon est une seule insertion, retirable');
{ const A = chargerNav(SANS_DRAPEAU);
  ok(A.groupesMenu().some(g => g.items.some(i => i.href === HREF)) && A.indexRecherche().some(i => i.href === HREF) && HREF in A.catalogueRaccourcis(), 'sans le drapeau : Rayon revient au menu, à la recherche et aux raccourcis');
  const sansRayon = (liste, cle) => liste.filter(x => cle(x) !== HREF);
  ok(j(N.groupesMenu()) === j(A.groupesMenu().map(g => ({ ...g, items: sansRayon(g.items, i => i.href) })).filter(g => g.items.length)), 'sans le drapeau, le menu est exactement le menu actuel plus Rayon (même ordre, mêmes champs)');
  ok(j(N.indexRecherche()) === j(sansRayon(A.indexRecherche(), i => i.href)), 'sans le drapeau, l\'index est exactement l\'index actuel plus Rayon');
  ok(j(N.catalogueRaccourcis()) === j(Object.fromEntries(Object.entries(A.catalogueRaccourcis()).filter(([h]) => h !== HREF))), 'sans le drapeau, le catalogue est exactement le catalogue actuel plus Rayon');
  // Les favoris enregistrés ne sont ni effacés ni réécrits.
  const { N: NN, F } = chargerFav(SRC_NAV);
  const brut = ['mod-brief', 'mod-rayon', 'mod-capital'];
  const r = F.normaliser(brut, NN, false);
  ok(j(r.ids) === j(['mod-brief', 'mod-capital']) && j(r.conserves) === j(['mod-rayon']) && r.ignores === 0, 'favori Rayon : non affiché, non ignoré, conservé');
  ok(j(F.fusionner(brut, r.ids, r.conserves)) === j(brut), 'enregistrer sans rien changer réécrit EXACTEMENT la liste d\'origine (Rayon garde son rang)');
  const R = chargerFav(SANS_DRAPEAU); ok(j(R.F.normaliser(brut, R.N, false).ids) === j(brut), 'drapeau retiré : le favori Rayon revient à son rang'); }

// ---------- R4. Tuile de l'Accueil ----------
const APP = lire('NEXUS-App-v1.html');
const TUILE = /<a class="nav-item"[^>]*data-retire="mod-rayon"[^>]*href="NEXUS-Rayon-v1\.html"[^>]*>/;
ok(TUILE.test(APP), 'Accueil : la tuile Rayon porte data-retire="mod-rayon" (masquée au chargement, non supprimée)');
ok(/masquerRetires\(document\)/.test(APP), 'Accueil : masquerRetires est appelé au chargement');
{ const el = (id) => ({ id, hidden: false, set: [], attrs: {}, getAttribute() { return id; }, setAttribute(k, v) { this.attrs[k] = v; }, style: null });
  const elRayon = el('mod-rayon'); elRayon.style = { setProperty: (k, v, p) => elRayon.set.push([k, v, p]) };
  const produits = el('mod-produits'); produits.style = { setProperty() { throw new Error('module non retiré touché'); } };
  const racine = { querySelectorAll: () => [elRayon, produits] };
  ok(N.masquerRetires(racine) === 1 && elRayon.hidden === true && elRayon.set.some(([k, v]) => k === 'display' && v === 'none') && elRayon.attrs['aria-hidden'] === 'true', 'masquerRetires cache la tuile Rayon (display none, aria-hidden) et ne touche à aucun module non retiré');
  const A = chargerNav(SANS_DRAPEAU); const e2 = el('mod-rayon'); e2.style = { setProperty() { throw new Error('masquée sans drapeau'); } };
  ok(A.masquerRetires({ querySelectorAll: () => [e2] }) === 0 && e2.hidden === false, 'sans le drapeau, la tuile Rayon n\'est plus masquée (retour arrière)'); }
mutantTue('la tuile Rayon n\'est plus marquée', () => assert.ok(TUILE.test(APP.replace('data-retire="mod-rayon" ', ''))));
mutantTue('la tuile Rayon est supprimée au lieu d\'être masquée (la liste Explorer perd une entrée)', () => assert.ok(TUILE.test(APP.replace(/<a class="nav-item"[^>]*data-retire="mod-rayon"[\s\S]*?<\/a>/, ''))));
mutantTue('masquerRetires ne masque plus', () => { const M = chargerNav(muter(SRC_NAV, "el.hidden = true; el.style.setProperty('display', 'none', 'important');", "")); const e = { hidden: false, style: { setProperty() {} }, getAttribute: () => 'mod-rayon', setAttribute() {} }; M.masquerRetires({ querySelectorAll: () => [e] }); assert.ok(e.hidden === true); });

// ---------- R5. Documentation ----------
const DOC = lire('NEXUS-Documentation-v1.html');
const FICHE = /id: 'rayon', module: 'mod-rayon', groupe: 'performer', retire: 'Module retiré le 27\/12\/2026\. La page renvoie vers Produits ; aucune donnée n\\'est supprimée\.', icone:/;
ok(FICHE.test(DOC), 'Documentation : la fiche Rayon porte « Module retiré le 27/12/2026 », sans dire que la page reste accessible');
ok(/\$\{m\.retire \?/.test(DOC), 'Documentation : la mention est affichée dans la fiche (mécanisme du 17/12)');
ok(!/retire:[^\n]*—/.test(DOC.slice(DOC.indexOf("id: 'rayon'"), DOC.indexOf("id: 'rayon'") + 400)), 'Documentation : pas de tiret cadratin dans la mention');
{ const i = DOC.indexOf("id: 'rayon'"); const seg = DOC.slice(i, DOC.indexOf('\n    },', i)); ok(/module: 'mod-rayon'/.test(seg) && /Comprenez la performance d'une famille/.test(seg), 'Documentation : le contenu de la fiche n\'est pas réécrit (seule la mention s\'ajoute)'); }
mutantTue('la fiche Rayon ne dit plus « retiré »', () => assert.ok(FICHE.test(DOC.replace("groupe: 'performer', retire: 'Module retiré le 27/12/2026.", "groupe: 'performer', retir: 'Module retiré le 27/12/2026."))));
mutantTue('la fiche annonce une page toujours accessible', () => assert.ok(FICHE.test(DOC.replace('La page renvoie vers Produits', 'La page reste accessible par son adresse'))));

// ---------- R6. Visite directe ----------
const PAGE = lire(HREF);
const SCRIPT = (src) => { const m = /<script>\n([\s\S]*?)<\/script>\s*<\/body>/.exec(src); assert.ok(m, 'script inline introuvable'); return m[1]; };
process.on('unhandledRejection', () => {});
async function visite(o) {
  o = Object.assign({ page: PAGE, nav: SRC_NAV, gestion: true, employee: { id: 'u1', site_id: 'site-fictif', role: 'manager' } }, o);
  const appels = { replace: [], from: [], gestion: 0 };
  const corps = { innerHTML: '' };
  const ctx = {
    console: { log() {}, error() {}, warn() {} }, Promise, Math, JSON, String, Number, Object, Array, Set, Map, Date, Intl, setTimeout, parseInt, parseFloat, isNaN,
    document: { body: corps, getElementById: () => ({ innerHTML: '', addEventListener() {}, style: {}, classList: { add() {}, remove() {} } }), querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }) },
    location: { replace: u => appels.replace.push(u) },
    nexusClient: { from: t => { appels.from.push(t); throw new Error('lecture : ' + t); } },
    nexusRequireAuth: () => Promise.resolve(o.employee),
    nexusRequireGestion: () => { appels.gestion++; return o.gestion; },
    NexusCibleMarge: { charger: () => { appels.from.push('cible'); return Promise.reject(new Error('lecture')); } },
    NexusRayonMoteur: {}, NexusPeriodes: {}, NexusVocabulaire: {},
  };
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(o.nav, ctx);   // charge NexusNavigation comme la balise <script src="nexus-navigation.js"> avant le script de la page
  if (o.sansNav) delete ctx.NexusNavigation;
  vm.runInContext(SCRIPT(o.page), ctx);
  for (let i = 0; i < 20; i++) await new Promise(r => setImmediate(r));
  return appels;
}
(async () => {
  const CIBLE = 'NEXUS-Produits-v1.html?garde=gestion';
  async function epreuveVisite(opts) {
    const a = await visite(opts);
    assert.deepStrictEqual(a.replace, [CIBLE], 'renvoi unique vers Produits avec le paramètre de garde existant');
    assert.strictEqual(a.from.length, 0, 'aucune lecture avant le renvoi');
    assert.strictEqual(a.gestion, 0, 'le renvoi précède même la garde de gestion (aucun écran de Rayon n\'est monté)');
  }
  await epreuveVisite({}); ok(true, 'visite directe de Rayon : renvoi vers Produits?garde=gestion, avant toute lecture et avant tout dessin');
  await epreuveVisite({ employee: { id: 'u2', site_id: 'site-fictif', role: 'gerant' } }); ok(true, 'même renvoi pour un gérant');
  // Produits affiche bien le message de garde existant (même mécanisme que le renvoi des employés).
  const AUTH = lire('nexus-auth.js'), PRODUITS = lire('NEXUS-Produits-v1.html');
  ok(/u\.searchParams\.get\('garde'\) !== 'gestion'/.test(AUTH) && /Cet écran est réservé à la gestion/.test(AUTH) && /document\.addEventListener\('DOMContentLoaded', nexusAfficherMessageGarde\)/.test(AUTH), 'nexus-auth.js : le message de garde (?garde=gestion) est posé sur toute page qui charge nexus-auth.js');
  ok(/<script[^>]*src="nexus-auth\.js/.test(PRODUITS) && fs.existsSync(path.join(D, 'NEXUS-Produits-v1.html')), 'Produits existe et charge nexus-auth.js : le message s\'y affiche');
  ok(/<script src="nexus-navigation\.js\?v=[^"]+"><\/script>/.test(PAGE) && PAGE.indexOf('nexus-navigation.js') < PAGE.indexOf('<script>\n'), 'la page charge nexus-navigation.js avant son script (le renvoi lit le registre, aucune liste de plus)');
  ok(!/RAYON_RETIRE|pagesRetirees|const RETIRES =/.test(PAGE), 'aucun second drapeau dans la page : le registre est la seule source (règle 12.4)');
  // Retour arrière : sans le drapeau, la page redémarre (garde de gestion, lectures) et ne renvoie plus.
  { const a = await visite({ nav: SANS_DRAPEAU }); ok(a.replace.length === 0 && a.gestion === 1 && a.from.length >= 1, 'sans le drapeau : aucun renvoi, la garde de gestion et les lectures reprennent (retour arrière exact)'); }
  // Garde de gestion : un employé reste renvoyé comme avant (le renvoi du retrait ne change pas son message).
  { const a = await visite({ nav: SANS_DRAPEAU, gestion: false }); ok(a.replace.length === 0 && a.from.length === 0, 'sans le drapeau, un non-gestionnaire est refusé comme avant, sans lecture'); }
  await mutantTueA('le renvoi est retiré de la page', () => epreuveVisite({ page: muter(PAGE, "window.location.replace('NEXUS-Produits-v1.html?garde=gestion'); return; }", "}") }));
  await mutantTueA('le renvoi pointe vers l\'Accueil', () => epreuveVisite({ page: muter(PAGE, "NEXUS-Produits-v1.html?garde=gestion", "NEXUS-App-v1.html?garde=gestion") }));
  await mutantTueA('le renvoi perd le paramètre de garde', () => epreuveVisite({ page: muter(PAGE, "NEXUS-Produits-v1.html?garde=gestion", "NEXUS-Produits-v1.html") }));
  await mutantTueA('le renvoi n\'arrête pas la page (return oublié)', () => epreuveVisite({ page: muter(PAGE, "?garde=gestion'); return; }", "?garde=gestion'); }") }));
  await mutantTueA('le renvoi passe après la garde de gestion et la lecture', () => epreuveVisite({ page: muter(muter(PAGE, "  if (window.NexusNavigation && NexusNavigation.estRetire(NexusNavigation.parId('mod-rayon'))) { window.location.replace('NEXUS-Produits-v1.html?garde=gestion'); return; }\n", ""), "  SITE_ACTUEL = employee.site_id;\n", "  SITE_ACTUEL = employee.site_id;\n  if (window.NexusNavigation && NexusNavigation.estRetire(NexusNavigation.parId('mod-rayon'))) { window.location.replace('NEXUS-Produits-v1.html?garde=gestion'); return; }\n") }));
  await mutantTueA('le renvoi ignore le registre (drapeau retiré du registre)', () => epreuveVisite({ nav: SANS_DRAPEAU }));
  await mutantTueA('le renvoi est écrit sans lire le registre (toujours renvoyé, retour arrière impossible)', async () => { const a = await visite({ nav: SANS_DRAPEAU, page: muter(PAGE, "if (window.NexusNavigation && NexusNavigation.estRetire(NexusNavigation.parId('mod-rayon')))", "if (true)") }); assert.ok(a.replace.length === 0); });

  // ---------- R7. Moteur gardé, utilisé par le Rapport ; aucune migration ----------
  function epreuveMoteur(lireF, existe) {
    assert.ok(existe('nexus-rayon-moteur.js') && lireF('nexus-rayon-moteur.js').length > 1000, 'nexus-rayon-moteur.js reste');
    assert.ok(/construireRayonsDepuisLignes/.test(lireF('nexus-rayon-moteur.js')), 'le moteur exporte toujours construireRayonsDepuisLignes');
    assert.ok(/<script[^>]*src="nexus-rayon-moteur\.js[^"]*"/.test(lireF('NEXUS-Rapport-v1.html')), 'NEXUS-Rapport-v1.html charge le moteur');
    assert.ok(/global\.NexusRayonMoteur\.construireRayonsDepuisLignes\(data,/.test(lireF('nexus-rapport-direction-donnees.js')), 'nexus-rapport-direction-donnees.js (chapitre Commerce) appelle le moteur');
    assert.ok(/<script[^>]*src="nexus-rapport-direction-donnees\.js/.test(lireF('NEXUS-Rapport-v1.html')), 'le Rapport charge bien le lecteur de données du chapitre Commerce');
  }
  epreuveMoteur(lire, f => fs.existsSync(path.join(D, f))); ok(true, 'nexus-rayon-moteur.js reste, chargé par NEXUS-Rapport-v1.html:29 et appelé par nexus-rapport-direction-donnees.js:53 (chapitre Commerce)');
  mutantTue('le moteur Rayon disparaît', () => epreuveMoteur(lire, f => f !== 'nexus-rayon-moteur.js' && fs.existsSync(path.join(D, f))));
  mutantTue('le Rapport ne charge plus le moteur', () => epreuveMoteur(f => f === 'NEXUS-Rapport-v1.html' ? lire(f).replace(/<script[^>]*nexus-rayon-moteur\.js[^>]*><\/script>/, '') : lire(f), f => fs.existsSync(path.join(D, f))));
  mutantTue('le chapitre Commerce n\'appelle plus le moteur', () => epreuveMoteur(f => f === 'nexus-rapport-direction-donnees.js' ? lire(f).replace('global.NexusRayonMoteur.construireRayonsDepuisLignes(data,', 'autre(data,') : lire(f), f => fs.existsSync(path.join(D, f))));
  ok(/<script src="nexus-rayon-moteur\.js/.test(PAGE), 'la page Rayon charge toujours son moteur (retour arrière entier)');
  // Aucune migration : le retrait ne touche ni table, ni droit, ni fonction.
  // Les migrations d'avant le retrait citent « rayon » pour d'autres raisons : seule compte une migration datée du jour du retrait ou après qui le nomme.
  const migrationsRayon = (noms, lireF) => noms.filter(f => f.slice(0, 8) >= '20261227').filter(f => /rayon/i.test(f) || /mod-rayon|NEXUS-Rayon-v1|retireLe/i.test(lireF(f)));
  const mig = fs.existsSync(path.join(D, 'supabase/migrations')) ? fs.readdirSync(path.join(D, 'supabase/migrations')).filter(f => f.endsWith('.sql')) : [];
  ok(mig.length > 0 && migrationsRayon(mig, f => lire('supabase/migrations/' + f)).length === 0, 'aucune migration ne cite le module Rayon ni son retrait (' + mig.length + ' migrations lues)');
  mutantTue('une migration de retrait est ajoutée', () => assert.ok(migrationsRayon(mig.concat('20261227120000_rayon_retrait.sql'), f => f.startsWith('20261227') ? '' : lire('supabase/migrations/' + f)).length === 0));

  // ---------- R8. Inventaire des citations actives de la page ----------
  // Une citation active = le nom de la page écrit entre guillemets (href, cible, constante), commentaires exclus. Inventaire constaté le 27/12/2026 :
  //  nexus-navigation.js (registre), NEXUS-App-v1.html (tuile masquée), NEXUS-Documentation-v1.html (fiche), NEXUS-Home-Concept-v1.html (maquette non branchée,
  //  dette nommée du 17/12 : atteignable par adresse seulement, son lien passe par le renvoi), nexus-auth.js (classement des pages par catégorie d'accès).
  const ATTENDUES = ['NEXUS-App-v1.html', 'NEXUS-Documentation-v1.html', 'NEXUS-Home-Concept-v1.html', 'nexus-auth.js', 'nexus-navigation.js'];
  const actif = src => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\=(])\/\/[^\n]*/g, '$1').replace(/<!--[\s\S]*?-->/g, '');
  const trouves = (fichiers, lireF) => fichiers.filter(f => /['"`]NEXUS-Rayon-v1\.html/.test(actif(lireF(f)))).sort();
  const fichiers = fs.readdirSync(D).filter(f => /^(NEXUS-.*\.html|nexus-.*\.js|index\.html|presentation\.html)$/.test(f));
  ok(j(trouves(fichiers, lire)) === j(ATTENDUES), 'citations actives de NEXUS-Rayon-v1.html : exactement ' + ATTENDUES.join(', ') + ' (aucune autre page, iframe ni location ne dépend de la page)');
  mutantTue('un nouveau lien vers Rayon apparaît dans le Journal', () => assert.strictEqual(j(trouves(fichiers, f => f === 'NEXUS-Journal-v1.html' ? lire(f) + '<a href="NEXUS-Rayon-v1.html">' : lire(f))), j(ATTENDUES)));
  mutantTue('une page construit l\'adresse de Rayon par morceaux (location)', () => assert.ok(!/NEXUS-Rayon-v1/.test(actif(lire('NEXUS-Journal-v1.html') + "location.href = 'NEXUS-Rayon-v1.html'"))));
  ok(!/iframe[^>]*Rayon/i.test(fichiers.map(lire).join('\n')), 'aucune iframe ne charge la page Rayon');
  ok(!/pagePardefaut|favoris?Defaut|FAVORIS_DEFAUT[^\n]*mod-rayon/.test(lire('nexus-favoris.js')) && !/mod-rayon/.test(lire('nexus-favoris.js')), 'aucun favori par défaut ne cite Rayon (nexus-favoris.js)');
  // Pages consultées : un module retiré n'est plus nommé (test_libelles_modules_retires_20261217) ; le lexique n'a plus de libellé pour Rayon.
  { const lex = lire('nexus-vocabulaire-pages-consultees.js'); const lexOk = src => !/'Rayon-v1'\s*:/.test(src);
    ok(lexOk(lex), 'nexus-vocabulaire-pages-consultees.js : plus de libellé « Rayon » (l\'identifiant s\'affiche tel quel, comme les trois modules du 17/12)');
    mutantTue('le lexique nomme encore Rayon', () => assert.ok(lexOk(lex.replace("'Radar-Manager-v1': 'Radar du Manager',", "'Radar-Manager-v1': 'Radar du Manager', 'Rayon-v1': 'Rayon',")))); }
  // Banc de fumée : la visite d'un manager renvoie vers Produits, qui ne charge pas le moteur ; l'exclusion est déclarée dans reference.json (constat du banc sur #733).
  { const ref = JSON.parse(lire('outils/banc-fumee/reference.json')); const exclusOk = r => (r.globauxExclus || []).some(e => e.page === HREF && e.global === 'NexusRayonMoteur' && /RAYON-RETRAIT/.test(e.note));
    ok(exclusOk(ref), 'reference.json : NexusRayonMoteur exclu pour NEXUS-Rayon-v1.html (renvoi vers Produits), note datée et nommée');
    ok(/<script[^>]*src="nexus-rayon-moteur\.js/.test(PAGE) && !/nexus-rayon-moteur\.js/.test(lire('NEXUS-Produits-v1.html')), 'l\'exclusion n\'est pas périmée : la page charge le moteur, la page d\'arrivée (Produits) ne le charge pas');
    ok((ref.pagesSession || []).includes(HREF), 'reference.json : la page reste dans pagesSession (sans session, la visite finit toujours à la connexion)');
    mutantTue('l\'exclusion du banc est retirée', () => assert.ok(exclusOk({ globauxExclus: ref.globauxExclus.filter(e => e.page !== HREF) }))); }
  console.log(n + ' épreuves OK');
})().catch(e => { console.error(e); process.exit(1); });
