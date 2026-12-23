// CONTROLE-CATALOGUE, CC-2 (21/12/2026) : la lecture de code a été DÉPLACÉE du relevé Dates courtes vers nexus-lecture-code.js.
// Cette épreuve fait tourner, sur les mêmes entrées scénarisées, l'ANCIEN script du relevé (copie figée de origin/production avant le déplacement :
// outils/fixtures-cc2/dates-courtes-releve-avant-cc2.js.txt) et le NOUVEAU relevé (page + module), puis compare tout ce qui est observable :
// l'écran (HTML, textes, zones cachées, champs), les appels RPC, les minuteurs et intervalles (durées, annulations), la caméra (contraintes, arrêts,
// vibration), les messages, le focus de la douchette, l'état du relevé. Aucune sortie ne doit différer.
// Mutants : une copie modifiée du module (ou de la page) dont au moins un scénario doit différer de l'ancien script.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf-8');
const AVANT = lire('outils/fixtures-cc2/dates-courtes-releve-avant-cc2.js.txt');
const PAGE_SRC = lire('NEXUS-Dates-Courtes-Releve-v1.html');
const APRES = [...PAGE_SRC.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).sort((a, b) => b.length - a.length)[0];
const MODULE = lire('nexus-lecture-code.js');
const tick = () => new Promise((r) => setTimeout(r, 0));
const attendre = async () => { for (let i = 0; i < 6; i++) await tick(); };

