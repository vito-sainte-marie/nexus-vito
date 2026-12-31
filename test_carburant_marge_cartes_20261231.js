'use strict';
// MARGE-STOCK-CARBURANT, demande du gérant (30/12, 22:07) : les deux blocs du premier écran sont DEUX CARTES bien séparées, et trois remarques de recette.
// Mesuré dans la VRAIE page (ses feuilles de style), Chromium, 320 / 375 / 1 280 px, Nuit et Jour, valeurs fictives :
//  1 bordure visible (jeton --t-line, 1 px, pas transparente, contraste au moins 1,3 contre la carte), rayon 12 px ; 2 fond de carte différent du fond de la rubrique ;
//  3 écart d'au moins 16 px (côte à côte sur ordinateur, empilées sur mobile) ; 4 même hauteur sur ordinateur ; 5 chiffre principal en couleur neutre ;
//  6 période alignée à droite de la ligne des onglets sur ordinateur, sous les onglets sur mobile ; 7 « Du 1er au … » avec une majuscule ; 8 ni débordement ni mot coupé à 320 px.
// UN MUTANT CHACUNE. Sans Playwright : saut SONORE (message et annotation ::warning::), comme les autres épreuves de navigateur.
const assert = require('assert');
const path = require('path');
const fs = require('fs');
const O = require('./marge-outils-epreuves.js');
let pw = null;
for (const cible of ['playwright', path.join(process.env.PLAYWRIGHT_DIR || '', 'node_modules', 'playwright')]) { try { pw = require(cible); break; } catch (e) { /* suivant */ } }
if (!pw) { try { pw = require(require('child_process').execSync('npm root -g', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() + '/playwright'); } catch (e) { /* absent */ } }
if (!pw) { console.log('IGNORÉ : Playwright absent, épreuve de navigateur non jouée (cartes de la marge).'); console.log('::warning::test_carburant_marge_cartes_20261231.js ignoré : Playwright absent'); process.exit(0); }
const { M, Q } = O.chargerMoteurEtQualification();
const JOUR_CSS = require('./nexus-theme.js').cssJour();
const PAGE_SRC = O.lire('NEXUS-Carburants-Pilotage-v1.html');
const BUREAU = /const BUREAU = '([^\n]*)';/.exec(fs.readFileSync(path.join(__dirname, 'test_carburant_marge_page_reelle.js'), 'utf8'))[1];

function rendu(srcAff) {
  const fen = {}; const MG = O.chargerModule(O.SRC.noyau, fen); fen.NexusCarburantMarge = MG; fen.NexusFormats = O.chargerModule(O.lire('nexus-formats-fr.js'), {});
  const A = O.chargerModule(srcAff, fen);
  return A.rendre({ type: 'mois', resultat: MG.analyserMarge(O.entreesRecette(M, Q)) });
}
function pageDe(pageHtml, theme, largeur) {
  let h = pageHtml.replace(/<script[\s\S]*?<\/script>/g, '');
  if (largeur > 820) h = h.replace(/<body([^>]*)>/, '<body$1 class="nexus-desktop"><div class="menu-fictif"></div>').replace('</head>', '<style>' + BUREAU.replace(/\\\\/g, '\\') + '</style></head>');
  h = h.replace(/<html([^>]*)>/, '<html$1 data-theme="' + (theme === 'jour' ? 'jour' : 'sombre') + '">');
  return h.replace('</head>', '<style>' + JOUR_CSS + '</style></head>');
}
const lum = (rgb) => { const c = rgb.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contraste = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

async function mesurer(page) {
  return page.evaluate(() => {
    const zone = document.getElementById('margeZone'), zr = zone.getBoundingClientRect();
    const rgba = (c) => { const s = /^color\(srgb ([^)]+)\)/.exec(c); if (s) { const [pc, al] = s[1].split('/'); const v = pc.trim().split(/\s+/).map((x) => Math.round(parseFloat(x) * 255)); return { rgb: v, a: al ? parseFloat(al) : 1 }; } const m = /rgba?\(([^)]+)\)/.exec(c); const v = m[1].split(',').map((x) => parseFloat(x)); return { rgb: v.slice(0, 3), a: v.length > 3 ? v[3] : 1 }; };
    const cartes = Array.from(zone.querySelectorAll('.marge-carte')), R = cartes.map((c) => c.getBoundingClientRect());
    const cs = cartes.map((c) => getComputedStyle(c));
    // fond de la rubrique : premier ancêtre au fond non transparent
    let anc = zone, fondRub = null; while (anc && !fondRub) { const f = rgba(getComputedStyle(anc).backgroundColor); if (f.a > 0) fondRub = f.rgb; anc = anc.parentElement; }
    const probe = document.createElement('i'); document.body.appendChild(probe); probe.style.borderStyle = 'solid'; probe.style.borderWidth = '1px'; probe.style.borderColor = 'var(--t-line)';
    const ligneJeton = getComputedStyle(probe).borderTopColor; probe.style.color = 'var(--text)'; const texteJeton = getComputedStyle(probe).color; probe.remove();
    const boutons = Array.from(zone.querySelectorAll('.marge-periode')).map((b) => b.getBoundingClientRect());
    const dates = zone.querySelector('.marge-dates').getBoundingClientRect(), barre = zone.querySelector('.marge-barre').getBoundingClientRect();
    const refLigne = cartes[1] && cartes[1].querySelector('.marge-ligne-bas .marge-ligne');
    const coupes = []; const w = document.createTreeWalker(zone, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const el = n.parentElement; if (!el || el.closest('[hidden]') || getComputedStyle(el).display === 'none' || el.closest('details:not([open]) > :not(summary)')) continue;
      const re = /[^ \t\n\r]+/g; let m; while ((m = re.exec(n.textContent))) { const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); if (new Set(Array.from(r.getClientRects()).filter((q) => q.width > 0).map((q) => Math.round(q.top / 3))).size > 1) coupes.push(m[0]); }
    }
    return {
      W: window.innerWidth, scrollDoc: document.documentElement.scrollWidth, zoneScroll: zone.scrollWidth, zoneClient: zone.clientWidth, coupes,
      n: cartes.length,
      bords: cs.map((s) => ['Top', 'Right', 'Bottom', 'Left'].map((c) => ({ l: parseFloat(s['border' + c + 'Width']), st: s['border' + c + 'Style'], c: rgba(s['border' + c + 'Color']) }))),
      fonds: cs.map((s) => rgba(s.backgroundColor)), rayons: cs.map((s) => parseFloat(s.borderTopLeftRadius)), fondRub, ligneJeton: rgba(ligneJeton).rgb, texteJeton: rgba(texteJeton).rgb,
      rects: R.map((r) => ({ x: r.left, y: r.top, w: r.width, h: r.height, b: r.bottom, r: r.right })),
      gros: cartes[0] ? getComputedStyle(cartes[0].querySelector('.marge-gros')).color : null, grosVar: cartes[1] ? getComputedStyle(cartes[1].querySelector('.marge-gros')).color : null,
      boutons: boutons.map((r) => ({ y: r.top, b: r.bottom, r: r.right, x: r.left })), dates: { x: dates.left, r: dates.right, y: dates.top, b: dates.bottom }, barre: { x: barre.left, r: barre.right },
      refTexte: refLigne ? refLigne.textContent.trim() : null, datesTexte: zone.querySelector('.marge-dates').textContent.trim(),
    };
  });
}

