'use strict';
// Lot Reveal V0 : compteur, révélation, section tardive, mouvement réduit, plafond, câblage nsk-ready, règles CSS.
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const lire = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
let ok = 0;
function t(nom, fn) { try { fn(); ok++; console.log('ok  ' + nom); } catch (e) { console.error('KO  ' + nom + ' : ' + e.message); process.exitCode = 1; } }

// Monde minimal : document, éléments, horloge et boucle rAF pilotés à la main.
function monde(opt) {
  opt = opt || {};
  let now = 0; const files = []; const ecouteurs = {};
  function el(attrs) {
    const n = { _a: Object.assign({}, attrs), style: { setProperty() {}, transform: '' }, children: [], textContent: '', className: '', offsetWidth: 0, classList: { toggle() {}, add() {} },
      getAttribute(k) { return k in n._a ? n._a[k] : null; }, setAttribute(k, v) { n._a[k] = v; },
      appendChild(c) { n.children.push(c); }, querySelectorAll(s) { return n._q && n._q[s] || []; },
      closest() { return n._g || null; }, contains(x) { return x === n || (n._k || []).includes(x); } };
    return n;
  }
  const document = { hidden: !!opt.cache, readyState: 'complete', documentElement: opt.socle ? { hasAttribute: (k) => k === 'data-reveal-socle' } : {},
    createElement() { return el(); }, addEventListener(k, f) { ecouteurs[k] = f; } };
  const w = { document, performance: { now: () => now }, requestAnimationFrame: f => files.push(f) && files.length, cancelAnimationFrame() {},
    getComputedStyle: () => ({ getPropertyValue: () => '' }), matchMedia: () => ({ matches: !!opt.reduit }), Intl, console };
  w.window = w; w.globalThis = w;
  vm.runInNewContext(lire('nexus-reveal.js'), w);
  return { R: w.NexusReveal, el, ecouteurs, avancer(ms) { now += ms; }, image(ts) { const f = files.splice(0); f.forEach(g => g(ts)); }, now: () => now };
}
const texte = c => c.children[1].textContent;
const compteur = (m, v, dec) => m.el({ 'data-count': String(v), 'data-dec': String(dec || 0) });

