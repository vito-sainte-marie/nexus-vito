// Cockpit, lot 2, incrément 2c : la rupture réelle de stock (R-STOCK-REEL-RUPTURE) entre dans Cockpit. Fiche docs/conception/cockpit/fiche-lot-2.md ; Guardian 7709709093.
//   - UNE carte agrégée « N références comptées à zéro », détail dépliable, références actives seulement ;
//   - comptage de 7 jours ou moins : P1 (Agir, urgences) ; au-delà : même carte en Organiser, « à recompter », avec la date ; lien vers NEXUS-Stock-Localise-v1.html ;
//   - Stock Engine absent ou en panne : « Stock réel non lu », jamais un faux zéro ;
//   - AUCUNE requête de plus : le banc exécute l'ouverture avec le vrai Stock Engine (réponse mémorisée, partagée avec la section Stock de la page).
// Ce que le banc ne mesure pas : le rendu, la durée, les lectures de la porte d'accès. Aucune épreuve ne fige un ?v=.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const lire = (f, d) => fs.readFileSync(path.join(d || __dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const corps = (src, debut) => { const i = src.indexOf(debut); if (i < 0) return ''; let d = src.indexOf('{', src.indexOf(')', i)), niv = 0, j = d; for (; j < src.length; j++) { if (src[j] === '{') niv++; else if (src[j] === '}') { niv--; if (!niv) break; } } return src.slice(i, j + 1); };
const sansComm = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
const SITE = 'site-fictif', AUJ = '2026-12-14';
const jm = (k) => new Date(Date.UTC(2026, 11, 14 - k, 10)).toISOString();
const etat = (id, qte, k, extra) => Object.assign({ produit_id: id, designation: 'Article ' + id, categorie: 'Rayon ' + (id % 3), actif: true, stock_reference_nature: 'reel', stock_reference: qte, stock_reel_observe: qte, stock_reel_observe_le: jm(k), stock_reference_le: jm(k), stock_reel_source: 'inventaire' }, extra || {});

function monClient(etats, panne) {
  const journal = [];
  const donnees = { products: [], produits_appel: [], journal_decisions: [], v_caisse_ecart_a_traiter: [], rappels: [{ id: 'r1', texte: 'Appeler le fournisseur', date_echeance: '2026-12-01', fait: false, site: SITE }], nexus_risk_signals: [], dates_courtes_tournees: [{ etat: 'CERTIFIEE', terminee_le: '2026-12-10T12:00:00Z' }] };
  const rpcs = { nexus_stock_lire_etat: etats, dates_courtes_prevention_pertes: [], stock_releves_derniers: [] };
  function constructeur(type, nom, source, args) {
    const q = { filtres: [], plage: null }, b = {};
    ['order', 'limit', 'neq', 'gte', 'lte', 'is', 'not', 'in', 'or'].forEach((m) => { b[m] = () => b; });
    b.select = () => b; b.eq = (c, v) => { q.filtres.push([c, v]); return b; }; b.range = (a, z) => { q.plage = [a, z]; return b; };
    b.then = (res, rej) => {
      const site = q.filtres.some(([c, v]) => (c === 'site' || c === 'site_id') && v === SITE) || (type === 'rpc' && args && args.p_site === SITE);
      journal.push({ type, nom, site });
      if (panne === nom) return Promise.resolve({ data: null, error: { message: 'panne simulée' } }).then(res, rej);
      let data = source.slice(); if (q.plage) data = data.slice(q.plage[0], q.plage[1] + 1);
      return Promise.resolve({ data, error: null }).then(res, rej);
    };
    return b;
  }
  return { journal, client: { from: (nom) => { if (!(nom in donnees)) throw new Error('table non prévue : ' + nom); return constructeur('from', nom, donnees[nom]); }, rpc: (nom, args) => { if (!(nom in rpcs)) throw new Error('rpc non prévue : ' + nom); return constructeur('rpc', nom, rpcs[nom], args); } } };
}

