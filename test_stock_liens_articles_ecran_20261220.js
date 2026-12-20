'use strict';
// STOCK-RAPPROCHEMENT-2, incrément E1 : bloc « Article de l'export » (fiche #675, §10 : règles R1 à R16 ; R14 à R16 sont groupées ici).
// Règle 12.10 : chaque règle a son épreuve et au moins un mutant qui la fait échouer. Un mutant est une copie modifiée d'un
// fichier source ; l'épreuve doit alors échouer. Une ancre absente du source fait échouer l'épreuve (le mutant ne mesurerait rien).
// Ce que cette épreuve NE prouve pas : la RLS réelle, le moteur de stock sur un lot réel, le rendu dans le navigateur et dans le
// shell desktop. Elle lit des réponses simulées, le texte des fichiers et le HTML produit par le module. Ces preuves restent à la
// recette de Guardian sur Test.
//
//   R1  Le bloc n'existe que pour un produit sans code-barres (même règle que le déclencheur : nullif(btrim(code_barres), '')).
//   R2  Aucune présélection ni suggestion par ressemblance de nom (mutant M8) ; la désignation n'entre pas dans la liste.
//   R3  Cas courant : un bouton « Choisir l'article », un article, une écriture ; aucun bouton « Valider ».
//   R4  Qui écrit : gérant, ou créateur autorisé (est_createur et acces_createur_autorise) ; les autres lisent, avec la phrase.
//   R5  Dix lignes visibles au plus.        R6  Le nombre n vient du serveur, jamais compté dans la page.
//   R7  Une écriture se prouve : une ligne touchée.   R8  Le retrait est confirmé dans la page, jamais par un dialogue natif.
//   R9  Aucun bouton sans destination, aucun bouton inactif.   R10 Tous les textes viennent du lexique.
//   R11 Jetons --t-*, aucune couleur en dur hors :root, rayons 12 et 8, aucune animation, aucun emoji.
//   R12 Même dernier lot que le moteur (texte de la migration 20261219130000).   R13 La page n'additionne rien (12.4).
//   R14 ?v= sur tout fichier ajouté.   R15 Recherche sans accents.   R16 Aucun refus de la base n'est muet.
//   B7  Le bloc n'ajoute aucune lecture au chargement initial de la page.
const fs = require('fs'), path = require('path'), vm = require('vm');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const SRC = { mod: lire('nexus-stock-liens-articles.js'), voc: lire('nexus-vocabulaire-stock-liens.js'), page: lire('NEXUS-Parametres-Inventaire-v1.html'),
  css: lire('nexus-stock-liens-articles.css'), mig: lire('supabase/migrations/20261219130000_stock_rapprochement_articles.sql') };

