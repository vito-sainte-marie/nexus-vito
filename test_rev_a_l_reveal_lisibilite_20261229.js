// REV-A (socle Reveal) et REV-L (lisibilité de Pulse) : épreuves du lot de code (fiche docs/conception/rev-a-l-reveal-lisibilite-fiche.md, section 6).
// Un mutant par cas : chaque épreuve est rejouée sur une copie MUTILÉE du source et doit rougir. On vérifie la valeur finale ET l'évolution
// image par image. Aucune base, aucun réseau, aucune horloge réelle (horloge et boucle d'images pilotées à la main) ; rien ne dépend de
// origin/production : les fichiers lus sont ceux de l'arbre testé. Chromium (playwright global) pour les règles CSS, les contrastes et les lignes.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const DIR = __dirname;
const lire = (f) => fs.readFileSync(path.join(DIR, f), 'utf8');
const SRC_REVEAL = lire('nexus-reveal.js');
const CSS_SK = lire('nexus-skeleton.css'), CSS_MV = lire('nexus-mouvement.css');
const APP = lire('NEXUS-App-v1.html'), BRIEF = lire('NEXUS-Brief-v1.html');
const THEME = require('./nexus-theme.js');
let nbOk = 0, nbMutants = 0;
const ok = (l) => { nbOk++; console.log('OK : ' + l); };

function muter(src, de, vers) {
  const n = src.split(de).length - 1;
  if (n !== 1) throw new Error('ancre de mutant absente ou non unique (' + n + ') : ' + de.slice(0, 70));
  return src.replace(de, () => vers);
}
// Exécute des vérifications ; rend la liste des échecs.
function suite(corps) {
  const echecs = [];
  const t = (nom, fn) => { try { fn(); } catch (e) { if (/^ancre de mutant/.test(e.message)) throw e; echecs.push(nom + ' : ' + e.message); } };
  corps(t);
  return echecs;
}
// Une épreuve : verte sur le vrai source, rouge sur chaque mutant.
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

// Monde minimal : document, éléments, horloge, boucle d'images et préférence de mouvement pilotés à la main.
function monde(opt, src) {
  opt = opt || {};
  let now = 0; const files = []; const ecouteurs = {}; const surPref = [];
  const pref = { matches: !!opt.reduit };
  function el(attrs) {
    const n = { _a: Object.assign({}, attrs), style: { setProperty() {}, transform: '' }, children: [], textContent: '', className: '', offsetWidth: 0, classList: { toggle() {}, add() {} },
      getAttribute(k) { return k in n._a ? n._a[k] : null; }, setAttribute(k, v) { n._a[k] = v; },
      appendChild(c) { n.children.push(c); }, querySelectorAll(s) { return n._q && n._q[s] || []; },
      closest() { return n._g || null; }, contains(x) { return x === n || (n._k || []).includes(x); } };
    return n;
  }
  const racine = { hasAttribute: (k) => !!opt.socle && k === 'data-reveal-socle' };
  const document = { hidden: !!opt.cache, readyState: 'complete', documentElement: racine,
    createElement() { return el(); }, addEventListener(k, f) { ecouteurs[k] = f; } };
  const JETONS = { '--m-d-reveal': '300ms', '--m-d-count': '450ms', '--m-d-fade': '320ms', '--m-stagger': '60ms', '--m-stagger-max': '360ms' };
  const w = { document, performance: { now: () => now }, requestAnimationFrame: (f) => files.push(f) && files.length, cancelAnimationFrame(i) { if (i) files[i - 1] = () => {}; },
    getComputedStyle: () => ({ getPropertyValue: (k) => JETONS[k] || '' }),
    matchMedia: () => ({ get matches() { return pref.matches; }, addEventListener(k, f) { if (k === 'change') surPref.push(f); } }), Intl, console };
  w.window = w; w.globalThis = w;
  vm.runInNewContext(src || SRC_REVEAL, w);
  return { R: w.NexusReveal, el, ecouteurs, avancer(ms) { now += ms; }, image(ts) { const f = files.splice(0); f.forEach((g) => g(ts)); }, now: () => now,
    enAttente: () => files.length, changerPreference(v) { pref.matches = v; surPref.forEach((f) => f({ matches: v })); } };
}
const compteur = (m, v, dec) => m.el({ 'data-count': String(v), 'data-dec': String(dec || 0) });
const texte = (c) => c.children[1] ? c.children[1].textContent : c.textContent;
const nombre = (c) => parseFloat(texte(c).replace(/\s/g, '').replace(',', '.'));
function proportionBarre(b) { const r = /scale[XY]\(([\d.e-]+)\)/.exec(b.style.transform); return r ? parseFloat(r[1]) : 1; }
// n indicateurs (chiffre) + k barres seules dans une section
function section(m, n, k, cle) {
  const sec = m.el(cle ? { 'data-reveal-cle': cle } : {}), cs = [], bs = [];
  for (let i = 0; i < n; i++) cs.push(compteur(m, 1000 + i * 111));
  for (let i = 0; i < (k || 0); i++) bs.push(m.el({ 'data-bar': '' }));
  sec._q = { '[data-count]': cs, '[data-bar]': bs };
  return { sec, cs, bs };
}
// Rejoue image par image (pas de 1 ms) : rend, pour chaque compteur, la suite de valeurs et le dernier instant de changement.
function rejouer(m, cs, ms) {
  const T0 = m.now(), vus = cs.map((c) => texte(c)), suites = cs.map((c) => [nombre(c)]); let dernier = 0;
  for (let t = 0; t < (ms || 700); t++) {
    m.avancer(1); m.image(m.now());
    cs.forEach((c, k) => { const x = texte(c); if (x !== vus[k]) { vus[k] = x; suites[k].push(nombre(c)); dernier = m.now() - T0; } });
  }
  return { suites, dernier };
}

