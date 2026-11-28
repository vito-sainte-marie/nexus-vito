// Lot S1 : exécution réelle de NEXUS-Produits-v1.html avec le VRAI nexus-skeleton.js (bac à sable vm).
// Les six anciens bancs posent NexusSkeleton = undefined et ne prouvent donc rien du squelette ; celui-ci le charge pour de bon,
// avec un faux DOM minimal mais réel (attributs, style, enfants), et les vrais délais du module.
// Trois preuves : (a) l'accueil se remplit et finit en data-state="ready" ; (b) le Scanner s'ouvre et affiche ses cartes ;
// (c) un fournisseur qui échoue donne l'état error avec un bouton « Réessayer », sans exception non rattrapée.
// Le test est rouge si charge() n'appelle pas le fournisseur (voir la preuve par mutation dans le commentaire du lot).
const assert = require('assert'), fs = require('fs'), vm = require('vm'), path = require('path');
const R = __dirname;
const srcBanc = fs.readFileSync(path.join(R, 'test_scanner_tarifaire_presentation_20261116.js'), 'utf8').split('(async () => {')[0];
const { jeu } = new Function('require', '__dirname', srcBanc + '; return { jeu };')(require, R);
const APPEL = 'if (!APERCU) afficherSyntheseAccueil();';

const mk = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === 'then' ? undefined : k === 'length' ? 0 : mk(), apply: () => mk(), construct: () => mk(), set: () => true, has: () => true });