// ---- un monde : DOM minimal journalisé, client Supabase simulé, horloge maîtrisée ----
function monde(script, module, opts) {
  opts = opts || {};
  const els = {}, journal = [];
  const mk = (id) => {
    const attrs = {}, e = { id, innerHTML: '', textContent: '', value: '', hidden: false, open: false, disabled: false, style: {}, focusN: 0, handlers: [], attrs,
      classList: { add() {}, remove() {}, contains() { return false; }, toggle() {} },
      setAttribute(k, v) { attrs[k] = v; }, getAttribute(k) { return attrs[k]; },
      addEventListener(t, f) { e.handlers.push([t, f]); }, focus() { e.focusN++; }, appendChild(x) { journal.push(['append', id, x && x.src]); },
      querySelectorAll() { return []; }, querySelector() { return null; }, showModal() { this.open = true; }, close() { this.open = false; } };
    return e;
  };
  const get = (id) => (els[id] = els[id] || mk(id));
  const ec = { doc: {}, win: {} }, appels = [], intervalles = [], minuteurs = [], arrets = [];
  let t = 1000000;
  class Horloge extends Date { static now() { return t; } }
  const stockage = {};
  const reponses = { rpc: () => ({ data: [], error: null }) };
  const ctx = {
    console, Date: Horloge, Math, JSON, parseInt, parseFloat, Promise, String, Number, Object, Array, RegExp, Error, Map,
    setInterval: (fn, ms) => { intervalles.push({ fn, ms, annule: false }); return intervalles.length; },
    clearInterval: (id) => { if (intervalles[id - 1]) intervalles[id - 1].annule = true; },
    setTimeout: (fn, ms) => { minuteurs.push({ fn, ms, annule: false }); return minuteurs.length; },
    clearTimeout: (id) => { if (minuteurs[id - 1]) minuteurs[id - 1].annule = true; },
    document: { body: mk('body'), head: mk('head'), hidden: false, activeElement: null, getElementById: get,
      createElement: (tag) => { const x = mk('x-' + tag); journal.push(['createElement', tag]); return x; },
      querySelector: () => null, querySelectorAll: () => [], addEventListener: (tp, f) => { (ec.doc[tp] = ec.doc[tp] || []).push(f); } },
    localStorage: { getItem: (k) => (k in stockage ? stockage[k] : null), setItem: (k, v) => { stockage[k] = String(v); } },
    navigator: {}, crypto: { randomUUID: (() => { let n = 0; return () => 'uuid-' + (++n); })() },
    nexusClient: { rpc: (nom, args) => { appels.push([nom, args]); const r = reponses.rpc(nom, args); return r && r.refus ? Promise.reject(r.refus) : Promise.resolve(r); },
      from: () => { const q = { select() { return q; }, eq() { return q; }, in() { return q; }, is() { return q; }, order() { return q; }, limit() { return q; }, then(ok, ko) { return Promise.resolve({ data: [], error: null }).then(ok, ko); } }; return q; } },
    nexusRequireAuth: () => Promise.resolve(null),
  };
  ctx.window = ctx; ctx.__DC_TEST__ = true;
  ctx.window.addEventListener = (tp, f) => { (ec.win[tp] = ec.win[tp] || []).push(f); };
  vm.createContext(ctx);
  if (module) vm.runInContext(module, ctx);
  vm.runInContext(script, ctx);
  const m = { ctx, get, els, ec, appels, intervalles, minuteurs, arrets, journal, stockage, reponses, avancer: (ms) => { t += ms; }, dc: ctx.__dc };
  m.dc.etat({ employee: { id: 'emp-1', role: 'renfort', est_createur: false }, tournee: { id: 't-1', nom: 'N', etat: 'EN_COURS', commencee_a: '08 h 00' } });
  return m;
}
const clic = (m, act, attrs = {}) => m.ec.doc.click.forEach((f) => f({ target: { closest: () => ({ getAttribute: (k) => (k === 'data-act' ? act : attrs[k]) }) } }));
const saisir = (m, id, v) => { m.get(id).value = v; };
function equiper(m, o = {}) {
  const piste = { contraintes: [], arretee: false, getCapabilities: () => (o.sansFocus ? {} : { focusMode: ['manual', 'continuous'] }),
    applyConstraints(c) { piste.contraintes.push(c); return o.refusFocus ? Promise.reject(new Error('x')) : Promise.resolve(); }, stop() { piste.arretee = true; m.arrets.push('piste'); } };
  const flux = { getTracks: () => [piste], getVideoTracks: () => [piste] };
  const nav = { vibrations: [], vibrate(n) { nav.vibrations.push(n); return true; } };
  if (o.sansCamera) m.ctx.navigator = nav;
  else m.ctx.navigator = Object.assign(nav, { mediaDevices: { getUserMedia: (c) => { m.contraintes = c; return o.refusCamera ? Promise.reject(new Error('NotAllowed')) : Promise.resolve(flux); } } });
  const v = m.get('video'); v.play = () => { m.arrets.push('play'); return Promise.resolve(); }; v.readyState = o.prete === false ? 1 : 4;
  m.piste = piste;
  return m;
}
function fauxZxing(m, lectures) {
  const z = { hints: null, lecteurs: [], aLire: lectures.slice() };
  z.BarcodeFormat = { EAN_13: 'EAN_13', EAN_8: 'EAN_8', UPC_A: 'UPC_A', UPC_E: 'UPC_E', CODE_128: 'CODE_128', ITF: 'ITF' };
  z.DecodeHintType = { POSSIBLE_FORMATS: 'POSSIBLE_FORMATS', TRY_HARDER: 'TRY_HARDER' };
  z.BrowserMultiFormatReader = function (hints) {
    const l = { decodes: 0, resets: 0 }; z.hints = hints ? [...hints.entries()].map(([k, v]) => [k, Array.isArray(v) ? v.slice() : v]) : null; z.lecteurs.push(l);
    l.decode = (video) => { l.decodes++; const x = z.aLire.shift(); if (x === undefined) throw { name: 'NotFoundException' }; if (x instanceof Error) throw x; return { getText: () => x }; };
    l.reset = () => { l.resets++; }; return l;
  };
  m.ctx.ZXing = z; return z;
}
function detecteur(m, suites) {
  const d = { formats: [], appelsDetect: 0, suites: suites.slice() };
  m.ctx.BarcodeDetector = function (o) { d.formats.push(o && o.formats); this.detect = () => { d.appelsDetect++; const x = d.suites.shift(); return x === 'echec' ? Promise.reject(new Error('d')) : Promise.resolve(x || []); }; };
  return d;
}
// ---- l'état observable ----
function instantane(m, extra) {
  const ecrans = {};
  Object.keys(m.els).sort().forEach((id) => { const e = m.els[id]; ecrans[id] = { h: sansZoneNom(e.innerHTML), t: e.textContent, v: e.value, hidden: e.hidden, open: e.open, dis: e.disabled, a: e.attrs, f: e.focusN, ecout: e.handlers.map((x) => x[0]) }; });
  let etat = null; try { const l = m.dc.lire(); etat = { produit: l.produit, saisie: l.saisie }; } catch (e) { etat = 'illisible'; }
  return JSON.stringify({ ecrans, etat, appels: m.appels, intervalles: m.intervalles.map((x) => [x.ms, x.annule]), minuteurs: m.minuteurs.map((x) => [x.ms, x.annule]),
    arrets: m.arrets, journal: m.journal, contraintes: m.contraintes || null, piste: m.piste ? [m.piste.contraintes, m.piste.arretee] : null,
    vibrations: m.ctx.navigator && m.ctx.navigator.vibrations, extra: extra === undefined ? null : extra });
}
const rpcUn = (m, libelle) => { m.reponses.rpc = (nom, a) => (nom === 'dates_courtes_rechercher_produit' ? { data: [{ ean: '3017620422003', libelle: libelle || 'Pâte à tartiner', rayon: 'R1' }], error: null } : { data: [], error: null }); };
const tourBoucle = async (m, ms) => { m.intervalles.filter((x) => x.ms === ms && !x.annule).forEach((x) => x.fn()); await attendre(); };

