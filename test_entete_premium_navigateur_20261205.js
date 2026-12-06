// Brief v4 lot T1 : en-tête premium de Tempo, du Brief et de Mes objectifs, éprouvé dans un vrai navigateur (Playwright Chromium).
// Les trois en-têtes sont extraits des pages réelles (même markup, même feuille partagée) ; valeurs fictives. Sans Playwright : message et sortie 0.
const http = require('http'), fs = require('fs'), path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) {
  try { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); } catch (e2) { console.log('SKIP — Playwright indisponible : épreuve navigateur non jouée'); process.exit(0); }
}
const racine = __dirname; const lire = (f) => fs.readFileSync(path.join(racine, f), 'utf8');
const TEMPO = lire('NEXUS-Tempo-v2.html'), BRIEF = lire('NEXUS-Brief-v1.html'), OBJ = lire('NEXUS-Objectifs-Station-v1.html');
const styles = (h) => (h.match(/<style>[\s\S]*?<\/style>/g) || []).join('\n');
const entete = TEMPO.match(/<header class="header nx-entete[\s\S]*?<\/header>/)[0];
const gabaritBrief = BRIEF.match(/header\.innerHTML = `([\s\S]*?)`;/)[1].replace('${badgeRole}', '<span class="role-badge">GÉRANT</span>').replace('${echapperZ1(STATION_CONFIG.station_nom)}', 'Station fictive');
const ouvertureBrief = BRIEF.match(/<div class="header nx-entete[^>]*id="nexus-header">/)[0];
const commun = '<link rel="stylesheet" href="nexus-mouvement.css"><link rel="stylesheet" href="nexus-entete.css"><link rel="stylesheet" href="nexus-brief-zones.css"><script src="nexus-theme.js"></script>';
const pages = {
  tempo: '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + commun + styles(TEMPO) + '</head><body><div class="app" id="app">' + entete + '</div><script src="nexus-objectifs-bouton.js"></script><script>document.getElementById("titreLigne").insertAdjacentHTML("beforeend", NexusObjectifsBouton.rendreBouton({visible:true,puce:{etat:"non_definis",libelle:"Non définis",ton:"gris"}})); var st=document.createElement("style"); st.textContent=NexusObjectifsBouton.CSS; document.head.appendChild(st);</script></body></html>',
  brief: '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + commun + styles(BRIEF) + '</head><body><div class="phone">' + ouvertureBrief + gabaritBrief + '</div></div></body></html>',
  objectifs: '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + commun + styles(OBJ) + '</head><body><div class="app"><div class="header nx-entete nx-entete--compact" id="nexus-header"></div></div><script src="nexus-entete.js"></script><script>document.getElementById("nexus-header").innerHTML = NexusEntete.compact({titre:"Mes objectifs", station:"Station fictive", puce:true});</script></body></html>',
};
(async () => {
  const srv = http.createServer((req, res) => {
    const u = req.url.split('?')[0].replace(/^\//, '');
    if (pages[u]) { res.setHeader('content-type', 'text/html; charset=utf-8'); return res.end(pages[u]); }
    const f = path.join(racine, path.basename(u));
    if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
    res.setHeader('content-type', f.endsWith('.css') ? 'text/css' : 'application/javascript; charset=utf-8'); res.end(fs.readFileSync(f));
  }).listen(0);
  const port = srv.address().port; let n = 0; const ok = (c, m) => { if (!c) throw new Error(m); n++; };
  let nav; try { nav = await chromium.launch(); } catch (e) { console.log('SKIP — Chromium indisponible : ' + String(e.message).split('\n')[0]); srv.close(); return; }
  try {
    for (const theme of ['sombre', 'jour']) for (const [w, h] of [[1280, 800], [375, 812]]) for (const nom of ['tempo', 'brief', 'objectifs']) {
      const ctx = await nav.newContext({ viewport: { width: w, height: h } });
      const page = await ctx.newPage();
      await page.addInitScript((t) => { try { localStorage.setItem('nexus_theme', t); } catch (e) {} }, theme);
      await page.goto('http://localhost:' + port + '/' + nom); await page.waitForTimeout(150);
      const m = await page.evaluate(() => {
        const b = document.querySelector('.nx-entete'), t = b.querySelector('.nx-titre'), cs = getComputedStyle(t), r = b.getBoundingClientRect();
        const svg = b.querySelector('svg.nx-courbe');
        return { theme: document.documentElement.getAttribute('data-theme'), defil: document.documentElement.scrollWidth, vw: document.documentElement.clientWidth, famille: cs.fontFamily, graisse: cs.fontWeight, taille: parseFloat(cs.fontSize), interlettrage: cs.letterSpacing, droite: r.right, haut: r.height, rayon: getComputedStyle(b).borderTopLeftRadius,
          svg: svg ? { aria: svg.getAttribute('aria-hidden'), texte: svg.textContent.trim(), balises: svg.querySelectorAll('text,title,desc,tspan').length } : null,
          bouton: !!document.querySelector('.btn-objectifs'), chevron: (() => { const c = document.querySelector('.btn-obj-chev'); return c ? getComputedStyle(c).display : null; })(), fond: (() => { for (const e of [document.body, document.documentElement]) { const c = getComputedStyle(e).backgroundColor; if (c !== 'rgba(0, 0, 0, 0)') return c; } return 'rgba(0, 0, 0, 0)'; })(), degrade: getComputedStyle(b).backgroundImage !== 'none', couleurTitre: cs.color,
          boutonDroite: (() => { const x = document.querySelector('.btn-objectifs'); return x ? x.getBoundingClientRect().right : null; })() };
      });
      const lib = nom + ' ' + w + ' px ' + theme;
      ok(m.theme === theme, lib + ' : thème appliqué (' + m.theme + ')');
      ok(m.defil <= m.vw, lib + ' : défilement horizontal');
      ok(/Manrope/.test(m.famille) && /IBM Plex Sans/.test(m.famille), lib + ' : titre Manrope avec repli Plex (' + m.famille + ')');
      ok(m.graisse === (nom === 'brief' ? '700' : '500'), lib + ' : graisse du titre (700 pour l\'en-tête de direction, 500 ailleurs)');
      const attendu = nom === 'tempo' ? (w >= 641 ? 52 : 38) : nom === 'brief' ? (w >= 641 ? 56 : 40) : (w >= 641 ? 30 : 26);
      ok(m.taille === attendu, lib + ' : taille du titre ' + m.taille + ' au lieu de ' + attendu);
      ok(Math.abs(parseFloat(m.interlettrage) + (nom === 'brief' ? 0.025 : 0.035) * m.taille) < 0.05, lib + ' : interlettrage du titre (' + m.interlettrage + ')');
      ok(m.rayon === (nom === 'brief' ? '18px' : '16px'), lib + ' : coins arrondis (18 px pour l\'en-tête de direction, 16 px ailleurs)');
      ok(m.droite <= m.vw, lib + ' : le bloc ne dépasse pas la fenêtre');
      ok((nom === 'brief' || m.degrade) && m.fond !== 'rgba(0, 0, 0, 0)' && m.couleurTitre !== m.fond, lib + ' : fond (dégradé hors Brief) et texte distincts');
      if (nom === 'brief') ok(await page.evaluate((largeur) => /assets\/brief\/brief-entete-(1600|900)\.webp/.test(getComputedStyle(document.querySelector('#nexus-header'), '::before').backgroundImage), w), lib + ' : visuel d\'en-tête (décor) présent');
      if (nom === 'tempo') {
        ok(m.svg && m.svg.aria === 'true' && m.svg.texte === '' && m.svg.balises === 0, lib + ' : illustration aria-hidden, sans texte ni libellé');
        ok(m.bouton, lib + ' : bouton Mes objectifs présent'); ok((w < 481) === (m.chevron === 'none'), lib + ' : chevron ' + m.chevron);
        ok(m.boutonDroite <= m.vw - 8, lib + ' : bouton dans la fenêtre');
      } else ok(!m.svg, lib + ' : pas de courbe (réservée à Tempo)');
      if (nom === 'brief') ok(await page.evaluate(() => { const g = document.querySelector('.nx-signature'); return !!g && g.textContent.trim() === 'Voir clair. Décider juste.' && g.querySelector('span').textContent === 'Décider juste.' && getComputedStyle(g.querySelector('span')).color !== getComputedStyle(g.querySelector('b')).color; }), lib + ' : signature « Voir clair. Décider juste. », seconde phrase atténuée');
      if (nom === 'brief') ok(m.haut >= (w >= 641 ? 236 : 200), lib + ' : hauteur au moins égale à la réserve de l\'en-tête de direction (' + Math.round(m.haut) + ' px)');
      if (nom === 'brief' || nom === 'objectifs') ok(!(await page.evaluate(() => !!document.querySelector('.logo-frame, .logo'))), lib + ' : pas de logo');
      await ctx.close();
    }
    // mouvement : animation présente, absente en mouvement réduit ; sans le droit, pas de bouton
    for (const reduit of [false, true]) {
      const ctx = await nav.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: reduit ? 'reduce' : 'no-preference' }); const page = await ctx.newPage();
      await page.goto('http://localhost:' + port + '/tempo'); await page.waitForTimeout(100);
      const a = await page.evaluate(() => ({ texte: getComputedStyle(document.querySelector('.nx-titre')).animationName, trace: getComputedStyle(document.querySelector('.nx-trace')).animationName }));
      ok(reduit ? (a.texte === 'none' && a.trace === 'none') : (a.texte === 'nx-entree' && a.trace === 'nx-trace'), 'animation d\'entrée ' + (reduit ? 'absente en mouvement réduit' : 'présente') + ' (' + a.texte + ', ' + a.trace + ')');
      await ctx.close();
    }
    const sans = await nav.newPage(); await sans.setContent('<div id="h"></div><script>' + lire('nexus-objectifs-bouton.js') + '</script>');
    ok(await sans.evaluate(() => NexusObjectifsBouton.rendreBouton({ visible: false }) === ''), 'sans droit : aucun bouton'); await sans.close();
    console.log('OK — en-tête premium (navigateur) : ' + n + ' vérifications, Tempo, Brief et Mes objectifs, 1280 et 375 px, Jour et Nuit');
  } finally { await nav.close(); srv.close(); }
})().catch((e) => { console.error('ÉCHEC — ' + e.message); process.exit(1); });