async function ouvrir(dossier, etats, opts) {
  opts = opts || {};
  const { client, journal } = monClient(etats, opts.panne);
  const page = lire('NEXUS-Cockpit-v2.html', dossier);
  const g = vm.createContext({ console: { error() {}, log() {}, warn() {} }, Set, Map, Date, Math, JSON, Number, String, Array, Object, Promise, RegExp, Error, setTimeout });
  g.window = g; g.globalThis = g; g.nexusRequireAuth = true; g.nexusClient = client;
  const mods = ['nexus-etats-conseiller.js', 'nexus-conseiller.js', 'nexus-conseiller-donnees.js', 'nexus-risques-donnees.js', 'nexus-conseiller-classement.js', 'nexus-dates-courtes-donnees.js', 'nexus-conseiller-cycle.js'].concat(opts.sansMoteur ? [] : ['nexus-stock-moteur.js', 'nexus-conseiller-stock-v3.js']);
  mods.forEach((f) => vm.runInContext(lire(f, dossier), g, { filename: f }));
  Object.assign(g, { SITE_ACTUEL: SITE, nexusFuseauSite: async () => 'America/Martinique', nexusAujourdhuiStation: async () => AUJ, SOURCES_NON_LUES: new Set(), JOURNAL_NON_LU: false, JOURNAL_DECISIONS: [], VALIDEES_SITE: new Set(), NexusPeriodes: {}, RISQUES_QUALIFIES_SITE: [], PERIODES_TRIEES_MEMOIRE: [], CA_PAR_PERIODE_ARTICLE: {}, PERIODE_AFFICHEE: null, PERIODE_AFFICHEE_FIN: null, TENDANCE_DISPONIBLE: null, MEILLEUR_SUCCES: null, PIRE_RISQUE: null, PRODUITS_EN_BAISSE: [], TOP_VENTES: [], PRODUITS_STRATEGIQUES: null });
  if (opts.attenteMs !== undefined) { // le moteur absent : on n'attend pas six secondes dans l'épreuve
    const f = g.NexusConseillerDonnees.chargerCandidatsRuptureReelle; g.NexusConseillerDonnees = Object.assign({}, g.NexusConseillerDonnees, { chargerCandidatsRuptureReelle: (c, s, o) => f(c, s, Object.assign({}, o, { attenteMs: opts.attenteMs })) });
  }
  if (opts.sansMoteur) { g.NexusStock = undefined; }
  vm.runInContext('let JOUR_STATION = null; let STOCK_EN_COURS = false, STOCK_GEN = 0, CHARGEMENT_STOCK = null, HEURE_LECTURE = null;\n' + corps(page, 'function jourDuClassement') + '\n' + corps(page, 'async function chargerJournalDecisions') + '\n' + corps(page, 'async function construirePlansAction') + '\nthis.__ouvrir = async () => { await chargerJournalDecisions(); return construirePlansAction(); };\nthis.__nonLues = () => Array.from(SOURCES_NON_LUES);', g);
  if (opts.sectionStock && g.NexusStock) await g.NexusStock.chargerEtat(SITE); // la section Stock de la page lit la même réponse (nexus-cockpit-stock-v3.js)
  const plans = await g.__ouvrir();
  return { plans, journal, nonLues: g.__nonLues(), g };
}
const rup = (plans) => plans.filter((p) => p.ruleId === 'R-STOCK-REEL-RUPTURE');
const classe = (g, p) => { const c = g.NexusClassement.classerPlan(p, AUJ); return c.palier + '/' + c.groupe; };
const rpcStock = (j) => j.filter((r) => r.nom === 'nexus_stock_lire_etat').length;

