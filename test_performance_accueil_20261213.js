// Lot 4 (décision du gérant du 13/12/2026) : performance de l'accueil. Mesure Guardian en Production : 101 requêtes,
// dont station_config 7, audits_caisse 7, products 23 (la table lue trois fois en entier). Aucun résultat ne change.
'use strict';
const fs = require('fs');
const assert = require('assert');
const vm = require('vm');
let n = 0;
function ok(c, m) { assert.ok(c, m); n++; console.log('ok  ' + m); }
const lire = f => fs.readFileSync(f, 'utf8');
function charger(fichier, extra) {
  const g = Object.assign({ console, Promise, Date, Set, Map, Math, JSON, Object, Array }, extra || {});
  g.window = g; g.globalThis = g;
  vm.createContext(g); vm.runInContext(lire(fichier), g, { filename: fichier });
  return g;
}

(async () => {
  // =============== 1. station_config : une requête par page et par station
  const SC = charger('nexus-station-config-lecture.js').NexusStationConfig;
  function clientConfig(ligne, erreur) {
    const appels = [];
    return { appels, from(t) { return { select(cols) { return { eq(k, v) { return { async maybeSingle() { appels.push([t, cols, v]); return erreur ? { data: null, error: erreur } : { data: ligne(v), error: null }; } }; } }; } }; } };
  }
  const LIGNE = s => ({ site: s, manager_pointage_requis: true, pointage_actif: false, reception_carburant_role: 'manager', parametres_inventaire: { x: 1 }, horaires: { quart1: 1 }, jaugeage_carburant_actif: true, fuseau_horaire: 'America/Martinique', prix_carburants: { sp: 1 }, cuves_carburants: { go: 1 }, paye_config: 'SECRET' });
  let c = clientConfig(LIGNE);
  const lus = await Promise.all(SC.COLONNES.map(col => SC.colonne(c, 'S1', col)));
  ok(c.appels.length === 1, 'neuf colonnes lues par des appelants différents = UNE requête (avant : une requête par colonne)');
  ok(lus.every((r, i) => r.error === null && Object.keys(r.data).length === 1 && JSON.stringify(r.data[SC.COLONNES[i]]) === JSON.stringify(LIGNE('S1')[SC.COLONNES[i]])), 'chaque appelant reçoit sa colonne seule, avec la valeur de la base');
  ok(!/paye_config|planning/.test(c.appels[0][1]), 'aucune colonne de paye ni de planning dans la lecture partagée');
  const deux = await SC.colonnes(c, 'S1', ['horaires', 'fuseau_horaire']);
  ok(c.appels.length === 1 && deux.data.horaires.quart1 === 1 && deux.data.fuseau_horaire === 'America/Martinique' && !('pointage_actif' in deux.data), 'deux colonnes d\'un coup : la même requête, seulement les colonnes demandées');
  await SC.colonne(c, 'S2', 'horaires');
  ok(c.appels.length === 2 && c.appels[1][2] === 'S2', 'autre station : nouvelle lecture (jamais le cache d\'une autre station)');
  await SC.colonne(c, 'S1', 'paye_config');
  ok(c.appels.length === 3 && c.appels[2][1] === 'paye_config', 'colonne hors liste partagée : lecture directe, comme avant');
  SC.invalider('S1'); await SC.colonne(c, 'S1', 'horaires');
  ok(c.appels.length === 4, 'invalidation : la lecture suivante repart de la base');
  SC.invalider();
  const ce = clientConfig(null, { message: 'réseau' });
  const e1 = await SC.colonne(ce, 'S1', 'horaires'), e2 = await SC.colonne(ce, 'S1', 'pointage_actif');
  ok(e1.error && e2.error && ce.appels.length === 2, 'lecture en erreur : chaque appelant reçoit l\'erreur (donc ses valeurs par défaut) et RIEN n\'est mémorisé (il relit)');
  const sans = clientConfig(() => null);
  const r0 = await SC.colonne(sans, 'S9', 'horaires');
  ok(r0.error === null && r0.data === null, 'station sans ligne : data null, comme maybeSingle');

  // Câblage : plus aucune lecture directe d'une colonne partagée dans l'accueil
  const APP = lire('NEXUS-App-v1.html');
  const directes = (APP.match(/from\('station_config'\)\.select\('([a-z_]+)'\)/g) || []);
  ok(directes.length === 0, 'NEXUS-App-v1.html : plus aucune lecture directe station_config d\'une colonne (' + directes.length + ')');
  ok((APP.match(/nexusLireConfigStation\(siteId, \['[a-z_]+'\]\)/g) || []).length === 6, 'les 6 lectures de l\'accueil passent par nexusLireConfigStation (la 7e, prix_carburants, est décidée sur l\'historique des tarifs depuis PRIX-DU-MOIS-HISTORISES lot A)');
  ok(/nexus-station-config-lecture\.js\?v=[^"]+"><\/script>\s*<script defer src="nexus-station\.js/.test(APP), 'le module est chargé avant nexus-station.js (différé, ordre conservé)');
  const AUTH = lire('nexus-auth.js');
  ok(/function nexusLireConfigStation\(siteId, colonnes\)\{\s*if\(typeof NexusStationConfig!=='undefined'\) return NexusStationConfig\.colonnes\(/.test(AUTH) && /return nexusClient\.from\('station_config'\)\.select\(colonnes\.join\(', '\)\)/.test(AUTH), 'nexus-auth : lecture partagée si chargée, sinon lecture directe d\'avant');
  ['nexus-station.js', 'nexus-menu-faits.js', 'nexus-desktop.js', 'nexus-carburant-donnees.js', 'nexus-carburants-p0-performance.js', 'nexus-carburants-p0-fixes.js'].forEach(f => {
    const t = lire(f);
    ok(/NexusStationConfig\.colonnes?\(/.test(t) && /from\('station_config'\)\.select\(/.test(t), f + ' : lecture partagée si le module est là, sinon sa lecture directe d\'avant');
  });

  // =============== 2. products : une lecture, trois lecteurs, mêmes résultats
  const compteur = { appels: [] };
  function produitsFactices(nb) {
    const rows = [];
    for (let i = 0; i < nb; i++) rows.push({ categorie: 'C' + (i % 7), article: 'A' + String(i % 900).padStart(4, '0'), ca: Math.round((i * 37.31 % 500) * 100) / 100, marge: Math.round((i * 11.7 % 90) * 100) / 100, quantite: i % 13, periode_debut: '2026-' + String(1 + (i % 11)).padStart(2, '0') + '-01', periode_fin: '2026-' + String(1 + (i % 11)).padStart(2, '0') + '-28', site: 'S1' });
    return rows;
  }
  const BASE = produitsFactices(2500);
  function clientProduits(rows) {
    const appels = [];
    function builder(table) {
      const st = { table, cols: null, orders: [] };
      const b = {
        select(cols) { st.cols = cols; return b; }, eq() { return b; },
        order(col, o) { st.orders.push([col, o.ascending]); return b; },
        async range(a, z) {
          appels.push({ table, cols: st.cols, orders: st.orders.length });
          let r = rows.slice();
          st.orders.slice().reverse().forEach(([col, asc]) => { r = r.slice().sort((x, y) => (x[col] < y[col] ? -1 : x[col] > y[col] ? 1 : 0) * (asc ? 1 : -1)); });
          const cols = st.cols.split(',').map(x => x.trim());
          return { data: r.slice(a, z + 1).map(l => { const o = {}; cols.forEach(cn => { o[cn] = l[cn]; }); return o; }), error: null };
        },
        async maybeSingle() { return { data: null, error: null }; },
        then(res) { return Promise.resolve({ data: [], error: null }).then(res); },
      };
      return b;
    }
    return { appels, from: builder };
  }
  const CD = charger('nexus-conseiller-donnees.js', { nexusFuseauSite: async () => 'America/Martinique' });
  const D = CD.NexusConseillerDonnees;
  // 2a. Une lecture au lieu de trois
  const cp = clientProduits(BASE);
  const [l1, partMarge, partTempo] = await Promise.all([
    D.chargerProduitsLignes(cp, 'S1', { partage: true }),
    D.chargerProduitsPartage(cp, 'S1').then(r => D.projeter(r, D.COLS_MARGE)),
    D.chargerProduitsPartage(cp, 'S1').then(r => D.projeter(r, D.COLS_TEMPO)),
  ]);
  const pagesPartagees = cp.appels.filter(a => a.table === 'products').length;
  const cd = clientProduits(BASE);
  await D.chargerProduitsLignes(cd, 'S1');
  const pagesUneLecture = cd.appels.filter(a => a.table === 'products').length;
  ok(pagesPartagees === pagesUneLecture, 'trois lecteurs partagés = les pages d\'UNE seule lecture (' + pagesPartagees + ' pages ; avant : 3 lectures, 23 requêtes en Production)');
  // 2b. Résultats identiques
  const direct = clientProduits(BASE);
  const dLignes = await D.chargerProduitsLignes(direct, 'S1');
  ok(JSON.stringify(l1) === JSON.stringify(dLignes), 'lignes pour les candidats Produits : résultat identique (toutes et sansAppel)');
  const brutMarge = [], dm = await (async () => { const out = []; let from = 0; for (;;) { const r = await direct.from('products').select('categorie, article, ca, marge, periode_debut, periode_fin').eq('site', 'S1').order('periode_debut', { ascending: false }).order('article', { ascending: true }).range(from, from + 999); out.push(...r.data); if (r.data.length < 1000) break; from += 1000; } return out; })();
  ok(JSON.stringify(partMarge.data) === JSON.stringify(dm), 'marge de l\'accueil : mêmes lignes, mêmes colonnes, même ordre que sa lecture directe');
  // 2c. Tempo : le résultat ne dépend pas de l'ordre des produits (la lecture d'origine n'était pas triée)
  const T = charger('nexus-tempo.js').NexusTempo;
  if (T && T.calculerConstatTempo) {
    const audits = [];
    for (let j = 0; j < 90; j++) for (const q of ['matin', 'soir']) { const d = new Date(Date.UTC(2026, 8, 1 + j)).toISOString().slice(0, 10); audits.push({ date: d, quart: q, vente_piste: 1000 + j * 3, vente_boutique: 400 + (j % 9) * 17, ecart_piste: 0, ecart_boutique: 0, employes_piste: [], employes_boutique: [] }); }
    const triee = D.projeter({ data: BASE.slice().sort((a, b) => (a.periode_debut < b.periode_debut ? 1 : a.periode_debut > b.periode_debut ? -1 : a.article < b.article ? -1 : 1)) }, D.COLS_TEMPO).data;
    const melangee = BASE.slice().sort(() => Math.random() - 0.5).map(l => ({ categorie: l.categorie, article: l.article, ca: l.ca, periode_debut: l.periode_debut, periode_fin: l.periode_fin }));
    const A = T.calculerConstatTempo(audits, triee, () => false, 'America/Martinique', new Date(Date.UTC(2026, 11, 13, 15)));
    const B = T.calculerConstatTempo(audits, melangee, () => false, 'America/Martinique', new Date(Date.UTC(2026, 11, 13, 15)));
    ok(JSON.stringify(A) === JSON.stringify(B), 'constat Tempo : résultat identique que les produits arrivent triés (lecture partagée) ou dans un ordre quelconque (lecture d\'origine)');
  } else console.log('  (nexus-tempo non chargeable ici : épreuve d\'ordre sautée)');
  // 2d. Câblage : seuls les appels de l'accueil demandent le partage
  ok(/calculerCandidatsHome\(nexusClient, SITE_HOME, employee\.role, \{ partage: true \}\)/.test(APP) && /chargerMargePlusHome\(nexusClient, SITE_HOME, \{ partage: true \}\)/.test(APP) && /chargerConstatTempo\(nexusClient, SITE_HOME, \{ partage: true \}\)/.test(APP), 'l\'accueil demande le partage pour ses trois lecteurs');
  const BRIEF = lire('NEXUS-Brief-v1.html') + lire('nexus-brief-donnees.js');
  ok(!/\{ partage: true \}|opts\.partage/.test(BRIEF), 'Brief ne demande rien : sa lecture reste directe, inchangée');
  await D.chargerProduitsLignes(clientProduits(BASE), 'S1');   // sans partage : lecture directe
  const sansPartage = clientProduits(BASE); await D.chargerProduitsLignes(sansPartage, 'S2'); await D.chargerProduitsLignes(sansPartage, 'S2');
  ok(sansPartage.appels.filter(a => a.table === 'products').length === 2 * pagesUneLecture, 'sans demande de partage : chaque appel relit (comportement d\'avant)');

  // =============== 3. audits_caisse : une lecture large, les fenêtres couvertes en sont servies
  const AUD = [];
  for (let j = 0; j < 100; j++) for (const q of ['1', '2']) { const d = new Date(Date.UTC(2026, 8, 1 + j)).toISOString().slice(0, 10); AUD.push({ date: d, quart: q, litrage_gazole: j * 10 + (q === '1' ? 1 : 2), litrage_sp95: j * 7, litrage_gnr: q === '1' ? null : 3 }); }
  function clientAudits(rows, erreur) {
    const appels = [];
    function mk() {
      const f = { gte: [], lt: [], lte: [], eq: [] }; let lim = null;
      const b = {
        select() { return b; }, eq(k, v) { if (k === 'date') f.eq.push(v); return b; }, gte(k, v) { f.gte.push(v); return b; }, lt(k, v) { f.lt.push(v); return b; }, lte(k, v) { f.lte.push(v); return b; },
        order() { return b; }, limit(x) { lim = x; return b; },
        then(res) { appels.push(JSON.parse(JSON.stringify(f))); if (erreur) return Promise.resolve({ data: null, error: erreur }).then(res);
          let r = rows.filter(l => f.gte.every(v => l.date >= v) && f.lt.every(v => l.date < v) && f.lte.every(v => l.date <= v) && f.eq.every(v => l.date === v));
          if (lim) r = r.slice(0, lim); return Promise.resolve({ data: r, error: null }).then(res); },
      };
      return b;
    }
    return { appels, from: () => mk() };
  }
  const CAR = charger('nexus-carburant-donnees.js', { NexusCarburantMoteur: {}, nexusFuseauSite: async () => 'America/Martinique' }).NexusCarburantDonnees;
  const cl = clientAudits(AUD);
  const direct2 = (de, a, op) => { const c2 = clientAudits(AUD); const b = c2.from('audits_caisse').select('x').eq('site', 'S').gte('date', de); return (op === 'lt' ? b.lt('date', a) : b.lte('date', a)).then(r => r); };
  await CAR.preparerLitragesPartages(cl, 'S', '2026-09-01', '2026-12-10');
  const fenetres = [['2026-12-01', '2026-12-07', 'lte'], ['2026-11-24', '2026-11-30', 'lte'], ['2026-11-05', '2026-12-04', 'lt'], ['2026-09-10', '2026-12-09', 'lt'], ['2026-12-08', '2026-12-08', 'lte'], ['2026-12-07', '2026-12-10', 'lte']];
  let toutEgal = true;
  for (const [de, a, op] of fenetres) {
    const via = await CAR.litragesAudits(cl, 'S', de, a, op, () => { throw new Error('repli inattendu ' + de); });
    const d2 = await direct2(de, a, op);
    const cle = r => JSON.stringify(r.data.map(l => [l.date, l.quart, l.litrage_gazole, l.litrage_sp95, l.litrage_gnr]).sort());
    if (cle(via) !== cle(d2)) toutEgal = false;
  }
  ok(toutEgal, 'six fenêtres (semaines, deux fenêtres de contrôle, le jour) servies depuis la lecture large : mêmes lignes que les requêtes d\'origine');
  ok(cl.appels.length === 1, 'une seule requête audits_caisse pour les six fenêtres (avant : une par fenêtre)');
  let repli = 0;
  await CAR.litragesAudits(cl, 'S', '2026-08-01', '2026-08-31', 'lte', () => { repli++; return { data: [], error: null }; });
  await CAR.litragesAudits(cl, 'S', '2026-12-01', '2026-12-31', 'lte', () => { repli++; return { data: [], error: null }; });
  await CAR.litragesAudits(cl, 'AUTRE', '2026-12-01', '2026-12-02', 'lte', () => { repli++; return { data: [], error: null }; });
  await CAR.litragesAudits(cl, 'S', undefined, '2026-12-02', 'lte', () => { repli++; return { data: [], error: null }; });
  ok(repli === 4, 'fenêtre non couverte (trop ancienne, trop lointaine), autre station, borne absente : la requête d\'origine part');
  const clErr = clientAudits(AUD, { message: 'x' });
  await CAR.preparerLitragesPartages(clErr, 'E', '2026-09-01', '2026-12-10');
  let r1 = 0; await CAR.litragesAudits(clErr, 'E', '2026-12-01', '2026-12-02', 'lte', () => { r1++; return { data: [], error: null }; });
  ok(r1 === 1, 'lecture large en erreur : repli sur la requête d\'origine');
  const gros = []; for (let i = 0; i < 1200; i++) gros.push({ date: '2026-10-01', quart: String(i), litrage_gazole: 1 });
  const clGros = clientAudits(gros);
  await CAR.preparerLitragesPartages(clGros, 'G', '2026-09-01', '2026-12-10');
  let r2 = 0; await CAR.litragesAudits(clGros, 'G', '2026-10-01', '2026-10-02', 'lte', () => { r2++; return { data: [], error: null }; });
  ok(r2 === 1, 'lecture large tronquée (1000 lignes) : jamais utilisée, repli sur la requête d\'origine');
  const CARSRC = lire('nexus-carburant-donnees.js') + lire('nexus-carburants-p0-performance.js');
  const restantes = []; const reA = /client\.from\('audits_caisse'\)/g; let mm;
  while ((mm = reA.exec(CARSRC))) { const avant = CARSRC.slice(Math.max(0, mm.index - 170), mm.index), apres = CARSRC.slice(mm.index, mm.index + 260); if (/litrage/.test(apres) && !/litragesAudits\(/.test(avant) && !/Promise\.resolve\(/.test(avant)) restantes.push(apres.slice(0, 90).replace(/\s+/g, ' ')); }
  ok(restantes.length <= 2, 'lectures de litrages hors litragesAudits : seules celles sans borne de date connue restent directes (' + restantes.length + ')' + (restantes.length ? ' ' + JSON.stringify(restantes) : ''));
  const APPD = lire('nexus-app-donnees.js');
  ok(/preparerLitragesPartages\(client, siteId, dec\(aujourdhui, -120\), dec\(aujourdhui, 7\)\)/.test(APPD), 'seul l\'accueil prépare la lecture large (120 jours en arrière, 7 en avant)');
  ok(!/preparerLitragesPartages/.test(lire('nexus-brief-donnees.js') + lire('NEXUS-Brief-v1.html') + lire('NEXUS-Carburants-Pilotage-v1.html')), 'Brief et Carburants ne préparent rien : lectures directes, inchangées');

  // =============== 3 bis. Toute écriture de station_config par une page ou un module chargé par l'accueil invalide la lecture partagée
  // (relevé Guardian, revue de #561) : sinon, après l'enregistrement des prix, une nouvelle vérification relirait les anciens.
  const pagesAvecModule = fs.readdirSync('.').filter(f => /\.html$/.test(f) && /nexus-station-config-lecture\.js/.test(lire(f)));
  const fichiersChargesParAccueil = new Set(pagesAvecModule);
  pagesAvecModule.forEach(pg => (lire(pg).match(/src="(nexus-[a-z0-9-]+\.js)/g) || []).forEach(m => fichiersChargesParAccueil.add(m.slice(5))));
  const ecritures = [];
  fichiersChargesParAccueil.forEach(f => { if (!fs.existsSync(f)) return; const t = lire(f); const re = /from\('station_config'\)\s*\.(upsert|update)\(/g; let m;
    while ((m = re.exec(t))) { const suite = t.slice(m.index, m.index + 1200); ecritures.push({ f, invalide: /NexusStationConfig\.invalider\(/.test(suite) }); } });
  ok(ecritures.length >= 1 && ecritures.every(e => e.invalide), 'chaque écriture de station_config par l\'accueil et ses modules (' + ecritures.length + ' recensée(s) : ' + ecritures.map(e => e.f).join(', ') + ') est suivie de NexusStationConfig.invalider');
  // Comportement : après invalidation, la lecture suivante voit la nouvelle valeur
  SC.invalider();
  let prix = { sp: 1 }; const cPrix = { appels: 0, from() { const self = this; return { select() { return { eq() { return { async maybeSingle() { self.appels++; return { data: { prix_carburants: prix }, error: null }; } }; } }; } }; } };
  const avantEcriture = await SC.colonne(cPrix, 'SP', 'prix_carburants'); prix = { sp: 2 };
  const memoire = await SC.colonne(cPrix, 'SP', 'prix_carburants'); SC.invalider('SP');
  const apresInvalidation = await SC.colonne(cPrix, 'SP', 'prix_carburants');
  ok(avantEcriture.data.prix_carburants.sp === 1 && memoire.data.prix_carburants.sp === 1 && apresInvalidation.data.prix_carburants.sp === 2 && cPrix.appels === 2, 'prix : la mémoire resservirait l\'ancienne valeur sans invalidation ; après invalidation la lecture voit la nouvelle');

  // =============== 4. Mutants
  const mut = (nom, fichier, de, vers, test) => {
    const src = lire(fichier); assert.notStrictEqual(src.replace(de, vers), src, 'mutant inopérant : ' + nom);
    return test(src.replace(de, vers)).then(d => ok(d, 'mutant « ' + nom + ' » : détecté'));
  };
  await mut('erreur mémorisée', 'nexus-station-config-lecture.js', 'if (r && r.error) delete memo[site];', '', async code => {
    const S = charger.call(null, 'nexus-station-config-lecture.js'); const g = { console, Promise }; g.window = g; vm.createContext(g); vm.runInContext(code, g);
    const cc = clientConfig(null, { message: 'e' }); await g.NexusStationConfig.colonne(cc, 'S1', 'horaires'); await g.NexusStationConfig.colonne(cc, 'S1', 'horaires'); return cc.appels.length === 1; });
  await mut('cache commun à toutes les stations', 'nexus-station-config-lecture.js', 'if (!memo[site]) {', 'site = "unique"; if (!memo[site]) {', async code => {
    const g = { console, Promise }; g.window = g; vm.createContext(g); vm.runInContext(code, g);
    const cc = clientConfig(LIGNE); await g.NexusStationConfig.colonne(cc, 'S1', 'horaires'); await g.NexusStationConfig.colonne(cc, 'S2', 'horaires'); return cc.appels.length === 1; });
  await mut('borne haute lt lue comme lte', 'nexus-carburant-donnees.js', "(borneHaute === 'lt' ? l.date < a : l.date <= a)", 'l.date <= a', async code => {
    const g = { console, Promise, Date, Set, Map, Math, JSON, Object, Array, NexusCarburantMoteur: {}, nexusFuseauSite: async () => 'x' }; g.window = g; g.globalThis = g; vm.createContext(g); vm.runInContext(code, g);
    const cc = clientAudits(AUD); await g.NexusCarburantDonnees.preparerLitragesPartages(cc, 'S', '2026-09-01', '2026-12-10');
    const via = await g.NexusCarburantDonnees.litragesAudits(cc, 'S', '2026-11-05', '2026-12-04', 'lt', () => ({})); const d2 = await direct2('2026-11-05', '2026-12-04', 'lt'); return via.data.length !== d2.data.length; });
  await mut('fenêtre non couverte servie quand même', 'nexus-carburant-donnees.js', 'de >= c.depuis && a <= c.fin', 'true', async code => {
    const g = { console, Promise, Date, Set, Map, Math, JSON, Object, Array, NexusCarburantMoteur: {}, nexusFuseauSite: async () => 'x' }; g.window = g; g.globalThis = g; vm.createContext(g); vm.runInContext(code, g);
    const cc = clientAudits(AUD); await g.NexusCarburantDonnees.preparerLitragesPartages(cc, 'S', '2026-12-01', '2026-12-10');
    let repli = 0; await g.NexusCarburantDonnees.litragesAudits(cc, 'S', '2026-08-01', '2026-08-31', 'lte', () => { repli++; return { data: [] }; }); return repli === 0; });
  const appSansInval = lire('NEXUS-App-v1.html').replace("if (window.NexusStationConfig) NexusStationConfig.invalider(siteId);", '');
  ok(appSansInval !== lire('NEXUS-App-v1.html') && !(/from\('station_config'\)\s*\.upsert\([\s\S]{0,1200}NexusStationConfig\.invalider\(/.test(appSansInval)), 'mutant « écriture des prix sans invalidation » : détecté');
  console.log(n + ' épreuves');
})().catch(e => { console.error(e); process.exit(1); });
