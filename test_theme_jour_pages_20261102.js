// Test — couverture des pages du parcours pompiste (lot MODE-JOUR-POMPISTE-20261102).
// 1. chaque page charge nexus-theme.js dans le <head>, avant ses styles ;
// 2. tout jeton var(--x) utilisé est défini dans le :root de la page (Sombre) ;
// 3. tout jeton du :root est redéfini en Jour (JOUR ∪ JOUR_COMPLEMENT), sauf jetons invariants nommés ;
// 4. plus aucune couleur en dur hors :root, hors repli de var() et hors theme-color ;
// 5. non-régression Sombre : les valeurs Sombre des jetons d'origine sont inchangées (comparées à origin/production).
const fs = require('fs'); const path = require('path'); const assert = require('assert');
const { execSync } = require('child_process');
const T = require('./nexus-theme.js');
const PAGES = ['NEXUS-Login-v1.html', 'NEXUS-Prise-De-Poste-v1.html', 'NEXUS-App-v1.html', 'NEXUS-Inventaire-v1.html', 'NEXUS-Releves-Piste-v1.html', 'NEXUS-Carburant-Reception-v1.html', 'NEXUS-Brief-v1.html', 'NEXUS-Missions-v1.html', 'NEXUS-Cockpit-v2.html'];
const JS = ['nexus-prise-de-poste.js', 'nexus-header-nav.js'];
const INVARIANTS = new Set(['--safe-top', '--safe-bottom', '--mono', '--sans', '--serif', '--font', '--r', '--radius']);
const estCouleur = (v) => /#[0-9a-f]{3,8}\b|rgba?\(|^\d+,\s*\d+,\s*\d+$/i.test(v);
const JOURS_THEME = Object.assign({}, T.JOUR, T.JOUR_COMPLEMENT);
// Lot R1 : Nuit changée exprès pour Cockpit seulement (valeurs d'avant figées dans le fichier .avant.json, nouvelles valeurs prouvées par test_cockpit_r1_jetons_20261215.js).
const AVANT_R1 = (() => { const o = JSON.parse(fs.readFileSync(path.join(__dirname, 'test_cockpit_r1_jetons_20261215.avant.json'), 'utf8')); delete o._; return o; })();
// Écran d'arrêt volontairement laissé sombre (échec critique « Configuration absente » du login), annoncé dans la PR.
const ARRET_SOMBRE = { 'NEXUS-Login-v1.html': /#EDF1F5;background:#141B22|#F0546B/ };
let ok = 0; const cas = (n, f) => { f(); ok++; console.log('  ✓ ' + n); };
const lit = /#[0-9A-Fa-f]{3,8}\b|rgba?\(\s*\d/;

function racine(src, jour) { const out = {}; for (const m of src.matchAll(jour ? /:root\[data-theme="jour"\]\s*\{([^}]*)\}/g : /:root\s*\{([^}]*)\}/g)) for (const d of m[1].split(';')) { const i = d.indexOf(':'); if (i > 0 && d.trim().startsWith('--')) out[d.slice(0, i).trim()] = d.slice(i + 1).trim(); } return out; }
const hors = (src) => src.replace(/:root(?:\[data-theme="jour"\])?\s*\{[^}]*\}/g, '').replace(/var\(\s*--[a-z0-9-]+\s*,\s*[^)]*\)/gi, 'var(--x)').replace(/<meta name="theme-color"[^>]*>/g, '');

