// CONTROLE-CATALOGUE-CODE-ABSENT : la page du Contrôle catalogue affiche les suggestions par préfixe fabricant du serveur (cas D). Même banc que
// test_controle_catalogue_cc3_20261221.js (copié ici pour ne pas allonger cet autre test, tué à 30 s par le lanceur) ; la règle du préfixe, elle, vit dans la fonction SQL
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

async function epreuves(src) {
  rejets = [];
  const r = []; const ko = (m) => r.push(m);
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
  // Le cas du gérant, tel quel : trois codes du même fabricant fictif, UN seul au catalogue. La bonne suggestion est seule et en tête ; rien n'est rattaché sans le geste.
  { const F1 = gen('999012300011'), AU_CATALOGUE = gen('999012300028');
    const m = await demarre(src); m.serveur.catalogue.push({ code: AU_CATALOGUE, libelle: 'Parfum exemple deux', imp: 'Catégorie exemple 4', vues: ['Catégorie exemple 4'] });
    m.serveur.gestion = true; m.cc.reconnaitre(F1, false); await tick(8);
    const h = m.res();
    if (!/Parfum exemple deux/.test(h) || !/Catégorie exemple 4/.test(h) || (h.match(/data-act="meme-produit"/g) || []).length !== 1) ko('D : le cas du gérant : une seule suggestion, la bonne, avec sa catégorie');
    if (m.serveur.appels.some((a) => a.nom === 'dates_courtes_poser_correspondance') || appelsSignaler(m).length !== 0) ko('D : une suggestion unique n’est jamais rattachée sans le geste de la personne');
    m.clic('meme-produit', { 'data-i': '0' }); await tick(12);
    const r1 = m.serveur.appels.filter((a) => a.nom === 'dates_courtes_poser_correspondance');
    if (r1.length !== 1 || r1[0].args.p_ancienne !== F1 || r1[0].args.p_nouvelle !== AU_CATALOGUE) ko('D : le geste rattache le code lu à l’article suggéré');
  }
  return r;
}

function muter(cle, de, vers) { return (src) => { if (!src[cle].includes(de)) throw new Error('mutant inapplicable : ' + de.slice(0, 50)); return Object.assign({}, src, { [cle]: src[cle].split(de).join(vers) }); }; }
const MUTANTS = [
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
];

(async () => {
  const ref = await epreuves(SOURCES);
  let echecs = 0;
  if (ref.length) { ref.forEach((m) => console.log('  KO  ' + m)); echecs += ref.length; } else console.log('  ok  épreuves sur les sources réelles');
  let tues = 0;
  for (const [nom, f] of MUTANTS) {
    let r;
    try { r = await epreuves(f(SOURCES)); } catch (e) { if (/mutant inapplicable/.test(e.message)) { echecs++; console.log('  KO  mutant mal posé : ' + nom + ' (' + e.message + ')'); continue; } r = ['plantage : ' + e.message]; }
    if (r.length) { tues++; console.log('  ok  mutant tué : ' + nom); } else { echecs++; console.log('  KO  mutant survivant : ' + nom); }
  }
  console.log(`\n${tues}/${MUTANTS.length} mutants tués, ${echecs} échec(s)`);
  process.exit(echecs ? 1 : 0);
})();
