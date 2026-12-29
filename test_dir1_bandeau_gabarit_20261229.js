// DIR-1 (recette de Guardian sur #767) : gabarit du bandeau des signaux.
// 1) Le bandeau a les mêmes bords gauche et droit que les cartes (gouttière de .brief-flux), en Nuit et en Jour, à 320, 390 et 1 280 px.
// 2) Le bouton flottant « Vue bureau » (nexus-desktop.js, que REV-0 retirera : non modifié ici) ne recouvre jamais « Mettre à jour les signaux » :
//    elementFromPoint au centre du bouton rend ce bouton, à 1 280 px, en haut de page et dans les cas de défilement (bandeau en bas de l'écran, bas de page).
// Le CSS est celui de la page réelle ; le bouton flottant est celui que nexus-desktop.js pose. Un mutant par correction.
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
let pw; try { pw = require('playwright'); } catch (e) { try { pw = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright'); } catch (e2) { pw = null; } }
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
let nbOk = 0, nbMutants = 0;
const ok = l => { nbOk++; console.log('OK : ' + l); };
function muter(src, de, vers) { const n = src.split(de).length - 1; if (n !== 1) throw new Error('ancre de mutant non unique (' + n + ') : ' + de.slice(0, 70)); return src.replace(de, () => vers); }

const PAGE = lire('NEXUS-Brief-v1.html');
const MODULE = lire('nexus-brief-signaux-etat.js');
const DESKTOP = lire('nexus-desktop.js');
const CSS = PAGE.match(/<style>([\s\S]*?)<\/style>/)[1];

async function mesurer(browser, css, largeur, theme, pleine) {
  const p = await browser.newPage({ viewport: { width: largeur, height: 800 } });
  const erreurs = []; p.on('pageerror', e => erreurs.push(String(e)));
  const rempli = Array.from({ length: 6 }, (_, i) => `<div class="section"><div class="section-title"><span>Bloc ${i}</span></div><div style="height:260px"></div></div>`).join('');
  await p.setContent(`<!doctype html><html data-theme="${theme}"><head><style>${css}</style></head><body><div id="briefRoot">`
    + `<section class="z2" style="height:760px">Performance (au-dessus du flux, comme dans la page)</section><div class="brief-flux"><div id="bandeauSignaux"></div><div class="section"><div class="risque-item" id="carte">Carte de risque</div></div>${rempli}</div></div>`
    + `<footer id="briefFooter">NEXUS Brief</footer></body></html>`);
  await p.addScriptTag({ content: MODULE });
  await p.evaluate(() => {
    const N = window.NexusBriefSignauxEtat;
    const jd = (i, f) => new Intl.DateTimeFormat('en-CA', { timeZone: f }).format(i);
    const ctx = { maintenant: new Date('2026-12-28T14:42:00Z'), fuseau: 'America/Martinique', jourDansFuseau: jd, peutMettreAJour: true };
    const s = (c, i) => ({ cle_signal: c, derniere_detection_le: i });
    const sx = [s('a', '2026-12-28T10:10:00Z'), s('b', '2026-12-21T10:10:00Z')];
    document.getElementById('bandeauSignaux').innerHTML = N.rendreBandeauHtml(N.decrireBandeau({ ...ctx, lectureOk: true, signaux: sx, affiches: sx }), null, ctx);
  });
  // le bouton flottant réel : posé par nexus-desktop.js (aucun autre script de la page n'est nécessaire à sa pose)
  await p.addScriptTag({ content: DESKTOP }).catch(() => {});
  await p.evaluate(() => { document.dispatchEvent(new Event('DOMContentLoaded')); });
  if (largeur >= 900) await p.waitForSelector('.nexus-vue-bureau-flottant', { timeout: 15000 }).catch(() => {}); else await p.waitForTimeout(300);
  // pleine largeur : sans colonne ni menu latéral (colonne de contenu aussi large que l'écran, cas où le bandeau atteint le coin du bouton flottant)
  if (pleine) await p.addStyleTag({ content: 'html,body{padding-left:0!important;margin-left:0!important;max-width:none!important;width:auto!important} body>*{margin-left:0!important;max-width:none!important} #briefRoot{margin:0!important;max-width:none!important;width:100%!important;padding-left:0!important}' });
  const r = await p.evaluate(() => {
    const box = el => { const r = el.getBoundingClientRect(); return { g: r.left, d: r.right, h: r.height, w: r.width }; };
    const band = document.querySelector('.signaux-bandeau'), carte = document.getElementById('carte'), btn = document.querySelector('.signaux-btn');
    const flo = document.querySelector('.nexus-vue-bureau-flottant');
    return { bande: box(band), carte: box(carte), bouton: box(btn), flo: flo ? box(flo) : null, floVisible: !!flo && getComputedStyle(flo).display !== 'none' };
  });
  // recouvrement : elementFromPoint au centre du bouton, dans plusieurs positions de défilement
  r.points = [];
  const positions = [['haut', () => window.scrollTo(0, 0)], ['bandeau en bas de l\'écran', () => { const b = document.querySelector('.signaux-btn'); window.scrollTo(0, 0); window.scrollTo(0, Math.max(0, b.getBoundingClientRect().top + window.scrollY - (window.innerHeight - 70))); }], ['bas de page', () => window.scrollTo(0, document.documentElement.scrollHeight)]];
  for (const [nom, fn] of positions) {
    await p.evaluate(fn); await p.waitForTimeout(150);
    r.points.push(await p.evaluate((nomPos) => {
      const b = document.querySelector('.signaux-btn'); const rc = b.getBoundingClientRect();
      const cy = rc.top + rc.height / 2; const visible = cy > 0 && cy < window.innerHeight;
      // le centre ET les quatre coins intérieurs (4 px) : un bouton recouvert par un coin n'est pas cliquable partout
      const pts = [[0.5, 0.5], [0, 0], [1, 0], [0, 1], [1, 1]].map(([fx, fy]) => [rc.left + (fx ? rc.width - 4 : 4) * (fx === 0.5 ? 0 : 1) + (fx === 0.5 ? rc.width / 2 : 0), rc.top + (fy === 0.5 ? rc.height / 2 : (fy ? rc.height - 4 : 4))]);
      const els = pts.map(([x, y]) => document.elementFromPoint(x, y));
      const bad = els.find(el => !(el === b || b.contains(el)));
      return { nom: nomPos, visible, ok: !visible || !bad, sur: bad ? (bad.className || bad.tagName) : null };
    }, nom));
  }
  r.erreurs = erreurs; await p.close(); return r;
}

async function suite(browser, css) {
  const echecs = [];
  for (const theme of ['nuit', 'jour']) for (const [w, pleine] of [[320, false], [390, false], [1280, false], [1280, true]]) {
    const r = await mesurer(browser, css, w, theme, pleine);
    const e = `${theme} ${w} px${pleine ? ' pleine largeur' : ''}`;
    if (Math.abs(r.bande.g - r.carte.g) > 0.5 || Math.abs(r.bande.d - r.carte.d) > 0.5) echecs.push(`${e} : bords du bandeau (${r.bande.g}, ${r.bande.d}) différents de ceux de la carte (${r.carte.g}, ${r.carte.d})`);
    if (r.bande.w > w + 0.5) echecs.push(`${e} : bandeau plus large que l'écran`);
    if (r.bouton.h < 43.5) echecs.push(`${e} : bouton de mise à jour sous 44 px (${r.bouton.h})`);
    if (w >= 900) {
      if (!r.floVisible) echecs.push(`${e} : le bouton flottant « Vue bureau » n'a pas été posé par nexus-desktop.js (la mesure ne prouverait rien)`);
      r.points.forEach(pt => { if (!pt.ok) echecs.push(`${e} : le bouton de mise à jour est recouvert (${pt.nom}) par ${pt.sur}`); });
    }
  }
  return echecs;
}

(async () => {
  if (process.env.MESURES) { const b=await pw.chromium.launch(); for (const th of ['nuit','jour']) for (const [w,p] of [[320,false],[390,false],[1280,false],[1280,true]]) { const r=await mesurer(b,CSS,w,th,p); console.log(th,w,p?'pleine':'','bandeau',r.bande.g.toFixed(1),r.bande.d.toFixed(1),'carte',r.carte.g.toFixed(1),r.carte.d.toFixed(1),'bouton',r.bouton.g.toFixed(1),r.bouton.d.toFixed(1),r.flo?('flottant '+r.flo.g.toFixed(1)+'-'+r.flo.d.toFixed(1)):''); } await b.close(); return; }
  if (!pw) { console.log('SKIP : Playwright indisponible, mesure de gabarit non exécutée'); return; }
  const browser = await pw.chromium.launch();
  try {
    const E0 = await suite(browser, CSS);
    assert.deepStrictEqual(E0, [], 'gabarit du bandeau :\n' + E0.join('\n'));
    ok('bandeau : mêmes bords que les cartes (320, 390, 1 280 px, Nuit et Jour), bouton 44 px, jamais recouvert par « Vue bureau » (haut, défilement, bas de page)');
    const mutants = [
      ['M-gabarit : gouttière du bandeau retirée', [['  #bandeauSignaux{padding:12px 20px 0; box-sizing:border-box;}', '']]],
      ['M-gabarit : gouttière réduite à 0 à droite', [['#bandeauSignaux{padding:12px 20px 0;', '#bandeauSignaux{padding:12px 0 0 20px;']]],
      ['M-recouvrement : le bouton reste à droite du texte (placement sous le texte retiré)', [['    .signaux-bandeau{justify-content:flex-start;}\n    .signaux-bandeau .signaux-texte{flex:1 1 100%;}', '']]],
      ['M-recouvrement : bouton à droite et réserve de bas de page retirés', [['    .signaux-bandeau{justify-content:flex-start;}\n    .signaux-bandeau .signaux-texte{flex:1 1 100%;}   /* le bouton passe sous le texte, à gauche : jamais dans le coin du bouton flottant */\n    #briefFooter{padding-bottom:84px;}\n', '']]],
    ];
    for (const [nom, [[de, vers]]] of mutants) {
      const E = await suite(browser, muter(CSS, de, vers));
      assert.ok(E.length > 0, 'MUTANT SURVIVANT : ' + nom); nbMutants++; ok('mutant tué : ' + nom + ' (' + E.length + ' rouge)');
    }
  } finally { await browser.close(); }
  console.log(`\n${nbOk} épreuves OK, ${nbMutants} mutants tués.`);
})().catch(e => { console.error(e); process.exit(1); });