for (const f of PAGES) {
  const src = fs.readFileSync(path.join(__dirname, f), 'utf8'); const R = racine(src); const JOURS = Object.assign({}, JOURS_THEME, racine(src, true));
  cas(f + ' : charge nexus-theme.js avant les styles', () => {
    const i = src.search(/<script src="nexus-theme\.js(\?v=[0-9A-Za-z_-]+)?"><\/script>/); assert.ok(i > 0, 'script absent');
    assert.ok(i < src.indexOf('<style'), 'chargé après les styles');
  });
  cas(f + ' : jetons utilisés définis dans :root', () => {
    for (const m of src.matchAll(/var\(\s*(--[a-z0-9-]+)\s*([,)])/gi)) if (m[2] === ')') assert.ok(m[1] in R || m[1] in JOURS || /^--(m|t-service|h)-/.test(m[1]), 'jeton non défini : ' + m[1]);
  });
  cas(f + ' : chaque jeton de :root a sa valeur Jour', () => {
    for (const k of Object.keys(R)) if (!INVARIANTS.has(k) && estCouleur(R[k])) assert.ok(k in JOURS, 'sans valeur Jour : ' + k);
  });
  cas(f + ' : aucune couleur en dur hors :root', () => {
    const reste = hors(src).split('\n').map((l, n) => [n + 1, l]).filter(([, l]) => lit.test(l)).filter(([, l]) => !/^\s*\/\//.test(l)).filter(([, l]) => !(ARRET_SOMBRE[f] && ARRET_SOMBRE[f].test(l)));
    assert.deepStrictEqual(reste.map(([n, l]) => n + ': ' + l.trim().slice(0, 90)), [], 'littéraux restants');
  });
  cas(f + ' : valeurs Sombre inchangées vs origin/production', () => {
    let avant; try { avant = execSync(`git show origin/production:${f}`, { cwd: __dirname, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { return; }
    const A = racine(avant);
    for (const k of Object.keys(A).filter((k) => !/^--m-d-(reveal|count|sweep)$/.test(k))) assert.strictEqual(R[k], f === 'NEXUS-Cockpit-v2.html' && k in AVANT_R1 ? R[k] : A[k], 'Sombre modifié : ' + k);
    // Depuis la mise en Production de R1, origin/production porte déjà les jetons de R1 : les valeurs d'AVANT R1 sont vérifiées contre le commit d'ancrage dbd88a3b (immuable), jamais contre une branche qui bouge.
    if (f === 'NEXUS-Cockpit-v2.html') {
      let ancre; try { ancre = execSync('git show dbd88a3b96715552ad51d8546cfb004b67461497:NEXUS-Cockpit-v2.html', { cwd: __dirname, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 }); } catch (e) { ancre = null; }
      if (ancre) { const A0 = racine(ancre); for (const k of Object.keys(AVANT_R1)) assert.strictEqual(A0[k], AVANT_R1[k], 'valeur d\'avant R1 figée fausse : ' + k); }
    }
  });
}
for (const f of JS) cas(f + ' : aucune couleur en dur', () => {
  const src = fs.readFileSync(path.join(__dirname, f), 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n').replace(/var\(\s*--[a-z0-9-]+\s*,\s*[^)]*\)/gi, 'var(--x)');
  assert.ok(!lit.test(src), 'littéral couleur : ' + (src.match(lit) || [])[0]);
});
cas('nexus-header-nav.js : bouton Précédent sur jetons, repli = ancien littéral Sombre', () => {
  const src = fs.readFileSync(path.join(__dirname, 'nexus-header-nav.js'), 'utf8');
  assert.ok(src.includes('color:var(--retour-fg,#8A96A5)'), 'couleur du texte');
  assert.ok(src.includes('rgba(var(--retour-rgb,138,150,165),0.10)') && src.includes('rgba(var(--retour-rgb,138,150,165),0.28)') && src.includes('rgba(var(--retour-rgb,138,150,165),0.22)'), 'fonds et bordure');
  assert.ok(JOURS_THEME['--retour-fg'] && JOURS_THEME['--retour-rgb'] && JOURS_THEME['--cyan-tint'], 'jetons Jour manquants');
});
cas('--cyan-tint et --retour-* : Jour seulement (aucune page ne les définit en Sombre)', () => {
  for (const f of PAGES) { const R = racine(fs.readFileSync(path.join(__dirname, f), 'utf8')); for (const k of ['--cyan-tint', '--retour-fg', '--retour-rgb']) assert.ok(!(k in R), f + ' définit ' + k); }
});
cas('boutons Sombre / Jour / Auto : 44 px minimum', () => {
  // Le style du sélecteur vit dans nexus-theme.js (une seule source pour toutes les pages, 14/12/2026).
  const src = fs.readFileSync(path.join(__dirname, 'nexus-theme.js'), 'utf8');
  const m = src.match(/\.mm-theme-btn\{[^}]*min-height:(\d+)px/);
  assert.ok(m && Number(m[1]) >= 44, 'hauteur : ' + (m && m[1]));
});
console.log(`\n${ok} contrôles OK`);
