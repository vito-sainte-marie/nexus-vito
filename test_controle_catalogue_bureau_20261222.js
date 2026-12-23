'use strict';
// CONTROLE-CATALOGUE, lot 1, CC-4 : épreuve de l'écran du bureau (NEXUS-Catalogue-Anomalies-v1.html, nexus-catalogue-bureau.js, lexique) et de son entrée dans Produits.
// Règle 12.10 : règle, épreuve, mutants. Le client est un FAUX CLIENT qui REFUSE comme la base le déclarerait (droit_refuse, transition_refusee, introuvable, valeur_invalide,
// panne réseau, liste tronquée) : la page n'est jamais éprouvée contre un client qui accepte tout (leçon de #686).
// Ce que cette épreuve NE prouve PAS : l'apparence (aucun navigateur ici), le comportement sur la vraie base (rien n'est appliqué), les ACL réelles, l'accessibilité au lecteur d'écran.
const fs = require('fs'), path = require('path'), vm = require('vm');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const F = { voc: 'nexus-vocabulaire-catalogue-bureau.js', mod: 'nexus-catalogue-bureau.js', page: 'NEXUS-Catalogue-Anomalies-v1.html', produits: 'NEXUS-Produits-v1.html', cc3vocab: 'nexus-vocabulaire-controle-catalogue.js' };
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
      if (nom === 'dates_courtes_poser_correspondance') {
        const gestion = ctx.employe.role === 'gerant' || ctx.employe.role === 'manager' || ctx.employe.est_createur === true;
        if (!gestion) return err('droit_refuse', 'le rattachement est réservé au manager, au gérant et au créateur');
        if (args.p_type !== 'ean') return err('type_inconnu', 'libelle ou ean');
        const ean = v => /^(\d{8}|\d{13})$/.test(String(v));
        if (!ean(args.p_ancienne) || !ean(args.p_nouvelle)) return err('cle_invalide', 'valeur illisible');
        if (args.p_ancienne === args.p_nouvelle) return err('cle_invalide', 'les clés doivent différer');
        ctx.ratt = ctx.ratt || [];
        if (ctx.ratt.indexOf(args.p_ancienne) >= 0) return err('deja_rattache', 'cette ancienne clé a déjà un rattachement actif');
        ctx.ratt.push(args.p_ancienne);
        return { data: { statut: 'cree', id: 'r1' }, error: null };
      }
      const gerant = ctx.employe.role === 'gerant' || ctx.employe.est_createur === true, manager = ctx.employe.role === 'manager';
      if (!gerant && !manager) return err('droit_refuse', 'réservé au bureau');
      if (args.p_site !== ctx.employe.site) return err('droit_refuse', 'autre site');
      if (nom === 'controle_catalogue_identifier') {
        const q = String(args.p_requete || '').trim();
        if (q.length < 2 || q.length > 80) return err('valeur_invalide', 'la requête fait de 2 à 80 caractères');
        if (ctx.malformeIdentifier) return { data: { site: args.p_site }, error: null };
        return { data: { site: args.p_site, articles: (ctx.articles || []).filter(a => a.libelle.toLowerCase().indexOf(q.toLowerCase()) >= 0).slice(0, 50) }, error: null };
      }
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
  const gs = (statut, d) => M.gestesPossibles({ statut, type: 'C', categorie_proposee: 'Épicerie' }, d).map(g => g.statut).join(',');
  if (gs('detecte', dm) !== 'proposition_a_examiner') bad('manager sur détecté : ' + gs('detecte', dm));
  if (gs('proposition_a_examiner', dm) !== '') bad('manager sur proposition : ' + gs('proposition_a_examiner', dm));
  if (gs('correction_approuvee', dm) !== '') bad('manager sur approuvée : ' + gs('correction_approuvee', dm));
  if (gs('correction_declaree_appliquee', dm) !== '' || gs('correction_declaree_appliquee', dg) !== '') bad('rien après déclarée appliquée');
  if (gs('detecte', dg) !== 'proposition_a_examiner,correction_approuvee') bad('gérant sur détecté : ' + gs('detecte', dg));
  if (gs('proposition_a_examiner', dg) !== 'correction_approuvee') bad('gérant sur proposition');
  if (gs('correction_approuvee', dg) !== 'correction_declaree_appliquee') bad('gérant sur approuvée');
  // 2 bis. N'approuver qu'un changement précis : catégorie proposée, ou rapprochement proposé dans le motif ; sinon seule « Mettre à l'examen » reste, avec la mention.
  { const g = (a, d) => M.gestesPossibles(a, d).map(x => x.cle).join(',');
    const sans = [['B sans proposition', { type: 'B', categorie_proposee: null }], ['D sans rapprochement', { type: 'D', motif: 'Code inconnu.' }], ['E', { type: 'E', motif: 'Plusieurs correspondances.' }], ['D au motif vide après le préfixe', { type: 'D', motif: L.decision.prefixeRapprochement }]];
    for (const [nom, a] of sans) for (const st of ['detecte', 'proposition_a_examiner']) {
      if (/approuver/.test(g(Object.assign({ statut: st }, a), dg))) bad('Approuver proposé sans changement précis : ' + nom + ' (' + st + ')');
      const h = M.pageHtml({ total: 1, tronque: false, anomalies: [Object.assign(an(11, a.type, st), a)] }, L, dg, UI());
      if (!h.includes(L.decision.aPreciser) || /class="cb-decision"/.test(h) || /data-statut="correction_approuvee"/.test(h)) bad('anomalie sans décision précise : mention « Correction à préciser dans Decenium », aucun bouton Approuver (' + nom + ', ' + st + ')');
    }
    if (g({ statut: 'detecte', type: 'B', categorie_proposee: null }, dg) !== 'proposer') bad('B sans proposition : seul « Mettre à l’examen » reste');
    if (g({ statut: 'detecte', type: 'D', motif: L.decision.prefixeRapprochement + 'Eau minérale 1,5 L' }, dg) !== 'proposer,approuver') bad('D avec rapprochement proposé : Approuver offert');
    if (g({ statut: 'proposition_a_examiner', type: 'C', categorie_proposee: 'Épicerie' }, dg) !== 'approuver') bad('C avec catégorie proposée : Approuver offert, bien que le serveur la propose');
    const hc = M.pageHtml({ total: 1, tronque: false, anomalies: [an(2, 'C', 'detecte', { designation: 'Eau fictive', categorie_import: 'Non classé', categorie_proposee: 'Boissons' })] }, L, dg, UI());
    const bloc = (hc.match(/<div class="cb-decision">[\s\S]*?<\/dl><\/div>/) || [''])[0];
    if (!(bloc.includes('Eau fictive') && bloc.includes('Non classé') && bloc.includes('Boissons')) || !(bloc.indexOf('Eau fictive') < bloc.indexOf('Non classé') && bloc.indexOf('Non classé') < bloc.indexOf('Boissons'))) bad('décision exacte : article, catégorie de l’import, puis catégorie proposée');
    if (hc.indexOf('class="cb-decision"') > hc.indexOf('data-statut="correction_approuvee"')) bad('la décision exacte précède le bouton Approuver');
    const hr = M.pageHtml({ total: 1, tronque: false, anomalies: [an(7, 'D', 'detecte', { code_lu: '3000000000999', motif: L.decision.prefixeRapprochement + 'Eau minérale 1,5 L' })] }, L, dg, UI());
    const br = (hr.match(/<div class="cb-decision">[\s\S]*?<\/dl><\/div>/) || [''])[0];
    if (!(br.includes('3000000000999') && br.includes('Eau minérale 1,5 L')) || br.indexOf('3000000000999') > br.indexOf('Eau minérale 1,5 L')) bad('décision exacte d’un rapprochement : code lu, puis article proposé');
    const hm2 = M.pageHtml({ total: 1, tronque: false, anomalies: [an(2, 'C', 'detecte', { categorie_proposee: 'Boissons' })] }, L, dm, UI());
    if (/class="cb-decision"/.test(hm2) || /class="cb-geste" data-statut="correction_approuvee"/.test(hm2)) bad('le manager ne voit ni Approuver ni la décision à approuver');
    const motifPage = (src.cc3vocab.match(/motifRapprochement: function \(libelle\) \{ return '([^']*)' \+ libelle/) || [])[1];
    if (motifPage !== L.decision.prefixeRapprochement) bad('le préfixe du motif de rapprochement (écran de scan) est celui que le bureau reconnaît');
    if (/la gestion/.test(L.rattachement.note + L.rattachement.erreurs.droit_refuse) || !/manager ou le gérant/.test(L.rattachement.note) || !/manager ou le gérant/.test(L.rattachement.erreurs.droit_refuse)) bad('libellés du rattachement : « un manager ou le gérant »');
  }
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
  // 4b. Rapprochement d'un code : lecture du catalogue puis geste de Dates courtes, sur geste humain seulement.
  const ARTS = [{ libelle: 'Jus Orange 1L', ean: '2000000000053', categorie_import: 'Boissons', par_rattachement: false }, { libelle: 'Jus Orange 50cl sans code', ean: null, categorie_import: 'Boissons', par_rattachement: false }];
  c = fauxClient({ employe: MANAGER, anomalies: MIX, articles: ARTS });
  let ch = await M.chercherArticles(c, 's1', 'jus orange');
  if (ch.etat !== 'ok' || ch.articles.length !== 2 || c.appels.join() !== 'controle_catalogue_identifier') bad('recherche d’article : une seule RPC de lecture : ' + c.appels.join());
  ch = await M.chercherArticles(c, 's1', 'a');
  if (ch.etat !== 'erreur' || ch.texte !== L.rattachement.erreurs.valeur_invalide) bad('recherche trop courte refusée lisiblement');
  c = fauxClient({ employe: MANAGER, anomalies: MIX, articles: ARTS, malformeIdentifier: true }); ch = await M.chercherArticles(c, 's1', 'jus');
  if (ch.etat !== 'erreur') bad('réponse mal formée de la recherche');
  c = fauxClient({ employe: MANAGER, anomalies: MIX, reseau: true }); ch = await M.chercherArticles(c, 's1', 'jus');
  if (ch.etat !== 'erreur') bad('panne réseau de la recherche');
  c = fauxClient({ employe: { role: 'caissier', site: 's1' }, anomalies: MIX, articles: ARTS }); ch = await M.chercherArticles(c, 's1', 'jus');
  if (ch.etat !== 'erreur' || ch.texte !== L.rattachement.erreurs.droit_refuse && ch.texte !== L.erreurs.droit_refuse) bad('recherche refusée à un rôle hors bureau : ' + JSON.stringify(ch));
  c = fauxClient({ employe: MANAGER, anomalies: MIX, articles: ARTS });
  let rt = await M.rattacher(c, '2000000000060', '2000000000053');
  if (rt.etat !== 'ok' || c.appels.join() !== 'dates_courtes_poser_correspondance') bad('rattachement : un seul appel, le geste de Dates courtes : ' + c.appels.join());
  rt = await M.rattacher(c, '2000000000060', '2000000000053');
  if (rt.etat !== 'refus' || rt.code !== 'deja_rattache' || rt.texte !== L.rattachement.erreurs.deja_rattache) bad('déjà rattaché lisible');
  rt = await M.rattacher(c, '123', '2000000000053');
  if (rt.etat !== 'refus' || rt.texte !== L.rattachement.erreurs.cle_invalide) bad('code non EAN : refus du serveur affiché');
  rt = await M.rattacher(c, '2000000000077', '123456789012');
  if (rt.etat !== 'refus' || rt.code !== 'cle_invalide') bad('EAN de 12 chiffres refusé par le serveur');
  c = fauxClient({ employe: { role: 'caissier', site: 's1' }, anomalies: MIX }); rt = await M.rattacher(c, '2000000000060', '2000000000053');
  if (rt.etat !== 'refus' || rt.texte !== L.rattachement.erreurs.droit_refuse) bad('un compte sans droit est refusé et le dit');
  c = fauxClient({ employe: MANAGER, anomalies: MIX, reseau: true }); rt = await M.rattacher(c, '2000000000060', '2000000000053');
  if (rt.etat !== 'refus') bad('panne réseau du rattachement');
  c = fauxClient({ employe: MANAGER, anomalies: MIX }); await M.rattacher(c, '2000000000060', '2000000000053');
  if (c.appels.indexOf('controle_catalogue_changer_statut') >= 0) bad('le rattachement ne change aucun statut');
  const cand = M.candidatsHtml(L, ARTS);
  if ((cand.match(/class="cb-meme"/g) || []).length !== 1 || !/data-ean="2000000000053"/.test(cand) || !cand.includes(L.rattachement.sansCode)) bad('bouton seulement pour un article qui a un code');
  if (!M.candidatsHtml(L, []).includes(L.rattachement.aucun)) bad('aucun article : message');
  if (/cb-meme/.test(M.pageHtml({ total: 4, tronque: false, anomalies: MIX }, L, M.droits(GERANT), UI()))) bad('aucun bouton de rattachement avant la recherche');
  const hd = M.pageHtml({ total: 1, tronque: false, anomalies: [an(7, 'D', 'detecte')] }, L, M.droits(MANAGER), UI());
  if (!/class="cb-ratt" data-code="300000000007"/.test(hd)) bad('le rattachement est proposé sur une anomalie D');
  if (!hd.includes(L.rattachement.chercher) || !hd.includes(L.rattachement.note)) bad('recherche et note du rattachement');
  for (const t of ['B', 'C', 'E']) if (/class="cb-ratt"/.test(M.pageHtml({ total: 1, tronque: false, anomalies: [an(8, t, 'detecte')] }, L, M.droits(MANAGER), UI()))) bad('rattachement proposé sur un type ' + t);
  if (/class="cb-ratt"/.test(M.pageHtml({ total: 1, tronque: false, anomalies: [an(9, 'D', 'detecte', { code_lu: null })] }, L, M.droits(MANAGER), UI()))) bad('rattachement sans code lu');
  if (/class="cb-ratt"/.test(M.pageHtml({ total: 1, tronque: false, anomalies: [an(9, 'D', 'correction_declaree_appliquee')] }, L, M.droits(GERANT), UI({ statut: 'tous' })))) bad('rattachement sur une anomalie déjà déclarée appliquée');
  // 5. Page : ce que chaque rôle voit.
  const mod = { total: 4, tronque: false, anomalies: MIX };
  const hm = M.pageHtml(mod, L, dm, UI({ statut: 'tous' })), hg = M.pageHtml(mod, L, dg, UI({ statut: 'tous' }));
  if (/data-statut="correction_approuvee"[^>]*class="cb-geste"|class="cb-geste" data-statut="correction_approuvee"/.test(hm) || /class="cb-geste" data-statut="correction_declaree_appliquee"/.test(hm)) bad('le manager voit un geste réservé au gérant');
  if (!/class="cb-geste" data-statut="proposition_a_examiner"/.test(hm)) bad('le manager ne voit pas « mettre à l’examen »');
  if (!/class="cb-geste" data-statut="correction_approuvee"/.test(hg) || !/class="cb-geste" data-statut="correction_declaree_appliquee"/.test(hg)) bad('le gérant ne voit pas ses gestes');
  if (!hg.includes(L.gestes.noteDeclarer) || hm.includes(L.gestes.noteDeclarer)) bad('la note de la déclaration suit le geste');
  for (const t of ['B', 'C', 'D', 'E']) if (!hg.includes(L.types[t])) bad('type ' + t + ' non affiché');
  for (const s of ['detecte', 'proposition_a_examiner', 'correction_approuvee', 'correction_declaree_appliquee']) if (!hg.includes(L.statuts[s])) bad('statut ' + s + ' non affiché');
  if (!hg.includes(L.detail.categorieImport) || !hg.includes(L.detail.categorieSuggeree) || L.detail.categorieImport === L.detail.categorieSuggeree) bad('catégorie de l’import et catégorie suggérée distinctes');
  for (const a of MIX) if (!new RegExp('data-anomalie="' + a.id + '"[\\s\\S]*?<span class="cb-badge cb-statut" data-statut="' + a.statut + '">' + L.statuts[a.statut] + '<').test(hg)) bad('statut de la ligne ' + a.id + ' tel que le serveur le rend');
  if (!hg.includes(L.ligne.observations(1)) || !hg.includes(L.ligne.observations(3)) || /Vu \d+ fois/.test(hg)) bad('le nombre compte des observations, et le dit');
  if (!hg.includes(L.synthese(4, M.compter(MIX))) || (hg.match(/class="cb-synthese"/g) || []).length !== 1 || /Contrôle terrain/.test(hg)) bad('une seule phrase de situation, qui porte aussi le contrôle terrain');
  const hc = M.pageHtml(mod, L, dg, UI({ onglet: 'corrections' }));
  if (hc.includes('data-statut="detecte"') || !hc.includes('data-anomalie="id3"') || hc.includes('data-anomalie="id2"') || hc.includes('data-anomalie="id4"')) bad('onglet Corrections, À faire : les approuvées seules, sans détectées, en examen ni appliquées');
  const hh = M.pageHtml(mod, L, dg, UI({ onglet: 'corrections', vue: 'historique' }));
  if (!hh.includes('data-anomalie="id4"') || hh.includes('data-anomalie="id3"')) bad('onglet Corrections, Historique : les déclarées appliquées seules');
  if (!/class="cb-vue" data-vue="afaire" aria-pressed="true"/.test(hc) || !/class="cb-vue" data-vue="historique" aria-pressed="true"/.test(hh) || !hc.includes(L.corrections.sens.afaire) || !hh.includes(L.corrections.sens.historique)) bad('À faire et Historique : deux vues, chacune dit ce qu\'elle compte');
  if (!hc.includes(L.corrections.porteeStation) || hc.includes(L.corrections.porteeType) || !M.pageHtml(mod, L, dg, UI({ onglet: 'corrections', type: 'D' })).includes(L.corrections.porteeType)) bad('le texte dit si le compte porte sur toute la station ou sur un seul type');
  if (/cb-statut-sel/.test(hc)) bad('Corrections : pas de filtre de statut qui mélangerait À faire et Historique');
  // Liste de travail : l'historique en est absent, les non traités d'abord, l'historique atteint par le filtre de statut.
  const hw = M.pageHtml(mod, L, dg, UI());
  if (hw.includes('data-anomalie="id4"') || !['id1', 'id2', 'id3'].every(i => hw.includes('data-anomalie="' + i + '"'))) bad('liste de travail sans l\'historique');
  const ordre = M.filtrer([an(5, 'B', 'correction_approuvee'), an(6, 'B', 'detecte'), an(7, 'B', 'proposition_a_examiner')], {}).map(a => a.id).join();
  if (ordre !== 'id6,id7,id5') bad('les non traités d\'abord : ' + ordre);
  if (M.filtrer(MIX, { statut: 'correction_declaree_appliquee' }).map(a => a.id).join() !== 'id4' || M.filtrer(MIX, { statut: 'tous' }).length !== 4) bad('l\'historique est atteint par le filtre de statut');
  // Statut : filtre visible sur téléphone (hors de la zone repliée), valeurs réelles.
  const iSel = hw.indexOf('cb-statut-sel'), iZone = hw.indexOf('id="cb-filtres-zone"');
  if (iSel < 0 || iSel > iZone || iSel > hw.indexOf('class="cb-ligne"')) bad('le filtre de statut est visible, hors de la zone « Filtrer »');
  if (!M.pageHtml(mod, L, dg, UI({ statut: 'correction_approuvee' })).includes('<option value="correction_approuvee" selected>')) bad('le statut choisi est conservé');
  // Type et statut : deux pastilles distinctes.
  if (!/<span class="cb-badge cb-type">[^<]+<\/span><span class="cb-badge cb-statut" data-statut="[a-z_]+">/.test(hg)) bad('type et statut : deux pastilles distinctes');
  // Synthèse : les quatre statuts réels, disjoints, sans total déduit.
  const sy = L.synthese(14, { detecte: 4, proposition_a_examiner: 4, correction_approuvee: 3, correction_declaree_appliquee: 3 });
  if (sy !== '14 signalements · 4 nouveaux · 4 en examen · 3 approuvées · 3 appliquées' || /dont|à examiner|pas encore examin/.test(sy)) bad('la phrase de situation : ' + sy);
  if (L.synthese(1, { detecte: 1, proposition_a_examiner: 0, correction_approuvee: 0, correction_declaree_appliquee: 0 }) !== '1 signalement · 1 nouveau') bad('statuts nuls omis, singulier');
  const cp = M.compter(MIX); if (JSON.stringify(cp) !== JSON.stringify({ detecte: 1, proposition_a_examiner: 1, correction_approuvee: 1, correction_declaree_appliquee: 1 })) bad('compter : un par statut');
  // « Code non lu » : jamais quand le signalement parle d'un code.
  for (const t of ['B', 'D', 'E']) { const c = M.codeDe(an(9, t, 'detecte', { code_lu: null, cle_article: 'nom:x' }), L); if (c.valeur === L.ligne.sansCode || !c.valeur) bad('type ' + t + ' sans code : ne dit pas « Code non lu »'); }
  const cle = M.codeDe(an(9, 'B', 'detecte', { code_lu: null, cle_article: 'gtin14:03000000000099' }), L);
  if (cle.valeur !== '3000000000099' || cle.libelle !== L.detail.codeArticle) bad('code repris de la clé de l\'article : ' + JSON.stringify(cle));
  if (M.codeDe(an(9, 'D', 'detecte', { code_lu: null, cle_article: 'code:ABC123' }), L).valeur !== 'ABC123') bad('code: de la clé');
  if (M.codeDe(an(9, 'C', 'detecte', { code_lu: null, cle_article: 'nom:x' }), L).valeur !== L.ligne.sansCode) bad('Sans catégorie choisi par son nom : « Code non lu » reste vrai');
  if (M.codeDe(an(9, 'B', 'detecte', { code_lu: '12345678' }), L).valeur !== '12345678') bad('le code lu prime');
  for (const t of ['B', 'D', 'E']) { const hx = M.pageHtml({ total: 1, tronque: false, anomalies: [an(9, t, 'detecte', { code_lu: null, cle_article: 'nom:x', motif: 'Le même code porte plusieurs catégories' })] }, L, dg, UI()); if (hx.includes('Code non lu')) bad('« Code non lu » affiché pour un motif de code (type ' + t + ')'); }
  if (/F|G/.test(Object.keys(L.types).join(''))) bad('lexique : types F ou G');
  // Premier écran (375 par 812 et 1280 par 800), réglé PAR CONSTRUCTION, non vu : avant la première ligne, seulement les onglets, une phrase de situation,
  // la recherche et le bouton « Filtrer ». Aucune phrase de règle, aucun filtre ouvert, aucun deuxième compteur.
  const iLigne = hg.indexOf('class="cb-ligne"');
  if (iLigne < 0) bad('première ligne introuvable');
  const avantListe = hg.slice(0, iLigne);
  if (avantListe.includes(L.regle) || /cb-regle/.test(avantListe)) bad('aucune phrase de règle avant la première ligne');
  if (!hg.slice(iLigne).includes(L.regle) || (hg.match(/cb-regle/g) || []).length !== 1 || hg.indexOf('cb-regle') < hg.lastIndexOf('class="cb-ligne"')) bad('les règles : une seule ligne discrète, après la liste');
  if (/cb-ouvert/.test(hg) || !/class="cb-filtrer" aria-expanded="false" aria-controls="cb-filtres-zone"/.test(hg) || !hg.includes('>' + L.filtres.bouton + '<')) bad('filtres fermés par défaut, bouton « Filtrer » présent');
  if (!/class="cb-recherche"/.test(avantListe) || avantListe.indexOf('cb-recherche') > avantListe.indexOf('cb-filtrer')) bad('la recherche reste visible, avant « Filtrer »');
  if ((avantListe.match(/<p /g) || []).length > 1 || (avantListe.match(/<select/g) || []).length < 3) bad('un seul paragraphe avant la liste (la synthèse) ; les listes déroulantes sont dans la zone des filtres');
  const ouv = M.pageHtml(mod, L, dg, UI({ filtres: true }));
  if (!/class="cb-filtres cb-ouvert"/.test(ouv) || !/aria-expanded="true"/.test(ouv)) bad('« Filtrer » ouvre la zone');
  if (!M.pageHtml(mod, L, dg, UI({ type: 'B', categorie: 'Boissons' })).includes(L.filtres.boutonActifs(2))) bad('le bouton dit combien de filtres sont actifs');
  const hv = M.pageHtml({ total: 0, tronque: false, anomalies: [] }, L, dg, UI());
  if (/class="cb-synthese"/.test(hv) || !hv.includes(L.vide)) bad('vide : pas de phrase de situation, le message dit ce qu\'il ne conclut pas');
  // En-tête : bandeau Contrôle, Jour et Nuit, mêmes fichiers que l'écran de scan (aucun binaire en double).
  for (const f of ['nuit', 'jour']) for (const w of [800, 1200, 1600]) { const nom = 'assets/controle/controle-banniere-' + f + '-' + w + '.webp'; if (!src.page.includes(nom)) bad('bandeau ' + f + ' ' + w + ' absent de la page'); else if (!fs.existsSync(path.join(__dirname, nom))) bad('fichier du bandeau absent : ' + nom); }
  if (!/class="cb-bandeau"/.test(src.page) || src.page.indexOf('class="cb-bandeau"') > src.page.indexOf('id="nexus-header"') || !/\[data-theme="jour"\] \.cb-bandeau \.nuit\{display:none;\}/.test(src.page)) bad('bandeau avant l\'en-tête, Nuit et Jour selon le thème');
  if (!/@media \(max-width:759px\)\{\.cb-filtres:not\(\.cb-ouvert\)\{display:none;\}\}/.test(src.page) || !/@media \(min-width:760px\)\{\.cb-filtres\{display:flex; flex-wrap:nowrap;\}[^}]*\}[^}]*\.cb-filtrer\{display:none;\}\}/.test(src.page)) bad('téléphone : filtres derrière « Filtrer » ; bureau : une rangée sans bouton');
  if (/class="sous"|cbSous/.test(src.page)) bad('aucune phrase de sous-titre avant la liste');
  if (!/ev\.target\.closest\('\.cb-filtrer'\)\) \{ UI\.filtres = !UI\.filtres; afficher\(\); return; \}/.test(src.page)) bad('« Filtrer » ouvre et ferme la zone');
  // Gestes de page : changer d'onglet remet « À faire » ; les deux vues et le filtre de statut sont câblés.
  if (!/UI\.onglet = ong\.getAttribute\('data-onglet'\); UI\.statut = ''; UI\.vue = 'afaire';/.test(src.page) || !/UI\.vue = vue\.getAttribute\('data-vue'\)/.test(src.page) || !/classList\.contains\('cb-statut-sel'\)\) UI\.statut = t\.value/.test(src.page)) bad('onglet, vues À faire et Historique, statut : câblés');
  if (/#[0-9a-fA-F]{3,6}\b/.test(src.page.split('<style>')[1].split('</style>')[0].replace(/:root\{[^}]*\}/g, '').replace(/:root\[data-theme="jour"\]\{[^}]*\}/g, ''))) bad('aucune couleur en dur hors des jetons');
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
  const tab = /const RPC = \{([^}]*)\}/.exec(src.mod), noms = tab ? [...tab[1].matchAll(/'(\w+)'/g)].map(m => m[1]) : [];
  if (noms.sort().join() !== 'controle_catalogue_changer_statut,controle_catalogue_identifier,controle_catalogue_lister,dates_courtes_poser_correspondance') bad('RPC déclarées : ' + noms.join());
  if ([...code.matchAll(/\.rpc\(([^,]+),/g)].map(m => m[1]).sort().join() !== 'RPC.identifier,RPC.lister,RPC.rattacher,RPC.statut') bad('appels .rpc : ' + [...code.matchAll(/\.rpc\(([^,]+),/g)].map(m => m[1]).join());
  if (/rpc\(\s*['"]/.test(code)) bad('nom de RPC en dur hors de la table RPC');
  if (!/p_type: 'ean', p_ancienne: String\(codeLu\), p_nouvelle: String\(eanArticle\)/.test(src.mod)) bad('rattachement : p_type ean, code lu, ean de l\'article');
  const pg = src.page.slice(src.page.indexOf('<script>\n(function'));
  if ((pg.match(/M\.rattacher\(/g) || []).length !== 1 || !/async function poserRattachement\(bouton\)[\s\S]*?M\.rattacher\(/.test(pg) || !/const meme = ev\.target\.closest\('\.cb-meme'\);\s*if \(meme\) \{ await poserRattachement\(meme\)/.test(pg)) bad('le rattachement n\'est appelé que par le clic sur « Même produit que cet article ? »');
  const iPoser = pg.indexOf('async function poserRattachement'), corpsPoser = pg.slice(iPoser, pg.indexOf('\n  }\n', iPoser));
  if (/M\.rattacher\(/.test(src.mod) || /changerStatut/.test(corpsPoser)) bad('aucun enchaînement du rattachement et d\'un statut');
  if (/DROITS\.declarer|DROITS\.approuver/.test(pg.slice(pg.indexOf('async function poserRattachement'), pg.indexOf('async function poserRattachement') + 900))) bad('le rattachement ne dépend pas des droits du gérant');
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
const repRe = (s, re, b) => { if (!re.test(s)) throw new Error('ancre absente : ' + re); return s.replace(re, b); };
const MUTANTS = [
  ['Approuver même sans changement précis', 'mod', s => rep(s, 'if (d.approuver && precis) g.push({ statut: \'correction_approuvee\', cle: \'approuver\' }); }\n    else if', 'if (d.approuver) g.push({ statut: \'correction_approuvee\', cle: \'approuver\' }); }\n    else if')],
  ['Approuver sans changement précis sur une anomalie à examiner', 'mod', s => rep(s, "else if (a.statut === 'proposition_a_examiner') { if (d.approuver && precis)", "else if (a.statut === 'proposition_a_examiner') { if (d.approuver)")],
  ['Approuver refusé à tort malgré la catégorie proposée', 'mod', s => rep(s, "if (cat) return { genre: 'categorie', categorie: cat };", '')],
  ['rapprochement du motif non reconnu', 'mod', s => rep(s, "motif.indexOf(pre) === 0 &&", 'false &&')],
  ['décision exacte absente', 'mod', s => rep(s, '      + decisionHtml(a, L, d)\n', '')],
  ['décision exacte après le bouton', 'mod', s => rep(s, "      + decisionHtml(a, L, d)\n      + (gestes.length ?", "      + (gestes.length ?").replace("      + rattachementHtml(a, L)", "      + decisionHtml(a, L, d)\n      + rattachementHtml(a, L)")],
  ['mention « à préciser » absente', 'mod', s => rep(s, "if (!x) return '<p class=\"cb-note cb-apreciser\">' + esc(L.decision.aPreciser) + '</p>';", "if (!x) return '';")],
  ['décision montrée au manager', 'mod', s => rep(s, 'if (!d.approuver) return \'\';', '')],
  ['catégorie de l’import omise de la décision', 'mod', s => rep(s, "champ(L.decision.categorieImport, a.categorie_import || L.detail.aucune) + ", '')],
  ['libellé « la gestion » (rattachement)', 'voc', s => rep(s, 'tant qu’un manager ou le gérant ne l’a pas confirmé', 'tant que la gestion ne l’a pas confirmé')],
  ['préfixe du motif divergent', 'voc', s => rep(s, "prefixeRapprochement: 'Rapprochement proposé : '", "prefixeRapprochement: 'Rapprochement suggéré : '")],
  ['le manager approuve', 'mod', s => rep(s, 'approuver: gerant, declarer: gerant', 'approuver: gerant || manager, declarer: gerant')],
  ['le manager déclare', 'mod', s => rep(s, 'approuver: gerant, declarer: gerant', 'approuver: gerant, declarer: gerant || manager')],
  ['le caissier voit l’écran', 'mod', s => rep(s, 'voir: gerant || manager,', "voir: gerant || manager || role === 'caissier',")],
  ['le créateur est ignoré', 'mod', s => rep(s, "role === 'gerant' || e.est_createur === true", "role === 'gerant'")],
  ['rôle de fiche au lieu du rôle réel', 'mod', s => rep(s, 'e.role_reel || e.role', 'e.role')],
  ['geste manager sur approuvée', 'mod', s => rep(s, "if (d.declarer) g.push({ statut: 'correction_declaree_appliquee'", "if (true) g.push({ statut: 'correction_declaree_appliquee'")],
  ['déclaration proposée sur détecté', 'mod', s => rep(s, "if (d.approuver && precis) g.push({ statut: 'correction_approuvee', cle: 'approuver' }); }\n    else if", "if (d.approuver && precis) g.push({ statut: 'correction_approuvee', cle: 'approuver' }); if (d.declarer) g.push({ statut: 'correction_declaree_appliquee', cle: 'declarer' }); }\n    else if")],
  ['écriture directe', 'mod', s => rep(s, 'const r = await client.rpc(RPC.statut', "await client.from('catalogue_anomalies').update({ statut: statut }); const r = await client.rpc(RPC.statut")],
  ['upsert', 'mod', s => rep(s, 'const r = await client.rpc(RPC.lister', 'await client.upsert({}); const r = await client.rpc(RPC.lister')],
  ['prompt()', 'page', s => rep(s, 'geste.disabled = true;', "prompt('x'); geste.disabled = true;")],
  ['RPC de plus', 'mod', s => rep(s, "lister: 'controle_catalogue_lister'", "lister: 'controle_catalogue_tournee'")],
  ['erreur : le code brut au lieu du texte', 'mod', s => rep(s, 'return { code: code, texte: L.erreurs[code] };', 'return { code: code, texte: msg };')],
  ['erreur inconnue : phrase du serveur ignorée', 'mod', s => rep(s, "texte: phrase || L.erreurs.inconnue", 'texte: L.erreurs.inconnue')],
  ['réponse mal formée acceptée', 'mod', s => rep(rep(s, '!d || !Array.isArray(d.anomalies)', 'false'), 'd.anomalies.filter(', '(d.anomalies || []).filter(')],
  ['panne réseau non rattrapée en lecture', 'mod', s => rep(s, "} catch (e) { return { etat: 'erreur', code: 'inconnue', texte: '' }; }", "} catch (e) { throw e; }")],
  ['tronqué ignoré', 'mod', s => rep(s, 'tronque: d.tronque === true', 'tronque: false')],
  ['type F accepté', 'mod', s => rep(s, "const TYPES = ['B', 'C', 'D', 'E'];", "const TYPES = ['B', 'C', 'D', 'E', 'F'];")],
  ['statut hors lot accepté', 'mod', s => rep(s, 'STATUTS.indexOf(a.statut) >= 0', 'true')],
  ['l’onglet Corrections mélange À faire et Historique', 'mod', s => rep(s, "if (a.statut !== (f.vue === 'historique' ? HISTORIQUE : 'correction_approuvee')) return false;", '')],
  ['l’historique reste dans la liste de travail', 'mod', s => rep(s, '} else if (a.statut === HISTORIQUE) return false;', '}')],
  ['les non traités ne passent plus d’abord', 'mod', s => rep(s, '(RANG[x.a.statut] - RANG[y.a.statut]) || ', '')],
  ['le filtre de statut replié dans « Filtrer »', 'mod', s => rep(s, "    if (!corrections) {\n      h += '<label class=\"cb-label cb-statut-zone\">", "    if (false) {\n      h += '<label class=\"cb-label cb-statut-zone\">")],
  ['« Code non lu » pour un code', 'mod', s => rep(s, "valeur: a.type === 'C' ? L.ligne.sansCode : L.ligne.codeNonConserve", 'valeur: L.ligne.sansCode')],
  ['vue Historique non câblée', 'page', s => rep(s, "UI.vue = vue.getAttribute('data-vue')", "UI.vue = 'afaire'")],
  ['onglet sans retour à À faire', 'page', s => rep(s, "UI.statut = ''; UI.vue = 'afaire';", "UI.statut = '';")],
  ['couleur en dur dans la pastille', 'page', s => rep(s, '.cb-badge.cb-statut{border-color:var(--t-cyan); color:var(--t-cyan);}', '.cb-badge.cb-statut{border-color:#24D8E3; color:var(--t-cyan);}')],
  ['le code de la clé ignoré', 'mod', s => rep(s, "if (g) return", "if (false) return")],
  ['quinze lignes au lieu de dix', 'mod', s => rep(s, 'const PAGE = 10;', 'const PAGE = 100;')],
  ['« afficher la suite » retiré', 'mod', s => rep(s, "if (vue.length > n) h += '<button type=\"button\" class=\"cb-suite\">'", "if (false) h += '<button type=\"button\" class=\"cb-suite\">'")],
  ['désignation non échappée', 'mod', s => rep(s, "const esc = function (s) { return String(s === null || s === undefined ? '' : s).replace(", "const esc = function (s) { return String(s === null || s === undefined ? '' : s).split('\\u0000').join('').replace(/zzzz/g, ''); void (")],
  ['message tronqué retiré', 'mod', s => rep(s, "if (modele.tronque) h +=", 'if (false) h +=')],
  ['état vide retiré', 'mod', s => rep(s, "esc(!tout.length ? L.vide :", "esc(!tout.length ? '' :")],
  ['« Vu N fois » retiré', 'mod', s => rep(s, 'esc(L.ligne.observations(Number(a.observations) || 0))', "''")],
  ['catégorie suggérée absente du détail', 'mod', s => rep(s, "champ(L.detail.categorieSuggeree, a.categorie_proposee || L.detail.aucuneSuggestion)", "''")],
  ['note de déclaration retirée', 'mod', s => rep(s, "(gestes.some(function (g) { return g.cle === 'declarer'; }) ?", '(false ?')],
  ['statut calculé par la page', 'mod', s => rep(s, "L.statuts[a.statut]) + '</span>'\n      + '<span class=\"cb-vu\">", "L.statuts[a.observations > 3 ? 'correction_approuvee' : a.statut]) + '</span>'\n      + '<span class=\"cb-vu\">")],
  ['rattachement : appel automatique après la recherche', 'page', s => rep(s, "if (r.etat === 'ok') { zone.innerHTML = M.candidatsHtml(L, r.articles); return; }", "if (r.etat === 'ok') { zone.innerHTML = M.candidatsHtml(L, r.articles); if (r.articles[0] && r.articles[0].ean) M.rattacher(nexusClient, bloc.getAttribute('data-code'), r.articles[0].ean); return; }")],
  ['rattachement : appelé hors du clic', 'page', s => rep(s, "    zone.innerHTML = '<p class=\"cb-portee\">' + L.rattachement.enCours + '</p>';", "    M.rattacher(nexusClient, bloc.getAttribute('data-code'), '2000000000053'); zone.innerHTML = '';")],
  ['rattachement : autre RPC de Dates courtes (annulation)', 'mod', s => rep(s, "rattacher: 'dates_courtes_poser_correspondance'", "rattacher: 'dates_courtes_annuler_correspondance'")],
  ['rattachement : autre RPC de Dates courtes (enregistrer)', 'mod', s => rep(s, "rattacher: 'dates_courtes_poser_correspondance'", "rattacher: 'dates_courtes_enregistrer'")],
  ['rattachement : type libellé', 'mod', s => rep(s, "p_type: 'ean', p_ancienne", "p_type: 'libelle', p_ancienne")],
  ['rattachement : paramètres inversés', 'mod', s => rep(s, 'p_ancienne: String(codeLu), p_nouvelle: String(eanArticle)', 'p_ancienne: String(eanArticle), p_nouvelle: String(codeLu)')],
  ['rattachement : le refus du serveur ignoré', 'mod', s => rep(s, "if (r.error) { const e = erreurTexte(r.error, L); return { etat: 'refus', code: e.code, texte: L.rattachement.erreurs[e.code] || e.texte }; }", '')],
  ['rattachement : bouton pour un article sans code', 'mod', s => rep(s, "(p.ean ? '<button type=\"button\" class=\"cb-meme\"", "(true ? '<button type=\"button\" class=\"cb-meme\"")],
  ['rattachement : proposé sur tous les types', 'mod', s => rep(s, "if (a.type !== 'D' || !a.code_lu ||", 'if (!a.code_lu ||')],
  ['rattachement : proposé sans code lu', 'mod', s => rep(s, "if (a.type !== 'D' || !a.code_lu ||", "if (a.type !== 'D' ||")],
  ['rattachement : proposé après la déclaration', 'mod', s => rep(s, " || a.statut === 'correction_declaree_appliquee') return '';", ") return '';")],
  ['rattachement : statut posé en même temps', 'page', s => rep(s, "    retour.setAttribute('data-etat', 'ok'); retour.textContent = L.rattachement.fait;", "    await M.changerStatut(nexusClient, EMPLOYE.site_id, bouton.closest('.cb-ligne').getAttribute('data-anomalie'), 'proposition_a_examiner'); retour.setAttribute('data-etat', 'ok'); retour.textContent = L.rattachement.fait;")],
  ['rattachement : réservé au gérant côté page', 'page', s => rep(s, 'async function poserRattachement(bouton) {', 'async function poserRattachement(bouton) { if (!DROITS.declarer) return;')],
  ['rattachement : recherche sans lecture du site', 'mod', s => rep(s, 'p_site: site, p_requete:', 'p_requete:')],
  ['lexique : rattachement dit renfort', 'voc', s => rep(s, "Seul un manager ou le gérant peut rattacher ce code.", "Seul le renfort peut rattacher ce code.")],
  ['lexique : rattachement promet une correction Decenium', 'voc', s => rep(s, 'Aucune fiche n’est créée.', 'Corrigé dans Decenium.')],
  ['premier écran : règles avant la liste', 'mod', s => rep(rep(s, "    // Les règles : une ligne discrète, après la liste.\n    h += '<p class=\"cb-portee cb-regle\">' + esc(L.regle) + '</p>';\n", ''), "    if (modele.total > 0) h += '<p class=\"cb-synthese\">'", "    h += '<p class=\"cb-portee cb-regle\">' + esc(L.regle) + '</p>';\n    if (modele.total > 0) h += '<p class=\"cb-synthese\">'")],
  ['premier écran : filtres ouverts par défaut', 'mod', s => rep(s, "(ui.filtres ? ' cb-ouvert' : '')", "' cb-ouvert'")],
  ['premier écran : bouton Filtrer retiré', 'mod', s => rep(s, "+ '<button type=\"button\" class=\"cb-filtrer\"", "+ '<button type=\"button\" hidden class=\"cb-autre\"")],
  ['premier écran : recherche retirée du premier écran', 'mod', s => rep(s, 'class="cb-recherche" value=', 'class="cb-autre" value=')],
  ['premier écran : deuxième compteur', 'mod', s => rep(s, "    if (modele.tronque) h +=", "    if (modele.total > 0) h += '<p class=\"cb-portee\">Contrôle terrain : ' + modele.total + '</p>';\n    if (modele.tronque) h +=")],
  ['premier écran : règle en deux paragraphes', 'mod', s => rep(s, "h += '<p class=\"cb-portee cb-regle\">' + esc(L.regle) + '</p>';", "h += '<p class=\"cb-portee cb-regle\">' + esc(L.regle) + '</p><p class=\"cb-portee cb-regle\">' + esc(L.regle) + '</p>';")],
  ['premier écran : bouton sans compte des filtres', 'mod', s => rep(s, 'esc(actifs ? L.filtres.boutonActifs(actifs) : L.filtres.bouton)', 'esc(L.filtres.bouton)')],
  ['page : filtres visibles en téléphone', 'page', s => rep(s, '@media (max-width:759px){.cb-filtres:not(.cb-ouvert){display:none;}}', '')],
  ['page : bureau sans rangée', 'page', s => rep(s, '.cb-filtres{display:flex; flex-wrap:nowrap;}', '.cb-filtres{display:grid;}')],
  ['page : bouton Filtrer visible en bureau', 'page', s => rep(s, ' .cb-filtrer{display:none;}}', ' .cb-filtrer{display:block;}}')],
  ['page : bandeau retiré', 'page', s => repRe(s, /<span class="cb-bandeau"[\s\S]*?<\/span>\n/, '')],
  ['page : bandeau Jour retiré', 'page', s => repRe(s, /\s*<img class="jour"[^>]*>/, '')],
  ['page : bandeau après l\'en-tête', 'page', s => { const m = /(  <span class="cb-bandeau"[\s\S]*?<\/span>\n)(  <div class="header[^\n]*\n[\s\S]*?<\/div>\n)/.exec(s); if (!m) throw new Error('ancre absente : bandeau'); return s.replace(m[0], m[2] + m[1]); }],
  ['page : bandeau en double binaire', 'page', s => rep(s, 'controle-banniere-nuit-800.webp', 'banniere-copie-800.webp')],
  ['page : sous-titre avant la liste', 'page', s => rep(s, '<p id="cbMessage"', '<p class="sous" id="cbSous"></p><p id="cbMessage"')],
  ['page : Filtrer sans effet', 'page', s => rep(s, 'UI.filtres = !UI.filtres; afficher(); return;', 'return;')],
  ['lexique : « corrigé dans Decenium »', 'voc', s => rep(s, "correction_approuvee: 'Correction approuvée'", "correction_approuvee: 'Corrigé dans Decenium'")],
  ['lexique : le mot renfort', 'voc', s => rep(s, "reserve: 'Cet écran est réservé au gérant et au manager.'", "reserve: 'Cet écran est réservé au gérant, au manager et au renfort.'")],
  ['lexique : type F', 'voc', s => rep(s, "E: 'Plusieurs correspondances' }", "E: 'Plusieurs correspondances', F: 'Présent sans stock' }")],
  ['lexique : vérifiée par import', 'voc', s => rep(s, "correction_declaree_appliquee: 'Correction déclarée appliquée par le gérant'", "correction_declaree_appliquee: 'Correction déclarée appliquée par le gérant', verifiee: 'Vérifiée par import'")],
  ['lexique : doublon possible', 'voc', s => rep(s, "E: 'Plusieurs correspondances' }", "E: 'Plusieurs correspondances', Z: 'Doublon possible' }")],
  ['lexique : statut sans « par le gérant »', 'voc', s => rep(s, 'Correction déclarée appliquée par le gérant', 'Correction faite')],
  ['lexique : les deux catégories confondues', 'voc', s => rep(s, "categorieSuggeree: 'Catégorie suggérée'", "categorieSuggeree: 'Catégorie de l’import'")],
  ['lexique : le vide conclut', 'voc', s => rep(s, ' Cela ne dit pas que le catalogue est sans défaut : seuls les produits scannés sont contrôlés.', ' Le catalogue est sans défaut.')],
  ['lexique : tiret cadratin', 'voc', s => rep(s, "menu: 'Produits'", "menu: 'Produits \u2014'")],
  // Les ancres des mutants de page sont des expressions régulières : la construction de la CI réécrit les ?v= de la page.
  ['page : thème non synchrone', 'page', s => repRe(s, /<script src="nexus-theme\.js[^"]*"><\/script>/, '')],
  ['page : ?v= différents', 'page', s => repRe(s, /nexus-catalogue-bureau\.js\?v=\w+/, 'nexus-catalogue-bureau.js?v=zzdifferent')],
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
