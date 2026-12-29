// Décision du gérant du 14/12/2026 (Guardian 7699241551 et 7699263093, référentiel v1.2) : le traitement de chargement CH-1 du Brief devient le composant commun de toutes les
// pages Reveal : durées par défaut 300 ms (apparition), 450 ms (compteur), 1 800 ms (reflet) ; ligne cyan d'en-tête liée à la section racine (data-racine).
'use strict';
const fs = require('fs'), path = require('path');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }

const SRC = { mouv: lire('nexus-mouvement.css'), sk: lire('nexus-skeleton.css'), rv: lire('nexus-reveal.js'), brief: lire('NEXUS-Brief-v1.html'), app: lire('NEXUS-App-v1.html'),
  prod: lire('NEXUS-Produits-v1.html'), gal: lire('Reveal-Galerie-v1.html'), ref: lire('docs/conception/NEXUS-REFERENTIEL-CONCEPTION.md'), skill: lire('.claude/skills/nexus-design-experience/SKILL.md') };
const PAGES = { Pulse: 'app', Brief: 'brief', Produits: 'prod', Galerie: 'gal' };
const sel = '[data-racine][data-state="wait"],[data-racine][data-state="loading"],[data-racine][data-state="refresh"]';

// Les déclarations que le Brief portait localement (état d'avant, relevé dans NEXUS-Brief-v1.html du 13/12) : le rendu doit rester identique.
const AVANT = {
  base: 'position:relative;z-index:2;height:2px;margin:-2px 28px 0;border-radius:2px;overflow:hidden;background:transparent;pointer-events:none',
  apres: 'content:"";position:absolute;top:0;bottom:0;left:0;width:34%;background:var(--cyan);opacity:0;transform:translateX(-100%)',
  actif: 'background:color-mix(in srgb,var(--cyan) 18%,transparent)',
  anim: 'opacity:1;animation:ch-ligne var(--m-d-sweep,1800ms) var(--m-ease-bar,cubic-bezier(.5,0,.5,1)) infinite',
  cle: 'from{transform:translateX(-100%)}to{transform:translateX(300%)}',
  reduit: 'animation:none;transform:none;width:100%;opacity:.5',
};
const compact = (s) => s.replace(/\s+/g, '').replace(/;}/g, '}');

