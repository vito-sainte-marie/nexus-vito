'use strict';
// OPTIMA-CONTROLE-STOCK, incrément 2 (fiche #674, §6, §8, §9.3, §10) : la ligne et son dépli dans le Simulateur d'Optima.
// Sans navigateur ni base : un faux DOM minimal (outils/faux-dom-mini.js), le vrai moteur de stock, un faux client.
// Ce que cette épreuve NE prouve PAS : le rendu, les couleurs, les contrastes, les largeurs 320 à 1440, le focus visible, l'annonce par un lecteur d'écran,
// la performance (octets, temps du premier écran), les 44 px : tout cela est la recette navigateur de Guardian. Aucune donnée réelle.
// Règle 12.10 : chaque règle a son épreuve et ses mutants ; les jeux diffèrent exprès (casse, espaces, états absents ou partiels, retrait ou nouvelle lecture
// pendant un appui, réassort désactivé, n = 0, n > 10, erreur de lecture, moteur absent).
const fs = require('fs'), path = require('path'), vm = require('vm');
const { creerDocument } = require('./outils/faux-dom-mini.js');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const SRC = { ctrl: lire('nexus-optima-controle-stock.js'), lex: lire('nexus-vocabulaire-stock-controle.js'), liste: lire('nexus-reappro-carte-liste.js'),
  page: lire('NEXUS-Achats-v1.html'), auth: lire('nexus-auth.js'), moteur: lire('nexus-stock-moteur.js'), vocab: lire('nexus-vocabulaire.js'), css: lire('nexus-reappro-carte-liste.css') };
let n = 0, echecs = 0;
function ok(c, m) { if (c) { n++; console.log('  ok  ' + m); } else { echecs++; console.error('  ECHEC ' + m); } }
const nu = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/[^:]\/\/ .*$/gm, '');
const P = (id, a, c) => ({ produit_id: id, article: a === undefined ? 'Article ' + id : a, categorie: c === undefined ? 'Rayon ' + (id % 2 ? 'A' : 'B') : c });
const JEUX = {
  trois: { nombre: 3, produits: [P(1), P(2), P(3)] },
  un: { nombre: 1, produits: [P(1)] },
  douze: { nombre: 12, produits: Array.from({ length: 12 }, (_, i) => P(i + 1)) },
  casse_espaces: { nombre: 3, produits: [P(1, '  Éclair  ', null), P(2, 'BOÎTE <b>x</b>', 'Rayon "A"'), P(3, undefined, undefined)] },
  zero: { nombre: 0, produits: [] },
};
const ZONE = '<h2 class="m-sr" id="achTitre-simulateur">Combien commander ?</h2><div class="ach-sim"><section class="ach-zone"><h2>Paramètres</h2></section></div>';

function banc(src, { lexique = true } = {}) {
  const doc = creerDocument(); const w = { console, Promise, JSON, Object, Array, String, Number, Set, Map, Math, Date, Error, RegExp, setTimeout: doc.setTimeout };
  w.window = w; w.globalThis = w; w.document = doc; vm.createContext(w);
  if (lexique) vm.runInContext(src.lex, w);
  vm.runInContext(src.liste, w); vm.runInContext(src.ctrl, w);
  const racine = doc.createElement('section'); racine.id = 'pan-simulateur'; doc.corps.appendChild(racine); racine.innerHTML = ZONE;
  const c = w.NexusOptimaControleStock.creer({ racine, document: doc });
  const q = s => doc.querySelector(s);
  return { doc, w, racine, c, q, voir: () => q('[data-controle-voir]'), depli: () => q('#ocDepli') };
}
const texte = b => { const t = b.q('[data-controle-ligne]'); return t ? t.textContent : null; };

