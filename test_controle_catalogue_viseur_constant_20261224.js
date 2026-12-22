// CONTROLE-CATALOGUE : le viseur garde sa hauteur de visée pendant les scans (défaut signalé par le gérant sur iPhone, capture du 22/12 à 13 h 23).
// Cause : `body.resultat .scan video{height:96px}` réduisait la vidéo à une bande après un premier article, et la classe `resultat`
// n'était retirée que par enScan(false) : sur tout l'enchaînement des scans, le viseur ne faisait plus que quelques dizaines de pixels.
//
// Ce que le banc MESURE : la hauteur que donne la règle CSS APPLIQUÉE à #video (cascade simplifiée : les règles de la feuille de la page dont le sélecteur
// vise `.scan video`, avec les classes réellement posées sur le <body> par la page après trois cas A à la suite, la plus spécifique l'emporte), pas une déclaration seule.
// Ce que le banc ne voit PAS : le rendu réel sur iPhone (Safari, hauteur disponible, clavier, zones sûres), la place qu'il reste à la carte sous la caméra.
'use strict';
const assert = require('assert'), fs = require('fs'), vm = require('vm'), nodeCrypto = require('crypto');
const lire = (f) => fs.readFileSync(`${__dirname}/${f}`, 'utf8');
const flush = async () => { for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r)); };
function gen(corps) { const d = corps + '0'; let s = 0; for (let i = 0; i < d.length - 1; i++) s += parseInt(d[d.length - 2 - i], 10) * (i % 2 === 0 ? 3 : 1); return corps + String((10 - s % 10) % 10); }
const CODES = [gen('544900000099'), gen('400638133393'), gen('301762042200')];
const SEUIL_PX = 200;

// Hauteur appliquée à `.scan video` d'après la feuille de style de la page et les classes du <body> (largeur 375 px : aucune media query de hauteur dans la page, vérifié plus bas).
function hauteurAppliquee(html, classesBody) {
  const css = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/@media[^{]*\{[^}]*\.scan video/.test(css), 'une media query touche .scan video : le banc ne la mesure pas');
  let meilleure = null;
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].forEach((m, ordre) => {
    const h = /(?:^|;)\s*height\s*:\s*(\d+)px/.exec(m[2]); if (!h) return;
    m[1].split(',').map((x) => x.trim()).forEach((sel) => {
      const mm = /^(?:body((?:\.[\w-]+)*)\s+)?\.scan video$/.exec(sel); if (!mm) return;
      const requises = mm[1] ? mm[1].split('.').filter(Boolean) : [];
      if (!requises.every((c) => classesBody.has(c))) return;
      const spec = requises.length;
      if (!meilleure || spec > meilleure.spec || (spec === meilleure.spec && ordre > meilleure.ordre)) meilleure = { spec, ordre, px: +h[1] };
    });
  });
  return meilleure && meilleure.px;
}

function monde(src) {
  const els = {}, classes = new Set(); let appels = [];
  const mk = (id) => { const at = {}; return { id, innerHTML: '', textContent: '', value: '', hidden: false, style: {}, classList: { add() {}, remove() {}, contains: () => false, toggle() {} }, setAttribute(k, v) { at[k] = v; }, getAttribute(k) { return at[k]; }, addEventListener() {}, focus() {}, appendChild() {}, closest: () => null }; };
  const get = (id) => (els[id] = els[id] || mk(id));
  const body = mk('body'); body.classList = { add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c), toggle: (c, on) => { if (on === undefined ? !classes.has(c) : on) classes.add(c); else classes.delete(c); } };
  const ecoute = {};
  const w = { console: { log() {}, error() {}, warn() {} }, Date, Math, JSON, parseInt, Promise, String, Number, Object, Array, RegExp, Error, Map, setTimeout: (f, ms) => setTimeout(f, Math.min(ms || 0, 2)), clearTimeout, setInterval: () => 1, clearInterval() {},
    document: { body, head: mk('head'), hidden: false, activeElement: null, getElementById: get, createElement: () => mk('x'), querySelector: () => null, querySelectorAll: () => [], addEventListener: (t, f) => { (ecoute[t] = ecoute[t] || []).push(f); } },
    localStorage: { getItem: () => null, setItem() {} }, navigator: { mediaDevices: { getUserMedia: () => Promise.reject(new Error('refus')) } }, crypto: { randomUUID: () => nodeCrypto.randomUUID() }, nexusRequireAuth: () => Promise.resolve(null) };
  w.window = w; w.__CC_TEST__ = true; w.addEventListener = () => {};
  w.nexusClient = { rpc: (nom, a) => { appels.push(nom);
    if (nom === 'controle_catalogue_identifier') return Promise.resolve({ error: null, data: { site: a.p_site, articles: [{ libelle: 'Produit exemple', ean: a.p_requete.slice(1), categorie_import: 'Catégorie exemple 1', categories_vues: ['Catégorie exemple 1'], categorie_proposee: null, par_rattachement: false }] } });
    if (nom === 'controle_catalogue_signaler') return Promise.resolve({ error: null, data: { site: a.p_site, tournee: a.p_tournee, cas: a.p_cas, cle_article: a.p_cle_article, observation_id: 'ob', observation_neuve: true, deja_dans_tournee: false, anomalie_id: null, anomalie_neuve: false, deja_signalee: false, statut: null } });
    if (nom === 'controle_catalogue_tournee') return Promise.resolve({ error: null, data: { observations: appels.filter((x) => x === 'controle_catalogue_signaler').length, anomalies: 0, par_cas: {} } });
    return Promise.resolve({ data: null, error: { code: 'PGRST202', message: nom } }); }, from() { throw new Error('lecture directe interdite'); } };
  vm.createContext(w);
  vm.runInContext(src.lecture, w); vm.runInContext(src.vocab, w); vm.runInContext(src.ctl, w);
  vm.runInContext([...src.page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).sort((a, b) => b.length - a.length)[0], w);
  return { w, cc: w.__cc, classes, signalements: () => appels.filter((x) => x === 'controle_catalogue_signaler').length, els, get };
}
const SRC = () => ({ page: lire('NEXUS-Controle-Catalogue-v1.html'), lecture: lire('nexus-lecture-code.js'), vocab: lire('nexus-vocabulaire-controle-catalogue.js'), ctl: lire('nexus-controle-catalogue.js') });
const EMP = { id: 'emp-1', role: 'renfort', est_createur: false, site_id: 'site-fictif' };

