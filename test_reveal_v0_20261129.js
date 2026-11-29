'use strict';
// Lot Reveal V0 : compteur, révélation, tardif, mouvement réduit, plafond, câblage nsk-ready, règles CSS.
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const lire = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
let ok = 0;
function t(nom, fn) { try { fn(); ok++; console.log('ok  ' + nom); } catch (e) { console.error('KO  ' + nom + ' : ' + e.message); process.exitCode = 1; } }

// Monde minimal : document, éléments, horloge et boucle rAF pilotés à la main.
function monde(opt) {
  opt = opt || {};
  let now = 0; const files = []; const ecouteurs = {};
  function el(attrs) {
    const n = { _a: Object.assign({}, attrs), style: { setProperty() {} }, children: [], textContent: '', className: '', offsetWidth: 0, classList: { toggle() {}, add() {} },
      getAttribute(k) { return k in n._a ? n._a[k] : null; }, setAttribute(k, v) { n._a[k] = v; },
      appendChild(c) { n.children.push(c); }, querySelectorAll(s) { return n._q && n._q[s] || []; } };
    return n;
  }
  const document = { hidden: !!opt.cache, readyState: 'complete', documentElement: {},
    createElement() { return el(); }, addEventListener(k, f) { ecouteurs[k] = f; } };
  const w = { document, performance: { now: () => now }, requestAnimationFrame: f => files.push(f) && files.length, cancelAnimationFrame() {},
    getComputedStyle: () => ({ getPropertyValue: () => '' }), matchMedia: () => ({ matches: !!opt.reduit }), Intl, console };
  w.window = w; w.globalThis = w;
  vm.runInNewContext(lire('nexus-reveal.js'), w);
  return { R: w.NexusReveal, el, ecouteurs, avancer(ms) { now += ms; }, image(ts) { const f = files.splice(0); f.forEach(g => g(ts)); }, now: () => now };
}
const texte = c => c.children[1].textContent;
const compteur = (m, v, dec) => m.el({ 'data-count': String(v), 'data-dec': String(dec || 0) });

