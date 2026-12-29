// REV-B correctif de recette (Guardian 8191253336) : la police du niveau d'une cuve se lit sur la VALEUR CALCULÉE (getComputedStyle), pas sur la règle déclarée.
// Cause : nexus-carburants-mobile-polish-v2.js injecte à l'exécution `.carb-pct2,.carb-stat-row .val,...{font-family:var(--mono)!important}` ; le test du graphisme (#769) lisait la règle
// déclarée de la page, donc ne voyait pas cette règle ajoutée après le chargement. Ici : la VRAIE page est chargée (Chromium, réseau coupé, fichiers du dépôt servis), le VRAI script de finition
// est exécuté, puis on lit la police de l'élément réel de la carte, en Nuit et en Jour. Un mutant par cas. Valeurs fictives. Aucune base, aucune horloge.
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const PAGE = fs.readFileSync(path.join(__dirname, 'NEXUS-Carburants-Pilotage-v1.html'), 'utf8');
const POLISH = fs.readFileSync(path.join(__dirname, 'nexus-carburants-mobile-polish-v2.js'), 'utf8');
function muter(src, de, vers) { const n = src.split(de).length - 1; if (n !== 1) throw new Error('ancre de mutant absente ou non unique (' + n + ') : ' + de.slice(0, 70)); return src.replace(de, () => vers); }
function fonction(src, nom) { const i = src.indexOf('  function ' + nom + '('); if (i < 0) throw new Error('fonction absente : ' + nom); return src.slice(i, src.indexOf('\n  }\n', i) + 5); }