(async () => {
  const neuf = Array.from({ length: 9 }, (_, i) => etat(100 + i, 0, 19));
  const bruit = [etat(1, 12, 3), etat(2, 0, 2, { stock_reference_nature: 'theorique', stock_reference: 0 }), etat(3, 0, 40, { actif: false })]; // un stock positif, un zéro théorique, un zéro de référence inactive
  // 1. Cas de Guardian : 9 références comptées à zéro il y a 19 jours
  const A = await ouvrir(__dirname, neuf.concat(bruit));
  const cartes = rup(A.plans); 
  ok(cartes.length === 1, '9 ruptures donnent UNE seule carte agrégée');
  ok(cartes[0].decision === '9 références comptées à zéro le 25/11 : à recompter.' && cartes[0].references === 9, 'la carte dit « 9 références comptées à zéro le 25/11 : à recompter » (2-bis : avec la date) (et pas 10 ou 12 : stock positif, zéro théorique et référence inactive écartés)');
  ok(classe(A.g, cartes[0]) === 'P3/organiser', 'comptage à 19 jours : Organiser (palier P3), pas dans les urgences');
  ok(/le 25\/11/.test(cartes[0].pourquoi) && cartes[0].stock_date === '2026-11-25', 'la date du comptage est donnée : le 25/11');
  ok(cartes[0].cible === 'NEXUS-Stock-Localise-v1.html' && cartes[0].libelleAction === 'Recompter ces références', 'lien vers NEXUS-Stock-Localise-v1.html');
  ok(/Article 100/.test(cartes[0].preuve) && /Article 108/.test(cartes[0].preuve) && !/Article 3\b/.test(cartes[0].preuve) && !/Article 1 /.test(cartes[0].preuve), 'le détail (preuve dépliable) nomme les 9 références actives comptées à zéro, et elles seulement');
  // 2. Bords : J-7 urgence, J-8 à recompter
  const B7 = await ouvrir(__dirname, [etat(10, 0, 7)]); const B8 = await ouvrir(__dirname, [etat(11, 0, 8)]);
  ok(rup(B7.plans).length === 1 && classe(B7.g, rup(B7.plans)[0]) === 'P1/agir' && rup(B7.plans)[0].decision === '1 référence comptée à zéro le 07/12.', 'comptage à J-7 : P1, Agir (urgences) ; une référence est au singulier');
  ok(rup(B8.plans).length === 1 && classe(B8.g, rup(B8.plans)[0]) === 'P3/organiser' && /à recompter/.test(rup(B8.plans)[0].decision) && /le 06\/12/.test(rup(B8.plans)[0].pourquoi), 'comptage à J-8 : Organiser, « à recompter », avec sa date');
  const Mx = await ouvrir(__dirname, [etat(20, 0, 2), etat(21, 0, 2), etat(22, 0, 30)]);
  ok(rup(Mx.plans).length === 2 && rup(Mx.plans).filter((p) => classe(Mx.g, p) === 'P1/agir').length === 1 && rup(Mx.plans).filter((p) => classe(Mx.g, p) === 'P3/organiser').length === 1, 'comptages récents et anciens mêlés : une carte agrégée de chaque, au plus deux');
  ok((await ouvrir(__dirname, [etat(23, 0, 1, { stock_reference_le: null, stock_reel_observe_le: null })])).plans.every((p) => p.ruleId !== 'R-STOCK-REEL-RUPTURE' || classe(Mx.g, p) !== 'P1/agir'), 'un comptage sans date n\'est jamais une urgence');
  ok(rup((await ouvrir(__dirname, [etat(24, 5, 1), etat(25, 0, 1, { stock_reference_nature: 'theorique' })])).plans).length === 0, 'aucune rupture réelle : aucune carte (ni stock positif, ni zéro théorique)');
  ok(rup((await ouvrir(__dirname, [etat(26, 0, 3, { designation: '<img src=x onerror=alert(1)>' })])).plans)[0].preuve.indexOf('<img') < 0, 'un nom de référence est échappé dans le détail');
  // 3. Aucune requête de plus
  const T = await ouvrir(__dirname, neuf.concat(bruit), { sectionStock: true });
  const noms = [...new Set(T.journal.map((r) => r.nom))].sort();
  ok(rpcStock(T.journal) === 1, 'le Stock Engine est lu UNE fois : la carte et la section Stock de la page partagent sa réponse');
  const SM = await ouvrir(__dirname, [], { sansMoteur: true, attenteMs: 0 });
  ok(T.journal.filter((r) => r.nom !== 'nexus_stock_lire_etat').length === SM.journal.length && T.journal.length === SM.journal.length + 1, 'total d\'ouverture inchangé : les lectures de données sont celles d\'avant (' + SM.journal.length + ', soit 14 avec les 8 500 lignes de products de 2b) ; seule s\'ajoute la lecture du Stock Engine, que la section Stock de la page faisait déjà');
  ok(!noms.includes('stock_releves_derniers') && !noms.includes('stock_releves') && !noms.includes('controles_stock') && noms.includes('products'), 'aucune lecture du stock par rayon, `products` toujours lu : ' + noms.join(', '));
  ok(T.journal.every((r) => r.site || r.nom === 'dates_courtes_prevention_pertes'), 'chaque requête est filtrée par site (sauf le RPC Dates courtes, qui dérive le site du compte : épreuve 2d) (la RPC du moteur porte p_site)');
  // 4. Valeurs inchangées ailleurs : la même ouverture sans moteur donne les mêmes autres candidats
  const S = await ouvrir(__dirname, [], { sansMoteur: true, attenteMs: 0 });
  const autres = (p) => p.plans.filter((x) => x.ruleId !== 'R-STOCK-REEL-RUPTURE').map((x) => x.candidate_id).join();
  ok(autres(A) === autres(S) && autres(A).includes('RAPPEL-r1'), 'les autres candidats (ici le rappel en retard) sont les mêmes avec ou sans la rupture réelle');
  // 5. Moteur absent ou en panne : « Stock réel non lu », jamais un faux zéro
  ok(S.nonLues.includes('stock') && rup(S.plans).length === 0, 'Stock Engine absent : la source « stock » est nommée non lue, aucune carte inventée');
  const P = await ouvrir(__dirname, neuf, { panne: 'nexus_stock_lire_etat' });
  ok(P.nonLues.includes('stock') && rup(P.plans).length === 0, 'Stock Engine en panne (RPC en erreur) : « stock » est nommée non lue');
  ok(!A.nonLues.includes('stock'), 'moteur sain : aucune source nommée non lue à tort');
  const page = lire('NEXUS-Cockpit-v2.html'), pc = sansComm(page);
  ok(/stock: 'Stock réel non lu'/.test(pc) && /agir: \['caisse', 'risques', 'stock', 'dates_courtes', 'journal'\], organiser: \['stock', 'rappels', 'dates_courtes'\]/.test(pc), 'le libellé « Stock réel non lu » est affiché sur les tuiles Agir et Organiser');
  ok(/lire\('stock', NexusConseillerDonnees\.chargerCandidatsRuptureReelle\(nexusClient, SITE_ACTUEL, \{ signalerErreur: true \}\)/.test(pc), 'Cockpit appelle la lecture de la rupture réelle');
  ok(!/palier|P1|R-STOCK-REEL-RUPTURE/.test(sansComm(corps(page, 'async function construirePlansAction'))), 'la page ne décide ni du palier ni du groupe : tout est dans le module de classement');
  const cm = sansComm(lire('nexus-conseiller-classement.js'));
  ok(/RUPTURE_FRAICHEUR_JOURS = 7/.test(cm) && /quand: 'recent7', palier: 'P1', groupe: 'agir'/.test(cm), 'la règle des 7 jours est dans le tableau du module de classement');
  ok(!/\.from\(|\.rpc\(/.test(sansComm(corps(lire('nexus-conseiller-donnees.js'), 'async function chargerCandidatsRuptureReelle'))), 'la lecture de la rupture réelle ne fait aucune requête : elle passe par le Stock Engine');

  // 6. Mutants
  const rep = (src, a, b) => { if (!src.includes(a)) throw new Error('motif absent : ' + a); return src.replace(a, b); };
  async function avecMutant(fichier, a, b, f) { const tmp = fs.mkdtempSync('/tmp/mut2c-'); try { fs.readdirSync(__dirname).filter((x) => /^(nexus-.*\.js|NEXUS-Cockpit-v2\.html)$/.test(x)).forEach((x) => fs.copyFileSync(path.join(__dirname, x), path.join(tmp, x))); fs.writeFileSync(path.join(tmp, fichier), rep(lire(fichier), a, b)); return await f(tmp); } finally { fs.rmSync(tmp, { recursive: true, force: true }); } }
  const vu = async (nom, fichier, a, b, test) => { const r = await avecMutant(fichier, a, b, async (d) => { try { return await test(d); } catch (e) { return true; } }); ok(r === true, 'mutant « ' + nom + ' » : détecté'); };
  const bords = async (d) => { const x7 = await ouvrir(d, [etat(10, 0, 7)]), x8 = await ouvrir(d, [etat(11, 0, 8)]); return !(classe(x7.g, rup(x7.plans)[0]) === 'P1/agir' && classe(x8.g, rup(x8.plans)[0]) === 'P3/organiser'); };
  await vu('seuil à 8 jours', 'nexus-conseiller-classement.js', 'RUPTURE_FRAICHEUR_JOURS = 7', 'RUPTURE_FRAICHEUR_JOURS = 8', bords);
  await vu('seuil à 6 jours', 'nexus-conseiller-classement.js', 'RUPTURE_FRAICHEUR_JOURS = 7', 'RUPTURE_FRAICHEUR_JOURS = 6', bords);
  await vu('un comptage sans date devient une urgence', 'nexus-conseiller-classement.js', 'return a !== null && a >= 0 && a <= RUPTURE_FRAICHEUR_JOURS;', 'return a === null || a <= RUPTURE_FRAICHEUR_JOURS;', async (d) => { const x = await ouvrir(d, [etat(23, 0, 1, { stock_reference_le: null, stock_reel_observe_le: null })]); return rup(x.plans).some((p) => classe(x.g, p) === 'P1/agir'); });
  await vu('une carte par référence', 'nexus-conseiller-donnees.js', "return [global.NexusConseiller.normaliserRuptureReelle(recentes, true), global.NexusConseiller.normaliserRuptureReelle(anciennes, false)].filter(Boolean);", "return ruptures.map(c => global.NexusConseiller.normaliserRuptureReelle([c], ruptures.indexOf(c) < 0));", async (d) => (rup((await ouvrir(d, neuf)).plans)).length !== 1);
  await vu('« à recompter » n\'est plus dit', 'nexus-conseiller.js', "`${titre}${quand ? ' ' + quand : ''} : à recompter.`", "`${titre}.`", async (d) => !/à recompter/.test(rup((await ouvrir(d, neuf)).plans)[0].decision));
  await vu('la date du comptage disparaît', 'nexus-conseiller.js', "const quand = !dates.length ? null :", "const quand = true ? null :", async (d) => !/le 25\/11/.test(rup((await ouvrir(d, neuf)).plans)[0].pourquoi));
  await vu('le lien change', 'nexus-conseiller.js', "cible: 'NEXUS-Stock-Localise-v1.html'", "cible: 'NEXUS-Scanner-Stock-v1.html'", async (d) => rup((await ouvrir(d, neuf)).plans)[0].cible !== 'NEXUS-Stock-Localise-v1.html');
  await vu('les références inactives sont comptées', 'nexus-conseiller-donnees.js', 'global.NexusStock.chargerEtat(siteId)', 'global.NexusStock.chargerEtat(siteId, { actifsSeulement: false })', async (d) => rup((await ouvrir(d, neuf.concat(bruit))).plans)[0].references !== 9);
  await vu('un zéro théorique est compté', 'nexus-conseiller-donnees.js', "c && c.ruleId === 'R-STOCK-REEL-RUPTURE'", 'c', async (d) => rup((await ouvrir(d, neuf.concat(bruit))).plans).length !== 1 || (await ouvrir(d, neuf.concat(bruit))).plans.filter((p) => p.moteur === 'stock').length !== 1);
  await vu('le moteur absent rend un faux zéro', 'nexus-conseiller-donnees.js', "throw erreurLecture('stock_reel', { message: 'Stock Engine non chargé' });", 'return [];', async (d) => !(await ouvrir(d, [], { sansMoteur: true, attenteMs: 0 })).nonLues.includes('stock'));
  await vu('la panne du moteur rend un faux zéro', 'nexus-conseiller-donnees.js', "throw erreurLecture('stock_reel', e); }", 'return []; }', async (d) => !(await ouvrir(d, neuf, { panne: 'nexus_stock_lire_etat' })).nonLues.includes('stock'));
  await vu('une requête de plus : relevés bruts', 'nexus-conseiller-donnees.js', "const ruptures = (etats || [])", "await client.rpc('stock_releves_derniers', { p_site: siteId }); const ruptures = (etats || [])", async (d) => (await ouvrir(d, neuf, { sectionStock: true })).journal.length !== SM.journal.length + 1);
  await vu('une relecture du moteur sans mémoire', 'nexus-conseiller-donnees.js', 'try { etats = await global.NexusStock.chargerEtat(siteId); }', "try { global.NexusStock.invaliderCache(siteId); etats = await global.NexusStock.chargerEtat(siteId); }", async (d) => rpcStock((await ouvrir(d, neuf, { sectionStock: true })).journal) !== 1);
  await vu('le nom de référence n\'est plus échappé', 'nexus-conseiller.js', "replace(/[&<>\"']/g, c =>", "replace(/[&]/g, c =>", async (d) => rup((await ouvrir(d, [etat(26, 0, 3, { designation: '<img src=x onerror=alert(1)>' })])).plans)[0].preuve.indexOf('<img') >= 0);
  await vu('la source non lue perd son nom', 'NEXUS-Cockpit-v2.html', "stock: 'Stock réel non lu'", "stock: 'Stock non lu'", async (d) => !/stock: 'Stock réel non lu'/.test(lire('NEXUS-Cockpit-v2.html', d)));
  console.log('\n' + n + ' épreuves');
})().catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });
