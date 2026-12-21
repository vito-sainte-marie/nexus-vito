'use strict';
// CONTROLE-CATALOGUE, lot 1, CC-4 : épreuve de l'écran du bureau (NEXUS-Catalogue-Anomalies-v1.html, nexus-catalogue-bureau.js, lexique) et de son entrée dans Produits.
// Règle 12.10 : règle, épreuve, mutants. Le client est un FAUX CLIENT qui REFUSE comme la base le déclarerait (droit_refuse, transition_refusee, introuvable, valeur_invalide,
// panne réseau, liste tronquée) : la page n'est jamais éprouvée contre un client qui accepte tout (leçon de #686).
// Ce que cette épreuve NE prouve PAS : l'apparence (aucun navigateur ici), le comportement sur la vraie base (rien n'est appliqué), les ACL réelles, l'accessibilité au lecteur d'écran.
const fs = require('fs'), path = require('path'), vm = require('vm');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const F = { voc: 'nexus-vocabulaire-catalogue-bureau.js', mod: 'nexus-catalogue-bureau.js', page: 'NEXUS-Catalogue-Anomalies-v1.html', produits: 'NEXUS-Produits-v1.html' };
const SRC = {}; for (const k of Object.keys(F)) SRC[k] = lire(F[k]);
let n = 0, echecs = 0;
const ok = (c, m) => { if (c) { n++; console.log('  ok  ' + m); } else { echecs++; console.error('  ECHEC ' + m); } };

function charger(src) {
  const g = { Intl, Date, Object, Array, String, Number, Math, JSON, Promise, RegExp };
  g.window = g; g.globalThis = g;
  const ctx = vm.createContext(g);
  vm.runInContext(src.voc, ctx); vm.runInContext(src.mod, ctx);
  return { M: g.NexusCatalogueBureau, L: g.NexusVocabCatalogueBureau };
}

// Faux client : applique les règles du contrat comme la base. Rien n'est accepté par défaut.
function fauxClient(ctx) {
  const appels = [];
  const ORDRE = ['detecte', 'proposition_a_examiner', 'correction_approuvee', 'correction_declaree_appliquee'];
  const base = ctx.anomalies.map(a => Object.assign({}, a));
  const err = (code, phrase) => ({ data: null, error: { code: 'P0001', message: code + ' : ' + phrase } });
  return {
    appels, anomalies: base,
    from() { appels.push('from'); throw new Error('écriture directe interdite'); },
    async rpc(nom, args) {
      appels.push(nom);
      if (ctx.reseau) throw new Error('réseau coupé');
      if (!ctx.employe) return err('non_authentifie', 'connexion requise');
      const gerant = ctx.employe.role === 'gerant' || ctx.employe.est_createur === true, manager = ctx.employe.role === 'manager';
      if (!gerant && !manager) return err('droit_refuse', 'réservé au bureau');
      if (args.p_site !== ctx.employe.site) return err('droit_refuse', 'autre site');
      if (nom === 'controle_catalogue_lister') {
        if (ctx.malforme) return { data: { total: 1 }, error: null };
        if (args.p_type && ['B', 'C', 'D', 'E'].indexOf(args.p_type) < 0) return err('valeur_invalide', 'type inconnu');
        const l = base.filter(a => !args.p_type || a.type === args.p_type);
        return { data: { site: args.p_site, statut: null, type: args.p_type, total: ctx.total !== undefined ? ctx.total : l.length, tronque: !!ctx.tronque, anomalies: l.slice(0, 500) }, error: null };
      }
      if (nom === 'controle_catalogue_changer_statut') {
        const a = base.find(x => x.id === args.p_anomalie);
        if (!a) return err('introuvable', 'anomalie inconnue');
        if (ORDRE.indexOf(args.p_statut) < 1) return err('valeur_invalide', 'statut');
        if (args.p_statut !== 'proposition_a_examiner' && !gerant) return err('droit_refuse', 'gérant seul');
        if (a.statut === args.p_statut) return { data: { site: args.p_site, anomalie_id: a.id, statut: a.statut, deja: true }, error: null };
        if (args.p_statut === 'correction_declaree_appliquee' && a.statut !== 'correction_approuvee') return err('transition_refusee', 'ordre');
        if (ctx.phraseInconnue) return err('code_neuf', 'Phrase du serveur.');
        a.statut = args.p_statut;
        return { data: { site: args.p_site, anomalie_id: a.id, statut: a.statut, deja: false }, error: null };
      }
      return err('valeur_invalide', 'rpc inconnue');
    }
  };
}
const an = (i, type, statut, extra) => Object.assign({ id: 'id' + i, type, cle_article: 'gtin14:' + i, code_lu: '30000000000' + i, designation: 'Produit ' + i, categorie_import: i % 2 ? 'Boissons' : 'Non classé', categorie_proposee: i % 2 ? null : 'Épicerie', motif: 'motif ' + i, cree_le: '2026-12-20T10:00:00Z', statut, statut_le: '2026-12-21T09:00:00Z', observations: i }, extra || {});
const GERANT = { role: 'gerant', site: 's1', est_createur: false }, MANAGER = { role: 'manager', site: 's1' };
const MIX = [an(1, 'B', 'detecte'), an(2, 'C', 'proposition_a_examiner'), an(3, 'D', 'correction_approuvee'), an(4, 'E', 'correction_declaree_appliquee')];
const UI = (o) => Object.assign({ onglet: 'anomalies', type: '', statut: '', categorie: '', recherche: '', tri: 'recent', visibles: 10 }, o || {});
const MOTS_INTERDITS = [/corrigé dans decenium/i, /renfort/i, /corrigé par nexus/i, /nexus a corrigé/i, /mis à jour dans decenium/i, /verifiee par import|vérifiée par import/i, /doublon possible/i];