async function main() {
  let pw; try { pw = require('playwright'); } catch (e) { try { pw = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright'); } catch (e2) { console.log('SAUT : Playwright indisponible'); return; } }
  const nav = await pw.chromium.launch();
  async function lire(src, theme, script) {
    const ctx = await nav.newContext({ viewport: { width: 390, height: 900 } });
    const p = await ctx.newPage();
    p.on('pageerror', () => {});
    await p.route('**/*', (r) => {
      const u = new URL(r.request().url());
      if (u.hostname !== 'nexus.test') return r.abort();
      const nom = decodeURIComponent(u.pathname.slice(1));
      if (nom === 'NEXUS-Carburants-Pilotage-v1.html') return r.fulfill({ contentType: 'text/html; charset=utf-8', body: src });
      const f = path.join(__dirname, nom);
      if (!f.startsWith(__dirname) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ contentType: /\.js$/.test(nom) ? 'text/javascript' : 'text/css', body: fs.readFileSync(f) });
    });
    await p.goto('http://nexus.test/NEXUS-Carburants-Pilotage-v1.html', { waitUntil: 'domcontentloaded' });
    await p.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
    const fnSrc = (src.match(/  function fmtL\([\s\S]*?\n/)[0]) + fonction(src, 'htmlNiveauCuve');
    await p.evaluate((js) => {
      const f = new Function(js + '; return htmlNiveauCuve;')();
      const zone = document.createElement('div'); zone.id = 'banc';
      zone.innerHTML = '<div class="situation-grid"><div class="carb-carte2" id="cc">' + f(0.62, 0.6, 12400, 'var(--carb-id-go)') + '<div class="carb-bloc-titre">Contrôle du jour</div><div class="carb-stat-row"><span class="lbl">Écart</span><span class="val">+12 L</span></div><div class="carb-ventes-ligne"><span>Vendu hier</span><span class="val">1 240 L</span></div><div class="carb-ventes-ligne carb-ventes-moyenne"><span>Moyenne vendue</span><span class="val">1 180 L</span></div><div class="carb-bloc-autonomie"><div class="carb-autonomie-bloc"><span class="val">3,2 jours</span></div></div></div></div><table class="stock-table"><tr><td>Premier</td><td id="stk">12</td></tr></table><div class="historique-pz-valeurs" id="hpz">10 L</div>';
      document.body.appendChild(zone);
    }, fnSrc);
    if (script) await p.addScriptTag({ content: script });
    await p.waitForTimeout(150); // le script de finition applique son CSS à la prochaine image
    const r = await p.evaluate(() => {
      const fam = (s) => getComputedStyle(document.querySelector('#cc ' + s)).fontFamily;
      const nb = (s) => getComputedStyle(document.querySelector('#cc ' + s)).fontVariantNumeric;
      return { pct: fam('.carb-pct2'), litres: fam('.carb-litres'), ecart: fam('.carb-stat-row .val'), ecartNum: nb('.carb-stat-row .val'), ventes: fam('.carb-ventes-ligne:not(.carb-ventes-moyenne) .val'), ventesNum: nb('.carb-ventes-ligne:not(.carb-ventes-moyenne) .val'),
        moyenne: fam('.carb-ventes-moyenne .val'), titre: fam('.carb-bloc-titre'), autonomie: fam('.carb-autonomie-bloc .val'),
        stock: getComputedStyle(document.getElementById('stk')).fontFamily, hist: getComputedStyle(document.getElementById('hpz')).fontFamily, polish: !!document.getElementById('nexus-carburants-mobile-polish-v2-css') };
    });
    await ctx.close(); return r;
  }
  const verifier = (r) => {
    assert(r.polish, 'le script de finition n\'a pas injecté son CSS (le banc ne reproduit pas la page)');
    assert(/Plex Sans/.test(r.pct) && !/Mono/.test(r.pct), 'pourcentage pas en Plex Sans (valeur calculée) : ' + r.pct);
    assert(/Plex Sans/.test(r.litres) && !/Mono/.test(r.litres), 'litres pas en Plex Sans (valeur calculée) : ' + r.litres);
    const sans = (v, nom) => assert(/Plex Sans/.test(v) && !/Mono/.test(v), nom + ' pas en Plex Sans (valeur calculée) : ' + v);
    const mono = (v, nom) => assert(/Plex Mono/.test(v), nom + ' doit rester en mono (valeur calculée) : ' + v);
    sans(r.ecart, 'valeur de .carb-stat-row .val'); sans(r.ventes, 'valeur de .carb-ventes-ligne .val'); sans(r.moyenne, 'valeur de la moyenne vendue');
    assert(/tabular-nums/.test(r.ecartNum) && /tabular-nums/.test(r.ventesNum), 'chiffres non tabulaires sur les valeurs de ventes et de contrôle');
    mono(r.titre, 'petit titre de rubrique (.carb-bloc-titre)');
    mono(r.autonomie, '.carb-autonomie-bloc .val (hors lot : le gérant n\'a pas tranché)');
    mono(r.stock, '.stock-table td:not(:first-child) (hors lot, listé)'); mono(r.hist, '.historique-pz-valeurs (hors lot, listé)');
  };
  let nbMut = 0;
  try {
    for (const th of ['sombre', 'jour']) { verifier(await lire(PAGE, th, POLISH)); }
    console.log('OK : niveau et valeurs de ventes et de contrôle en Plex Sans tabulaire, titres de rubrique, autonomie, tableau de stock et historique restés en mono, valeurs CALCULÉES sur la vraie page, Nuit et Jour');
    const REGLE = '.carb-bloc-niveau .carb-pct2, .carb-bloc-niveau .carb-litres{font-family:var(--sans) !important;';
    const VAL = '.carb-carte2 .carb-stat-row .val, .carb-carte2 .carb-ventes-ligne .val{font-family:var(--sans) !important;';
    const mutants = [
      ['règle REV-B du niveau retirée (.carb-pct2 et .carb-litres)', PAGE.replace(/  \.carb-bloc-niveau \.carb-pct2, \.carb-bloc-niveau \.carb-litres\{[^}]*\}\n/, ''), POLISH],
      ['règle REV-B du niveau sans !important (état de la recette en ligne)', muter(PAGE, REGLE, REGLE.replace(' !important', '')), POLISH],
      ['sélecteur .carb-pct2 seul retiré de la règle du niveau', muter(PAGE, '.carb-bloc-niveau .carb-pct2, .carb-bloc-niveau .carb-litres{font-family:var(--sans) !important;', '.carb-bloc-niveau .carb-litres{font-family:var(--sans) !important;'), POLISH],
      ['sélecteur .carb-litres seul retiré de la règle du niveau', muter(PAGE, '.carb-bloc-niveau .carb-pct2, .carb-bloc-niveau .carb-litres{font-family:var(--sans) !important;', '.carb-bloc-niveau .carb-pct2{font-family:var(--sans) !important;'), POLISH],
      ['.carb-stat-row .val retiré de la règle des valeurs', muter(PAGE, VAL, '.carb-carte2 .carb-ventes-ligne .val{font-family:var(--sans) !important;'), POLISH],
      ['.carb-ventes-ligne .val retiré de la règle des valeurs', muter(PAGE, VAL, '.carb-carte2 .carb-stat-row .val{font-family:var(--sans) !important;'), POLISH],
      ['règle des valeurs sans !important', muter(PAGE, VAL, VAL.replace(' !important', '')), POLISH],
      ['règle des valeurs sans préfixe .carb-carte2 (perd contre le script)', muter(PAGE, VAL, '.carb-stat-row .val, .carb-ventes-ligne .val{font-family:var(--sans) !important;'), POLISH],
      ['.carb-pct2 remis dans la liste mono avec priorité supérieure', PAGE, muter(POLISH, '.carb-pct2,.carb-stat-row .val', '.carb-bloc-niveau .carb-pct2,.carb-stat-row .val')],
      ['liste mono élargie à .carb-litres', PAGE, muter(POLISH, '.carb-pct2,.carb-stat-row .val', '.carb-bloc-niveau .carb-litres,.carb-pct2,.carb-stat-row .val')],
      ['liste mono élargie aux valeurs de ventes', PAGE, muter(POLISH, '.carb-pct2,.carb-stat-row .val', '.carb-carte2 .carb-ventes-ligne .val,.carb-carte2 .carb-stat-row .val,.carb-pct2,.carb-stat-row .val')],
      ['petit titre de rubrique passé en sans', muter(PAGE, VAL, VAL.replace('.carb-carte2 .carb-ventes-ligne .val{', '.carb-carte2 .carb-ventes-ligne .val, .carb-carte2 .carb-bloc-titre{')), POLISH],
      ['.carb-autonomie-bloc .val passé en sans par le lot', muter(PAGE, VAL, VAL.replace('.carb-carte2 .carb-ventes-ligne .val{', '.carb-carte2 .carb-ventes-ligne .val, .carb-carte2 .carb-autonomie-bloc .val{')), POLISH],
      ['tableau de stock passé en sans par le lot', muter(PAGE, VAL, VAL.replace('.carb-carte2 .carb-ventes-ligne .val{', '.carb-carte2 .carb-ventes-ligne .val, table.stock-table td:not(:first-child){')), POLISH],
      ['historique du point zéro passé en sans par le lot', muter(PAGE, VAL, VAL.replace('.carb-carte2 .carb-ventes-ligne .val{', '.carb-carte2 .carb-ventes-ligne .val, div.historique-pz-valeurs{')), POLISH],
      ['chiffres des valeurs non tabulaires', muter(PAGE, VAL + ' font-variant-numeric:tabular-nums;}', VAL + ' font-variant-numeric:normal;}'), POLISH]
    ];
    const res = await Promise.all(mutants.map(async ([lib, src, scr]) => {
      let rouge = false;
      for (const th of ['sombre', 'jour']) { try { verifier(await lire(src, th, scr)); } catch (e) { rouge = true; } }
      return [lib, rouge];
    }));
    res.forEach(([lib, rouge]) => { assert(rouge, 'le mutant « ' + lib + ' » n\'est PAS détecté'); nbMut++; });
    console.log('1 épreuve (Nuit et Jour), ' + nbMut + ' mutants détectés, 0 rouge');
  } finally { await nav.close(); }
}
main().then(() => process.exit(0), (e) => { console.error('ROUGE : ' + (e && e.stack || e)); process.exit(1); });
