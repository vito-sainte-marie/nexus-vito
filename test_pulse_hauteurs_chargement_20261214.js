// Remesure de #567 (Guardian 7700121228) : priorités à cinq lignes réservées, pied de page de Produits invisible pendant le chargement, Brief : règles CH-1 identiques à avant le déplacement.
'use strict';
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const S = { app: lire('NEXUS-App-v1.html'), prod: lire('NEXUS-Produits-v1.html'), brief: lire('NEXUS-Brief-v1.html'), sk: lire('nexus-skeleton.css') };
let AVANT = null; try { AVANT = execSync('git show 3a87666e:NEXUS-Brief-v1.html', { cwd: __dirname, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 28 }); } catch (e) { /* clone sans l'historique : comparaison ignorée */ }
const compact = (s) => s.replace(/\s+/g, '').replace(/;}/g, '}');

function verifier(s) {
  const r = [];
  r.push(['priorités : la liste porte la classe de réserve dès le HTML (premier rendu), cinq lignes (44 px bureau, 48 px mobile, interstices de 2 px)', /<ul class="priorites-liste priorites-reservees" id="entreprisePriorites"/.test(s.app) && /#entreprisePriorites\.priorites-reservees\{min-height:calc\(5 \* 44px \+ 4 \* 2px\);\}/.test(s.app) && /body:not\(\.nexus-desktop\) #entreprisePriorites\.priorites-reservees\{min-height:calc\(5 \* 48px \+ 4 \* 2px\);\}/.test(s.app)]);
  r.push(['priorités : la réserve tombe à la mise à jour de la Marge (signauxEnAttente false), une seule fois, jamais avant', /renderPriorites\(priorites\);\s*document\.getElementById\('entreprisePriorites'\)\.classList\.toggle\('priorites-reservees', !!signauxEnAttente\);/.test(s.app)]);
  r.push(['priorités : le plafond du moteur est bien de cinq lignes', /const MAX_LIGNES = 5;/.test(lire('nexus-pulse-priorites.js'))]);
  r.push(['Produits : pied de page invisible tant que l\'accueil est en wait ou loading, rendu visible ensuite (visibility, comme le Brief)', /body:has\(#syntheseAccueil\[data-state="wait"\], #syntheseAccueil\[data-state="loading"\]\) footer\{visibility:hidden;\}/.test(s.prod)]);
  r.push(['Brief : la ligne cyan a sa hauteur et sa marge dans nexus-skeleton.css, feuille bloquante du head posée avant l\'élément', (() => { const sk = compact(s.sk); const i = s.brief.indexOf('<link rel="stylesheet" href="nexus-skeleton.css'), h = s.brief.indexOf('</head>'), e = s.brief.indexOf('<div class="ch-ligne"'); return sk.includes('.ch-ligne{position:relative;z-index:2;height:2px;margin:-2px28px0;') && i > 0 && i < h && h < e && !/<link[^>]*nexus-skeleton\.css[^>]*(media=|onload=|rel="preload")/.test(s.brief); })()]);
  if (AVANT) {
    const regles = ['.ch-squelette .z2{', '.ch-lectures{', '.ch-bloc{', '.ch-moyen{', '.ch-grand{', '.ch-squelette .z2-pied{', '.rubrique{'];
    regles.forEach((p) => { const pick = (t) => (t.split('\n').find((l) => l.trim().startsWith(p)) || null); r.push(['Brief : règle « ' + p + ' » présente et identique à 3a87666e', pick(AVANT) !== null && pick(s.brief) === pick(AVANT)]); });
    const hauteurs = ['#briefRoot.nsk-sec[data-state="wait"], #briefRoot.nsk-sec[data-state="loading"]{min-height:70vh;}', '#nexus-header.nx-entete{min-height:148px;', '#nexus-header{min-height:120px;'];
    hauteurs.forEach((h) => r.push(['Brief : hauteur réservée « ' + h.slice(0, 40) + ' » inchangée', AVANT.includes(h) && s.brief.includes(h)]));
  }
  return r;
}
console.log('Hauteurs au chargement : priorités, Produits, Brief (14/12/2026)');
verifier(S).forEach(([m, c]) => ok(c, m));
const MUT = [
  ['priorités sans classe dans le HTML', (s) => ({ ...s, app: s.app.replace('<ul class="priorites-liste priorites-reservees" id="entreprisePriorites"', '<ul class="priorites-liste" id="entreprisePriorites"') })],
  ['réserve de trois lignes seulement', (s) => ({ ...s, app: s.app.replace('#entreprisePriorites.priorites-reservees{min-height:calc(5 * 44px + 4 * 2px);}', '#entreprisePriorites.priorites-reservees{min-height:calc(3 * 44px + 2 * 2px);}') })],
  ['la classe n\'est jamais retirée', (s) => ({ ...s, app: s.app.replace("toggle('priorites-reservees', !!signauxEnAttente)", "add('priorites-reservees')") })],
  ['pied de page de Produits visible pendant le chargement', (s) => ({ ...s, prod: s.prod.replace('footer{visibility:hidden;}', 'footer{}') })],
  ['feuille du squelette chargée en différé', (s) => ({ ...s, brief: s.brief.replace('<link rel="stylesheet" href="nexus-skeleton.css', '<link rel="stylesheet" media="print" onload="this.media=\'all\'" href="nexus-skeleton.css') })],
  ['ligne cyan sans sa marge', (s) => ({ ...s, sk: s.sk.replace('margin:-2px 28px 0;', 'margin:0 28px 0;') })],
];
for (const [nom, f] of MUT) { const s2 = f(S); if (JSON.stringify(s2) === JSON.stringify(S)) throw new Error('mutant sans effet : ' + nom); ok(verifier(s2).some(([, c]) => !c), 'mutant « ' + nom + ' » : détecté'); }
console.log(n + ' épreuves');