async function epreuve(src) {
  const f = [], bad = m => f.push(m);
  let C; try { C = charger(src); } catch (e) { return ['chargement : ' + e.message]; }
  const { M, L } = C;
  // 1. Droits : voir et proposer = manager, gérant, créateur ; approuver et déclarer = gérant et créateur.
  const att = [[{ role: 'gerant' }, 1, 1, 1, 1], [{ role: 'manager', est_createur: false }, 1, 1, 0, 0], [{ role: 'caissier' }, 0, 0, 0, 0], [{ role: 'pompiste' }, 0, 0, 0, 0], [{ role: 'vacataire' }, 0, 0, 0, 0], [{ role: 'renfort' }, 0, 0, 0, 0], [{ role: 'caissier', est_createur: true }, 1, 1, 1, 1], [{ role: 'manager', role_reel: 'gerant' }, 1, 1, 1, 1], [null, 0, 0, 0, 0]];
  for (const [e, v, p, a, d] of att) { const r = M.droits(e); if (!!r.voir !== !!v || !!r.proposer !== !!p || !!r.approuver !== !!a || !!r.declarer !== !!d) bad('droits ' + JSON.stringify(e) + ' : ' + JSON.stringify(r)); }
  // 2. Gestes possibles par statut et par rôle.
  const dg = M.droits(GERANT), dm = M.droits(MANAGER);
  const gs = (statut, d) => M.gestesPossibles({ statut }, d).map(g => g.statut).join(',');
  if (gs('detecte', dm) !== 'proposition_a_examiner') bad('manager sur détecté : ' + gs('detecte', dm));
  if (gs('proposition_a_examiner', dm) !== '') bad('manager sur proposition : ' + gs('proposition_a_examiner', dm));
  if (gs('correction_approuvee', dm) !== '') bad('manager sur approuvée : ' + gs('correction_approuvee', dm));
  if (gs('correction_declaree_appliquee', dm) !== '' || gs('correction_declaree_appliquee', dg) !== '') bad('rien après déclarée appliquée');
  if (gs('detecte', dg) !== 'proposition_a_examiner,correction_approuvee') bad('gérant sur détecté : ' + gs('detecte', dg));
  if (gs('proposition_a_examiner', dg) !== 'correction_approuvee') bad('gérant sur proposition');
  if (gs('correction_approuvee', dg) !== 'correction_declaree_appliquee') bad('gérant sur approuvée');
  // 3. Lecture : un seul appel, le bon, les bons paramètres ; refus et pannes lisibles.
  let c = fauxClient({ employe: GERANT, anomalies: MIX });
  let r = await M.lire(c, 's1', 'B');
  if (r.etat !== 'ok' || c.appels.join() !== 'controle_catalogue_lister' || r.modele.anomalies.length !== 1) bad('lecture filtrée par type : ' + JSON.stringify(c.appels));
  r = await M.lire(c, 's1', '');
  if (r.etat !== 'ok' || r.modele.anomalies.length !== 4) bad('lecture sans filtre');
  c = fauxClient({ employe: { role: 'caissier', site: 's1' }, anomalies: MIX });
  r = await M.lire(c, 's1', '');
  if (r.etat !== 'erreur' || r.texte !== L.erreurs.droit_refuse) bad('refus de lecture lisible : ' + JSON.stringify(r));
  c = fauxClient({ employe: GERANT, anomalies: MIX, reseau: true }); r = await M.lire(c, 's1', '');
  if (r.etat !== 'erreur') bad('panne réseau en lecture');
  c = fauxClient({ employe: GERANT, anomalies: MIX, malforme: true }); r = await M.lire(c, 's1', '');
  if (r.etat !== 'erreur') bad('réponse mal formée en lecture');
  c = fauxClient({ employe: GERANT, anomalies: MIX, tronque: true, total: 800 }); r = await M.lire(c, 's1', '');
  if (r.etat !== 'ok' || r.modele.tronque !== true) bad('signal tronqué');
  c = fauxClient({ employe: GERANT, anomalies: [an(1, 'F', 'detecte'), an(2, 'B', 'verifiee_par_import'), an(3, 'B', 'detecte')] }); r = await M.lire(c, 's1', '');
  if (r.etat !== 'ok' || r.modele.anomalies.length !== 1) bad('un type ou un statut que le lot 1 ne produit pas est écarté de la liste');
  // 4. Gestes : accord, refus lisibles, aucune écriture directe.
  c = fauxClient({ employe: MANAGER, anomalies: MIX });
  let g = await M.changerStatut(c, 's1', 'id3', 'correction_declaree_appliquee');
  if (g.etat !== 'refus' || g.texte !== L.erreurs.droit_refuse || g.code !== 'droit_refuse') bad('manager qui déclare : refus lisible');
  g = await M.changerStatut(c, 's1', 'id1', 'proposition_a_examiner');
  if (g.etat !== 'ok' || g.deja !== false) bad('manager propose');
  g = await M.changerStatut(c, 's1', 'id1', 'proposition_a_examiner');
  if (g.etat !== 'ok' || g.deja !== true) bad('idempotence');
  c = fauxClient({ employe: GERANT, anomalies: MIX });
  g = await M.changerStatut(c, 's1', 'id1', 'correction_declaree_appliquee');
  if (g.etat !== 'refus' || g.texte !== L.erreurs.transition_refusee) bad('transition refusée lisible');
  g = await M.changerStatut(c, 's1', 'absent', 'correction_approuvee');
  if (g.etat !== 'refus' || g.texte !== L.erreurs.introuvable) bad('introuvable lisible');
  g = await M.changerStatut(c, 'autre-site', 'id1', 'correction_approuvee');
  if (g.etat !== 'refus') bad('autre site refusé');
  c = fauxClient({ employe: GERANT, anomalies: MIX, phraseInconnue: true }); g = await M.changerStatut(c, 's1', 'id1', 'correction_approuvee');
  if (g.etat !== 'refus' || g.texte !== 'Phrase du serveur.') bad('code inconnu : la phrase du serveur : ' + JSON.stringify(g));
  c = fauxClient({ employe: GERANT, anomalies: MIX, reseau: true }); g = await M.changerStatut(c, 's1', 'id1', 'correction_approuvee');
  if (g.etat !== 'refus' || g.texte !== L.erreurs.inconnue) bad('panne réseau sur un geste');
  c = fauxClient({ employe: GERANT, anomalies: MIX });
  await M.lire(c, 's1', ''); await M.changerStatut(c, 's1', 'id1', 'correction_approuvee');
  if (c.appels.some(a => a === 'from') || c.appels.some(a => a !== 'controle_catalogue_lister' && a !== 'controle_catalogue_changer_statut')) bad('appel hors des deux RPC : ' + c.appels.join());
  if (M.erreurTexte({ message: 'droit_refuse : x' }, L).texte !== L.erreurs.droit_refuse) bad('code avant « : »');
  if (M.PAGE !== 10) bad('dix lignes par page');
  // 5. Page : ce que chaque rôle voit.
  const mod = { total: 4, tronque: false, anomalies: MIX };
  const hm = M.pageHtml(mod, L, dm, UI()), hg = M.pageHtml(mod, L, dg, UI());
  if (/data-statut="correction_approuvee"[^>]*class="cb-geste"|class="cb-geste" data-statut="correction_approuvee"/.test(hm) || /class="cb-geste" data-statut="correction_declaree_appliquee"/.test(hm)) bad('le manager voit un geste réservé au gérant');
  if (!/class="cb-geste" data-statut="proposition_a_examiner"/.test(hm)) bad('le manager ne voit pas « mettre à l’examen »');
  if (!/class="cb-geste" data-statut="correction_approuvee"/.test(hg) || !/class="cb-geste" data-statut="correction_declaree_appliquee"/.test(hg)) bad('le gérant ne voit pas ses gestes');
  if (!hg.includes(L.gestes.noteDeclarer) || hm.includes(L.gestes.noteDeclarer)) bad('la note de la déclaration suit le geste');
  for (const t of ['B', 'C', 'D', 'E']) if (!hg.includes(L.types[t])) bad('type ' + t + ' non affiché');
  for (const s of ['detecte', 'proposition_a_examiner', 'correction_approuvee', 'correction_declaree_appliquee']) if (!hg.includes(L.statuts[s])) bad('statut ' + s + ' non affiché');
  if (!hg.includes(L.detail.categorieImport) || !hg.includes(L.detail.categorieSuggeree) || L.detail.categorieImport === L.detail.categorieSuggeree) bad('catégorie de l’import et catégorie suggérée distinctes');
  for (const a of MIX) if (!new RegExp('data-anomalie="' + a.id + '"[\\s\\S]*?<span class="cb-statut">' + L.statuts[a.statut] + '<').test(hg)) bad('statut de la ligne ' + a.id + ' tel que le serveur le rend');
  if (!hg.includes('Vu 1 fois') || !hg.includes('Vu 3 fois')) bad('« Vu N fois »');
  if (!hg.includes(L.synthese(4, 1)) || !hg.includes(L.terrain(4, 1))) bad('synthèse et compteur terrain');
  const hc = M.pageHtml(mod, L, dg, UI({ onglet: 'corrections' }));
  if (hc.includes('data-statut="detecte"') || !hc.includes('data-anomalie="id2"')) bad('onglet Corrections : sans les détectées');
  if (/F|G/.test(Object.keys(L.types).join(''))) bad('lexique : types F ou G');
  // États.
  if (!M.pageHtml({ total: 0, tronque: false, anomalies: [] }, L, dg, UI()).includes(L.vide)) bad('état vide');
  if (!L.vide.includes('ne dit pas que le catalogue est sans défaut')) bad('le texte du vide ne conclut pas');
  if (!M.pageHtml(mod, L, dg, UI({ recherche: 'introuvable-xyz' })).includes(L.videFiltre)) bad('état filtré vide');
  if (!M.pageHtml({ total: 900, tronque: true, anomalies: MIX }, L, dg, UI()).includes(L.tronque(4))) bad('état tronqué');
  if (M.pageHtml(mod, L, dg, UI()).includes('data-etat-page="tronque"')) bad('tronqué affiché sans raison');
  if (!M.erreurHtml(L, '').includes('data-etat-page="erreur"') || !M.erreurHtml(L, '').includes('cbReessayer')) bad('état d’erreur et réessai');
  const beaucoup = { total: 25, tronque: false, anomalies: Array.from({ length: 25 }, (_, i) => an(i + 1, 'B', 'detecte')) };
  const h10 = M.pageHtml(beaucoup, L, dg, UI());
  if ((h10.match(/class="cb-ligne"/g) || []).length !== 10 || !h10.includes('class="cb-suite"')) bad('dix premières lignes puis « afficher la suite »');
  if ((M.pageHtml(beaucoup, L, dg, UI({ visibles: 20 })).match(/class="cb-ligne"/g) || []).length !== 20) bad('la suite en affiche dix de plus');
  if (!M.pageHtml(mod, L, dg, UI({ recherche: 'produit 3' })).includes('data-anomalie="id3"')) bad('recherche par désignation');
  if (M.filtrer(MIX, { recherche: 'Produit 1' }).length !== 1) bad('recherche exacte');
  if (M.filtrer(MIX, { tri: 'nom', recherche: '' })[0].designation !== 'Produit 1') bad('tri par nom');
  if (!M.filtrer(MIX, { categorie: 'Boissons' }).every(a => a.categorie_import === 'Boissons')) bad('filtre catégorie');
  // Échappement.
  const hx = M.pageHtml({ total: 1, tronque: false, anomalies: [an(1, 'B', 'detecte', { designation: '<img src=x onerror=alert(1)>', motif: '"><script>x</script>' })] }, L, dg, UI());
  if (/<img src=x|<script>x/.test(hx)) bad('désignation non échappée');
  // 6. Mots : ni dans le lexique ni dans la page rendue.
  const texte = JSON.stringify(L, (k, v) => typeof v === 'function' ? v(2, 1) : v) + hg + hm + hc + src.page.replace(/<script[\s\S]*?<\/script>/g, '');
  for (const re of MOTS_INTERDITS) if (re.test(texte)) bad('mot interdit ' + re);
  if (!L.statuts.correction_declaree_appliquee.includes('déclarée appliquée par le gérant')) bad('statut déclaré par le gérant');
  if (!L.titre || /[\u2014\u00A0\u202F]/.test(src.voc + src.mod + src.page)) bad('tiret cadratin ou espace insécable');
  if (/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(src.voc + src.mod + src.page)) bad('emoji');
  // 7. Source : aucune écriture directe, aucun upsert, aucun prompt, seulement deux RPC.
  const code = src.mod.replace(/\/\/[^\n]*/g, '') + src.page.slice(src.page.indexOf('<script>\n(function'));
  if (/\.from\(|\.upsert\(|\.insert\(|\.update\(|\.delete\(|\bprompt\(|\bconfirm\(|\balert\(|localStorage|\.storage/.test(code)) bad('écriture directe, upsert, prompt ou stockage dans le code');
  const rpcs = [...code.matchAll(/rpc\('(\w+)'/g)].map(m => m[1]); if (rpcs.sort().join() !== 'controle_catalogue_changer_statut,controle_catalogue_lister') bad('RPC appelées : ' + rpcs.join());
  // 8. Page : charte.
  const p = src.page, head = p.slice(0, p.indexOf('</head>'));
  if (!/<script src="nexus-theme\.js\?v=[^"]+"><\/script>/.test(head) || head.indexOf('nexus-theme.js') > head.indexOf('<style>')) bad('nexus-theme.js synchrone dans le head, avant le style');
  if (!/--t-bg:/.test(p) || !/\[data-theme="jour"\]/.test(p) || !/IBM\+Plex/.test(p)) bad('jetons --t-* Nuit et Jour, IBM Plex');
  if (/#[0-9a-fA-F]{3,6}\b/.test(p.replace(/:root\{[\s\S]*?\}\n/g, '').replace(/:root\[data-theme="jour"\]\{[\s\S]*?\}\n/, '').replace(/<meta name="theme-color"[^>]*>/, ''))) bad('couleur en dur hors des jetons');
  if (/<table|<thead|<tbody/i.test(p + src.mod)) bad('aucun tableau');
  if (!/<link rel="stylesheet" href="nexus-entete\.css/.test(p) || !/nx-entete--compact/.test(p) || !/nexus-skeleton\.js/.test(p) || !/nexus-header-nav\.js/.test(p)) bad('en-tête et chargement communs');
  const vm1 = /nexus-vocabulaire-catalogue-bureau\.js\?v=(\w+)/.exec(p), vm2 = /nexus-catalogue-bureau\.js\?v=(\w+)/.exec(p);
  if (!vm1 || !vm2 || vm1[1] !== vm2[1]) bad('?v= identique sur les deux scripts du contrôle');
  if (p.indexOf('nexus-vocabulaire-catalogue-bureau.js') > p.indexOf('nexus-catalogue-bureau.js?')) bad('lexique chargé avant le module');
  if (!/nexusRequireAuth\(\)/.test(p) || !/DROITS\.voir/.test(p) || !/L\.reserve/.test(p)) bad('accès réservé, message pour les autres');
  if (!/min-height:44px/.test(p)) bad('cibles tactiles de 44 px');
  if (/<button[^>]*>\s*<\/button>/.test(src.mod)) bad('bouton sans texte');
  // 9. Produits : un seul bloc CC-4, un lien réel, mêmes rôles qu'Optima.
  const pr = src.produits;
  const bloc = /\/\* CC-4[\s\S]*?\/\* fin CC-4 \*\//.exec(pr);
  if (!bloc || (pr.match(/\/\* CC-4/g) || []).length !== 1) bad('un seul bloc balisé CC-4 dans Produits');
  else {
    if (!/href="NEXUS-Catalogue-Anomalies-v1\.html"/.test(bloc[0]) || !/\['gerant', 'manager'\]\.includes\(employee\.role_reel \|\| employee\.role\) \|\| employee\.est_createur === true/.test(bloc[0])) bad('entrée Produits : lien réel et mêmes rôles qu’Optima');
    if (/renfort|caissier|pompiste/i.test(bloc[0])) bad('entrée Produits : aucun autre rôle');
  }
  if (!/\$\{cartesVues\(\)\}\$\{entreeCatalogueCC4\(\)\}/.test(pr)) bad('entrée appelée après les vues de Produits');
  if (!fs.existsSync(path.join(__dirname, 'NEXUS-Catalogue-Anomalies-v1.html'))) bad('page absente');
  return f;
}

const rep = (s, a, b) => { if (!s.includes(a)) throw new Error('ancre absente : ' + a.slice(0, 60)); return s.split(a).join(b); };
const MUTANTS = [
  ['le manager approuve', 'mod', s => rep(s, 'approuver: gerant, declarer: gerant', 'approuver: gerant || manager, declarer: gerant')],
  ['le manager déclare', 'mod', s => rep(s, 'approuver: gerant, declarer: gerant', 'approuver: gerant, declarer: gerant || manager')],
  ['le caissier voit l’écran', 'mod', s => rep(s, 'voir: gerant || manager,', "voir: gerant || manager || role === 'caissier',")],
  ['le créateur est ignoré', 'mod', s => rep(s, "role === 'gerant' || e.est_createur === true", "role === 'gerant'")],
  ['rôle de fiche au lieu du rôle réel', 'mod', s => rep(s, 'e.role_reel || e.role', 'e.role')],
  ['geste manager sur approuvée', 'mod', s => rep(s, "if (d.declarer) g.push({ statut: 'correction_declaree_appliquee'", "if (true) g.push({ statut: 'correction_declaree_appliquee'")],
  ['déclaration proposée sur détecté', 'mod', s => rep(s, "if (d.approuver) g.push({ statut: 'correction_approuvee', cle: 'approuver' }); }\n    else if", "if (d.approuver) g.push({ statut: 'correction_approuvee', cle: 'approuver' }); if (d.declarer) g.push({ statut: 'correction_declaree_appliquee', cle: 'declarer' }); }\n    else if")],
  ['écriture directe', 'mod', s => rep(s, "const r = await client.rpc('controle_catalogue_changer_statut'", "await client.from('catalogue_anomalies').update({ statut: statut }); const r = await client.rpc('controle_catalogue_changer_statut'")],
  ['upsert', 'mod', s => rep(s, "const r = await client.rpc('controle_catalogue_lister'", "await client.upsert({}); const r = await client.rpc('controle_catalogue_lister'")],
  ['prompt()', 'page', s => rep(s, 'geste.disabled = true;', "prompt('x'); geste.disabled = true;")],
  ['RPC de plus', 'mod', s => rep(s, "client.rpc('controle_catalogue_lister'", "client.rpc('controle_catalogue_tournee'")],
  ['erreur : le code brut au lieu du texte', 'mod', s => rep(s, 'return { code: code, texte: L.erreurs[code] };', 'return { code: code, texte: msg };')],
  ['erreur inconnue : phrase du serveur ignorée', 'mod', s => rep(s, "texte: phrase || L.erreurs.inconnue", 'texte: L.erreurs.inconnue')],
  ['réponse mal formée acceptée', 'mod', s => rep(rep(s, '!d || !Array.isArray(d.anomalies)', 'false'), 'd.anomalies.filter(', '(d.anomalies || []).filter(')],
  ['panne réseau non rattrapée en lecture', 'mod', s => rep(s, "} catch (e) { return { etat: 'erreur', code: 'inconnue', texte: '' }; }", "} catch (e) { throw e; }")],
  ['tronqué ignoré', 'mod', s => rep(s, 'tronque: d.tronque === true', 'tronque: false')],
  ['type F accepté', 'mod', s => rep(s, "const TYPES = ['B', 'C', 'D', 'E'];", "const TYPES = ['B', 'C', 'D', 'E', 'F'];")],
  ['statut hors lot accepté', 'mod', s => rep(s, 'STATUTS.indexOf(a.statut) >= 0', 'true')],
  ['l’onglet Corrections montre les détectées', 'mod', s => rep(s, "if (f.onglet === 'corrections' && a.statut === 'detecte') return false;", '')],
  ['quinze lignes au lieu de dix', 'mod', s => rep(s, 'const PAGE = 10;', 'const PAGE = 100;')],
  ['« afficher la suite » retiré', 'mod', s => rep(s, "if (vue.length > n) h += '<button type=\"button\" class=\"cb-suite\">'", "if (false) h += '<button type=\"button\" class=\"cb-suite\">'")],
  ['désignation non échappée', 'mod', s => rep(s, "const esc = function (s) { return String(s === null || s === undefined ? '' : s).replace(", "const esc = function (s) { return String(s === null || s === undefined ? '' : s).split('\\u0000').join('').replace(/zzzz/g, ''); void (")],
  ['message tronqué retiré', 'mod', s => rep(s, "if (modele.tronque) h +=", 'if (false) h +=')],
  ['état vide retiré', 'mod', s => rep(s, "esc(!tout.length ? L.vide :", "esc(!tout.length ? '' :")],
  ['« Vu N fois » retiré', 'mod', s => rep(s, 'esc(L.ligne.vuFois(Number(a.observations) || 0))', "''")],
  ['catégorie suggérée absente du détail', 'mod', s => rep(s, "champ(L.detail.categorieSuggeree, a.categorie_proposee || L.detail.aucuneSuggestion)", "''")],
  ['note de déclaration retirée', 'mod', s => rep(s, "(gestes.some(function (g) { return g.cle === 'declarer'; }) ?", '(false ?')],
  ['statut calculé par la page', 'mod', s => rep(s, "L.statuts[a.statut]) + '</span>'\n      + '<span class=\"cb-vu\">", "L.statuts[a.observations > 3 ? 'correction_approuvee' : a.statut]) + '</span>'\n      + '<span class=\"cb-vu\">")],
  ['lexique : « corrigé dans Decenium »', 'voc', s => rep(s, "correction_approuvee: 'Correction approuvée'", "correction_approuvee: 'Corrigé dans Decenium'")],
  ['lexique : le mot renfort', 'voc', s => rep(s, "reserve: 'Cet écran est réservé au gérant et au manager.'", "reserve: 'Cet écran est réservé au gérant, au manager et au renfort.'")],
  ['lexique : type F', 'voc', s => rep(s, "E: 'Plusieurs correspondances' }", "E: 'Plusieurs correspondances', F: 'Présent sans stock' }")],
  ['lexique : vérifiée par import', 'voc', s => rep(s, "correction_declaree_appliquee: 'Correction déclarée appliquée par le gérant'", "correction_declaree_appliquee: 'Correction déclarée appliquée par le gérant', verifiee: 'Vérifiée par import'")],
  ['lexique : doublon possible', 'voc', s => rep(s, "E: 'Plusieurs correspondances' }", "E: 'Plusieurs correspondances', Z: 'Doublon possible' }")],
  ['lexique : statut sans « par le gérant »', 'voc', s => rep(s, 'Correction déclarée appliquée par le gérant', 'Correction faite')],
  ['lexique : les deux catégories confondues', 'voc', s => rep(s, "categorieSuggeree: 'Catégorie suggérée'", "categorieSuggeree: 'Catégorie de l’import'")],
  ['lexique : le vide conclut', 'voc', s => rep(s, ' Cela ne dit pas que le catalogue est sans défaut : seuls les produits scannés sont contrôlés.', ' Le catalogue est sans défaut.')],
  ['lexique : tiret cadratin', 'voc', s => rep(s, "menu: 'Produits'", "menu: 'Produits \u2014'")],
  ['page : thème non synchrone', 'page', s => rep(s, '<script src="nexus-theme.js?v=20261214-1600"></script>', '')],
  ['page : ?v= différents', 'page', s => rep(s, 'nexus-catalogue-bureau.js?v=20261222cb1', 'nexus-catalogue-bureau.js?v=20261222cb2')],
  ['page : accès sans contrôle de rôle', 'page', s => rep(s, 'if (!DROITS.voir)', 'if (false)')],
  ['page : couleur en dur', 'page', s => rep(s, '.cb-erreur{margin-top:14px;', '.cb-erreur{color:#ff0000; margin-top:14px;')],
  ['page : tableau', 'page', s => rep(s, '<main id="corps"', '<table></table><main id="corps"')],
  ['page : en-tête compact retiré', 'page', s => rep(s, 'nx-entete--compact', '')],
  ['Produits : entrée visible à tous', 'produits', s => rep(s, "const ok = (['gerant', 'manager'].includes(employee.role_reel || employee.role) || employee.est_createur === true);", 'const ok = true;')],
  ['Produits : lien mort', 'produits', s => rep(s, 'href="NEXUS-Catalogue-Anomalies-v1.html" data-catalogue-cc4', 'href="#" data-catalogue-cc4')],
  ['Produits : entrée non appelée', 'produits', s => rep(s, '${cartesVues()}${entreeCatalogueCC4()}', '${cartesVues()}')],
  ['Produits : bloc dupliqué', 'produits', s => rep(s, '/* fin CC-4 */', '/* fin CC-4 */\n  /* CC-4 bis */')],
  ['Produits : le renfort cité', 'produits', s => rep(s, 'Anomalies et corrections Decenium', 'Anomalies, corrections et renfort')]
];
(async () => {
  const base = await epreuve(SRC); ok(base.length === 0, 'lexique, module, page, entrée Produits et faux client : aucun écart' + (base.length ? ' : ' + base.join(' | ') : ''));
  for (const [nom, cible, mut] of MUTANTS) {
    let tue;
    try { const s = Object.assign({}, SRC); s[cible] = mut(SRC[cible]); ok(s[cible] !== SRC[cible], 'ancre du mutant « ' + nom + ' » présente'); tue = (await epreuve(s)).length > 0; }
    catch (e) { tue = !/ancre absente/.test(e.message); if (!tue) ok(false, e.message); }
    ok(tue, 'mutant tué : ' + nom);
  }
  console.log('\n' + n + ' vérifications' + (echecs ? ', ' + echecs + ' échec(s)' : '')); process.exit(echecs ? 1 : 0);
})();