function epreuve(src) {
  const f = [];
  // 1 : n = 0, rien du tout, octet pour octet.
  { const b = banc(src), avant = b.racine.innerHTML; b.c.mettre(JEUX.zero);
    if (b.racine.innerHTML !== avant || b.doc.getElementById('achControleStock')) f.push('n = 0 : le Simulateur a changé ou un conteneur existe');
    b.c.mettre({}); b.c.mettre(null); b.c.mettre({ nombre: 0 }); if (b.racine.innerHTML !== avant) f.push('entrées partielles : un conteneur apparaît'); }
  // 2 : la ligne, au-dessus des Paramètres, une seule action, texte du lexique, accessibilité du bouton.
  for (const [nom, jeu, attendu] of [['trois', JEUX.trois, '3 produits à contrôler avant réassort'], ['un', JEUX.un, '1 produit à contrôler avant réassort'], ['douze', JEUX.douze, '12 produits à contrôler avant réassort']]) {
    const b = banc(src); b.c.mettre(jeu);
    if (texte(b) !== attendu) f.push('texte de la ligne « ' + nom + ' » : ' + texte(b));
    const h = b.doc.getElementById('achControleStock');
    if (!h || b.racine.enfants.indexOf(h) !== 1 || b.racine.enfants[2].className !== 'ach-sim') f.push('« ' + nom + ' » : la ligne n’est pas posée juste avant le Simulateur, après le titre');
    if (h && h.querySelectorAll('button').length !== 1) f.push('« ' + nom + ' » : une seule action attendue');
    const v = b.voir();
    if (!v || v.textContent !== 'Voir' || v.getAttribute('aria-expanded') !== 'false' || v.getAttribute('aria-controls') !== 'ocDepli') f.push('« ' + nom + ' » : bouton Voir, aria-expanded, aria-controls');
    const r = b.depli(); if (!r || !r.hidden || r.getAttribute('role') !== 'region' || r.getAttribute('aria-labelledby') !== 'ocDepliTitre') f.push('« ' + nom + ' » : région repliée, role et nom');
    if (r && r.innerHTML !== '') f.push('« ' + nom + ' » : liste dessinée avant l’ouverture');
    if (/class="oc-erreur"|role="status"/.test(b.racine.innerHTML)) f.push('« ' + nom + ' » : phrase d’erreur sans erreur'); }
  // 3 : ouvrir, sans voler le focus, liste du détail (10 lignes, recherche au-delà).
  { const b = banc(src); b.c.mettre(JEUX.trois); const avant = b.doc.activeElement; b.voir().dispatch('pointerdown'); b.voir().dispatch('click'); b.doc.vider();
    if (b.voir().getAttribute('aria-expanded') !== 'true' || b.depli().hidden) f.push('ouverture : aria-expanded ou région');
    if (b.doc.activeElement !== avant) f.push('ouverture : le focus a bougé');
    if (b.depli().querySelectorAll('.rcl-ligne').length !== 3 || b.depli().querySelectorAll('.rcl-recherche').length !== 0) f.push('ouverture : liste du détail à 3 produits sans recherche');
    if (!b.q('#ocDepliTitre') || b.q('#ocDepliTitre').textContent !== 'Produits à contrôler') f.push('ouverture : titre du dépli');
    if (!/stock calculé, pas un stock compté/.test(b.depli().textContent)) f.push('ouverture : phrase d’explication');
    b.voir().dispatch('click'); b.doc.vider(); if (b.voir().getAttribute('aria-expanded') !== 'false' || !b.depli().hidden) f.push('second appui : le dépli doit se refermer'); }
  { const b = banc(src); b.c.mettre(JEUX.douze); b.voir().dispatch('click'); b.doc.vider();
    if (b.depli().querySelectorAll('.rcl-ligne').length !== 10 || b.depli().querySelectorAll('.rcl-recherche').length !== 1) f.push('n = 12 : 10 lignes et une recherche attendues');
    if (!/10 premiers produits sur 12/.test(b.depli().textContent)) f.push('n = 12 : mention « 10 premiers produits sur 12 »'); }
  { const b = banc(src); b.c.mettre(JEUX.casse_espaces); b.voir().dispatch('click'); b.doc.vider();
    if (b.depli().querySelectorAll('b').length !== 0 || /<b>x/.test(b.depli().innerHTML)) f.push('données : balise injectée par un nom d’article');
    if (b.depli().querySelectorAll('.rcl-ligne').length !== 3) f.push('données : trois lignes attendues'); }
  // 4 : Échap ferme et rend le focus à « Voir » (même depuis la recherche) ; Échap replié ne fait rien.
  { const b = banc(src); b.c.mettre(JEUX.douze); b.voir().dispatch('click'); b.doc.vider(); b.q('.rcl-recherche').focus(); b.q('.rcl-recherche').dispatch('keydown', { key: 'Escape' });
    if (b.voir().getAttribute('aria-expanded') !== 'false' || !b.depli().hidden) f.push('Échap : le dépli reste ouvert');
    if (b.doc.activeElement !== b.voir()) f.push('Échap : le focus ne revient pas sur « Voir »');
    b.doc.activeElement = null; b.voir().dispatch('keydown', { key: 'Escape' }); if (b.doc.activeElement) f.push('Échap replié : le focus a été déplacé'); }
  return f.concat(epreuveEtats(src));
}

