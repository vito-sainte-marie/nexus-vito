'use strict';
// REV-0 (fiche #763, « GO CODE » du gérant sous condition) : la bascule « Vue bureau » / « Vue mobile » devient une ligne du bloc « Affichage ».
// Condition préalable : un employé sur un écran de 900 px ou plus, sur une page sans barre inférieure, doit pouvoir revenir à la vue bureau. Le banc
// navigateur (test_rev0_vue_bureau_navigateur_20261229.js) l'a mesuré : aucun employé n'a de barre inférieure ni de profil sur Pulse. Le bouton flottant
// reste donc partout où aucune ligne n'est atteignable ; il ne disparaît que là où la ligne l'est (décision pure `nexusBoutonFlottantInutile`).
// Aucun navigateur ici : le code est lu et exécuté dans un vm. Chaque règle a ses mutants (copie modifiée de la source qui doit faire échouer l'épreuve).
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
const SRC = { theme: lire('nexus-theme.js'), desk: lire('nexus-desktop.js'), app: lire('NEXUS-App-v1.html'), ctrl: lire('NEXUS-Controle-Catalogue-v1.html') };
const GELEES = ['NEXUS-Inventaire-Manager-v1.html', 'NEXUS-Catalogue-Anomalies-v1.html', 'NEXUS-Dates-Courtes-v1.html', 'NEXUS-Dates-Courtes-Releve-v1.html'];
const PAGES = fs.readdirSync(__dirname).filter((f) => /^NEXUS-.*\.html$/.test(f) || f === 'index.html');
const chargeDesktop = PAGES.filter((f) => /nexus-desktop\.js/.test(lire(f).replace(/<!--[\s\S]*?-->/g, '')) && /<script[^>]*nexus-desktop\.js/.test(lire(f)));

// ---- nexus-theme.js dans un vm : `etat.bureau` vient du stockage, `nexusBasculerVueBureau` de la page ----
function theme(src, { bureau = false, avecBascule = true } = {}) {
  const clics = [];
  const doc = { documentElement: { setAttribute() {}, style: {}, getAttribute() { return null; } }, head: { appendChild() {} }, createElement: () => ({ setAttribute() {}, style: {} }), addEventListener() {} };
  const store = { nexus_vue_bureau: bureau ? 'on' : 'off' };
  const w = { document: doc, localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem() {} }, setInterval() {}, matchMedia: () => ({ matches: false }) };
  if (avecBascule) w.nexusBasculerVueBureau = () => clics.push('bascule');
  w.self = w;
  vm.runInNewContext(src, Object.assign(w, { self: w }), { filename: 'nexus-theme.js' });
  return { T: w.NexusTheme, clics };
}
// ---- nexus-desktop.js : on extrait les fonctions pures et on les exécute avec une fausse page ----
function fonctions(src, page) {
  const bloc = (de, a) => { const i = src.indexOf(de), j = src.indexOf(a, i); assert.ok(i > 0 && j > i, 'bloc ' + de); return src.slice(i, j); };
  const code = bloc("const NEXUS_PAGES_GELEES_VUE", "function nexusBasculerVueBureau") + '\n' + bloc('function nexusBasculerVueBureau', '// Navigation reprise du menu')
    + '\n' + bloc('function nexusBlocAffichageReduitHtml', 'function nexusBasculerVueBureau') ;
  return code;
}
const E = []; const ep = (n, f) => E.push([n, f]);