// ---- T1 : le dernier compteur finit en 450 ms au plus (jamais 480 ni 540) ----
const MUT_PLAFOND = ['plafond de délai retiré (STAGGER_MAX seul)', (s) => muter(s, 'Math.min(D.STAGGER_MAX, D.COUNT - D.MICRO)', 'D.STAGGER_MAX')];
epreuve('T1 : de 1 à 24 indicateurs, la dernière valeur change au plus 450 ms après l\'arrivée de la section (6 : ≤ 450, 7 et plus : ≤ 450)', (t, mut) => {
  [1, 3, 5, 6, 7, 8, 12, 24].forEach((n) => t('n=' + n, () => {
    const m = monde({ socle: true }, mut ? mut(SRC_REVEAL) : SRC_REVEAL), { sec, cs } = section(m, n, 0);
    m.R.Motion.section(sec);
    const r = rejouer(m, cs);
    assert(r.dernier <= 450, 'dernier changement à ' + r.dernier + ' ms');
    cs.forEach((c, k) => assert.strictEqual(nombre(c), 1000 + k * 111, 'valeur finale'));
  }));
}, [MUT_PLAFOND]);

// ---- T1b : le test existant (test_reveal_v0) accepte 450 ms et plus 620 : lu dans le source du test ----
epreuve('T1b : test_reveal_v0_20261129.js ne tolère plus l\'ancien budget de 620 ms pour la page socle', (t, mut) => {
  const src = mut ? mut(lire('test_reveal_v0_20261129.js')) : lire('test_reveal_v0_20261129.js');
  t('450 présent', () => assert(/fin <= 450 \+ 17/.test(src)));
  t('620 absent', () => assert(!/600 \+ 20/.test(src)));
}, [['retour à 620', (s) => s.replace('fin <= 450 + 17', 'fin <= 600 + 20')]]);