function charger(src, extra) {
  const ctx = vm.createContext(Object.assign({ module: { exports: {} }, console }, extra || {}));
  vm.runInContext(src, ctx);
  return ctx.module.exports;
}
// Client Supabase simulé : enregistre chaque appel ; `repond(table, q)` rend { data, error, count }.
function faux(repond) {
  const appels = [];
  const client = { appels, from(table) {
    const q = { table, ops: [] };
    const b = new Proxy({}, { get(_, k) {
      if (k === 'then') return (res, rej) => Promise.resolve(repond(table, q)).then(res, rej);
      return (...a) => { q.ops.push([k, ...a]); if (k === 'maybeSingle') return Promise.resolve(repond(table, q)); return b; };
    } });
    appels.push(q); return b;
  } };
  return client;
}
const eqOp = (q, col) => (q.ops.find(o => o[0] === 'eq' && o[1] === col) || [])[2];
const lignes = (n, depart) => Array.from({ length: n }, (_, i) => ({ numero_ligne: (depart || 0) + i + 1, statut: 'nouvelle', valeurs: { article: 'Article fictif ' + String((depart || 0) + i + 1).padStart(4, '0') } }));
const jours = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/([^:'"\\])\/\/.*$/gm, '$1');

// ---------- les épreuves : chacune rend vrai (verte) ou faux/lève (rouge) ----------
function epreuves(S) {
  const E = [];
  const ep = (nom, f) => E.push([nom, f]);
  const M = () => charger(S.mod), V = () => charger(S.voc);
  const vueBase = (o) => Object.assign({ produitId: 'p1', codeBarres: false, statut: 'ok', liens: [], ecriture: true, lot: 'ok', effet: null, confirmation: null, message: null, enEcriture: null,
    liste: { ouverte: false, statut: 'idle', n: 0, recherche: '', tri: 'az', tronque: false, construite: null } }, o || {});
  const listeVue = (N, n, arts, extra) => Object.assign({ ouverte: true, statut: 'ok', n, recherche: '', tri: 'az', tronque: false,
    construite: N.construireListe(arts, [], extra || {}) }, {});
  const arts = k => Array.from({ length: k }, (_, i) => ({ article: 'Article fictif ' + String(i + 1).padStart(4, '0'), nouveau: i % 3 === 0 }));
  const boutons = h => (h.match(/<button[^>]*>/g) || []);

  // R1
  ep('R1 règle du code-barres : null, vide, espaces, valeur', () => { const N = M();
    return N.aUnCodeBarres({ code_barres: null }) === false && N.aUnCodeBarres({ code_barres: '' }) === false && N.aUnCodeBarres({ code_barres: '   ' }) === false
      && N.aUnCodeBarres({ code_barres: '3001' }) === true && N.aUnCodeBarres(null) === false; });
  ep('R1 produit avec code-barres : aucun bloc', () => M().rendreBloc(vueBase({ codeBarres: true }), V()) === '');
  ep('R1 la page ne rend le bloc que par la règle du module', () => /codeBarres: !p \|\| NXL\.aUnCodeBarres\(p\)/.test(S.page) && /NXL\.rendreBloc\(nxlVue\(\), NXV\)/.test(S.page));
  // R2
  ep('R2 la désignation du produit ne change ni l\'ordre ni le marquage de la liste', () => { const N = M();
    const a = [{ article: 'Pain complet', nouveau: false }, { article: 'Alpha', nouveau: false }, { article: 'Zèbre', nouveau: false }];
    const x = N.construireListe(a, [], { designation: 'Pain complet', produit: { designation: 'Pain complet' } }).lignes.map(l => l.article);
    const y = N.construireListe(a, [], {}).lignes.map(l => l.article);
    const h = N.rendreResultats(vueBase({ liste: listeVue(N, 3, a, { designation: 'Pain complet' }) }), V());
    return JSON.stringify(x) === JSON.stringify(y) && x[0] === 'Alpha' && !/selected|checked|autofocus|aria-selected|aria-current|nxl-suggere|nxl-probable/.test(h); });
  ep('R2 aucune ressemblance dans le module : pas de ilike, similarity, levenshtein, motif %, ni désignation', () => {
    const m = jours(S.mod);
    return !/ilike|similarity|levenshtein|trigram|soundex|%\$\{|'%'|"%"/i.test(m) && !/designation/.test(m); });
  ep('R2 la page ne se sert de la désignation que pour nommer le produit déjà lié', () => {
    const g = glue(S.page); return (g.match(/designation/g) || []).length === 1 && /function nxlNomProduit\(id\) \{ const p = nxlProduit\(id\); return p \? p\.designation : ''; \}/.test(g); });
  // R3
  ep('R3 cas courant : un seul bouton « Choisir l\'article », aucun bouton Valider', () => { const N = M(), v = V();
    const h = N.rendreBloc(vueBase(), v); const b = boutons(h);
    return b.length === 1 && /data-nxl="choisir"/.test(b[0]) && !/valider|confirmer|enregistrer/i.test(h.replace(v.consigne, '')); });
  ep('R3 toucher un article écrit tout de suite, sans étape intermédiaire', () => /else if \(act === 'article'\) \{[^}]*nxlLier\(ligne\.article\);\s*\}/.test(glue(S.page)));
  // R4
  ep('R4 qui écrit : gérant, créateur autorisé ; jamais manager seul, créateur sans accord, ni doute', () => { const N = M();
    const c = (role, estCreateur, accesCreateur) => N.peutEcrire({ role, estCreateur, accesCreateur });
    return c('gerant', false, null) === true && c('manager', true, true) === true && c('manager', false, true) === false && c('manager', false, null) === false
      && c('manager', true, false) === false && c('manager', true, null) === false && c('manager', undefined, true) === false && N.peutEcrire(null) === false; });
  ep('R4 la lecture de l\'accord n\'est demandée qu\'à un créateur non gérant', () => { const N = M();
    return N.aBesoinAccesCreateur({ role: 'manager', estCreateur: true }) === true && N.aBesoinAccesCreateur({ role: 'gerant', estCreateur: true }) === false && N.aBesoinAccesCreateur({ role: 'manager', estCreateur: false }) === false; });
  ep('R4 lecture de l\'accord échouée : lecture seule', async () => { const N = M();
    const mauvais = faux(() => ({ data: null, error: { message: 'x' } })); const leve = { from() { throw new Error('réseau'); } };
    const bon = faux(() => ({ data: { acces_createur_autorise: true }, error: null }));
    return (await N.lireAccesCreateur(mauvais, 's')) === null && (await N.lireAccesCreateur(leve, 's')) === null && (await N.lireAccesCreateur(bon, 's')) === true
      && N.peutEcrire({ role: 'manager', estCreateur: true, accesCreateur: await N.lireAccesCreateur(mauvais, 's') }) === false; });
  ep('R4 la page lit est_createur de l\'employé, sans RPC, avec la source notée', () => { const g = glue(S.page);
    return /managerCourant\.est_createur === true/.test(g) && !/\.rpc\(/.test(g) && /équivalent au corps de je_suis_createur\(\)/.test(S.mod) && /lu par Guardian sur Test le 19\/12/.test(S.mod); });
  ep('R4 manager non gérant : lecture seule, aucun bouton d\'écriture, phrase une fois', () => { const N = M(), v = V();
    const sans = N.rendreBloc(vueBase({ ecriture: false }), v), avec = N.rendreBloc(vueBase({ ecriture: false, liens: [{ id: 'l1', article: 'Article fictif 0001' }] }), v);
    const une = h => h.split(v.droitManager).length === 2;
    return boutons(sans).length === 0 && boutons(avec).length === 0 && une(sans) && une(avec) && sans.includes(v.aucunLien) && avec.includes('Article fictif 0001'); });
  ep('R4 gérant ou créateur autorisé : écriture proposée', () => { const N = M(), v = V();
    const h = N.rendreBloc(vueBase({ ecriture: true, liens: [{ id: 'l1', article: 'Article fictif 0001' }] }), v); return /data-nxl="retirer"/.test(h) && !h.includes(v.droitManager); });
  ep('R4 la page n\'écrit ni ne retire sans le droit, même si un clic arrive', () => { const g = glue(S.page);
    return /async function nxlLier\(article\) \{\s*const cible = nxl;\s*if \(!cible \|\| cible\.enEcriture \|\| nxlEcriture\(\) !== true\) return;/.test(g) && /if \(!cible \|\| !lien \|\| nxlEcriture\(\) !== true\) return;/.test(g); });
  ep('R4 l\'accord du site n\'est lu qu\'une fois par la page', () => { const g = glue(S.page);
    return /if \(nxlAcces === undefined && NXL\.aBesoinAccesCreateur\(nxlContexteDroit\(\)\)\)/.test(g) && (g.match(/lireAccesCreateur/g) || []).length === 1; });
  // R5
  ep('R5 dix lignes au plus, quel que soit le lot', () => { const N = M(), v = V();
    return [0, 1, 10, 11, 214, 5000].every(k => { const L = listeVue(N, k, arts(k)); const h = N.rendreResultats(vueBase({ liste: L }), v);
      return (h.match(/<li>/g) || []).length <= 10 && (k <= 10 || (h.match(/<li>/g) || []).length === 10 || k === 0); }); });
  ep('R5 en recherche aussi : dix lignes au plus', () => { const N = M(); const c = N.construireListe(arts(300), [], { recherche: 'article' }); return c.lignes.length === 10 && c.depasse === true; });
  // R6
  ep('R6 n vient du serveur : count 214 pour dix lignes lues', async () => { const N = M(), v = V();
    const c = faux((t, q) => ({ data: lignes(10), error: null, count: 214 }));
    const r = await N.chargerArticlesDuLot(c, 'lot1');
    const h = N.rendreResultats(vueBase({ liste: { ouverte: true, statut: 'ok', n: r.n, recherche: '', tri: 'az', tronque: false, construite: N.construireListe(r.articles, [], {}) } }), v);
    return r.n === 214 && h.includes(v.dixSurN(214)); });
  ep('R6 sans nombre du serveur : erreur de lecture, pas un chiffre déduit des lignes', async () => { const N = M();
    const c = faux(() => ({ data: lignes(10), error: null, count: null })); try { await N.chargerArticlesDuLot(c, 'lot1'); return false; } catch (e) { return true; } });
  ep('R6 le libellé garde n du serveur, même quand la page ne montre que dix lignes', () => { const N = M(), v = V();
    const h = N.rendreResultats(vueBase({ liste: listeVue(N, 2882, arts(40)) }), v); return h.includes(v.dixSurN(2882)); });
  ep('R6 pagination : trois pages de 1000 pour 2 882 lignes, n lu une fois par page, plafond de 5 pages', async () => { const N = M();
    const c = faux((t, q) => { const r = q.ops.find(o => o[0] === 'range'); return { data: lignes(Math.min(1000, 2882 - r[1]), r[1]), error: null, count: 2882 }; });
    const r = await N.chargerArticlesDuLot(c, 'lot1');
    const c2 = faux((t, q) => { const r2 = q.ops.find(o => o[0] === 'range'); return { data: lignes(1000).map((l, i) => Object.assign({}, l, { valeurs: { article: 'X' + r2[1] + '-' + i } })), error: null, count: 9000 }; });
    const r2 = await N.chargerArticlesDuLot(c2, 'lot1');
    return c.appels.length === 3 && r.articles.length === 2882 && c2.appels.length === 5 && r2.tronque === true; });
  // R7
  ep('R7 une écriture sans ligne touchée n\'est jamais un succès', async () => { const N = M();
    const vide = faux(() => ({ data: [], error: null })); const a = await N.creerLien(vide, 's', 'p', 'Article'); const b = await N.retirerLien(vide, 'l');
    const bon = faux(() => ({ data: [{ id: 'l1', produit_id: 'p', article: 'Article' }], error: null })); const c = await N.creerLien(bon, 's', 'p', 'Article'); const d = await N.retirerLien(bon, 'l1');
    return a.cle === 'droit' && b.cle === 'droit' && c.cle === null && c.lien.id === 'l1' && d.cle === null; });
  ep('R7 l\'écriture demande la ligne touchée (.select)', async () => { const N = M();
    const c = faux(() => ({ data: [{ id: 'l1' }], error: null })); await N.creerLien(c, 's', 'p', 'A'); await N.retirerLien(c, 'l1');
    return c.appels.every(q => q.ops.some(o => o[0] === 'select')) && c.appels[0].ops.some(o => o[0] === 'insert' && o[1].site === 's' && o[1].produit_id === 'p' && o[1].article === 'A') && c.appels[1].ops.some(o => o[0] === 'delete'); });
  // R8
  ep('R8 retrait : « Retirer le lien » ouvre une confirmation dans la page, il ne retire pas', () => { const N = M(), v = V();
    const lien = [{ id: 'l1', article: 'Article fictif 0001' }];
    const sans = N.rendreBloc(vueBase({ liens: lien }), v), avec = N.rendreBloc(vueBase({ liens: lien, confirmation: 'l1' }), v);
    return !/data-nxl="retrait-oui"/.test(sans) && /data-nxl="retrait-oui"/.test(avec) && /data-nxl="retrait-non"/.test(avec) && avec.includes(v.confirmerRetraitDernier('Article fictif 0001')); });
  ep('R8 la page ne retire qu\'après la confirmation et n\'utilise aucun dialogue natif', () => { const g = glue(S.page);
    return /act === 'retirer'\) \{ nxl\.confirmation = el\.dataset\.lien;/.test(g) && /act === 'retrait-oui'\) nxlRetirer\(/.test(g) && !/\b(confirm|alert|prompt)\s*\(/.test(g); });
  ep('R8 le dernier lien et un lien parmi d\'autres se disent différemment', () => { const v = V(); return v.confirmerRetrait('A') !== v.confirmerRetraitDernier('A'); });
  // R9
  ep('R9 toute action émise a son gestionnaire ; aucun bouton inactif', () => { const N = M(), v = V(), g = glue(S.page);
    const lien = [{ id: 'l1', article: 'Article fictif 0001' }];
    const vues = [vueBase(), vueBase({ liens: lien, confirmation: 'l1' }), vueBase({ statut: 'erreur' }), vueBase({ liste: listeVue(N, 12, arts(12)) }),
      vueBase({ liste: { ouverte: true, statut: 'erreur', n: 0, recherche: '', tri: 'az', tronque: false, construite: null } }), vueBase({ ecriture: false })];
    const emises = new Set(); let inactif = false;
    vues.forEach(vu => { const h = N.rendreBloc(vu, v) + N.rendreListe(vu, v); (h.match(/data-nxl="([a-z-]+)"/g) || []).forEach(x => emises.add(x.slice(10, -1))); if (/disabled/.test(h)) inactif = true; });
    const traitees = new Set(); (g.match(/act === '([a-z-]+)'/g) || []).forEach(x => traitees.add(x.slice(9, -1)));
    ['resultats', 'recherche', 'tri'].forEach(x => traitees.add(x));
    return !inactif && [...emises].every(a => traitees.has(a)) && emises.size >= 8; });
  // R10
  ep('R10 le module n\'écrit aucune phrase française en dur', () => litteraux(S.mod.split('\n').filter(l => !/throw new Error/.test(l)).join('\n')).every(x => !phrase(x)));
  ep('R10 le lexique : aucun tiret cadratin, aucun emoji, la tournure de Guardian est intacte', () => { const v = V();
    const tout = Object.values(v).map(x => typeof x === 'function' ? x(12, '19/12/2026') + x('Nom') : x).join('\n');
    return !/[—–]/.test(tout) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(tout) && v.consigne === 'Ce produit n’a pas de code-barres : dites quel article du dernier export lui correspond.' && v.droitManager === 'Seul le gérant modifie les liens.'; });
  ep('R10 la page n\'écrit aucune phrase du bloc en dur', () => litteraux(glue(S.page).split('\n').filter(l => !/console\.error/.test(l)).join('\n')).every(x => !phrase(x)));
  // R11
  ep('R11 feuille : couleurs seulement dans :root, rayons 12 et 8, aucune animation', () => { const css = S.css.replace(/\/\*[\s\S]*?\*\//g, '');
    const horsRoot = css.replace(/:root\{[^}]*\}/, '');
    const rayons = (horsRoot.match(/border-radius:\s*([^;}]+)/g) || []).map(x => x.split(':')[1].trim());
    return !/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(horsRoot) && rayons.length >= 5 && rayons.every(r => r === '12px' || r === '8px')
      && !/animation|transition|@keyframes/.test(css) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(css)
      && (horsRoot.match(/(?:^|[;{\s])(?:color|background|border-color|outline)\s*:\s*([^;}]+)/g) || []).every(d => /var\(--t-/.test(d) || /transparent|none|inherit/.test(d)); });
  ep('R11 feuille : jetons --t-* définis et utilisés', () => { const css = S.css; return /--t-panel:/.test(css) && /--t-line:/.test(css) && /--t-text:/.test(css) && (css.match(/var\(--t-/g) || []).length >= 15; });
  ep('R11 balisage du bloc : aucun emoji, aucun style en ligne', () => { const N = M(), v = V();
    const h = N.rendreBloc(vueBase({ liens: [{ id: 'l1', article: 'A' }], confirmation: 'l1' }), v) + N.rendreListe(vueBase({ liste: listeVue(N, 12, arts(12)) }), v) + N.rendreBloc(vueBase({ ecriture: false }), v) + N.rendreBloc(vueBase({ lot: 'aucun' }), v);
    return !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(h) && !/style=/.test(h); });
  // R12
  ep('R12 même dernier lot que le moteur : intention, statut, ordre, lignes valides, lus dans la migration', () => { const N = M(), m = S.mig.replace(/\s+/g, ' ');
    const cte = (m.match(/dernier_export as materialized \(([^)]*)\)/) || [])[1] || '';
    const lignesOk = (m.match(/where r\.statut in \(([^)]*)\)/) || [])[1] || '';
    return new RegExp("b\\.intention='" + N.LOT.intention + "'").test(cte) && new RegExp("b\\.statut='" + N.LOT.statut + "'").test(cte)
      && cte.includes('order by ' + N.LOT.ordre.map(([c, asc]) => 'b.' + c + (asc ? '' : ' desc')).join(',')) && /limit 1/.test(cte)
      && lignesOk.replace(/'/g, '').split(/\s*,\s*/).sort().join() === N.LOT.statutsLignes.slice().sort().join(); });
  ep('R12 la requête du lot suit la règle : filtres et deux tris décroissants', async () => { const N = M();
    const c = faux(() => ({ data: [{ id: 'lot1' }], error: null })); const lot = await N.chargerDernierLot(c, 'site-test'); const q = c.appels[0];
    const ordres = q.ops.filter(o => o[0] === 'order').map(o => o[1] + ':' + o[2].ascending);
    return lot.id === 'lot1' && q.table === 'import_batches' && eqOp(q, 'site') === 'site-test' && eqOp(q, 'intention') === 'stock_theorique' && eqOp(q, 'statut') === 'published'
      && ordres.join() === 'date_releve:false,publie_le:false' && q.ops.some(o => o[0] === 'limit' && o[1] === 1); });
  ep('R12 les lignes lues sont les seules valides', async () => { const N = M();
    const c = faux(() => ({ data: [], error: null, count: 0 })); await N.chargerArticlesDuLot(c, 'lot1'); const q = c.appels[0]; const inn = q.ops.find(o => o[0] === 'in');
    return q.table === 'import_row_results' && eqOp(q, 'batch_id') === 'lot1' && inn[2].join() === 'nouvelle,connue_modifiee,connue_identique'; });
  ep('R12 articlesDuLot : rejetées et doublons exclus, noms vides écartés, un seul par nom', () => { const N = M();
    const a = N.articlesDuLot([{ statut: 'nouvelle', valeurs: { article: ' Pain  A ' } }, { statut: 'rejetee', valeurs: { article: 'B' } }, { statut: 'doublon_fichier', valeurs: { article: 'C' } },
      { statut: 'connue_identique', valeurs: { article: 'Pain A' } }, { statut: 'connue_modifiee', valeurs: { article: '   ' } }, { statut: 'connue_modifiee', valeurs: { article: 'D' } }]);
    return a.map(x => x.article).join('|') === 'Pain A|D' && a[0].nouveau === true; });
  ep('R12 choisirDernierLot : date de relevé d\'abord, publication ensuite, lots non publiés écartés', () => { const N = M();
    const l = (id, d, p, st, site) => ({ id, date_releve: d, publie_le: p, statut: st || 'published', intention: 'stock_theorique', site: site || 's' });
    const r = N.choisirDernierLot([l('ancien-republie', '2026-12-10', '2026-12-19T10'), l('recent', '2026-12-18', '2026-12-18T09'), l('recent2', '2026-12-18', '2026-12-18T11'),
      l('remplace', '2026-12-19', '2026-12-19T09', 'superseded'), l('autre-site', '2026-12-19', '2026-12-19T09', 'published', 'x')], 's');
    return r.id === 'recent2'; });
  // R13
  ep('R13 l\'effet est lu du moteur tel quel : aucune somme dans la page', () => { const N = M(), v = V();
    const etat = { rapprochement: 'liste_articles', stock_theorique: 12, articles_lies_nb: 2, articles_lies_presents: 2, dernier_export_date: '2026-12-19' };
    return N.phraseEffet(etat, v) === v.effetSomme(12, '19/12/2026') && N.phraseEffet(Object.assign({}, etat, { articles_lies_nb: 1 }), v) === v.effet(12, '19/12/2026') && N.phraseEffet({ rapprochement: 'liste_absente' }, v) === v.listeAbsente
      && N.phraseEffet({ rapprochement: 'aucun', stock_theorique: 0 }, v) === v.effetIndisponible && N.phraseEffet(null, v) === v.effetIndisponible; });
  ep('R13 jamais un zéro inventé : sans quantité du moteur, « non disponible »', () => { const N = M(), v = V();
    return N.phraseEffet({ rapprochement: 'liste_articles', stock_theorique: null }, v) === v.effetIndisponible && N.phraseEffet({ rapprochement: 'liste_articles' }, v) === v.effetIndisponible; });
  ep('R13 ni le module ni la page ne font de calcul sur les quantités', () => { const code = jours(S.mod) + '\n' + jours(glue(S.page));
    return !/\.reduce\(|stock_theorique\s*[-+*\/]|[-+*\/]\s*[A-Za-z_.]*stock_theorique|quantite_theorique\s*[-+*\/]/.test(code) && !/quantite_theorique/.test(jours(glue(S.page))); });
  ep('R13 la page lit l\'effet du moteur et vide son cache après une écriture', () => { const g = glue(S.page);
    return /NexusStock\.chargerProduit\(siteId, cible\.produitId\)/.test(g) && (g.match(/NexusStock\.invaliderCache\(siteId\)/g) || []).length === 2; });
  // R14
  ep('R14 chaque fichier ajouté est chargé avec ?v= (une version datée en source, une empreinte après construction)', () => {
    const vs = FICHIERS.map(f => (S.page.match(new RegExp(f.replace(/\./g, '\\.') + '\\?v=([0-9a-z-]+)')) || [])[1]);
    const source = vs.every(v => v && /^\d{8}[a-z0-9]+$/.test(v));
    return vs.every(Boolean) && (source || vs.every(v => /^[0-9a-f]{8,}$/.test(v))) && /nexus-stock-moteur\.js\?v=[0-9a-z-]+/.test(S.page); });
  ep('R14 les scripts du bloc sont chargés avant leur usage et la feuille dans le head', () => { const p = S.page;
    return p.indexOf('nexus-vocabulaire-stock-liens.js') < p.indexOf('nexus-stock-liens-articles.js') && p.indexOf('nexus-stock-liens-articles.css') < p.indexOf('</head>') && p.indexOf('nexus-stock-liens-articles.js') < p.indexOf('<body'); });
  // R15
  ep('R15 la recherche ignore accents et casse ; elle ne perd jamais le focus (zone des résultats seule)', () => { const N = M(), g = glue(S.page);
    const a = [{ article: 'Éclair fictif', nouveau: false }, { article: 'Pain fictif', nouveau: false }];
    const c = N.construireListe(a, [], { recherche: ' ECLAIR ' });
    return c.lignes.length === 1 && c.lignes[0].article === 'Éclair fictif' && /function nxlRendreResultats\(\)/.test(g) && /nxlReconstruireListe\(\); nxlRendreResultats\(\);/.test(g); });
  ep('R15 un change qui suit un input de même valeur ne réécrit pas la liste (le premier toucher n\'est pas perdu)', async () => { const b = await banc(S);
    return b.apresInput === b.n0 + 1 && b.apresChange === b.apresInput && b.apresInputIdentique === b.apresChange && b.apresTri === b.apresChange + 1 && b.apresTriIdentique === b.apresTri; });
  ep('R15 aucun écouteur du bloc ne réécrit la liste entre l\'appui et le relâchement : ni blur, ni focusout, ni pointerdown, ni mousedown, ni touchstart', () => { const p = S.page;
    const i = p.indexOf('const nxlRacineContenu');
    const ecoutes = (p.match(/nxlRacineContenu\.addEventListener\('([a-z]+)'/g) || []).map(x => x.split("'")[1]).sort().join();
    return i > 0 && ecoutes === 'change,click,input,keydown,pointercancel,pointerdown,pointerup' && !/\b(blur|focusout|pointerdown|pointerup|pointercancel|mousedown|touchstart)\b/.test(glue(p)); });
  ep('R2b le contraste du bouton « Retirer le lien » est d\'au moins 4,5 contre 1, lu dans la feuille du bloc, sans toucher aux autres btn-ghost', () => { const css = S.css.replace(/\/\*[\s\S]*?\*\//g, '');
    const hex = nom => (css.match(new RegExp(nom + ':var\\([^,]+,(#[0-9A-Fa-f]{6})\\)')) || [])[1];
    const lum = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const rapport = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const regle = css.match(/(?:^|\n)\.nxl \.btn-ghost\{([^}]*)\}/); if (!regle) return false;
    const jeton = (regle[1].match(/(?:^|[;\s])color:\s*var\((--t-[a-z-]+)\)/) || [])[1]; const texte = jeton && hex(jeton);
    const fonds = ['--t-panel', '--t-raised'].map(hex);
    const nonScope = (css.match(/(?<!\.nxl )\.btn-ghost/g) || []);
    return !!texte && fonds.every(f => f && rapport(texte, f) >= 4.5) && nonScope.length === 0; });
  // E2 : second article, absents du dernier export, liens orphelins (B6)
  const un = [{ id: 'l1', article: 'Article fictif 0001' }], deux = un.concat([{ id: 'l2', article: 'Article fictif 0002' }]);
  const etatMoteur = (extra) => Object.assign({ rapprochement: 'liste_articles', stock_theorique: 12, articles_lies_nb: 1, articles_lies_absents: [], dernier_export_date: '2026-12-19' }, extra || {});
  ep('E2 second article : action secondaire (btn-ghost), jamais avant le premier lien, jamais pour qui ne peut pas écrire, jamais sans export', () => { const N = M(), v = V();
    const h1 = N.rendreBloc(vueBase({ liens: un }), v), h0 = N.rendreBloc(vueBase(), v), hm = N.rendreBloc(vueBase({ liens: un, ecriture: false }), v);
    const second = boutons(h1).filter(b => /data-nxl="second"/.test(b));
    return second.length === 1 && /class="btn-ghost nxl-second"/.test(second[0]) && !/btn-primary/.test(h1) && !/data-nxl="choisir"/.test(h1) && h1.includes(v.second)
      && !/data-nxl="second"/.test(h0) && /data-nxl="choisir"/.test(h0) && !/data-nxl="(second|choisir|retirer)"/.test(hm)
      && N.rendreBloc(vueBase({ liens: deux }), v).includes(v.autre) && !/data-nxl="second"/.test(N.rendreBloc(vueBase({ liens: un, lot: 'aucun' }), v))
      && N.rendreBloc(vueBase({ liens: un, lot: 'aucun' }), v).includes(v.aucunExport); });
  ep('E2 la liste du second article : l\'article déjà lié à ce produit n\'est plus un choix, celui d\'un autre produit reste en texte, rien n\'est présélectionné', () => { const N = M(), v = V(), a = arts(12);
    const liens = [{ produit_id: 'p1', article: 'Article fictif 0001' }, { produit_id: 'p2', article: 'Article fictif 0002' }];
    const c = N.construireListe(a, liens, { produitId: 'p1', nomProduit: () => 'Autre produit' });
    const h = N.rendreBloc(vueBase({ liens: un, liste: Object.assign(listeVue(N, 12, a, { produitId: 'p1' }), { construite: c }) }), v);
    return !c.lignes.some(l => l.article === 'Article fictif 0001') && c.lignes.find(l => l.article === 'Article fictif 0002').lie.produitId === 'p2'
      && N.construireListe(a, liens, {}).lignes.some(l => l.article === 'Article fictif 0001') && /data-nxl="resultats"/.test(h) && /id="nxl-liste-p1"/.test(h) && !/aria-selected|checked|autofocus/.test(h); });
  ep('E2 absent du dernier export : écrit sur la ligne, jamais bloquant (retrait et second article restent), compté une fois sans plus quand il n\'y a qu\'un lien', () => { const N = M(), v = V();
    const h = N.rendreBloc(vueBase({ liens: deux, absents: ['Article fictif 0002'], effet: 'Stock' }), v);
    const lignes = h.match(/<li class="nxl-lien">.*?<\/li>/g) || [];
    const h1 = N.rendreBloc(vueBase({ liens: un, absents: ['Article fictif 0001'] }), v);
    return lignes.length === 2 && !lignes[0].includes(v.absentExport) && lignes[1].includes(v.absentExport) && (h.match(/data-nxl="retirer"/g) || []).length === 2 && /data-nxl="second"/.test(h)
      && !/disabled|aria-disabled/.test(h) && h.includes(v.absentsNb(1)) && h1.includes(v.absentExport) && !h1.includes(v.absentsNb(1)) && /data-nxl="retirer"/.test(h1) && /data-nxl="second"/.test(h1); });
  ep('E2 les absents sont lus du moteur : la page ne compare aucun nom à la liste du lot', () => { const N = M(), g = jours(glue(S.page));
    return N.absentsDe(etatMoteur({ articles_lies_absents: [' Article  fictif 0002 '] })).join('|') === 'Article fictif 0002' && N.absentsDe(null).length === 0
      && N.absentsDe({ rapprochement: 'aucun', articles_lies_absents: ['x'] }).length === 0 && N.absentsDe({ rapprochement: 'liste_articles' }).length === 0
      && /cible\.absents = NXL\.absentsDe\(etat\)/.test(g) && !/\.articles\.(some|find|filter|includes|indexOf|map)\(/.test(g); });
  ep('E2 lien orphelin : phrase, liens et retrait pour qui écrit, la phrase de droit sinon ; ni choix, ni effet, ni signalement d\'absence ; rien sans lien', () => { const N = M(), v = V();
    const o = N.rendreBloc(vueBase({ codeBarres: true, liens: un, absents: ['Article fictif 0001'], effet: 'Stock' }), v);
    const m = N.rendreBloc(vueBase({ codeBarres: true, liens: un, ecriture: false }), v);
    const c = N.rendreBloc(vueBase({ codeBarres: true, liens: un, confirmation: 'l1' }), v);
    return o.includes(v.orphelin) && o.includes('Article fictif 0001') && /data-nxl="retirer"/.test(o) && !/data-nxl="(choisir|second|resultats)"/.test(o) && !o.includes(v.consigne)
      && !/nxl-effet/.test(o) && !o.includes(v.absentExport) && m.includes(v.orphelin) && m.includes(v.droitManager) && !/data-nxl="retirer"/.test(m)
      && /data-nxl="retrait-oui"/.test(c) && N.rendreBloc(vueBase({ codeBarres: true, liens: [] }), v) === '' && N.rendreBloc(vueBase({ codeBarres: true, liens: un, statut: 'chargement' }), v) === ''; });
  ep('E2 contraste : « absent du dernier export » et la phrase du lien orphelin, d\'au moins 4,5 contre 1, le second article sans couleur propre', () => { const css = S.css.replace(/\/\*[\s\S]*?\*\//g, '');
    const hex = nom => (css.match(new RegExp(nom + ':var\\([^,]+,(#[0-9A-Fa-f]{6})\\)')) || [])[1];
    const lum = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255).map(x => (x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4))); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const rapport = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const couleur = sel => { const m = css.match(new RegExp('(?:^|\\n)' + sel.replace(/\./g, '\\.') + '\\{(?:[^}]*[;\\s])?color:\\s*var\\((--t-[a-z-]+)\\)')); return m && hex(m[1]); };
    const absent = couleur('.nxl-absent'), orphelin = couleur('.nxl-orphelin');
    return !!absent && !!orphelin && rapport(absent, hex('--t-raised')) >= 4.5 && rapport(orphelin, hex('--t-panel')) >= 4.5 && !/\.nxl-second\{[^}]*color/.test(css); });
  ep('E2 les gestionnaires d\'appui notent seulement l\'appui : aucune écriture dans le bloc', () => { const g = jours(glue(S.page));
    const corps = nom => (g.match(new RegExp('function ' + nom + '\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}')) || [''])[0];
    const d = corps('nxlAppuiDebut') + corps('nxlAppuiFin');
    return d.length > 80 && !/nxlRendre|innerHTML|nxlEcrireBloc|nxlCharger|nxlLier/.test(d) && /function nxlRendre\(\) \{\s*if \(nxlAppui\) \{ nxlEnAttente = true; return; \}/.test(g); });
  ep('E2 un produit à code-barres : la page lit ses liens, montre l\'orphelin, retire sur confirmation, ne lit ni le lot ni le moteur', async () => {
    const m = await monde(S, { produit: 'p2', produits: [{ id: 'p2', designation: 'Produit fictif', code_barres: '3001' }], liens: [{ id: 'l9', produit_id: 'p2', article: 'Article fictif 0001' }] });
    m.T.ouvrir('p2'); await m.attendre(40); const h = m.html(); const v = V();
    m.clic('retirer', { lien: 'l9' }); await m.attendre(20); const confirme = /data-nxl="retrait-oui"/.test(m.html());
    m.clic('retrait-oui', { lien: 'l9' }); await m.attendre(60);
    const sans = await monde(S, { produit: 'p3', produits: [{ id: 'p3', designation: 'Produit fictif', code_barres: '3001' }], liens: [] }); sans.T.ouvrir('p3'); await sans.attendre(40);
    return h.includes(v.orphelin) && /data-nxl="retirer"/.test(h) && !/data-nxl="(choisir|second)"/.test(h) && confirme && m.html() === '' && sans.html() === ''
      && !m.client.appels.some(q => q.table === 'import_batches' || q.table === 'import_row_results') && m.lecturesMoteur.n === 0 && m.client.appels.some(q => q.ops.some(o => o[0] === 'delete')); });
  ep('E2 second article de bout en bout : le lot n\'est lu qu\'à la demande, la liste écarte l\'article déjà lié, le choix écrit le lien', async () => {
    const m = await monde(S, { liens: [{ id: 'l1', produit_id: 'p1', article: 'Article fictif 0001' }], moteurImmediat: true, etat: etatMoteur() });
    m.T.ouvrir('p1'); await m.attendre(40); const avant = m.html(); const lotLu = () => m.client.appels.some(q => q.table === 'import_batches');
    const sansLot = !lotLu() && /data-nxl="second"/.test(avant) && !/id="nxl-liste-p1"/.test(avant);
    m.clic('second'); await m.attendre(80); const h = m.html();
    const noms = (h.match(/data-nxl="article"[^>]*>([^<]*)</g) || []).map(x => x.replace(/^.*>/, '').replace('<', ''));
    m.clic('article', { i: '0' }); await m.attendre(60);
    return sansLot && lotLu() && /nxl-liste-p1/.test(h) && noms.length === 10 && !noms.includes('Article fictif 0001') && noms[0] === 'Article fictif 0002'
      && m.client.appels.some(q => q.table === 'stock_rapprochement_articles' && q.ops.some(o => o[0] === 'insert' && o[1].article === 'Article fictif 0002')); });
  ep('E2 aucune réécriture du bloc entre l\'appui et le relâchement, même si la lecture du moteur se termine pendant l\'appui : le toucher n\'est pas perdu', async () => {
    const m = await monde(S, { liens: [{ id: 'l1', produit_id: 'p1', article: 'Article fictif 0001' }] });
    m.T.ouvrir('p1'); await m.attendre(40); const avant = m.racine.ecritures; m.appui();
    m.rendreMoteur(etatMoteur()); await m.attendre(40); const pendant = m.racine.ecritures; const sansEffet = !m.html().includes(V().effet(12, '19/12/2026'));
    m.relache(); m.clic('second'); await m.attendre(120);
    return pendant === avant && sansEffet && /nxl-liste-p1/.test(m.html()) && m.html().includes(V().effet(12, '19/12/2026')); });
  ep('E2 un appui annulé (défilement) rend la main : la réécriture en attente est jouée ; un appui hors du bloc ne retient rien', async () => {
    const m = await monde(S, { liens: [{ id: 'l1', produit_id: 'p1', article: 'Article fictif 0001' }] });
    m.T.ouvrir('p1'); await m.attendre(40); const avant = m.racine.ecritures; m.appui(); m.rendreMoteur(etatMoteur()); await m.attendre(40);
    const retenu = m.racine.ecritures === avant; m.relache(); await m.attendre(150);
    const n = await monde(S, { liens: [{ id: 'l1', produit_id: 'p1', article: 'Article fictif 0001' }] });
    n.T.ouvrir('p1'); await n.attendre(40); const avantN = n.racine.ecritures; n.dehors(); n.rendreMoteur(etatMoteur()); await n.attendre(40);
    return retenu && m.html().includes(V().effet(12, '19/12/2026')) && n.racine.ecritures > avantN; });
  ep('E2 un nom lié se compare par normeBase des deux côtés : espaces différents = même article, casse différente = autre article (comme la base)', () => { const N = M(), a = arts(12).map((x, i) => (i < 3 ? { article: x.article.replace(' ', '  ') + ' ', nouveau: false } : x));   // l'export peut arriver non normalisé
    const liens = [{ produit_id: 'p1', article: '  Article   fictif 0001 ' }, { produit_id: 'p2', article: ' Article fictif  0002' }, { produit_id: 'p1', article: 'ARTICLE FICTIF 0003' }];
    const c = N.construireListe(a, liens, { produitId: 'p1', nomProduit: () => 'Autre produit' });
    const sans = N.construireListe(a, liens, { nomProduit: () => 'Autre produit' });
    return !c.lignes.some(l => l.article === 'Article fictif 0001') && c.lignes.find(l => l.article === 'Article fictif 0002').lie.produitId === 'p2'
      && c.lignes.find(l => l.article === 'Article fictif 0003').lie === null && sans.lignes.find(l => l.article === 'Article fictif 0001').lie.produitId === 'p1'; });
  ep('E2 après un lien fait avec un filtre actif, la réouverture donne la liste complète, le champ vide et la ligne « 10 premiers articles sur n »', async () => {
    const m = await monde(S, { moteurImmediat: true, etat: etatMoteur() }); const v = V();
    m.T.ouvrir('p1'); await m.attendre(40); m.clic('choisir'); await m.attendre(80);
    m.T.saisie({ type: 'input', target: { value: 'fictif 000', dataset: { nxl: 'recherche' }, matches: () => true } });
    const filtree = m.zone.innerHTML;
    m.clic('article', { i: '0' }); await m.attendre(60); m.clic('second'); await m.attendre(80);
    const h = m.html(); const boutons = (h.match(/data-nxl="article"/g) || []).length;
    return filtree.includes('data-nxl="article"') && h.includes('id="nxl-liste-p1"') && /data-nxl="recherche"[^>]*value=""/.test(h) && h.includes(v.dixSurN(12)) && boutons === 10 && !/data-nxl="article"[^>]*>Article fictif 0001</.test(h) && /data-nxl="article"[^>]*>Article fictif 0002</.test(h); });
  ep('E2 retrait d\'un des deux liens : l\'effet est relu du moteur (cache vidé) et affiché ; retrait du dernier : plus de ligne d\'effet, aucune relecture', async () => {
    const m = await monde(S, { liens: [{ id: 'a', produit_id: 'p1', article: 'Article fictif 0001' }, { id: 'b', produit_id: 'p1', article: 'Article fictif 0002' }],
      lectures: [etatMoteur({ stock_theorique: 276, articles_lies_nb: 2 }), etatMoteur({ stock_theorique: 60, articles_lies_nb: 1 }), etatMoteur({ stock_theorique: 0 })] });
    const v = V(); m.T.ouvrir('p1'); await m.attendre(40); const avant = m.html().includes(v.effetSomme(276, '19/12/2026'));
    m.clic('retirer', { lien: 'a' }); await m.attendre(20); m.clic('retrait-oui', { lien: 'a' }); await m.attendre(80);
    const h = m.html(); const lectures = m.lecturesMoteur.n;
    m.clic('retirer', { lien: 'b' }); await m.attendre(20); m.clic('retrait-oui', { lien: 'b' }); await m.attendre(80);
    return avant && h.includes(v.effet(60, '19/12/2026')) && !h.includes('Article fictif 0001') && lectures === 2 && m.lecturesMoteur.n === 2 && !/nxl-effet/.test(m.html()); });
  ep('E2 deux lectures du moteur se croisent (ouverture, puis retrait) : la plus récente gagne', async () => {
    let r1, r2; const P1 = new Promise(r => { r1 = r; }), P2 = new Promise(r => { r2 = r; });
    const m = await monde(S, { liens: [{ id: 'a', produit_id: 'p1', article: 'Article fictif 0001' }, { id: 'b', produit_id: 'p1', article: 'Article fictif 0002' }], lectures: [P1, P2] });
    const v = V(); m.T.ouvrir('p1'); await m.attendre(40);
    m.clic('retirer', { lien: 'a' }); await m.attendre(20); m.clic('retrait-oui', { lien: 'a' }); await m.attendre(60);
    r2(etatMoteur({ stock_theorique: 60 })); await m.attendre(40); r1(etatMoteur({ stock_theorique: 276, articles_lies_nb: 2 })); await m.attendre(40);
    return m.html().includes(v.effet(60, '19/12/2026')) && !m.html().includes('276'); });
  ep('R15 tri « nouveaux d\'abord » : les nouvelles lignes en tête, puis ordre alphabétique', () => { const N = M();
    const a = [{ article: 'B', nouveau: false }, { article: 'C', nouveau: true }, { article: 'A', nouveau: false }, { article: 'D', nouveau: true }];
    return N.construireListe(a, [], { tri: 'nouveaux' }).lignes.map(l => l.article).join() === 'C,D,A,B' && N.construireListe(a, [], { tri: 'az' }).lignes.map(l => l.article).join() === 'A,B,C,D'; });
  ep('R15 un article déjà lié est du texte avec sa raison, jamais un bouton', () => { const N = M(), v = V();
    const c = N.construireListe([{ article: 'Article fictif 0001', nouveau: false }, { article: 'Article fictif 0002', nouveau: false }], [{ produit_id: 'p9', article: ' Article fictif 0001 ' }], { nomProduit: id => 'Produit fictif ' + id });
    const h = N.rendreResultats(vueBase({ liste: { ouverte: true, statut: 'ok', n: 2, recherche: '', tri: 'az', tronque: false, construite: c } }), v);
    return c.lignes[0].lie.nom === 'Produit fictif p9' && h.includes(v.dejaLieAutre('Produit fictif p9')) && boutons(h).length === 1; });
  // R16
  ep('R16 chaque refus de la base a sa phrase', () => { const N = M(), v = V(); const cl = (code, message) => N.classerErreurEcriture({ code, message }, null, false);
    const cles = [cl('42501', ''), cl('23505', ''), cl('23514', 'Un produit avec code-barres ne se lie pas'), cl('23503', ''), cl('XX000', 'réseau'), N.classerErreurEcriture({ code: 'XX000' }, null, true)];
    const ph = cles.map(k => N.phraseErreur(v, k, 'Produit fictif'));
    return cles.join() === 'droit,dejaLie,codeBarres,produit,ecriture,retrait' && ph.every(p => typeof p === 'string' && p.length > 10) && new Set(ph).size === 6 && ph[1].includes('Produit fictif')
      && N.classerErreurEcriture({ code: '23514', message: 'Le produit n\'appartient pas au site du lien.' }, null, false) === 'ecriture'; });
  ep('R16 la page dit toujours le refus, sans alerte native', () => { const g = glue(S.page);
    return /cible\.message = NXL\.phraseErreur\(NXV, r\.cle, nom\);/.test(g) && /cible\.message = NXL\.phraseErreur\(NXV, r\.cle, ''\);/.test(g) && /role="alert"/.test(S.mod); });
  ep('R16 une erreur de lecture se dit et se réessaie', () => { const N = M(), v = V();
    const a = N.rendreBloc(vueBase({ statut: 'erreur' }), v); const b = N.rendreBloc(vueBase({ liste: { ouverte: true, statut: 'erreur', n: 0, recherche: '', tri: 'az', tronque: false, construite: null } }), v);
    return a.includes(v.erreurLecture) && !/hidden|disabled/.test(a + b) && /reessayer-liens/.test(a) && b.includes(v.erreurLecture) && /data-nxl="reessayer"/.test(b); });
  ep('états : chargement, aucun lot, liste vide', () => { const N = M(), v = V();
    return N.rendreBloc(vueBase({ statut: 'chargement' }), v).includes(v.chargementLiens) && N.rendreBloc(vueBase({ lot: 'aucun' }), v).includes(v.aucunExport) && !/data-nxl="choisir"/.test(N.rendreBloc(vueBase({ lot: 'aucun' }), v))
      && N.rendreResultats(vueBase({ liste: { ouverte: true, statut: 'ok', n: 0, recherche: '', tri: 'az', tronque: false, construite: N.construireListe([], [], {}) } }), v).includes(v.exportVide)
      && N.rendreResultats(vueBase({ liste: { ouverte: true, statut: 'chargement', n: 0, recherche: '', tri: 'az', tronque: false, construite: null } }), v).includes(v.chargementArticles); });
  // B7
  ep('B7 aucune lecture du bloc au chargement initial de la page', () => { const p = S.page;
    const i = p.indexOf('nexusRequireAuth().then'); const j = p.indexOf(']);', i); const init = p.slice(i, j);
    return i > 0 && !/chargerLiensSite|chargerDernierLot|lireAccesCreateur|chargerArticlesDuLot|NexusStock|nxl/i.test(init); });
  ep('B7 le bloc ne se charge qu\'à l\'ouverture d\'un produit, depuis un seul appel', () => { const p = S.page, g = glue(p);
    return (p.match(/nxlSurOuvertureProduit\(/g) || []).length === 2 && /ligneProduitOuverte = ligneProduitOuverte === id \? null : id;\s*dupliquerVersOuvertPour = null;\s*nxlSurOuvertureProduit\(ligneProduitOuverte\);/.test(p)
      && /function nxlSurOuvertureProduit\(produitId\) \{\s*nxl = null;\s*const p = produitId \? nxlProduit\(produitId\) : null;\s*if \(!p\) return;/.test(g); });
  ep('B7 le bloc est dans le panneau du produit, dans l\'onglet Produits', () => { const p = S.page;
    const a = p.indexOf('<div class="produit-edit-panel">'); const b = p.indexOf('renderBlocLiensArticles(p)', a); const c = p.indexOf('</div>', b);
    return a > 0 && b > a && b - a < 900 && c > b; });
  return E;
}
// Littéraux entre apostrophes ou guillemets, hors commentaires et gabarits, lus par un petit analyseur.
function litteraux(code) {
  const out = []; let i = 0; const n = code.length;
  while (i < n) {
    const c = code[i], d = code[i + 1];
    if (c === '/' && d === '/') { while (i < n && code[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { i = code.indexOf('*/', i + 2); i = i < 0 ? n : i + 2; continue; }
    if (c === '`') { i++; while (i < n && code[i] !== '`') { if (code[i] === '\\') i++; i++; } i++; continue; }
    if (c === "'" || c === '"') { let j = i + 1, s = ''; while (j < n && code[j] !== c) { if (code[j] === '\\') { s += code[j] + code[j + 1]; j += 2; continue; } s += code[j]; j++; } out.push(s); i = j + 1; continue; }
    if (c === '/' && /[=(,:;!&|?{}\[]\s*$/.test(code.slice(Math.max(0, i - 3), i))) { i++; while (i < n && code[i] !== '/') { if (code[i] === '\\') i++; i++; } i++; continue; }
    i++;
  }
  return out;
}
const phrase = s => /[A-Za-zÀ-ÿ]{4,}\s+[A-Za-zÀ-ÿ]{3,}/.test(s) && !/^</.test(s);

// Banc de la colle de la page : la colle s'exécute dans un contexte vm avec un faux DOM et un faux client ; on compte les réécritures de la zone des résultats.
// Horloge simulée : les délais du code (relâchement, minuterie de sécurité) ne se jouent pas en temps réel, le test reste rapide.
function horloge() {
  const h = { maintenant: 0, liste: [], n: 0 };
  h.setTimeout = (f, ms) => { const id = ++h.n; h.liste.push({ id, f, t: h.maintenant + (ms || 0) }); return id; };
  h.clearTimeout = id => { h.liste = h.liste.filter(x => x.id !== id); };
  h.avancer = ms => { h.maintenant += ms; for (;;) { const due = h.liste.filter(x => x.t <= h.maintenant).sort((a, b) => a.t - b.t)[0]; if (!due) break; h.liste = h.liste.filter(x => x !== due); due.f(); } };
  h.laisser = async () => { for (let i = 0; i < 8; i++) await new Promise(r => setImmediate(r)); };
  h.attendre = async ms => { await h.laisser(); h.avancer(ms || 0); await h.laisser(); };
  return h;
}
async function banc(S) {
  const hl = horloge();
  const tick = () => hl.attendre(15);
  const ecritures = { n: 0 };
  const zone = { get innerHTML() { return ''; }, set innerHTML(v) { ecritures.n++; } };
  const racine = { innerHTML: '', dataset: { produit: 'p1' }, querySelector() { return null; } };
  const doc = { getElementById: id => (id === 'nxl-racine' ? racine : null), querySelector: sel => (sel === '#nxl-racine [data-nxl="resultats"]' ? zone : null) };
  const client = faux((t, q) => {
    if (t === 'stock_rapprochement_articles') return { data: [], error: null };
    if (t === 'import_batches') return { data: [{ id: 'lot1' }], error: null };
    if (t === 'import_row_results') return { data: lignes(12), error: null, count: 12 };
    return { data: null, error: { message: '?' } };
  });
  const sandbox = { module: { exports: {} }, console, document: doc, nexusClient: client, siteId: 'site-test', setTimeout: hl.setTimeout, clearTimeout: hl.clearTimeout, managerCourant: { id: 'e1', role: 'gerant', est_createur: false },
    produitsInventaire: [{ id: 'p1', designation: 'Produit fictif', code_barres: null }], NexusStock: { async chargerProduit() { return null; }, invaliderCache() {} } };
  sandbox.window = sandbox;
  const ctx = vm.createContext(sandbox);
  vm.runInContext(S.voc, ctx); vm.runInContext(S.mod, ctx);
  vm.runInContext(glue(S.page) + '\nthis.__t={ouvrir:nxlSurOuvertureProduit,clic:nxlClic,saisie:nxlSaisie};', ctx);
  const T = ctx.__t;
  T.ouvrir('p1'); await tick();
  T.clic({ target: { closest: () => ({ dataset: { nxl: 'choisir' } }) } }); await tick();
  const champ = (type, valeur, nxlAttr) => ({ type, target: { value: valeur, dataset: { nxl: nxlAttr }, matches: () => true } });
  const n0 = ecritures.n;
  T.saisie(champ('input', 'article fictif 0', 'recherche')); const apresInput = ecritures.n;
  T.saisie(champ('change', 'article fictif 0', 'recherche')); const apresChange = ecritures.n;
  T.saisie(champ('input', 'article fictif 0', 'recherche')); const apresInputIdentique = ecritures.n;
  T.saisie(champ('change', 'nouveaux', 'tri')); const apresTri = ecritures.n;
  T.saisie(champ('change', 'nouveaux', 'tri')); const apresTriIdentique = ecritures.n;
  return { n0, apresInput, apresChange, apresInputIdentique, apresTri, apresTriIdentique };
}

// Banc E2 : la colle de la page dans un contexte vm, un faux DOM (la section du bloc compte ses réécritures), un faux moteur dont la réponse se
// donne à la main, de vrais délais. Sert aux épreuves : lien orphelin, second article, absents, réécriture pendant un appui.
async function monde(S, o) {
  o = o || {};
  const hl = horloge(); const attendre = hl.attendre;
  const racine = { dataset: { produit: o.produit || 'p1' }, ecritures: 0, _h: '', get innerHTML() { return this._h; }, set innerHTML(v) { this._h = v; this.ecritures++; }, querySelector() { return null; } };
  const zone = { innerHTML: '' };
  const doc = { getElementById: id => (id === 'nxl-racine' ? racine : null), querySelector: sel => (sel === '#nxl-racine [data-nxl="resultats"]' ? zone : null) };
  let liens = (o.liens || []).slice();
  let compteur = 0;
  const client = faux((t, q) => {
    if (t === 'stock_rapprochement_articles') { const ins = q.ops.find(x => x[0] === 'insert'); if (ins) { const l = { id: 'n' + (++compteur), produit_id: ins[1].produit_id, article: ins[1].article }; liens.push(l); return { data: [l], error: null }; }
      const sup = q.ops.find(x => x[0] === 'delete'); if (sup) { const id = eqOp(q, 'id'); liens = liens.filter(l => l.id !== id); return { data: [{ id }], error: null }; }
      return { data: liens.slice(), error: null }; }
    if (t === 'import_batches') return { data: [{ id: 'lot1' }], error: null };
    if (t === 'import_row_results') return { data: lignes(12), error: null, count: 12 };
    if (t === 'sites') return { data: { acces_createur_autorise: o.acces === true }, error: null };
    return { data: null, error: null };
  });
  const lecturesMoteur = { n: 0 };
  let rendreMoteur; const moteur = new Promise(r => { rendreMoteur = r; });
  const sandbox = { module: { exports: {} }, console, document: doc, nexusClient: client, siteId: 'site-test', setTimeout: hl.setTimeout, clearTimeout: hl.clearTimeout, confirm: () => true, alert: () => {},
    managerCourant: { id: 'e1', role: o.role || 'gerant', est_createur: o.estCreateur === true },
    produitsInventaire: o.produits || [{ id: 'p1', designation: 'Produit fictif', code_barres: null }],
    NexusStock: { async chargerProduit() { const k = lecturesMoteur.n++; if (o.lectures) return o.lectures[Math.min(k, o.lectures.length - 1)]; return o.moteurImmediat ? o.etat : moteur; }, invaliderCache() {} } };
  sandbox.window = sandbox;
  const ctx = vm.createContext(sandbox);
  vm.runInContext(S.voc, ctx); vm.runInContext(S.mod, ctx);
  vm.runInContext(glue(S.page) + '\nthis.__t={ouvrir:nxlSurOuvertureProduit,clic:nxlClic,debut:nxlAppuiDebut,fin:nxlAppuiFin,saisie:nxlSaisie};', ctx);
  const T = ctx.__t;
  const cible = (nxlAttr, extra) => Object.assign({ closest: sel => (sel === '#nxl-racine' ? {} : { dataset: Object.assign({ nxl: nxlAttr }, extra || {}) }) });
  return { T, racine, zone, attendre, rendreMoteur, client, lecturesMoteur, html: () => racine.innerHTML,
    appui: () => T.debut({ target: { closest: sel => (sel === '#nxl-racine' ? {} : null) } }),
    relache: () => T.fin(), dehors: () => T.debut({ target: { closest: () => null } }),
    clic: (a, extra) => T.clic({ target: { closest: sel => (sel === '#nxl-racine' ? {} : { dataset: Object.assign({ nxl: a }, extra || {}) }) } }) };
}
const FICHIERS = ['nexus-stock-liens-articles.css', 'nexus-vocabulaire-stock-liens.js', 'nexus-stock-liens-articles.js'];
function balise(page, f) { return (page.match(new RegExp('<(?:script|link)[^>]*' + f.replace(/\./g, '\\.') + '\\?v=[0-9a-z-]+[^>]*>')) || [''])[0]; }
function glue(page) { const i = page.indexOf('BLOC « ARTICLE DE L\'EXPORT »'), j = page.indexOf('function renderOngletProduits()'); return i > 0 && j > i ? page.slice(page.lastIndexOf('\n', i), j) : ''; }

async function jouer(S) {
  const echecs = [];
  for (const [nom, f] of epreuves(S)) { let r; try { r = await f(); } catch (e) { r = false; } if (r !== true) echecs.push(nom); }
  return echecs;
}

(async () => {
  let ok = 0, ko = 0;
  const tenir = (c, m) => { if (c) { ok++; console.log('  ok  ' + m); } else { ko++; process.exitCode = 1; console.error('  ÉCHEC ' + m); } };
  console.log('Épreuves R1 à R16 et B7');
  const base = await jouer(SRC);
  const total = epreuves(SRC).length;
  tenir(base.length === 0, total + ' épreuves vertes sur les sources' + (base.length ? ' ; rouges : ' + base.join(' | ') : ''));

  console.log('Mutants : chacun doit faire échouer au moins une épreuve');
  const mut = async (nom, fichier, de, vers, attendu) => {
    if (!SRC[fichier].includes(de)) { tenir(false, 'ancre du mutant « ' + nom + ' » absente'); return; }
    const S = Object.assign({}, SRC); S[fichier] = SRC[fichier].replace(de, vers);
    const rouges = await jouer(S);
    tenir(rouges.length > 0 && (!attendu || rouges.some(r => r.startsWith(attendu))), 'mutant tué : ' + nom + (rouges.length ? '  [' + rouges[0].slice(0, 60) + ']' : ''));
  };
  // R1
  await mut('R1 code-barres d\'espaces pris pour un code', 'mod', "String((produit && produit.code_barres) || '').trim() !== ''", "String((produit && produit.code_barres) || '') !== ''", 'R1');
  await mut('R1 bloc de choix rendu malgré le code-barres', 'mod', "if (vue.codeBarres) {", "if (false) {", 'R1');
  await mut('R1 la page rend le bloc sans la règle', 'page', "codeBarres: !p || NXL.aUnCodeBarres(p)", "codeBarres: !p", 'R1');
  // R2 (M8)
  await mut('R2 M8 présélection par ressemblance de nom', 'mod', "sel = sel.slice().sort(o.tri ===", "sel = sel.slice().sort((a, b) => (o.designation && normeRecherche(b.article).indexOf(normeRecherche(o.designation)) >= 0 ? 1 : 0) - (o.designation && normeRecherche(a.article).indexOf(normeRecherche(o.designation)) >= 0 ? 1 : 0)); sel = sel.slice().sort(o.tri ===", 'R2');
  await mut('R2 ilike dans la lecture des articles', 'mod', ".eq('batch_id', lotId)", ".eq('batch_id', lotId).ilike('valeurs->>article', '%x%')", 'R2');
  await mut('R2 la page trie la liste selon la désignation', 'page', "L.construite = NXL.construireListe(L.articles, nxlLiensSite || [], { recherche: L.recherche, tri: L.tri, nomProduit: nxlNomProduit, produitId: nxl.produitId });",
    "L.construite = NXL.construireListe(L.articles, nxlLiensSite || [], { recherche: L.recherche, tri: L.tri, nomProduit: nxlNomProduit, produitId: nxl.produitId, designation: nxlProduit(nxl.produitId).designation });", 'R2');
  await mut('R2 article marqué présélectionné', 'mod', '<button type="button" class="nxl-article" data-nxl="article"', '<button type="button" class="nxl-article" aria-selected="true" data-nxl="article"', 'R2');
  // R3
  await mut('R3 bouton Valider ajouté après le choix', 'mod', "esc(V.choisir) + '</button>';", "esc(V.choisir) + '</button><button type=\"button\" class=\"btn-primary\" data-nxl=\"valider\">Valider</button>';", 'R3');
  await mut('R3 confirmation avant de créer le lien', 'page', "if (ligne && !ligne.lie) nxlLier(ligne.article);", "if (ligne && !ligne.lie) { nxl.confirmation = 'x'; nxlRendre(); }", 'R3');
  // R4
  await mut('R4 test sur le seul rôle gerant', 'mod', "return c.estCreateur === true && c.accesCreateur === true;", "return false;", 'R4');
  await mut('R4 créateur sans accord du site autorisé à écrire', 'mod', "return c.estCreateur === true && c.accesCreateur === true;", "return c.estCreateur === true;", 'R4');
  await mut('R4 écriture proposée à un manager non créateur', 'mod', "if (c.role === 'gerant') return true;", "if (c.role === 'gerant' || c.role === 'manager') return true;", 'R4');
  await mut('R4 lecture de l\'accord échouée prise pour un accord', 'mod', "if (error || !data) return null;", "if (error || !data) return true;", 'R4');
  await mut('R4 bouton de retrait montré en lecture seule', 'mod', "const retirer = vue.ecriture === true\n", "const retirer = vue.ecriture !== undefined\n", 'R4');
  await mut('R4 phrase du manager absente', 'mod', "if (vue.ecriture === false) h += '<p class=\"nxl-droit\">' + esc(V.droitManager) + '</p>';", '', 'R4');
  await mut('R4 bouton inactif sans explication', 'mod', "} else if (vue.ecriture === false) {\n        h += '<p class=\"nxl-etat\">' + esc(V.aucunLien) + '</p>';", "} else if (vue.ecriture === false) {\n        h += '<button type=\"button\" class=\"btn-primary\" disabled data-nxl=\"choisir\">' + esc(V.choisir) + '</button>';", 'R4');
  await mut('R4 la page teste le seul rôle gerant', 'page', "estCreateur: !!(managerCourant && managerCourant.est_createur === true)", "estCreateur: false", 'R4');
  await mut('R4 l\'accord du site relu à chaque ouverture', 'page', "if (nxlAcces === undefined && NXL.aBesoinAccesCreateur", "if (NXL.aBesoinAccesCreateur", 'R4');
  await mut('R4 appel RPC je_suis_createur', 'page', "function nxlProduit(id)", "function nxlRpc() { return nexusClient.rpc('je_suis_createur'); }\n  function nxlProduit(id)", 'R4');
  await mut('R4 la page crée un lien sans vérifier le droit', 'page', 'if (!cible || cible.enEcriture || nxlEcriture() !== true) return;', 'if (!cible || cible.enEcriture) return;', 'R4');
  await mut('R4 la page retire un lien sans vérifier le droit', 'page', 'if (!cible || !lien || nxlEcriture() !== true) return;', 'if (!cible || !lien) return;', 'R4');
  // R5
  await mut('R5 fenêtre portée à 11', 'mod', 'const FENETRE = 10;', 'const FENETRE = 11;', 'R5');
  await mut('R5 fenêtre retirée', 'mod', 'sel.slice(0, FENETRE).map', 'sel.slice().map', 'R5');
  // R6
  await mut('R6 comptage dans la page (n = lignes lues)', 'mod', 'n = count;', 'n = (data || []).length;', 'R6');
  await mut('R6 libellé compté dans la page', 'mod', 'V.dixSurN(L.n)', 'V.dixSurN(c.lignes.length)', 'R6');
  await mut('R6 nombre absent pris pour un zéro', 'mod', "if (typeof count !== 'number') throw new Error('Nombre d’articles du lot non fourni par le serveur.');", "if (typeof count !== 'number') { /* ignoré */ }", 'R6');
  await mut('R6 plafond de pages retiré', 'mod', 'page < PAGES_MAX;', 'page < 50;', 'R6');
  // R7
  await mut('R7 succès sans ligne touchée', 'mod', "return touche ? null : 'droit';", 'return null;', 'R7');
  await mut('R7 .select retiré de l\'insertion', 'mod', ".insert({ site, produit_id: produitId, article }).select('id, produit_id, article');", ".insert({ site, produit_id: produitId, article });", 'R7');
  await mut('R7 .select retiré du retrait', 'mod', ".delete().eq('id', lienId).select('id');", ".delete().eq('id', lienId);", 'R7');
  // R8
  await mut('R8 retrait direct, sans confirmation', 'page', "{ nxl.confirmation = el.dataset.lien; nxl.focus = 'retrait-non'; nxlRendre(); }", "nxlRetirer(el.dataset.lien);", 'R8');
  await mut('R8 dialogue natif dans le bloc', 'page', "async function nxlRetirer(lienId) {\n    const cible = nxl;", "async function nxlRetirer(lienId) {\n    if (!confirm('x')) return;\n    const cible = nxl;", 'R8');
  await mut('R8 confirmation absente du rendu', 'mod', "if (vue.confirmation) {", "if (false) {", 'R8');
  // R9
  await mut('R9 bouton sans gestionnaire', 'mod', "esc(V.reessayer) + '</button>';\n    } else {", "esc(V.reessayer) + '</button><button type=\"button\" class=\"btn-ghost\" data-nxl=\"lien-mort\">Voir</button>';\n    } else {", 'R9');
  await mut('R9 bouton inactif dans la liste', 'mod', '<button type="button" class="nxl-article" data-nxl="article"', '<button type="button" disabled class="nxl-article" data-nxl="article"', 'R9');
  // R10
  await mut('R10 phrase en dur dans le module', 'mod', "esc(V.choisir) + '</button>';", "'Choisir cet article' + '</button>';", 'R10');
  await mut('R10 tiret cadratin dans le lexique', 'voc', "retraitOui: 'Retirer',", "retraitOui: 'Retirer — maintenant',", 'R10');
  await mut('R10 consigne reformulée', 'voc', 'dites quel article du dernier export lui correspond.', 'choisissez l’article correspondant.', 'R10');
  await mut('R10 phrase en dur dans la page', 'page', "cible.effetTexte = NXV.chargementEffet;", "cible.effetTexte = 'Stock indisponible pour le moment';", 'R10');
  // R11
  await mut('R11 couleur en dur dans la feuille', 'css', '.nxl-effet{color:var(--t-text); font-weight:600;}', '.nxl-effet{color:#ffffff; font-weight:600;}', 'R11');
  await mut('R11 rayon de 6 px', 'css', '.nxl-lien{display:flex; flex-direction:column; gap:8px; padding:10px 12px; border:1px solid var(--t-line); border-radius:8px;', '.nxl-lien{display:flex; flex-direction:column; gap:8px; padding:10px 12px; border:1px solid var(--t-line); border-radius:6px;', 'R11');
  await mut('R11 animation sur le bloc', 'css', '.nxl-titre{', '.nxl{transition:all 200ms;}\n.nxl-titre{', 'R11');
  await mut('R11 emoji dans le balisage', 'mod', "'<h3 class=\"nxl-titre\" id=\"' + idTitre + '\">' + esc(V.titre)", "'<h3 class=\"nxl-titre\" id=\"' + idTitre + '\">\u26A0 ' + esc(V.titre)", 'R11');
  await mut('R11 style en ligne', 'mod', "'<p class=\"nxl-etat\">' + esc(V.aucunLien)", "'<p style=\"color:red\" class=\"nxl-etat\">' + esc(V.aucunLien)", 'R11');
  // R12
  await mut('R12 tri croissant du lot', 'mod', "['date_releve', false], ['publie_le', false]", "['date_releve', true], ['publie_le', false]", 'R12');
  await mut('R12 tri sur la date de création', 'mod', "['date_releve', false], ['publie_le', false]", "['cree_le', false], ['publie_le', false]", 'R12');
  await mut('R12 lignes rejetées incluses', 'mod', "statutsLignes: Object.freeze(['nouvelle', 'connue_modifiee', 'connue_identique']),", "statutsLignes: Object.freeze(['nouvelle', 'connue_modifiee', 'connue_identique', 'rejetee']),", 'R12');
  await mut('R12 lot remplacé accepté', 'mod', "statut: 'published',", "statut: 'superseded',", 'R12');
  await mut('R12 doublons du fichier acceptés', 'mod', "if (!l || LOT.statutsLignes.indexOf(l.statut) < 0) return;", "if (!l) return;", 'R12');
  await mut('R12 choix du lot sur la publication seule', 'mod', "return x[0] < y[0] ? 1 : x[0] > y[0] ? -1 : x[1] < y[1] ? 1 : x[1] > y[1] ? -1 : 0;", "return x[1] < y[1] ? 1 : x[1] > y[1] ? -1 : 0;", 'R12');
  // R13
  await mut('R13 somme calculée dans la page', 'mod', 'return (Number(etat.articles_lies_nb) > 1 ? V.effetSomme : V.effet)(etat.stock_theorique,', 'return V.effet((etat.articles_lies_nb || 1) * etat.stock_theorique,', 'R13');
  await mut('R13 « somme » annoncée pour un seul article', 'mod', 'Number(etat.articles_lies_nb) > 1 ?', 'Number(etat.articles_lies_nb) > 0 ?', 'R13');
  await mut('R13 zéro inventé', 'mod', "etat.stock_theorique !== null && etat.stock_theorique !== undefined && etat.stock_theorique !== ''", "true", 'R13');
  await mut('R13 cache du moteur non vidé après un retrait', 'page', "nxlTrace('retrait_lien_article', lien, true);\n    NexusStock.invaliderCache(siteId);", "nxlTrace('retrait_lien_article', lien, true);", 'R13');
  // R14
  const mutPage = async (nom, f, attendu) => { const S = Object.assign({}, SRC); S.page = f(SRC.page); const r = await jouer(S); tenir(S.page !== SRC.page && r.some(x => x.startsWith(attendu)), 'mutant tué : ' + nom + (r.length ? '  [' + r[0].slice(0, 60) + ']' : '')); };
  await mutPage('R14 version retirée du script du bloc', p => p.replace(balise(p, 'nexus-stock-liens-articles.js'), balise(p, 'nexus-stock-liens-articles.js').replace(/\?v=[0-9a-z-]+/, '')), 'R14');
  await mutPage('R14 version retirée de la feuille', p => p.replace(balise(p, 'nexus-stock-liens-articles.css'), balise(p, 'nexus-stock-liens-articles.css').replace(/\?v=[0-9a-z-]+/, '')), 'R14');
  await mutPage('R14 lexique chargé après le module', p => { const a = balise(p, 'nexus-vocabulaire-stock-liens.js'), b = balise(p, 'nexus-stock-liens-articles.js'); return p.replace(a, '@@A').replace(b, a).replace('@@A', b); }, 'R14');
  // R15
  await mut('R15 recherche sensible aux accents', 'mod', ".normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase()", ".toLowerCase()", 'R15');
  await mut('R15 page : rendu complet à chaque frappe', 'page', 'nxlReconstruireListe(); nxlRendreResultats();', 'nxlReconstruireListe(); render();', 'R15');
  await mut('R15 tri nouveaux inopérant', 'mod', "(b.nouveau ? 1 : 0) - (a.nouveau ? 1 : 0)", "0", 'R15');
  await mut('R15 article déjà lié proposé en bouton', 'mod', "if (l.lie) {", "if (false) {", 'R15');
  await mut('R15 la saisie réécrit la liste sur change (premier toucher perdu)', 'page', "if (ev.type !== 'input' || nxl.liste.recherche === el.value) return;", "", 'R15');
  await mut('R15 la saisie réécrit la liste même si le terme n\'a pas changé', 'page', "if (ev.type !== 'input' || nxl.liste.recherche === el.value) return;", "if (ev.type !== 'input') return;", 'R15');
  await mut('R15 la saisie du tri réécrit même sans changement', 'page', "if (nxl.liste.tri === tri) return;", "", 'R15');
  await mut('R15 écouteur blur qui réécrit la liste', 'page', "nxlRacineContenu.addEventListener('keydown', nxlTouche);", "nxlRacineContenu.addEventListener('keydown', nxlTouche);\n    nxlRacineContenu.addEventListener('blur', nxlSaisie);", 'R15');
  await mut('R2b texte du bouton en --t-line (contraste insuffisant)', 'css', ".nxl .btn-ghost{color:var(--t-text);", ".nxl .btn-ghost{color:var(--t-line);", 'R2b');
  await mut('R2b règle du bouton retirée', 'css', ".nxl .btn-ghost{color:var(--t-text); border-color:var(--t-mid);}", "", 'R2b');
  await mut('R2b règle étendue à tous les btn-ghost de la page', 'css', "\n.nxl .btn-ghost{color:var(--t-text);", "\n.btn-ghost{color:var(--t-text);", 'R2b');
  // E2
  await mut('E2 second article proposé comme action principale', 'mod', 'class="btn-ghost nxl-second"', 'class="btn-primary nxl-second"', 'E2');
  await mut('E2 second article proposé sans premier lien', 'mod', "h += '<p class=\"nxl-consigne\">' + esc(V.consigne) + '</p>';", "h += '<p class=\"nxl-consigne\">' + esc(V.consigne) + '</p>'; h += '<button type=\"button\" class=\"btn-ghost\" data-nxl=\"second\">x</button>';", 'E2');
  await mut('E2 second article proposé à un manager non créateur', 'mod', "if (vue.ecriture === true && vue.lot !== 'aucun') {\n          h += '<button type=\"button\" class=\"btn-ghost nxl-second\"", "if (vue.lot !== 'aucun') {\n          h += '<button type=\"button\" class=\"btn-ghost nxl-second\"", 'E2');
  await mut('E2 second article proposé sans export à lire', 'mod', "if (vue.ecriture === true && vue.lot !== 'aucun') {\n          h += '<button type=\"button\" class=\"btn-ghost nxl-second\"", "if (vue.ecriture === true) {\n          h += '<button type=\"button\" class=\"btn-ghost nxl-second\"", 'E2');
  await mut('E2 la liste propose l\'article déjà lié à ce produit', 'mod', '!dejaCeProduit.has(normeBase(a.article)) && ', '', 'E2');
  await mut('E2 le nom lié est comparé au nom brut de l\'export (liste du second article)', 'mod', 'dejaCeProduit.has(normeBase(a.article))', 'dejaCeProduit.has(a.article)', 'E2');
  await mut('E2 le nom lié est comparé au nom brut de l\'export (article pris par un autre produit)', 'mod', 'parNom.get(normeBase(a.article))', 'parNom.get(a.article)', 'E2');
  await mut('E2 le terme est vidé mais la liste n\'est pas reconstruite après un lien', 'page', "    nxlReconstruireListeDe(cible);   // le terme est vidé : la liste rouverte est la liste complète, jamais un ancien filtre\n", "", 'E2');
  await mut('E2 le terme n\'est pas vidé après un lien', 'page', "cible.liste.ouverte = false; cible.liste.recherche = ''; cible.message = null;\n    nxlReconstruireListeDe(cible);", "cible.liste.ouverte = false; cible.message = null;\n    nxlReconstruireListeDe(cible);", 'E2');
  await mut('E2 après un retrait partiel, l\'effet n\'est pas relu', 'page', "if (nxlMesLiens().length > 0 && !NXL.aUnCodeBarres(nxlProduit(cible.produitId))) nxlChargerEffet(cible);", "", 'E2');
  await mut('E2 une lecture plus ancienne du moteur remplace une plus récente', 'page', "      if (rang !== cible.rangEffet) return;\n      cible.effetTexte", "      cible.effetTexte", 'E2');
  await mut('E2 la page ne dit pas quel produit ouvre la liste', 'page', 'nomProduit: nxlNomProduit, produitId: nxl.produitId });', 'nomProduit: nxlNomProduit });', 'E2');
  await mut('E2 absent bloquant : le retrait disparaît', 'mod', "const retirer = vue.ecriture === true\n", "const retirer = vue.ecriture === true && absents.indexOf(normeBase(l.article)) < 0\n", 'E2');
  await mut('E2 absent bloquant : le second article disparaît', 'mod', "if (vue.ecriture === true && vue.lot !== 'aucun') {\n          h += '<button type=\"button\" class=\"btn-ghost nxl-second\"", "if (vue.ecriture === true && vue.lot !== 'aucun' && !(vue.absents || []).length) {\n          h += '<button type=\"button\" class=\"btn-ghost nxl-second\"", 'E2');
  await mut('E2 absent non signalé', 'mod', "absents.indexOf(normeBase(l.article)) >= 0 ?", "false ?", 'E2');
  await mut('E2 absents comptés par la page (comparaison avec la liste du lot)', 'page', 'cible.absents = NXL.absentsDe(etat);', 'cible.absents = nxlMesLiens().filter(l => !cible.liste.articles.some(a => a.article === l.article)).map(l => l.article);', 'E2');
  await mut('E2 absent signalé sans que le moteur le dise', 'mod', "return Array.isArray(etat.articles_lies_absents) ? etat.articles_lies_absents.map(normeBase) : [];", "return Array.isArray(etat.articles_lies_absents) ? etat.articles_lies_absents.map(normeBase) : ['*'];", 'E2');
  await mut('E2 lien orphelin invisible', 'mod', "if (vue.statut !== 'ok' || !(vue.liens || []).length) return '';", "return '';", 'E2');
  await mut('E2 lien orphelin invisible : la page ne lit rien pour un produit à code-barres', 'page', "const p = produitId ? nxlProduit(produitId) : null;\n    if (!p) return;", "const p = produitId ? nxlProduit(produitId) : null;\n    if (!p || NXL.aUnCodeBarres(p)) return;", 'E2');
  await mut('E2 lien orphelin sans retrait pour le gérant', 'mod', "rendreLiens(Object.assign({}, vue, { orphelin: true }), V)", "rendreLiens(Object.assign({}, vue, { orphelin: true, ecriture: false }), V)", 'E2');
  await mut('E2 lien orphelin avec le bloc de choix', 'mod', "if (vue.statut !== 'ok' || !(vue.liens || []).length) return '';", "if (vue.statut !== 'ok' || !(vue.liens || []).length) return ''; vue = Object.assign({}, vue, { codeBarres: false, liens: [] });", 'E2');
  await mut('E2 lien orphelin : le moteur et le lot sont lus quand même', 'page', "if (NXL.aUnCodeBarres(nxlProduit(cible.produitId))) { if (nxl === cible) nxlRendre(); return; }", "", 'E2');
  await mut('E2 réécriture du bloc pendant l\'appui', 'page', "if (nxlAppui) { nxlEnAttente = true; return; }", "", 'E2');
  await mut('E2 appui annulé jamais relâché', 'page', "nxlMinuterie = setTimeout(nxlLacher, 60);", "", 'E2');
  await mut('E2 l\'appui réécrit le bloc', 'page', "nxlAppui = true; clearTimeout(nxlMinuterie);", "nxlAppui = true; nxlEcrireBloc(); clearTimeout(nxlMinuterie);", 'E2');
  await mut('E2 la page écoute aussi blur', 'page', "nxlRacineContenu.addEventListener('pointerup', nxlAppuiFin);", "nxlRacineContenu.addEventListener('pointerup', nxlAppuiFin);\n    nxlRacineContenu.addEventListener('blur', nxlSaisie);", 'R15');
  await mut('E2 contraste : « absent du dernier export » en --t-line', 'css', ".nxl-absent{color:var(--t-amber);", ".nxl-absent{color:var(--t-line);", 'E2');
  await mut('E2 contraste : le second article reçoit sa couleur', 'css', ".nxl-second{margin-top:4px;}", ".nxl-second{margin-top:4px; color:var(--t-line);}", 'E2');
  // R16
  await mut('R16 code 23505 non classé', 'mod', "if (code === '23505') return 'dejaLie';", '', 'R16');
  await mut('R16 refus de la base muet', 'page', "cible.message = NXL.phraseErreur(NXV, r.cle, nom);", "cible.message = null;", 'R16');
  await mut('R16 erreur de lecture sans nouvel essai', 'mod', "<button type=\"button\" class=\"btn-ghost\" data-nxl=\"reessayer-liens\">", "<button type=\"button\" class=\"btn-ghost\" data-nxl=\"reessayer-liens\" hidden>", 'R16');
  // B7
  await mut('B7 lecture des liens ajoutée au chargement initial', 'page', "chargerSeuilsEcartCategorie(siteId), chargerMissionRulesEcran(siteId),", "chargerSeuilsEcartCategorie(siteId), chargerMissionRulesEcran(siteId), NXL.chargerLiensSite(nexusClient, siteId),", 'B7');
  await mut('B7 le bloc se charge à chaque rendu', 'page', "const interieur = (nxl && nxl.produitId === p.id) ? NXL.rendreBloc(nxlVue(), NXV) : '';", "nxlSurOuvertureProduit(p.id);\n    const interieur = (nxl && nxl.produitId === p.id) ? NXL.rendreBloc(nxlVue(), NXV) : '';", 'B7');

  console.log('\n' + ok + ' vérifications, ' + ko + ' échec(s).');
})();