// Faux DOM : seulement ce que lisent la page et le module (setAttribute, getAttribute, style, querySelector(All), isConnected, parentNode).
const sections = [];
class El {
  constructor(tag) {
    this.tag = tag; this.attrs = {}; this.children = []; this.parentNode = null; this.isConnected = true; this.offsetHeight = 0;
    this._html = ''; this._text = ''; this._first = null; this.className = ''; this.value = ''; this.listeners = {}; this.dataset = {};
    const cl = new Set(); this.classList = { add: c => cl.add(c), remove: c => cl.delete(c), contains: c => cl.has(c), toggle: (c, f) => (f === undefined ? !cl.has(c) : f) ? cl.add(c) : cl.delete(c) };
    this.style = { minHeight: '', setProperty() {}, removeProperty() {} };
  }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  get innerHTML() { return this._html; }
  set innerHTML(v) {
    this._html = String(v); this.children = []; this._first = null;
    const m = /^<(\w+)([^>]*)>/.exec(this._html);
    if (m) { const c = wrap(new El(m[1])); for (const a of m[2].matchAll(/([\w-]+)="([^"]*)"/g)) c.attrs[a[1]] = a[2]; c.className = c.attrs.class || ''; c.parentNode = this; this._first = c; sections.push(c); }
  }
  get firstElementChild() { return this._first; }
  get textContent() { return this._text; }
  set textContent(v) { this._text = String(v); }
  appendChild(c) { c.parentNode = this; this.children.push(c); return c; }
  insertBefore(n) { n.parentNode = this; this.children.push(n); return n; }
  querySelector(s) { return /nsk-msg-zone/.test(s) ? (this.children.find(c => String(c.className).includes('nsk-msg-zone')) || null) : null; }
  querySelectorAll() { return []; }
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
}
const wrap = e => new Proxy(e, { get: (t, k) => k in t ? t[k] : (typeof k === 'symbol' || k === 'then') ? undefined : mk(), set: (t, k, v) => { t[k] = v; return true; } });
function marque(el, acc) { acc = acc || { tags: [], texte: '' }; acc.tags.push(el.tag); acc.texte += ' ' + el.textContent; el.children.forEach(c => marque(c, acc)); return acc; }

function executer(html, ROWS) {
  const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  const code = scripts[scripts.length - 1];
  const errs = [], win = {}, etat = { panne: false };
  const ctx = vm.createContext(new Proxy(win, { get: (t, k) => k in t ? t[k] : (k === 'undefined' ? undefined : mk()), set: (t, k, v) => { t[k] = v; return true; }, has: () => true }));
  Object.assign(ctx, { URLSearchParams, Promise, console: { log() {}, warn() {}, error: (...a) => errs.push(a.map(String).join(' ')) }, Date, Math, Number, String, Array, Object, JSON, Set, Map, Intl, Error, RegExp, isNaN, parseFloat, parseInt, Boolean, encodeURIComponent, setTimeout, clearTimeout });
  ctx.window = ctx; ctx.globalThis = ctx;
  ctx.nexusRequireAuth = () => Promise.resolve({ id: 'e1', site_id: 'nexus-station-test', role: 'manager', nom: 'T' });
  ctx.nexusEstManager = () => true; ctx.nexusFuseauSite = () => Promise.resolve('Europe/Paris');
  const qb = t => { if (etat.panne) throw new Error('lecture impossible (panne simulée)'); const filtres = {}; let lt = null, ord = null, lim = null;
    const donnees = () => { let d = (ROWS[t] || []).filter(r => Object.keys(filtres).every(c => r[c] === undefined || r[c] === filtres[c]));
      if (lt) d = d.filter(r => r[lt.c] < lt.v);
      if (ord) d = d.slice().sort((a, b) => (a[ord.c] < b[ord.c] ? 1 : a[ord.c] > b[ord.c] ? -1 : 0) * (ord.desc ? 1 : -1));
      if (lim != null) d = d.slice(0, lim); return d; };
    const o = new Proxy({}, { get: (_, k) => k === 'then' ? res => { const d = donnees(); res({ data: d, error: null, count: d.length }); } : k === 'eq' ? (c, v) => { filtres[c] = v; return o; } : k === 'lt' ? (c, v) => { lt = { c, v }; return o; } : k === 'order' ? (c, opt) => { ord = { c, desc: !(opt && opt.ascending) }; return o; } : k === 'limit' ? n => { lim = n; return o; } : () => o }); return o; };
  ctx.nexusClient = { from: qb, storage: { from: () => qb('x') }, functions: { invoke: () => Promise.resolve({ data: null, error: null }) } };
  const els = {}, el = id => els[id] || (els[id] = wrap(new El('div')));
  el('syntheseAccueil').setAttribute('data-state', 'wait'); el('syntheseAccueil').className = 'nsk-sec synthese-accueil';
  el('syntheseAccueil').setAttribute('aria-label', 'Accueil Produits');
  const body = wrap(new El('body'));
  ctx.document = { getElementById: el, querySelector: () => mk(), querySelectorAll: () => [], addEventListener() {}, createElement: t => wrap(new El(t)), body, documentElement: mk() };
  ctx.location = { search: '', href: 'http://x/', pathname: '/x' };
  const modules = ['nexus-vocabulaire.js', 'nexus-periodes.js', 'nexus-conseiller.js', 'nexus-marge.js', 'nexus-produits-mesure.js', 'nexus-produits-vues.js', 'nexus-badge-etat.js', 'nexus-politique-tarifaire.js', 'nexus-politique-tarifaire-registres.js', 'nexus-politique-tarifaire-ecran.js', 'nexus-produits-securite.js', 'nexus-scanner-tarifaire.js', 'nexus-skeleton.js'];
  for (const f of modules) vm.runInContext(fs.readFileSync(path.join(R, f), 'utf8'), ctx, { filename: f });
  assert.ok(win.NexusSkeleton && typeof win.NexusSkeleton.charge === 'function' && win.NexusSkeleton.T && win.NexusSkeleton.T.LONG === 5000, 'le VRAI nexus-skeleton.js est chargé');
  const code2 = code.replace(APPEL, APPEL + '\n    __ouvrir = () => { try { ouvrirVue(\'scanner\'); } catch (e) { __errVues(e); } };\n');
  ctx.__errVues = e => errs.push('page : ' + String(e && e.message));
  process.on('unhandledRejection', e => errs.push('rejet non rattrapé : ' + String(e && e.message)));
  try { vm.runInContext(code2, ctx, { filename: 'page.js' }); } catch (e) { errs.push(String(e)); }
  return { ctx, errs, els, etat, corps: el('vueCorps') };
}
const attendre = async (cond, ms, quoi) => { const fin = Date.now() + ms; while (Date.now() < fin) { if (cond()) return; await new Promise(r => setTimeout(r, 25)); } assert.fail('délai dépassé : ' + quoi); };

(async () => {
  // Preuve directe : charge() appelle le fournisseur, passe par wait puis ready, et propage l'erreur sans exception non rattrapée.
  {
    const sq = vm.runInContext('(function(){var window=globalThis;return null})()', vm.createContext({})); void sq;
    const ctx0 = vm.createContext({ Promise, setTimeout, clearTimeout, Date, console });
    ctx0.window = ctx0; ctx0.document = { createElement: t => wrap(new El(t)), body: wrap(new El('body')) };
    vm.runInContext(fs.readFileSync(path.join(R, 'nexus-skeleton.js'), 'utf8'), ctx0, { filename: 'nexus-skeleton.js' });
    const SK = ctx0.NexusSkeleton;
    const e1 = wrap(new El('section')); let appels = 0;
    const r = await SK.charge(e1, () => { appels++; return Promise.resolve(42); });
    assert.strictEqual(appels, 1, 'charge() appelle le fournisseur une fois');
    assert.strictEqual(r, 42, 'charge() rend la valeur du fournisseur');
    await attendre(() => e1.getAttribute('data-state') === 'ready', 2000, 'état ready du fournisseur direct');
    console.log('OK  charge() appelle le fournisseur et finit en ready');
  }

  const html = fs.readFileSync(path.join(R, 'NEXUS-Produits-v1.html'), 'utf8');
  const b = executer(html, jeu('nexus-station-test'));
  const z = b.els.syntheseAccueil;

  // (a) L'accueil se remplit (même marqueur que test_produits_accueil_tableau_de_bord) et finit en ready.
  await attendre(() => z.innerHTML.length > 300 && z.getAttribute('data-state') === 'ready', 8000, 'accueil rempli et data-state=ready : état ' + z.getAttribute('data-state') + ' ' + b.errs.join(' | ').slice(0, 300));
  const c = z.innerHTML;
  for (const t of ['CA commercial HT', 'Marge générée HT', 'Références vendues', 'CA moyen par jour']) assert.ok(c.includes(t), 'accueil : ' + t);
  assert.strictEqual((c.match(/class="sc-ind /g) || []).length, 4, 'quatre cartes de performance');
  assert.strictEqual(z.getAttribute('aria-busy'), 'false', 'aria-busy retombe à false');
  console.log('OK  (a) accueil rempli, data-state="ready" avec le vrai skeleton');

  // (b) Le Scanner tarifaire s'ouvre et affiche ses cartes ; sa section de squelette finit en ready.
  const avant = sections.length;
  b.ctx.__ouvrir();
  await attendre(() => /data-carte=/.test(b.corps.innerHTML), 8000, 'Scanner rendu : ' + b.errs.join(' | ').slice(0, 300));
  assert.ok((b.corps.innerHTML.match(/data-carte="/g) || []).length >= 5, 'cartes du Scanner : ' + (b.corps.innerHTML.match(/data-carte="/g) || []).length);
  const sec = sections.slice(avant).find(s => s.className === 'nsk-sec');
  assert.ok(sec, 'la section de squelette du Scanner a été créée');
  assert.strictEqual(sec.getAttribute('data-state'), 'ready', 'section Scanner en ready');
  console.log('OK  (b) Scanner ouvert, cartes affichées, squelette en ready');

  // (c) Un fournisseur qui échoue : état error, bouton « Réessayer », pas d'exception non rattrapée.
  const av2 = sections.length, errsAvant = b.errs.length;
  b.etat.panne = true;
  b.ctx.__ouvrir();
  await attendre(() => { const s = sections.slice(av2).find(x => x.className === 'nsk-sec'); return s && s.getAttribute('data-state') === 'error'; }, 8000, 'état error du Scanner en panne : ' + b.errs.join(' | ').slice(0, 300));
  const sc = sections.slice(av2).find(x => x.className === 'nsk-sec');
  const zone = sc.querySelector(':scope > .nsk-msg-zone');
  assert.ok(zone, 'zone de message créée');
  const m = marque(zone);
  assert.ok(m.tags.includes('button') && /Réessayer/.test(m.texte), 'bouton « Réessayer » présent : ' + m.texte);
  assert.ok(/Lecture impossible/.test(m.texte), 'message neutre présent');
  assert.strictEqual(sc.getAttribute('aria-busy'), 'false', 'aria-busy false en error');
  const nouvelles = b.errs.slice(errsAvant);
  assert.ok(!nouvelles.some(e => /rejet non rattrapé|Uncaught|TypeError|ReferenceError/.test(e)), 'aucune exception non rattrapée : ' + nouvelles.join(' | '));
  console.log('OK  (c) fournisseur en échec : error + Réessayer, sans exception non rattrapée');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
