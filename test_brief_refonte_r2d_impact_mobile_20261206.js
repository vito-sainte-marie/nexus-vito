// Refonte Brief R2-d : aucun texte du bloc Impact ne dépasse sa boîte, à 375 et 1280 px ; le montant en euros reste sur une ligne ; une valeur textuelle longue revient à la ligne.
const fs = require('fs'), path = require('path'), vm = require('vm');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { try { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); } catch (e2) { console.log('SKIP — Playwright indisponible'); process.exit(0); } }
const D = __dirname, page = fs.readFileSync(path.join(D, 'NEXUS-Brief-v1.html'), 'utf8');
const g = { console }; g.window = g; g.globalThis = g; vm.createContext(g); vm.runInContext(fs.readFileSync(path.join(D, 'nexus-impact-natures.js'), 'utf8'), g);
const i = page.indexOf('function renderImpact'), j = page.indexOf('// RAPPORT PDF', i);
const f = vm.runInContext('(' + page.slice(i, j).replace(/\n\s*\/\/ -+\s*$/, '').replace(/^function renderImpact/, 'function') + ')', g);
const css = [...page.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n');
const d = (moteur, ruleId, impact_eur) => ({ moteur, ruleId, impact_eur });
const LONG = '4/12 moteurs NEXUS ont contribué à cette synthèse aujourd\'hui.';
const natures = g.NexusImpactNatures.ventiler([d('produits', 'R4-RENFORT-A', 1250), d('marge', 'R5-MARGE-ECART', 400), d('stock', 'R-STOCK-RAYON', 90), d('caisse', 'R-CAISSE-ECART', 12.5), d('fdj', 'FDJ-ECART-CAISSE', 30), d('x', 'y', 8)]);
(async () => {
  const b = await chromium.launch(); let n = 0, ko = 0;
  for (const w of [375, 1280]) for (const th of ['sombre', 'jour']) for (const [nom, nat] of [['ventilé', natures], ['vide', []]]) {
    const p = await b.newPage({ viewport: { width: w, height: 700 } });
    await p.addInitScript(t => localStorage.setItem('nexus_theme', t), th);
    await p.setContent(`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>${css}</style><body><div class=phone style="padding:12px">${f({ impact: { natures: nat, delai: 'Cette semaine', confianceGlobale: LONG } })}</div>`);
    const r = await p.evaluate(() => {
      const sec = document.querySelector('.section').getBoundingClientRect();
      const hors = [...document.querySelectorAll('.section *')].filter(e => { const b = e.getBoundingClientRect(); return b.width && (b.right > sec.right + 1 || b.left < sec.left - 1 || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline'); }).map(e => e.className || e.tagName);
      const montants = [...document.querySelectorAll('.impact-montant')].map(e => { const rg = document.createRange(); rg.selectNodeContents(e); return rg.getClientRects().length === 1 && getComputedStyle(e).whiteSpace === 'nowrap'; });
      const fiab = [...document.querySelectorAll('.impact-meta-row')].find(e => /Fiabilité de la synthèse/.test(e.textContent)).querySelector('.impact-meta-val');
      return { hors, montantsUneLigne: montants.every(Boolean), fiabComplet: fiab.getBoundingClientRect().right <= sec.right + 1, defil: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    const bon = r.hors.length === 0 && r.montantsUneLigne && r.fiabComplet && r.defil <= 0;
    n++; if (!bon) { ko++; process.exitCode = 1; console.log('  FAIL ' + w + ' ' + th + ' ' + nom + ' ' + JSON.stringify(r)); } else console.log('  ok   ' + w + ' ' + th + ' ' + nom);
    if (process.env.CAPTURES_DIR && th === 'sombre' && nom === 'ventilé') await p.screenshot({ path: path.join(process.env.CAPTURES_DIR, 'r2d-impact-' + w + '.png') });
    await p.close();
  }
  await b.close(); console.log(`\n${n - ko} réussies, ${ko} en échec`);
})();
