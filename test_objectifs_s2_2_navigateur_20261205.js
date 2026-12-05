// Brief v4 lot S2.2 : preuve dans un vrai navigateur (Playwright Chromium) de la simulation « Mes objectifs ».
// Même câblage que la page (rendu par fusion au change et à la sortie du champ). Valeurs fictives. Sans Playwright : message et sortie 0.
const http = require('http'), fs = require('fs'), path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) {
  try { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); } catch (e2) { console.log('SKIP — Playwright indisponible : épreuve navigateur non jouée'); process.exit(0); }
}
const racine = __dirname;
const css = fs.readFileSync(path.join(racine, 'NEXUS-Objectifs-Station-v1.html'), 'utf8').split('<style>')[1].split('</style>')[0];
const harnais = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>:root{--t-bg:#0b0f14;--t-panel:#141a22;--t-raised:#1b232d;--t-line:#2a3441;--t-text:#e8edf3;--t-mid:#8a96a5;--t-cyan:#22d3ee;--t-amber:#f5a524;--t-green:#34d399} body{background:var(--t-bg);color:var(--t-text);font:14px system-ui;margin:0;padding:0 16px}</style><style>${css}</style></head><body><main id="p-simuler"></main>
<script src="nexus-objectifs-moteur.js"></script><script src="nexus-objectifs-simulation.js"></script><script src="nexus-objectifs-ecran.js"></script><script src="nexus-objectifs-simuler.js"></script>
<script>
const jours=(d,n,v)=>{const o=[];const x=new Date(d+'T00:00:00Z');for(let i=0;i<n;i++){o.push({date:x.toISOString().slice(0,10),valeur:v});x.setUTCDate(x.getUTCDate()+1);}return o;};
const M=NexusObjectifsSimuler; let SIM=M.init({station:'s',aujourdhui:'2026-12-05',series:{litres:jours('2025-01-01',700,1000),boutique:jours('2025-01-01',700,100.5),fdj:jours('2025-01-01',700,50),marge:[]},joursFermes:['12-25','01-01'],droits:{lire:true,proposer:true,valider:true},objectifs:[]},2026);
let requetes=0; const peindre=()=>M.fusionner(document.getElementById('p-simuler'),M.rendre(SIM)); peindre();
document.addEventListener('focusout',e=>{if(e.target.matches&&e.target.matches('[data-cible],[data-mois],[data-pct]'))peindre();});
document.addEventListener('change',e=>{const t=e.target;let r;
 if(t.dataset.pct)r=M.agir(SIM,'pct',{id:t.dataset.pct,texte:t.value});else if(t.dataset.cible)r=M.agir(SIM,'cible',{id:t.dataset.cible,texte:t.value});else if(t.dataset.mois){const [id,m]=t.dataset.mois.split(':');r=M.agir(SIM,'mois',{id,mois:+m,texte:t.value});}else if(t.dataset.repartitionChoix!==undefined)r=M.agir(SIM,'repartition',{id:t.value});else return;
 SIM=r.etat; if(r.refus)SIM=Object.assign({},SIM,{retour:r.refus}); peindre();});
</script></body></html>`;
(async () => {
  const srv = http.createServer((req, res) => {
    const u = req.url.split('?')[0];
    if (u === '/') { res.setHeader('content-type', 'text/html; charset=utf-8'); return res.end(harnais); }
    const f = path.join(racine, path.basename(u));
    if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
    res.setHeader('content-type', 'application/javascript; charset=utf-8'); res.end(fs.readFileSync(f));
  }).listen(0);
  const port = srv.address().port; let n = 0; const ok = (c, m) => { if (!c) throw new Error(m); n++; };
  let nav;
  try { nav = await chromium.launch(); } catch (e) { console.log('SKIP — Chromium indisponible : ' + String(e.message).split('\n')[0]); srv.close(); return; }
  try {
    for (const [largeur, hauteur] of [[1280, 900], [375, 812]]) {
      const page = await nav.newPage({ viewport: { width: largeur, height: hauteur } });
      let reseau = 0; page.on('request', (r) => { if (!r.url().startsWith('http://localhost:' + port)) reseau++; });
      await page.goto('http://localhost:' + port + '/');
      await page.waitForSelector('[data-cible="CARB-VOL-TOT"]');
      const reqAvant = reseau;
      // 1. Tab d'un champ à l'autre sur les trois cartes, en saisissant : le focus ne tombe jamais sur la page
      await page.focus('[data-cible="CARB-VOL-TOT"]');
      let chute = 0, passes = 0;
      for (let i = 0; i < 14; i++) {
        const actif = await page.evaluate(() => { const a = document.activeElement; return a && a.matches('input[data-cible],input[data-pct]') ? a.tagName : null; });
        if (actif) { await page.evaluate(() => document.activeElement.select()); await page.keyboard.type(String(4000000 + i)); }
        await page.keyboard.press('Tab');
        const apres = await page.evaluate(() => document.activeElement && document.activeElement.tagName);
        if (apres === 'BODY') chute++; else passes++;
      }
      ok(chute === 0, largeur + ' px : le focus tombe sur la page après un Tab (' + chute + ' fois)');
      ok(passes === 14, 'Tab progresse sur les champs');
      // 1b. saisie refusée : le message de refus apparaît au-dessus de la grille, sans faire perdre le focus au champ suivant
      await page.focus('[data-cible="FDJ-VOLUME"]'); await page.evaluate(() => document.activeElement.select()); await page.keyboard.type('abc'); await page.keyboard.press('Tab');
      ok(await page.evaluate(() => document.querySelector('.ob-retour') !== null), 'le refus est affiché');
      ok(await page.evaluate(() => document.activeElement && document.activeElement.tagName !== 'BODY'), largeur + ' px : après une saisie refusée, le focus tombe sur la page');
      // 2. valeur reformatée à la sortie, saisie conservée à l'écran pendant la frappe
      await page.focus('[data-cible="COM-CA"]'); await page.evaluate(() => document.activeElement.select()); await page.keyboard.type('38000'); await page.keyboard.press('Tab');
      const v = await page.inputValue('[data-cible="COM-CA"]'); ok(/^38\s000(,00)?$/.test(v.replace(/[  ]/g, ' ')), 'objectif reformaté : ' + JSON.stringify(v));
      // 3. aucune requête, pas de débordement, marge de 16 px, grille compacte des mois
      ok(reseau === reqAvant, 'aucune requête pendant la saisie');
      const m = await page.evaluate(() => { const c = Array.from(document.querySelectorAll('.ob-gr')).map((x) => x.getBoundingClientRect()); const g = document.querySelector('.ob-mois-grille'); const cols = getComputedStyle(g).gridTemplateColumns.split(' ').length; return { droite: Math.max(...c.map((r) => r.right)), vw: document.documentElement.clientWidth, defil: document.documentElement.scrollWidth, cols, hauteurGrille: g.getBoundingClientRect().height, champs16: Array.from(document.querySelectorAll('input,select')).filter((e) => parseFloat(getComputedStyle(e).fontSize) < 16).length }; });
      ok(m.defil <= m.vw, largeur + ' px : défilement horizontal (' + m.defil + ' > ' + m.vw + ')');
      ok(m.droite <= m.vw - 15, largeur + ' px : cartes sans marge droite (droite ' + m.droite + ' pour ' + m.vw + ')');
      if (largeur === 375) { ok(m.cols === 2, 'mobile : deux colonnes de mois'); ok(m.champs16 === 0, 'mobile : aucun champ sous 16 px'); }
      else { ok(m.cols === 6, 'bureau : six colonnes de mois'); ok(m.hauteurGrille < 200, 'bureau : grille compacte (' + Math.round(m.hauteurGrille) + ' px)'); }
      await page.close();
    }
    console.log('OK — navigateur S2.2 : ' + n + ' vérifications (focus au Tab, marge mobile, grille des mois)');
  } finally { await nav.close(); srv.close(); }
})().catch((e) => { console.error('ÉCHEC — ' + e.message); process.exit(1); });
