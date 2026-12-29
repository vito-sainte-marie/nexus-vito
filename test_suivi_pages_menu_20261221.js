// SUIVI-PAGES-MENU (21/12/2026) : « Pages consultées » dans le groupe Administrer, visible du gérant du site et du créateur seulement.
// Règles : NEXUS-REFERENTIEL-CONCEPTION v1.3 (navigation, un seul registre, aucun bouton sans destination, aucun emoji) et Constitution (aucun droit élargi).
// Ce test garde l'AFFICHAGE ; la garde réelle reste la fonction suivi_pages_resume côté base (aucune lecture de base ici).
// Chaque règle a ses mutants : une copie modifiée de la source qui doit faire échouer l'épreuve.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
const SRC = { nav: lire('nexus-navigation.js'), rech: lire('nexus-recherche.js'), desk: lire('nexus-desktop.js') };
const PROFILS = {   // role = rôle fiche ; la page, la fonction et le menu lisent role === 'gerant' ou est_createur === true
  'gérant': { role: 'gerant', est_createur: false },
  'créateur': { role: 'manager', est_createur: true },
  'créateur gérant': { role: 'gerant', est_createur: true },
  'manager': { role: 'manager', est_createur: false },
  'employé': { role: 'employe', est_createur: false },
  'caissière': { role: 'caissiere', est_createur: false },
  'vacataire': { role: 'vacataire', est_createur: false },
  'sans fiche': null,
};
const VOIENT = ['gérant', 'créateur', 'créateur gérant'], NE_VOIENT_PAS = ['manager', 'employé', 'caissière', 'vacataire', 'sans fiche'];
const HREF = 'NEXUS-Pages-Consultees-v1.html';
function charger(S) {
  const ctx = { console }; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(S.nav, ctx); vm.runInContext(S.rech, ctx); return ctx;
}
// Le menu latéral : la fonction du fichier de bureau, extraite et jouée avec la fiche employé du menu.
function menuLateral(S, N, employe) {
  const m = /function nexusGroupesMenu\(\) \{[^\n]*\}\n/.exec(S.desk); assert.ok(m, 'nexusGroupesMenu');
  const ctx = { window: { NexusNavigation: N }, nexusEmployeMenu: employe, NEXUS_SIDEBAR_REPLI: [] }; vm.createContext(ctx);
  return vm.runInContext(m[0] + '\nnexusGroupesMenu();', ctx);
}
const hrefs = (groupes) => [].concat(...groupes.map((g) => g.items.map((i) => i.href)));
const ctxRecherche = (employe) => ({ employee: employe, estNiveauManager: true, forfaitProfessional: true, briefNexusInclus: true, pointageRequisManager: true, roleDuJour: null, pointageActif: true });

