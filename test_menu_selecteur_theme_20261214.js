// Sélecteur Sombre / Jour / Auto dans le menu partagé (Guardian 409, 7704698553, demande du gérant du 14/12/2026).
// Une seule implémentation (nexus-theme.js), appelée par le menu de Pulse, la barre latérale et la feuille « Menu » ; absente d'une page sans thème.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const THEME = lire('nexus-theme.js'), DESK = lire('nexus-desktop.js'), APP = lire('NEXUS-App-v1.html');

// Faux document minimal : attributs, stockage, boutons du sélecteur.
function monde(src, avecTheme, reglage) {
  const stock = {}; if (reglage) stock.nexus_theme = reglage;
  const attrs = {}, boutons = [];
  const doc = {
    head: { appendChild() {} }, documentElement: { setAttribute: (k, v) => { attrs[k] = v; }, getAttribute: (k) => attrs[k] || null },
    createElement: () => ({ setAttribute() {}, set textContent(v) { this._t = v; } }), querySelector: () => null, querySelectorAll: () => boutons, addEventListener() {},
  };
  const w = { document: doc, localStorage: { getItem: (k) => (k in stock ? stock[k] : null), setItem: (k, v) => { stock[k] = String(v); } }, setInterval: () => 0, location: { pathname: '/NEXUS-Verify-v1.html', search: '' }, Intl, Date, console };
  w.window = w; w.self = w; w.module = { exports: {} };
  vm.createContext(w);
  if (avecTheme) vm.runInContext(src.theme, w);
  vm.runInContext(src.desk + '\nthis.__f = { nexusSelecteurThemeHtml, nexusInstallerSelecteurTheme };', w);
  return { w, stock, attrs, boutons, doc };
}
console.log('Sélecteur de thème dans le menu partagé (14/12/2026)');