async function epreuves(b, srcAff, srcPage, largeurs, themes) {
  const echecs = []; const html = rendu(srcAff);
  for (const theme of themes) for (const w of largeurs) {
    const nom = theme + ' · ' + w + ' px';
    const p = await b.newPage({ viewport: { width: w, height: 1000 } });
    try {
      await p.setContent(pageDe(srcPage, theme, w), { waitUntil: 'load' });
      await p.evaluate((h) => { document.getElementById('margeZone').innerHTML = h; }, html);
      if (process.env.CAPTURE_DIR && theme === 'jour' && w === 375 && srcAff === O.SRC.affichage && srcPage === PAGE_SRC) { fs.mkdirSync(process.env.CAPTURE_DIR, { recursive: true }); await p.locator('#margeZone').screenshot({ path: path.join(process.env.CAPTURE_DIR, 'cartes-mobile-375-jour.png') }); }
      const m = await mesurer(p); const cote = (m.rects[1].x > m.rects[0].r - 1);
      const verif = (id, f) => { try { f(); } catch (e) { echecs.push(id + ' · ' + nom + ' : ' + String(e.message).split('\n')[0].slice(0, 160)); } };
      verif('0 deux cartes', () => assert.strictEqual(m.n, 2));
      verif('1 bordure visible (jeton, 1 px, opaque, contraste)', () => m.bords.forEach((cote4) => cote4.forEach((s) => {
        assert.ok(s.l >= 1 && s.st === 'solid' && s.c.a > 0.95, 'bordure ' + s.l + 'px ' + s.st + ' alpha ' + s.c.a);
        assert.deepStrictEqual(s.c.rgb, m.ligneJeton, 'la bordure n\'est pas le jeton --t-line');
        assert.ok(contraste(s.c.rgb, m.fonds[0].rgb) >= 1.3, 'contraste bordure/carte ' + contraste(s.c.rgb, m.fonds[0].rgb).toFixed(2));
      })));
      verif('1 bis rayon de 12 px', () => m.rayons.forEach((r) => assert.strictEqual(r, 12)));
      verif('2 fond de carte différent de la rubrique', () => m.fonds.forEach((f) => { assert.ok(f.a > 0.95, 'fond transparent'); assert.notDeepStrictEqual(f.rgb, m.fondRub, 'même fond que la rubrique'); }));
      verif('3 écart d\'au moins 16 px', () => { const g = cote ? m.rects[1].x - m.rects[0].r : m.rects[1].y - m.rects[0].b; assert.ok(g >= 16 - 0.01, 'écart ' + g); assert.strictEqual(cote, w >= 1000, (cote ? 'côte à côte' : 'empilées') + ' à ' + w + ' px'); });
      verif('4 même hauteur sur ordinateur', () => { if (w >= 1000) assert.ok(Math.abs(m.rects[0].h - m.rects[1].h) <= 1, 'hauteurs ' + m.rects[0].h + ' / ' + m.rects[1].h); });
      if (w >= 1000) {
        // 4 bis : même hauteur MÊME quand une carte a beaucoup plus de contenu (texte long ajouté dans le pied de la première carte)
        await p.evaluate(() => { const c = document.querySelector('#margeZone .marge-carte .marge-pied-carte'); c.insertAdjacentHTML('beforeend', '<p class="marge-note">' + 'Texte de remplissage fictif. '.repeat(30) + '</p>'); });
        const m2 = await mesurer(p);
        verif('4 bis même hauteur avec un contenu inégal', () => assert.ok(Math.abs(m2.rects[0].h - m2.rects[1].h) <= 1 && m2.rects[0].h > m.rects[0].h + 20, 'hauteurs ' + m2.rects[0].h + ' / ' + m2.rects[1].h));
      }
      verif('5 chiffre principal neutre', () => { assert.strictEqual(m.gros, 'rgb(' + m.texteJeton.join(', ') + ')'); });
      verif('6 période : droite des onglets sur ordinateur, sous les onglets sur mobile', () => {
        const dernier = Math.max(...m.boutons.map((x) => x.r)), bas = Math.max(...m.boutons.map((x) => x.b)), haut = Math.min(...m.boutons.map((x) => x.y));
        if (w >= 1000) { assert.ok(m.dates.x > dernier, 'la période n\'est pas à droite des onglets'); assert.ok(m.dates.y < bas && m.dates.b > haut, 'pas sur la ligne des onglets'); assert.ok(Math.abs(m.dates.r - m.barre.r) <= 1, 'pas calée à droite : ' + m.dates.r + ' / ' + m.barre.r); }
        else assert.ok(m.dates.y >= bas - 0.5, 'la période n\'est pas sous les onglets');
      });
      verif('7 majuscule à « Du 1er au … »', () => { assert.ok(/^Du 1er au /.test(m.refTexte), m.refTexte); });
      verif('8 ni débordement ni mot coupé', () => { assert.deepStrictEqual(m.coupes, []); assert.ok(m.scrollDoc <= m.W && m.zoneScroll <= m.zoneClient, 'débordement'); });
    } finally { await p.close(); }
  }
  return echecs;
}