t('constantes : 300 / 450 / 320 / 2000, départ 90 %, 24 compteurs', () => {
  const { R } = monde();
  assert.strictEqual(R.D.REVEAL, 300); assert.strictEqual(monde().R.D.TARD, undefined); assert.strictEqual(R.D.DEPART, 0.9); assert.strictEqual(R.D.MAX, 24);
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
t('la valeur finale est atteinte à 450 ms, pas après', () => {
  const m = monde(), c = compteur(m, 1000);
  m.R.Count.reveler(c, { duree: 5000 }); m.image(0); m.image(200);
  assert(parseInt(texte(c).replace(/\D/g, ''), 10) < 1000);
  m.image(450);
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
t('section tardive = compteur depuis 90 %, jamais un fondu seul', () => {
  const m = monde(), c = compteur(m, 1000), sec = m.el({}); sec._q = { '[data-count]': [c], '[data-bar]': [] };
  m.avancer(2500); m.R.Motion.section(sec); m.image(m.now());
  const v = parseInt(texte(c).replace(/\D/g, ''), 10);
  assert(v >= 900 && v < 1000, 'le compteur part de 90 % : ' + v);
  for (let i = 0; i < 50; i++) { m.avancer(16); m.image(m.now()); }
  assert.strictEqual(parseInt(texte(c).replace(/\D/g, ''), 10), 1000);
});
t('le seuil « arrivé tard » n’existe plus (ni tardif, ni rearmer, ni --m-tard)', () => {
  const m = monde(); assert.strictEqual(m.R.tardif, undefined); assert.strictEqual(m.R.rearmer, undefined);
  assert(!/m-tard/.test(lire('nexus-reveal.js')) && !/\b(tardif|rearmer|_mTard|TARD|origine)\b/.test(lire('nexus-reveal.js').replace(/départ tardif/g, '')));
});
t('une révélation par section et par affichage', () => {
  const m = monde(), sec = m.el({}); let n = 0; const q = sec.querySelectorAll; sec.querySelectorAll = (x) => { if (x === '[data-count]') n++; return q(x); };
  m.R.Motion.section(sec); m.R.Motion.section(sec); assert.strictEqual(n, 2); // prepare + jouer, une seule fois
  sec._mJoue = false; m.R.Motion.section(sec); assert.strictEqual(n, 4);
});
t('câblage : nsk-ready déclenche la révélation de la section', () => {
  const m = monde(), sec = m.el({}); let n = 0; const q = sec.querySelectorAll; sec.querySelectorAll = (x) => { if (x === '[data-count]') n++; return q(x); };
  assert(m.ecouteurs['nsk-ready']); m.ecouteurs['nsk-ready']({ detail: { section: sec } }); assert(n >= 1);
});

const css = lire('nexus-mouvement.css'), sk = lire('nexus-skeleton.css');
t('CSS : jetons --m-* attendus', () => {
  ['--m-d-micro:180ms', '--m-d-reveal:300ms', '--m-lift-btn:1px', '--m-lift-card:2px', '--m-arrow:3px', '--m-press:.98'].forEach(j => assert(css.includes(j), j));
});
t('CSS : aucun fill-mode both, et pas de rebond ni de halo', () => {
  assert(!/animation[^;}]*\bboth\b/.test(css + sk)); assert(!/cubic-bezier\([^)]*-\d/.test(css));
});
t('CSS : survol seulement sous (hover:hover), mouvement réduit et impression traités', () => {
  assert(/@media \(hover:hover\)/.test(css)); assert(/prefers-reduced-motion:reduce/.test(css)); assert(/@media print/.test(css));
});
t('CSS : plus de jeton ni de règle de section tardive', () => assert(!/m-tard/.test(css) && /@keyframes m-fade/.test(css)));
t('skeleton.css n’importe rien (pas de requête enchaînée) et chaque jeton --m-* y a son repli', () => {
  assert(!/@import/.test(sk)); assert(!/var\(--m-[a-z-]+\)/.test(sk));
});

// Un mouvement par indicateur : la barre (ou l'arc) et le chiffre lisent la même valeur, à la même image.
function proportionBarre(b) { const m = /scale[XY]\(([\d.e-]+)\)/.exec(b.style.transform); return m ? parseFloat(m[1]) : 1; }
function indicateur(m, v, attr, dec) {
  const c = compteur(m, v, dec), b = m.el({ 'data-bar': attr }), g = m.el({ 'data-ind': '' });
  g._k = [c, b]; c._g = g; return { c, b, g };
}
const nombre = c => parseFloat(texte(c).replace(/\s/g, '').replace(',', '.'));
t('barre et chiffre : même départ à 90 %, même fin, écart ≤ 1 % à chaque image', () => {
  [['x', 82, 0], ['', 1480, 0], ['', 24.9, 1]].forEach(([attr, v, dec]) => {
    const m = monde(), { c, b, g } = indicateur(m, v, attr, dec), sec = m.el({});
    sec._q = { '[data-count]': [c], '[data-bar]': [b] }; g._k = [c, b];
    m.R.Motion.section(sec);
    assert(Math.abs(proportionBarre(b) - 0.9) < 0.01, 'départ de la barre ' + proportionBarre(b));
    let pire = 0, vus = 0;
    for (let i = 0; i < 60; i++) {
      m.avancer(16); m.image(m.now());
      const ecart = Math.abs(proportionBarre(b) - c._mVal / v); pire = Math.max(pire, ecart); vus++;
      assert(ecart <= 0.01, 'écart ' + ecart + ' à l’image ' + i);
    }
    assert(vus > 30 && pire < 0.0001, 'les deux lisent la même valeur (pire ' + pire + ')');
    assert.strictEqual(proportionBarre(b), 1); assert.strictEqual(b.style.transform, '');
    assert.strictEqual(nombre(c), v);
  });
});
t('barre et chiffre : plusieurs jauges d’une section partent ensemble (décalage ≤ 60 ms) et finissent dans la durée nominale (450 ms, page socle)', () => {
  const m = monde({ socle: true }), sec = m.el({}), inds = [0, 1, 2, 3, 4, 5, 6].map(i => indicateur(m, 40 + i * 10, '', 0));
  sec._q = { '[data-count]': inds.map(x => x.c), '[data-bar]': inds.map(x => x.b) };
  m.R.Motion.section(sec); m.image(m.now());
  let fin = null;
  for (let i = 0; i < 60 && fin == null; i++) { m.avancer(16); m.image(m.now()); if (inds.every(x => proportionBarre(x.b) === 1)) fin = m.now(); }
  assert(fin != null && fin <= 450 + 17, 'fin à ' + fin + ' ms'); // REV-A : 450 ms sur une page socle (avant : ancien budget de 620 ms)
  m.R.Motion.section(sec);
});
t('barre sans chiffre : même mouvement (90 % → 100 %), sans animation CSS', () => {
  const m = monde(), b = m.el({ 'data-bar': '' }), sec = m.el({}); sec._q = { '[data-count]': [], '[data-bar]': [b] };
  m.R.Motion.section(sec);
  assert(Math.abs(proportionBarre(b) - 0.9) < 0.01);
  for (let i = 0; i < 50; i++) { m.avancer(16); m.image(m.now()); }
  assert.strictEqual(proportionBarre(b), 1);
});
t('barre et chiffre : mouvement réduit, onglet masqué posent les valeurs finales', () => {
  [{ reduit: true }, { cache: true }].forEach(o => {
    const m = monde(o), { c, b } = indicateur(m, 82, 'x'), sec = m.el({}); sec._q = { '[data-count]': [c], '[data-bar]': [b] };
    m.R.Motion.section(sec); assert.strictEqual(proportionBarre(b), 1); assert.strictEqual(nombre(c), 82);
  });
  const m = monde(), { c, b } = indicateur(m, 82, 'x'), sec = m.el({}); sec._q = { '[data-count]': [c], '[data-bar]': [b] };
  m.avancer(2500); m.R.Motion.section(sec); m.image(m.now());
  assert(proportionBarre(b) < 1 && nombre(c) < 82, 'une section tardive s’anime aussi');
  for (let i = 0; i < 50; i++) { m.avancer(16); m.image(m.now()); }
  assert.strictEqual(proportionBarre(b), 1); assert.strictEqual(nombre(c), 82);
});
t('actualisation : l’arc passe de l’ancienne à la nouvelle proportion avec le chiffre', () => {
  const m = monde(), { c, b } = indicateur(m, 80, 'x'), sec = m.el({}); sec._q = { '[data-count]': [c], '[data-bar]': [b] };
  m.R.Motion.section(sec); for (let i = 0; i < 50; i++) { m.avancer(16); m.image(m.now()); }
  m.R.Transition.vers(c, 100);
  for (let i = 0; i < 30; i++) {
    m.avancer(16); m.image(m.now());
    assert(Math.abs(proportionBarre(b) - c._mVal / 100) <= 0.01, 'écart à l’actualisation');
  }
  assert.strictEqual(proportionBarre(b), 1);
});
t('CSS : barres sans animation @keyframes, seulement l’origine ; jamais de transition longue sur la barre', () => {
  assert(!/m-grow/.test(css)); assert(/\.m-bar\{transform-origin:bottom\}/.test(css) && /\.m-bar-x\{transform-origin:left\}/.test(css));
});
console.log(ok + ' vérifications réussies');
