// REV-B (graphisme seulement) : zone « Situation aujourd'hui » de NEXUS-Carburants-Pilotage-v1.html (fiche docs/conception/rev-b-carburants-performance-fiche.md,
// décision du gérant relayée par Guardian, commentaire 8183782358). Un mutant par cas : chaque épreuve est rejouée sur une copie MUTILÉE et doit rougir.
// L'ANIMATION de REV-B (ouverture sans mouvement, relevé qui change en 450 ms au plus) est couverte par test_rev_b_animation_niveau_20261229.js ; ce fichier ne garde que le graphisme.
// Le test T1 d'origine (départ à 90 %) est réécrit là-bas selon les règles du gérant (commentaire 8183782358). Aucune base, aucun réseau, aucune horloge ; rien ne dépend de origin/production.
// LIMITE ASSUMÉE (recette en ligne, Guardian 8191253336) : ce fichier lit la police sur le CSS DÉCLARÉ de la page seule ; il n'a donc pas vu la règle `!important` que nexus-carburants-mobile-polish-v2.js
// injecte à l'exécution. La police CALCULÉE sur la vraie page, avec ce script, est prouvée par test_rev_b_police_calculee_20261229.js.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const PAGE = fs.readFileSync(path.join(__dirname, 'NEXUS-Carburants-Pilotage-v1.html'), 'utf8');
let nbOk = 0, nbMutants = 0;
const ok = (l) => { nbOk++; console.log('OK : ' + l); };
const TIRET = '\u2014';

function muter(src, de, vers) {
  const n = src.split(de).length - 1;
  if (n !== 1) throw new Error('ancre de mutant absente ou non unique (' + n + ') : ' + de.slice(0, 70));
  return src.replace(de, () => vers);
}
function suite(corps) {
  const echecs = [];
  const t = (nom, fn) => { try { fn(); } catch (e) { if (/^ancre de mutant/.test(e.message)) throw e; echecs.push(nom + ' : ' + e.message); } };
  corps(t);
  return echecs;
}
function epreuve(nom, verif, mutants) {
  const e0 = suite((t) => verif(t, null));
  assert.strictEqual(e0.length, 0, nom + ' : rouge sur le vrai source : ' + e0.join(' | '));
  mutants.forEach(([libelle, mut]) => {
    const e = suite((t) => verif(t, mut));
    assert(e.length > 0, nom + ' : le mutant « ' + libelle + ' » n\'est PAS détecté');
    nbMutants++;
  });
  ok(nom + ' (' + mutants.length + ' mutant' + (mutants.length > 1 ? 's' : '') + ')');
}
// Extrait une fonction de la page (de « function nom » à son accolade fermante, repérée par l'indentation de la page).
function fonction(src, nom) {
  const i = src.indexOf('  function ' + nom + '(');
  if (i < 0) throw new Error('fonction absente : ' + nom);
  const j = src.indexOf('\n  }\n', i);
  return src.slice(i, j + 5);
}
function niveau(src) {
  const ctx = vm.createContext({});
  vm.runInContext(fonction(src, 'fmtL') + fonction(src, 'htmlNiveauCuve') + ';globalThis.f = htmlNiveauCuve;', ctx);
  return ctx.f;
}