// ---- les scénarios : chacun rend la trace de ce que le relevé a fait ----
const CORPUS = ['3017620422003', '03017620422003', '5449000000996', '96385074', '036000291452', '0036000291452', '10012345678902', '12345678901', '123456789', '1234567890', '3017620422004', '', '   ', 'abc', '30176 20422003', '(01)03017620422003(17)261200', '0103017620422003172612', '01030176204220031726', '(01)10012345678902(17)260230', '(01)03017620422003(17)261300', '010301762042200317', '0101234567890128', '00000000000000', '0000000000017', '123456789012345', '3017620422003\n', null, undefined, 42];
const SCENARIOS = {
  'règles de code : gtin14, classerCode, analyserCode, codeExploitable sur 29 entrées': async (m) => {
    const sortie = [];
    for (const c of CORPUS) { const a = m.dc.analyserCode(c); sortie.push([m.dc.gtin14(String(c == null ? '' : c).replace(/\s/g, '')), m.dc.classerCode(String(c == null ? '' : c)), a]); }
    return instantane(m, sortie);
  },
  'saisie : valider un code (EAN-13, UPC-A, GS1, incomplet, clé fausse, inconnu), un produit, plusieurs, erreur du serveur': async (m) => {
    const vues = [];
    for (const [code, mode] of [['3017620422003', 'ok'], ['036000291452', 'ok'], ['(01)03017620422003(17)261200', 'ok'], ['12345678901', 'ok'], ['3017620422004', 'ok'], ['abc', 'ok'], ['5449000000996', 'vide'], ['3017620422003', 'deux'], ['3017620422003', 'erreur']]) {
      m.reponses.rpc = (nom) => mode === 'ok' ? { data: [{ ean: '3017620422003', libelle: 'Produit exemple', rayon: 'R1' }], error: null } : mode === 'vide' ? { data: [], error: null }
        : mode === 'deux' ? { data: [{ ean: '1', libelle: 'A', rayon: 'R1' }, { ean: '2', libelle: 'B', rayon: 'R2' }], error: null } : { data: null, error: { message: 'x' } };
      m.dc.ecranIdentifier(); saisir(m, 'champEan', code); clic(m, 'ean'); await attendre(); vues.push(instantane(m));
    }
    return instantane(m, vues);
  },
  'douchette : mode douchette, Entrée dans le champ, garde de focus (activeElement vide, autre champ, fiche ouverte, mode changé)': async (m) => {
    equiper(m); m.stockage.nexus_dc_mode_v1 = 'douchette'; rpcUn(m);
    m.dc.ecranIdentifier(); const vues = [instantane(m)];
    const c = m.get('champEan'), blur = c.handlers.filter((h) => h[0] === 'blur').map((h) => h[1]);
    const rejouer = async () => { m.minuteurs.filter((x) => x.ms === 120 && !x.annule).forEach((x) => x.fn()); };
    blur.forEach((f) => f()); await rejouer(); vues.push(instantane(m));
    m.ctx.document.activeElement = { id: 'autre' }; blur.forEach((f) => f()); await rejouer(); vues.push(instantane(m));
    m.ctx.document.activeElement = null; m.get('fiche').open = true; blur.forEach((f) => f()); await rejouer(); vues.push(instantane(m));
    m.get('fiche').open = false; m.stockage.nexus_dc_mode_v1 = 'camera'; blur.forEach((f) => f()); await rejouer(); vues.push(instantane(m));
    m.stockage.nexus_dc_mode_v1 = 'douchette'; saisir(m, 'champEan', '3017620422003');
    m.ec.doc.keydown.forEach((f) => f({ target: { id: 'champEan' }, key: 'Enter', preventDefault() { m.arrets.push('pd'); } })); await attendre(); vues.push(instantane(m));
    return instantane(m, vues);
  },
  'caméra avec BarcodeDetector : formats, boucle de 300 ms, codes illisibles ignorés, première lecture valide, échec de detect, vidéo pas prête': async (m) => {
    equiper(m); rpcUn(m); const d = detecteur(m, [[], [{ rawValue: '3017620422004' }], 'echec', [{ rawValue: 'abc' }], [{ rawValue: '12345678901' }], [{ rawValue: '10012345678902' }], [{ rawValue: '3017620422003' }]]);
    m.dc.ecranIdentifier(); await attendre(); const vues = [instantane(m, d.formats)];
    for (let i = 0; i < 7; i++) { await tourBoucle(m, 300); vues.push(instantane(m, d.appelsDetect)); }
    m.get('video').readyState = 1; d.suites.push([{ rawValue: '3017620422003' }]); await tourBoucle(m, 300); vues.push(instantane(m, d.appelsDetect));
    return instantane(m, vues);
  },
  'caméra : blocage de 2,5 s après un message (ok-msg), puis lecture acceptée ; lecture refusée si la zone est cachée': async (m) => {
    equiper(m); rpcUn(m); const d = detecteur(m, [[{ rawValue: '3017620422003' }], [{ rawValue: '3017620422003' }]]);
    m.dc.ecranIdentifier('Relevé enregistré'); await attendre(); const vues = [instantane(m)];
    await tourBoucle(m, 300); vues.push(instantane(m, d.appelsDetect));
    m.avancer(2600); await tourBoucle(m, 300); vues.push(instantane(m, d.appelsDetect));
    return instantane(m, vues);
  },
  'caméra : repli ZXing (indices, boucle de 250 ms, NotFoundException, vibration, arrêt complet à la première lecture valide, minuteur de 8 s)': async (m) => {
    equiper(m); rpcUn(m); const z = fauxZxing(m, [undefined, '3017620422004', 'abc', '3017620422003', '5449000000996']);
    m.dc.ecranIdentifier(); await attendre(); const vues = [instantane(m, z.hints)];
    const t8 = m.minuteurs.find((x) => x.ms === 8000); if (t8) t8.fn(); vues.push(instantane(m));
    for (let i = 0; i < 5; i++) { await tourBoucle(m, 250); vues.push(instantane(m, z.lecteurs.map((l) => [l.decodes, l.resets]))); }
    return instantane(m, vues);
  },
  'caméra ZXing : blocage de 2,5 s après un message, puis lecture acceptée': async (m) => {
    equiper(m); rpcUn(m); const z = fauxZxing(m, ['3017620422003', '3017620422003']);
    m.dc.ecranIdentifier('Relevé enregistré'); await attendre(); const vues = [instantane(m)];
    await tourBoucle(m, 250); vues.push(instantane(m, z.lecteurs.map((l) => [l.decodes, l.resets])));
    m.avancer(2600); await tourBoucle(m, 250); vues.push(instantane(m, z.lecteurs.map((l) => [l.decodes, l.resets])));
    return instantane(m, vues);
  },
  'caméra ZXing : mise au point continue, pas de focus, refus de mise au point, lecteur à usage unique remplacé, bascule de mode': async (m) => {
    const vues = [];
    for (const o of [{}, { sansFocus: true }, { refusFocus: true }]) {
      const n = equiper(monde(m.__script, m.__module), o); n.__script = m.__script; fauxZxing(n, ['3017620422003']); rpcUn(n);
      n.dc.ecranIdentifier(); await attendre(); vues.push(instantane(n));
      clic(n, 'mode', { 'data-m': 'douchette' }); await attendre(); vues.push(instantane(n));
      clic(n, 'identifier'); await attendre(); vues.push(instantane(n));
    }
    return instantane(m, vues);
  },
  'caméra indisponible, refusée, ZXing absent (chargement du script, succès, échec), fin des scans': async (m) => {
    const vues = [];
    const a = equiper(monde(m.__script, m.__module), { sansCamera: true }); a.dc.ecranIdentifier(); await attendre(); vues.push(instantane(a));
    const b = equiper(monde(m.__script, m.__module), { refusCamera: true }); b.dc.ecranIdentifier(); await attendre(); vues.push(instantane(b));
    const c = equiper(monde(m.__script, m.__module)); c.dc.ecranIdentifier(); await attendre(); vues.push(instantane(c));
    const s = c.journal.length; const ex = c.ctx.document.head; const script = c.els['x-script']; vues.push([s, script && script.src]);
    if (script) { fauxZxing(c, ['3017620422003']); c.ctx.ZXing = c.ctx.ZXing; script.onload(); await attendre(); vues.push(instantane(c)); }
    const e = equiper(monde(m.__script, m.__module)); e.dc.ecranIdentifier(); await attendre(); const sc = e.els['x-script']; if (sc) { sc.onerror(); await attendre(); } vues.push(instantane(e));
    clic(e, 'retourTournee'); await attendre(); vues.push(instantane(e));
    return instantane(m, vues);
  },
  'recherche par nom : moins de 2 caractères, résultats, aucun produit, erreur, choix d\'un résultat': async (m) => {
    equiper(m); const vues = [];
    for (const [q, mode] of [['a', 'ok'], ['pate', 'ok'], ['zzz', 'vide'], ['pate', 'erreur']]) {
      m.reponses.rpc = () => (mode === 'ok' ? { data: [{ ean: '3017620422003', libelle: 'Pâte à tartiner', rayon: 'R1' }, { ean: null, libelle: 'Autre <b>', rayon: '' }], error: null } : mode === 'vide' ? { data: [], error: null } : { data: null, error: { message: 'x' } });
      m.dc.ecranIdentifier(); m.ec.doc.input.forEach((f) => f({ target: { id: 'champNom', value: q } }));
      m.minuteurs.filter((x) => x.ms === 250 && !x.annule).forEach((x) => x.fn()); await attendre(); vues.push(instantane(m));
    }
    m.reponses.rpc = () => ({ data: [{ ean: '3017620422003', libelle: 'Pâte à tartiner', rayon: 'R1' }], error: null });
    m.dc.ecranIdentifier(); m.ec.doc.input.forEach((f) => f({ target: { id: 'champNom', value: 'pate' } })); m.minuteurs.filter((x) => x.ms === 250 && !x.annule).forEach((x) => x.fn()); await attendre();
    clic(m, 'choisir', { 'data-i': '0' }); await attendre(); vues.push(instantane(m));
    return instantane(m, vues);
  },
  'caméra : erreur du serveur après une lecture caméra (la lecture redémarre), un seul rendu': async (m) => {
    equiper(m); const d = detecteur(m, [[{ rawValue: '3017620422003' }], [{ rawValue: '3017620422003' }]]);
    m.reponses.rpc = () => ({ data: null, error: { message: 'x' } });
    m.dc.ecranIdentifier(); await attendre(); const vues = [];
    await tourBoucle(m, 300); vues.push(instantane(m, d.appelsDetect)); await tourBoucle(m, 300); vues.push(instantane(m, d.appelsDetect));
    return instantane(m, vues);
  },
};

