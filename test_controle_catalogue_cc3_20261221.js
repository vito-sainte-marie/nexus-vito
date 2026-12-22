// CONTROLE-CATALOGUE, CC-3 : page mobile Contrôle catalogue (NEXUS-Controle-Catalogue-v1.html, nexus-controle-catalogue.js,
// nexus-vocabulaire-controle-catalogue.js) et tuile d'entrée dans Produits.
// Le serveur est un FAUX qui REFUSE comme la vraie base le ferait d'après le contrat CC-1 (rien n'a tourné en base) :
// noms de paramètres exacts, cas A à E, clé d'article bien formée, proposition réservée à B et C et différente de la catégorie de l'import,
// uuid de tournée, droit, tournée absente, dédoublonnage (deja_dans_tournee, deja_signalee), réseau coupé.
// Pas de navigateur : la page tourne dans un contexte vm avec un DOM minimal. Ce que ce test ne voit pas : la caméra, le téléphone, le rendu.
// Chaque règle est gardée par au moins un mutant (copie modifiée d'une source) qui doit faire échouer une épreuve.
const fs = require('fs');
const vm = require('vm');
const nodeCrypto = require('crypto');

const LIRE = (f) => fs.readFileSync(`${__dirname}/${f}`, 'utf-8');
const SOURCES = {
  page: LIRE('NEXUS-Controle-Catalogue-v1.html'),
  module: LIRE('nexus-controle-catalogue.js'),
  vocab: LIRE('nexus-vocabulaire-controle-catalogue.js'),
  lecture: LIRE('nexus-lecture-code.js'),
  produits: LIRE('NEXUS-Produits-v1.html'),
  navigation: LIRE('nexus-navigation.js'),
  recherche: LIRE('nexus-recherche.js'),
};

function scriptDe(html) { return [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).sort((a, b) => b.length - a.length)[0]; }
function gen(corps) { // corps de 7, 11 ou 12 chiffres : ajoute la clé mod-10
  const d = corps + '0'; let s = 0;
  for (let i = 0; i < d.length - 1; i++) s += parseInt(d[d.length - 2 - i], 10) * (i % 2 === 0 ? 3 : 1);
  return corps + String((10 - s % 10) % 10);
}
const CODES = { a: gen('544900000099'), b: gen('400638133393'), c: gen('301762042200'), d: gen('590123412345'), e: gen('978020137962'), k: gen('123456789012'), f: gen('471234567890'), g: gen('820123456789'), h: gen('690123456789'), z: gen('999000111222'), y: gen('512345678901') };

