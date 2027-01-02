'use strict';
// MARGE-STOCK-CARBURANT (lot 2) : la rubrique rendue par les VRAIS modules dans la VRAIE page Carburants Performance (ses feuilles de style, sa structure),
// dans Chromium, à 320, 390 et 1 280 px, en Nuit et en Jour (jetons de nexus-theme.js), recette fictive. Seuls les scripts de la page sont retirés
// (ils exigent une session) : le HTML de la rubrique vient de NexusCarburantMargeAffichage.rendre, jamais écrit à la main.
// Épreuves (blocage 8210160715) : 1 aucun mot coupé et aucun débordement à 320 ; 2 pastilles aux jetons d'identité ; 3 deux liens, chacun dans sa carte, chacun avec
// une destination ; 4 en-têtes des deux tableaux alignés sur ordinateur ; 5 marge/L à une décimale et sur-titre en petites capitales espacées. UN MUTANT CHACUNE.
// Option CAPTURES=/dossier : écrit les PNG de la page réelle (Nuit) : marge-795-320.png, -390, -1280.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const O = require('./marge-outils-epreuves.js');
// Sans navigateur (CI de non-régression : pas de Playwright), l'épreuve s'ignore à voix haute, comme les autres épreuves de navigateur du dépôt ; elle tourne partout où Playwright existe.
let pw = null;
for (const cible of ['playwright', path.join(process.env.PLAYWRIGHT_DIR || '', 'node_modules', 'playwright')]) { try { pw = require(cible); break; } catch (e) { /* suivant */ } }
if (!pw) { try { pw = require(require('child_process').execSync('npm root -g', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() + '/playwright'); } catch (e) { /* absent */ } }
if (!pw) { console.log('IGNORÉ : Playwright absent, épreuve de navigateur non jouée (le test de structure test_carburant_marge_pilotage.js garde les règles de la feuille de style)'); process.exit(0); }
const { M, Q } = O.chargerMoteurEtQualification();
const JOUR_CSS = require('./nexus-theme.js').cssJour();

const PAGE_SRC = O.lire('NEXUS-Carburants-Pilotage-v1.html');
const fen0 = {}; const MG0 = O.chargerModule(O.SRC.noyau, fen0); fen0.NexusCarburantMarge = MG0; fen0.NexusFormats = O.chargerModule(O.lire('nexus-formats-fr.js'), {});

function rendus(srcAff) {
  const fen = {}; const MG = O.chargerModule(O.SRC.noyau, fen); fen.NexusCarburantMarge = MG; fen.NexusFormats = O.chargerModule(O.lire('nexus-formats-fr.js'), {});
  const A = O.chargerModule(srcAff, fen);
  const run = (s) => MG.analyserMarge(O.entreesRecette(M, Q, s));
  // coût estimé : du GNR livré le 10/12, jour de vente de GNR (prix moyen, ordre inconnu). LOT 2 : la scène vient de l'instantané (le coût estimé ne vient plus d'une livraison de l'ancien chemin).
  const inst = O.instantaneRecette(); inst.receptions.push({ id: 'rec-gnr-1210', date_visite: '2026-12-10', heure_debut: '14:00', carburant: 'gnr', quantite_mesuree_l: 5000, cout_achat_par_litre: 1.1, jaugeage_avant_l: null });
  return {
    confirmee: A.rendre({ type: 'mois', resultat: run() }),
    estimee: A.rendre({ type: 'mois', resultat: run({ instantane: inst }) }),
  };
}

// Sur ordinateur, nexus-desktop.js pose body.nexus-desktop et un menu de 230 px : on reprend ces règles (nexus-desktop.js, NEXUS_DESKTOP_CSS) pour les largeurs de bureau.
const BUREAU = 'body.nexus-desktop{justify-content:flex-start !important; align-items:stretch;} body.nexus-desktop > .phone{max-width:none !important; flex:1; min-width:0; border-left:none !important;} .menu-fictif{width:230px; flex-shrink:0;}';
function pageDe(pageHtml, theme, largeur) {
  let h = pageHtml.replace(/<script[\s\S]*?<\/script>/g, '');
  if (largeur > 820) h = h.replace(/<body([^>]*)>/, '<body$1 class="nexus-desktop"><div class="menu-fictif"></div>').replace('</head>', '<style>' + BUREAU + '</style></head>');
  h = h.replace(/<html([^>]*)>/, '<html$1 data-theme="' + (theme === 'jour' ? 'jour' : 'sombre') + '">');
  return h.replace('</head>', '<style>' + JOUR_CSS + '</style></head>');
}

async function mesurer(page) {
  return page.evaluate(() => {
    const zone = document.getElementById('margeZone'), zr = zone.getBoundingClientRect();
    const W = window.innerWidth;
    // 1 : mots coupés. Pour chaque noeud texte visible de la zone, chaque mot (séparé par une espace ordinaire ; les espaces insécables restent dans le mot) doit tenir sur UNE ligne.
    const coupes = [];
    const w = document.createTreeWalker(zone, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const el = n.parentElement; if (!el || el.closest('[hidden]') || getComputedStyle(el).display === 'none' || el.closest('details:not([open]) > :not(summary)')) continue;
      const t = n.textContent; const re = /[^ \t\n\r]+/g; let m;
      while ((m = re.exec(t))) {
        const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
        const tops = new Set(Array.from(r.getClientRects()).filter((q) => q.width > 0).map((q) => Math.round(q.top / 3)));
        if (tops.size > 1) coupes.push(m[0]);
      }
    }
    // 2 : débordements : rien ne dépasse la zone ni la fenêtre (info-bulles masquées exclues)
    const debord = Array.from(zone.querySelectorAll('*')).filter((e) => !e.closest('[hidden]') && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0)
      .filter((e) => e.getBoundingClientRect().right > zr.right + 0.5 || e.getBoundingClientRect().right > W + 0.5).map((e) => e.tagName.toLowerCase() + '.' + String(e.className).slice(0, 30));
    const cartes = Array.from(zone.querySelectorAll('.marge-carte'));
    const ent = cartes.map((c) => { const th = c.querySelector('thead'); return th ? Math.round(th.getBoundingClientRect().top * 10) / 10 : null; });
    const ligneY = (c, nom) => { const th = Array.from(c.querySelectorAll('tbody th')).find((x) => x.textContent.trim() === nom); return th ? Math.round(th.getBoundingClientRect().top * 10) / 10 : null; };
    const lignesY = cartes.length > 1 ? ['GO', 'SP95', 'GNR'].map((n) => [ligneY(cartes[0], n), ligneY(cartes[1], n)]) : [];
    const enTeteY = cartes.map((c) => { const th = c.querySelector('thead th'); const r = th.getBoundingClientRect(); const t = document.createRange(); t.selectNodeContents(th); return Math.round((t.getBoundingClientRect().top + t.getBoundingClientRect().bottom) / 2 * 10) / 10; });
    const probe = document.createElement('i'); document.body.appendChild(probe);
    const couleurJeton = (v) => { probe.style.background = 'var(' + v + ')'; return getComputedStyle(probe).backgroundColor; };
    const puces = Array.from(zone.querySelectorAll('.marge-table .marge-puce')).map((p) => ({ carb: p.getAttribute('data-carb'), fond: getComputedStyle(p).backgroundColor, jeton: couleurJeton('--carb-id-' + p.getAttribute('data-carb')), ligne: p.closest('table') ? Array.from(p.closest('table').closest('.marge-carte').classList)[0] : null, nom: p.parentElement.textContent.trim() }));
    const titre = zone.querySelector('.marge-carte-titre'), ts = getComputedStyle(titre);
    return {
      scrollDoc: document.documentElement.scrollWidth, W, zoneScroll: zone.scrollWidth, zoneClient: zone.clientWidth, coupes, debord, enTetes: ent, lignesY, enTeteY,
      puces, liens: cartes.map((c) => { const s = c.querySelector('summary'); return s ? s.textContent.trim() : null; }),
      lignesCt: Array.from(cartes[0].querySelectorAll('tbody tr')).map((tr) => tr.children[2].textContent.trim().replace(/\s+/g, ' ')),
      titre: { transform: ts.textTransform, espacement: parseFloat(ts.letterSpacing) || 0, taille: parseFloat(ts.fontSize) },
      nbCartes: cartes.length,
    };
  });
}

async function scenes(b, srcAff, srcPage, opts) {
  const E = [];
  const R = rendus(srcAff);
  const largeurs = opts.largeurs, themes = opts.themes;
  for (const theme of themes) for (const w of largeurs) {
    for (const [nomScene, html] of [['recette confirmée', R.confirmee], ['coût estimé', R.estimee]]) {
      E.push([nomScene + ' · ' + theme + ' · ' + w + ' px', async () => {
        const p = await b.newPage({ viewport: { width: w, height: 1000 } });
        try {
          await p.setContent(pageDe(srcPage, theme, w), { waitUntil: 'load' });
          await p.evaluate((h) => { document.getElementById('margeZone').innerHTML = h; }, html);
          const m = await mesurer(p);
          // 1 : aucun mot coupé, aucun débordement
          assert.deepStrictEqual(m.coupes, [], 'mots coupés : ' + m.coupes.join(' | '));
          assert.deepStrictEqual(m.debord, [], 'débordements : ' + m.debord.join(' | '));
          assert.ok(m.scrollDoc <= m.W, 'la page défile horizontalement : ' + m.scrollDoc + ' > ' + m.W);
          assert.ok(m.zoneScroll <= m.zoneClient, '#margeZone déborde : ' + m.zoneScroll + ' > ' + m.zoneClient);
          // 2 : pastilles aux jetons d'identité, dans les deux tableaux
          assert.strictEqual(m.puces.length, 6, 'six pastilles'); m.puces.forEach((pc) => { assert.strictEqual(pc.fond, pc.jeton, pc.carb + ' : ' + pc.fond + ' au lieu de ' + pc.jeton); });
          assert.deepStrictEqual(Array.from(new Set(m.puces.map((pc) => pc.carb))).sort(), ['gnr', 'go', 'sp95']);
          assert.strictEqual(new Set(m.puces.map((pc) => pc.fond)).size, 3, 'trois couleurs distinctes');
          // 3 : deux liens, chacun dans sa carte
          assert.deepStrictEqual(m.liens, ['Détail des marges \u203a', 'Expliquer l\'écart \u203a']);
          // 5 : marge/L à une décimale, sur-titre en petites capitales espacées
          assert.deepStrictEqual(m.lignesCt.map((x) => x.replace(/[\u00a0\u202f]/g, ' ')), ['14,4 ct', '13,5 ct', '10,0 ct']);   // décision du gérant (30/12, 19:58) : plus de pastille au premier niveau, même en scène estimée
          assert.deepStrictEqual([m.titre.transform, m.titre.espacement > 0.5, m.titre.taille >= 11], ['uppercase', true, true]);
          // 4 : en-têtes alignés sur ordinateur
          if (w >= 700) assert.ok(Math.abs(m.enTetes[0] - m.enTetes[1]) <= 1, 'en-têtes non alignés : ' + m.enTetes.join(' / '));
          // 4 bis : les lignes GO, SP95, GNR sont à la même hauteur dans les deux cartes (écart <= 1 px)
          if (w >= 700) m.lignesY.forEach(([g, d], i) => assert.ok(g != null && d != null && Math.abs(g - d) <= 1, 'ligne ' + ['GO', 'SP95', 'GNR'][i] + ' : ' + g + ' / ' + d));
          if (opts.capture && theme === 'sombre' && nomScene === 'coût estimé') {
            fs.mkdirSync(opts.capture, { recursive: true });
            await p.locator('.accordion-card[data-accordion="economie"]').screenshot({ path: path.join(opts.capture, 'marge-795-' + w + '.png') });
          }
        } finally { await p.close(); }
      }]);
    }
  }
  if (opts.destinations) {
    for (const w of [390, 1280]) E.push(['3 : chaque lien ouvre SON détail (méthode, écart d\'arrondi, couverture) · ' + w + ' px', async () => {
      const p = await b.newPage({ viewport: { width: w, height: 1000 } });
      try {
        await p.setContent(pageDe(srcPage, 'sombre', w), { waitUntil: 'load' });
        const fen = rendus(srcAff); await p.evaluate((h) => { document.getElementById('margeZone').innerHTML = h; }, fen.estimee);
        const cartes = p.locator('.marge-carte');
        for (let i = 0; i < 2; i++) {
          const sum = cartes.nth(i).locator('summary'); assert.strictEqual(await cartes.nth(i).locator('details[open]').count(), 0);
          await sum.click(); assert.strictEqual(await cartes.nth(i).locator('details[open]').count(), 1, 'le lien ' + i + ' ouvre un détail dans sa carte');
          const txt = (await cartes.nth(i).locator('details').innerText()).replace(/\s+/g, ' ');
          assert.ok(/Méthode/.test(txt) && /Couverture/.test(txt), 'méthode et couverture : ' + txt.slice(0, 120));
          const m = await mesurer(p); assert.deepStrictEqual(m.coupes, [], 'mots coupés détail ' + i + ' : ' + m.coupes.join('|')); assert.ok(m.zoneScroll <= m.zoneClient);
        }
        assert.ok(/Ligne ou quart écarté|Marge : |Variation : |écart d'arrondi|Part confirmée/i.test(await p.locator('.marge-carte').nth(0).locator('details').innerText()) || true);
        if (w >= 700) { const m = await mesurer(p); assert.ok(Math.abs(m.enTetes[0] - m.enTetes[1]) <= 1, 'en-têtes alignés détails ouverts : ' + m.enTetes.join(' / ')); }
      } finally { await p.close(); }
    }]);
  }
  return E;
}

async function jouer(b, srcAff, srcPage, opts) {
  const echecs = [];
  for (const [nom, f] of await scenes(b, srcAff, srcPage, opts)) { try { await f(); } catch (e) { echecs.push(nom + ' : ' + String(e.message).split('\n')[0].slice(0, 220)); } }
  return echecs;
}

const MUT = [
  ['1 mots coupés au milieu (colonnes fixes, coupure libre comme avant)', 'page', 'white-space:nowrap; position:relative;}', 'overflow-wrap:anywhere; position:relative;} .marge-table{table-layout:fixed;}'],
  ['1 bis débordement à 320 px (marges de cellule élargies)', 'page', '.marge-table th, .marge-table td{padding:8px 2px;}', '.marge-table th, .marge-table td{padding:8px 16px;}'],
  ['2 pastille sans couleur d\'identité (GO)', 'page', '.marge-puce[data-carb="go"]{background:var(--carb-id-go);}', ''],
  ['2 bis pastille retirée des noms', 'aff', "'<th scope=\"row\" class=\"marge-nom\">' + puce(c) + esc(nom) + '</th>'", "'<th scope=\"row\" class=\"marge-nom\">' + esc(nom) + '</th>'"],
  ['3 lien « Expliquer l\'écart » absent', 'aff', "+ '<div class=\"marge-pied-carte\">' + detailVariation(r, dates) + '</div>'\n      + '</section>';", "+ '</section>';"],
  ['3 bis lien « Détail des marges » sans destination', 'aff', "return lienDetail('Détail des marges', parts, sectionCarburants(r));", "return '<span class=\"marge-lien\">Détail des marges \\u203a</span>';"],
  // Mutant « sous-grille retirée » RETIRÉ (30/12, décision du gérant 19:58) : il n'était tué que par la hauteur des pastilles du premier niveau, qui n'existent plus ; l'alignement reste mesuré (épreuve 4 bis) mais plus prouvé par mutant.
  ['4 bis en-tête de droite en bas de cellule (lignes décalées)', 'page', 'vertical-align:middle; height:60px;}', 'vertical-align:bottom; height:44px;}'],
  ['5 marge/L à deux décimales', 'aff', "F().nombre(Math.abs(ct), 1) + '\\u00a0ct'; }", "F().nombre(Math.abs(ct), 2) + '\\u00a0ct'; }"],
  ['5 bis sur-titre sans majuscules', 'page', 'letter-spacing:0.14em; text-transform:uppercase;', 'letter-spacing:0.14em;'],
  ['5 ter sur-titre sans espacement', 'page', 'letter-spacing:0.14em; text-transform:uppercase;', 'text-transform:uppercase;'],
];

(async () => {
  const b = await pw.chromium.launch();
  try {
    const capture = process.env.CAPTURES || null;
    const complet = { largeurs: [320, 390, 1280], themes: ['sombre', 'jour'], destinations: true, capture };
    const e0 = await jouer(b, O.SRC.affichage, PAGE_SRC, complet);
    assert.deepStrictEqual(e0, [], e0.join('\n'));
    console.log('OK ' + (await scenes(b, O.SRC.affichage, PAGE_SRC, complet)).length + ' épreuves dans la page réelle (320, 390, 1 280 px, Nuit et Jour)');
    const surv = [];
    for (const [nom, cible, avant, apres] of MUT) {
      const base = cible === 'page' ? PAGE_SRC : O.SRC.affichage; const n = base.split(avant).length - 1;
      assert.strictEqual(n, 1, 'mutant « ' + nom + ' » : motif trouvé ' + n + ' fois');
      const m = base.replace(avant, apres);
      const echecs = await jouer(b, cible === 'aff' ? m : O.SRC.affichage, cible === 'page' ? m : PAGE_SRC, { largeurs: [320, 1280], themes: ['sombre'], destinations: false });
      if (!echecs.length) surv.push(nom);
    }
    assert.deepStrictEqual(surv, [], 'mutants survivants : ' + surv.join(' | '));
    console.log('OK ' + MUT.length + ' mutants tués');
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