// ---- T8 : cuve sans mesure ; T8b : cuve vide mesurée ; jamais confondues ----
epreuve('T8 : cuve SANS mesure : « Non mesuré » visible, aucun tiret, aucun remplissage, aucun compteur, piste rayée, repère théorique gardé s\'il est calculable', (t, mut) => {
  const f = niveau(mut ? mut(PAGE) : PAGE);
  t('absente avec repère', () => {
    const h = f(null, 0.5, null, 'var(--carb-id-go)');
    assert(h.includes('Non mesuré'), 'texte');
    assert(!h.includes(TIRET), 'aucun tiret');
    assert(!h.includes('carb-bar-remplissage'), 'aucun remplissage');
    assert(!/data-count|data-bar/.test(h), 'aucun compteur ni mouvement');
    assert(h.includes('carb-bar-piste-absente'), 'piste rayée');
    assert(/carb-bar-marqueur" style="left:50%;"/.test(h), 'repère théorique gardé');
    assert(!h.includes('carb-litres'), 'pas de ligne de litres tiret');
  });
  t('absente sans repère', () => {
    const h = f(null, null, null, 'var(--carb-id-go)');
    assert(h.includes('Non mesuré') && !h.includes('carb-bar-marqueur'), 'ni repère ni remplissage');
  });
}, [['tiret remis', (s) => muter(s, '<div class="carb-pct2 carb-nonmesure">Non mesuré</div>', '<div class="carb-pct2">' + TIRET + '</div>')],
  ['barre à zéro recréée', (s) => muter(s, '? `<div class="carb-bar-piste carb-bar-piste-absente">${repere}</div>`', '? `<div class="carb-bar-piste carb-bar-piste-absente"><div class="carb-bar-remplissage" data-pct="0" style="width:0%;"></div>${repere}</div>`')],
  ['repère théorique perdu', (s) => muter(s, '<div class="carb-bar-piste carb-bar-piste-absente">${repere}</div>', '<div class="carb-bar-piste carb-bar-piste-absente"></div>')]]);

epreuve('T8b : cuve réellement VIDE (mesure nulle) : « 0 % » et « 0 L », jauge à zéro, JAMAIS « Non mesuré » ; mesure absente et mesure nulle se distinguent', (t, mut) => {
  const f = niveau(mut ? mut(PAGE) : PAGE);
  t('vide', () => {
    const h = f(0, 0.4, 0, 'var(--carb-id-sp95)');
    assert(!h.includes('Non mesuré'), 'jamais « Non mesuré »');
    assert(/carb-pct-num">0<\/span><span class="carb-pct-signe">%/.test(h), '0 %');
    assert(/carb-litres">0 L</.test(h), '0 L');
    assert(/carb-bar-remplissage" data-pct="0"/.test(h), 'jauge à zéro, présente');
    assert(!h.includes('carb-bar-piste-absente'), 'pas la piste rayée');
  });
  t('mesure absente ≠ mesure nulle', () => {
    assert.notStrictEqual(f(null, null, null, 'c'), f(0, null, 0, 'c'));
    assert(f(null, null, null, 'c').includes('Non mesuré') && !f(0, null, 0, 'c').includes('Non mesuré'), 'absente : Non mesuré ; nulle : jamais');
  });
  t('capacité inconnue mais litres connus : litres montrés, pas « Non mesuré »', () => {
    const h = f(null, null, 1200, 'c');
    assert(!h.includes('Non mesuré') && /1\D?200 L/.test(h), 'litres connus');
  });
  t('mesurée', () => {
    const h = f(0.62, 0.6, 3100, 'c');
    assert(h.includes('>62<') && h.includes('data-pct="62"') && h.includes('left:60%'));
  });
}, [['0 traité comme absence', (s) => muter(s, 'const absente = pctStock == null && stockAffiche == null;', 'const absente = !pctStock && !stockAffiche;')],
  ['absence traitée comme zéro', (s) => muter(s, 'const absente = pctStock == null && stockAffiche == null;', 'const absente = false;')]]);

// ---- Chromium : polices, couleurs, contrastes, débordement, halo ----
async function chromium() {
  let pw;
  try { pw = require('playwright'); } catch (e) {
    try { pw = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright'); } catch (e2) { console.log('SKIP couche Chromium : Playwright indisponible (les épreuves de source ont tourné)'); return; }
  }
  const nav = await pw.chromium.launch();
  const styles = (src) => (src.match(/<style>[\s\S]*?<\/style>/g) || []).join('\n').replace(/<\/?style>/g, '');
  const lum = (c) => { const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
  const ct = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  async function mesurer(src, theme, w) {
    const f = niveau(src), css = styles(src);
    const cartes = [['go', 'GO', f(0.62, 0.6, 3100, 'var(--carb-id-go)'), 'go'], ['sp95', 'SP95', f(0, 0.3, 0, 'var(--carb-id-sp95)'), 'sp95'], ['gnr', 'GNR', f(0.4, 0.4, 2000, 'var(--carb-id-gnr)'), 'gnr'], ['abs', 'GNR', f(null, 0.4, null, 'var(--carb-id-gnr)'), 'gnr']];
    const html = '<div class="situation-grid" style="display:grid;grid-template-columns:repeat(' + (w >= 900 ? 4 : 1) + ',1fr);gap:8px;padding:0 12px">'
      + cartes.map(([k, n, h, v]) => '<div class="carb-carte2" id="c_' + k + '" style="--carb-couleur:var(--carb-id-' + v + ');"><div class="carb-carte2-titre"><span class="carb-carte2-nom"><span class="carb-pastille-ronde"></span>' + n + '</span></div>' + h + '<div class="carb-bloc carb-bloc-controle"><div class="carb-bloc-titre">Contrôle du jour</div></div></div>').join('') + '</div>';
    const ctx = await nav.newContext({ viewport: { width: w, height: 900 } });
    const p = await ctx.newPage();
    await p.setContent('<!DOCTYPE html><html lang="fr" data-theme="' + theme + '"><head><meta charset="utf-8"><style>' + css + '</style></head><body>' + html + '</body></html>');
    const r = await p.evaluate(() => {
      const g = (sel) => { const e = document.querySelector(sel); return e ? getComputedStyle(e) : null; };
      const pct = g('#c_go .carb-pct2'), lit = g('#c_go .carb-litres'), tit = g('#c_go .carb-bloc-titre'), nm = g('#c_abs .carb-nonmesure');
      const fill = (k) => { const e = document.querySelector('#c_' + k + ' .carb-bar-remplissage'); return e ? getComputedStyle(e).backgroundColor : null; };
      const piste = (k) => getComputedStyle(document.querySelector('#c_' + k + ' .carb-bar-piste')).backgroundColor;
      const ombre = getComputedStyle(document.getElementById('c_gnr')).boxShadow;
      const ag = getComputedStyle(document.querySelector('#c_abs .carb-bar-piste-absente'));
      return { pctFam: pct.fontFamily, pctNum: pct.fontVariantNumeric, pctPoids: pct.fontWeight, litFam: lit.fontFamily, litNum: lit.fontVariantNumeric, litPoids: lit.fontWeight,
        titreFam: tit.fontFamily, nmTaille: nm.fontSize, nmTxt: document.querySelector('#c_abs .carb-nonmesure').textContent,
        fillGo: fill('go'), pisteGo: piste('go'), fillSp: fill('sp95'), pisteSp: piste('sp95'), fillGnr: fill('gnr'), ombre,
        rayure: ag.backgroundImage, pisteAbs: ag.backgroundColor,
        deborde: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        hauteurs: ['go', 'sp95', 'gnr', 'abs'].map((k) => Math.round(document.getElementById('c_' + k).getBoundingClientRect().height)) };
    });
    await ctx.close(); return r;
  }
  const verifier = (r, theme) => {
    const e = [];
    if (!/Plex Sans/.test(r.pctFam) || /Mono/.test(r.pctFam)) e.push('pourcentage pas en Plex Sans : ' + r.pctFam);
    if (!/Plex Sans/.test(r.litFam) || /Mono/.test(r.litFam)) e.push('litres pas en Plex Sans : ' + r.litFam);
    if (!/tabular-nums/.test(r.pctNum) || !/tabular-nums/.test(r.litNum)) e.push('chiffres non tabulaires');
    if (r.pctPoids !== '600' || r.litPoids !== '600') e.push('graisse ' + r.pctPoids + '/' + r.litPoids);
    if (!/Mono/.test(r.titreFam)) e.push('titre de bloc plus en mono');
    if (r.nmTxt !== 'Non mesuré') e.push('texte absent');
    if (!/repeating-linear-gradient/.test(r.rayure)) e.push('piste non rayée');
    if (r.deborde) e.push('débordement horizontal');
    if (theme === 'jour') {
      if (ct(r.fillGo, r.pisteGo) < 3) e.push('Jour GO ' + ct(r.fillGo, r.pisteGo).toFixed(2));
      if (ct(r.fillSp, r.pisteSp) < 3) e.push('Jour SP95 ' + ct(r.fillSp, r.pisteSp).toFixed(2));
    } else if (r.fillGo !== 'rgb(245, 208, 51)') e.push('Nuit : GO a changé ' + r.fillGo);
    if (/rgba?\((240, 87, 90|224, 65, 75)/.test(r.ombre) || /\b(0px 0px 1[0-9]px|0px 0px 2[0-9]px)\b/.test(r.ombre)) e.push('halo hors alerte : ' + r.ombre);
    return e;
  };
  const cas = [[390, 'sombre'], [390, 'jour'], [1280, 'sombre'], [1280, 'jour'], [320, 'jour']];
  const mesures = {};
  for (const [w, th] of cas) {
    const r = await mesurer(PAGE, th, w); const e = verifier(r, th);
    if (e.length) { await nav.close(); }
    assert.strictEqual(e.length, 0, 'REV-B ' + w + ' ' + th + ' : ' + e.join(', '));
    mesures[w + th] = { gnrJour: th === 'jour' ? +ct(r.fillGnr, r.pisteGo).toFixed(2) : undefined, go: +ct(r.fillGo, r.pisteGo).toFixed(2), sp95: +ct(r.fillSp, r.pisteSp).toFixed(2), hauteurs: r.hauteurs };
  }
  const MUTS = [
    ['pourcentage remis en mono', (s) => muter(s, '.carb-bloc-niveau .carb-pct2, .carb-bloc-niveau .carb-litres{font-family:var(--sans) !important;', '.carb-bloc-niveau .carb-pct2, .carb-bloc-niveau .carb-litres{font-family:var(--mono);')],
    ['chiffres non tabulaires', (s) => muter(s, '.carb-litres{font-family:var(--sans) !important; font-variant-numeric:tabular-nums; font-weight:600;}', '.carb-litres{font-family:var(--sans) !important; font-variant-numeric:normal; font-weight:600;}')],
    ['teinte Jour GO remise à #F5D033', (s) => muter(s, '--carb-id-go:#A67C00;', '--carb-id-go:#F5D033;')],
    ['teinte Jour SP95 remise à #34D399', (s) => muter(s, '--carb-id-sp95:#0E9F6E;', '--carb-id-sp95:#34D399;')],
    ['piste sans rayure', (s) => muter(s, '.carb-bar-piste.carb-bar-piste-absente{background:repeating-linear-gradient(135deg,', '.carb-bar-piste.carb-bar-piste-absente{background:linear-gradient(135deg,')],
    ['halo d\'identité (GNR) sur la carte', (s) => s.replace('</style>', '.carb-carte2{--halo-statut:0 0 16px var(--carb-couleur);}</style>')],
    ['couleur GO de Nuit changée', (s) => muter(s, '--carb-id-go:#F5D033; --carb-id-sp95', '--carb-id-go:#FFD700; --carb-id-sp95')]];
  for (const [lib, mut] of MUTS) {
    let detecte = false;
    for (const [w, th] of cas) { const e = verifier(await mesurer(mut(PAGE), th, w), th); if (e.length) { detecte = true; break; } }
    assert(detecte, 'REV-B : le mutant « ' + lib + ' » n\'est PAS détecté'); nbMutants++;
  }
  ok('REV-B Chromium (390, 1 280 et 320 px, Nuit et Jour) : pourcentage et litres en Plex Sans tabulaire 600, titres de bloc en mono, contraste de la jauge Jour ≥ 3:1 (GO, SP95), couleurs de Nuit inchangées, piste rayée, aucun halo hors alerte, aucun débordement (' + MUTS.length + ' mutants)');
  console.log('MESURES REV-B ' + JSON.stringify(mesures));
  await nav.close();
}

// ---- Règles de source ----
epreuve('T7 : l\'identité du carburant n\'est lue par aucune règle d\'alerte ; seuls --red et --amber nourrissent les halos de statut', (t, mut) => {
  const s = mut ? mut(PAGE) : PAGE;
  t('statut sans identité', () => s.split('\n').filter((l) => /statut-(corriger|surveiller)/.test(l)).forEach((l) => assert(!/carb-couleur|carb-id-/.test(l), 'règle d\'alerte lisant l\'identité : ' + l.trim().slice(0, 80))));
  t('halos', () => assert(/statut-corriger\{--halo-statut:0 0 16px color-mix\(in srgb, var\(--red\)/.test(s) && /statut-surveiller\{--halo-statut:0 0 16px color-mix\(in srgb, var\(--amber\)/.test(s)));
  t('les trois identités sont des variables', () => assert(/gnr: 'var\(--carb-id-gnr\)'/.test(s) && /go: 'var\(--carb-id-go\)'/.test(s) && /sp95: 'var\(--carb-id-sp95\)'/.test(s)));
}, [['halo de statut lit l\'identité', (s) => s.replace('.carb-carte2.statut-corriger{--halo-statut:0 0 16px color-mix(in srgb, var(--red) 28%, transparent);}', '.carb-carte2.statut-corriger{--halo-statut:0 0 16px color-mix(in srgb, var(--carb-couleur) 28%, transparent);}')],
  ['identité en dur', (s) => muter(s, "gnr: 'var(--carb-id-gnr)'", "gnr: '#F0575A'")]]);
epreuve('Q6 : l\'ancienne jauge verticale (.carb-jauge*) n\'existe plus dans la page ; aucun @keyframes ajouté ; la page n\'est pas raccordée à Reveal (le mouvement du niveau appartient à la page : voir le test de l\'animation)', (t, mut) => {
  const s = mut ? mut(PAGE) : PAGE;
  t('jauge', () => assert(!/\.carb-jauge/.test(s) && !/carb-jauge/.test(s.replace(/id="jaugeLegende"/g, ''))));
  t('keyframes', () => assert(!/@keyframes/.test(s)));
  t('pas de Reveal', () => assert(!/nexus-reveal\.js|data-count/.test(s)));
}, [['jauge remise', (s) => s.replace('</style>', '.carb-jauge{width:34px;}</style>')], ['animation ajoutée', (s) => s.replace('</style>', '@keyframes zz{from{opacity:0}to{opacity:1}}</style>')]]);

chromium().then(() => { console.log('\n' + nbOk + ' épreuves, ' + nbMutants + ' mutants détectés'); process.exit(process.exitCode || 0); }).catch((e) => { console.error('ÉCHEC : ' + (e && e.stack || e)); process.exit(1); });
