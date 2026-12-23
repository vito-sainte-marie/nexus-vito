// CONTRE-AUDIT-P1 point 2 : « Fin des scans » reste atteignable clavier ouvert (barre haute collante, un seul bouton) et le bilan de fin de tournée se réconcilie.
// Même banc que test_controle_catalogue_cc3_20261221.js (copié ici : cet autre test est déjà proche des 30 s du lanceur). Les trois nombres du bilan viennent du serveur, aucun n'est recalculé par la page.
// (test_controle_catalogue_code_absent_20261223.js). Le faux serveur rend les suggestions comme la fonction le fera (clé absente = fonction d'avant la migration).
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
      return Promise.resolve({ error: null, data: { site: args.p_site, tournee: args.p_tournee, observations: s.obsForce != null ? s.obsForce : Object.keys(o).length, anomalies: s.anomaliesForce != null ? s.anomaliesForce : par.B + par.C + par.D + par.E, par_cas: par } });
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


async function epreuves(src) {
  rejets = [];
  const r = []; const ko = (m) => r.push(m);
  const p = src.page;
  // Fin des scans : un seul bouton, dans la barre haute (hors du bas de page que le clavier recouvre), cible de 44 px, barre collante.
  if ((p.match(/data-act="fin"/g) || []).length !== 1) ko('un seul bouton « Fin des scans »');
  const iBarre = p.indexOf('id="barre"'), iFin = p.indexOf('data-act="fin"'), iContenu = p.indexOf('id="contenu"');
  if (!(iBarre > 0 && iFin > iBarre && iFin < iContenu)) ko('« Fin des scans » est dans la barre haute');
  if (!/\.barre\{flex-wrap:wrap;position:sticky;top:0;z-index:5\}/.test(p)) ko('la barre reste en haut (collante)');
  if (!/\.barre \.btn\.fin\{min-height:44px;/.test(p)) ko('cible de 44 px');
  // Règle effective du bouton « Fin des scans » (#btnFin, class « btn sm fin », dans .barre) : cascade simplifiée par spécificité puis ordre. CALCUL, pas mesure (aucun navigateur).
  { const css = (p.match(/<style>([\s\S]*?)<\/style>/) || [, ''])[1], el = { classes: ['btn', 'sm', 'fin'], id: 'btnFin', parent: ['barre'] };
    let meilleur = null, rang = 0;
    for (const m of css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
      const mh = /(?:^|;|\s)min-height:\s*(\d+)px/.exec(m[2]); if (!mh) continue;
      for (const sel of m[1].split(',').map((x) => x.trim())) {
        const parts = sel.split(/\s+/), cible = parts[parts.length - 1], anc = parts.slice(0, -1);
        const cls = [...cible.matchAll(/\.([\w-]+)/g)].map((x) => x[1]), id = (/#([\w-]+)/.exec(cible) || [])[1];
        if (/^[a-z]/.test(cible) || !cls.every((c) => el.classes.includes(c)) || (id && id !== el.id)) continue;
        if (!anc.every((a) => /^\.[\w-]+$/.test(a) && el.parent.includes(a.slice(1)))) continue;
        const spec = [(id ? 1 : 0), cls.length + anc.length].reduce((a, b) => a * 1000 + b, 0); rang++;
        if (!meilleur || spec >= meilleur.spec) meilleur = { spec, h: +mh[1], sel };
      } }
    if (!meilleur || meilleur.h < 44) ko('#btnFin : la règle effective donne ' + (meilleur ? meilleur.h + ' px (' + meilleur.sel + ')' : 'aucune hauteur') + ', il faut 44 px'); }
  if (/<button type="button" class="btn bloc" data-act="fin">/.test(p)) ko('plus de bouton en bas de page');
  if (!p.includes("document.getElementById('btnFin').textContent=V.scan.fin;")) ko('le bouton porte le libellé du lexique');
  // Bilan : références lues = reconnues + signalées ; signalées = B + C + D + E ; une lecture répétée compte une fois.
  { const m = await demarre(src); m.cc.reconnaitre(CODES.a, false); await tick(8); m.cc.reconnaitre(CODES.c, false); await tick(8); m.cc.reconnaitre(CODES.a, false); await tick(8);
    m.clic('fin'); await tick(8);
    const h = sansTags(m.racine()).replace(/\s+/g, ' ');
    const nb = (lib) => { const x = new RegExp(lib + ' (\\d+)').exec(h); return x ? +x[1] : null; };
    const lus = /(\d+) références? lues?/.exec(h);
    const A = nb('Reconnus'), S = nb('Signalées'), B = nb('Classement à vérifier'), C = nb('Sans catégorie'), D = nb('Non identifiés'), E = nb('Plusieurs correspondances');
    if (!lus || A === null || S === null || B === null || C === null || D === null || E === null) ko('bilan : tous les nombres sont montrés : ' + h);
    else {
      if (+lus[1] !== A + S) ko('bilan : lues = reconnues + signalées (' + lus[1] + ' / ' + A + ' + ' + S + ')');
      if (S !== B + C + D + E) ko('bilan : signalées = B + C + D + E');
      if (+lus[1] !== 2) ko('bilan : une référence lue deux fois compte une fois (attendu 2, lu ' + lus[1] + ')');
    }
    if (!h.includes('Une référence lue plusieurs fois n’est comptée qu’une fois.')) ko('bilan : dit que la référence compte une fois');
    if (/anomalies? enregistrées?/.test(h) || /Aucune anomalie enregistrée/.test(h)) ko('bilan : plus de deuxième compteur « anomalies » à côté des signalées');
    if (!/<ul class="liste sous"/.test(m.racine())) ko('bilan : le détail B à E est sous « Signalées »'); }
  // Écart volontaire : le serveur compte 7 ANOMALIES alors que les observations par cas n'en font que 1 (une anomalie déjà ouverte avant la tournée, deux observations d'un même cas...).
  // Le bilan doit rester exact : « Signalées » = B + C + D + E, lues = reconnues + signalées, quoi que dise d.anomalies.
  { const m = await demarre(src); m.serveur.anomaliesForce = 7; m.cc.reconnaitre(CODES.a, false); await tick(8); m.cc.reconnaitre(CODES.c, false); await tick(8);
    m.clic('fin'); await tick(8);
    const h = sansTags(m.racine()).replace(/\s+/g, ' ');
    const nb = (lib) => { const x = new RegExp(lib + ' (\\d+)').exec(h); return x ? +x[1] : null; };
    const lus = /(\d+) références? lues?/.exec(h), S = nb('Signalées'), A = nb('Reconnus'), sous = ['Classement à vérifier', 'Sans catégorie', 'Non identifiés', 'Plusieurs correspondances'].map(nb);
    if (!lus || S === null || A === null || sous.some((x) => x === null)) ko('bilan (écart anomalies/cas) : nombres absents : ' + h);
    else {
      if (S !== sous.reduce((a, b) => a + b, 0)) ko('bilan : avec 7 anomalies côté serveur, « Signalées » (' + S + ') doit rester la somme des quatre sous-lignes (' + sous.join('+') + ')');
      if (+lus[1] !== A + S) ko('bilan : lues = reconnues + signalées doit tenir malgré l\'écart (' + lus[1] + ' / ' + A + ' + ' + S + ')');
    } }
  if (rejets.length) ko('rejets non captés : ' + rejets.join(' | '));
  return r;
}

function muter(cle, de, vers) { const s = SOURCES[cle]; if (s.split(de).length !== 2) throw new Error('mutant inapplicable : ' + de.slice(0, 60)); return Object.assign({}, SOURCES, { [cle]: s.replace(de, vers) }); }
const MUTANTS = [
  ['bouton remis en bas de page', () => muter('page', "<p class=\"mid\">'+esc(V.scan.aideBas)+'</p>';", "<p class=\"mid\">'+esc(V.scan.aideBas)+'</p><button type=\"button\" class=\"btn bloc\" data-act=\"fin\">'+esc(V.scan.fin)+'</button>';")],
  ['barre non collante', () => muter('page', 'flex-wrap:wrap;position:sticky;top:0;z-index:5', 'flex-wrap:wrap')],
  ['cible sous 44 px', () => muter('page', '.barre .btn.fin{min-height:44px;', '.barre .btn.fin{min-height:36px;')],
  ['règle 44 px battue par .btn.sm (retour à .barre .fin)', () => muter('page', '.barre .btn.fin{min-height:44px;', '.barre .fin{min-height:44px;')],
  ['signalées reprises de d.anomalies (retour au défaut)', () => muter('page', "<b>'+((pc.B||0)+(pc.C||0)+(pc.D||0)+(pc.E||0))+'</b></li></ul>'", "<b>'+(d.anomalies||0)+'</b></li></ul>'")],
  ['bouton sans libellé', () => muter('page', "document.getElementById('btnFin').textContent=V.scan.fin;", '')],
  ['bouton hors de la barre', () => muter('page', '<button type="button" class="btn sm fin" data-act="fin" id="btnFin"></button>', '')],
  ['signalées différentes de B+C+D+E', () => muter('page', "<b>'+((pc.B||0)+(pc.C||0)+(pc.D||0)+(pc.E||0))+'</b></li></ul>'", "<b>'+((pc.B||0)+(pc.C||0)+(pc.D||0)+(pc.E||0)+1)+'</b></li></ul>'")],
  ['reconnues recalculées à tort', () => muter('page', "<b>'+(pc.A||0)+'</b></li><li class=\"ligne2\"><span>'+esc(V.recap.signalees)", "<b>'+((pc.A||0)+1)+'</b></li><li class=\"ligne2\"><span>'+esc(V.recap.signalees)")],
  ['note « une seule fois » retirée', () => muter('page', "esc(V.recap.unefois)", "''")],
  ['détail B à E à plat', () => muter('page', '<ul class="liste sous"', '<ul class="liste"')],
  ['deuxième compteur d’anomalies', () => muter('page', "esc(V.recap.unefois)+'</p>'", "esc(V.recap.unefois)+'</p><p class=\"mid\">'+esc(V.recap.anomalies(d.anomalies||0))+'</p>'")],
  ['références lues par la page', () => muter('page', 'V.recap.lus(d.observations||0)', 'V.recap.lus(1)')],
];

(async () => {
  const ref = await epreuves(SOURCES);
  let echecs = 0;
  if (ref.length) { ref.forEach((m) => console.log('  KO  ' + m)); echecs += ref.length; } else console.log('  ok  épreuves sur les sources réelles');
  let tues = 0;
  for (const [nom, f] of MUTANTS) {
    let r;
    try { r = await epreuves(f()); } catch (e) { if (/mutant inapplicable/.test(e.message)) { echecs++; console.log('  KO  mutant mal posé : ' + nom + ' (' + e.message + ')'); continue; } r = ['exception : ' + e.message]; }
    if (r.length) { tues++; console.log('  ok  mutant tué : ' + nom); } else { echecs++; console.log('  KO  mutant survivant : ' + nom); }
  }
  console.log(`\n${tues}/${MUTANTS.length} mutants tués, ${echecs} échec(s)`);
  process.exit(echecs ? 1 : 0);
})();
