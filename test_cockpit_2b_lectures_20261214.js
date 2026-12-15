// Cockpit, lot 2, incrément 2b : lectures. Fiche docs/conception/cockpit/fiche-lot-2.md ; réponses de Guardian 7708564110, 7709102259 et 7709194755.
//   - plus aucune lecture du stock par rayon (19 requêtes pour 0 candidat) ni du doublon `window.NexusStock` de nexus-stock.js dans Cockpit ;
//   - `products` lu UNE fois, lecture complète partagée (mêmes données pour chaque lecteur) ;
//   - pannes des signaux de risque et du journal nommées dans Cockpit seulement (Brief et Pulse inchangés).
// Le banc ci-dessous EXÉCUTE l'ouverture du Cockpit (journal, produits, caisse, rappels, signaux) contre un faux client qui compte chaque requête.
// Trace d'une autre version : `node test_cockpit_2b_lectures_20261214.js --trace <dossier>` (le dossier contient la page et ses modules).
// Ce que le banc ne mesure pas : les lectures de la porte d'accès et de la barre (employees, shifts, sites…), la durée réseau, le rendu. Aucune épreuve ne fige un ?v=.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const iArg = process.argv.indexOf('--trace');
const DOSSIER = iArg > 0 ? path.resolve(process.argv[iArg + 1]) : __dirname;
const lire = (f, d) => fs.readFileSync(path.join(d || DOSSIER, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const corps = (src, debut) => { const i = src.indexOf(debut); if (i < 0) return ''; let d = src.indexOf('{', src.indexOf(')', i)), niv = 0, j = d; for (; j < src.length; j++) { if (src[j] === '{') niv++; else if (src[j] === '}') { niv--; if (!niv) break; } } return src.slice(i, j + 1); };
const sansComm = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');

// ---- Faux client : compte chaque requête (une page de lecture = une requête HTTP), garde le filtre de site de chacune ----------------------------
const SITE = 'site-fictif';
const NB_PRODUITS = 8500; // 9 requêtes avec la pagination parallèle (1 + 4 + 4), comme la mesure de Guardian
const ARTICLES = Array.from({ length: NB_PRODUITS }, (_, i) => 'A' + i);
function monClient(panne) {
  const journal = [];
  const donnees = {
    products: ARTICLES.map((a, i) => ({ categorie: 'C' + (i % 7), article: a, ca: 10 + i, marge: 3, quantite: 2, prix_vente: 5, periode_debut: '2026-11-01', periode_fin: '2026-11-30' })),
    produits_appel: ARTICLES.map((a) => ({ article: a })), // tout est « produit d'appel » : aucune ligne exploitable, le chemin « ventes non lues » est suivi, la pagination est entière
    journal_decisions: [], v_caisse_ecart_a_traiter: [], rappels: [], nexus_risk_signals: [], dates_courtes_tournees: [{ etat: 'CERTIFIEE', terminee_le: '2026-12-10T12:00:00Z' }], controles_stock: [], stock_releves: [],
  };
  const rpcs = { nexus_stock_lire_etat: [], dates_courtes_prevention_pertes: [], stock_releves_derniers: ARTICLES.map((a) => ({ article: a, categorie: 'C', quantite_theorique: 1, releve_le: '2026-11-01T00:00:00Z' })) };
  function constructeur(type, nom, source) {
    const q = { filtres: [], plage: null };
    const b = {};
    ['order', 'limit', 'neq', 'gte', 'lte', 'is', 'not', 'in', 'or'].forEach((m) => { b[m] = () => b; });
    b.select = (cols) => { q.cols = (cols && cols !== '*') ? String(cols).split(',').map((x) => x.trim()) : null; return b; }; // le serveur ne rend que les colonnes demandées
    b.eq = (c, v) => { q.filtres.push([c, v]); return b; };
    b.range = (a, z) => { q.plage = [a, z]; return b; };
    b.then = (res, rej) => {
      const site = q.filtres.some(([c, v]) => (c === 'site' || c === 'site_id') && v === SITE) || (type === 'rpc' && q.args && q.args.p_site === SITE);
      journal.push({ type, nom, site, plage: q.plage });
      if (panne && panne === nom) return Promise.resolve({ data: null, error: { message: 'panne simulée', code: 'XX000' } }).then(res, rej);
      let data = source.slice();
      if (q.plage) data = data.slice(q.plage[0], q.plage[1] + 1);
      if (q.cols) data = data.map((l) => { const o = {}; q.cols.forEach((c) => { o[c] = l[c]; }); return o; });
      return Promise.resolve({ data, error: null }).then(res, rej);
    };
    return { b, q };
  }
  const client = {
    from: (nom) => { if (!(nom in donnees)) throw new Error('table non prévue : ' + nom); return constructeur('from', nom, donnees[nom]).b; },
    rpc: (nom, args) => { if (!(nom in rpcs)) throw new Error('rpc non prévue : ' + nom); const c = constructeur('rpc', nom, rpcs[nom]); c.q.args = args; return c.b; },
  };
  return { client, journal };
}

// ---- Ouverture du Cockpit : vraies lectures, vraie fonction de la page ---------------------------------------------------------------------------
async function ouvrir(dossier, panne) {
  const { client, journal } = monClient(panne);
  const page = lire('NEXUS-Cockpit-v2.html', dossier);
  const g = vm.createContext({ console: { error() {}, log() {}, warn() {} }, Set, Map, Date, Math, JSON, Number, String, Array, Object, Promise, RegExp, Error, setTimeout });
  g.window = g; g.globalThis = g;
  let stockAppels = 0;
  g.nexusRequireAuth = true; g.nexusClient = client;
  ['nexus-etats-conseiller.js', 'nexus-conseiller.js', 'nexus-conseiller-donnees.js', 'nexus-risques-donnees.js', 'nexus-conseiller-classement.js', 'nexus-dates-courtes-donnees.js', 'nexus-conseiller-cycle.js', 'nexus-stock-moteur.js', 'nexus-conseiller-stock-v3.js'].filter((f) => fs.existsSync(path.join(dossier, f))).forEach((f) => vm.runInContext(lire(f, dossier), g, { filename: f }));
  Object.assign(g, {
    nexusClient: client, SITE_ACTUEL: SITE, nexusFuseauSite: async () => 'America/Martinique', nexusAujourdhuiStation: async () => '2026-12-14',
    SOURCES_NON_LUES: new Set(), JOURNAL_NON_LU: false, JOURNAL_DECISIONS: [], VALIDEES_SITE: new Set(), NexusPeriodes: {}, RISQUES_QUALIFIES_SITE: [], PERIODES_TRIEES_MEMOIRE: [], CA_PAR_PERIODE_ARTICLE: {},
    PERIODE_AFFICHEE: null, PERIODE_AFFICHEE_FIN: null, TENDANCE_DISPONIBLE: null, MEILLEUR_SUCCES: null, PIRE_RISQUE: null, PRODUITS_EN_BAISSE: [], TOP_VENTES: [], PRODUITS_STRATEGIQUES: null,
  });
  vm.runInContext('let JOUR_STATION = null; let STOCK_EN_COURS = false, STOCK_GEN = 0, CHARGEMENT_STOCK = null;\n' + corps(page, 'function jourDuClassement') + '\n' + corps(page, 'async function chargerJournalDecisions') + '\n' + corps(page, 'async function construirePlansAction') + '\nthis.__ouvrir = async () => { await chargerJournalDecisions(); return construirePlansAction(); };\nthis.__nonLues = () => Array.from(SOURCES_NON_LUES);', g);
  await g.__ouvrir();
  return { journal, nonLues: g.__nonLues(), stockAppels, g };
}
const par = (journal, nom) => journal.filter((r) => r.nom === nom).length;

(async () => {
  if (iArg > 0) { // mode trace : on imprime, on n'éprouve rien
    const t = await ouvrir(DOSSIER);
    const noms = [...new Set(t.journal.map((r) => r.nom))];
    console.log('Trace d\'ouverture (' + DOSSIER + ') : ' + t.journal.length + ' requêtes de lecture des données du Cockpit');
    noms.forEach((nm) => console.log('  ' + String(par(t.journal, nm)).padStart(3) + '  ' + nm));
    console.log('  appels au calcul de stock par rayon : ' + t.stockAppels + ' ; sans filtre de site : ' + t.journal.filter((r) => !r.site && r.nom !== 'dates_courtes_prevention_pertes').length);
    return;
  }
  const A = await ouvrir(DOSSIER);
  const noms = [...new Set(A.journal.map((r) => r.nom))].sort();
  ok(A.journal.length > 0 && par(A.journal, 'products') > 0, 'le banc exécute bien l\'ouverture : des requêtes sont comptées');
  ok(par(A.journal, 'products') === 9, '`products` est lu UNE fois : 9 requêtes de pagination pour 8 500 lignes (avant : 18)');
  ok(par(A.journal, 'stock_releves_derniers') === 0 && par(A.journal, 'stock_releves') === 0 && par(A.journal, 'controles_stock') === 0, 'plus aucune lecture du stock par rayon : ni stock_releves_derniers, ni stock_releves, ni controles_stock (avant : 9 + 1 + 9)');
  ok(A.journal.every((r) => r.site || r.nom === 'dates_courtes_prevention_pertes'), 'chaque requête de l\'ouverture est filtrée par site (sauf le RPC Dates courtes, qui dérive le site du compte : épreuve 2d)');
  ok(JSON.stringify(noms) === JSON.stringify(['dates_courtes_prevention_pertes', 'dates_courtes_tournees', 'journal_decisions', 'nexus_risk_signals', 'nexus_stock_lire_etat', 'products', 'produits_appel', 'rappels', 'v_caisse_ecart_a_traiter']), 'les seules tables lues à l\'ouverture sont celles de la liste blanche : ' + noms.join(', '));
  ok(A.journal.length === 17 && par(A.journal, 'nexus_stock_lire_etat') === 1 && par(A.journal, 'dates_courtes_prevention_pertes') === 1 && par(A.journal, 'dates_courtes_tournees') === 1, 'trace après : 14 requêtes de lecture des données du Cockpit (avant : 33), plus l\'unique lecture du Stock Engine (lot 2c), plus les deux lectures Dates courtes : le RPC et la dernière tournée terminée (lot 2d)');
  ok(!A.nonLues.includes('risques') && !A.nonLues.includes('journal') && !A.nonLues.includes('stock'), 'ouverture saine : aucune source nommée « non lue » à tort');

  // Équivalence : les lignes lues par la lecture partagée sont celles de la lecture directe, pour chaque lecteur
  const { client } = monClient();
  const g2 = vm.createContext({ console: { error() {}, log() {}, warn() {} }, Set, Map, Date, Math, JSON, Number, String, Array, Object, Promise, RegExp, Error });
  g2.window = g2; g2.globalThis = g2; vm.runInContext(lire('nexus-conseiller-donnees.js'), g2);
  const D = g2.NexusConseillerDonnees;
  const dir = await D.chargerProduitsLignes(client, SITE), part = await D.chargerProduitsLignes(client, SITE, { partage: true });
  ok(JSON.stringify(dir) === JSON.stringify(part) && dir.toutes.length === NB_PRODUITS, 'équivalence : lecture directe et lecture partagée donnent exactement les mêmes lignes (toutes et sans produits d\'appel)');
  const c2 = monClient(); const g3 = vm.createContext({ console: { error() {}, log() {}, warn() {} }, Set, Map, Date, Math, JSON, Number, String, Array, Object, Promise, RegExp, Error }); g3.window = g3; g3.globalThis = g3; vm.runInContext(lire('nexus-conseiller-donnees.js'), g3);
  const D3 = g3.NexusConseillerDonnees;
  const a1 = await D3.chargerProduitsBrut(c2.client, SITE, { partage: true }), a2 = await D3.chargerProduitsLignes(c2.client, SITE, { partage: true }), a3 = D3.projeter(await D3.chargerProduitsPartage(c2.client, SITE), D3.COLS_MARGE);
  ok(c2.journal.filter((r) => r.nom === 'products').length === 9 && a1.length === 0 && a2.toutes.length === NB_PRODUITS && a3.data.length === NB_PRODUITS && Object.keys(a3.data[0]).join() === D3.COLS_MARGE.join(), 'trois lecteurs successifs (plans, marge, constat) : une seule série de 9 requêtes, chacun reçoit ses colonnes');
  const c4 = monClient(); const g4 = vm.createContext({ console: { error() {}, log() {}, warn() {} }, Set, Map, Date, Math, JSON, Number, String, Array, Object, Promise, RegExp, Error }); g4.window = g4; g4.globalThis = g4; vm.runInContext(lire('nexus-conseiller-donnees.js'), g4);
  await g4.NexusConseillerDonnees.chargerProduitsBrut(c4.client, SITE); await g4.NexusConseillerDonnees.chargerProduitsBrut(c4.client, SITE);
  ok(c4.journal.filter((r) => r.nom === 'products').length === 18, 'sans l\'option, rien ne change pour Brief et les autres lecteurs : lecture directe à chaque appel (2 appels, 18 requêtes)');

  // Pannes nommées dans Cockpit, comportement par défaut conservé ailleurs
  const R = await ouvrir(DOSSIER, 'nexus_risk_signals');
  ok(R.nonLues.includes('risques') && R.journal.some((r) => r.nom === 'nexus_risk_signals'), 'panne des signaux de risque : « risques » est nommé non lu, jamais « aucun signal »');
  const J = await ouvrir(DOSSIER, 'journal_decisions');
  ok(J.nonLues.includes('journal') && J.g.JOURNAL_NON_LU === true, 'panne du journal : « journal » est nommé non lu, jamais « aucune décision notée »');
  const cr = monClient('nexus_risk_signals'); const gr = vm.createContext({ console: { error() {}, log() {}, warn() {} }, Set, Map, Date, Math, JSON, Number, String, Array, Object, Promise, RegExp, Error }); gr.window = gr; gr.globalThis = gr; vm.runInContext(lire('nexus-risques-donnees.js'), gr);
  const defaut = await gr.NexusRisquesDonnees.chargerSignauxSite(cr.client, SITE, { statut: 'surveille' });
  let leve = null; try { await gr.NexusRisquesDonnees.chargerSignauxSite(cr.client, SITE, { statut: 'surveille', signalerErreur: true }); } catch (e) { leve = e; }
  ok(Array.isArray(defaut) && defaut.length === 0 && leve && leve.source === 'nexus_risk_signals', 'chargerSignauxSite : par défaut une liste vide (Brief, Pulse, Rapport inchangés) ; avec `signalerErreur` il lève');
  const cj = monClient('journal_decisions'); const gj = vm.createContext({ console: { error() {}, log() {}, warn() {} }, Set, Map, Date, Math, JSON, Number, String, Array, Object, Promise, RegExp, Error }); gj.window = gj; gj.globalThis = gj; vm.runInContext(lire('nexus-conseiller-donnees.js'), gj);
  const jd = await gj.NexusConseillerDonnees.chargerJournalDecisions(cj.client, SITE); let lj = null; try { await gj.NexusConseillerDonnees.chargerJournalDecisions(cj.client, SITE, { signalerErreur: true }); } catch (e) { lj = e; }
  ok(jd.journal.length === 0 && jd.validees.size === 0 && lj && lj.source === 'journal_decisions', 'chargerJournalDecisions : par défaut vide (Brief inchangé) ; avec `signalerErreur` il lève');

  // Preuves par lecture du code
  const page = lire('NEXUS-Cockpit-v2.html'), pc = sansComm(page);
  ok(!/<script[^>]*nexus-stock\.js/.test(page), 'Cockpit ne charge plus nexus-stock.js (le doublon window.NexusStock qui précédait le Stock Engine)');
  const locaux = [...page.matchAll(/<script[^>]*src="([A-Za-z0-9_.\-]+\.js)/g)].map((m) => m[1]);
  const injectes = ['nexus-stock-moteur.js', 'nexus-reappro-stock-v1.js', 'nexus-conseiller-stock-v3.js', 'nexus-cockpit-stock-v3.js'];
  const exportsMoteur = (lire('nexus-stock-moteur.js').match(/window\.NexusStock=Object\.freeze\(\{([^}]*)\}/) || ['', ''])[1].split(',').map((x) => x.split(':')[0].trim()).filter(Boolean);
  const membres = new Set(); locaux.concat(injectes).forEach((f) => { if (!fs.existsSync(path.join(DOSSIER, f))) return; const t = sansComm(lire(f)); for (const m of t.matchAll(/NexusStock\.(\w+)/g)) membres.add(m[1] + ' <- ' + f); });
  const hors = [...membres].filter((x) => !exportsMoteur.includes(x.split(' ')[0]) && !/^(chargerCandidatsStock|calculer(AnalyseStock|RisqueParRayon))/.test(x));
  ok(exportsMoteur.length >= 8 && membres.size > 0 && hors.length === 0, 'tout ce que les scripts de Cockpit demandent à NexusStock existe dans le Stock Engine : ' + [...membres].map((x) => x.split(' ')[0]).filter((v, i, a) => a.indexOf(v) === i).join(', '));
  const anciens = ['estProduitNonRayon', 'causeProbableStockNegatif', 'calculerSensibilite'];
  ok(locaux.concat(injectes).filter((f) => fs.existsSync(path.join(DOSSIER, f)) && f !== 'nexus-stock.js').every((f) => !anciens.some((a) => new RegExp('NexusStock\\.' + a + '|\\b' + a + '\\(').test(sansComm(lire(f))))) && !anciens.some((a) => pc.includes(a)), 'plus aucun script de Cockpit n\'utilise les fonctions propres à l\'ancien nexus-stock.js : ' + anciens.join(', '));
  ok(!/chargerCandidatsStock/.test(pc), 'Cockpit n\'appelle plus chargerCandidatsStock');
  ok(/chargerCandidatsStock/.test(lire('nexus-brief-donnees.js')) && /chargerCandidatsStock/.test(lire('nexus-conseiller-donnees.js')), 'Brief garde sa lecture (hors du lot) et le module partagé garde la fonction');
  ok(/chargerProduitsBrut\(nexusClient, SITE_ACTUEL, \{ signalerErreur: true, partage: true \}\)/.test(pc), 'Cockpit lit `products` par la lecture partagée');
  const mod = sansComm(lire('nexus-conseiller-donnees.js')) + sansComm(lire('nexus-risques-donnees.js'));
  ok(!/\.insert\(|\.update\(|\.delete\(/.test(sansComm(corps(page, 'async function construirePlansAction') + corps(page, 'async function chargerJournalDecisions'))) , 'aucune écriture à l\'ouverture');
  ok(lire('test_cockpit_isolation_site_20261214.js').includes('nexus-conseiller-donnees.js'), 'l\'épreuve d\'isolation par site couvre les modules de lecture');

  // ---- Mutants : chacun doit être vu ----
  const rep = (src, a, b) => { if (!src.includes(a)) throw new Error('motif absent : ' + a); return src.replace(a, b); };
  async function avecMutant(fichier, a, b, f) {
    const tmp = fs.mkdtempSync('/tmp/mut2b-'); try {
      fs.readdirSync(DOSSIER).filter((x) => /^(nexus-.*\.js|NEXUS-Cockpit-v2\.html)$/.test(x)).forEach((x) => fs.copyFileSync(path.join(DOSSIER, x), path.join(tmp, x)));
      fs.writeFileSync(path.join(tmp, fichier), rep(lire(fichier), a, b)); return await f(tmp);
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  }
  const vu = async (nom, fichier, a, b, test) => { const r = await avecMutant(fichier, a, b, async (d) => { try { return await test(d); } catch (e) { return true; } }); ok(r === true, 'mutant « ' + nom + ' » : détecté'); };
  await vu('Cockpit relit le stock par rayon', 'NEXUS-Cockpit-v2.html', "      const [candidatsCaisseObj, candidatsRappels, candidatsDatesCourtes, signauxRisqueBruts] = await Promise.all([pCaisse, pRappels, pDates, pSignaux]);", "      const candidatsStockRayon = await NexusConseillerDonnees.chargerCandidatsStock(nexusClient, SITE_ACTUEL, {});\n      const [candidatsCaisseObj, candidatsRappels, candidatsDatesCourtes, signauxRisqueBruts] = await Promise.all([pCaisse, pRappels, pDates, pSignaux]);", async (d) => { const t = await ouvrir(d); return par(t.journal, 'stock_releves_derniers') > 0; });
  await vu('Cockpit abandonne la lecture partagée de `products`', 'NEXUS-Cockpit-v2.html', "{ signalerErreur: true, partage: true }", "{ signalerErreur: true }", async (d) => !/chargerProduitsBrut\(nexusClient, SITE_ACTUEL, \{ signalerErreur: true, partage: true \}\)/.test(sansComm(lire('NEXUS-Cockpit-v2.html', d))));
  await vu('la lecture partagée n\'est plus mémorisée', 'nexus-conseiller-donnees.js', 'if (!produitsPartages[siteId]) {', 'if (true) {', async (d) => { const g = vm.createContext({ console: { error() {}, log() {}, warn() {} }, Set, Map, Date, Math, JSON, Number, String, Array, Object, Promise, RegExp, Error }); g.window = g; g.globalThis = g; vm.runInContext(lire('nexus-conseiller-donnees.js', d), g); const c = monClient(); await g.NexusConseillerDonnees.chargerProduitsLignes(c.client, SITE, { partage: true }); await g.NexusConseillerDonnees.chargerProduitsLignes(c.client, SITE, { partage: true }); return c.journal.filter((r) => r.nom === 'products').length !== 9; });
  await vu('la panne des signaux redevient muette', 'NEXUS-Cockpit-v2.html', "chargerSignauxSite(nexusClient, SITE_ACTUEL, filtreSignaux)", "chargerSignauxSite(nexusClient, SITE_ACTUEL, {})", async (d) => { const t = await ouvrir(d, 'nexus_risk_signals'); return !t.nonLues.includes('risques'); });
  await vu('la panne du journal redevient muette', 'NEXUS-Cockpit-v2.html', "chargerJournalDecisions(nexusClient, SITE_ACTUEL, { signalerErreur: true })", "chargerJournalDecisions(nexusClient, SITE_ACTUEL)", async (d) => { const t = await ouvrir(d, 'journal_decisions'); return !t.nonLues.includes('journal'); });
  await vu('le journal non lu est oublié par la remise à zéro des sources', 'NEXUS-Cockpit-v2.html', "if (JOURNAL_NON_LU) SOURCES_NON_LUES.add('journal');", "", async (d) => { const t = await ouvrir(d, 'journal_decisions'); return !t.nonLues.includes('journal'); });
  await vu('le défaut de chargerSignauxSite lève (Brief et Pulse changés)', 'nexus-risques-donnees.js', "if (f.signalerErreur) {", "if (true) {", async (d) => { const g = vm.createContext({ console: { error() {}, log() {}, warn() {} }, Set, Map, Date, Math, JSON, Number, String, Array, Object, Promise, RegExp, Error }); g.window = g; g.globalThis = g; vm.runInContext(lire('nexus-risques-donnees.js', d), g); try { await g.NexusRisquesDonnees.chargerSignauxSite(monClient('nexus_risk_signals').client, SITE, {}); return false; } catch (e) { return true; } });
  await vu('le défaut de chargerJournalDecisions lève (Brief changé)', 'nexus-conseiller-donnees.js', "if (opts && opts.signalerErreur) throw erreurLecture('journal_decisions', error);", "throw erreurLecture('journal_decisions', error);", async (d) => { const g = vm.createContext({ console: { error() {}, log() {}, warn() {} }, Set, Map, Date, Math, JSON, Number, String, Array, Object, Promise, RegExp, Error }); g.window = g; g.globalThis = g; vm.runInContext(lire('nexus-conseiller-donnees.js', d), g); try { await g.NexusConseillerDonnees.chargerJournalDecisions(monClient('journal_decisions').client, SITE); return false; } catch (e) { return true; } });
  await vu('nexus-stock.js est rechargé par Cockpit', 'NEXUS-Cockpit-v2.html', '<script src="nexus-conseiller-donnees.js', '<script src="nexus-stock.js"></script>\n<script src="nexus-conseiller-donnees.js', async (d) => /<script[^>]*nexus-stock\.js/.test(lire('NEXUS-Cockpit-v2.html', d)));
  await vu('une lecture sans filtre de site', 'nexus-conseiller-donnees.js', ".from('rappels').select('*').eq('site', siteId)", ".from('rappels').select('*')", async (d) => { const t = await ouvrir(d); return t.journal.some((r) => !r.site); });
  console.log('\n' + n + ' épreuves');
})().catch((e) => { console.error(e && e.message); process.exitCode = 1; });