// États : erreur, retrait, nouvelle lecture, appui en cours, zone réécrite, lexique absent, nombre du moteur.
function epreuveEtats(src) {
  const f = [];
  { const b = banc(src); b.c.mettre({ erreur: true }); const e = b.q('[data-controle-erreur]');
    if (!e || e.getAttribute('role') !== 'status' || e.textContent !== 'Le contrôle du stock n’a pas pu être lu. La préparation de commande reste possible.') f.push('erreur : phrase discrète en role="status"');
    if (b.voir() || /^\d/.test(e ? e.textContent : '')) f.push('erreur : pas de bouton ni de nombre');
    b.c.mettre(JEUX.zero); if (b.doc.getElementById('achControleStock')) f.push('erreur puis n = 0 : le conteneur reste');
    b.c.mettre(JEUX.trois); b.c.mettre({ erreur: true }); if (b.voir() || !b.q('[data-controle-erreur]')) f.push('n = 3 puis erreur : la ligne doit laisser place à la phrase'); }
  { const b = banc(src), avant = b.racine.innerHTML; b.c.mettre(JEUX.trois); b.voir().dispatch('click'); b.doc.vider(); b.c.mettre(JEUX.zero);
    if (b.racine.innerHTML !== avant) f.push('retrait (n = 3 ouvert puis 0) : le Simulateur n’est pas revenu octet pour octet'); }
  { const b = banc(src); b.c.mettre(JEUX.trois); const h = b.doc.getElementById('achControleStock'), v0 = b.voir(); b.c.mettre({ nombre: 3, produits: JEUX.trois.produits.map(p => ({ ...p })) });
    if (b.doc.getElementById('achControleStock') !== h || b.voir() !== v0) f.push('même état relu : le bloc est réécrit pour rien');
    b.voir().dispatch('click'); b.doc.vider(); b.c.mettre({ nombre: 4, produits: [...JEUX.trois.produits, P(4)] });
    if (texte(b) !== '4 produits à contrôler avant réassort' || b.voir().getAttribute('aria-expanded') !== 'true' || b.depli().querySelectorAll('.rcl-ligne').length !== 4) f.push('nouvelle lecture 3 vers 4 : texte, dépli resté ouvert, liste à 4'); }
  { const b = banc(src); b.c.mettre({ nombre: 7, produits: JEUX.trois.produits }); if (texte(b) !== '7 produits à contrôler avant réassort') f.push('le nombre affiché est celui du moteur, pas un recomptage de la liste'); }
  // Appui en cours : on ne réécrit pas le bloc entre l'appui et le relâchement.
  for (const [nom, suite, attendu] of [['nouvelle lecture', { nombre: 5, produits: [...JEUX.trois.produits, P(4), P(5)] }, '5 produits à contrôler avant réassort'], ['retrait', JEUX.zero, null], ['erreur', { erreur: true }, 'erreur']]) {
    const b = banc(src); b.c.mettre(JEUX.trois); const v = b.voir(); v.dispatch('pointerdown'); b.c.mettre(suite);
    if (b.voir() !== v || texte(b) !== '3 produits à contrôler avant réassort') f.push('appui + ' + nom + ' : le bloc a été réécrit avant le relâchement');
    b.doc.dispatch('pointerup'); if (b.voir() !== v) f.push('appui + ' + nom + ' : réécrit avant le clic (le clic perdrait son bouton)');
    if (attendu === 'erreur') v.dispatch('click'); else v.dispatch('click');
    b.doc.vider();
    const apres = attendu === null ? !b.doc.getElementById('achControleStock') : attendu === 'erreur' ? !!b.q('[data-controle-erreur]') : texte(b) === attendu;
    if (!apres) f.push('appui + ' + nom + ' : la mise à jour reçue pendant l’appui n’est pas appliquée au relâchement'); }
  { const b = banc(src); b.c.mettre(JEUX.trois); b.voir().dispatch('keydown', { key: ' ' }); b.c.mettre({ nombre: 4, produits: [...JEUX.trois.produits, P(4)] });
    if (texte(b) !== '3 produits à contrôler avant réassort') f.push('appui au clavier : réécrit avant le relâchement'); b.voir().dispatch('keyup'); if (texte(b) !== '4 produits à contrôler avant réassort') f.push('clavier : mise à jour perdue'); }
  // La zone du Simulateur est réécrite en entier (choix d'une référence) : la ligne revient à sa place, dépli conservé.
  { const b = banc(src); b.c.mettre(JEUX.trois); b.voir().dispatch('click'); b.doc.vider(); b.racine.innerHTML = ZONE; b.c.monter();
    if (!b.voir() || b.racine.enfants.indexOf(b.doc.getElementById('achControleStock')) !== 1 || b.voir().getAttribute('aria-expanded') !== 'true') f.push('zone réécrite : ligne remise en tête, dépli conservé'); }
  // Lexique absent : aucune phrase inventée.
  { const b = banc(src, { lexique: false }); b.c.mettre(JEUX.trois); if (b.doc.getElementById('achControleStock')) f.push('sans lexique : une phrase a été inventée'); b.c.mettre({ erreur: true }); if (b.doc.getElementById('achControleStock')) f.push('sans lexique : phrase d’erreur inventée'); }
  return f;
}

// La colle de la page (NEXUS-Achats-v1.html), exécutée telle quelle : rien n'est chargé à n = 0 ; n vient du vrai moteur ; une seule lecture dans le cache de 15 s.
const attendre = async () => { for (let i = 0; i < 12; i++) await new Promise(r => setImmediate(r)); };
const ligneE = (id, nature, extra) => Object.assign({ produit_id: id, designation: 'Article ' + id, categorie: 'Rayon A', actif: true, stock_reference_nature: nature,
  stock_reference: nature === 'indisponible' ? null : 4, stock_reference_le: null, stock_reel_observe: nature === 'reel' ? 4 : null, stock_reel_observe_le: null, stock_theorique: nature === 'theorique' ? 4 : null }, extra || {});