// ---- T2 : au-delà de 24, décision au niveau du groupe ----
epreuve('T2 : 24 indicateurs s\'animent ; à 25 et 30, aucun ne s\'anime, tous à la valeur finale dès le premier rendu, aucune image demandée', (t, mut) => {
  [[24, true], [25, false], [30, false]].forEach(([n, anime]) => t('n=' + n, () => {
    const m = monde({ socle: true }, mut ? mut(SRC_REVEAL) : SRC_REVEAL), { sec, cs } = section(m, n, 0);
    m.R.Motion.section(sec);
    if (anime) {
      assert(m.enAttente() > 0, 'une image doit être demandée');
      m.image(m.now()); assert(nombre(cs[0]) < 1000, 'le premier indicateur part sous sa valeur finale');
    } else {
      cs.forEach((c, k) => assert.strictEqual(nombre(c), 1000 + k * 111, 'indicateur ' + k + ' à sa valeur finale tout de suite'));
      assert.strictEqual(m.enAttente(), 0, 'aucune image demandée');
    }
  }));
}, [['décision par compteur (code d\'avant)', (s) => muter(s, 'if (s && compteurs.length + seules.length > D.MAX) anime = false;', '')]]);
epreuve('T2b : les barres seules comptent dans la limite (20 chiffres + 5 barres = 25 : tout posé ; 20 + 4 = 24 : animé)', (t, mut) => {
  [[20, 5, false], [20, 4, true]].forEach(([n, k, anime]) => t(n + '+' + k, () => {
    const m = monde({ socle: true }, mut ? mut(SRC_REVEAL) : SRC_REVEAL), { sec, cs, bs } = section(m, n, k);
    m.R.Motion.section(sec); m.image(m.now());
    if (anime) assert(nombre(cs[0]) < 1000 && proportionBarre(bs[0]) < 1, 'animé');
    else { assert.strictEqual(nombre(cs[0]), 1000); bs.forEach((b) => assert.strictEqual(proportionBarre(b), 1)); }
  }));
}, [['barres exclues de la limite', (s) => muter(s, 'compteurs.length + seules.length > D.MAX', 'compteurs.length > D.MAX')]]);

// ---- T3 : élément recréé (mémoire par clé) ----
function jouerDeuxFois(mut, v2) {
  const m = monde({ socle: true }, mut ? mut(SRC_REVEAL) : SRC_REVEAL);
  const a = section(m, 1, 0, 'carte'); m.R.Motion.section(a.sec); rejouer(m, a.cs, 600);
  const b = section(m, 1, 0, 'carte'); if (v2 != null) { b.cs[0]._a['data-count'] = String(v2); }
  m.R.Motion.section(b.sec);
  return { m, b };
}
epreuve('T3 : élément recréé sous la même clé et la même valeur finale : 1 000 dès l\'instant du rendu, jamais 900', (t, mut) => {
  t('même valeur', () => {
    const { m, b } = jouerDeuxFois(mut);
    assert.strictEqual(nombre(b.cs[0]), 1000, 'à l\'instant du rendu');
    m.image(m.now());
    const r = rejouer(m, b.cs, 700);
    assert.strictEqual(r.suites[0].length, 1, 'aucune valeur intermédiaire : ' + r.suites[0].join(' '));
    assert.strictEqual(nombre(b.cs[0]), 1000);
  });
}, [['mémoire désactivée', (s) => muter(s, "typeof memoire[k] === 'number' ? memoire[k] : null", 'null')]]);
epreuve('T3b : même clé, valeur différente : départ à l\'ancienne valeur montrée (1 000), croissance continue vers 1 100, jamais 90 %', (t, mut) => {
  t('autre valeur', () => {
    const { m, b } = jouerDeuxFois(mut, 1100);
    assert.strictEqual(nombre(b.cs[0]), 1000, 'départ');
    const r = rejouer(m, b.cs, 700), s = r.suites[0];
    assert(s.every((v, i) => i === 0 || v >= s[i - 1]), 'croissance monotone : ' + s.join(' '));
    assert(s.every((v) => v >= 1000 && v <= 1100), 'jamais sous l\'ancienne valeur ni au-dessus de l\'officielle');
    assert.strictEqual(s[s.length - 1], 1100); assert(r.dernier <= 450, 'fin ≤ 450 ms : ' + r.dernier);
  });
}, [['départ à 90 % de la nouvelle', (s) => muter(s, "if (vue === el._mFin) Count.fixer(el); else compter(el, vue, el._mFin,", "if (vue === el._mFin) Count.fixer(el); else compter(el, el._mFin * 0.9, el._mFin,")]]);
epreuve('T3c : sans clé, le comportement est celui d\'avant (départ à 90 %, aucune mémoire)', (t, mut) => {
  t('sans clé', () => {
    const m = monde({ socle: true }, mut ? mut(SRC_REVEAL) : SRC_REVEAL);
    const a = section(m, 1, 0); m.R.Motion.section(a.sec); rejouer(m, a.cs, 600);
    const b = section(m, 1, 0); m.R.Motion.section(b.sec); m.image(m.now());
    const v = nombre(b.cs[0]); assert(v >= 900 && v < 1000, 'repart de 90 % : ' + v);
  });
}, [['clé supposée', (s) => muter(s, "var cle = s && sec.getAttribute ? sec.getAttribute('data-reveal-cle') : null;", "var cle = 'k';")]]);

