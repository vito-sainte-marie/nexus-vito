// Brief v4 lot T1.1 : réserves de la recette de l'en-tête premium (Guardian 7444119300), éprouvées dans un vrai navigateur.
// Valeurs fictives. Sans Playwright : message et sortie 0.
const http = require('http'), fs = require('fs'), path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) {
  try { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); } catch (e2) { console.log('SKIP — Playwright indisponible : épreuve navigateur non jouée'); process.exit(0); }
}
const racine = __dirname; const lire = (f) => fs.readFileSync(path.join(racine, f), 'utf8');
const TEMPO = lire('NEXUS-Tempo-v2.html'), OBJ = lire('NEXUS-Objectifs-Station-v1.html');
const styles = (h) => (h.match(/<style>[\s\S]*?<\/style>/g) || []).join('\n');
const entete = TEMPO.match(/<header class="header nx-entete[\s\S]*?<\/header>/)[0].replace(' hidden>', '>'); // pastille de comparabilité visible
const lignesFiab = '<div class="confiance-ligne"><div class="cf-tete"><span class="cf-nom">Piste</span><span class="cf-niveau">Niveau 2 · Fiable · Confiance Piste 62 %</span></div><div class="cf-barre"><span style="width:60%"></span></div><div class="cf-texte">18 / 30 jours avant niveau 3</div></div>' +
  '<div class="confiance-ligne"><div class="cf-tete"><span class="cf-nom">FDJ</span><span class="cf-niveau">Niveau 1 · Débutant · Confiance FDJ 30 %</span></div><div class="cf-barre"><span style="width:30%"></span></div><div class="cf-texte">9 / 30 jours avant niveau 2</div></div>' +
  '<div class="confiance-ligne"><div class="cf-tete"><span class="cf-nom">Boutique</span><span class="cf-niveau">Niveau non calculable : la boutique n’a pas de données par jour</span></div></div>';
const commun = '<link rel="stylesheet" href="nexus-mouvement.css"><link rel="stylesheet" href="nexus-entete.css"><script src="nexus-theme.js"></script>';
const tete = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">';
const tempo = tete + commun + styles(TEMPO) + '</head><body><div class="app">' + entete + '</div><script src="nexus-objectifs-bouton.js"></script><script>document.getElementById("confiances").innerHTML=' + JSON.stringify(lignesFiab) + ';document.getElementById("titreLigne").insertAdjacentHTML("beforeend", NexusObjectifsBouton.rendreBouton({visible:true,puce:{etat:"non_definis",libelle:"Non définis",ton:"gris"}})); var st=document.createElement("style"); st.textContent=NexusObjectifsBouton.CSS; document.head.appendChild(st);</script></body></html>';
const objectifs = tete + commun + styles(OBJ) + '</head><body><div class="app"><div class="header nx-entete nx-entete--compact" id="nexus-header"></div><p class="sous" id="sous">Où je veux aller</p><main id="corps"></main></div><script defer src="nexus-header-nav.js"></script><script src="nexus-objectifs-moteur.js"></script><script src="nexus-objectifs-simulation.js"></script><script src="nexus-entete.js"></script><script src="nexus-objectifs-ecran.js"></script><script>document.getElementById("nexus-header").innerHTML = NexusEntete.compact({titre:"Mes objectifs", station:"Station fictive", puce:true});\nconst E=NexusObjectifsEcran; document.getElementById("corps").innerHTML = E.rendre(E.construireVue({aujourdhui:"2026-12-05",droits:{lire:true,proposer:false,valider:false},catalogue:[],objectifs:[],series:{litres:[],boutique:[],fdj:[],marge:[]},joursFermes:null}));</script></body></html>';
(async () => {
  const srv = http.createServer((req, res) => {
    const u = req.url.split('?')[0].replace(/^\//, '');
    if (u === 'tempo') { res.setHeader('content-type', 'text/html; charset=utf-8'); return res.end(tempo); }
    if (u === 'objectifs') { res.setHeader('content-type', 'text/html; charset=utf-8'); return res.end(objectifs); }
    const f = path.join(racine, path.basename(u));
    if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
    res.setHeader('content-type', f.endsWith('.css') ? 'text/css' : 'application/javascript; charset=utf-8'); res.end(fs.readFileSync(f));
  }).listen(0);
  const port = srv.address().port; let n = 0; const ok = (c, m) => { if (!c) throw new Error(m); n++; };
  let nav; try { nav = await chromium.launch(); } catch (e) { console.log('SKIP — Chromium indisponible : ' + String(e.message).split('\n')[0]); srv.close(); return; }
  try {
    for (const theme of ['sombre', 'jour']) {
      // 1. Tempo, ordinateur : l'illustration reste à droite sous le bouton, jamais derrière un texte ou une pastille, fondu à gauche
      let ctx = await nav.newContext({ viewport: { width: 1280, height: 800 } }); let page = await ctx.newPage();
      await page.addInitScript((t) => { try { localStorage.setItem('nexus_theme', t); } catch (e) {} }, theme);
      await page.goto('http://localhost:' + port + '/tempo'); await page.waitForTimeout(150);
      const d = await page.evaluate(() => {
        const svg = document.querySelector('svg.nx-courbe'), r = svg.getBoundingClientRect(), bt = document.querySelector('.btn-objectifs').getBoundingClientRect();
        const textes = []; const w = document.createTreeWalker(document.querySelector('.entete-texte'), NodeFilter.SHOW_TEXT);
        while (w.nextNode()) { const nd = w.currentNode; if (!nd.textContent.trim()) continue; if (nd.parentElement.closest('[hidden]')) continue; const g = document.createRange(); g.selectNodeContents(nd); Array.from(g.getClientRects()).forEach((q) => { if (q.width && q.height) textes.push({ l: q.left, r: q.right, t: q.top, b: q.bottom, s: nd.textContent.trim().slice(0, 20) }); }); }
        const pastille = document.getElementById('pillComparabilite').getBoundingClientRect();
        const croise = (a, b) => a.l < b.right && a.r > b.left && a.t < b.bottom && a.b > b.top;
        const sous = textes.filter((x) => croise(x, r)).map((x) => x.s);
        const trait = getComputedStyle(svg.querySelector('.nx-trait')), fin = getComputedStyle(svg.querySelector('.nx-fin'));
        return { haut: r.top, basBouton: bt.bottom, gauche: r.left, droite: r.right, sous, pastilleCroise: pastille.width > 0 && pastille.left < r.right && pastille.right > r.left && pastille.top < r.bottom && pastille.bottom > r.top, pastilleVisible: pastille.width > 0, masque: getComputedStyle(svg).maskImage || getComputedStyle(svg).webkitMaskImage, nbFins: svg.querySelectorAll('.nx-fin').length, opTrait: parseFloat(trait.opacity), opFin: parseFloat(fin.opacity), largeur: document.documentElement.clientWidth, bandeau: document.querySelector('.nx-entete').getBoundingClientRect() };
      });
      ok(d.pastilleVisible, theme + ' : la pastille de comparabilité est affichée pour l\'épreuve');
      ok(d.sous.length === 0, theme + ' : l\'illustration passe derrière du texte : ' + d.sous.join(', '));
      ok(!d.pastilleCroise, theme + ' : l\'illustration passe derrière la pastille de comparabilité');
      ok(d.haut >= d.basBouton - 2, theme + ' : l\'illustration est sous le bouton (' + Math.round(d.haut) + ' contre ' + Math.round(d.basBouton) + ')');
      ok(d.gauche > d.largeur * 0.4 && d.droite <= d.bandeau.right, theme + ' : placée à droite, dans le bloc');
      ok(/linear-gradient/.test(d.masque), theme + ' : fondu progressif à gauche');
      ok(d.nbFins >= 3, theme + ' : faisceau de traits fins (' + d.nbFins + ')');
      ok(d.opTrait <= 0.55 && d.opFin < d.opTrait, theme + ' : trait principal peu contrasté, traits fins plus discrets');
      await ctx.close();
      // 3. Tempo, mobile : bande de fiabilité d'une ligne par activité
      ctx = await nav.newContext({ viewport: { width: 375, height: 812 } }); page = await ctx.newPage();
      await page.addInitScript((t) => { try { localStorage.setItem('nexus_theme', t); } catch (e) {} }, theme);
      await page.goto('http://localhost:' + port + '/tempo'); await page.waitForTimeout(150);
      const f = await page.evaluate(() => { const c = document.getElementById('confiances'); const l = Array.from(c.querySelectorAll('.confiance-ligne')).map((x) => { const nom = x.querySelector('.cf-nom').getBoundingClientRect(), niv = x.querySelector('.cf-niveau').getBoundingClientRect(), b = x.querySelector('.cf-barre'); return { h: x.getBoundingClientRect().height, memeLigne: Math.abs(nom.top - niv.top) < 12, barre: b ? Math.abs(b.getBoundingClientRect().top - nom.top) < 16 : null }; }); return { h: c.getBoundingClientRect().height, l, defil: document.documentElement.scrollWidth, vw: document.documentElement.clientWidth }; });
      ok(f.h < 190, theme + ' : bande de fiabilité compacte (' + Math.round(f.h) + ' px au lieu d\'environ 230)');
      ok(f.l.length === 3 && f.l.every((x) => x.memeLigne), theme + ' : nom et niveau sur la même ligne');
      ok(f.l.filter((x) => x.barre !== null).every((x) => x.barre), theme + ' : jauge sur la ligne du nom');
      ok(f.defil <= f.vw, theme + ' : pas de défilement horizontal');
      await ctx.close();
      // 2 et 4. Mes objectifs, mobile
      ctx = await nav.newContext({ viewport: { width: 375, height: 812 } }); page = await ctx.newPage();
      await page.addInitScript((t) => { try { localStorage.setItem('nexus_theme', t); } catch (e) {} }, theme);
      await page.goto('http://localhost:' + port + '/objectifs'); await page.waitForTimeout(400);
      const o = await page.evaluate(() => {
        const b = document.querySelector('.nx-entete').getBoundingClientRect(), pre = document.querySelector('.nexus-retour-btn'), menu = document.querySelector('.menu-btn').getBoundingClientRect(), tt = document.querySelector('.nx-titre').getBoundingClientRect(), sous = document.getElementById('sous').getBoundingClientRect();
        const cartes = Array.from(document.querySelectorAll('.ob-ligne-grandeur[data-sans-objectif]')).map((tr) => Array.from(tr.querySelectorAll('td')).filter((td) => getComputedStyle(td).display !== 'none').map((td) => td.dataset.col));
        return { precedent: pre ? pre.getBoundingClientRect().toJSON() : null, menuTop: menu.top, titreTop: tt.top, titreLargeur: tt.width, bloc: b.toJSON(), sousTop: sous.top, cartes, vide: !!document.querySelector('[data-etat="aucun-objectif"]') };
      });
      ok(o.precedent, theme + ' : le bouton Précédent de l\'en-tête commun est présent');
      ok(Math.abs(o.precedent.top - o.menuTop) < 12, theme + ' : Précédent et Menu sur la ligne du haut');
      ok(o.titreTop >= o.precedent.bottom - 1, theme + ' : le titre est sous Précédent et Menu');
      ok(o.titreLargeur >= o.bloc.width * 0.8, theme + ' : le titre prend toute la largeur (' + Math.round(o.titreLargeur) + ' px sur ' + Math.round(o.bloc.width) + ')');
      ok(o.sousTop - o.bloc.bottom >= 16, theme + ' : 16 px sous le bloc (' + Math.round(o.sousTop - o.bloc.bottom) + ')');
      ok(o.vide && o.cartes.length >= 3 && o.cartes.every((c) => c.length === 1 && c[0] === 'realise'), theme + ' : sans objectif, seule la colonne « Réalisé à date » est affichée (' + JSON.stringify(o.cartes) + ')');
      await ctx.close();
    }
    console.log('OK — T1.1 (navigateur) : ' + n + ' vérifications, illustration, bande de fiabilité, Mes objectifs mobile, Jour et Nuit');
  } finally { await nav.close(); srv.close(); }
})().catch((e) => { console.error('ÉCHEC — ' + e.message); process.exit(1); });