const RPC_JEUX = {
  zero: [ligneE(1, 'reel'), ligneE(2, 'indisponible')],
  trois: [ligneE(1, 'theorique'), ligneE(2, 'reel'), ligneE(3, 'theorique'), ligneE(4, 'theorique'), ligneE(5, 'theorique', { actif: false })],
};
function colle(src, { moteur = 'reel', rpc } = {}) {
  const a = src.page.indexOf('/* ---------- Contrôle du stock avant réassort'), z = src.page.indexOf("/* Données : l'adaptateur");
  const glue = a >= 0 && z > a ? src.page.slice(a, z) : '';
  const doc = creerDocument(), compte = { rpc: 0, chargements: [] };
  const w = { console, Promise, JSON, Object, Array, String, Number, Set, Map, Math, Date, Error, RegExp, setTimeout: doc.setTimeout, setImmediate };
  w.window = w; w.globalThis = w; w.document = doc; vm.createContext(w);
  w.nexusClient = { rpc: async () => { compte.rpc++; return rpc ? rpc() : { data: RPC_JEUX.trois }; } };
  w.NexusReappro = { analyserSite() { throw new Error('réassort lu'); }, candidatsConseiller() { throw new Error('réassort lu'); }, chargerCandidats() { throw new Error('réassort lu'); } };
  w.NexusBuild = { versionner: s => s + '?v=essai' };
  if (moteur === 'reel') vm.runInContext(src.moteur, w); else if (moteur === 'faux') w.NexusStock = moteur_faux(w);
  const racine = doc.createElement('section'); racine.id = 'pan-simulateur'; doc.corps.appendChild(racine); racine.innerHTML = ZONE;
  const fichiers = { 'nexus-vocabulaire-stock-controle.js': src.lex, 'nexus-reappro-carte-liste.js': src.liste, 'nexus-optima-controle-stock.js': src.ctrl };
  const ajout = doc.head.appendChild.bind(doc.head);
  doc.head.appendChild = x => { ajout(x); if (x.tag === 'script') { const nom = String(x.src).split('?')[0]; compte.chargements.push(nom); if (fichiers[nom]) vm.runInContext(fichiers[nom], w); Promise.resolve().then(() => x.onload && x.onload()); } else if (x.tag === 'link') compte.chargements.push(String(x.href).split('?')[0]); return x; };
  const creerEl = doc.createElement; doc.createElement = t => { const e = creerEl(t); return new Proxy(e, { set(o, k, v) { if (k === 'src' || k === 'href' || k === 'rel' || k === 'onload' || k === 'onerror') { o[k] = v; return true; } o[k] = v; return true; } }); };
  const prefixe = 'var EMP = { site_id: "S1" }; function $(id) { return document.getElementById(id); } function zoneSimulateur() { return ' + JSON.stringify(ZONE) + '; }\n';
  try { vm.runInContext(prefixe + glue + '\nglobalThis.__g = { lireControle, ecrireSimulateur, controle: () => CONTROLE };', w); } catch (e) { compte.erreur = e.message; }
  return { doc, w, racine, compte, g: w.__g, q: s => doc.querySelector(s) };
}
function moteur_faux(w) { return { chargerEtat: async () => w.__etats, aControlerAvantReassort: e => ({ nombre: (e || []).length, produits: (e || []).map(p => P(p)) }) }; }
async function epreuveColle(src) {
  const f = [];
  { const b = colle(src, { rpc: async () => ({ data: RPC_JEUX.zero }) }); if (!b.g) return ['colle illisible : ' + (b.compte.erreur || 'bloc absent')];
    const avant = b.racine.innerHTML; b.g.lireControle(); await attendre();
    if (b.doc.head.enfants.length || b.compte.chargements.length || b.g.controle() || b.racine.innerHTML !== avant) f.push('n = 0 : un fichier est demandé ou le Simulateur change'); }
  { const b = colle(src); b.g.lireControle(); b.g.lireControle(); await attendre();
    const txt = b.q('[data-controle-ligne]');
    if (!txt || txt.textContent !== '3 produits à contrôler avant réassort') f.push('n = 3 (réassort désactivé, faux Conseiller qui lève) : ligne attendue, n du moteur, produit inactif écarté');
    if (b.compte.rpc !== 1) f.push('lecture : ' + b.compte.rpc + ' requête(s) pour deux appels dans les 15 s, une seule attendue (cache du moteur)');
    const att = ['nexus-reappro-carte-liste.css', 'nexus-vocabulaire-stock-controle.js', 'nexus-reappro-carte-liste.js', 'nexus-optima-controle-stock.js'];
    if (b.compte.chargements.slice().sort().join() !== att.slice().sort().join()) f.push('fichiers demandés à n = 3 : ' + b.compte.chargements.join());
    if (/nexus-vocabulaire\.js/.test(b.compte.chargements.join())) f.push('le lexique de 88 Ko est chargé');
    b.g.ecrireSimulateur(); if (!b.q('[data-controle-ligne]') || b.racine.enfants.indexOf(b.doc.getElementById('achControleStock')) !== 1) f.push('zone réécrite : ligne non remise en tête');
    b.w.nexusClient.rpc = async () => ({ data: RPC_JEUX.zero }); b.w.NexusStock.invaliderCache(); b.g.lireControle(); await attendre();
    if (b.doc.getElementById('achControleStock')) f.push('relecture à n = 0 : la ligne reste'); }
  for (const [nom, opt] of [['erreur de lecture', { rpc: async () => ({ error: { message: 'x' } }) }], ['lecture qui lève', { rpc: async () => { throw new Error('réseau'); } }], ['moteur absent', { moteur: 'absent' }]]) {
    const b = colle(src, opt); b.g.lireControle(); await attendre(); const e = b.q('[data-controle-erreur]');
    if (!e || e.getAttribute('role') !== 'status') f.push(nom + ' : phrase d’erreur attendue (jamais un silence pris pour n = 0)'); if (b.q('[data-controle-voir]')) f.push(nom + ' : bouton affiché'); }
  { const b = colle(src, { moteur: 'faux' }); let lib1; const p1 = new Promise(r => { lib1 = r; });
    let appel = 0; b.w.NexusStock.chargerEtat = () => (++appel === 1 ? p1 : Promise.resolve([1, 2])); b.g.lireControle(); b.g.lireControle(); await attendre(); lib1([1, 2, 3, 4]); await attendre();
    if (texte({ q: b.q }) !== '2 produits à contrôler avant réassort') f.push('lecture périmée : une lecture plus ancienne a écrasé la plus récente'); }
  return f;
}