// ---- T5 : préférence changée pendant l'animation ----
epreuve('T5 : mouvement réduit demandé en cours d\'animation : toutes les valeurs à leur final à l\'image suivante, plus aucune image demandée', (t, mut) => {
  t('changement de préférence', () => {
    const m = monde({ socle: true }, mut ? mut(SRC_REVEAL) : SRC_REVEAL), { sec, cs } = section(m, 3, 0);
    m.R.Motion.section(sec); m.avancer(150); m.image(m.now());
    assert(nombre(cs[0]) < 1000, 'mi-course');
    m.changerPreference(true); m.avancer(16); m.image(m.now());
    cs.forEach((c, k) => assert.strictEqual(nombre(c), 1000 + k * 111, 'valeur finale ' + k));
    assert.strictEqual(m.enAttente(), 0, 'aucune image demandée');
  });
}, [['écouteur retiré', (s) => muter(s, '    ecouterPreference();\n', '')]]);

// ---- T9 : option B, sans l'attribut le comportement d'avant (Anomalies, gelée) ----
epreuve('T9 : sans data-reveal-socle, comportement d\'avant (6 indicateurs finissent à 480 ms ; 25 indicateurs : 24 animés, un seul posé ; préférence ignorée)', (t, mut) => {
  t('480 ms', () => {
    const m = monde({}, mut ? mut(SRC_REVEAL) : SRC_REVEAL), { sec, cs } = section(m, 6, 0);
    m.R.Motion.section(sec); const r = rejouer(m, cs);
    assert(r.dernier > 450 && r.dernier <= 480, 'fin d\'avant : ' + r.dernier);
  });
  t('25 indicateurs', () => {
    const m = monde({}, mut ? mut(SRC_REVEAL) : SRC_REVEAL), { sec, cs } = section(m, 25, 0);
    m.R.Motion.section(sec); m.image(m.now());
    assert(nombre(cs[0]) < 1000, 'les 24 premiers s\'animent'); assert.strictEqual(nombre(cs[24]), 1000 + 24 * 111, 'le 25e est posé');
  });
  t('pas d\'écouteur de préférence', () => {
    const m = monde({}, mut ? mut(SRC_REVEAL) : SRC_REVEAL), { sec, cs } = section(m, 2, 0);
    m.R.Motion.section(sec); m.avancer(150); m.image(m.now()); m.changerPreference(true); m.avancer(16); m.image(m.now());
    assert(nombre(cs[0]) < 1000, 'la valeur continue de monter comme avant');
  });
}, [['adhésion par défaut', (s) => muter(s, "doc.documentElement.hasAttribute('data-reveal-socle')", 'true')]]);