// 1. Une seule source.
const FICHIERS = fs.readdirSync(__dirname).filter((f) => /\.(js|html)$/.test(f) && !/^test_/.test(f));
const avecBalisage = FICHIERS.filter((f) => /data-theme-reglage=/.test(lire(f)));
ok(JSON.stringify(avecBalisage) === JSON.stringify(['nexus-theme.js']), 'le balisage du sélecteur n\'existe que dans nexus-theme.js : ' + avecBalisage.join(', '));
const avecStyle = FICHIERS.filter((f) => /\.mm-theme-btn\s*\{/.test(lire(f)));
ok(JSON.stringify(avecStyle) === JSON.stringify(['nexus-theme.js']), 'le style du sélecteur n\'existe que dans nexus-theme.js (plus de copie dans Pulse) : ' + avecStyle.join(', '));
ok(!/\.mm-theme-btn\s*\{/.test(APP) && !/NexusTheme\.CSS/.test(APP), 'Pulse ne redéfinit ni ne copie le style');

// 2. Le composant : libellés en toutes lettres, actif visible, 44 px, focus, jetons seulement.
const T = (() => { const m = monde({ theme: THEME, desk: DESK }, true, null); return m.w.NexusTheme; })();
const html = T.menuHtml();
ok(/>Sombre<\/button>/.test(html) && />Jour<\/button>/.test(html) && />Auto<\/button>/.test(html), 'libellés en toutes lettres : Sombre, Jour, Auto');
ok(/aria-pressed="true"/.test(html) && /mm-theme-actif/.test(html) && (html.match(/aria-pressed="true"/g) || []).length === 1, 'un seul choix actif, visible (classe) et annoncé (aria-pressed)');
const css = T.CSS_SELECTEUR;
ok(/\.mm-theme-btn\{[^}]*min-height:44px/.test(css) && /min-width:44px/.test(css), 'zone tactile de 44 px');
ok(/\.mm-theme-btn:focus-visible\{outline:2px solid var\(--cyan\)/.test(css), 'focus clavier visible');
ok(!/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(css) && /var\(--hairline\)/.test(css) && /var\(--cyan\)/.test(css), 'jetons seulement, aucune couleur en dur');

// 3. Présent dans le menu partagé (barre latérale et feuille), absent d'une page sans thème.
const avec = monde({ theme: THEME, desk: DESK }, true, null), sans = monde({ theme: THEME, desk: DESK }, false, null);
const h1 = avec.w.__f.nexusSelecteurThemeHtml();
ok(/class="nexus-selecteur-theme"/.test(h1) && /data-theme-reglage="sombre"/.test(h1) && /data-theme-reglage="jour"/.test(h1) && /data-theme-reglage="auto"/.test(h1), 'page avec thème : le menu partagé porte le sélecteur');
{ const x = sans.w.__f.nexusSelecteurThemeHtml(); ok(!/data-theme-reglage/.test(x) && /data-vue-bascule/.test(x) && />Affichage</.test(x), 'page sans nexus-theme.js : aucun bouton de thème (jamais un réglage sans effet), seulement le titre et la ligne de bascule (REV-0)'); }
ok(/nexusInstallerSelecteurTheme\(sidebar\);/.test(DESK) && /const selecteurHtml = nexusSelecteurThemeHtml\(\);/.test(DESK), 'barre latérale ET feuille « Menu » appellent la même fonction');
ok(/\.nexus-selecteur-theme\{display:none;\}/.test(css), 'barre latérale repliée en rail : le sélecteur est masqué');

// 4. Le choix est enregistré et appliqué tout de suite, sans rechargement.
function bouton(r, etatInitial) { const b = { r, cls: new Set(etatInitial ? ['mm-theme-actif'] : []), pressed: etatInitial ? 'true' : 'false', handlers: {}, stopped: false };
  b.getAttribute = (k) => (k === 'data-theme-reglage' ? r : k === 'aria-pressed' ? b.pressed : null); b.setAttribute = (k, v) => { if (k === 'aria-pressed') b.pressed = v; };
  b.classList = { toggle: (c, on) => { if (on) b.cls.add(c); else b.cls.delete(c); } }; b.addEventListener = (e, f) => { b.handlers[e] = f; }; return b; }
const m4 = monde({ theme: THEME, desk: DESK }, true, 'sombre');
['sombre', 'jour', 'auto'].forEach((r) => m4.boutons.push(bouton(r, r === 'sombre')));
const conteneur = { querySelectorAll: () => m4.boutons, ownerDocument: m4.doc };
m4.w.NexusTheme.brancherMenu(conteneur);
m4.boutons[1].handlers.click({ stopPropagation() {} });
ok(m4.stock.nexus_theme === 'jour', 'le choix est enregistré (nexus_theme = jour)');
ok(m4.attrs['data-theme'] === 'jour', 'le choix est appliqué tout de suite par nexus-theme.js (data-theme = jour, sans rechargement)');
ok(m4.boutons[1].pressed === 'true' && m4.boutons[0].pressed === 'false' && m4.boutons[1].cls.has('mm-theme-actif') && !m4.boutons[0].cls.has('mm-theme-actif'), 'le choix actif est visible sur tous les sélecteurs de la page');
ok(T.DEBUT_JOUR === 6 && T.FIN_JOUR === 18 && T.themeAuto(5.99) === 'sombre' && T.themeAuto(6) === 'jour' && T.themeAuto(17.99) === 'jour' && T.themeAuto(18) === 'sombre', 'la règle « Auto » est inchangée : 6 h à 18 h');

// 5. Le menu de Pulse se comporte comme avant.
ok(/panneau\.innerHTML = NexusMenuAccueil\.html\(gs\) \+ \(typeof NexusTheme !== 'undefined' \? NexusTheme\.menuHtml\(\{ vue: true \}\) : ''\);/.test(APP) && /NexusTheme\.brancherMenu\(panneau\)/.test(APP), 'menu hamburger de Pulse : même appel qu\'avant, plus la ligne de bascule (REV-0)');
ok(/aff\.innerHTML = NexusTheme\.menuHtml\(\{ vue: true \}\); NexusTheme\.brancherMenu\(aff\);/.test(APP), 'section Affichage de Pulse : même appel qu\'avant, plus la ligne de bascule (REV-0)');

// Mutants.
const MUT = [
  ['garde « page sans thème » retirée', () => monde({ theme: THEME, desk: DESK.replace("if (typeof window === 'undefined' || !window.NexusTheme || typeof window.NexusTheme.menuHtml !== 'function') return '';", '') }, false, null), (m) => { try { return m.w.__f.nexusSelecteurThemeHtml() === ''; } catch (e) { return false; } }],
  ['barre latérale sans sélecteur', () => ({ src: DESK.replace('nexusInstallerSelecteurTheme(sidebar);\n', '') }), (m) => /nexusInstallerSelecteurTheme\(sidebar\);/.test(m.src)],
  ['feuille sans sélecteur', () => ({ src: DESK.replace('const selecteurHtml = nexusSelecteurThemeHtml();', 'const selecteurHtml = "";') }), (m) => /const selecteurHtml = nexusSelecteurThemeHtml\(\);/.test(m.src)],
  ['copie du style dans Pulse', () => ({ src: APP + '\n.mm-theme-btn{flex:1;}' }), (m) => !/\.mm-theme-btn\s*\{/.test(m.src)],
  ['zone tactile réduite', () => ({ css: css.replace('min-height:44px', 'min-height:30px') }), (m) => /\.mm-theme-btn\{[^}]*min-height:44px/.test(m.css)],
  ['couleur en dur', () => ({ css: css.replace('border:1px solid var(--hairline)', 'border:1px solid #333333') }), (m) => !/#[0-9a-fA-F]{3,8}\b/.test(m.css)],
];
for (const [nom, fab, verifie] of MUT) { const m = fab(); ok(!verifie(m), 'mutant « ' + nom + ' » : détecté'); }
console.log(n + ' épreuves');