// ---------- Faux serveur ----------
const PARAMS_SIGNALER = ['p_site', 'p_tournee', 'p_cas', 'p_cle_article', 'p_code_lu', 'p_designation', 'p_categorie_import', 'p_categorie_proposee', 'p_motif'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
function fauxServeur(lecture) {
  const s = { appels: [], droit: true, gestion: false, ratt: [], rattErr: null, reseau: false, obs: {}, anomalies: {}, site: 'site-fictif',
    catalogue: [
      { code: CODES.a, libelle: 'Produit exemple A', imp: 'Catégorie exemple 1', vues: ['Catégorie exemple 1'], autres: [CODES.h] },
      { code: CODES.b, libelle: 'Produit exemple B', imp: 'Non classé', vues: ['Catégorie exemple 1', 'Non classé'] },
      { code: CODES.f, libelle: 'Produit exemple F2', imp: 'Catégorie exemple 2', vues: ['Catégorie exemple 1', 'Catégorie exemple 2', 'Catégorie exemple 3'] },
      { code: CODES.y, libelle: 'Produit exemple Y', imp: 'Catégorie exemple 1', vues: ['Catégorie exemple 1', 'Non classé'] },
      { code: CODES.g, libelle: 'Produit exemple G2', imp: null, vues: ['Catégorie exemple 1'] },
      { code: CODES.c, libelle: 'Produit exemple C', imp: 'Non classé', vues: ['Non classé'] },
      { code: CODES.e, libelle: 'Article exemple E1', imp: 'Catégorie exemple 1', vues: ['Catégorie exemple 1'] },
      { code: CODES.e, libelle: 'Article exemple E2', imp: 'Catégorie exemple 2', vues: ['Catégorie exemple 2'] },
      { code: null, libelle: 'Produit cola sans code', imp: 'Catégorie exemple 3', vues: ['Catégorie exemple 3'] },
      { code: null, libelle: 'Produit cola citron', imp: 'Catégorie exemple 3', vues: ['Catégorie exemple 3'] },
    ] };
  const erreur = (code, texte) => ({ data: null, error: { code: 'P0001', message: code + ' : ' + texte } });
  s.rpc = (nom, args) => {
    s.appels.push({ nom, args });
    if (s.reseau || (s.reseauSignaler && nom === 'controle_catalogue_signaler')) return Promise.reject(new Error('fetch failed'));
    if (nom === 'controle_catalogue_identifier') {
      if (Object.keys(args).sort().join() !== 'p_limite,p_requete,p_site') return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function with these parameters' } });
      if (!s.droit || args.p_site !== s.site) return Promise.resolve(erreur('droit_refuse', 'l’identification d’un produit est réservée au renfort du jour et au bureau'));
      const q = String(args.p_requete || '').trim();
      if (q.length < 2 || q.length > 80) return Promise.resolve(erreur('valeur_invalide', 'la requête fait de 2 à 80 caractères'));
      const norm = (t) => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      const secondaire = (r) => /^\d+$/.test(q) && ((r.autres || []).some((c) => lecture.gtin14(c) === lecture.gtin14(q)) || s.ratt.some((x) => lecture.gtin14(x.anc) === lecture.gtin14(q) && r.code && lecture.gtin14(x.nouv) === lecture.gtin14(r.code)));
      const rows = /^\d+$/.test(q) ? s.catalogue.filter((r) => (r.code && lecture.gtin14(r.code) === lecture.gtin14(q)) || secondaire(r)) : s.catalogue.filter((r) => norm(r.libelle).includes(norm(q)));
      // Règle déterministe du serveur : une seule catégorie autre que « Non classé » vue, et l'import est « Non classé », vide ou différent.
      const prop = (r) => { const autres = r.vues.filter((v) => v.toLowerCase() !== 'non classé'); return autres.length === 1 && (!r.imp || r.imp.toLowerCase() === 'non classé' || r.imp !== autres[0]) ? autres[0] : null; };
      // Suggestions par préfixe fabricant, telles que la fonction du serveur les rend (règle posée côté serveur : EAN-13 inconnu, préfixe commun d'au moins 7 chiffres, 5 au plus,
      // tri par préfixe décroissant puis libellé). `ancienneFonction` simule la fonction d'avant la migration : la clé est absente.
      const suggestions = () => {
        const g = /^\d+$/.test(q) ? lecture.gtin14(q) : null;
        if (rows.length || !g || !/^0/.test(g) || /^000000/.test(g)) return [];
        const v13 = g.slice(-13), vus = {}, out = [];
        s.catalogue.forEach((r) => {
          const gr = r.code ? lecture.gtin14(r.code) : null;
          if (!gr || !/^0/.test(gr) || /^000000/.test(gr)) return;
          const e13 = gr.slice(-13); let n = 0; while (n < 13 && e13[n] === v13[n]) n++;
          if (n >= 7 && !vus[r.libelle + e13]) { vus[r.libelle + e13] = 1; out.push({ libelle: r.libelle, ean: r.code, categorie_import: r.imp, prefixe_commun: n }); }
        });
        out.sort((x, y) => y.prefixe_commun - x.prefixe_commun || (x.libelle < y.libelle ? -1 : x.libelle > y.libelle ? 1 : 0));
        return out.slice(0, Math.min(5, args.p_limite));
      };
      return Promise.resolve({ error: null, data: { site: args.p_site, ...(s.ancienneFonction ? {} : { suggestions: suggestions() }), articles: rows.slice(0, Math.min(args.p_limite, 50)).map((r) => ({ libelle: r.libelle, ean: r.code, categorie_import: r.imp, categories_vues: r.vues, categorie_proposee: r.forcer !== undefined ? r.forcer : prop(r), ...(s.sansRattachement ? {} : { par_rattachement: secondaire(r) }) })) } });
    }
    if (nom === 'controle_catalogue_signaler') {
      const cles = Object.keys(args).sort();
      if (cles.join() !== [...PARAMS_SIGNALER].sort().join()) return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function with these parameters' } });
      if (!s.droit || args.p_site !== s.site) return Promise.resolve(erreur('droit_refuse', 'le contrôle catalogue est réservé au renfort du jour et au bureau'));
      if (!UUID.test(String(args.p_tournee))) return Promise.resolve({ data: null, error: { code: '22P02', message: 'invalid input syntax for type uuid' } });
      if (!['A', 'B', 'C', 'D', 'E'].includes(args.p_cas)) return Promise.resolve(erreur('valeur_invalide', 'cas inconnu'));
      if (!/^(gtin14:\d{14}|code:.{1,110}|nom:.{1,110})$/.test(String(args.p_cle_article))) return Promise.resolve(erreur('valeur_invalide', 'clé d’article mal formée'));
      for (const [k, n] of [['p_code_lu', 48], ['p_designation', 200], ['p_categorie_import', 80], ['p_motif', 200], ['p_categorie_proposee', 80]]) {
        if (args[k] !== null && (typeof args[k] !== 'string' || args[k].length < 1 || args[k].length > n)) return Promise.resolve(erreur('valeur_invalide', k + ' hors longueur'));
      }
      if (args.p_categorie_proposee !== null && (!['B', 'C'].includes(args.p_cas) || args.p_categorie_proposee === args.p_categorie_import)) return Promise.resolve(erreur('valeur_invalide', 'proposition refusée'));
      const o = (s.obs[args.p_tournee] = s.obs[args.p_tournee] || {});
      const dejaTournee = !!o[args.p_cle_article];
      o[args.p_cle_article] = args.p_cas;
      let anomalie = null, neuve = false, deja = false;
      if (args.p_cas !== 'A') {
        const k = args.p_cas + '|' + args.p_cle_article;
        deja = !!s.anomalies[k]; neuve = !deja;
        s.anomalies[k] = s.anomalies[k] || { id: 'an-' + Object.keys(s.anomalies).length, statut: 'detecte' };
        anomalie = s.anomalies[k];
      }
      return Promise.resolve({ error: null, data: { site: args.p_site, tournee: args.p_tournee, cas: args.p_cas, cle_article: args.p_cle_article, observation_id: 'ob', observation_neuve: !dejaTournee,
        deja_dans_tournee: dejaTournee, anomalie_id: anomalie && anomalie.id, anomalie_neuve: neuve, deja_signalee: deja, statut: anomalie ? anomalie.statut : null } });
    }
    if (nom === 'dates_courtes_poser_correspondance') {
      if (Object.keys(args).sort().join() !== 'p_ancienne,p_nouvelle,p_type') return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function with these parameters' } });
      if (!s.gestion) return Promise.resolve(erreur('droit_refuse', 'le rattachement est réservé au manager, au gérant et au créateur'));
      if (!['libelle', 'ean'].includes(args.p_type)) return Promise.resolve(erreur('type_inconnu', 'libelle ou ean'));
      if (s.rattErr) return Promise.resolve(erreur(s.rattErr, 'refus simulé'));
      if (!/^\d{8,14}$/.test(args.p_ancienne) || !/^\d{8,14}$/.test(args.p_nouvelle) || lecture.gtin14(args.p_ancienne) === lecture.gtin14(args.p_nouvelle)) return Promise.resolve(erreur('cle_invalide', 'valeur illisible'));
      if (s.ratt.some((x) => lecture.gtin14(x.anc) === lecture.gtin14(args.p_ancienne))) return Promise.resolve(erreur('deja_rattache', 'cette ancienne clé a déjà un rattachement actif'));
      s.ratt.push({ anc: args.p_ancienne, nouv: args.p_nouvelle });
      return Promise.resolve({ error: null, data: { statut: 'cree', id: 'rt-' + s.ratt.length } });
    }
    if (nom === 'controle_catalogue_tournee') {
      if (!s.droit || args.p_site !== s.site) return Promise.resolve(erreur('droit_refuse', 'le contrôle catalogue est réservé au renfort du jour et au bureau'));
      const o = s.obs[args.p_tournee];
      if (!o) return Promise.resolve(erreur('valeur_invalide', 'tournée absente'));
      const par = { A: 0, B: 0, C: 0, D: 0, E: 0 }; Object.values(o).forEach((c) => { par[c]++; });
      return Promise.resolve({ error: null, data: { site: args.p_site, tournee: args.p_tournee, observations: s.obsForce != null ? s.obsForce : Object.keys(o).length, anomalies: par.B + par.C + par.D + par.E, par_cas: par } });
    }
    return Promise.resolve({ data: null, error: { code: 'PGRST202', message: 'Could not find the function ' + nom } });
  };
  return s;
}

// ---------- Monde : page + modules dans un contexte vm ----------
function monde(src, opts) {
  opts = opts || {};
  const els = {}; const ecoute = { doc: {} }; let camera = 0; const stock = {};
  const mk = (id) => { const at = {}; return { id, innerHTML: '', textContent: '', value: '', hidden: false, style: {}, classList: { add() {}, remove() {}, contains() { return false; }, toggle() {} },
    setAttribute(k, v) { at[k] = v; }, getAttribute(k) { return at[k]; }, addEventListener() {}, focus() {}, appendChild() {}, closest() { return null; } }; };
  const get = (id) => {
    if (els[id]) return els[id];
    const e = mk(id); els[id] = e;
    if (id === 'ecran') { // un rendu complet de l'écran recrée les champs : ils repartent vides (comme innerHTML dans le navigateur)
      let h = ''; Object.defineProperty(e, 'innerHTML', { get: () => h, set: (v) => { h = v; if (/id="champEan"/.test(v) && els.champEan) els.champEan.value = ''; } });
    }
    if (id === 'champEan') { e.focus = () => { e.focus.n = (e.focus.n || 0) + 1; }; }
    return e;
  };
  const ctx = {
    console, Date, Math, JSON, parseInt, Promise, setTimeout: (f, ms) => setTimeout(f, Math.min(ms || 0, 2)), clearTimeout, String, Number, Object, Array, RegExp, Error, Map, setInterval: () => 1, clearInterval() {},
    document: { body: mk('body'), head: mk('head'), hidden: false, activeElement: null, getElementById: get, createElement: () => mk('x'), querySelector: () => null, querySelectorAll: () => [],
      addEventListener: (t, f) => { (ecoute.doc[t] = ecoute.doc[t] || []).push(f); } },
    localStorage: { getItem: (k) => (k in stock ? stock[k] : null), setItem: (k, v) => { stock[k] = String(v); } },
    navigator: { mediaDevices: { getUserMedia: () => { camera++; return Promise.reject(new Error('refus')); } } },
    crypto: { randomUUID: () => nodeCrypto.randomUUID() },
    nexusRequireAuth: () => Promise.resolve(null),
  };
  ctx.window = ctx; ctx.__CC_TEST__ = true; ctx.window.addEventListener = () => {};
  vm.createContext(ctx);
  vm.runInContext(src.lecture, ctx); // const de portée script, comme dans le navigateur : visible par les scripts suivants, pas sur window
  const lecture = vm.runInContext('NexusLectureCode', ctx);
  const serveur = fauxServeur(lecture);
  ctx.nexusClient = { rpc: (n, a) => serveur.rpc(n, a), from: () => { serveur.appels.push({ nom: 'FROM' }); throw new Error('lecture directe interdite'); } };
  vm.runInContext(src.vocab, ctx);
  vm.runInContext(src.module, ctx);
  vm.runInContext(scriptDe(src.page), ctx);
  const clic = (act, data) => { const b = { getAttribute: (k) => (k === 'data-act' ? act : (data || {})[k]) }; (ecoute.doc.click || []).forEach((f) => f({ target: { closest: () => b } })); };
  const saisie = (id, v) => (ecoute.doc.input || []).forEach((f) => f({ target: { id, value: v } }));
  return { ecoute, ctx, cc: ctx.__cc, serveur, get, clic, saisie, lecture, camera: () => camera, racine: () => els.ecran ? els.ecran.innerHTML : '', res: () => els.zoneResultat ? els.zoneResultat.innerHTML : '' };
}
const tick = () => new Promise((r) => setTimeout(r, 4)); // les temporisations de la page sont ramenées à 2 ms dans le faux contexte
const EMP = { id: 'emp-1', role: 'renfort', est_createur: false, site_id: 'site-fictif' };
const TOUR = '11111111-2222-4333-8444-555555555555';
async function demarre(src) { const m = monde(src); m.cc.etat({ employee: EMP, tournee: TOUR }); m.cc.ecranScan(); await tick(); return m; }
const appelsSignaler = (m) => m.serveur.appels.filter((a) => a.nom === 'controle_catalogue_signaler');
const sansTags = (h) => h.replace(/<[^>]*>/g, ' ');

// Une exception dans une promesse de la page (hors capture) est un échec de l'épreuve, pas un arrêt du banc.
let rejets = [];
process.on('unhandledRejection', (e) => { rejets.push(String(e && e.message || e)); });

// ---------- Épreuves ----------
async function epreuves(src) {
  rejets = [];
  const r = []; const ko = (m) => r.push(m);
  // 1. A : reconnu, aucune anomalie, aucun geste, le scan suivant repart seul.
  { const m = await demarre(src); const av = m.camera(); m.cc.reconnaitre(CODES.a, false); await tick(8);
    const s = appelsSignaler(m);
    if (s.length !== 1 || s[0].args.p_cas !== 'A' || s[0].args.p_cle_article !== 'gtin14:' + ('00' + CODES.a).slice(-14) || s[0].args.p_categorie_proposee !== null) ko('A : un seul signalement, cas A, clé gtin14, aucune proposition');
    const h = m.res();
    if (!/Reconnu/.test(h) || !/Aucune anomalie détectée/.test(h)) ko('A : l’écran doit dire « Reconnu » et « Aucune anomalie détectée »');
    if (/data-act|<button|<a /.test(h)) ko('A : aucun geste à faire (ni bouton ni lien) ; le scan suivant est immédiat');
    if (/certifi/i.test(sansTags(h))) ko('A : jamais « certifié »');
    if (m.camera() <= av) ko('A : la caméra doit repartir seule après la lecture');
    if (!/^1 référence lue$/.test(m.get('compteur').textContent)) ko('Compteur de tournée : « 1 référence lue » attendu après un scan (RPC controle_catalogue_tournee)');
  }
  // 2. C : sans catégorie, anomalie enregistrée, la tournée continue (scan suivant sans écran de plus).
  { const m = await demarre(src); m.cc.reconnaitre(CODES.c, false); await tick(8);
    const s = appelsSignaler(m)[0]; const h = m.res();
    if (!s || s.args.p_cas !== 'C' || s.args.p_categorie_import !== 'Non classé' || s.args.p_categorie_proposee !== null) ko('C : signalement cas C, catégorie de l’import « Non classé », sans proposition inventée');
    if (s.args.p_cas !== 'C' || !/Sans catégorie/.test(h) || !/Catégorie de l’import : Non classé/.test(sansTags(h).replace(/\s+/g, ' ')) || /proposée/.test(h)) ko('C : libellés (« Sans catégorie », catégorie de l’import), aucune proposition sans source');
  }
  // 3. C avec proposition du serveur ; B sans jamais de proposition ; « Non classé » n'est pas une catégorie réelle.
  { const m = await demarre(src); m.cc.reconnaitre(CODES.b, false); await tick();
    const s = appelsSignaler(m)[0]; const h = sansTags(m.res()).replace(/\s+/g, ' ');
    if (!s || s.args.p_cas !== 'C' || s.args.p_categorie_import !== 'Non classé' || s.args.p_categorie_proposee !== 'Catégorie exemple 1') ko('« Non classé » avec une proposition du serveur (même avec plusieurs catégories vues) : cas C, la catégorie proposée part');
    if (!/Sans catégorie/.test(h) || /Classement à vérifier/.test(h) || !/Catégorie de l’import : Non classé/.test(h) || !/Catégorie existante proposée Catégorie exemple 1/.test(h)) ko('C : « Sans catégorie », catégorie de l’import et catégorie existante proposée distinctes');
    const vide = await demarre(src); vide.cc.reconnaitre(CODES.g, false); await tick();
    const sv = appelsSignaler(vide)[0];
    if (!sv || sv.args.p_cas !== 'C' || sv.args.p_categorie_import !== null || sv.args.p_categorie_proposee !== 'Catégorie exemple 1' || !/Catégorie existante proposée/.test(vide.res())) ko('Catégorie de l’import vide avec une proposition du serveur : cas C avec proposition');
    const sans = await demarre(src); sans.cc.reconnaitre(CODES.f, false); await tick();
    const sf = appelsSignaler(sans)[0];
    if (!sf || sf.args.p_cas !== 'B' || sf.args.p_categorie_proposee !== null || /proposée/.test(sansTags(sans.res())) || !/Classement à vérifier/.test(sans.res()) || sf.args.p_motif !== 'Le même code porte plusieurs catégories dans les imports.') ko('B (catégorie réelle, autres catégories réelles vues) : « Classement à vérifier », aucune proposition, motif « Le même code porte plusieurs catégories dans les imports. »');
    const forc = await demarre(src); forc.serveur.catalogue[2].forcer = 'Catégorie exemple 1'; forc.cc.reconnaitre(CODES.f, false); await tick();
    if (appelsSignaler(forc)[0].args.p_cas !== 'B' || appelsSignaler(forc)[0].args.p_categorie_proposee !== null || /proposée/.test(sansTags(forc.res()))) ko('B : même si le serveur rendait une proposition, elle n’est ni montrée ni envoyée');
    const nc = await demarre(src); nc.serveur.catalogue[1].forcer = 'Non classé'; nc.cc.reconnaitre(CODES.b, false); await tick();
    if (appelsSignaler(nc)[0].args.p_categorie_proposee !== null) ko('Une proposition « Non classé » n’est jamais envoyée');
    const egal = await demarre(src); egal.serveur.catalogue[1].forcer = 'Non classé'; egal.serveur.catalogue[0].forcer = 'Catégorie exemple 1'; egal.cc.reconnaitre(CODES.a, false); await tick();
    if (appelsSignaler(egal)[0].args.p_cas !== 'A' || appelsSignaler(egal)[0].args.p_categorie_proposee !== null) ko('A : aucune proposition envoyée');
    const y = await demarre(src); y.cc.reconnaitre(CODES.y, false); await tick();
    if (appelsSignaler(y)[0].args.p_cas !== 'A') ko('« Non classé » vu pour un code qui a une catégorie réelle ne fait pas un B : cas A');
  }
  // 3 quater. Champ du code : vidé après chaque lecture (A, B, C, D, E, erreur, réseau), focus remis en mode douchette ; deux scans de suite donnent deux codes distincts.
  { const m = await demarre(src); m.clic('mode', { 'data-m': 'douchette' }); await tick();
    const champ = () => m.get('champEan');
    const scan = async (code) => { champ().value = champ().value + code; (m.ecoute.doc.keydown || []).forEach((f) => f({ target: champ(), key: 'Enter', preventDefault() {} })); await tick(); };
    for (const [nom, c, avant] of [['A', CODES.a], ['B', CODES.f], ['C', CODES.c], ['D', CODES.z], ['E', CODES.e]]) {
      const f0 = champ().focus.n || 0; await scan(c);
      if (champ().value !== '') ko('Champ du code non vidé après ' + nom + ' (douchette)');
      if ((champ().focus.n || 0) <= f0) ko('Focus non remis dans le champ après ' + nom + ' (douchette)');
      m.clic('suivant'); m.cc.ecranScan(); await tick(); m.clic('mode', { 'data-m': 'douchette' }); await tick();
    }
    const d = await demarre(src); d.clic('mode', { 'data-m': 'douchette' }); await tick();
    const ch = () => d.get('champEan'); const sc = async (code) => { ch().value += code; (d.ecoute.doc.keydown || []).forEach((f) => f({ target: ch(), key: 'Enter', preventDefault() {} })); await tick(); };
    await sc(CODES.a); await sc(CODES.c);
    const cles = appelsSignaler(d).map((x) => x.args.p_cle_article);
    if (cles.length !== 2 || cles[0] === cles[1] || cles[1] !== 'gtin14:' + ('00' + CODES.c).slice(-14)) ko('Deux scans douchette à la suite : deux codes distincts, le second sans reste du premier');
    const e = await demarre(src); e.clic('mode', { 'data-m': 'douchette' }); await tick(); e.serveur.reseau = true;
    e.get('champEan').value = CODES.a; (e.ecoute.doc.keydown || []).forEach((f) => f({ target: e.get('champEan'), key: 'Enter', preventDefault() {} })); await tick();
    if (e.get('champEan').value !== '' || !(e.get('champEan').focus.n > 0)) ko('Champ vidé et focus remis aussi après une erreur réseau');
  }
  // 3 bis. Codes secondaires : un code rattaché est reconnu (catégorie de l'article principal), jamais D ; la clé est celle de l'article.
  for (const sans of [false, true]) {
    const m = await demarre(src); m.serveur.sansRattachement = sans; m.cc.reconnaitre(CODES.h, false); await tick(8);
    const sg = appelsSignaler(m)[0]; const h = sansTags(m.res());
    if (!sg || sg.args.p_cas !== 'A' || sg.args.p_categorie_import !== 'Catégorie exemple 1' || sg.args.p_designation !== 'Produit exemple A') ko('Code rattaché (' + (sans ? 'sans' : 'avec') + ' par_rattachement) : reconnu, cas A, catégorie et désignation de l’article principal, jamais D');
    if (!sg || sg.args.p_cle_article !== 'gtin14:' + ('00' + CODES.a).slice(-14)) ko('Code rattaché : la clé envoyée est celle de l’article principal, pas du code scanné');
    if (sg && sg.args.p_code_lu !== CODES.h) ko('Code rattaché : le code lu reste celui qui a été scanné');
    if (/Non identifié/.test(h) || /data-act/.test(m.res())) ko('Code rattaché : aucune anomalie, aucun geste');
    if (!sans && !/Code rattaché à cet article/.test(h)) ko('Code rattaché : la ligne discrète « Code rattaché à cet article » est attendue');
    if (sans && /Code rattaché/.test(h)) ko('Sans par_rattachement : aucune mention de rattachement');
    await tick(5); m.cc.reconnaitre(CODES.a, false); await tick(8);
    if (!/Déjà signalé dans cette tournée/.test(m.res())) ko('Un article remonté sous deux codes dans la même tournée : « Déjà signalé dans cette tournée »');
    if (appelsSignaler(m).some((x) => x.args.p_cas === 'D')) ko('Un code rattaché n’est jamais signalé en D');
  }
  { const m = await demarre(src); m.cc.reconnaitre(CODES.z, false); await tick(8);
    if (appelsSignaler(m).length !== 0 || !/Non identifié/.test(m.res())) ko('Un code non rattaché et inconnu reste D');
  }
  // 3 ter. « Même produit que cet article ? » : geste humain, appel existant de Dates courtes, un essai par code et par tournée.
  const ratts = (m) => m.serveur.appels.filter((a) => a.nom === 'dates_courtes_poser_correspondance');
  const versD = async (m) => { m.cc.reconnaitre(CODES.z, false); await tick(8); m.saisie('champDesig', 'Produit exemple A'); await tick(25); };
  { const m = await demarre(src); m.serveur.gestion = true; await versD(m);
    if (ratts(m).length !== 0) ko('Rattachement : aucun appel sans geste (ni à la lecture, ni à la recherche, ni à la sélection par défaut)');
    if (!/Même produit que cet article \?/.test(m.get('correspondances').innerHTML)) ko('Cas D : bouton « Même produit que cet article ? » attendu quand le code et l’article ont un EAN');
    m.clic('meme-produit', { 'data-i': '0' }); await tick(12);
    const rt = ratts(m); const sg = appelsSignaler(m);
    if (rt.length !== 1 || rt[0].args.p_type !== 'ean' || rt[0].args.p_ancienne !== CODES.z || rt[0].args.p_nouvelle !== CODES.a) ko('Rattachement : un appel, type ean, ancienne = code lu, nouvelle = ean de l’article choisi');
    if (sg.length !== 1 || sg[0].args.p_cas !== 'A' || sg.some((x) => x.args.p_cas === 'D') || sg[0].args.p_cle_article !== 'gtin14:' + ('00' + CODES.a).slice(-14)) ko('Après rattachement : relu par identifier, retraité en A, aucune anomalie D, clé de l’article principal');
    if (!/Code rattaché à cet article/.test(sansTags(m.res()))) ko('Après rattachement : « Code rattaché à cet article »');
    m.cc.reconnaitre(CODES.z, false); await tick(8);
    if (appelsSignaler(m).slice(-1)[0].args.p_cas !== 'A') ko('Le code rattaché pendant la tournée est ensuite reconnu au scan suivant');
  }
  { const m = await demarre(src); await versD(m); m.clic('meme-produit', { 'data-i': '0' }); await tick(12);
    const sg = appelsSignaler(m);
    if (ratts(m).length !== 1 || sg.length !== 1 || sg[0].args.p_cas !== 'D' || !/^Rapprochement proposé : Produit exemple A/.test(sg[0].args.p_motif || '')) ko('Renfort sans droit : un seul essai refusé par le serveur, repli en anomalie D avec l’article proposé dans le motif');
    if (!/Seul un manager ou le gérant peut rattacher ce code/.test(m.racine())) ko('Renfort sans droit : message « Seul un manager ou le gérant peut rattacher ce code » et retour au scan');
    if (m.serveur.ratt.length !== 0) ko('Renfort sans droit : aucun rattachement posé');
    await versD(m);
    if (/Même produit que cet article/.test(m.get('correspondances').innerHTML)) ko('Un seul essai de rattachement par code et par tournée : le bouton ne revient pas');
    m.clic('rapprocher', { 'data-i': '0' }); await tick(12);
    if (ratts(m).length !== 1) ko('Un seul essai : aucun second appel de rattachement');
  }
  { const m = await demarre(src); m.serveur.gestion = true; m.serveur.ratt.push({ anc: CODES.z, nouv: CODES.a }); m.cc.reconnaitre(CODES.z, false); await tick(8);
    if (!/Reconnu/.test(m.res()) || appelsSignaler(m)[0].args.p_cas !== 'A') ko('Code déjà rattaché : reconnu en A au scan');
    const n = await demarre(src); n.serveur.gestion = true; n.serveur.rattErr = 'deja_rattache'; await versD(n); n.clic('meme-produit', { 'data-i': '0' }); await tick(12);
    if (ratts(n).length !== 1 || appelsSignaler(n).some((x) => x.args.p_cas === 'D')) ko('deja_rattache : aucune anomalie D (relecture seulement)');
    const k = await demarre(src); k.serveur.gestion = true; k.serveur.rattErr = 'cle_invalide'; await versD(k); k.clic('meme-produit', { 'data-i': '0' }); await tick(12);
    if (appelsSignaler(k).length !== 0 || !/ne peut pas être rattaché/.test(k.res())) ko('cle_invalide : message lisible, aucune anomalie enregistrée sans geste');
    if (/data-act="meme-produit"/.test(k.res())) ko('cle_invalide : plus de second essai, repli sur « Proposer ce rapprochement »');
  }
  // 4. D : aucun signalement avant le geste ; le geste enregistre et revient au scan ; aucune fiche créée.
  { const m = await demarre(src); m.cc.reconnaitre(CODES.d, false); await tick(8);
    if (appelsSignaler(m).length !== 0) ko('D : rien n’est enregistré avant le geste de la personne');
    const h = sansTags(m.res()); if (!/Non identifié/.test(h) || !/Code absent du catalogue\. C’est peut-être un autre code d’un article existant\./.test(h) || !/Signaler comme non identifié/.test(m.res())) ko('D : « Non identifié », « Code absent du catalogue… », bouton « Signaler comme non identifié »');
    if (/\d+\s?%|similarit|score/i.test(h)) ko('D : aucune note de ressemblance');
    m.clic('non-identifie'); await tick(8);
    const s = appelsSignaler(m); if (s.length !== 1 || s[0].args.p_cas !== 'D' || s[0].args.p_categorie_proposee !== null || s[0].args.p_cle_article !== 'gtin14:' + ('00' + CODES.d).slice(-14)) ko('D : un signalement cas D après le geste, sans proposition de catégorie');
    if (!/Enregistré pour validation/.test(m.racine())) ko('D : retour au scan avec confirmation après le geste');
  }
  // 5. D avec désignation saisie et rapprochement PROPOSÉ : le texte garde le candidat, rien d'autre n'est écrit.
  { const m = await demarre(src); m.cc.reconnaitre(CODES.d, false); await tick(8);
    m.saisie('champDesig', 'cola'); await tick(25);
    if (!/Produit cola citron/.test(m.get('correspondances').innerHTML)) ko('D : la désignation saisie doit donner des correspondances potentielles');
    m.clic('rapprocher', { 'data-i': '1' }); await tick(8);
    const s = appelsSignaler(m)[0];
    if (!s || s.args.p_cas !== 'D' || s.args.p_designation !== 'cola' || !/^Rapprochement proposé : Produit cola/.test(s.args.p_motif || '')) ko('D : « Proposer ce rapprochement » enregistre la désignation saisie et le candidat dans le motif');
    if (m.serveur.appels.some((a) => a.nom === 'FROM' || (!['controle_catalogue_identifier', 'controle_catalogue_signaler', 'controle_catalogue_tournee', 'dates_courtes_poser_correspondance'].includes(a.nom)))) ko('Aucune écriture hors des RPC du contrat (ni lecture directe de table)');
  }
  // 5 bis. D avec suggestions par préfixe fabricant : codes FICTIFS d'un même fabricant fictif (préfixe 9990123), un seul au catalogue.
  { const F = gen('999012300011'), CINQ = gen('999012300099'), DEUX = gen('999012300028'), TROIS = gen('999012300411'), QUATRE = gen('999012310001'), SIX = gen('999012400035'), AUTRE = gen('888456700011');
    const garnir = (m) => m.serveur.catalogue.push(
      { code: DEUX, libelle: 'Parfum exemple deux', imp: 'Catégorie exemple 4', vues: ['Catégorie exemple 4'] },
      { code: CINQ, libelle: 'Parfum exemple cinq', imp: 'Catégorie exemple 5', vues: ['Catégorie exemple 5'] },
      { code: TROIS, libelle: 'Parfum exemple trois', imp: 'Catégorie exemple 4', vues: ['Catégorie exemple 4'] },
      { code: QUATRE, libelle: 'Parfum exemple quatre', imp: 'Catégorie exemple 4', vues: ['Catégorie exemple 4'] },
      { code: SIX, libelle: 'Parfum exemple six', imp: 'Catégorie exemple 4', vues: ['Catégorie exemple 4'] },
      { code: AUTRE, libelle: 'Produit autre fabricant', imp: 'Catégorie exemple 4', vues: ['Catégorie exemple 4'] });
    const m = await demarre(src); garnir(m); m.cc.reconnaitre(F, false); await tick(8);
    const liste = m.res(); const h = sansTags(m.res()).replace(/\s+/g, ' ');
    const ordre = ['Parfum exemple cinq', 'Parfum exemple deux', 'Parfum exemple trois', 'Parfum exemple quatre'].map((t) => liste.indexOf(t));
    if (ordre.some((i) => i < 0) || ordre.some((i, k) => k && i < ordre[k - 1])) ko('D : les articles du même fabricant sont proposés par préfixe commun décroissant, puis par libellé (cinq, deux, trois, quatre)');
    if (/Parfum exemple six|Produit autre fabricant/.test(liste)) ko('D : un article qui ne partage pas 7 chiffres du préfixe n’est pas proposé');
    if (!/Catégorie exemple 5/.test(liste) || !/Catégorie exemple 4/.test(liste)) ko('D : la catégorie de chaque suggestion est affichée');
    if (!/Articles du même fabricant/.test(h) || /Correspondances potentielles/.test(h)) ko('D : la liste est titrée « Articles du même fabricant » tant que la personne n’a rien saisi');
    if (!/Code absent du catalogue\. C’est peut-être un autre code d’un article existant\./.test(h)) ko('D : libellé « Code absent du catalogue… » avec les suggestions');
    if (appelsSignaler(m).length !== 0 || m.serveur.appels.some((a) => a.nom === 'dates_courtes_poser_correspondance')) ko('D : aucune écriture avant le geste « Même produit que cet article ? »');
    if (!/data-act="meme-produit"[^>]*data-i="0"/.test(liste) || !/Même produit que cet article \?/.test(liste)) ko('D : chaque suggestion ouvre « Même produit que cet article ? »');
    // La personne saisit un nom : la recherche par nom remplace les suggestions ; elle l'efface : les suggestions reviennent.
    m.saisie('champDesig', 'cola'); await tick(25);
    if (/Parfum exemple cinq/.test(m.get('correspondances').innerHTML) || !/Produit cola citron/.test(m.get('correspondances').innerHTML)) ko('D : une désignation saisie donne la recherche par nom, plus les suggestions');
    if (m.get('titreCorrespondances').textContent !== 'Correspondances potentielles') ko('D : la recherche par nom reprend son titre « Correspondances potentielles »');
    m.saisie('champDesig', ''); await tick(25);
    if (!/Parfum exemple cinq/.test(m.get('correspondances').innerHTML) || m.get('titreCorrespondances').textContent !== 'Articles du même fabricant') ko('D : champ de désignation vidé : les suggestions et leur titre reviennent');
    // Le geste : seule l'écriture existante de Dates courtes, sens ancien code -> article choisi.
    const g = await demarre(src); garnir(g); g.serveur.gestion = true; g.cc.reconnaitre(F, false); await tick(8);
    g.clic('meme-produit', { 'data-i': '0' }); await tick(12);
    const r = g.serveur.appels.filter((a) => a.nom === 'dates_courtes_poser_correspondance');
    if (r.length !== 1 || r[0].args.p_type !== 'ean' || r[0].args.p_ancienne !== F || r[0].args.p_nouvelle !== CINQ) ko('D : « Même produit que cet article ? » pose le rattachement existant (ancien code lu, EAN de l’article choisi), une seule fois');
    if (g.serveur.appels.some((a) => a.nom === 'FROM' || !['controle_catalogue_identifier', 'controle_catalogue_signaler', 'controle_catalogue_tournee', 'dates_courtes_poser_correspondance'].includes(a.nom))) ko('D : aucune autre écriture que le rattachement existant');
    // Autre fabricant : aucune suggestion, la recherche par nom reste telle quelle.
    const a = await demarre(src); garnir(a); a.cc.reconnaitre(gen('777000100011'), false); await tick(8);
    if (/Articles du même fabricant|data-act="meme-produit"|data-act="rapprocher"/.test(a.res()) || a.get('correspondances').innerHTML !== '') ko('D : un code d’un autre fabricant ne donne aucune suggestion');
    a.saisie('champDesig', 'cola'); await tick(25);
    if (!/Produit cola citron/.test(a.get('correspondances').innerHTML)) ko('D : sans suggestion, la recherche par nom fonctionne comme avant');
    // EAN-8 : aucun préfixe.
    const e8 = await demarre(src); garnir(e8); e8.serveur.catalogue.push({ code: gen('9990123'), libelle: 'Article exemple huit', imp: 'Catégorie exemple 4', vues: ['Catégorie exemple 4'] });
    e8.cc.reconnaitre(gen('9990124'), false); await tick(8);
    if (!/Non identifié/.test(sansTags(e8.res())) || /Articles du même fabricant|Article exemple huit|Parfum exemple/.test(e8.res())) ko('D : un code EAN-8 ne donne aucune suggestion');
    // Fonction d'avant la migration : la clé suggestions est absente, la page retombe sur la recherche par nom, sans erreur.
    const v = await demarre(src); garnir(v); v.serveur.ancienneFonction = true; v.cc.reconnaitre(F, false); await tick(8);
    if (!/Non identifié/.test(sansTags(v.res())) || /Articles du même fabricant|Parfum exemple|Erreur|erreur/.test(v.res()) || v.get('correspondances').innerHTML !== '') ko('D : fonction d’avant la migration : aucune suggestion, aucune erreur, la page reste en D');
    v.saisie('champDesig', 'cola'); await tick(25);
    if (!/Produit cola citron/.test(v.get('correspondances').innerHTML)) ko('D : fonction d’avant la migration : la recherche par nom fonctionne');
    if (rejets.length) ko('D : aucune exception non rattrapée avec ou sans la clé suggestions');
  }
  // 6. E : plusieurs articles pour le même code, aucun choix automatique, soumis à validation sur geste.
  { const m = await demarre(src); m.cc.reconnaitre(CODES.e, false); await tick(8);
    if (appelsSignaler(m).length !== 0) ko('E : rien n’est enregistré ni choisi avant le geste');
    const h = sansTags(m.res()); if (!/Plusieurs correspondances/.test(h) || !/Article exemple E1/.test(h) || !/Article exemple E2/.test(h) || !/Soumettre à validation/.test(m.res())) ko('E : ambiguïté nommée, candidates, « Soumettre à validation »');
    m.clic('valider-e'); await tick(8);
    const s = appelsSignaler(m)[0]; if (!s || s.args.p_cas !== 'E' || s.args.p_categorie_proposee !== null || s.args.p_designation !== null || !/Article exemple E1, Article exemple E2/.test(s.args.p_motif)) ko('E : signalement cas E, aucune désignation ni proposition choisie, candidates dans le motif');
  }
  // 7. Déjà signalé : dans la tournée, puis par une autre tournée.
  { const m = await demarre(src); m.cc.reconnaitre(CODES.c, false); await tick(8); m.cc.reconnaitre(CODES.c, false); await tick(8);
    if (!/Déjà signalé dans cette tournée/.test(m.res())) ko('Variante « Déjà signalé dans cette tournée » absente au second scan');
    const a = await demarre(src); a.serveur.obs = {}; a.cc.reconnaitre(CODES.c, false); await tick(8);
    a.cc.etat({ tournee: '99999999-2222-4333-8444-555555555555' }); a.cc.reconnaitre(CODES.c, false); await tick(8);
    if (!/Déjà signalé \(statut : Détecté\)/.test(a.res())) ko('Variante « Déjà signalé (statut : Détecté) » absente quand une autre tournée l’a déjà signalé');
  }
  // 8. Droit : la RPC tranche, le message du serveur est lisible, aucun test de rôle dans la page.
  { const m = monde(src); m.serveur.droit = false; m.cc.etat({ employee: EMP }); m.cc.init(); await tick(8);
    const h = m.racine(); if (!/Prenez votre poste de renfort pour scanner/.test(h) || !/réservé au renfort du jour et au bureau/.test(h) || /Scanner un produit/.test(h)) ko('Droit refusé : phrase de NEXUS + message du serveur, pas de bouton Scanner');
    const o = monde(src); o.cc.etat({ employee: EMP }); o.cc.init(); await tick(8);
    if (!/Scanner un produit/.test(o.racine())) ko('Entrée : « Scanner un produit » quand le droit est accordé');
    const p = await demarre(src); p.serveur.droit = false; p.cc.reconnaitre(CODES.a, false); await tick(8);
    if (!/réservée au renfort du jour et au bureau/.test(p.res()) || !/Prenez votre poste de renfort pour scanner/.test(p.res())) ko('Refus au signalement : message du serveur lisible');
  }
  // 9. Réseau coupé : rien n'est dit enregistré, un message honnête, pas de plantage.
  { const m = await demarre(src); m.serveur.reseau = true; m.cc.reconnaitre(CODES.a, false); await tick(8);
    if (!/Rien n’a été enregistré/.test(m.res()) && !/Rien n’a été enregistré/.test(m.racine())) ko('Réseau coupé : dire que rien n’a été enregistré');
  }
  // 9 bis. Bilan : les compteurs du serveur (controle_catalogue_tournee), jamais un compte local ; « N références lues ».
  { const b = await demarre(src); b.serveur.obsForce = 5; b.cc.reconnaitre(CODES.a, false); await tick(8);
    if (!/^5 références lues$/.test(b.get('compteur').textContent)) ko('Barre : le compteur est celui du serveur (« 5 références lues »)');
    const m = await demarre(src); m.cc.reconnaitre(CODES.a, false); await tick(8); m.serveur.obsForce = 7; m.clic('fin'); await tick(8);
    const h = sansTags(m.racine()).replace(/\s+/g, ' ');
    if (!/7 références lues/.test(h) || /produits? lus?/.test(h)) ko('Bilan : « 7 références lues » (compteur du serveur), jamais « produits lus »');
    if (!m.serveur.appels.some((a) => a.nom === 'controle_catalogue_tournee')) ko('Bilan : lu par controle_catalogue_tournee');
    const u = await demarre(src); u.cc.reconnaitre(CODES.a, false); await tick(8); u.serveur.obsForce = 1; u.clic('fin'); await tick(8);
    if (!/1 référence lue/.test(sansTags(u.racine()))) ko('Bilan : « 1 référence lue » au singulier');
  }
  // 9 ter. Jamais « enregistré » avant la réponse OK du serveur : une panne du seul signalement (B, C, D, E) dit que ce n'est PAS enregistré et ne montre aucune note « enregistrée ».
  for (const [nom, code] of [['B', CODES.f], ['C', CODES.c]]) {
    const m = await demarre(src); m.serveur.reseauSignaler = true; m.cc.reconnaitre(code, false); await tick(8);
    const h = sansTags(m.res() + m.racine()).replace(/\s+/g, ' ');
    if (!/Rien n’a été enregistré/.test(h) || /Anomalie enregistrée/.test(h)) ko(nom + ' : signalement perdu par le réseau : « Rien n’a été enregistré », jamais « Anomalie enregistrée »');
    m.serveur.reseauSignaler = false; m.clic('reprendre-signal'); await tick(8);
    if (!/Anomalie enregistrée/.test(sansTags(m.res()))) ko(nom + ' : après la réponse OK du serveur, la note « Anomalie enregistrée » apparaît');
  }
  { const m = await demarre(src); m.serveur.gestion = true; await versD(m); m.serveur.reseauSignaler = true; m.clic('non-identifie'); await tick(8);
    const h = sansTags(m.res() + m.racine());
    if (!/Rien n’a été enregistré/.test(h) || /Enregistré pour validation/.test(h)) ko('D : signalement perdu par le réseau : « Rien n’a été enregistré », jamais « Enregistré pour validation »');
  }
  // 10. Le serveur refuserait une clé ou un paramètre mal formés : le module envoie exactement le contrat.
  { const m = monde(src); const C = m.ctx.NexusControleCatalogue;
    const base = { site: 'site-fictif', tournee: TOUR, cas: 'D', cle: 'gtin14:00005449000009', codeLu: '1', designation: 'x', categorieImport: 'Cat', categorieProposee: 'Autre', motif: 'm' };
    const res = await C.signaler((n, a) => m.serveur.rpc(n, a), base);
    if (!res.ok || m.serveur.appels.filter((a) => a.nom === 'controle_catalogue_signaler')[0].args.p_categorie_proposee !== null) ko('Un cas D n’envoie jamais de catégorie proposée');
    const x = await C.signaler((n, a) => m.serveur.rpc(n, a), Object.assign({}, base, { cas: 'C', categorieImport: 'Cat', categorieProposee: 'Cat' }));
    if (x.ok || x.code !== 'valeur_invalide') ko('Une proposition égale à la catégorie de l’import est refusée par le serveur et l’erreur est rendue');
    const court = await C.chercherProduits((n, a) => m.serveur.rpc(n, a), 'site-fictif', 'a', 20);
    if (court.ok || court.code !== 'valeur_invalide') ko('Une requête d’un caractère est refusée par le serveur (valeur_invalide) et l’erreur est rendue');
    const long = await C.chercherProduits((n, a) => m.serveur.rpc(n, a), 'site-fictif', 'x'.repeat(200), 20);
    if (!long.ok) ko('Une désignation trop longue est coupée à 80 caractères avant l’appel');
    const cle = C.cleArticle(m.lecture.gtin14, 'ABC-1', 'Nom'); if (cle !== 'code:ABC-1') ko('Clé « code: » pour un code non EAN');
    if (C.cleArticle(m.lecture.gtin14, null, 'Un Nom Éé') !== 'nom:un nom ee') ko('Clé « nom: » normalisée sans code');
  }
  // 11. Règles de source.
  const code = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\w])\/\/[^\n]*/g, '$1');
  const pageJs = code(scriptDe(src.page)), modJs = code(src.module), vocJs = code(src.vocab);
  const tout = pageJs + '\n' + modJs + '\n' + vocJs;
  if (/\.from\(|\.insert\(|\.upsert\(|\.update\(|\.delete\(|onConflict/.test(pageJs + modJs)) ko('Source : aucune lecture ni écriture directe de table, aucun upsert ni onConflict');
  { const noms = new Set([...(pageJs + modJs).matchAll(/controle_catalogue_[a-z_]+|dates_courtes_[a-z_]+/g)].map((x) => x[0]));
    const permis = new Set(['controle_catalogue_signaler', 'controle_catalogue_tournee', 'controle_catalogue_identifier', 'dates_courtes_poser_correspondance']);
    for (const n of noms) if (!permis.has(n)) ko('Source : RPC hors liste permise : ' + n); }
  if (!/NexusLectureCode/.test(src.page) || !/nexus-lecture-code\.js/.test(src.page) || !/NexusLectureCode\.creer\(/.test(src.page) && !/L\.creer\(/.test(src.page)) ko('Source : la page doit réutiliser NexusLectureCode (pas de nouveau lecteur)');
  if (/BarcodeDetector|BrowserMultiFormatReader|getUserMedia|jsqr|qrcode/i.test(tout)) ko('Source : aucun second lecteur (BarcodeDetector, ZXing, getUserMedia, QR) hors nexus-lecture-code.js');
  if (/corrig[ée]e?s? dans Decenium|appliqu[ée]e? dans Decenium|certifi/i.test(tout.replace(/jamais « certifié »/g, ''))) ko('Source : aucun libellé « corrigé dans Decenium » ni certification');
  if (/employee\.role|role_reel|est_createur/.test(pageJs)) ko('Source : la page ne décide pas l’accès par le rôle de la fiche (la RPC tranche)');
  if (/type="number"|inputmode="decimal"|id="champ(Qte|Quantite)|stock théorique/i.test(src.page + src.vocab)) ko('Source : aucune saisie de quantité, aucun stock théorique (cas F hors lot)');
  { const cas = [...src.vocab.matchAll(/^\s{6}([A-Z]): \{/gm)].map((x) => x[1]).join('');
    if (cas !== 'ABCDE') ko('Vocabulaire : cas A à E seulement (F et G sont hors lot 1), trouvé « ' + cas + ' »');
    if (/cas:\s*'[FG]'|cas === '[FG]'|'F'|'G'/.test(src.module + src.page)) ko('Source : aucun traitement des cas F et G'); }
  if (/#[0-9A-Fa-f]{3,8}\b|rgba?\(|hsla?\(/.test(src.page.replace(/<meta name="theme-color"[^>]*>/, '').replace(/:root\{[^}]*\}/g, '').replace(/:root\[data-theme="jour"\]\{[^}]*\}/g, ''))) ko('Charte : aucune couleur codée en dur hors jetons');
  if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(tout)) ko('Charte : aucun emoji');
  if (/—|–/.test(src.vocab)) ko('Langue : aucun tiret long dans les libellés');
  if (/Contr[ôo]le-Catalogue|controle-catalogue/i.test(src.navigation + src.recherche)) ko('Lot 1 : aucune entrée de menu ni de recherche (nexus-navigation.js, nexus-recherche.js)');
  if ((pageJs.match(/C\.rattacher\(/g) || []).length !== 1 || !/function memeProduit\(p\)\{[^]*?C\.rattacher\(/.test(pageJs) || !/act==='meme-produit'/.test(pageJs)) ko('Rattachement : un seul appel C.rattacher, dans memeProduit, déclenché par le geste meme-produit');
  if (/seul le gérant|la gestion/i.test(src.page + src.vocab) || !/tant qu’un manager ou le gérant ne l’a pas confirmé\. Aucune fiche n’est créée\./.test(src.vocab)) ko('Libellé du cas D : « tant qu’un manager ou le gérant ne l’a pas confirmé » (les rôles sont nommés, jamais « la gestion »)');
  // 12. Entrée dans Produits : un seul bloc CC-3, un lien réel.
  { const n = (src.produits.match(/CC-3 : entrée du Contrôle catalogue/g) || []).length;
    if (n !== 1 || (src.produits.match(/\$\{controleCatalogue\}/g) || []).length !== 1 || !/href="NEXUS-Controle-Catalogue-v1\.html" data-controle-catalogue="1"/.test(src.produits) || !/\$\{optima\}\$\{b\('promo'\)\}\$\{b\('scanner'\)\}\$\{controleCatalogue\}/.test(src.produits)) ko('Produits : un seul bloc CC-3, tuile vers NEXUS-Controle-Catalogue-v1.html, après les tuiles existantes'); }
  // 13. Version des scripts et du bandeau.
  if (!/nexus-controle-catalogue\.js\?v=/.test(src.page) || !/nexus-vocabulaire-controle-catalogue\.js\?v=/.test(src.page)) ko('Source : ?v= sur les scripts du Contrôle catalogue');
  if (!/assets\/controle\/controle-banniere-nuit-800\.webp/.test(src.page) || !/assets\/controle\/controle-banniere-jour-800\.webp/.test(src.page)) ko('Bandeau Contrôle Jour et Nuit dans l’en-tête');
  await tick(10);
  if (rejets.length) ko('Exception non rattrapée dans la page ou le module : ' + rejets[0]);
  return r;
}

// ---------- Mutants ----------
function muter(cle, de, vers) { return (src) => { if (!src[cle].includes(de)) throw new Error('mutant inapplicable : ' + de.slice(0, 50)); return Object.assign({}, src, { [cle]: src[cle].split(de).join(vers) }); }; }
const MUTANTS = [
  ['A demande un geste', muter('page', "h+=carte('ok',{cas:'A',libelle:V.cas.A.etiquette},'<p class=\"txt\"", "h+='<button type=\"button\" data-act=\"suivant\">OK</button>'+carte('ok',{cas:'A',libelle:V.cas.A.etiquette},'<p class=\"txt\"")],
  ['A : la caméra ne repart pas', muter('page', 'afficher();rafraichirCompteur();relancer(2500);', 'afficher();rafraichirCompteur();')],
  ['A écrit une anomalie (cas B)', muter('module', "return { cas: 'A', article: a };", "return { cas: 'B', article: a };")],
  ['F ajouté au vocabulaire', muter('vocab', '      B: {\n        etiquette: \'Classement à vérifier\',', '      F: { etiquette: \'À contrôler\' },\n      B: {\n        etiquette: \'Classement à vérifier\',')],
  ['G traité dans le module', muter('module', 'function estNonClasse', "function codeG(){return 'G';}\n  function estNonClasse")],
  ['écriture directe products', muter('page', 'function rpc(nom,args){', "function rpc(nom,args){nexusClient.from('products').insert({});")],
  ['upsert dans le module', muter('module', 'function appeler(rpc, nom, args) {', 'function appeler(rpc, nom, args) { rpc.upsert && rpc.upsert({}, { onConflict: "x" });')],
  ['RPC hors liste', muter('module', "tournee: 'controle_catalogue_tournee',", "tournee: 'controle_catalogue_tournee', lister: 'controle_catalogue_lister',")],
  ['NexusLectureCode retiré', muter('page', 'lecture=L.creer(', 'lecture=creerAutre(')],
  ['second BarcodeDetector', muter('page', 'function enScan(on){', "function enScan(on){ if(false) new BarcodeDetector({}); ")],
  ['proposition sans fiabilité (égale à l’import)', muter('module', 'return p && norm(p) !== norm(a.categorie_import) && !estNonClasse(p) ? p : null;', 'return p || null;')],
  ['proposition inventée à partir de l’import (ancienne forme)', muter('module', 'return p && norm(p) !== norm(a.categorie_import) && !estNonClasse(p) ? p : null;', 'return p || a.categorie_import || null;')],
  ['proposition montrée sans source', muter('page', "(c.proposee?'<div class=\"art\" style=\"margin-top:8px\"><span class=\"mid\">'+esc(V.cas.C.propositionLibelle)", "(true?'<div class=\"art\" style=\"margin-top:8px\"><span class=\"mid\">'+esc(V.cas.C.propositionLibelle)")],
  ['catégorie de l’import et proposée confondues', muter('vocab', "importLibelle: 'Catégorie de l’import',\n        propositionLibelle: 'Catégorie existante proposée',", "importLibelle: 'Catégorie existante proposée',\n        propositionLibelle: 'Catégorie existante proposée',")],
  ['« corrigé dans Decenium »', muter('vocab', "note: 'Anomalie enregistrée, la tournée continue.',\n      },\n      C:", "note: 'Anomalie enregistrée, corrigé dans Decenium.',\n      },\n      C:")],
  ['D enregistré sans geste', muter('page', "if(d.cas==='D'||d.cas==='E'){lecture.arreter();afficher();return;}", 'if(false){return;}')],
  ['E choisit seul', muter('module', 'if (articles.length > 1) return', 'if (articles.length > 5) return')],
  ['déjà signalé retiré', muter('page', "if(s.variante==='deja_dans_tournee') return", "if(false) return")],
  ['déjà signalé par une autre tournée retiré', muter('page', "if(s.variante==='deja_signalee') return", "if(false) return")],
  ['message du serveur masqué', muter('page', "(e.texte?'<span class=\"serveur\">'+esc(e.texte)+'</span>':'')", "''")],
  ['accès décidé par le rôle', muter('page', 'function init(){\n  titres();', "function init(){\n  if(employee.role==='caissier'){racine.innerHTML='';return;}\n  titres();")],
  ['compteur de tournée supprimé', muter('page', "if(r.ok&&r.data&&typeof r.data.observations==='number'&&el) el.textContent=V.scan.lus(r.data.observations);", '')],
  ['clé d’article mal formée', muter('module', "return 'gtin14:' + g;", "return 'gtin:' + g;")],
  ['paramètre renommé', muter('module', 'p_cle_article: p.cle,', 'p_cle: p.cle,')],
  ['proposition envoyée pour D', muter('module', "p.cas === 'C' ? borne(p.categorieProposee, 80) : null", 'borne(p.categorieProposee, 80)')],
  ['proposition en B (classer, envoi et écran)', (src) => muter('page', "if(c.cas==='B') p.motif=V.cas.B.motif;", "if(c.cas==='B') p.motif=V.cas.B.motif;")(muter('module', "p.cas === 'C' ? borne(p.categorieProposee, 80) : null", "(p.cas === 'B' || p.cas === 'C') ? borne(p.categorieProposee, 80) : null")(muter('module', "if (autres.length) return { cas: 'B', article: a, proposee: null };", "if (autres.length) return { cas: 'B', article: a, proposee: propositionFiable(a) };")(src)))],
  ['« Non classé » avec proposition en B', muter('module', "if (estNonClasse(a.categorie_import)) return { cas: 'C', article: a, proposee: propositionFiable(a) };", "if (estNonClasse(a.categorie_import)) return propositionFiable(a) ? { cas: 'B', article: a, proposee: propositionFiable(a) } : { cas: 'C', article: a, proposee: null };")],
  ['« Non classé » compté comme catégorie réelle', muter('module', '&& !estNonClasse(c) && norm(c)', '&& norm(c)')],
  ['motif de B manquant', muter('page', "if(c.cas==='B') p.motif=V.cas.B.motif;", '')],
  ['champ du code jamais vidé', muter('page', 'function reconnaitre(texte,camera){\n  if(camera&&(!lecture.actif()||lecture.bloque())) return;\n  viderChamp();', 'function reconnaitre(texte,camera){\n  if(camera&&(!lecture.actif()||lecture.bloque())) return;')],
  ['champ vidé seulement après A, B, C (pas D, E ni erreur)', (src) => muter('page', 'afficher();rafraichirCompteur();relancer(2500);', 'afficher();rafraichirCompteur();viderChamp();relancer(2500);')(muter('page', 'function reconnaitre(texte,camera){\n  if(camera&&(!lecture.actif()||lecture.bloque())) return;\n  viderChamp();', 'function reconnaitre(texte,camera){\n  if(camera&&(!lecture.actif()||lecture.bloque())) return;')(src))],
  ['focus non remis en douchette', muter('page', "if(modeSaisie()==='douchette'&&c.focus) c.focus();", '')],
  ['libellé « seul le gérant »', muter('vocab', 'tant qu’un manager ou le gérant ne l’a pas confirmé', 'tant que le seul gérant ne l’a pas confirmé')],
  ['libellé « la gestion » (repli)', muter('vocab', 'Seul un manager ou le gérant peut rattacher', 'Seule la gestion peut rattacher')],
  ['bilan : compte local au lieu du serveur', muter('page', 'V.recap.lus(d.observations||0)', 'V.recap.lus(1)')],
  ['barre : compte local au lieu du serveur', muter('page', 'V.scan.lus(r.data.observations)', 'V.scan.lus(1)')],
  ['bilan : « produits lus »', muter('vocab', "lus: function (n) { return n + ' référence' + (n > 1 ? 's' : '') + ' lue' + (n > 1 ? 's' : ''); },\n      anomalies", "lus: function (n) { return n + ' produit' + (n > 1 ? 's' : '') + ' lu' + (n > 1 ? 's' : ''); },\n      anomalies")],
  ['note « Anomalie enregistrée » montrée après un échec', muter('page', `(c.retour&&!c.erreur?'<p class="mid">'+esc(V.cas.B.note)+'</p>':'')`, `'<p class="mid">'+esc(V.cas.B.note)+'</p>'`)],
  ['note « Anomalie enregistrée » en C avant la réponse', muter('page', `(c.retour&&!c.erreur?'<p class="mid">'+esc(V.cas.C.note)+'</p>':'')`, `'<p class="mid">'+esc(V.cas.C.note)+'</p>'`)],
  ['réseau coupé affiché comme réussi', muter('module', '}, function () { return reseau(); });', '}, function () { return { ok: true, data: {} }; });')],
  ['quantité saisie', muter('page', '<label class="champ">\'+esc(V.scan.champCode)', '<label class="champ"><input type="number" id="champQte">\'+esc(V.scan.champCode)')],
  ['identification sans le site', muter('module', 'p_site: site, p_requete:', 'p_requete:')],
  ['autre catégorie réelle ne donne plus B', muter('module', 'if (autres.length) return', 'if (autres.length > 99) return')],

  ['désignation non coupée', muter('module', '.trim().slice(0, 80)', '.trim()')],
  ['clé du code scanné au lieu de l’article', muter('page', 'C.cleArticle(L.gtin14,a.ean||c.r.brut||c.r.ean,', 'C.cleArticle(L.gtin14,c.r.brut||c.r.ean,')],
  ['mention de rattachement retirée', muter('page', "return a&&a.par_rattachement?", "return false?")],
  ['par_rattachement exigé', muter('module', 'par_rattachement: l.par_rattachement === true,', 'par_rattachement: l.par_rattachement.valueOf() === true,')],
  ['code rattaché traité comme inconnu', muter('module', 'if (!articles || !articles.length) return', 'if (!articles || !articles.length || articles[0].par_rattachement) return')],
  ['rattachement sans geste (à l’affichage de D)', muter('page', 'function afficher(){', "function afficher(){ if(courant&&courant.cas==='D'&&courant.r&&courant.r.ean&&!essais.x){essais.x=1;C.rattacher(rpc,courant.r.ean,courant.r.ean);}")],
  ['rattachement automatique (un seul candidat)', muter('page', 'courant.candidates=r.ok?r.articles:[];maj();', 'courant.candidates=r.ok?r.articles:[];if(courant.candidates.length===1){C.rattacher(rpc,courant.r.ean,courant.candidates[0].ean);}maj();')],
  ['repli en D absent après droit_refuse', muter('page', "      return enregistrer(c,c.extra);\n    }\n    c.erreurRatt=x;afficher();", "      return;\n    }\n    c.erreurRatt=x;afficher();")],
  ['essai répété', muter('page', 'function peutRattacher(c,p){return !!(c&&c.r&&c.r.ean&&p&&p.ean&&!essais[cleEssai(c)]);}', 'function peutRattacher(c,p){return !!(c&&c.r&&c.r.ean&&p&&p.ean);}')],
  ['autre RPC de Dates courtes', muter('module', "rattacher: 'dates_courtes_poser_correspondance',", "rattacher: 'dates_courtes_annuler_correspondance',")],
  ['relecture retraitée en D', muter('page', 'courant={r:c.r,cas:d.cas,article:d.article||null,articles:d.articles||null,proposee:d.proposee||null,motif:d.motif||null,camera:false};\n    if(d.cas===\'E\')', "courant={r:c.r,cas:'D',article:d.article||null,articles:d.articles||null,proposee:null,motif:null,camera:false};\n    if(d.cas==='E')")],
  ['rattachement en libellé', muter('module', "p_type: 'ean', p_ancienne", "p_type: 'libelle', p_ancienne")],
  ['sens du rattachement inversé', muter('module', 'p_ancienne: String(codeLu), p_nouvelle: String(eanArticle)', 'p_ancienne: String(eanArticle), p_nouvelle: String(codeLu)')],
  ['entrée dans le menu', muter('navigation', "const x", "const x") ],
  ['couleur codée en dur', muter('page', '.code{font:500 13px var(--t-mono)}', '.code{font:500 13px var(--t-mono);color:#FF0000}')],
  ['tiret long dans le lexique', muter('vocab', "aucun: 'Code absent du catalogue. C’est peut-être un autre code d’un article existant.'", "aucun: 'Code absent du catalogue — C’est peut-être un autre code d’un article existant.'")],
  ['suggestions ignorées par la page', muter('page', 'courant.suggestions=x.suggestions;courant.candidates=x.suggestions;', 'courant.suggestions=x.suggestions;')],
  ['suggestions perdues par le module', muter('module', 'suggestions: sugg };', 'suggestions: [] };')],
  ['fonction d’avant la migration : exception', muter('module', 'Array.isArray(d.suggestions) ? d.suggestions.map(normaliser) : []', 'd.suggestions.map(normaliser)')],
  ['fonction d’avant la migration : erreur affichée', muter('module', 'Array.isArray(d.suggestions) ? d.suggestions.map(normaliser) : []', 'Array.isArray(d.suggestions) ? d.suggestions.map(normaliser) : null.x')],
  ['titre des suggestions', muter('page', 'return c&&c.suggestions&&c.candidates===c.suggestions?V.cas.D.suggestionsTitre:V.cas.D.correspondances;', 'return V.cas.D.correspondances;')],
  ['titre non remis à jour à la saisie', muter('page', "if(t) t.textContent=titreCorrespondances(courant);", "")],
  ['suggestions perdues quand le champ est vidé', muter('page', 'courant.candidates=courant.suggestions||null;', 'courant.candidates=null;')],
  ['apostrophe droite dans le libellé du cas D', muter('vocab', "C’est peut-être un autre code d’un article existant.", "C'est peut-être un autre code d’un article existant.")],
  ['libellé du cas D sans « peut-être »', muter('vocab', "C’est peut-être un autre code", "C’est un autre code")],
  ['suggestion rattachée au geste automatique', muter('page', "courant.suggestions=x.suggestions;courant.candidates=x.suggestions;", "courant.suggestions=x.suggestions;courant.candidates=x.suggestions;if(x.suggestions.length===1&&r.ean){C.rattacher(rpc,r.ean,x.suggestions[0].ean);}")],
  ['tuile Produits en double', muter('produits', "${controleCatalogue}</div>`;", "${controleCatalogue}${controleCatalogue}</div>`;")],
];

(async () => {
  const ref = await epreuves(SOURCES);
  let echecs = 0;
  if (ref.length) { ref.forEach((m) => console.log('  KO  ' + m)); echecs += ref.length; } else console.log('  ok  épreuves sur les sources réelles');
  let tues = 0;
  for (const [nom, f] of MUTANTS) {
    if (nom === 'entrée dans le menu') { // mutant de menu : la source de navigation contient la page
      const src = Object.assign({}, SOURCES, { navigation: SOURCES.navigation + "\n{id:'mod-controle-catalogue',href:'NEXUS-Controle-Catalogue-v1.html'}" });
      const r = await epreuves(src); if (r.length) { tues++; console.log('  ok  mutant tué : ' + nom); } else { echecs++; console.log('  KO  mutant survivant : ' + nom); } continue;
    }
    let r;
    try { r = await epreuves(f(SOURCES)); } catch (e) { if (/mutant inapplicable/.test(e.message)) { echecs++; console.log('  KO  mutant mal posé : ' + nom + ' (' + e.message + ')'); continue; } r = ['exception : ' + e.message]; }
    if (r.length) { tues++; console.log('  ok  mutant tué : ' + nom); } else { echecs++; console.log('  KO  mutant survivant : ' + nom); }
  }
  console.log(`\n${tues}/${MUTANTS.length} mutants tués, ${echecs} échec(s)`);
  process.exit(echecs ? 1 : 0);
})();