function epreuves(S) {
  const E = []; const ep = (n, f) => E.push([n, f]);
  ep('R1 entrée du registre : libellé, adresse, groupe Administrer juste après Rappels, description du lexique existant', () => {
    const { NexusNavigation: N } = charger(S); const m = N.parId('mod-pages-consultees'); assert.ok(m, 'entrée absente');
    assert.strictEqual(m.libelle, 'Pages consultées'); assert.strictEqual(m.href, HREF); assert.strictEqual(m.groupe, 'Administrer');
    const lex = {}; vm.runInNewContext(lire('nexus-vocabulaire-pages-consultees.js'), lex); lex.window = lex;
    assert.strictEqual(m.desc, 'Qui a ouvert NEXUS, et quand.'); assert.strictEqual(m.desc, vm.runInNewContext(lire('nexus-vocabulaire-pages-consultees.js') + ';NexusVocabPagesConsultees.sous', {}), 'description = lexique');
    assert.strictEqual(m.acces, 'gerant'); assert.strictEqual(m.recherche, 'gerant'); assert.ok(!m.explorer, 'aucune entrée Explorer'); assert.ok(!m.raccourci, 'aucun raccourci');
    const admin = N.groupesMenu(PROFILS['gérant']).find((g) => g.nom === 'Administrer').items.map((i) => i.href);
    assert.strictEqual(admin[admin.indexOf('NEXUS-Parametres-Rappels-v1.html') + 1], HREF, 'juste après Rappels');
    assert.ok(fs.existsSync(path.join(__dirname, HREF)), 'la page existe'); });
  ep('R2 icône : fichier existant du dépôt, aucun emoji, aucune tuile vide', () => {
    const { NexusNavigation: N } = charger(S); const m = N.parId('mod-pages-consultees');
    assert.ok(m.icon && fs.existsSync(path.join(__dirname, m.icon)), 'icône absente : ' + m.icon); assert.ok(!m.emoji); assert.strictEqual(m.iconeV2, true, 'icône du kit v2 (fournie par le gérant le 22/12)'); assert.strictEqual(m.icon, 'assets/icones/v2/mod-pages-consultees/mod-pages-consultees-24.png');
    assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(JSON.stringify(m))); });
  ep('M1 menu latéral (groupesMenu) : présent pour le gérant et le créateur, absent pour manager, employé, caissière, vacataire, sans fiche', () => {
    const { NexusNavigation: N } = charger(S);
    VOIENT.forEach((p) => assert.ok(hrefs(N.groupesMenu(PROFILS[p])).includes(HREF), p + ' doit voir l\'entrée'));
    NE_VOIENT_PAS.forEach((p) => assert.ok(!hrefs(N.groupesMenu(PROFILS[p])).includes(HREF), p + ' ne doit pas la voir'));
    assert.ok(!hrefs(N.groupesMenu()).includes(HREF), 'sans fiche passée : masquée par défaut'); });
  ep('M2 menu latéral du bureau et feuille « Menu » mobile : la fiche employé du menu est transmise au registre', () => {
    const { NexusNavigation: N } = charger(S);
    VOIENT.forEach((p) => assert.ok(hrefs(menuLateral(S, N, PROFILS[p])).includes(HREF), p));
    NE_VOIENT_PAS.forEach((p) => assert.ok(!hrefs(menuLateral(S, N, PROFILS[p])).includes(HREF), p));
    assert.ok(/N\.groupesMenu\(nexusEmployeMenu\)\.forEach\(g => \{/.test(S.desk), 'feuille Menu mobile : groupes filtrés par la fiche'); assert.ok(!/N\.groupesMenu\(\)\.forEach/.test(S.desk)); });
  ep('M3 recherche (entreeVisible), champ de Pulse et fenêtre ⌘K : présente pour le gérant et le créateur, absente pour les autres', () => {
    const c = charger(S), R = c.NexusRecherche; const p = R.PAGES_INDEX.find((x) => x.href === HREF); assert.ok(p, 'dans l\'index'); assert.strictEqual(p.role, 'gerant');
    VOIENT.forEach((q) => { assert.ok(R.entreeVisible(p, ctxRecherche(PROFILS[q])), q);
      const vis = R.PAGES_INDEX.filter((x) => R.entreeVisible(x, ctxRecherche(PROFILS[q]))); assert.ok(R.classerRecherche(vis, 'pages consultées', 5).some((x) => x.href === HREF), q + ' : trouvée en tapant'); });
    NE_VOIENT_PAS.forEach((q) => { assert.ok(!R.entreeVisible(p, ctxRecherche(PROFILS[q])), q);
      const vis = R.PAGES_INDEX.filter((x) => R.entreeVisible(x, ctxRecherche(PROFILS[q]))); assert.ok(!R.classerRecherche(vis, 'pages consultées', 10).some((x) => x.href === HREF), q + ' : jamais trouvée'); });
    assert.ok(!R.entreeVisible(p, { ...ctxRecherche(PROFILS['manager']), estNiveauManager: false }), 'hors niveau manager aussi'); });
  ep('M4 « Explorer NEXUS » et le groupe Administrer de l\'accueil (écrits à la main) ne portent pas l\'entrée : aucun accès nouveau pour le manager', () => {
    const app = lire('NEXUS-App-v1.html'); const i = app.indexOf('data-groupe="administrer"'); const j = app.indexOf('data-groupe="administrer-createur"');
    assert.ok(i > 0 && j > i); assert.ok(!app.slice(i, j).includes(HREF)); assert.ok(!/data-role="manager"[^>]*href="NEXUS-Pages-Consultees/.test(app));
    const { NexusNavigation: N } = charger(S); assert.ok(!N.MODULES.some((m) => m.explorer && m.href === HREF)); });
  ep('D1 aucun droit élargi : acces du registre ni « gestion » ni « tous » ; la page et la règle d\'affichage portent la même condition ; lien de Paramètres station inchangé', () => {
    const { NexusNavigation: N } = charger(S); const m = N.parId('mod-pages-consultees'); assert.ok(m.acces !== 'gestion' && m.acces !== 'tous');
    assert.ok(/employee\.role === 'gerant' \|\| employee\.est_createur === true/.test(lire(HREF)), 'garde de la page inchangée');
    assert.ok(/const estGerantOuCreateur = \(employee\) => !!employee && \(employee\.role === 'gerant' \|\| employee\.est_createur === true\);/.test(S.nav), 'même condition que la page');
    const ps = lire('NEXUS-Parametres-Station-v1.html'); assert.ok(ps.includes(HREF) && /lienParametres/.test(ps), 'lien de Paramètres station gardé');
    assert.ok(!/\bsupabase\b|nexusClient/.test(S.nav), 'le registre ne lit pas la base'); });
  ep('V1 ?v= : les trois scripts modifiés portent la nouvelle version sur toutes les pages qui les chargent', () => {
    const pages = fs.readdirSync(__dirname).filter((f) => /\.html$/.test(f)); let nb = 0; const parScript = { navigation: new Set(), recherche: new Set(), desktop: new Set() };
    // REV-0 (option B) : nexus-desktop.js change seul ; les quatre pages gelées gardent son ancien ?v= (aucune n'est modifiée), le test les exempte pour ce script seulement.
    const GELEES_DESKTOP = ['NEXUS-Inventaire-Manager-v1.html', 'NEXUS-Catalogue-Anomalies-v1.html', 'NEXUS-Dates-Courtes-v1.html', 'NEXUS-Dates-Courtes-Releve-v1.html'];
    pages.forEach((f) => { [...lire(f).matchAll(/<script[^>]*src="nexus-(navigation|recherche|desktop)\.js\?v=([^"]*)"/g)].forEach((m) => { nb++; if (m[1] === 'desktop' && GELEES_DESKTOP.indexOf(f) !== -1) return; parScript[m[1]].add(m[2]); }); });
    // Arbre source : une version par script. Arbre construit par la CI : la construction réécrit tous les ?v= avec l'identifiant de génération (une seule valeur, celle de nexus-build.js).
    Object.keys(parScript).forEach((k) => assert.strictEqual(parScript[k].size, 1, 'une seule version de nexus-' + k + '.js sur toutes les pages : ' + [...parScript[k]].join(',')));
    const ATTENDU = { navigation: '20261221-suivi-menu', recherche: '20261221-suivi-menu', desktop: '20261229-1200' };
    Object.keys(parScript).forEach((k) => { const v = [...parScript[k]][0]; assert.ok(v === ATTENDU[k] || lire('nexus-build.js').includes(v), 'version de nexus-' + k + '.js : ' + v); });
    assert.ok(nb >= 60, 'pages chargeant ces scripts : ' + nb); });
  return E;
}
function jouer(S) { const r = []; for (const [n, f] of epreuves(S)) { try { f(); } catch (e) { r.push(n.split(' ')[0] + ' :: ' + String(e.message).split('\n')[0].slice(0, 110)); } } return r; }

const echecs = []; const rouges = jouer(SRC); const nb = epreuves(SRC).length;
rouges.forEach((r) => { echecs.push('épreuve rouge : ' + r); console.log('ÉCHEC ' + r); });
let nMut = 0;
function mut(nom, cle, de, vers) {
  const S = Object.assign({}, SRC); if (S[cle].indexOf(de) < 0) { echecs.push('ancre absente : ' + nom); console.log('ÉCHEC ancre absente : ' + nom); return; }
  S[cle] = S[cle].replace(de, vers); nMut++;
  let r; try { r = jouer(S); } catch (e) { r = ['(exception)']; }
  if (!r.length) { echecs.push('mutant vivant : ' + nom); console.log('ÉCHEC mutant vivant : ' + nom); } else console.log('OK mutant tué : ' + nom + ' [' + r[0].slice(0, 40) + ']');
}
const ENTREE = "{id:'mod-pages-consultees',";
mut('entrée visible au manager', 'nav', "employee.role === 'gerant' || employee.est_createur === true);\n  const visiblePour", "employee.role === 'gerant' || employee.role === 'manager' || employee.est_createur === true);\n  const visiblePour");
mut('entrée visible à tous (filtre retiré du menu)', 'nav', '.filter(m => visiblePour(m, employee)).sort(', '.sort(');
mut('entrée absente pour le gérant', 'nav', "employee.role === 'gerant' ||", "employee.role === 'gerantX' ||");
mut('entrée absente pour le créateur', 'nav', "|| employee.est_createur === true);\n  const visiblePour", "|| false);\n  const visiblePour");
mut('mauvais href', 'nav', ENTREE + "libelle:'Pages consultées',desc:'Qui a ouvert NEXUS, et quand.',href:'NEXUS-Pages-Consultees-v1.html'", ENTREE + "libelle:'Pages consultées',desc:'Qui a ouvert NEXUS, et quand.',href:'NEXUS-Pages-Consultee-v1.html'");
mut('entrée hors du groupe Administrer', 'nav', "acces:'gerant',forfait:null,groupe:'Administrer'", "acces:'gerant',forfait:null,groupe:'Équipe'");
mut('entrée sans groupe (absente du menu)', 'nav', "acces:'gerant',forfait:null,groupe:'Administrer'", "acces:'gerant',forfait:null,groupe:null");
mut('entrée avant Rappels', 'nav', "iconeV2:true,rangMenu:38,recherche:'gerant'", "iconeV2:true,rangMenu:36.5,recherche:'gerant'");
mut('droit élargi : acces gestion', 'nav', "acces:'gerant',forfait:null,groupe:'Administrer',icon:'assets/icones/v2/mod-pages-consultees/mod-pages-consultees-24.png'", "acces:'gestion',forfait:null,groupe:'Administrer',icon:'assets/icones/v2/mod-pages-consultees/mod-pages-consultees-24.png'");
mut('libellé inventé', 'nav', "libelle:'Pages consultées',desc:'Qui a ouvert NEXUS, et quand.'", "libelle:'Pages vues',desc:'Qui a ouvert NEXUS, et quand.'");
mut('description inventée', 'nav', "desc:'Qui a ouvert NEXUS, et quand.',href:'NEXUS-Pages-Consultees-v1.html'", "desc:'Suivi des visites.',href:'NEXUS-Pages-Consultees-v1.html'");
mut('icône manquante', 'nav', "icon:'assets/icones/v2/mod-pages-consultees/mod-pages-consultees-24.png',iconeV2:true,rangMenu:38", "icon:'assets/icons/inexistante.png',iconeV2:true,rangMenu:38");
mut('emoji à la place de l\'icône', 'nav', "icon:'assets/icones/v2/mod-pages-consultees/mod-pages-consultees-24.png',iconeV2:true,rangMenu:38", "icon:null,emoji:'👁',iconeV2:true,rangMenu:38");
mut('une entrée Explorer ajoutée', 'nav', "iconeV2:true,rangMenu:38,recherche:'gerant',rangRecherche:49}", "iconeV2:true,rangMenu:38,recherche:'gerant',rangRecherche:49,explorer:{groupe:'administrer',role:'manager',rang:36}}");
mut('recherche visible au manager', 'rech', "root.NexusNavigation.estGerantOuCreateur(c.employee)", "(c.estNiveauManager)");
mut('recherche absente pour le gérant', 'rech', "if (p.role === 'gerant') return !!(root.NexusNavigation && root.NexusNavigation.estGerantOuCreateur(c.employee));", "if (p.role === 'gerant') return false;");
mut('recherche : entrée retirée de l\'index', 'nav', "recherche:'gerant',rangRecherche:49}", "}");
mut('menu latéral : fiche non transmise', 'desk', 'groupesMenu(nexusEmployeMenu) : NEXUS_SIDEBAR_REPLI', 'groupesMenu() : NEXUS_SIDEBAR_REPLI');
mut('feuille Menu mobile : fiche non transmise', 'desk', 'N.groupesMenu(nexusEmployeMenu).forEach(g => {', 'N.groupesMenu().forEach(g => {');
mut('menu : entrée montrée sans fiche', 'nav', 'const visiblePour = (m, employee) => !m || m.acces !== \'gerant\' || estGerantOuCreateur(employee);', 'const visiblePour = (m, employee) => true;');
{ // mutant d'arbre : une page garde l'ancienne version (jeu qui diffère : le test lit les pages, pas la source)
  const f = 'NEXUS-Tempo-v1.html', orig = lire(f); const meme = orig.replace(/nexus-navigation\.js\?v=[^"]*/, 'nexus-navigation.js?v=20261217-retrait');
  const ancien = fs.readFileSync; nMut++; let tue = false;
  fs.readFileSync = function (q, ...r) { return String(q).endsWith(f) ? meme : ancien.call(fs, q, ...r); };
  try { const r = jouer(SRC); tue = r.length > 0; } finally { fs.readFileSync = ancien; }
  if (!tue) { echecs.push('mutant vivant : page gardant l\'ancien ?v='); console.log('ÉCHEC mutant vivant : page ancien ?v='); } else console.log('OK mutant tué : page gardant l\'ancien ?v=');
}
console.log((echecs.length ? 'ÉCHEC ' : 'OK ') + nb + ' épreuves, ' + nMut + ' mutants');
if (echecs.length) { echecs.forEach((e) => console.log(' - ' + e)); process.exit(1); }