async function jouer(script, module) {
  const traces = {};
  for (const nom of Object.keys(SCENARIOS)) {
    const m = monde(script, module); m.__script = script; m.__module = module;
    try { traces[nom] = await SCENARIOS[nom](m); } catch (e) { traces[nom] = 'EXCEPTION ' + (e && e.message); }
  }
  return traces;
}
// Seule différence voulue du relevé depuis le lot P de #720 (suggestions de rapprochement) : le champ « Nom du produit » est enveloppé dans <div id="zoneNom">,
// zone que la proposition remplace. Le wrapper est retiré avant comparaison ; tout le reste de l'écran doit rester identique à l'ancien relevé.
function sansZoneNom(h) { return String(h).replace(/<div id="zoneNom">(<label class="champ">Nom du produit \(facultatif\)<input id="nomLibre" maxlength="120" autocomplete="off"><\/label>)<\/div>/g, '$1'); }
async function ecarts(script, module) {
  const [a, b] = [await jouer(AVANT, null), await jouer(script, module)];
  return Object.keys(a).filter((n) => a[n] !== b[n]).map((n) => n.split(' :')[0]);
}
(async () => {
  const echecs = []; let nMut = 0;
  const avant = await jouer(AVANT, null);
  const noms = Object.keys(avant);
  // la référence doit être exploitable : aucune exception, des traces non vides, scénarios réellement différenciants
  noms.forEach((n) => { if (/^EXCEPTION/.test(avant[n])) echecs.push('scénario en exception sur l\'ancien script : ' + n + ' ' + avant[n]); });
  const identiques = await ecarts(APRES, MODULE);
  if (identiques.length) echecs.push('le relevé a changé de comportement : ' + identiques.join(' | '));
  console.log((identiques.length ? 'ÉCHEC' : 'OK') + ' ' + noms.length + ' scénarios identiques entre l\'ancien relevé et le relevé avec module');
  const mut = async (nom, cible, de, vers) => {
    const src = cible === 'module' ? MODULE : APRES; if (src.indexOf(de) < 0) { echecs.push('ancre absente : ' + nom); console.log('ÉCHEC ancre absente : ' + nom); return; }
    const v = src.replace(de, vers); nMut++;
    const e = cible === 'module' ? await ecarts(APRES, v) : await ecarts(v, MODULE);
    if (!e.length) { echecs.push('mutant vivant : ' + nom); console.log('ÉCHEC mutant vivant : ' + nom); } else console.log('OK mutant tué : ' + nom + ' [' + e.length + ' scénario(s)]');
  };
  await mut('module : la clé de contrôle n\'est plus vérifiée', 'module', "return ((10-s%10)%10)===parseInt(g.charAt(13),10)?g:null;", 'return g;');
  await mut('module : 9 à 11 chiffres complétés au lieu d\'être « incomplets »', 'module', "d.length>=9&&d.length<=11", 'd.length>=9&&d.length<=10');
  await mut('module : un code logistique n\'est plus exploitable', 'module', "r.etat==='ok'||r.etat==='logistique'", "r.etat==='ok'");
  await mut('module : GS1 (17) jour 00 plus ramené à la fin de mois', 'module', "if(j===0) j=new Date(a,mo,0).getDate();", 'if(j===0) j=1;');
  await mut('module : intervalle BarcodeDetector changé (300 ms)', 'module', '},300);', '},500);');
  await mut('module : formats du détecteur changés', 'module', "formats:['ean_13','ean_8','upc_a','upc_e','code_128','itf']", "formats:['ean_13']");
  await mut('module : intervalle ZXing changé (250 ms)', 'module', '},250);', '},400);');
  await mut('module : ZXing n\'arrête plus la caméra à la première lecture', 'module', 'arreterScan(); // un seul', '/* arreterScan(); */ // un seul');
  await mut('module : plus de vibration à la lecture', 'module', 'if(navigator.vibrate) navigator.vibrate(60);', '');
  await mut('module : plus de blocage après un message', 'module', 'Date.now()<scanBloque', 'false');
  await mut('module : message du conseil de 8 s changé', 'module', 'Approchez le code à 10 à 15 cm', 'Approchez le code');
  await mut('module : caméra avant au lieu de la caméra arrière', 'module', "facingMode:{ideal:'environment'}", "facingMode:{ideal:'user'}");
  await mut('module : la garde de focus de la douchette ne regarde plus l\'élément actif', 'module', '(!a||a===document.body)', 'true');
  await mut('module : le lecteur n\'est plus remis à zéro à l\'arrêt', 'module', 'if(lecteur&&lecteur.reset) lecteur.reset();', '');
  await mut('module : l\'adresse de ZXing change de version', 'module', 'zxing/library@0.21.3', 'zxing/library@0.22.0');
  await mut('relevé : la lecture ne passe plus par le module (surLecture ignoré)', 'page', 'surLecture:reconnaitre', 'surLecture:function(){}');
  await mut('relevé : la saisie ne passe plus par analyserCode du module', 'page', 'function analyserCode(txt){return NexusLectureCode.analyserCode(txt);}', 'function analyserCode(txt){return null;}');
  await mut('relevé : le blocage de 2,5 s n\'est plus posé', 'page', 'lecture.bloquerJusqu(Date.now()+(msg?2500:0));', '');
  await mut('relevé : la saisie d\'un code ne vérifie plus l\'état de la lecture caméra', 'page', 'if(camera&&(!lecture.actif()||lecture.bloque())) return;', '');
  await mut('relevé : la lecture n\'est plus arrêtée en changeant de mode', 'page', 'function arreterScan(){lecture.arreter();}', 'function arreterScan(){}');
  await mut('relevé : la lecture ne redémarre plus après une erreur serveur', 'page', 'if(etaitCam){montrerScan(true);demarrerScan(true);}', '');
  await mut('relevé : la garde de focus conserve le champ même hors douchette', 'page', "return modeSaisie()==='douchette'&&document.getElementById('champEan')===c&&!fiche.open;", 'return true;');
  // ---- structure : déplacé, non dupliqué ; le module ne porte aucune RPC ; la page le charge avant son script ----
  const structure = (page, mod) => {
    const f = [];
    const i = page.indexOf('<script src="nexus-lecture-code.js?v='), j = page.indexOf('<script>\n(function(){');
    if (i < 0) f.push('page : le module n\'est pas chargé'); else if (!(i < j) || page.indexOf('nexus-desktop.js') > i) f.push('page : module chargé après son script ou avant nexus-desktop.js');
    if (/getUserMedia|BarcodeDetector|zxing|ZXING_URL/i.test(page.replace(/<script src=[^>]*>/g, '').replace(/\/\*[\s\S]*?\*\//g, ''))) f.push('page : du code de lecture est resté dans la page');
    if (/nexusClient|\.rpc\(|dates_courtes_|\.from\(/.test(mod)) f.push('module : une RPC ou une table s\'y est glissée');
    let api = ''; try { api = vm.runInNewContext(mod + ';Object.keys(NexusLectureCode).sort().join(",")', {}); } catch (e) { api = 'ne se charge pas : ' + e.message; }
    if (api !== 'analyserCode,classerCode,codeExploitable,creer,gardeFocus,gtin14') f.push('module : API publique changée : ' + api);
    return f;
  };
  structure(PAGE_SRC, MODULE).forEach((e) => { echecs.push(e); console.log('ÉCHEC ' + e); });
  const mutS = (nom, page, mod) => { nMut++; const r = structure(page, mod); if (!r.length) { echecs.push('mutant vivant : ' + nom); console.log('ÉCHEC mutant vivant : ' + nom); } else console.log('OK mutant tué : ' + nom); };
  mutS('structure : la page ne charge plus le module', PAGE_SRC.replace(/<script src="nexus-lecture-code\.js\?v=[^"]*"><\/script>\n/, ''), MODULE);
  mutS('structure : le module est chargé après le script de la page', PAGE_SRC.replace(/<script src="nexus-lecture-code\.js\?v=[^"]*"><\/script>\n/, '').replace('<script>\n(function(){', '<script>\n(function(){').replace('</body>', '<script src="nexus-lecture-code.js?v=x"></script></body>'), MODULE);
  mutS('structure : getUserMedia recopié dans la page', PAGE_SRC.replace('function dire(t)', 'function copie(){navigator.mediaDevices.getUserMedia({});}\nfunction dire(t)'), MODULE);
  mutS('structure : une RPC dans le module', PAGE_SRC, MODULE.replace('var ZXING_URL', 'var x=nexusClient.rpc;var ZXING_URL'));
  mutS('structure : une fonction publique retirée', PAGE_SRC, MODULE.replace('gardeFocus:gardeFocus,', ''));
  console.log((echecs.length ? 'ÉCHEC ' : 'OK ') + noms.length + ' scénarios, ' + nMut + ' mutants');
  if (echecs.length) { echecs.forEach((e) => console.log(' - ' + e)); process.exit(1); }
})();