t('constantes : 600 / 320 / 2000, départ 90 %, 24 compteurs', () => {
  const { R } = monde();
  assert.strictEqual(R.D.REVEAL, 600); assert.strictEqual(R.D.TARD, 2000); assert.strictEqual(R.D.DEPART, 0.9); assert.strictEqual(R.D.MAX, 24);
});
t('format fr-FR : espace insécable des milliers, virgule décimale', () => {
  const { R } = monde();
  assert.strictEqual(R.format(48250).replace(/\s/g, ' '), '48 250'); assert.strictEqual(R.format(12.5, 1), '12,5');
});
t('le compteur part de 90 % de la valeur officielle, jamais de zéro', () => {
  const m = monde(), c = compteur(m, 1000);
  m.R.Count.reveler(c); m.image(0);
  assert.strictEqual(m.R.Count.depart(1000), 900);
  assert.strictEqual(parseInt(texte(c).replace(/\D/g, ''), 10), 900);
});
t('la valeur finale est atteinte à 600 ms, pas après', () => {
  const m = monde(), c = compteur(m, 1000);
  m.R.Count.reveler(c, { duree: 5000 }); m.image(0); m.image(300);
  assert(parseInt(texte(c).replace(/\D/g, ''), 10) < 1000);
  m.image(600);
  assert.strictEqual(parseInt(texte(c).replace(/\D/g, ''), 10), 1000);
});
t('le chiffre officiel est dans le DOM dès la préparation (lecteurs d’écran)', () => {
  const m = monde(), c = compteur(m, 48250);
  m.R.Count.reveler(c);
  assert.strictEqual(c.children[0].className, 'm-sr'); assert.strictEqual(c.children[0].textContent.replace(/\s/g, ' '), '48 250');
  assert.strictEqual(c.children[1].getAttribute('aria-hidden'), 'true');
});
t('mouvement réduit : valeur finale immédiate', () => {
  const m = monde({ reduit: true }), c = compteur(m, 1000);
  m.R.Count.reveler(c); assert.strictEqual(parseInt(texte(c).replace(/\D/g, ''), 10), 1000);
});
t('onglet caché : valeur finale immédiate', () => {
  const m = monde({ cache: true }), c = compteur(m, 1000);
  m.R.Count.reveler(c); assert.strictEqual(parseInt(texte(c).replace(/\D/g, ''), 10), 1000);
});
t('plafond : au-delà de 24 compteurs, le suivant est posé tel quel', () => {
  const m = monde(); let dernier;
  for (let i = 0; i < 25; i++) { dernier = compteur(m, 1000); m.R.Count.reveler(dernier); }
  assert.strictEqual(parseInt(texte(dernier).replace(/\D/g, ''), 10), 1000);
});
t('actualisation : part de l’ancienne valeur, pas de 90 %', () => {
  const m = monde(), c = compteur(m, 1000);
  m.R.Count.fixer(c); m.R.Transition.vers(c, 1100); m.image(0);
  assert.strictEqual(parseInt(texte(c).replace(/\D/g, ''), 10), 1000);
  m.image(320); assert.strictEqual(parseInt(texte(c).replace(/\D/g, ''), 10), 1100);
});
t('tardif : faux avant 2 s, vrai après ; rearmer repart de zéro', () => {
  const m = monde();
  assert.strictEqual(m.R.tardif(), false); m.avancer(2001); assert.strictEqual(m.R.tardif(), true);
  m.R.rearmer(); assert.strictEqual(m.R.tardif(), false);
});
t('section tardive : fondu seul, compteur posé sans animation', () => {
  const m = monde(), c = compteur(m, 1000), sec = m.el({}); sec._q = { '[data-count]': [c], '[data-bar]': [] };
  m.avancer(2500); m.R.Motion.section(sec);
  assert.strictEqual(parseInt(texte(c).replace(/\D/g, ''), 10), 1000);
});
t('une révélation par section et par affichage', () => {
  const m = monde(), sec = m.el({}); let n = 0; sec.classList.toggle = () => n++;
  m.R.Motion.section(sec); m.R.Motion.section(sec); assert.strictEqual(n, 1);
  sec._mJoue = false; m.R.Motion.section(sec); assert.strictEqual(n, 2);
});
t('câblage : nsk-ready déclenche la révélation de la section', () => {
  const m = monde(), sec = m.el({}); let n = 0; sec.classList.toggle = () => n++;
  assert(m.ecouteurs['nsk-ready']); m.ecouteurs['nsk-ready']({ detail: { section: sec } }); assert.strictEqual(n, 1);
});

const css = lire('nexus-mouvement.css'), sk = lire('nexus-skeleton.css');
t('CSS : jetons --m-* attendus', () => {
  ['--m-d-micro:180ms', '--m-d-reveal:600ms', '--m-tard:2000ms', '--m-lift-btn:1px', '--m-lift-card:2px', '--m-arrow:3px', '--m-press:.98'].forEach(j => assert(css.includes(j), j));
});
t('CSS : aucun fill-mode both, et pas de rebond ni de halo', () => {
  assert(!/animation[^;}]*\bboth\b/.test(css + sk)); assert(!/cubic-bezier\([^)]*-\d/.test(css));
});
t('CSS : survol seulement sous (hover:hover), mouvement réduit et impression traités', () => {
  assert(/@media \(hover:hover\)/.test(css)); assert(/prefers-reduced-motion:reduce/.test(css)); assert(/@media print/.test(css));
});
t('CSS : la section tardive n’anime que le fondu', () => assert(/\.m-tardif \.m-in/.test(css) && /m-fade/.test(css)));
t('skeleton.css importe nexus-mouvement.css en tête', () => assert(/^@import url\("nexus-mouvement\.css(\?[^"]*)?"\);/.test(sk)));
console.log(ok + ' vérifications réussies');
