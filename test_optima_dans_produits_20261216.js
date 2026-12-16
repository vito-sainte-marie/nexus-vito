// PA-1b : Optima se range dans Produits (décision du gérant, 16/12/2026 ; référentiel v1.3 : sous-page, identité compacte du canevas A).
// Une tuile « Optima » dans la grille des vues de Produits (simple lien, aucun script d'Optima chargé), visible au gérant et au créateur seulement ;
// Optima n'est plus dans le menu principal mais sa route reste au registre ; la page garde « NEXUS · Produits » et un retour vers Produits (même composant .retour que les autres sous-pages).
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const L = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const S = { prod: L('NEXUS-Produits-v1.html'), achats: L('NEXUS-Achats-v1.html'), nav: L('nexus-navigation.js'), auth: L('nexus-auth.js'), piste: L('NEXUS-Tempo-v2-PisteBoutique.html') };

// Condition de visibilité extraite du source de Produits, évaluée sur des profils.
const condition = (prod) => { const m = prod.match(/const optima = \(([^\n]*)\)\n\s*\? `/); return m ? m[1] : null; };
const voit = (prod, emp) => { const c = condition(prod); if (!c) return null; try { return vm.runInNewContext('(' + c + ')', { employee: emp }); } catch (e) { return null; } };
const registre = (src) => { const g = vm.createContext({ window: {}, module: { exports: {} } }); g.globalThis = g; vm.runInContext(src, g); return g.module.exports && g.module.exports.parHref ? g.module.exports : (g.window.NexusNavigation || g.NexusNavigation); };

function verifier(s) {
  const r = [];
  const cv = (s.prod.match(/function cartesVues\(\) \{[\s\S]*?\n  \}/) || [''])[0];
  // 1. La tuile mène à NEXUS-Achats-v1.html, titre et sous-titre exacts, après « Mes stocks et couverture ».
  const a = /<a class="tuile disponible" href="NEXUS-Achats-v1\.html" data-optima="1">/.exec(cv);
  if (!a || !/<span class="t-titre">Optima<\/span><span class="t-sous">Acheter juste\. Vendre mieux\.<\/span>/.test(cv)) r.push('tuile : lien vers NEXUS-Achats-v1.html, titre Optima, sous-titre exact');
  const ord = cv.match(/\$\{b\('(\w+)'\)\}|\$\{optima\}/g) || [];
  if (ord.indexOf("${b('stocks')}") < 0 || ord[ord.indexOf("${b('stocks')}") + 1] !== '${optima}') r.push('tuile : juste après « Mes stocks et couverture »');
  // icône existante de la grille
  const ic = (cv.match(/campagne-opportunites-achat-96\.webp/) || []).length > 0 && ['48', '96', '144'].every((t) => fs.existsSync(path.join(__dirname, 'assets/icones/campagne/premium/campagne-opportunites-achat-' + t + '.webp')));
  if (!ic) r.push('tuile : icône existante campagne-opportunites-achat (trois tailles)');
  // 2. Produits ne charge aucun script d'Optima.
  const sans = s.prod.replace(/href="NEXUS-Achats-v1\.html"/g, '');
  if (/nexus-achats-[\w.-]*/.test(sans) || /NEXUS-Achats-v1/.test(sans.replace(/\/\*[\s\S]*?\*\//g, ''))) r.push('Produits ne charge aucun nexus-achats-*');
  // 3. Visibilité : gérant, manager et créateur (même règle que la page, PA-3) ; le rôle réel l'emporte.
  const E = [[{ role: 'gerant', role_reel: 'gerant', est_createur: false }, true], [{ role: 'manager', role_reel: 'manager', est_createur: true }, true], [{ role: 'manager', role_reel: 'manager', est_createur: false }, true], [{ role: 'manager', role_reel: 'caissier', est_createur: false }, false], [{ role: 'caissier', est_createur: false }, false], [{ role: 'employe', est_createur: false }, false]];
  if (E.some(([e, v]) => voit(s.prod, e) !== v)) r.push('tuile : visible au gérant, au manager et au créateur, absente pour les autres rôles');
  // 4. Menu : Optima absent du menu principal, route au registre et droits.
  let N = null; try { N = registre(s.nav); } catch (e) { N = null; }
  const m = N && N.parHref && N.parHref('NEXUS-Achats-v1.html');
  if (!m || m.id !== 'mod-achats' || m.acces !== 'gestion' || m.groupe !== undefined || m.rangMenu !== undefined || N.groupesMenu().some((g) => g.items.some((x) => x.href === 'NEXUS-Achats-v1.html'))) r.push('menu : Optima absent du menu principal, route au registre pour la gestion');
  if (!/NEXUS_PAGES_CONSULTATION = \[[\s\S]*?'NEXUS-Achats-v1\.html'[\s\S]*?\];/.test(s.auth)) r.push('route : la page reste classée et protégée');
  // 5. Retour vers Produits, même composant .retour que les autres sous-pages (à la cible près : réduite au libellé par PA-4, le .app étant une colonne flex), un seul en-tête, surtitre conservé.
  const regle = (css) => (css.match(/\.retour\{[^}]*\}/) || [''])[0];
  if (!/<a class="retour" href="NEXUS-Produits-v1\.html"[^>]*>‹ Produits<\/a>/.test(s.achats) || regle(s.achats).replace(/ align-self:flex-start; width:fit-content; max-width:100%;/, '').replace(' padding:0 8px 0 0;', '') !== regle(s.piste)) r.push('retour : mène à Produits, composant .retour identique aux autres sous-pages');
  if ((s.achats.match(/<header\b/g) || []).length !== 1 || !/<p class="nx-surtitre">NEXUS · Produits<\/p>/.test(s.achats)) r.push('en-tête : un seul, surtitre « NEXUS · Produits »');
  return r;
}
ok(verifier(S).length === 0, 'PA-1b : tuile, Produits sans script d\'Optima, visibilité, menu, retour : ' + verifier(S).join(' | '));
const MUT = [
  ['la tuile mène ailleurs', (s) => ({ ...s, prod: s.prod.replace('href="NEXUS-Achats-v1.html" data-optima', 'href="NEXUS-App-v1.html" data-optima') })],
  ['la tuile avant « Mes stocks »', (s) => ({ ...s, prod: s.prod.replace("${b('stocks')}${optima}", "${optima}${b('stocks')}") })],
  ['Produits charge le moteur d\'achats', (s) => ({ ...s, prod: s.prod.replace('</head>', '<script src="nexus-achats-moteur.js"></script></head>') })],
  ['tuile cachée au manager', (s) => ({ ...s, prod: s.prod.replace("['gerant', 'manager'].includes(employee.role_reel || employee.role)", "['gerant'].includes(employee.role_reel || employee.role)") })],
  ['le rôle simulé l\'emporte sur le rôle réel', (s) => ({ ...s, prod: s.prod.replace("includes(employee.role_reel || employee.role)", "includes(employee.role || employee.role_reel)") })],
  ['tuile visible à tous', (s) => ({ ...s, prod: s.prod.replace("const optima = (['gerant', 'manager'].includes(employee.role_reel || employee.role) || employee.est_createur === true)", "const optima = (true)") })],
  ['icône inexistante', (s) => ({ ...s, prod: s.prod.split('campagne-opportunites-achat').join('campagne-icone-inconnue') })],
  ['Optima remis au menu', (s) => ({ ...s, nav: s.nav.replace("forfait:null,icon:'assets/icons/icon-produits.png'}", "forfait:null,groupe:'Performer',icon:'assets/icons/icon-produits.png',rangMenu:9.5}") })],
  ['route retirée du registre', (s) => ({ ...s, nav: s.nav.replace(/\n\s*\{id:'mod-achats'[^\n]*/, '') })],
  ['le retour mène à l\'accueil', (s) => ({ ...s, achats: s.achats.replace('<a class="retour" href="NEXUS-Produits-v1.html"', '<a class="retour" href="NEXUS-App-v1.html"') })],
  ['retour sans le composant commun', (s) => ({ ...s, achats: s.achats.replace('.retour{display:inline-flex; align-items:center; align-self:flex-start;', '.retour{display:block; align-self:flex-start;').replace('min-height:44px; padding:0 8px 0 0;', 'min-height:20px; padding:0 8px 0 0;') })],
  ['second en-tête', (s) => ({ ...s, achats: s.achats.replace('<main id="achCorps"', '<header class="header">Optima</header><main id="achCorps"') })],
  ['surtitre changé', (s) => ({ ...s, achats: s.achats.replace('NEXUS · Produits</p>', 'NEXUS · Achats</p>') })],
];
for (const [nom, f] of MUT) { const s2 = f(S); ok(JSON.stringify(s2) !== JSON.stringify(S), 'mutant appliqué : ' + nom); ok(verifier(s2).length > 0, 'mutant détecté : ' + nom); }
console.log('\n' + n + ' vérification(s) passée(s).');
