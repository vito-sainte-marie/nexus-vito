'use strict';
// LOT D, ajout du gérant (30/12, 19:29) : une fois les données complètes ET confirmées, le PREMIER ÉCRAN de la carte « Marge et stock carburant » est IDENTIQUE à la maquette #795 :
// mêmes textes, mêmes montants, et ni ligne de motif, ni liste de dates, ni pastille « estimé ». Les mentions estimé / confirmé, les jours valorisés et les dates à vérifier restent DANS « Détail des marges ».
// Mesure dans Chromium (Nuit, 1 280 px), dans la feuille de style de la vraie page ; les textes attendus sont LUS dans la maquette (docs/conception/maquettes/marge-stock-carburant-2026-12-30.html), jamais retapés ici.
// Si Playwright est absent, l'épreuve s'IGNORE À VOIX HAUTE (message sur la sortie d'erreur, annotation ::warning:: en CI) : jamais en silence. Aucune donnée réelle.
// Capture comparative (maquette à gauche, rendu réel à droite) : CAPTURE_DIR=/chemin/hors/depot node test_carburant_marge_maquette_795_20261231.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const O = require('./marge-outils-epreuves.js');

let pw = null;
for (const cible of ['playwright', path.join(process.env.PLAYWRIGHT_DIR || '', 'node_modules', 'playwright')]) { try { pw = require(cible); break; } catch (e) { /* suivant */ } }
if (!pw) { try { pw = require(require('child_process').execSync('npm root -g', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() + '/playwright'); } catch (e) { /* absent */ } }
if (!pw) {
  const msg = 'IGNORÉ : Playwright absent, la comparaison du premier écran à la maquette #795 (Nuit, 1 280 px) n\'a PAS été mesurée.';
  console.error('/!\\ ' + msg); if (process.env.CI) console.log('::warning title=Maquette 795 non mesurée::' + msg); else console.log(msg);
  process.exit(0);
}

const { M, Q } = O.chargerMoteurEtQualification();
const MAQUETTE = O.lire('docs/conception/maquettes/marge-stock-carburant-2026-12-30.html');
const PAGE = O.lire('NEXUS-Carburants-Pilotage-v1.html');
const STYLES = (PAGE.match(/<style[^>]*>[\s\S]*?<\/style>/g) || []).join('\n');
const FORMATS = O.lire('nexus-formats-fr.js');

function rendu(srcNoyau, srcAffichage, surcharge) {
  const fen = {}; const MG = O.chargerModule(srcNoyau, fen); fen.NexusCarburantMarge = MG; fen.NexusFormats = O.chargerModule(FORMATS, {});
  const A = O.chargerModule(srcAffichage, fen);
  return A.rendre({ type: 'mois', resultat: MG.analyserMarge(O.entreesRecette(M, Q, surcharge)) });
}
// Coquille de bureau, comme la mesure de rendu de la rubrique : le .phone de la page, sans menu.
const doc = (corps) => '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + STYLES
  + '<style>body.nexus-desktop{justify-content:flex-start !important; align-items:stretch;} body.nexus-desktop > .phone{max-width:none !important; flex:1; min-width:0; border-left:none !important;} .menu-fictif{width:230px; flex-shrink:0;}</style>'
  + '</head><body class="nexus-desktop"><div class="menu-fictif"></div><div class="phone"><section class="sec"><div class="accordion-card"><div class="accordion-body" style="padding-top:14px"><div id="margeZone" class="marge-rubrique">' + corps + '</div></div></div></section></div></body></html>';

const norm = (t) => String(t).replace(/[\u00a0\u202f]/g, ' ').replace(/[›⌄]/g, '').replace(/[ \t]+/g, ' ').split('\n').map((x) => x.trim()).filter(Boolean);
const IGNOREES_MAQUETTE = [/^(mois|3 mois|6 mois|12 mois|année civile)$/i, /données fictives/i, /^i$/i, /^tarifs et coût moyen du stock$/i, /^carburant\b/i];

async function mesurer(page, corps) {
  await page.setContent(doc(corps)); await page.waitForTimeout(60);
  return page.evaluate(() => {
    const z = document.getElementById('margeZone');
    const vus = (sel) => [...z.querySelectorAll(sel)].filter((e) => { const r = e.getBoundingClientRect(), d = e.closest('details'); return (!d || d.open) && r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }).length;   // seuls les éléments VISIBLES comptent : le contenu replié de « Détail des marges » est dans le DOM mais pas à l'écran
    const cartes = [...z.querySelectorAll('.marge-carte, .marge-cartes > *')];
    return { texte: z.innerText, mentions: vus('.marge-mention'), estimes: vus('[data-etat="estime"]'), motif: vus('.marge-motif-ligne, [data-etat="motif"]'),
      listes: vus('.marge-liste'), aideEstimee: vus('[data-etat="aide-estimee"]'), nbCartes: cartes.length, debord: document.documentElement.scrollWidth > window.innerWidth };
  });
}
function ecarts(attendu, reel, m) {
  const f = [], lignesReelles = norm(reel.texte).map((x) => x.toLowerCase());
  attendu.forEach((a) => { if (lignesReelles.indexOf(a.toLowerCase()) < 0) f.push('texte de la maquette absent du rendu : « ' + a + ' »'); });
  if (reel.mentions || reel.estimes) f.push(reel.mentions + ' pastille(s) estimé / confirmé au premier niveau');
  if (reel.motif) f.push('ligne de motif au premier niveau'); if (reel.listes) f.push('liste (dates ou motifs) au premier niveau'); if (reel.aideEstimee) f.push('note « estimée » au premier niveau');
  if (/estim|confirm|vérifier|valorisé/i.test(reel.texte)) f.push('mot estimé / confirmé / vérifier / valorisé au premier niveau');
  if (reel.debord) f.push('débordement horizontal'); return f;
}

(async () => {
  const b = await pw.chromium.launch(), page = await b.newPage({ viewport: { width: 1280, height: 1000 } });
  // 1. Les textes et montants attendus sont LUS dans la maquette (scène « Nuit, 1 280 px » complète, sans part estimée).
  await page.setContent(MAQUETTE);
  const maq = await page.evaluate(() => { const l = [...document.querySelectorAll('.maq-legende')].find((x) => x.textContent.trim() === 'Nuit, 1 280 px'); const c = l.parentElement.querySelector('.rub-corps'); return { texte: c.innerText, mentions: c.querySelectorAll('.marge-mention, [data-etat="estime"], .estime').length }; });
  const attendu = norm(maq.texte).filter((x) => !IGNOREES_MAQUETTE.some((re) => re.test(x)));
  ['22 160 €', '13,85 ct/L', '160 000 L vendus', '−240 € par rapport à 14 ct/L', '+400 €'].forEach((x) => assert.ok(norm(maq.texte).join('\n').indexOf(x) >= 0, 'la maquette lue contient « ' + x + ' »'));
  assert.ok(attendu.length >= 15, 'texte de la maquette lu : ' + attendu.length + ' lignes');
  // la maquette elle-même n'a ni pastille ni motif dans sa scène complète
  assert.ok(!/estim|confirm/i.test(maq.texte), 'la scène complète de la maquette ne porte aucune mention');

  const N = O.SRC.noyau, A = O.SRC.affichage;
  // 2. Rendu réel, recette complète et confirmée : identique à la maquette.
  const confirmee = await mesurer(page, rendu(N, A));
  assert.deepStrictEqual(ecarts(attendu, confirmee), [], 'recette confirmée');
  // 3. Même scène AVEC un stock initial du GNR entièrement confirmé par la facture (point zéro posé) : toujours identique, aucune mention, aucun montant changé.
  const graine = { gnr: { cout: 1.06, litresStock: 3500, litresConfirmes: 3500, dateRef: '2026-11-01' } };
  const initialConfirme = await mesurer(page, rendu(N, A, { stocksInitiaux: graine }));
  assert.deepStrictEqual(ecarts(attendu, initialConfirme), [], 'stock initial du GNR entièrement confirmé');
  assert.strictEqual(norm(initialConfirme.texte).join('|'), norm(confirmee.texte).join('|'), 'le point zéro confirmé ne change aucun texte ni aucun montant du premier écran');
  // 4. Information (mesurée, non jugée) : la même scène avec une PART ESTIMÉE du stock initial du GNR. Le premier niveau garde le comportement de la maquette « avec une part estimée » ; le nombre de mentions est affiché pour décision.
  const estimee = await mesurer(page, rendu(N, A, { stocksInitiaux: { gnr: Object.assign({}, graine.gnr, { litresConfirmes: 1000 }) } }));
  console.log('INFO part estimée du GNR : ' + estimee.mentions + ' mention(s) « estimé(e) » au premier niveau, ' + estimee.aideEstimee + ' note d\'aide, listes ' + estimee.listes);
  assert.ok(estimee.mentions >= 1, 'une part estimée est signalée au premier niveau (règle 3.1 : un coût estimé n\'est jamais une marge confirmée)');
  assert.ok(!estimee.motif && !estimee.listes, 'ni ligne de motif ni liste de dates au premier niveau, même avec une part estimée');
  assert.ok(!norm(estimee.texte).join(' ').match(/\d{2}\/\d{2}|jour(s)? (valorisé|incomplet)/i), 'aucune date ni jour valorisé au premier niveau');
  console.log('OK : première écran confirmé identique à la maquette #795 (' + attendu.length + ' lignes comparées), avec et sans point zéro confirmé');

  // 5. Capture comparative, hors dépôt, sur demande.
  if (process.env.CAPTURE_DIR) {
    const dir = process.env.CAPTURE_DIR; fs.mkdirSync(dir, { recursive: true });
    await page.setContent(MAQUETTE);
    const g = await page.evaluate(() => { const l = [...document.querySelectorAll('.maq-legende')].find((x) => x.textContent.trim() === 'Nuit, 1 280 px'); l.parentElement.id = 'cible-maquette'; return true; });
    const maqPng = await (await page.$('#cible-maquette .cadre')).screenshot();
    await page.setContent(doc(rendu(N, A))); await page.waitForTimeout(80);
    const reelPng = await (await page.$('.phone')).screenshot();
    const comp = await b.newPage({ viewport: { width: 2000, height: 1000 } });
    await comp.setContent('<body style="margin:0;background:#222;color:#fff;font:14px sans-serif"><div style="display:flex;gap:12px;padding:12px;align-items:flex-start"><div><p>Maquette #795 (Nuit, 1 280 px)</p><img style="max-width:980px" src="data:image/png;base64,' + maqPng.toString('base64') + '"></div><div><p>Rendu réel, recette complète confirmée (même largeur)</p><img style="max-width:980px" src="data:image/png;base64,' + reelPng.toString('base64') + '"></div></div></body>');
    await comp.waitForTimeout(100);
    const sortie = path.join(dir, 'comparatif-maquette-795-nuit-1280.png'); await comp.screenshot({ path: sortie, fullPage: true });
    console.log('CAPTURE : ' + sortie);
  }

  // 6. Mutants (règle 12.10) : un écart au premier écran DOIT être vu.
  const MUT = [
    ['pastille « estimé » sur un chiffre confirmé', 'N', 'A', "if (!estime) return '';", "if (false) return '';"],
    ['ligne de motif au premier écran', 'N', 'A', "html += '<div class=\"marge-note\">' + esc(AIDE_BASE) + '</div>';", "html += '<p class=\"marge-motif-ligne\" data-etat=\"motif\">coût du stock inconnu.</p><div class=\"marge-note\">' + esc(AIDE_BASE) + '</div>';"],
    ['note « estimée » au premier écran', 'N', 'A', "if (r.analyse.etats.totalEstime || r.analyse.etats.variationEstimee) html +=", "if (true) html +="],
    ['lien « Détail des marges » renommé', 'N', 'A', "return lienDetail('Détail des marges', parts, sectionCarburants(r));", "return lienDetail('Voir le détail', parts, sectionCarburants(r));"],
    ['stock initial confirmé traité comme estimé', 'N', 'A', null, null],
  ];
  const surv = [];
  for (const [nom, , , a, bb] of MUT) {
    let n = N, af = A;
    if (a) { const c = (A.split(a).length - 1); assert.strictEqual(c, 1, 'mutant « ' + nom + ' » : motif trouvé ' + c + ' fois'); af = A.replace(a, bb); }
    else { const x = 'const estimes = si.litresStock - si.litresConfirmes;'; assert.strictEqual(N.split(x).length - 1, 1); n = N.replace(x, 'const estimes = si.litresStock;'); }
    const m = await mesurer(page, rendu(n, af, { stocksInitiaux: graine }));
    if (!ecarts(attendu, m).length) surv.push(nom);
  }
  assert.deepStrictEqual(surv, [], 'mutants survivants : ' + surv.join(' | '));
  console.log('OK : ' + MUT.length + ' mutants tués');
  await b.close();
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