// Statique : la page, le lexique, les pages qui chargent le petit lexique, aucun calcul, aucune couleur en dur.
const PAGES_PETIT_LEXIQUE = ['NEXUS-App-v1.html', 'NEXUS-Cockpit-v2.html', 'NEXUS-Scanner-v1.html', 'NEXUS-Radar-Manager-v1.html', 'NEXUS-Centre-Intelligence-v1.html'];   // liste figée : par nexus-auth.js ; Optima le charge à la demande (colle de la page)
const SCRIPTS_OPTIMA_FIGES = ['favicon.ico', 'favicon-32x32.png', 'favicon-16x16.png', 'apple-touch-icon.png', 'site.webmanifest', 'https://fonts.googleapis.com', 'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600;700&family=IBM+Plex+Sans:wght@400;500;600;700&family=Manrope:wght@500&display=swap', 'nexus-entete.css', 'nexus-entete-photo.css', 'nexus-mouvement.css', 'nexus-montant.css', 'nexus-skeleton.css', 'nexus-theme.js', 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', 'nexus-build.js', 'nexus-auth.js', 'nexus-icones.js', 'nexus-desktop.js', 'nexus-montant.js', 'nexus-mesure.js', 'nexus-campagne-stock.js', 'nexus-campagne-bilan.js', 'nexus-periodes.js', 'nexus-conseiller.js', 'nexus-marge.js', 'nexus-tva-regles-pilote.js', 'nexus-produits-mesure.js', 'nexus-stock-moteur.js', 'nexus-achats-moteur.js', 'nexus-rapprochement.js', 'nexus-achats-import.js', 'nexus-skeleton.js', 'nexus-reveal.js'];
const INJECTES_PAR_LE_BUILD = ['nexus-config.js', 'nexus-page.js', 'nexus-bandeau-environnement.js'];
function statique(src, pagesDe) {
  const f = [], page = src.page, g = (() => { const a = page.indexOf('/* ---------- Contrôle du stock avant réassort'), z = page.indexOf("/* Données : l'adaptateur"); return a >= 0 && z > a ? nu(page.slice(a, z)) : ''; })();
  // Premier écran : mêmes <script> et <link> qu'avant le lot (rien de plus à n = 0), aucun bloc de plus dans la page, la zone Simulateur ne réserve rien.
  const liens = [...page.matchAll(/<(?:script|link)\b[^>]*?(?:src|href)="([^"]+)"/g)].map(m => m[1].replace(/\?v=.*/, '')).filter(x => !INJECTES_PAR_LE_BUILD.includes(x));   // outils/build.sh pose ces trois scripts d’environnement dans toutes les pages : l’arbre construit les porte, la source non
  if (liens.join('|') !== SCRIPTS_OPTIMA_FIGES.join('|')) f.push('liste des <script> et <link> d’Optima changée : ' + liens.filter(x => !SCRIPTS_OPTIMA_FIGES.includes(x)).join(','));
  const zs = page.slice(page.indexOf('function zoneSimulateur()'), page.indexOf('/* ---------- Rendu, événements'));
  if (/contr[ôo]le|achControleStock|\boc-/.test(zs)) f.push('zoneSimulateur() réserve une place pour la ligne');
  const corps = page.slice(page.indexOf('<body'), page.indexOf('<script>', page.indexOf('<body')));
  if (/contr[ôo]le|achControleStock|\boc-/.test(corps)) f.push('le HTML de la page porte déjà un bloc de contrôle du stock');
  if ((page.match(/\$\('pan-simulateur'\)\.innerHTML = zoneSimulateur\(\);/g) || []).length !== 1) f.push('la zone Simulateur doit s’écrire en un seul endroit (ecrireSimulateur)');
  if ((page.match(/ecrireSimulateur\(\)/g) || []).length < 5) f.push('les quatre réécritures de la zone ne passent plus par ecrireSimulateur');
  // La colle : liste du détail et lexique demandés à la demande, aucun calcul, aucune règle, pas de réassort global.
  for (const x of ['nexus-reappro-carte-liste.css', 'nexus-reappro-carte-liste.js', 'nexus-vocabulaire-stock-controle.js', 'nexus-optima-controle-stock.js']) if (!g.includes("'" + x + "'")) f.push('la page ne demande pas ' + x + ' (liste du détail non câblée)');
  if (/nexus-vocabulaire\.js/.test(g)) f.push('la page charge le lexique de 88 Ko');
  if (/\.length\b|\.filter\(|\.reduce\(|\.map\(|theorique|nature|NexusReappro|analyserSite|chargerCandidats|invaliderCache|actif\b/.test(g.replace(/CONTROLE_FICHIERS\.js\.map/, ''))) f.push('la colle compte, filtre, dit la règle ou lit le réassort');
  if (!/chargerEtat\(EMP\.site_id\)/.test(g) || !/aControlerAvantReassort\(etats\)/.test(g)) f.push('la lecture ne passe pas par NexusStock.chargerEtat puis aControlerAvantReassort');
  if (!/racine: \$\('pan-simulateur'\)/.test(g)) f.push('la ligne n’est pas confiée au seul panneau Simulateur');
  const c = nu(src.ctrl);
  if (/\.length\b|\.filter\(|\.reduce\(|theorique|\bnature\b/.test(c)) f.push('le contrôleur compte ou dit la règle (n vient du moteur)');
  if (/#[0-9a-fA-F]{3,8}\b|rgba?\(|transition|animation|setInterval|fetch\(|localStorage|Date\./.test(c)) f.push('le contrôleur porte une couleur, un mouvement ou un accès réseau ou stockage');
  // Mots : pas de phrase en dur dans le contrôleur ; les phrases exactes de la fiche sont dans le lexique.
  if (/à contrôler|Voir|Produits à contrôler|n’a pas pu être lu/.test(c)) f.push('une phrase est écrite en dur dans le contrôleur');
  const L = (() => { const w = { }; w.window = w; vm.createContext(w); vm.runInContext(src.lex, w); return w.NexusVocabStockControle; })();
  if (L.ligne.texte(2) !== '2 produits à contrôler avant réassort' || L.ligne.voir !== 'Voir' || L.depli.titre !== 'Produits à contrôler'
    || L.depli.explication !== 'Pour ces produits, NEXUS ne connaît qu’un stock calculé, pas un stock compté. Contrôlez-les physiquement avant de décider d’un réassort.'
    || L.erreur !== 'Le contrôle du stock n’a pas pu être lu. La préparation de commande reste possible.') f.push('phrases du lexique différentes de la fiche (§5)');
  if (/[\u{1F300}-\u{1FAFF}☀-➿  ]|—/u.test(src.lex + src.ctrl)) f.push('emoji, espace insécable ou tiret long dans le lexique ou le contrôleur');
  // Le lexique de 88 Ko ne sert plus au contrôle du stock : nexus-auth.js charge le petit fichier sur une liste figée de pages, plus l'autre.
  const lst = (/const pagesStockMoteur=\[([^\]]*)\]/.exec(src.auth) || [, ''])[1].replace(/'/g, '').split(',');
  if (lst.join() !== PAGES_PETIT_LEXIQUE.join()) f.push('liste des pages du petit lexique : ' + lst.join());
  if (/versionner\('nexus-vocabulaire\.js'\)/.test(src.auth)) f.push('nexus-auth.js charge encore nexus-vocabulaire.js');
  if (!/NexusPage\.est\(pagesStockMoteur\)\)\{const s=document\.createElement\('script'\);s\.src=NexusBuild\.versionner\('nexus-vocabulaire-stock-controle\.js'\)/.test(src.auth)) f.push('nexus-auth.js ne charge pas le petit lexique sur pagesStockMoteur');
  if (/stockRapprochement/.test(src.vocab)) f.push('nexus-vocabulaire.js porte encore le bloc du contrôle du stock (deux sources)');
  for (const p of pagesDe) { const h = lire(p); if (/src="nexus-vocabulaire-stock-controle\.js/.test(h)) f.push(p + ' charge le petit lexique par une balise statique'); }
  if (/NexusVocab\b(?!StockControle)[^\n]*stockRapprochement|NexusVocab\.stockRapprochement/.test(['nexus-stock-moteur.js', 'nexus-reappro-stock-v1.js', 'nexus-conseiller-stock-v3.js', 'nexus-reappro-carte-liste.js'].map(lire).join('\n'))) f.push('un fichier lit encore NexusVocab.stockRapprochement');
  // Style : jetons --t-* seulement, aucune couleur en dur, rayons 12 et 8, aucun mouvement.
  const css = (/OPTIMA-CONTROLE-STOCK \(incr\. 2\)[\s\S]*?(?=\.ach-sim\{display:grid)/.exec(page) || [''])[0];
  if (!css || /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsl|transition|animation|@keyframes/.test(css.replace(/\/\*[\s\S]*?\*\//g, ''))) f.push('style de la ligne : couleur en dur ou mouvement');
  if (!/var\(--t-text\)/.test(css) || !/var\(--t-line\)/.test(css) || !/border-radius:12px/.test(css) || /border-radius:(?!12px)/.test(css)) f.push('style de la ligne : jetons et rayons 12 et 8');
  if (/border-(left|right)\s*:\s*[0-9]+px/.test(css)) f.push('style de la ligne : contour latéral coloré');
  if (/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(src.css.replace(/\/\*[\s\S]*?\*\//g, ''))) f.push('feuille de la liste : couleur en dur');
  // Pas de marquage en double : la table de décision et la colonne Situation ne disent rien du contrôle.
  const m1 = (page.match(/const COLS_M1 = [\s\S]{0,900}/) || [''])[0] + (page.match(/function celluleSituation[\s\S]{0,900}/) || [''])[0] + (page.match(/SITUATIONS_MODE1[\s\S]{0,600}/) || [''])[0];
  if (/a_controler|contr[ôo]le du stock|theorique_seul/.test(m1)) f.push('marquage « à contrôler » dans la table de décision ou la colonne Situation');
  return f;
}
const pagesHtml = fs.readdirSync(__dirname).filter(x => /^NEXUS-.*\.html$/.test(x));

// Mutants : chacun casse UNE règle ; l'épreuve doit le tuer (un mutant qui lève est tué aussi).
const rep = (s, a, b) => { if (!s.includes(a)) throw new Error('ancre absente : ' + a.slice(0, 50)); return s.split(a).join(b); };
const fn = (e, s) => async x => { const r = e(x); return r && r.then ? r : r; };
const MUTANTS = [
  ['ligne affichée à n = 0', 'ctrl', s => rep(s, "etat.nombre > 0 ? 'n'", "etat.nombre >= 0 ? 'n'"), 'epreuve'],
  ['place réservée à n = 0 (conteneur vidé, pas retiré)', 'ctrl', s => rep(s, "if (h) retirer(); return; }", "if (h) h.innerHTML = ''; return; }"), 'epreuve'],
  ['deux actions', 'ctrl', s => rep(s, "+ '<div class=\"oc-depli\"", "+ '<button type=\"button\">Autre</button><div class=\"oc-depli\""), 'epreuve'],
  ['liste dans le premier écran (région non repliée)', 'ctrl', s => rep(s, "aria-labelledby=\"ocDepliTitre\" hidden>", "aria-labelledby=\"ocDepliTitre\">"), 'epreuve'],
  ['aria-expanded absent', 'ctrl', s => rep(s, " aria-expanded=\"false\" aria-controls", " aria-controls"), 'epreuve'],
  ['région sans nom', 'ctrl', s => rep(s, ' aria-labelledby="ocDepliTitre"', ''), 'epreuve'],
  ['Échap ne rend pas le focus', 'ctrl', s => rep(s, "basculer(false); b.focus(); }", "basculer(false); }"), 'epreuve'],
  ['focus volé à l’ouverture', 'ctrl', s => rep(s, "r.hidden = false; }", "r.hidden = false; r.focus(); }"), 'epreuve'],
  ['comptage dans la page', 'ctrl', s => rep(s, "nombre: (e && e.nombre) || 0", "nombre: ((e && e.produits) || []).length"), 'epreuve'],
  ['bloc réécrit pendant l’appui', 'ctrl', s => rep(s, "if (appui) { enAttente = true; return; }", ""), 'epreuve'],
  ['bloc réécrit dès pointerup (le clic perd son bouton)', 'ctrl', s => rep(s, "setTimeout(relache, 0); }); doc.addEventListener('pointercancel'", "relache(); }); doc.addEventListener('pointercancel'"), 'epreuve'],
  ['mise à jour perdue au relâchement', 'ctrl', s => rep(s, "if (enAttente) { enAttente = false; monter(); }", ""), 'epreuve'],
  ['réécriture pour rien (même état)', 'ctrl', s => rep(s, "if (h && k === signature) return;", ""), 'epreuve'],
  ['dépli perdu quand la zone est réécrite', 'ctrl', s => rep(s, "rouvrir = ouvert && !etat.erreur", "rouvrir = false"), 'epreuve'],
  ['liste du détail non branchée', 'ctrl', s => rep(s, "if (l && l.brancher) l.brancher(", "if (false) l.brancher("), 'epreuve'],
  ['phrase en dur quand le lexique manque', 'ctrl', s => rep(s, "if (!k || !v) {", "if (!k) {"), 'epreuve'],
  ['erreur affichée avec le bouton', 'ctrl', s => rep(s, "if (etat.erreur) h.innerHTML = '<p class=\"oc-erreur\" role=\"status\" data-controle-erreur=\"1\">'", "if (etat.erreur) h.innerHTML = ligneHtml(v) + '<p class=\"oc-erreur\" role=\"status\" data-controle-erreur=\"1\">'"), 'epreuve'],
  ['erreur sans role status', 'ctrl', s => rep(s, ' role="status" data-controle-erreur', ' data-controle-erreur'), 'epreuve'],
  ['pluriel perdu', 'lex', s => rep(s, "(n > 1 ? 's' : '') + ' à contrôler avant réassort'", "'s à contrôler avant réassort'"), 'epreuve'],
  ['erreur silencieuse (colle)', 'page', s => rep(s, ".catch(() => { fin({ erreur: true }); });", ".catch(() => { });"), 'colle'],
  ['erreur prise pour n = 0 (colle)', 'page', s => rep(s, ".catch(() => { fin({ erreur: true }); });", ".catch(() => { fin({ nombre: 0, produits: [] }); });"), 'colle'],
  ['moteur absent silencieux (colle)', 'page', s => rep(s, "|| !EMP) { fin({ erreur: true }); return; }", "|| !EMP) { return; }"), 'colle'],
  ['second appel hors cache (colle)', 'page', s => rep(s, "M.chargerEtat(EMP.site_id).then", "M.invaliderCache(EMP.site_id); M.chargerEtat(EMP.site_id).then"), 'colle'],
  ['lexique chargé au démarrage (colle)', 'page', s => rep(s, "const seq = ++CONTROLE_SEQ, M = window.NexusStock;", "const seq = ++CONTROLE_SEQ, M = window.NexusStock; chargerControle();"), 'colle'],
  ['ligne dépendante du réassort global (colle)', 'page', s => rep(s, "M.chargerEtat(EMP.site_id).then", "window.NexusReappro.analyserSite(EMP.site_id); M.chargerEtat(EMP.site_id).then"), 'colle'],
  ['lecture périmée acceptée (colle)', 'page', s => rep(s, "if (seq === CONTROLE_SEQ) montrerControle(r);", "montrerControle(r);"), 'colle'],
  ['n recompté dans la page (colle)', 'page', s => rep(s, "fin(M.aControlerAvantReassort(etats));", "fin({ nombre: etats.length, produits: [] });"), 'colle'],
  ['ligne non remise après réécriture de la zone (colle)', 'page', s => rep(s, "if (CONTROLE) CONTROLE.monter(); }", " }"), 'colle'],
  ['liste du détail non demandée par la page', 'page', s => rep(s, "'nexus-reappro-carte-liste.js', ", ""), 'statique'],
  ['lexique de 88 Ko demandé par la page', 'page', s => rep(s, "'nexus-vocabulaire-stock-controle.js', ", "'nexus-vocabulaire.js', 'nexus-vocabulaire-stock-controle.js', "), 'statique'],
  ['script de plus au chargement d’Optima', 'page', s => rep(s, '<script src="nexus-reveal.js', '<script src="nexus-optima-controle-stock.js"></script>\n<script src="nexus-reveal.js'), 'statique'],
  ['place réservée dans zoneSimulateur', 'page', s => rep(s, "return '<h2 class=\"m-sr\" id=\"achTitre-simulateur\"", "return '<div id=\"achControleStock\"></div><h2 class=\"m-sr\" id=\"achTitre-simulateur\""), 'statique'],
  ['quatre réécritures qui contournent ecrireSimulateur', 'page', s => rep(s, "rendreVue(); ecrireSimulateur(); brancher();", "rendreVue(); $('pan-simulateur').innerHTML = zoneSimulateur(); brancher();"), 'statique'],
  ['règle dite dans la colle', 'page', s => rep(s, "fin(M.aControlerAvantReassort(etats));", "fin(M.aControlerAvantReassort(etats.filter(e => e.stock_reference_nature === 'theorique')));"), 'statique'],
  ['marquage dans la colonne Situation', 'page', s => rep(s, "const COLS_M1 = [", "const COLS_M1 = [['a_controler', 'A contrôler'], "), 'statique'],
  ['couleur en dur sur la ligne', 'page', s => rep(s, "#achControleStock{margin:0 0 12px;}", "#achControleStock{margin:0 0 12px; color:#ff0000;}"), 'statique'],
  ['mouvement sur la ligne', 'page', s => rep(s, "#achControleStock{margin:0 0 12px;}", "#achControleStock{margin:0 0 12px; transition:all .3s;}"), 'statique'],
  ['nexus-auth.js recharge nexus-vocabulaire.js', 'auth', s => rep(s, "versionner('nexus-vocabulaire-stock-controle.js')", "versionner('nexus-vocabulaire.js')"), 'statique'],
  ['page de plus pour le petit lexique', 'auth', s => rep(s, "'NEXUS-Centre-Intelligence-v1.html']", "'NEXUS-Centre-Intelligence-v1.html','NEXUS-Achats-v1.html']"), 'statique'],
  ['deux sources du lexique (bloc remis dans nexus-vocabulaire.js)', 'vocab', s => s + '\n// NexusVocab.stockRapprochement = {};', 'statique'],
  ['phrase de la fiche modifiée', 'lex', s => rep(s, 'La préparation de commande reste possible.', 'Réessayez plus tard.'), 'statique'],
  ['phrase en dur dans le contrôleur', 'ctrl', s => rep(s, "esc(v.ligne.voir)", "esc('Voir')"), 'statique'],
];
(async () => {
  const base = epreuve(SRC).concat(await epreuveColle(SRC)), st = statique(SRC, pagesHtml);
  ok(base.length === 0, 'épreuve fonctionnelle et colle de la page : aucun écart' + (base.length ? ' : ' + base.join(' | ') : ''));
  ok(st.length === 0, 'épreuve statique : aucun écart' + (st.length ? ' : ' + st.join(' | ') : ''));
  for (const [nom, cible, mut, famille] of MUTANTS) {
    let tue; try {
      const src = Object.assign({}, SRC); src[cible] = mut(SRC[cible]); ok(src[cible] !== SRC[cible], 'ancre du mutant « ' + nom + ' » présente');
      const r = famille === 'statique' ? statique(src, pagesHtml) : epreuve(src).concat(await epreuveColle(src)); tue = r.length > 0;
    } catch (e) { tue = !/ancre absente/.test(e.message); if (!tue) ok(false, e.message); }
    ok(tue, 'mutant tué : ' + nom);
  }
  console.log('\n' + n + ' vérifications' + (echecs ? ', ' + echecs + ' échec(s)' : '')); process.exit(echecs ? 1 : 0);
})();