async function controles(src) {
  const r = {}; const essai = async (nom, f) => { try { await f(); r[nom] = null; } catch (e) { r[nom] = e.message.split('\n')[0]; } };
  await essai('trois cas A à la suite : trois observations, #video reste à 200 px ou plus (règle CSS appliquée)', async () => {
    const m = monde(src); m.cc.etat({ employee: EMP, tournee: '11111111-2222-4333-8444-555555555555' }); m.cc.ecranScan(); await flush();
    const hauteurs = [hauteurAppliquee(src.page, m.classes)];
    for (const c of CODES) { m.cc.reconnaitre(c, false); await flush(); hauteurs.push(hauteurAppliquee(src.page, m.classes)); }
    assert.strictEqual(m.signalements(), 3, 'observations : ' + m.signalements());
    assert.ok(hauteurs.every((h) => h !== null && h >= SEUIL_PX), 'hauteur de #video après chaque article : ' + hauteurs.join(', ') + ' px (seuil ' + SEUIL_PX + ')');
    assert.ok(/Reconnu/.test(m.els.zoneResultat.innerHTML), 'la carte du dernier article doit rester affichée sous la caméra');
  });
  await essai('la hauteur de visée est bien lue (témoin : sans classe, 220 px)', async () => { assert.strictEqual(hauteurAppliquee(src.page, new Set(['en-scan'])), 220); });
  await essai('la mesure voit une règle réductrice (témoin : feuille avec l’ancienne règle, classe resultat)', async () => {
    const ancienne = src.page.replace('.scan video{display:block;width:100%;height:220px;object-fit:cover}', '.scan video{display:block;width:100%;height:220px;object-fit:cover}\n  body.resultat .scan video{height:96px}');
    assert.strictEqual(hauteurAppliquee(ancienne, new Set(['en-scan', 'resultat'])), 96);
  });
  return r;
}
const MUTANTS = [
  ['règle de 96 px conservée', (s) => s.page.replace('  /* Le viseur garde sa hauteur', '  body.resultat .scan video{height:96px}\n  /* Le viseur garde sa hauteur')],
  ['règle de 96 px conservée et classe resultat jamais retirée', (s) => ({ ...s, page: s.page.replace('  /* Le viseur garde sa hauteur', '  body.resultat .scan video{height:96px}\n  /* Le viseur garde sa hauteur').replace("if(!on) document.body.classList.remove('resultat');", '') })],
  ['réduction par une autre classe du body (en-scan)', (s) => s.page.replace('  /* Le viseur garde sa hauteur', '  body.en-scan .scan video{height:96px}\n  /* Le viseur garde sa hauteur')],
  ['hauteur de visée de base réduite', (s) => s.page.replace('height:220px;object-fit:cover', 'height:150px;object-fit:cover')],
  ['carte du dernier article effacée avant le scan suivant', (s) => s.page.replace("afficher();rafraichirCompteur();relancer(2500);", "afficher();rafraichirCompteur();relancer(2500);setTimeout(function(){var z=document.getElementById('zoneResultat');if(z) z.innerHTML='';},0);")],
];
(async () => {
  const s0 = SRC(); const r0 = await controles(s0); const ko = Object.keys(r0).filter((k) => r0[k]);
  ko.forEach((k) => console.error('ECHEC', k, '—', r0[k])); assert.strictEqual(ko.length, 0, 'contrôles en échec');
  console.log('OK — ' + Object.keys(r0).length + ' contrôles'); let vus = 0;
  for (const [nom, f] of MUTANTS) {
    const s = SRC(); const m = f(s); if (typeof m === 'string') s.page = m; else Object.assign(s, m);
    assert.notStrictEqual(s.page, s0.page, 'mutant sans effet : ' + nom);
    const r = await controles(s); assert.ok(Object.keys(r).some((k) => r[k]), 'MUTANT VIVANT : ' + nom); vus++;
  }
  console.log('OK — ' + vus + ' mutants, tous détectés\n\nLe banc mesure la règle CSS appliquée, pas le rendu sur iPhone.');
})().catch((e) => { console.error(e.stack || e.message); process.exit(1); });
