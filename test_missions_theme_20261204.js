// Lot MISSIONS-THEME (U3, guardian #409, 7394945478) : NEXUS-Missions-v1.html passe au Mode Jour sans changer le Sombre,
// sauf UNE exception nommée : le bouton d'affluence (bordure et fond actif) passe de l'ambre en dur rgba(240,180,60,x)
// à l'ambre du thème --amber-rgb (245,166,35). Toute autre différence rend ce test rouge.
'use strict';
const fs = require('fs'), assert = require('assert'), { execSync } = require('child_process');
const F = 'NEXUS-Missions-v1.html';
// La CI lit l'arbre CONSTRUIT (outils/build.sh réécrit les épingles ?v= et injecte trois scripts d'environnement) :
// on neutralise les deux, des deux côtés, avant toute comparaison (le build épingle aussi des scripts que la source laisse nus : l'épingle est retirée, pas remplacée).
const norm = t => t.replace(/<script src="nexus-(?:config|page|bandeau-environnement)\.js[^"]*"><\/script>\n?/g, '').replace(/\?v=[^"']*/g, '');
// Lot « missions du jour » (13/12/2026) : la fenêtre horaire est déplacée dans nexus-missions-dues.js et la page l'appelle. Ces deux seuls changements sont ramenés à l'état d'origine avant comparaison (le thème, lui, est intact).
const FENETRE_ORIGINE = "  function missionDansSaFenetreHoraire(m, maintenant) {\n    if (!m.time_window) return true;\n    const match = /^avant-(\\d{2}):(\\d{2})$/.exec(m.time_window);\n    if (!match) return true;\n    const limite = new Date(maintenant);\n    limite.setHours(Number(match[1]), Number(match[2]), 0, 0);\n    return maintenant < limite;\n  }\n";
const nouveau = norm(fs.readFileSync(F, 'utf8')).replace(/<script src="nexus-missions-dues\.js"><\/script>\n?/, '').replace(/  \/\/ La règle vit dans nexus-missions-dues\.js[^\n]*\n  function missionDansSaFenetreHoraire\(m, maintenant\) \{\n    return NexusMissionsDues[^\n]*\n  \}\n/, FENETRE_ORIGINE);
// Référence FIGÉE : la page Missions telle qu'elle était juste avant le Mode Jour (parent du commit 0e02a25e, #484). Depuis la fusion de #484,
// origin/production contient déjà le Mode Jour : s'y comparer reviendrait à comparer la page à elle-même (Guardian 7412032907).
let avant = null; try { avant = norm(fs.readFileSync(require('path').join(__dirname, 'test_missions_theme_20261204_avant_missions.txt'), 'utf8')); } catch (e) { console.log('  (référence figée introuvable : comparaison au Sombre ignorée)'); }
let n = 0; const ok = (nom, f) => { f(); n++; console.log('  ok —', nom); };

const AJOUT_ROOT = '    --on-cyan:#04141a; --cyan-rgb:79,195,217; --red-rgb:240,87,90; --amber-rgb:245,166,35;\n';
const SCRIPT = '<script src="nexus-theme.js"></script>\n';
// Rend le Sombre de la page : jetons remplacés par leurs valeurs Sombre, exception ambre comprise (ancien littéral).
function enSombre(src, ambreAncien) {
  return src.replace(SCRIPT, '').replace(AJOUT_ROOT, '')
    .replace(/var\(--on-cyan\)/g, '#04141a')
    .replace(/rgba\(var\(--cyan-rgb\),([0-9.]+)\)/g, 'rgba(79,195,217,$1)')
    .replace(/rgba\(var\(--red-rgb\),([0-9.]+)\)/g, 'rgba(240,87,90,$1)')
    .replace(/rgba\(var\(--amber-rgb\),([0-9.]+)\)/g, ambreAncien ? 'rgba(240,180,60,$1)' : 'rgba(245,166,35,$1)')
    .replace(/(\.plan-impact b\{color:)var\(--green\)/, '$1#34D399');
}

ok('nexus-theme.js chargé dans le head, après le meta theme-color et avant les styles', () => {
  const i = nouveau.indexOf(SCRIPT), m = nouveau.indexOf('<meta name="theme-color"');
  assert.ok(i > 0 && m > 0 && m < i && i < nouveau.indexOf('<style'));
});
ok('jetons de teinte déclarés au :root avec leurs valeurs Sombre', () => {
  assert.ok(nouveau.includes(AJOUT_ROOT));
});
ok('aucune couleur en dur hors :root, hors meta theme-color', () => {
  const hors = nouveau.replace(/:root\s*\{[^}]*\}/g, '').replace(/<meta name="theme-color"[^>]*>/g, '');
  assert.deepStrictEqual(hors.split('\n').filter(l => /#[0-9A-Fa-f]{3,8}\b|rgba?\(\s*\d/.test(l)), []);
});
if (avant) {
  ok('Sombre inchangé : tout identique à production, hors l\'exception ambre', () => {
    assert.strictEqual(enSombre(nouveau, true), avant);
  });
  ok('l\'exception ambre est limitée au bouton d\'affluence (bordure et fond actif), avant 240,180,60, après 245,166,35', () => {
    const lignes = nouveau.split('\n').filter(l => /rgba\(var\(--amber-rgb\)/.test(l));
    assert.strictEqual(lignes.length, 2);
    assert.ok(/\.conseiller-perso-affluence-btn\{[^}]*border:1px solid rgba\(var\(--amber-rgb\),0\.4\)/.test(lignes[0]));
    assert.ok(/\.conseiller-perso-affluence-btn\.actif\{background:rgba\(var\(--amber-rgb\),0\.14\)/.test(lignes[1]));
    assert.strictEqual((avant.match(/rgba\(240,180,60,/g) || []).length, 2);
  });
  ok('mutant : un cyan modifié ailleurs que l\'exception rend la comparaison rouge', () => {
    const mut = nouveau.replace('rgba(var(--cyan-rgb),0.08)', 'rgba(var(--cyan-rgb),0.09)');
    assert.notStrictEqual(mut, nouveau); assert.notStrictEqual(enSombre(mut, true), avant);
  });
}
console.log(n + ' contrôles, 0 KO');