// ---- T6 : Produits, attente minimale à 0 (comme Pulse, Brief, Cockpit) ----
const PRODUITS = lire('NEXUS-Produits-v1.html'), COCKPIT = lire('NEXUS-Cockpit-v2.html');
epreuve('T6 : les deux chargements de Produits passent min: 0, comme Pulse et le Brief (T6b : ils le gardent)', (t, mut) => {
  const p = mut ? mut(PRODUITS) : PRODUITS;
  t('accueil Produits', () => assert(/charge\(SK_ACCUEIL, SK_CHARGE, \{ page: true, min: 0,/.test(p)));
  t('scanner tarifaire', () => assert(/charge\(corps\.firstElementChild, \(\) => calculerAnalyseTarif\(true\), \{ min: 0,/.test(p)));
  t('T6b Pulse', () => assert(/charge\(bloc, lire, \{ min: 0,/.test(APP) && /\{ page: true, min: 0, relancer: \(\) => location\.reload\(\) \}/.test(APP)));
  t('T6b Brief', () => assert(/min: 0/.test(BRIEF)));
  t('T6b Cockpit', () => assert(/min: 0/.test(COCKPIT)));
}, [['min: 0 retiré de l\'accueil', (s) => s.replace('{ page: true, min: 0, relancer: function () { location.reload(); } }', '{ page: true, relancer: function () { location.reload(); } }')],
  ['min: 0 retiré du scanner', (s) => s.replace('{ min: 0, relancer: () => { ouvrirScanner(corps); } }', '{ relancer: () => { ouvrirScanner(corps); } }')]]);

// ---- T10 : aucune page gelée touchée, adhésion posée seulement sur les pages non gelées ----
const GELEES = ['NEXUS-Inventaire-Manager-v1.html', 'NEXUS-Catalogue-Anomalies-v1.html', 'NEXUS-Dates-Courtes-v1.html', 'NEXUS-Dates-Courtes-Releve-v1.html', 'NEXUS-Controle-Catalogue-v1.html'];
epreuve('T10 : aucune page gelée ne porte l\'adhésion ; les pages Reveal non gelées la portent ; aucun ?v= des fichiers modifiés n\'est resté ancien hors pages gelées', (t, mut) => {
  const lireP = (f) => (mut ? mut(lire(f), f) : lire(f));
  GELEES.forEach((f) => t(f, () => assert(!/data-reveal-socle/.test(lireP(f)), 'adhésion posée sur une page gelée')));
  ['NEXUS-App-v1.html', 'NEXUS-Brief-v1.html', 'NEXUS-Achats-v1.html', 'NEXUS-Cockpit-v2.html', 'NEXUS-Mise-En-Route-v1.html', 'NEXUS-Pages-Consultees-v1.html', 'NEXUS-Produits-v1.html']
    .forEach((f) => t(f, () => assert(/<html lang="fr" data-reveal-socle>/.test(lireP(f)), 'adhésion absente')));
  t('versions', () => {
    fs.readdirSync(DIR).filter((f) => /\.html$/.test(f) && GELEES.indexOf(f) < 0).forEach((f) => {
      const s = lireP(f);
      (s.match(/(nexus-reveal\.js|nexus-skeleton\.css|nexus-mouvement\.css)\?v=[^"']+/g) || []).forEach((x) => assert(/\?v=(20261229-1100|[0-9a-f]{12})$/.test(x), f + ' : ' + x)); // arbre source (date) ou arbre construit par outils/build.sh (génération)
    });
  });
}, [['adhésion posée sur Anomalies', (s, f) => f === 'NEXUS-Catalogue-Anomalies-v1.html' ? s.replace('<html lang="fr">', '<html lang="fr" data-reveal-socle>') : s],
  ['adhésion retirée de Pulse', (s, f) => f === 'NEXUS-App-v1.html' ? s.replace(' data-reveal-socle', '') : s],
  ['?v= ancien sur Brief', (s, f) => f === 'NEXUS-Brief-v1.html' ? s.replace(/nexus-reveal\.js\?v=[^"']+/, 'nexus-reveal.js?v=20261214-1200') : s]]);

// ---- Chromium : CSS, contrastes, lignes ----
async function chromium() {
  let pw;
  try { pw = require('playwright'); } catch (e) {
    try { pw = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright'); } catch (e2) { console.log('SKIP couche Chromium : Playwright indisponible (les épreuves de source ont tourné)'); return; }
  }
  const nav = await pw.chromium.launch();
  const decl = (o) => Object.keys(o).map((k) => k + ':' + o[k]).join(';');
  // Variables RÉELLES de la page : premier :root du <style> + alias --t-* de la page, puis le thème Jour de nexus-theme.js.
  function variablesPage(src) {
    const i = src.indexOf('  :root{'), j = src.indexOf('\n  }\n', i) + 5;
    const alias = src.slice(j).match(/^[^\n]*\n?[^\n]*:root\{--t-bg:[^\n]*\n/);
    const apres = src.slice(j, j + 900), a = /\n  :root\{--t-bg:[^\n]*/.exec(apres);
    return src.slice(i, j) + (a ? a[0] : '') + '\n' + THEME.cssJour();
  }
  async function page(w, theme, css, corps, reduit) {
    const ctx = await nav.newContext({ viewport: { width: w, height: 800 }, reducedMotion: reduit ? 'reduce' : 'no-preference' });
    const p = await ctx.newPage();
    await p.setContent('<!DOCTYPE html><html lang="fr" data-theme="' + theme + '"' + (corps.socle === false ? '' : ' data-reveal-socle') + '><head><meta charset="utf-8"><style>' + css + '</style></head><body class="' + (corps.classe || '') + '">' + corps.html + '</body></html>');
    return { p, ctx };
  }
  const lum = (c) => { const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
  const ct = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

  // T4 : mouvement réduit, aucune animation ni transition résiduelle sur les éléments du squelette et de Reveal
  async function mesureT4(skCss, mvCss, socle) {
    const { p, ctx } = await page(1280, 'sombre', mvCss + skCss, { socle, html: '<div class="nsk-sec" id="s" data-state="ready"><div class="nsk-body" id="b"><span class="nsk" id="n" data-k="txt"><i id="e">x</i></span></div></div><div class="m-in" id="mi">a</div><div class="m-menu" id="mm">b</div>' }, true);
    const r = await p.evaluate(() => {
      const g = (id, ps) => { const c = getComputedStyle(document.getElementById(id), ps || null); return { a: c.animationName, d: c.transitionDuration.split(',')[0].trim() }; };
      return { n: g('n'), e: g('e'), b: g('b'), pseudo: g('n', '::before'), mi: g('mi'), mm: g('mm') };
    });
    await ctx.close(); return r;
  }
  const quiet = (r) => ['n', 'e', 'b', 'pseudo', 'mi', 'mm'].every((k) => r[k].a === 'none' && /^0(\.0+)?s$/.test(r[k].d));
  const r4 = await mesureT4(CSS_SK, CSS_MV, true);
  assert(quiet(r4), 'T4 : animations ou transitions résiduelles : ' + JSON.stringify(r4));
  const m4 = await mesureT4(muter(CSS_SK, ':root[data-reveal-socle] .nsk-sec>.nsk-body,', '.zz-inutile,'), CSS_MV, true);
  assert(!quiet(m4), 'T4 : mutant « règle de transition retirée » non détecté'); nbMutants++;
  const m4b = await mesureT4(CSS_SK, muter(CSS_MV, ':root[data-reveal-socle] .m-menu,:root[data-reveal-socle] .m-in{animation:none}', ''), true);
  assert(!quiet(m4b), 'T4 : mutant « fondu .m-in rétabli » non détecté'); nbMutants++;
  const gel = await mesureT4(CSS_SK, CSS_MV, false);
  assert(!quiet(gel) && gel.n.a === 'nsk-fade', 'T9 : sans l\'adhésion, le fondu d\'avant reste : ' + JSON.stringify(gel));
  ok('T4 : mouvement réduit, aucune animation ni transition (squelette, enfants, voile, .m-in, .m-menu) ; T9 : la page sans adhésion garde le fondu d\'avant (2 mutants)');

  // T7 : squelette visible dans Pulse et le Brief, Nuit et Jour
  async function fondSquelette(src, theme, avecAlias) {
    let vars = variablesPage(src); if (!avecAlias) vars = vars.replace(/\n  :root\{--t-bg:[^\n]*/, '');
    const { p, ctx } = await page(390, theme, vars + CSS_MV + CSS_SK, { html: '<div class="nsk-sec" data-state="loading"><span class="nsk" data-k="block" style="display:block;height:20px;width:120px"></span></div><div class="nsk-sec" data-state="error"><div class="nsk-msg-zone"><div class="nsk-msg" id="msg"><b>x</b></div></div></div>' });
    const r = await p.evaluate(() => {
      const c = getComputedStyle(document.querySelector('.nsk'), '::before'), root = getComputedStyle(document.documentElement);
      return { image: c.backgroundImage, base: root.getPropertyValue('--sk-base').trim(), hi: root.getPropertyValue('--sk-hi').trim(), bord: getComputedStyle(document.getElementById('msg')).borderTopColor };
    });
    await ctx.close(); return r;
  }
  for (const [nom, src] of [['Pulse', APP], ['Brief', BRIEF]]) for (const th of ['sombre', 'jour']) {
    const r = await fondSquelette(src, th, true);
    assert(r.base && r.hi && r.image !== 'none', 'T7 ' + nom + ' ' + th + ' : squelette invisible ' + JSON.stringify(r));
    const mut = await fondSquelette(src, th, false);
    assert(!mut.base && mut.image === 'none', 'T7 ' + nom + ' ' + th + ' : mutant « alias retiré » non détecté : ' + JSON.stringify(mut)); nbMutants++;
  }
  ok('T7 : Pulse et Brief, Nuit et Jour : --sk-base et --sk-hi calculés, fond du balayage non transparent (4 mutants : sans alias, fond « none »)');

  // REV-L : tuile d'état et badge d'urgence
  function cssTuiles(mut) {
    const lignes = APP.split('\n').filter((l) => /\.entreprise-axe|\.axe-|\.badge-urgent|\.nav-item\.urgent \.nav-icon/.test(l) && !/^\s*\/\*/.test(l) && !/hover|\.actif|\.nsk|-fantome|@supports|min-height:92px|height:92px/.test(l));
    let s = lignes.join('\n');
    return mut ? mut(s) : s;
  }
  const TEXTES = ['Rien à signaler pour le moment', 'À vérifier sur 3 points ouverts', 'Non mesuré depuis ce matin ok', 'À contrôler : écart sur deux relevés'];
  const tuiles = '<div class="entreprise-axes" style="display:grid;grid-template-columns:repeat(var(--cols),1fr);gap:8px;padding:12px;box-sizing:border-box;width:100%">'
    + TEXTES.map((tx) => '<button class="entreprise-axe"><span class="axe-icone"></span><span class="axe-point axe-point-ok"></span><span class="entreprise-axe-chevron">›</span><span class="axe-nom">Marge</span><span class="axe-etat">' + tx + '</span></button>').join('') + '</div>'
    + '<span class="badge-urgent" id="bu">● Urgent</span><div class="nav-item urgent"><span class="nav-icon" id="ni">i</span></div>';
  async function mesureTuiles(mut, w, th) {
    const cols = w >= 900 ? 4 : 2;
    const vars = variablesPage(APP) + 'body{margin:0;background:var(--bg);color:var(--text)}:root{--cols:' + cols + '}';
    const { p, ctx } = await page(w, th, vars + cssTuiles(mut), { classe: '', html: tuiles }, false);
    const r = await p.evaluate(() => {
      const e = document.querySelector('.axe-etat'), tuilesEl = [...document.querySelectorAll('.entreprise-axe')], cs = getComputedStyle(e), t0 = getComputedStyle(tuilesEl[0]);
      const lignes = Math.max(...[...document.querySelectorAll('.axe-etat')].map((x) => Math.round(x.getBoundingClientRect().height / parseFloat(getComputedStyle(x).lineHeight || '16'))));
      const bu = document.getElementById('bu'), ni = document.getElementById('ni');
      return { couleur: cs.color, fond: t0.backgroundColor, taille: cs.fontSize, ellipse: cs.textOverflow, blanc: cs.whiteSpace, lignes,
        hauteur: Math.max(...tuilesEl.map((x) => Math.round(x.getBoundingClientRect().height))), deborde: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        badgeAnim: getComputedStyle(bu).animationName, badgeTaille: getComputedStyle(bu).fontSize, badgeCouleur: getComputedStyle(bu).color, badgeFond: getComputedStyle(bu).backgroundColor, iconeAnim: getComputedStyle(ni).animationName };
    });
    await ctx.close(); return r;
  }
  const mutsL = [['texte d\'état remis en --text-dim', (s) => s.replace('color:var(--text-mid);}', 'color:var(--text-dim);}')],
    ['police à 11 px', (s) => s.replace('font-size:12px; line-height:1.35', 'font-size:11px; line-height:1.35')],
    ['nowrap sur le texte d\'état', (s) => s.replace('white-space:normal; overflow-wrap:break-word; font-size:12px', 'white-space:nowrap; overflow-wrap:break-word; font-size:12px')],
    ['clignotement du badge rétabli', (s) => s.replace('animation:none;}', 'animation:pulse-urgent 1.6s infinite;}')],
    ['badge à 8,5 px', (s) => s.replace('font-size:11px; padding:2px 7px', 'font-size:8.5px; padding:2px 7px')],
    ['clignotement de l\'icône rétabli', (s) => s.replace('.nav-item.urgent .nav-icon{animation:none;}', '.nav-item.urgent .nav-icon{animation:pulse-urgent 1.6s infinite;}')]];
  const verifL = (r, w, th) => {
    const e = [];
    if (ct(r.couleur, r.fond) < 4.5) e.push('contraste ' + ct(r.couleur, r.fond).toFixed(2));
    if (r.taille !== '12px') e.push('taille ' + r.taille);
    if (r.ellipse === 'ellipsis' || r.blanc === 'nowrap') e.push('texte coupé');
    if (r.deborde) e.push('débordement horizontal');
    if (w === 320 && r.hauteur > 105) e.push('hauteur ' + r.hauteur + ' à 320 px');
    if (w === 390 && r.hauteur > 105) e.push('hauteur ' + r.hauteur + ' à 390 px');
    if (r.badgeAnim !== 'none' || r.iconeAnim !== 'none') e.push('clignotement');
    if (r.badgeTaille !== '11px') e.push('badge ' + r.badgeTaille);
    if (ct(r.badgeCouleur, r.badgeFond) < 4.5) e.push('contraste du badge ' + ct(r.badgeCouleur, r.badgeFond).toFixed(2));
    return e;
  };
  const relevesL = {};
  for (const w of [320, 390, 1280]) for (const th of ['sombre', 'jour']) {
    const r = await mesureL(null, w, th);
    const e = verifL(r, w, th); assert.strictEqual(e.length, 0, 'REV-L ' + w + ' ' + th + ' : ' + e.join(', '));
    relevesL[w + th] = r;
  }
  function mesureL(m, w, th) { return mesureTuiles(m, w, th); }
  for (const [lib, mut] of mutsL) {
    let detecte = false;
    for (const w of [320, 390]) for (const th of ['sombre', 'jour']) { const r = await mesureL(mut, w, th); if (verifL(r, w, th).length) detecte = true; }
    assert(detecte, 'REV-L : le mutant « ' + lib + ' » n\'est PAS détecté'); nbMutants++;
  }
  ok('REV-L : tuile d\'état 12 px en --text-mid (contraste ≥ 4,5:1 Nuit et Jour), jamais coupée, ≤ 105 px de haut, sans débordement à 320, 390 et 1 280 px ; badge d\'urgence à 11 px, fixe, contraste ≥ 4,5:1 ; icône d\'urgence fixe (' + mutsL.length + ' mutants)');
  console.log('MESURES REV-L ' + JSON.stringify(Object.keys(relevesL).reduce((o, k) => { const r = relevesL[k]; o[k] = { contraste: +ct(r.couleur, r.fond).toFixed(2), hauteur: r.hauteur, lignes: r.lignes, badge: +ct(r.badgeCouleur, r.badgeFond).toFixed(2) }; return o; }, {})));
  await nav.close();
}

// L-T5 : aucune animation de clignotement sur les éléments de rappel de Pulse
epreuve('L-T5 : plus aucune règle de Pulse ne fait clignoter un rappel (pulse-urgent n\'est référencée par aucune propriété animation)', (t, mut) => {
  const s = mut ? mut(APP) : APP;
  t('aucune référence', () => assert(!/animation:\s*pulse-urgent/.test(s)));
  t('textes inchangés', () => assert(s.includes('● Urgent') && s.includes('● Import Decenium')));
}, [['animation rétablie', (s) => s.replace('.nav-item.urgent .nav-icon{animation:none;}', '.nav-item.urgent .nav-icon{animation:pulse-urgent 1.6s infinite;}')]]);

chromium().then(() => { console.log('\n' + nbOk + ' épreuves, ' + nbMutants + ' mutants détectés'); process.exit(0); }).catch((e) => { console.error('ÉCHEC : ' + (e && e.stack || e)); process.exit(1); });