ep('1 menuHtml() sans option : sortie identique à celle d\'avant (octet pour octet), avec ou sans fonction de bascule', () => {
  const ATTENDU = '<div class="mm-groupe" data-groupe="theme"><div class="mm-titre">Affichage</div><div class="mm-theme" role="group" aria-label="Thème"><button type="button" class="mm-theme-btn mm-theme-actif" data-theme-reglage="sombre" aria-pressed="true">Sombre</button><button type="button" class="mm-theme-btn" data-theme-reglage="jour" aria-pressed="false">Jour</button><button type="button" class="mm-theme-btn" data-theme-reglage="auto" aria-pressed="false">Auto</button></div></div>';
  for (const avecBascule of [true, false]) {
    const { T } = theme(SRC.theme, { avecBascule }); const h = T.menuHtml();
    assert.ok(h.indexOf('data-vue-bascule') === -1, 'aucune ligne sans l\'option');
    assert.strictEqual(h.replace(/ mm-theme-actif/g, '').replace(/aria-pressed="true"/g, 'aria-pressed="false"'), ATTENDU.replace(/ mm-theme-actif/g, '').replace(/aria-pressed="true"/g, 'aria-pressed="false"'));
  }
});
ep('2 menuHtml({vue:true}) : la ligne « Vue bureau » en vue mobile, « Vue mobile » en vue bureau, aria-label complet', () => {
  const m = theme(SRC.theme, { bureau: false }).T.menuHtml({ vue: true });
  assert.ok(/<div class="mm-vue"><button type="button" class="mm-vue-btn" data-vue-bascule aria-label="Passer en vue bureau">Vue bureau<\/button><\/div>/.test(m), m);
  const b = theme(SRC.theme, { bureau: true }).T.menuHtml({ vue: true });
  assert.ok(/aria-label="Passer en vue mobile">Vue mobile<\/button>/.test(b), b);
  assert.ok(m.indexOf('data-theme-reglage="auto"') < m.indexOf('data-vue-bascule'), 'la ligne est SOUS les boutons de thème');
  assert.ok(m.endsWith('</div></div>') && (m.match(/mm-groupe/g) || []).length === 1, 'dans le même bloc « Affichage », pas un second bloc');
});
ep('3 jamais un réglage sans effet : sans nexusBasculerVueBureau sur la page, la ligne n\'est pas rendue', () => {
  const { T } = theme(SRC.theme, { avecBascule: false });
  assert.strictEqual(T.menuHtml({ vue: true }).indexOf('data-vue-bascule'), -1);
});
ep('4 brancherMenu : le clic sur la ligne appelle nexusBasculerVueBureau (une seule fonction), sans propager', () => {
  const { T, clics } = theme(SRC.theme);
  let ecout = null, stop = 0;
  const ligne = { addEventListener: (t, f) => { if (t === 'click') ecout = f; } };
  T.brancherMenu({ querySelectorAll: (q) => (q === '[data-vue-bascule]' ? [ligne] : []) });
  ecout({ stopPropagation: () => stop++ });
  assert.deepStrictEqual(clics, ['bascule']); assert.strictEqual(stop, 1);
});
ep('5 style de la ligne : cible de 44 px, jetons seulement, masquée en rail avec le bloc', () => {
  const css = /const CSS_SELECTEUR = ([\s\S]*?);\n/.exec(SRC.theme)[1];
  assert.ok(/\.mm-vue-btn\{[^}]*min-height:44px/.test(css), '44 px');
  assert.ok(!/#[0-9a-fA-F]{3,6}/.test(css.slice(css.indexOf('.mm-vue{'), css.indexOf('body.nexus-menu-rail'))), 'aucune couleur en dur');
  assert.ok(/body\.nexus-menu-rail \.nexus-selecteur-theme\{display:none;\}/.test(css), 'rail : bloc masqué');
});
ep('6 liste des pages gelées figée : exactement les quatre noms', () => {
  const m = /const NEXUS_PAGES_GELEES_VUE = \[([^\]]*)\]/.exec(SRC.desk); assert.ok(m);
  assert.deepStrictEqual(m[1].split(',').map((x) => x.trim().replace(/'/g, '')), GELEES);
});
ep('7 décision du bouton flottant : table de vérité (gestion/employé, avec/sans barre, Pulse, pages gelées)', () => {
  const ctx = { window: { location: { pathname: '/NEXUS-Planning-v1.html' } } };
  vm.runInNewContext(fonctions(SRC.desk), ctx);
  const f = (barre, gestion, page) => ctx.nexusBoutonFlottantInutile(barre, gestion, page);
  assert.strictEqual(f(true, true, 'NEXUS-Planning-v1.html'), true, 'barre posée : la feuille porte la ligne');
  assert.strictEqual(f(false, true, 'NEXUS-Planning-v1.html'), false, 'gestion sans barre : le bouton reste');
  assert.strictEqual(f(false, false, 'NEXUS-Planning-v1.html'), false, 'employé : le bouton reste');
  assert.strictEqual(f(false, true, 'NEXUS-App-v1.html'), true, 'Pulse, gestion : profil et menu ☰ portent la ligne');
  assert.strictEqual(f(false, false, 'NEXUS-App-v1.html'), false, 'Pulse, employé : pas de profil, le bouton reste');
  GELEES.forEach((g) => { assert.strictEqual(f(true, true, g), false, g + ' avec barre'); assert.strictEqual(f(false, true, g), false, g); });
});
ep('8 pied de la barre latérale : le bouton à part n\'existe plus que sur les pages gelées', () => {
  const src = SRC.desk; const foot = /\$\{nexusPageGeleeVue\(\) \? `<div class="nexus-sidebar-foot">[\s\S]*?<\/div>` : ''\}/.exec(src);
  assert.ok(foot && /nexus-sidebar-toggle/.test(foot[0]), 'bouton du pied conditionné à la page gelée');
  assert.ok(!/<div class="nexus-sidebar-foot">\s*<button/.test(src.replace(foot[0], '')), 'aucun autre pied avec bouton');
});
ep('9 feuille « Menu » : le bouton à part n\'existe plus que sur les pages gelées ; la ligne vient du bloc', () => {
  const f = SRC.desk.slice(SRC.desk.indexOf('function nexusOuvrirMenuMobile'), SRC.desk.indexOf('function nexusInitVueBureau'));
  assert.ok(/if \(nexusPageGeleeVue\(\)\) \{\s*const bascule = document\.createElement\('button'\)[\s\S]*?id = 'nexus-menu-vue-bureau'/.test(f), 'bouton conditionné');
  assert.strictEqual((f.match(/nexus-menu-vue-bureau/g) || []).length, 1);
  assert.ok(/nexusSelecteurThemeHtml\(\)/.test(f) && /nexusBrancherAffichage\(bloc\)/.test(f));
});
ep('10 bloc réduit (pages sans nexus-theme.js) : titre « Affichage » et la seule ligne, aucun bouton de thème', () => {
  const ctx = { window: { location: { pathname: '/NEXUS-Planning-v1.html' } }, localStorage: { getItem: () => 'off' } };
  vm.runInNewContext(SRC.desk.slice(SRC.desk.indexOf('const NEXUS_DESKTOP_KEY'), SRC.desk.indexOf('// REV-0 : la bascule vit dans le bloc')) + SRC.desk.slice(SRC.desk.indexOf('function nexusBlocAffichageReduitHtml'), SRC.desk.indexOf('function nexusBrancherAffichage')), ctx);
  const h = ctx.nexusBlocAffichageReduitHtml();
  assert.ok(/Affichage/.test(h) && /data-vue-bascule/.test(h) && /Vue bureau/.test(h), h);
  assert.ok(!/data-theme-reglage/.test(h), 'aucun bouton de thème sans module de thème');
  const sel = SRC.desk.slice(SRC.desk.indexOf('function nexusSelecteurThemeHtml'), SRC.desk.indexOf('function nexusInstallerSelecteurTheme'));
  assert.ok(/return gelee \? '' : nexusBlocAffichageReduitHtml\(\)/.test(sel), 'sans module de thème : bloc réduit, sauf page gelée');
});
ep('11 Pulse : plus d\'entrée à part dans les liens du profil, la ligne est dans « Apparence » et dans le menu ☰', () => {
  assert.strictEqual(SRC.app.indexOf('pulseVueBureau'), -1);
  assert.ok(/NexusTheme\.menuHtml\(\{ vue: true \}\); NexusTheme\.brancherMenu\(aff\)/.test(SRC.app));
  assert.ok(/NexusMenuAccueil\.html\(gs\) \+ \(typeof NexusTheme !== 'undefined' \? NexusTheme\.menuHtml\(\{ vue: true \}\)/.test(SRC.app));
  assert.strictEqual((SRC.app.match(/function nexusBasculerVueBureau/g) || []).length, 0, 'aucune seconde fonction de bascule');
});
ep('12 pages gelées : aucun ?v= de nexus-desktop.js ni de nexus-theme.js bumpé ; les autres pages portent le nouveau', () => {
  for (const f of GELEES) { const h = lire(f); assert.ok(!/nexus-(desktop|theme)\.js\?v=20261229-1200/.test(h), f + ' ne doit pas changer'); assert.ok(/nexus-desktop\.js\?v=/.test(h)); }
  const autres = chargeDesktop.filter((f) => GELEES.indexOf(f) === -1); assert.ok(autres.length > 50, 'pages : ' + autres.length);
  for (const f of autres) { const h = lire(f); assert.ok(/nexus-desktop\.js\?v=(20261229-1200|[0-9a-f]{12})/.test(h), f + ' : nexus-desktop.js non bumpé'); if (/nexus-theme\.js\?v=/.test(h)) assert.ok(/nexus-theme\.js\?v=(20261229-1200|[0-9a-f]{12})/.test(h), f + ' : nexus-theme.js non bumpé'); }
});
ep('16 Contrôle produits (gelée) : elle charge nexus-theme.js mais pas nexus-desktop.js ; menuHtml() sans option lui rend la sortie d\'avant ; son ?v= n\'a pas bougé', () => {
  const h = SRC.ctrl;
  assert.ok(/nexus-theme\.js\?v=(20261214-1600|[0-9a-f]{12})/.test(h) && !/nexus-theme\.js\?v=20261229/.test(h), '?v= de nexus-theme.js inchangé (arbre construit : identifiant de génération)');
  assert.ok(!/<script[^>]*nexus-desktop\.js/.test(h), 'ne charge pas nexus-desktop.js');
  assert.ok(!/menuHtml\(\s*\{/.test(h.replace(/<!--[\s\S]*?-->/g, '')), 'aucun appel avec option vue');
  const a = theme(SRC.theme, { avecBascule: false }).T.menuHtml(), b = theme(SRC.theme, { avecBascule: true }).T.menuHtml();
  assert.strictEqual(a, b, 'sans option, même sortie que la fonction de bascule existe ou non (page sans nexus-desktop.js)');
  assert.strictEqual(a.indexOf('data-vue-bascule'), -1);
});
ep('13 aucun second bouton de bascule dans une page : aucune page non gelée ne porte son propre « Vue bureau »', () => {
  for (const f of PAGES) { const h = lire(f).replace(/<!--[\s\S]*?-->/g, ''); const corps = h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '');
    assert.ok(!/>\s*(🖥️\s*)?(Vue bureau|Repasser en vue mobile|Passer en vue (bureau|mobile))\s*</.test(corps), f + ' porte un bouton de bascule à part'); }
});
ep('14 un seul position:fixed du bouton flottant, aucune règle fixed ajoutée par ce lot', () => {
  assert.strictEqual((SRC.desk.match(/\.nexus-vue-bureau-flottant\{\s*\n?\s*display:flex[^}]*position:fixed/g) || []).length, 1);
  assert.ok(!/nexus-affichage-reduit[^}]*position:\s*(fixed|absolute)/.test(SRC.desk));
});
ep('15 préférence inchangée : même clé nexus_vue_bureau, une seule fonction, mêmes valeurs on/off', () => {
  assert.ok(/const NEXUS_DESKTOP_KEY = 'nexus_vue_bureau'/.test(SRC.desk));
  assert.ok(/localStorage\.setItem\(NEXUS_DESKTOP_KEY, actuel \? 'off' : 'on'\)/.test(SRC.desk));
  assert.strictEqual((SRC.desk.match(/function nexusBasculerVueBureau/g) || []).length, 1);
});

// ---- mutants ----
const MUT = [];
const mut = (nom, fichier, de, vers, epreuve, tout) => MUT.push({ nom, fichier, de, vers, epreuve, tout });
mut('ligne rendue sans l\'option', 'theme', "(options && options.vue ? ligneVueHtml() : '')", 'ligneVueHtml()', '1');
mut('libellé inversé', 'theme', "const vers = etat.bureau ? 'mobile' : 'bureau';", "const vers = etat.bureau ? 'bureau' : 'mobile';", '2');
mut('ligne rendue sans fonction de bascule', 'theme', "if (!root || typeof root.nexusBasculerVueBureau !== 'function') return '';", '', '3');
mut('clic non branché', 'theme', "root.nexusBasculerVueBureau();", '', '4');
mut('hauteur 32 px', 'theme', '.mm-vue-btn{width:100%;min-height:44px', '.mm-vue-btn{width:100%;min-height:32px', '5');
mut('cinquième page gelée', 'desk', "'NEXUS-Dates-Courtes-Releve-v1.html'];\nfunction nexusPageGeleeVue", "'NEXUS-Dates-Courtes-Releve-v1.html', 'NEXUS-Planning-v1.html'];\nfunction nexusPageGeleeVue", '6');
mut('bouton retiré aussi pour un employé sur Pulse', 'desk', "(!!gestion && nom === 'NEXUS-App-v1.html')", "(nom === 'NEXUS-App-v1.html')", '7');
mut('bouton retiré sans barre ni profil', 'desk', "return !!barrePosee || (!!gestion && nom === 'NEXUS-App-v1.html');", 'return true;', '7');
mut('page gelée non protégée', 'desk', "if (NEXUS_PAGES_GELEES_VUE.indexOf(nom) !== -1) return false;", '', '7');
mut('pied : bouton à part conservé partout', 'desk', '${nexusPageGeleeVue() ? `<div class="nexus-sidebar-foot">', '${true ? `<div class="nexus-sidebar-foot">', '8');
mut('feuille : bouton à part conservé partout', 'desk', 'if (nexusPageGeleeVue()) {\n    const bascule', 'if (true) {\n    const bascule', '9');
mut('bloc réduit rendu aussi sur page gelée', 'desk', "return gelee ? '' : nexusBlocAffichageReduitHtml();", 'return nexusBlocAffichageReduitHtml();', '10');
mut('entrée de profil conservée', 'app', '<div class="pulse-profil-liens">', '<div class="pulse-profil-liens"><button id="pulseVueBureau"></button>', '11');
mut('option vue non passée au profil', 'app', 'aff.innerHTML = NexusTheme.menuHtml({ vue: true });', 'aff.innerHTML = NexusTheme.menuHtml();', '11');
mut('?v= de Contrôle produits bumpé', 'ctrl', /nexus-theme\.js\?v=[^"]+/.exec(SRC.ctrl)[0], 'nexus-theme.js?v=20261229-1200', '16', true); // l'arbre construit par la CI réécrit les ?v= : on lit celui qui est là
mut('clé renommée', 'desk', "const NEXUS_DESKTOP_KEY = 'nexus_vue_bureau'", "const NEXUS_DESKTOP_KEY = 'nexus_vue'", '15');

let ok = 0;
for (const [n, f] of E) { try { f(); ok++; console.log('OK  ' + n); } catch (e) { console.log('ROUGE ' + n + '\n   ' + String(e.message).split('\n')[0].slice(0, 300)); process.exitCode = 1; } }
let tues = 0;
for (const m of MUT) {
  const src = SRC[m.fichier === 'theme' ? 'theme' : m.fichier === 'desk' ? 'desk' : m.fichier];
  if (src.split(m.de).length !== (m.tout ? src.split(m.de).length : 2) || src.split(m.de).length < 2) { console.log('ROUGE mutant introuvable : ' + m.nom); process.exitCode = 1; continue; }
  const sauve = SRC[m.fichier]; SRC[m.fichier] = src.split(m.de).join(m.vers);
  const [, f] = E.find(([n]) => n.split(' ')[0] === m.epreuve);
  let tue = false; try { f(); } catch (e) { tue = true; }
  SRC[m.fichier] = sauve;
  if (tue) { tues++; console.log('OK  mutant tué : ' + m.nom + ' [épreuve ' + m.epreuve + ']'); } else { console.log('ROUGE mutant survivant : ' + m.nom); process.exitCode = 1; }
}
console.log(ok + '/' + E.length + ' épreuves, ' + tues + '/' + MUT.length + ' mutants tués');
process.exit(process.exitCode || 0);
