// Brief : légende RÉEL / DÉRIVÉ / ESTIMÉ en trois lignes alignées à gauche (Guardian 7444541909). Valeurs fictives.
// Sans Playwright : message et sortie 0.
const fs = require('fs'), path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) {
  try { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); } catch (e2) { console.log('SKIP — Playwright indisponible : épreuve navigateur non jouée'); process.exit(0); }
}
const BRIEF = fs.readFileSync(path.join(__dirname, 'NEXUS-Brief-v1.html'), 'utf8');
const css = (BRIEF.match(/<style>[\s\S]*?<\/style>/) || [''])[0];
const legende = BRIEF.match(/<div class="legend-line">[\s\S]*?<\/div>/)[0];
const note = BRIEF.match(/<div class="section-note brief-lectures-note">[\s\S]*?<\/div>/)[0];
let n = 0; const ok = (c, m) => { if (!c) throw new Error(m); n++; };
ok(!/&nbsp;·&nbsp;/.test(legende), 'plus de séparateur « · »');
ok(/>RÉEL<\/b><span>calculé directement à partir de données mesurées</.test(legende) && />DÉRIVÉ<\/b><span>interprétation croisant plusieurs signaux</.test(legende) && />ESTIMÉ<\/b><span>projection financière, pas une garantie</.test(legende), 'textes des définitions inchangés');
(async () => {
  let nav; try { nav = await chromium.launch(); } catch (e) { console.log('SKIP — Chromium indisponible'); return; }
  try {
    for (const theme of ['light', 'dark']) for (const w of [375, 1280]) {
      const page = await nav.newPage({ viewport: { width: w, height: 800 }, colorScheme: theme });
      await page.setContent('<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">' + css + '</head><body><div class="phone">' + note + legende + '</div></body></html>');
      const r = await page.evaluate(() => {
        const b = [...document.querySelectorAll('.legend-line > b')].map(e => e.getBoundingClientRect());
        const s = [...document.querySelectorAll('.legend-line > span')].map(e => e.getBoundingClientRect());
        const t = document.querySelector('.brief-lectures-note').getBoundingClientRect();
        return { b: b.map(x => [x.left, x.width, x.top]), s: s.map(x => [x.left, x.top]), note: t.left, ta: getComputedStyle(document.querySelector('.legend-line')).textAlign, deborde: document.documentElement.scrollWidth > innerWidth };
      });
      const id = theme + ' ' + w;
      ok(r.b.every(x => Math.abs(x[0] - r.note) < 1), id + ' : étiquettes alignées sur la note');
      ok(r.b.every(x => Math.abs(x[1] - r.b[0][1]) < 1), id + ' : étiquettes de même largeur');
      ok(r.s.every(x => Math.abs(x[0] - r.s[0][0]) < 1), id + ' : définitions dans une même colonne');
      ok(r.b.every((x, i) => Math.abs(x[2] - r.s[i][1]) < 4) && r.b[1][2] > r.b[0][2] && r.b[2][2] > r.b[1][2], id + ' : trois lignes, une par étiquette');
      ok(r.ta === 'left' && !r.deborde, id + ' : texte à gauche, sans débordement');
      await page.close();
    }
    console.log(n + ' vérifications OK');
  } catch (e) { console.error('ÉCHEC — ' + e.message); process.exitCode = 1; }
  finally { await nav.close(); }
})();