const MUT = [
  ['1 bordure remplacée par la ligne fine d\'avant', 'page', 'border:1px solid var(--t-line); border-radius:12px;', 'border:1px solid var(--hairline); border-radius:12px;'],
  ['1 bis bordure transparente', 'page', 'border:1px solid var(--t-line); border-radius:12px;', 'border:1px solid transparent; border-radius:12px;'],
  ['1 ter bordure plus fine que le jeton', 'page', 'border:1px solid var(--t-line); border-radius:12px;', 'border:0 solid var(--t-line); border-radius:12px;'],
  ['1 quater rayon de 14 px', 'page', 'border:1px solid var(--t-line); border-radius:12px;', 'border:1px solid var(--t-line); border-radius:14px;'],
  ['2 fond de carte égal au fond de la rubrique', 'page', 'border-radius:12px; background:var(--t-raised);', 'border-radius:12px; background:var(--panel);'],
  ['3 écart de 8 px entre les cartes (empilées)', 'page', '.marge-cartes{display:grid; grid-template-columns:1fr; gap:16px;}', '.marge-cartes{display:grid; grid-template-columns:1fr; gap:8px;}'],
  ['3 bis écart de 8 px côte à côte', 'page', 'grid-template-rows:auto auto auto; column-gap:16px; row-gap:0;}', 'grid-template-rows:auto auto auto; column-gap:8px; row-gap:0;}'],
  ['4 cartes de hauteurs libres sur ordinateur (sous-grille et étirement retirés)', 'page', '.marge-carte{display:grid; grid-row:span 3; grid-template-rows:subgrid; align-content:start;}', '.marge-carte{align-self:start;}'],
  ['5 chiffre principal en vert', 'aff', "(marge > 0 ? 'marge-nul' : classeSigne(marge))", 'classeSigne(marge)'],
  ['6 période sous les onglets sur ordinateur (barre non flexible)', 'page', '.marge-rubrique .marge-barre{display:flex; flex-wrap:wrap;', '.marge-rubrique .marge-barre{display:block; flex-wrap:wrap;'],
  ['6 bis période hors de la ligne des onglets (retour sous la barre)', 'aff', "'<div class=\"marge-barre\">' + barre + '<div class=\"marge-dates\">'", "barre + '<div class=\"marge-barre\"><div class=\"marge-dates\">'"],
  ['7 « du 1er au … » en minuscule', 'aff', "esc(dates.reference.replace(/^./, c => c.toUpperCase())) + ' : '", "esc(dates.reference) + ' : '"],
];

(async () => {
  const b = await pw.chromium.launch();
  try {
    const e0 = await epreuves(b, O.SRC.affichage, PAGE_SRC, [320, 375, 1280], ['sombre', 'jour']);
    assert.deepStrictEqual(e0, [], e0.join('\n'));
    console.log('OK deux cartes mesurées (bordure, fond, écart, hauteur, chiffre neutre, période, majuscule, 320 px) à 320, 375 et 1 280 px, Nuit et Jour');
    const surv = [];
    for (const [nom, cible, avant, apres] of MUT) {
      const base = cible === 'page' ? PAGE_SRC : O.SRC.affichage; const n = base.split(avant).length - 1;
      assert.strictEqual(n, 1, 'mutant « ' + nom + ' » : motif trouvé ' + n + ' fois');
      const mu = base.replace(avant, apres);
      const echecs = await epreuves(b, cible === 'aff' ? mu : O.SRC.affichage, cible === 'page' ? mu : PAGE_SRC, [375, 1280], ['sombre']);
      if (!echecs.length) surv.push(nom);
    }
    assert.deepStrictEqual(surv, [], 'mutants survivants : ' + surv.join(' | '));
    console.log('OK ' + MUT.length + ' mutants tués');
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