function verifier(S) {
  const res = [];
  const tok = (css, nom) => { const m = new RegExp('--' + nom + ':(\\d+)ms').exec(css); return m ? Number(m[1]) : null; };
  res.push(['jetons par défaut : apparition 300 ms, compteur 450 ms, reflet 1 800 ms', tok(S.mouv, 'm-d-reveal') === 300 && tok(S.mouv, 'm-d-count') === 450 && tok(S.mouv, 'm-d-sweep') === 1800]);
  res.push(['valeurs de repli de nexus-reveal.js et de nexus-skeleton.css alignées sur les jetons', /REVEAL: 300, COUNT: 450/.test(S.rv) && /var\(--m-d-sweep,1800ms\)/.test(S.sk) && /var\(--m-d-reveal,300ms\)/.test(S.sk) && !/600ms|2200ms/.test(S.sk)]);
  const sk = compact(S.sk);
  res.push(['composant commun : la ligne cyan est définie dans nexus-skeleton.css, liée à data-racine, avec les mêmes déclarations que celles du Brief d\'avant',
    sk.includes('.ch-ligne{' + compact(AVANT.base) + '}') && sk.includes('.ch-ligne::after{' + compact(AVANT.apres) + '}')
    && sk.includes('body:has(' + compact(sel) + ').ch-ligne{' + compact(AVANT.actif) + '}') && sk.includes('body:has(' + compact(sel) + ').ch-ligne::after{' + compact(AVANT.anim) + '}')
    && sk.includes('@keyframesch-ligne{' + compact(AVANT.cle) + '}')]);
  res.push(['mouvement réduit : ligne fixe, sans animation ; impression : ligne masquée', sk.includes('@media(prefers-reduced-motion:reduce){body:has(' + compact(sel) + ').ch-ligne::after{' + compact(AVANT.reduit) + '}}') && sk.includes('@media print{.ch-ligne{display:none}}'.replace(/\s+/g, ''))]);
  res.push(['la ligne ne cite aucune durée ni couleur en dur (jetons --m-d-sweep, --m-ease-bar, --cyan)', !/\.ch-ligne[^}]*\d+ms/.test(S.sk.replace(/var\(--[a-z-]+,\s*[^)]*\)/g, 'var(--x)')) && !/\.ch-ligne[^}]*#[0-9a-fA-F]{3,6}\b/.test(S.sk)]);
  // Pages
  Object.entries(PAGES).forEach(([nom, cle]) => {
    const p = S[cle];
    res.push([nom + ' : ligne cyan posée, section racine marquée data-racine, composants communs chargés', /<div class="ch-ligne" aria-hidden="true"><\/div>/.test(p) && /data-racine/.test(p) && /nexus-skeleton\.css\?v=/.test(p) && /nexus-mouvement\.css\?v=/.test(p)]);
    res.push([nom + ' : aucune durée ni règle de la ligne en dur dans la page (pas de jeton redéclaré, pas de .ch-ligne{)', !/--m-d-(reveal|count|sweep)\s*:/.test(p.replace(/<!--[\s\S]*?-->/g, '')) && !/\.ch-ligne\s*(::after)?\s*\{/.test(p) && !/@keyframes ch-ligne/.test(p)]);
  });
  res.push(['Brief : la section racine est #briefRoot (data-racine), la ligne est posée avant elle', /<div class="ch-ligne" aria-hidden="true"><\/div>\s*\n?[\s\S]{0,200}<div id="briefRoot" class="nsk-sec" data-racine data-state="wait"/.test(S.brief)]);
  res.push(['Pulse : la section racine est #entrepriseCard', /id="entrepriseCard" data-racine data-state="wait"/.test(S.app)]);
  res.push(['Produits : la section racine est #syntheseAccueil', /id="syntheseAccueil" data-racine data-state="wait"/.test(S.prod)]);
  res.push(['Brief : les animations d\'arrivée gardent les jetons (ch-arrivee lit --m-d-reveal)', /\.ch-arrivee\{animation:ch-arrivee var\(--m-d-reveal\)/.test(S.brief.replace(/\s+/g, ' ').replace(/ \{/g, '{'))]);
  // Doctrine
  res.push(['référentiel : version 1.2 du 14/12/2026, durées 300, 450 et 1 800 ms, ligne cyan, décision du gérant', /Version 1\.2 du 14\/12\/2026/.test(S.ref) && /300 ms par défaut \(`--m-d-reveal`\)/.test(S.ref) && /450 ms au plus \(`--m-d-count`\)/.test(S.ref) && /1 800 ms/.test(S.ref) && /7b\. Chargement/.test(S.ref)]);
  res.push(['référentiel : le seuil de la règle 7 (600 ms ajoutées au plus à la page complète) ne change pas', /7\. Une animation qui allonge la page complète de plus de 600 ms est refusée/.test(S.ref)]);
  res.push(['skill : mêmes valeurs et version 1.2', /révélation 300 ms/.test(S.skill) && /450 ms au plus/.test(S.skill) && /v1\.2/.test(S.skill) && !/v1\.1/.test(S.skill)]);
  return res;
}
console.log('Chargement CH-1 commun à toutes les pages Reveal (14/12/2026)');
verifier(SRC).forEach(([m, c]) => ok(c, m));

// Les pages qui chargent nexus-reveal.js ont toutes la ligne et le composant (Pulse, Brief, Cockpit, Produits, Galerie, Optima).
const htmls = fs.readdirSync(__dirname).filter((f) => /\.html$/.test(f));
// ÉCART DÉCLARÉ (SUIVI-PAGES-CONSULTEES, incrément 3) : NEXUS-Pages-Consultees-v1.html est une page Reveal de plus (squelette, ligne cyan et composant communs, comme Mise en route).
// ÉCART DÉCLARÉ (CONTROLE-CATALOGUE, CC-4) : NEXUS-Catalogue-Anomalies-v1.html est une page Reveal de plus (même modèle que Pages consultées : squelette, ligne cyan et composant communs).
// ÉCART DÉCLARÉ (MULTISITE-C1, 18/12/2026) : NEXUS-Mise-En-Route-v1.html est une page Reveal de plus ; elle porte la ligne cyan et le composant commun.
const reveal = htmls.filter((f) => /nexus-reveal\.js/.test(lire(f)));
ok(JSON.stringify(reveal.sort()) === JSON.stringify(['NEXUS-Achats-v1.html', 'NEXUS-App-v1.html', 'NEXUS-Brief-v1.html', 'NEXUS-Catalogue-Anomalies-v1.html', 'NEXUS-Cockpit-v2.html', 'NEXUS-Mise-En-Route-v1.html', 'NEXUS-Pages-Consultees-v1.html', 'NEXUS-Produits-v1.html', 'Reveal-Galerie-v1.html']), 'pages Reveal d\'aujourd\'hui : ' + reveal.join(', '));
ok(reveal.every((f) => /class="ch-ligne"/.test(lire(f))), 'chacune porte la ligne cyan');
// REV-A (29/12/2026, option B de Guardian) : Anomalies du catalogue est GELÉE, son ?v= n'est pas bumpé ; la règle « une seule étiquette » vaut pour les autres pages.
const GELEES_REVEAL = ['NEXUS-Catalogue-Anomalies-v1.html'];
const versions = (re) => new Set(htmls.filter((f) => GELEES_REVEAL.indexOf(f) < 0).flatMap((f) => (lire(f).match(re) || [])));
ok(versions(/nexus-(mouvement|skeleton)\.css\?v=[^"]+/g).size === 2 && versions(/nexus-reveal\.js\?v=[^"]+/g).size === 1, 'une seule étiquette de version par composant sur toutes les pages (cache invalidé partout)');

// Mutants
const MUT = [
  ['apparition remise à 600 ms', (S) => ({ ...S, mouv: S.mouv.replace('--m-d-reveal:300ms', '--m-d-reveal:600ms') })],
  ['compteur sans jeton', (S) => ({ ...S, mouv: S.mouv.replace('--m-d-count:450ms', '') })],
  ['reflet remis à 2 200 ms', (S) => ({ ...S, mouv: S.mouv.replace('--m-d-sweep:1800ms', '--m-d-sweep:2200ms') })],
  ['la ligne perd sa règle de mouvement réduit', (S) => ({ ...S, sk: S.sk.replace('animation:none;transform:none;width:100%;opacity:.5', 'opacity:.5') })],
  ['le Brief redéclare ses durées', (S) => ({ ...S, brief: S.brief.replace('<style>', '<style>:root{--m-d-reveal:300ms;}') })],
  ['le Brief garde sa propre règle de ligne', (S) => ({ ...S, brief: S.brief.replace('</style>', '.ch-ligne{height:2px;}</style>') })],
  ['Pulse sans section racine marquée', (S) => ({ ...S, app: S.app.replace('id="entrepriseCard" data-racine', 'id="entrepriseCard"') })],
  ['Produits sans ligne', (S) => ({ ...S, prod: S.prod.replace('<div class="ch-ligne" aria-hidden="true"></div>', '') })],
  ['ligne en couleur codée en dur', (S) => ({ ...S, sk: S.sk.replace('.ch-ligne::after{content:"";position:absolute;top:0;bottom:0;left:0;width:34%;background:var(--cyan)', '.ch-ligne::after{content:"";position:absolute;top:0;bottom:0;left:0;width:34%;background:#00ffff') })],
  ['référentiel resté en 1.1', (S) => ({ ...S, ref: S.ref.replace('Version 1.2 du 14/12/2026', 'Version 1.1 du 29/11/2026') })],
];
for (const [nom, f] of MUT) {
  const S2 = f(SRC); if (JSON.stringify(S2) === JSON.stringify(SRC)) throw new Error('le mutant « ' + nom + ' » ne change rien');
  ok(verifier(S2).some(([, c]) => !c), 'mutant « ' + nom + ' » : détecté');
}
console.log(n + ' épreuves');
