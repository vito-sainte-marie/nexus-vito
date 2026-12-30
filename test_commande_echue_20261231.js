'use strict';
// COMMANDE-ECHUE : les 24 épreuves de la fiche docs/conception/commande-echue-fiche.md (section 7), UN mutant au moins chacune (12.10), plus la
// non-régression du moteur (empreintes de fonctions), les ?v= et le câblage de la page Réception. Indépendant d'origin/production et de l'horloge :
// dates fixes, valeurs fictives (« Station A (fictive) », SP95). Les mutants modifient le TEXTE lu sur disque, jamais le disque ; un mutant dont
// l'ancre est absente échoue (il n'est jamais compté « tué » à vide).
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm'), assert = require('assert'), crypto = require('crypto'), cp = require('child_process');
const lire = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
const REF = 'docs/conception/maquettes/reference-production-11fd63c0/';
const MOTEUR = lire('nexus-carburant-commande-moteur.js'), CORE = lire('nexus-carburant-commande-donnees-core.js'), P0 = lire('nexus-carburants-p0-fixes.js'), AFF = lire('nexus-carburant-commande-affichage.js');
const decoder = t => t.split('<<U2014>>').join('\u2014').split('<<U2013>>').join('\u2013').split('<<U00A0>>').join('\u00A0').split('<<U202F>>').join('\u202F');
const MOTEUR_REF = decoder(lire(REF + 'nexus-carburant-commande-moteur.js'));
const un = (s, a, b) => { assert.strictEqual(s.split(a).length, 2, 'ancre absente ou non unique : ' + a.slice(0, 80)); return s.replace(a, () => b); };
const eqj = (a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m);
const sha1 = s => crypto.createHash('sha1').update(s).digest('hex');
const norm = s => String(s).replace(/[\u202f\u00a0]/g, ' ');
const add = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);

// ---------- moteur ----------
function moteur(src) { const sb = { console }; vm.createContext(sb); vm.runInContext(src, sb); return sb.NexusCarburantCommandeMoteur; }
function affichage(src) { const sb = { console }; vm.createContext(sb); vm.runInContext(src, sb); return sb.NexusCarburantCommandeAffichage; }
const CONFIG = { cutoff_heure: '11:00', jours_livraison_iso: [1, 2, 3, 4, 5], jours_commande_iso: [1, 2, 3, 4, 5], minimum_camion_litres: 5000, maximum_camion_litres: 30000, jours_sans_livraison_pont_min: 3 };
// Mardi 12/01/2027 (régime ordinaire), SP95, 3 000 L par jour.
const AUJ = '2027-01-12', LUN = '2027-01-11', VEN = '2027-01-15';
function run(M, o) {
  const h = []; for (let i = 60; i >= 1; i--) h.push({ date: add(o.now || AUJ, -i), ventes: { go: null, sp95: 3000, gnr: null } });
  const ev = M.evaluerCarburant(Object.assign({ carburant: 'sp95', maintenantISO: o.now || AUJ, heureMaintenantHHMM: o.heure || '08:00', config: CONFIG, joursFeriesISO: [], joursFermesISO: [],
    stockActuelL: o.stock == null ? 7000 : o.stock, limiteRemplissageL: 28000, consommationMoyenneJour: 3000, historiqueParJour: h, stockFiable: true,
    commandeEnCoursVolumeL: o.vol == null ? 15000 : o.vol, commandeEnCoursLivraisonPrevueLe: o.date === undefined ? LUN : o.date }, o.extra || {}));
  const g = M.construireEvaluationGlobale({ evaluationsParCarburant: { sp95: ev }, config: CONFIG, capacitesDisponiblesL: { sp95: ev.capaciteDisponibleL }, viserCamionComplet: true });
  const cc = ev.scenarioMaintenant.commandeEnCoursComptee;
  return { ev, cc, etat: ev.etat, stockPrevu: Math.round(ev.scenarioMaintenant.stockPrevuLivraisonL), reco: g.commandeRecommandee ? g.commandeRecommandee.volumes.sp95 : 0 };
}

// ---------- couche données sur une base simulée (faux client Supabase en mémoire) ----------
const JOUR = '2027-01-12';
const CUVES = { sp95: { actif: true, label: 'SP95', cuves: [{ id: 'unique', capacite: 30276, limite_remplissage: 28000 }] }, go: { actif: false, label: 'GO', cuves: [] }, gnr: { actif: false, label: 'GNR', cuves: [] } };
const CFG = { cutoff_heure: '11:00', jours_livraison_iso: [1, 2, 3, 4, 5], maximum_camion_litres: 36000, minimum_camion_litres: 10000, stock_securite_jours_normal: 2, stock_securite_jours_fin_mois: 1 };
const HORAIRES = { quart1: { normal: '06:00', fin_normal: '14:00' }, quart2: { normal: '14:00', fin_normal: '22:00' } };
const HISTO = []; for (let i = 14; i >= 1; i--) { const d = add(JOUR, -i); HISTO.push({ date: d, quart: '1', litrage_sp95: 1450, litrage_gazole: null, litrage_gnr: null }); HISTO.push({ date: d, quart: '2', litrage_sp95: 1550, litrage_gazole: null, litrage_gnr: null }); }
function client(sc, journal) {
  const rows = (data, table) => { const q = {
    select() { return q; }, eq() { return q; }, in(col, liste) { if (journal) journal.push({ table, col, liste }); return q; }, gte() { return q; }, lt() { return q; }, neq() { return q; }, not() { return q; }, order() { return q; }, limit() { return q; },
    update(patch) { if (journal) journal.push({ table, update: patch }); return q; }, insert(l) { if (journal) journal.push({ table, insert: l }); return q; },
    async maybeSingle() { return { data: Array.isArray(data) ? (data[0] || null) : data, error: null }; }, then(res) { return Promise.resolve({ data, error: null }).then(res); } }; return q; };
  const visites = sc.visites || [];
  return { from(t) {
    if (t === 'station_config') return rows({ carburant_commande_config: CFG, cuves_carburants: CUVES, horaires: HORAIRES, fuseau_horaire: sc.fuseauConfig === undefined ? 'America/Martinique' : sc.fuseauConfig }, t);
    if (t === 'carburant_commandes') return rows(sc.commandes || [], t);
    if (t === 'carburant_reception_visites') return rows(visites.map(v => ({ id: v.id, date_visite: v.date, heure_debut: v.debut || null, heure_fin: v.fin === undefined ? null : v.fin, statut: 'terminee' })), t);
    if (t === 'carburant_reception_visite_lignes') return rows(visites.map(v => ({ id: 'l' + v.id, visite_id: v.id, carburant: 'sp95', quantite_bl_l: v.bl, statut: 'coherente' })), t);
    if (t === 'carburant_reception_mesures') return rows([], t);
    if (t === 'audits_caisse') { let plage = false, quart = false; const q = { select() { return q; }, eq(k) { if (k === 'quart') quart = true; return q; }, gte() { plage = true; return q; }, lt() { plage = true; return q; }, then(res) { return Promise.resolve({ data: quart ? [] : (plage ? HISTO : []), error: null }).then(res); } }; return q; }
    return rows([], t);
  } };
}
// sc : { jaugeage: { le (ISO), litres, origine }, visites: [{ id, date, fin, bl }], commandes, dernier: { date, le, litres, origine } (sans jaugeage du jour), stationFuseau (stub NexusStation) }
async function couche(sc, over) {
  over = over || {};
  const sb = { console: { log() {}, error() {}, warn() {}, info() {} }, window: undefined }; vm.createContext(sb); sb.window = sb;
  vm.runInContext(lire('nexus-carburant-moteur.js'), sb);
  const releveDuJour = sc.jaugeage ? { date: JOUR, mesure_le: sc.jaugeage.le, origine: sc.jaugeage.origine === undefined ? 'terrain_pompiste' : sc.jaugeage.origine } : null;
  const dernierReleve = sc.dernier ? { date: sc.dernier.date, mesure_le: sc.dernier.le, origine: sc.dernier.origine === undefined ? 'terrain_pompiste' : sc.dernier.origine } : null;
  sb.NexusCarburantDonnees = { chargerControleJour: async () => ({ aucunReleve: false, releveDuJour, dernierReleve,
    parCarburant: { sp95: sc.jaugeage
      ? { reelDuJour: sc.jaugeage.litres, dernierReel: sc.jaugeage.litres + 3000, statut: 'Sous contrôle' }
      : { reelDuJour: null, dernierReel: sc.dernier.litres, ventesDepuis: sc.dernier.ventes == null ? 3000 : sc.dernier.ventes, statut: 'Sous contrôle' } } }) };
  if (sc.stationFuseau !== undefined) sb.NexusStation = { fuseauDeLaStation: async () => sc.stationFuseau };
  vm.runInContext(over.moteur || MOTEUR, sb); vm.runInContext(over.core || CORE, sb); vm.runInContext(over.p0 || P0, sb);
  assert.strictEqual(sb.NexusCarburantsP0 && sb.NexusCarburantsP0.actif, true, 'P0 installé');
  const journal = [];
  const opts = Object.assign({ dateISO: JOUR, maintenant: JOUR + 'T09:00:00.000Z' }, sc.heure === null ? {} : { heureHHMM: sc.heure || '09:00' });
  const r = await sb.NexusCarburantCommandeDonnees.evaluerCommandeCarburantSite(client(sc, journal), 'station-a-fictive', opts);
  const e = r.parCarburant && r.parCarburant.sp95;
  return { r, e, sb, journal };
}
const T = (h, m) => JOUR + 'T' + h + ':' + m + ':00.000Z';
const CMD_ECHUE = [{ id: 'c1', carburants: { sp95: { volumeL: 15000 } }, livraison_prevue_le: LUN, statut: 'validee', proposee_le: '2027-01-08T10:00:00.000Z' }];

// Lance un script du dépôt dans une COPIE temporaire de l'arbre (jamais sur le disque du dépôt) avec, au besoin, un moteur ou un correctif P0 muté.
const MAQ = 'docs/conception/maquettes/';
function lancerCopie(script, fichiers, env) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'echue-'));
  try {
    const poser = (rel, texte) => { const d = path.join(tmp, rel); fs.mkdirSync(path.dirname(d), { recursive: true }); fs.writeFileSync(d, texte); };
    const copies = ['nexus-carburant-moteur.js', 'nexus-carburant-commande-moteur.js', 'nexus-carburant-commande-donnees-core.js', 'nexus-carburants-p0-fixes.js', script]
      .concat(fs.existsSync(path.join(__dirname, MAQ)) && script.startsWith(MAQ) ? ['commande-echue-calculs.js', 'commande-echue-simulation.js', 'commande-echue-p0.js'].map(x => MAQ + x)
        .concat(fs.readdirSync(path.join(__dirname, MAQ, 'reference-production-11fd63c0')).map(x => MAQ + 'reference-production-11fd63c0/' + x)) : []);
    copies.forEach(rel => poser(rel, Object.prototype.hasOwnProperty.call(fichiers || {}, rel) ? fichiers[rel] : lire(rel)));
    return cp.spawnSync(process.execPath, [path.join(tmp, script)], { encoding: 'utf8', env: Object.assign({}, process.env, env || {}) });
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
const EPREUVES = [];
const ep = (titre, preuve, mutants) => EPREUVES.push({ titre, preuve, mutants });

// 1 -------------------------------------------------------------------------------------------------------------------------------------------
ep('1. commande échue sans réception : non comptée, motif reception_a_verifier, ses litres n\'entrent pas dans le stock prévu', async (s) => {
  const r = run(moteur(s.moteur), { stock: 7000, date: LUN, heure: '08:00' });
  assert.strictEqual(r.cc.comptee, false); assert.strictEqual(r.cc.motif, 'reception_a_verifier'); assert.strictEqual(r.cc.volumeL, 15000);
  assert.strictEqual(r.stockPrevu, 4000, 'stock prévu sans les 15 000 L (production : 19 000 L)');
  assert.strictEqual(run(moteur(MOTEUR_REF), { stock: 7000, date: LUN, heure: '08:00' }).stockPrevu, 19000, 'témoin : production comptait la commande échue');
}, [s => ({ ...s, moteur: un(s.moteur, "if (commandeEchue({ date, maintenantISO, heureMaintenantHHMM, heureLimiteRetardHHMM, fuseauStationConnu })) return", "if (false) return") })]);

// 2 -------------------------------------------------------------------------------------------------------------------------------------------
const C = require('./docs/conception/maquettes/commande-echue-calculs.js');
ep('2. commande à venir, ou aujourd\'hui avant l\'heure limite : résultats identiques à production sur la grille de 720 simulations ; une date échue change dans tous les cas', async (s) => {
  const e = C.equivalenceNonEchues(moteur(MOTEUR_REF), moteur(s.moteur));
  assert.strictEqual(e.simulations, 720); assert.strictEqual(e.differences, 0, 'non échues : 0 différence'); assert.strictEqual(e['echuesQuiDiffèrent'], 720);
}, [s => ({ ...s, moteur: un(s.moteur, "if (date !== maintenantISO || fuseauStationConnu === false) return false;", "if (date === maintenantISO) return true;\n    if (date !== maintenantISO) return false;") })]);

// 3 et 20 ---------------------------------------------------------------------------------------------------------------------------------------
ep('3. aujourd\'hui après l\'heure limite : échue', async (s) => {
  const M = moteur(s.moteur);
  assert.strictEqual(run(M, { date: AUJ, heure: '20:30', stock: 7000 }).cc.motif, 'reception_a_verifier');
  assert.strictEqual(run(M, { date: AUJ, heure: '09:00', stock: 7000 }).cc.motif, 'comptee');
}, [s => ({ ...s, moteur: un(s.moteur, "return heureMaintenantHHMM >= (heureLimiteRetardHHMM || '20:00');", "return false;") })]);

ep('4. fuseau absent ou illisible : pas d\'échéance le jour même, seulement dès le lendemain ; jamais l\'heure de l\'appareil ni l\'UTC', async (s) => {
  const M = moteur(s.moteur);
  assert.strictEqual(run(M, { date: AUJ, heure: '20:30', extra: { fuseauStationConnu: false } }).cc.motif, 'comptee', 'moteur : fuseau inconnu, rien d\'échu le jour même');
  assert.strictEqual(run(M, { date: LUN, heure: '08:00', extra: { fuseauStationConnu: false } }).cc.motif, 'reception_a_verifier', 'la veille reste échue');
  // couche données : fuseau de la station via NexusStation (source unique) ; absent ou indéterminé : connu = false
  for (const [sc, attendu] of [[{ stationFuseau: { timezone: 'America/Martinique' } }, true], [{ stationFuseau: { indetermine: 'configuration' } }, false], [{ stationFuseau: { timezone: 'Pas/Un_Fuseau' } }, false], [{ fuseauConfig: null }, false], [{ fuseauConfig: 'America/Martinique' }, true]]) {
    const { r } = await couche({ jaugeage: { le: T('07', '45'), litres: 7000 }, commandes: CMD_ECHUE, heure: null, ...sc }, s);
    assert.strictEqual(r.fuseauStationConnu, attendu, JSON.stringify(sc));
  }
}, [s => ({ ...s, moteur: un(s.moteur, "if (date !== maintenantISO || fuseauStationConnu === false) return false;", "if (date !== maintenantISO) return false;") }),
    s => ({ ...s, core: un(s.core, "if (!fuseau) return { connu: false, fuseau: null };", "if (!fuseau) return { connu: true, fuseau: 'UTC' };") })]);

// 5, 6, 8 : règle de l'heure (couche données) ------------------------------------------------------------------------------------------------
ep('5. réception terminée AVANT le jaugeage : rien d\'ajouté (les litres y sont déjà), phrase de la fiche', async (s) => {
  const { e } = await couche({ jaugeage: { le: T('07', '50'), litres: 15000 }, visites: [{ id: 'v1', date: JOUR, fin: T('06', '10'), bl: 9000 }] }, s);
  assert.strictEqual(e.stockAncreCommandeL, 15000); assert.strictEqual(e.livraisonDocumentaireAujourdhuiL, 0); assert.strictEqual(e.livraisonDejaDansJaugeageL, 9000);
  const a = affichage(AFF);
  eqj(a.phrasesReception(e, "UTC").map(norm), ['Réception enregistrée le 12/01 à 06:10 : 9 000 L. Le jaugeage de 07:50 les contient déjà : ils sont comptés une fois.']);
}, [s => ({ ...s, p0: un(s.p0, "return t > j ? 'apres' : 'avant';", "return 'apres';") })]);

ep('6. réception terminée APRÈS le jaugeage : volume reçu ajouté UNE fois', async (s) => {
  const { e } = await couche({ jaugeage: { le: T('07', '45'), litres: 6000 }, visites: [{ id: 'v1', date: JOUR, fin: T('09', '20'), bl: 9000 }] }, s);
  assert.strictEqual(e.stockAncreCommandeL, 15000, 'ni zéro fois (6 000 L) ni deux fois (24 000 L)'); assert.strictEqual(e.livraisonDocumentaireAujourdhuiL, 9000);
  eqj(affichage(AFF).phrasesReception(e, "UTC").map(norm), ['Réception enregistrée le 12/01 à 09:20 : 9 000 L, après le jaugeage de 07:45. Ils sont ajoutés une fois au stock estimé.']);
}, [s => ({ ...s, p0: un(s.p0, "? (ancien.jaugeageOuvertureL != null ? Number(ancien.jaugeageOuvertureL) : null)", "? (ancien.jaugeageOuvertureL != null ? Number(ancien.jaugeageOuvertureL) + (Number(docsAujourdhui.volumes[cle]) || 0) : null)") }),
    s => ({ ...s, p0: un(s.p0, "return t > j ? 'apres' : 'avant';", "return 'avant';") })]);

ep('7. réception non rapprochée de la commande : les litres sont comptés UNE fois (par la réception), jamais commande plus réception ; phrase 2c', async (s) => {
  // commande prévue AUJOURD'HUI, pas encore échue, réception de 9 000 L après le jaugeage, commande restée « validée »
  const cmd = [{ id: 'c1', carburants: { sp95: { volumeL: 15000 } }, livraison_prevue_le: JOUR, statut: 'validee', proposee_le: '2027-01-08T10:00:00.000Z' }];
  const { e } = await couche({ jaugeage: { le: T('07', '45'), litres: 6000 }, visites: [{ id: 'v1', date: JOUR, fin: T('09', '20'), bl: 9000 }], commandes: cmd, heure: '10:00' }, s);
  assert.strictEqual(e.commandeEnCoursComptee.motif, 'aucune_commande', 'la commande n\'est pas ajoutée en plus de la réception');
  assert.strictEqual(e.stockAncreCommandeL, 15000); assert.strictEqual(Math.round(e.scenarioMaintenant.stockPrevuLivraisonL), 15000 - 3000, 'litres comptés une fois');
  assert.strictEqual(e.receptionNonRapprochee.etat, 'non_rapprochee'); assert.ok(e.commandeEnCours, 'la commande reste visible');
  assert.ok(affichage(AFF).phrasesReception(e, 'UTC').map(norm).includes('Commande du 12/01 non rapprochée de la réception du 12/01 : les litres sont comptés une seule fois.'));
}, [s => ({ ...s, p0: un(s.p0, "          if (choix) volumeCommandeMoteur = 0;\n", "") })]);

ep('8. heure absente ou approximative : rien d\'ajouté, stock non fiable, « à vérifier » ; le moteur ne devine jamais l\'ordre', async (s) => {
  for (const sc of [{ jaugeage: { le: T('07', '45'), litres: 6000 }, visites: [{ id: 'v1', date: JOUR, fin: null, bl: 9000 }] },
                    { jaugeage: { le: T('07', '45'), litres: 6000, origine: 'manager' }, visites: [{ id: 'v1', date: JOUR, fin: T('09', '20'), bl: 9000 }] }]) {
    const { e } = await couche(sc, s);
    assert.strictEqual(e.stockAncreCommandeL, 6000, 'rien d\'ajouté'); assert.strictEqual(e.livraisonOrdreInconnu, true); assert.strictEqual(e.stockFiable, false);
    assert.ok(affichage(AFF).phrasesReception(e, 'UTC').map(norm).includes('Heure du jaugeage approximative : volume reçu estimé, à vérifier.'));
  }
}, [s => ({ ...s, p0: un(s.p0, "if (!isFinite(t) || !isFinite(j) || origineJaugeage === 'manager') return 'inconnu';", "if (!isFinite(t) || !isFinite(j)) return 'apres';") }),
    s => ({ ...s, p0: un(s.p0, "if (!isFinite(t) || !isFinite(j) || origineJaugeage === 'manager') return 'inconnu';", "if (!isFinite(t) || !isFinite(j)) return 'inconnu';") })]);

// 9 et 22 : partielle ---------------------------------------------------------------------------------------------------------------------------
const CMD_PARTIELLE = [{ id: 'c1', carburants: { sp95: { volumeL: 6000, volumeCommandeL: 15000, recuL: 9000, recus: [{ visiteId: 'v1', litres: 9000, le: T('09', '20') }] } }, livraison_prevue_le: LUN, statut: 'validee', proposee_le: '2027-01-08T10:00:00.000Z' }];
ep('9. partielle : le volume reçu est compté une fois, le reste n\'est pas compté et reste visible, avec la phrase de la fiche', async (s) => {
  const { e, r } = await couche({ jaugeage: { le: T('07', '45'), litres: 5500 }, visites: [{ id: 'v1', date: JOUR, fin: T('09', '20'), bl: 9000 }], commandes: CMD_PARTIELLE }, s);
  assert.strictEqual(e.stockAncreCommandeL, 14500, '9 000 L comptés une fois'); assert.strictEqual(e.commandeEnCoursComptee.motif, 'reception_a_verifier'); assert.strictEqual(e.commandeEnCoursComptee.volumeL, 6000);
  assert.strictEqual(Math.round(e.scenarioMaintenant.stockPrevuLivraisonL), 14500 - 3000, 'les 6 000 L du reste ne sont pas comptés');
  const a = affichage(s.aff);
  const lignes = r.ok ? [{ commandeId: 'c1', carburant: 'sp95', volumeL: 6000, volumeCommandeL: 15000, recuL: 9000, recuLe: T('09', '20'), livraisonPrevueLe: LUN, statut: 'validee' }] : [];
  const bloc = a.blocCommandes({ lecture: { ok: true, lignes }, maintenantISO: JOUR, fuseau: 'UTC', comptees: { sp95: e.commandeEnCoursComptee }, livraisonsScenario: {} });
  assert.strictEqual(norm(bloc.lignes[0].partielle), 'Reçu le 12/01 : 9 000 L sur 15 000 L. Reste 6 000 L prévus le 11/01 : réception à vérifier. Le reste n\'est pas compté.');
}, [s => ({ ...s, aff: un(s.aff, "var partielle = partielleDe(c, args.fuseau);", "var partielle = null;") })]);

ep('22. solde : la réception partielle laisse la commande ouverte pour le SOLDE seul, sans fixer de nouvelle date', async (s) => {
  const journal = [];
  const cmd = [{ id: 'c1', carburants: { sp95: { volumeL: 15000 } }, statut: 'validee', proposee_le: '2027-01-08T10:00:00.000Z', raison: 'Ligne d\'origine', livraison_prevue_le: LUN }];
  const sb = { console: { error() {}, log() {}, warn() {} } }; vm.createContext(sb); sb.globalThis = sb; vm.runInContext(s.core, sb);
  const CD = sb.NexusCarburantCommandeDonnees;
  const res = await CD.rapprocherReceptionCommandes(client({ commandes: cmd }, journal), 'station-a-fictive', { visiteId: 'v1', dateVisite: JOUR, heureFinISO: T('09', '20'), lignes: [{ carburant: 'sp95', quantite_bl_l: 9000 }] });
  assert.strictEqual(res.ok, true); const u = journal.filter(j => j.update);
  assert.strictEqual(u.length, 1); const p = u[0].update;
  assert.strictEqual(p.statut, undefined, 'la commande reste ouverte (statut inchangé)'); assert.strictEqual(p.carburants.sp95.volumeL, 6000, 'solde seul'); assert.strictEqual(p.carburants.sp95.volumeCommandeL, 15000); assert.strictEqual(p.carburants.sp95.recuL, 9000);
  assert.ok(!('livraison_prevue_le' in p), 'aucune date supposée pour le reste'); assert.ok(p.raison.endsWith('\nLigne d\'origine'), 'historique conservé');
  assert.ok(/^Réception partielle du 12\/01 : SP95 9000 L sur 15000 L, solde 6000 L à vérifier\./.test(p.raison));
}, [s => ({ ...s, core: un(s.core, "if (r.complete) l.cloture = true; else l.volumeL = r.soldeL;", "l.cloture = true;") }),
    s => ({ ...s, core: un(s.core, "const patch = { carburants, raison:", "const patch = { livraison_prevue_le: dateVisite, carburants, raison:") })]);

// 10 et 11 : deux résultats --------------------------------------------------------------------------------------------------------------------
ep('10. deux résultats affichés seulement si l\'état ou la consigne diffère entre « avec » et « sans » la livraison ; sinon une ligne', async (s) => {
  const a = affichage(s.aff), M = moteur(MOTEUR);
  const cas = async (litres, vol) => {
    const { e, r } = await couche({ jaugeage: { le: T('07', '45'), litres }, commandes: [Object.assign({}, CMD_ECHUE[0], { carburants: { sp95: { volumeL: vol || 15000 } } })] }, s);
    const volSans = ((r.commandeRecommandee || {}).volumes || {}).sp95 || 0, volAvec = ((r.commandeRecommandeeAvecLivraison || {}).volumes || {}).sp95 || 0;
    return a.deuxCas({ avec: { volumeL: volAvec, dateEffective: e.evaluationAvecLivraison.scenarioMaintenant.dateEffective, joursAvantBesoin: e.evaluationAvecLivraison.joursAvantBesoin, etat: e.evaluationAvecLivraison.etat },
      sans: { volumeL: volSans, dateEffective: e.scenarioMaintenant.dateEffective, joursAvantBesoin: e.joursAvantBesoin, etat: e.etat }, maintenantISO: JOUR, heureLimite: '11:00', ajouterJours: M.ajouterJoursISO });
  };
  assert.strictEqual((await cas(7000)).deuxCas, true, 'la décision dépend du camion (cas 1 de la fiche)');
  assert.strictEqual((await cas(27000, 1000)).deuxCas, false, 'cuve presque pleine, petite commande : même décision, une seule ligne');
}, [s => ({ ...s, aff: un(s.aff, "var diffère = a.texte !== b.texte || args.avec.etat !== args.sans.etat;", "var diffère = true;") }),
    s => ({ ...s, aff: un(s.aff, "var diffère = a.texte !== b.texte || args.avec.etat !== args.sans.etat;", "var diffère = false;") })]);

ep('11. « avec la livraison » vient d\'un second appel du moteur, la livraison forcée à aujourd\'hui, jamais d\'une addition ou d\'une soustraction dans la page', async (s) => {
  const { e, r } = await couche({ jaugeage: { le: T('07', '45'), litres: 7000 }, commandes: CMD_ECHUE }, s);
  const direct = run(moteur(MOTEUR), { stock: 7000, date: JOUR, heure: '09:00', extra: { fuseauStationConnu: false } });
  assert.strictEqual(e.evaluationAvecLivraison.etat, direct.etat); assert.strictEqual(Math.round(e.evaluationAvecLivraison.scenarioMaintenant.stockPrevuLivraisonL), direct.stockPrevu);
  assert.strictEqual(e.evaluationAvecLivraison.commandeEnCoursComptee.motif, 'comptee'); assert.notStrictEqual(e.etat, e.evaluationAvecLivraison.etat, 'les deux appels diffèrent (cas 1)');
  assert.ok(r.commandeRecommandeeAvecLivraison, 'recommandation globale « avec la livraison »');
  const page = lire('NEXUS-Carburants-Pilotage-v1.html');
  assert.ok(!/volumeL\s*[-+]\s*[a-zA-Z.]*volume|stockPrevuLivraisonL\s*[-+]\s*[a-zA-Z.]*commande/i.test(page), 'aucune arithmétique de litres de commande dans la page');
}, [s => ({ ...s, p0: un(s.p0, "commandeEnCoursLivraisonPrevueLe: dateISO, fuseauStationConnu: false }", "commandeEnCoursLivraisonPrevueLe: argsRecalcul.commandeEnCoursLivraisonPrevueLe }") })]);

// 12 et 21 : nouvelle date -----------------------------------------------------------------------------------------------------------------------
async function report(core, o) {
  const journal = [];
  const sb = { console: { error() {}, log() {}, warn() {} } }; vm.createContext(sb); sb.globalThis = sb; vm.runInContext(core, sb);
  const res = await sb.NexusCarburantCommandeDonnees.reporterLivraisonPrevue(client({ commandes: [{ id: 'c1', statut: 'validee', livraison_prevue_le: LUN, raison: o.raison === undefined ? 'Ligne précédente' : o.raison }] }, journal), 'c1',
    { nouvelleDateISO: o.date || VEN, auteurLibelle: 'Manager A (fictif)', maintenantISO: JOUR + 'T09:14:00.000Z', fuseau: 'America/Martinique', aujourdhuiISO: JOUR });
  return { res, journal };
}
ep('12. nouvelle date : la MÊME ligne reçoit livraison_prevue_le (date structurée), date passée refusée, aucune ligne créée, le moteur compte alors la commande à la nouvelle date', async (s) => {
  const { res, journal } = await report(s.core, {});
  assert.strictEqual(res.ok, true); assert.strictEqual(journal.filter(j => j.insert).length, 0, 'aucune insertion'); const u = journal.filter(j => j.update); assert.strictEqual(u.length, 1); assert.strictEqual(u[0].update.livraison_prevue_le, VEN);
  const passee = await report(s.core, { date: '2027-01-10' }); assert.strictEqual(passee.res.ok, false); assert.strictEqual(passee.res.code, 'date_livraison_passee'); assert.strictEqual(passee.journal.filter(j => j.update || j.insert).length, 0);
  const M = moteur(MOTEUR), liv = run(M, { stock: 7000, date: LUN, heure: '08:00' }).ev.scenarioMaintenant.livraisonISO;
  assert.strictEqual(run(M, { stock: 7000, date: liv, heure: '08:00' }).cc.comptee, true, 'à la nouvelle date, la commande est de nouveau comptée');
}, [s => ({ ...s, core: un(s.core, "const u = await client.from('carburant_commandes').update(patch).eq('id', commandeId).select().maybeSingle();\n    if (u.error) { console.error('Report livraison (écriture):'", "const u = await client.from('carburant_commandes').insert(Object.assign({ id: 'nouvelle' }, patch)).select().maybeSingle();\n    if (u.error) { console.error('Report livraison (écriture):'") }),
    s => ({ ...s, core: un(s.core, "if (aujourdhuiISO && dateNouv < aujourdhuiISO) return { ok: false, error: null, code: 'date_livraison_passee', message: 'La date de livraison ne peut pas être passée.' };\n    const lu", "const lu") }),
    s => ({ ...s, core: un(s.core, "const patch = { livraison_prevue_le: dateNouv, raison: ligne +", "const patch = { raison: ligne +") })]);

ep('21. report : la ligne « ancienne date, nouvelle date, auteur, heure » est AJOUTÉE en tête de raison, les lignes précédentes sont conservées, la date structurée est écrite', async (s) => {
  const { res, journal } = await report(s.core, {}); const p = journal.filter(j => j.update)[0].update;
  assert.strictEqual(p.raison, 'Report le 12/01 à 05:14 par Manager A (fictif) : livraison du 11/01 reportée au 15/01.\nLigne précédente'); assert.strictEqual(p.livraison_prevue_le, VEN);
  const deux = await report(s.core, { raison: p.raison }); assert.ok(journal.length && deux.journal.filter(j => j.update)[0].update.raison.split('\n').length === 3, 'les reports s\'empilent');
}, [s => ({ ...s, core: un(s.core, "raison: ligne + (cmd.raison ? '\\n' + cmd.raison : '') };", "raison: ligne };") }),
    s => ({ ...s, core: un(s.core, "const patch = { livraison_prevue_le: dateNouv, raison: ligne +", "const patch = { raison: ligne +") })]);

// 13 --------------------------------------------------------------------------------------------------------------------------------------------
ep('13. DIR-4 : « Rien à faire » reste interdit pour le motif reception_a_verifier (l\'alerte est levée, la consigne n\'est pas fiable)', async (s) => {
  const a = affichage(s.aff);
  const l = a.livraisonsPasseesComptees({ comptees: { sp95: { comptee: false, motif: 'reception_a_verifier', volumeL: 8000, livraisonPrevueLe: '2026-12-28' } }, commandes: { sp95: { livraisonPrevueLe: '2026-12-28' } }, maintenantISO: '2026-12-29' });
  assert.strictEqual(l.length, 1); assert.strictEqual(l[0].texte, 'SP95 · 8 000 L prévus le 28/12. Vérifiez si le camion est passé avant de commander à nouveau.');
  assert.strictEqual(a.rienAFaireAutorise({ lectureCommandesOk: true, livraisonsPasseesComptees: l, niveauxConfiance: [], etatConfirmation: 'confirmee' }), false);
}, [s => ({ ...s, aff: un(s.aff, "var verif = !!(cc && cc.motif === 'reception_a_verifier');\n      if (!cc || !(cc.comptee === true || verif)", "var verif = false;\n      if (!cc || !(cc.comptee === true || verif)") })]);

// 14 --------------------------------------------------------------------------------------------------------------------------------------------
ep('14. textes exacts de la section 4 : « prévue le » partout, jamais « non livrée », jamais « reçue » pour une livraison non confirmée, aucun tiret long', async (s) => {
  const a = affichage(s.aff);
  const l = a.ligneCommande({ carburant: 'sp95', volumeL: 15000, livraisonPrevueLe: '2027-01-05', statut: 'validee' }, { maintenantISO: AUJ });
  assert.strictEqual(l.livraison, 'Livraison prévue le 05/01 · Réception à vérifier');
  const jour = a.ligneCommande({ carburant: 'sp95', volumeL: 15000, livraisonPrevueLe: AUJ, statut: 'validee' }, { maintenantISO: AUJ, receptionAVerifier: true });
  assert.strictEqual(jour.livraison, "Livraison prévue aujourd'hui · Réception à vérifier");
  const phrase = norm(a.phraseCommandeComptee({ comptee: false, motif: 'reception_a_verifier', volumeL: 15000 }, 'sp95', '2027-01-13'));
  assert.strictEqual(phrase, 'Ces 15 000 L ne sont pas comptés dans le stock prévu. Vérifiez la réception avant de commander.');
  const tout = [l.livraison, jour.livraison, phrase].join(' ');
  assert.ok(!/non livr/i.test(tout) && !/\breçu(e|s)?\b/i.test(phrase) && !/[\u2014\u2013]/.test(tout), tout);
}, [s => ({ ...s, aff: un(s.aff, "' · Réception à vérifier';\n    } else if (opts.receptionAVerifier", "' · Non livrée';\n    } else if (opts.receptionAVerifier") }),
    s => ({ ...s, aff: un(s.aff, "ne sont pas comptés dans le stock prévu. Vérifiez la réception avant de commander.", "ont été reçus dans le stock prévu.") })]);

// 15 --------------------------------------------------------------------------------------------------------------------------------------------
ep('15. les statuts livree, annulee, reportee (et proposee) ne sont jamais lus comme commande en cours, donc jamais échus', async (s) => {
  for (const [nom, src] of [['core', s.core], ['p0', s.p0]]) {
    const j = []; const sb = { console: { error() {}, log() {}, warn() {}, info() {} }, window: undefined }; vm.createContext(sb); sb.window = sb;
    if (nom === 'core') { vm.runInContext(src, sb); await sb.NexusCarburantCommandeDonnees.chargerCommandeEnCoursParCarburant(client({ commandes: [] }, j), 'station-a-fictive'); }
    else {
      vm.runInContext(lire('nexus-carburant-moteur.js'), sb); sb.NexusCarburantDonnees = { chargerControleJour: async () => ({ aucunReleve: true }) };
      vm.runInContext(MOTEUR, sb); vm.runInContext(CORE, sb); vm.runInContext(src, sb); await sb.NexusCarburantCommandeDonnees.chargerCommandeEnCoursParCarburant(client({ commandes: [] }, j), 'station-a-fictive');
    }
    const q = j.filter(x => x.col === 'statut'); assert.ok(q.length >= 1, nom);
    q.forEach(x => { assert.deepStrictEqual([...x.liste].sort(), ['confirmee_fournisseur', 'hors_nexus', 'modifiee', 'validee'], nom); });
  }
}, [s => ({ ...s, core: un(s.core, "const { data, error } = await client.from('carburant_commandes')\n      .select('id, carburants, livraison_prevue_le, statut')\n      .eq('site', siteId).in('statut', ['validee', 'modifiee', 'confirmee_fournisseur', 'hors_nexus'])", "const { data, error } = await client.from('carburant_commandes')\n      .select('id, carburants, livraison_prevue_le, statut')\n      .eq('site', siteId).in('statut', ['validee', 'modifiee', 'confirmee_fournisseur', 'hors_nexus', 'livree'])") })]);

// 16 --------------------------------------------------------------------------------------------------------------------------------------------
ep('16. non-régression : l\'épreuve jour par jour de DIR-4d (scénarios S1 à S11) passe sur le moteur livré, avec la sortie identique à celle de production', async (s) => {
  const r = lancerCopie('test_commande_carburant_simulation_jour_par_jour_20261230.js', { 'nexus-carburant-commande-moteur.js': s.moteur });
  assert.strictEqual(r.status, 0, r.stdout.slice(-300)); assert.ok(/9 épreuves, 8 mutants tués/.test(r.stdout));
  assert.strictEqual(sha1(r.stdout), '86d5adb0c124b94ea5c4db3bcd6f23008a7fc5c8', 'la sortie diffère de celle de production (11fd63c0)');
}, [s => ({ ...s, moteur: un(s.moteur, 'const RESERVE_CIBLE_JOURS_FIN_MOIS = 1;', 'const RESERVE_CIBLE_JOURS_FIN_MOIS = 2;') })]);

// 17 --------------------------------------------------------------------------------------------------------------------------------------------
ep('17. pas de jaugeage le jour de la réception : l\'ancre est le dernier relevé antérieur ; réception postérieure à son instant ajoutée une fois, antérieure non, ordre inconnu : « à vérifier » sans rien ajouter', async (s) => {
  const dernier = (extra) => ({ dernier: Object.assign({ date: '2027-01-11', le: JOUR.slice(0, 8) + '11T07:50:00.000Z', litres: 21000, ventes: 3000 }, extra) });
  const apres = (await couche({ ...dernier({}), visites: [{ id: 'v1', date: JOUR, fin: T('06', '10'), bl: 9000 }] }, s)).e;
  assert.strictEqual(apres.stockAncreCommandeL, 18000 + 9000, 'après le relevé du 11/01 : 9 000 L ajoutés une fois');
  const avant = await couche({ ...dernier({}), visites: [{ id: 'v1', date: '2027-01-11', fin: '2027-01-11T06:10:00.000Z', bl: 9000 }] }, s);
  const temoin = await couche({ ...dernier({}) }, s);
  assert.strictEqual(Math.round(avant.e.scenarioMaintenant.stockPrevuLivraisonL), Math.round(temoin.e.scenarioMaintenant.stockPrevuLivraisonL), 'terminée avant le relevé : déjà dedans, comme sans réception');
  const inconnu = (await couche({ ...dernier({ origine: 'manager' }), visites: [{ id: 'v1', date: JOUR, fin: T('06', '10'), bl: 9000 }] }, s)).e;
  assert.strictEqual(inconnu.stockAncreCommandeL, 18000); assert.strictEqual(inconnu.livraisonOrdreInconnu, true);
}, [s => ({ ...s, p0: un(s.p0, "return t > j ? 'apres' : 'avant';", "return 'apres';") }),
    s => ({ ...s, p0: un(s.p0, "if (!change) return base;", "return base;") })]);

// 18 et 19 --------------------------------------------------------------------------------------------------------------------------------------
async function rapprocher(core, commandes, visite, deux) {
  const journal = []; const sb = { console: { error() {}, log() {}, warn() {} } }; vm.createContext(sb); sb.globalThis = sb; vm.runInContext(core, sb);
  const CD = sb.NexusCarburantCommandeDonnees; const c = client({ commandes }, journal);
  const res = await CD.rapprocherReceptionCommandes(c, 'station-a-fictive', visite);
  const res2 = deux ? await CD.rapprocherReceptionCommandes(client({ commandes: journal.filter(j => j.update).length ? [Object.assign({}, commandes[0], journal.filter(j => j.update)[0].update, { id: commandes[0].id })] : commandes }, journal), 'station-a-fictive', visite) : null;
  return { res, res2, updates: journal.filter(j => j.update) };
}
const VISITE = { visiteId: 'v1', dateVisite: JOUR, heureFinISO: T('09', '20'), lignes: [{ carburant: 'sp95', quantite_bl_l: 15000 }] };
const CMD_A = { id: 'cA', carburants: { sp95: { volumeL: 15000 } }, statut: 'validee', proposee_le: '2027-01-07T10:00:00.000Z', livraison_prevue_le: LUN };
const CMD_B = { id: 'cB', carburants: { sp95: { volumeL: 15000 } }, statut: 'validee', proposee_le: '2027-01-08T10:00:00.000Z', livraison_prevue_le: LUN };
ep('18. les mêmes litres ne sont jamais affectés à deux commandes : deux candidates, aucune fermée ni réduite ; une seule, fermée une fois ; la même réception appliquée deux fois ne change rien', async (s) => {
  const deux = await rapprocher(s.core, [CMD_B, CMD_A], VISITE);
  assert.strictEqual(deux.updates.length, 0, 'aucune écriture'); assert.strictEqual(deux.res.aVerifier.length, 1); assert.strictEqual(deux.res.aVerifier[0].motif, 'plusieurs_commandes');
  const une = await rapprocher(s.core, [CMD_A], VISITE); assert.strictEqual(une.updates.length, 1); assert.strictEqual(une.updates[0].update.statut, 'livree', 'une seule candidate, reçu complet : fermée');
  const partielle = await rapprocher(s.core, [CMD_A], Object.assign({}, VISITE, { lignes: [{ carburant: 'sp95', quantite_bl_l: 9000 }] }), true);
  assert.strictEqual(partielle.updates.length, 1, 'une seule écriture au total : la même réception appliquée deux fois ne réduit pas deux fois'); assert.strictEqual(partielle.res2.appliquees.length, 0);
}, [s => ({ ...s, core: un(un(s.core, "if (candidates.length > 1) return { etat: 'a_verifier', motif: 'plusieurs_commandes', commandeIds: candidates.map(c => c.id) };\n", ""), "if (posterieures.length !== 1) return", "if (!posterieures.length) return") }),
    s => ({ ...s, core: un(s.core, "if (visiteId && dejaPortee.length) return { etat: 'deja_appliquee', commandeId: dejaPortee[0].id };\n", "") })]);

ep('19. rattachement : même carburant, réception effective POSTÉRIEURE à la commande ; chronologie incertaine : « à vérifier »', async (s) => {
  const autreCarburant = await rapprocher(s.core, [CMD_A], Object.assign({}, VISITE, { lignes: [{ carburant: 'go', quantite_bl_l: 15000 }] }));
  assert.strictEqual(autreCarburant.updates.length, 0, 'une réception de GO ne ferme pas une commande de SP95');
  const anterieure = await rapprocher(s.core, [Object.assign({}, CMD_A, { proposee_le: '2027-01-12T11:00:00.000Z' })], VISITE);
  assert.strictEqual(anterieure.updates.length, 0, 'commande passée APRÈS la réception : jamais rattachée'); assert.strictEqual(anterieure.res.aVerifier.length, 1);
  const sansHorodatage = await rapprocher(s.core, [Object.assign({}, CMD_A, { proposee_le: null })], VISITE); assert.strictEqual(sansHorodatage.updates.length, 0);
}, [s => ({ ...s, core: un(s.core, "const l = cmd.carburants && cmd.carburants[carburant];", "const l = cmd.carburants && cmd.carburants[Object.keys(cmd.carburants)[0]];") }),
    s => ({ ...s, core: un(s.core, "return Number.isFinite(p) && Number.isFinite(t) && p < t; });", "return Number.isFinite(p) && Number.isFinite(t); });") })]);

// 20 --------------------------------------------------------------------------------------------------------------------------------------------
ep('20. seuil de 20:00 exactement, dans le fuseau de la station : 19:59 comptée, 20:00 échue ; avant le seuil, état, volume et risque sont ceux de production', async (s) => {
  const M = moteur(s.moteur), P = moteur(MOTEUR_REF);
  assert.strictEqual(run(M, { date: AUJ, heure: '19:59' }).cc.motif, 'comptee'); assert.strictEqual(run(M, { date: AUJ, heure: '20:00' }).cc.motif, 'reception_a_verifier');
  for (const stock of [2000, 7000, 15000]) for (const heure of ['06:00', '08:00', '12:00', '19:59']) {
    const a = run(M, { date: AUJ, heure, stock }), b = run(P, { date: AUJ, heure, stock });
    assert.deepStrictEqual([a.etat, a.stockPrevu, a.reco, a.cc.motif], [b.etat, b.stockPrevu, b.reco, b.cc.motif], stock + ' ' + heure);
  }
}, [s => ({ ...s, moteur: un(s.moteur, "return heureMaintenantHHMM >= (heureLimiteRetardHHMM || '20:00');", "return heureMaintenantHHMM >= (heureLimiteRetardHHMM || '21:00');") }),
    s => ({ ...s, moteur: un(s.moteur, "return heureMaintenantHHMM >= (heureLimiteRetardHHMM || '20:00');", "return true;") })]);

// 23 --------------------------------------------------------------------------------------------------------------------------------------------
ep('23. la simulation jour par jour et le rejeu de la couche données sont des épreuves de non-régression sur le CODE LIVRÉ : verts tels quels, rouges avec MUTANT=regle, MUTANT=heure et avec un moteur ou un correctif P0 muté', async (s) => {
  const sim = MAQ + 'commande-echue-simulation.js', p0s = MAQ + 'commande-echue-p0.js';
  const f = { 'nexus-carburant-commande-moteur.js': s.moteur, 'nexus-carburants-p0-fixes.js': s.p0 };
  const ok = lancerCopie(sim, f); assert.strictEqual(ok.status, 0, ok.stdout.slice(-400)); assert.ok((ok.stdout.match(/^OK /gm) || []).length >= 14, 'au moins 14 lignes OK');
  const p0 = lancerCopie(p0s, f); assert.strictEqual(p0.status, 0, p0.stdout.slice(-400)); assert.ok(/^OK  couche données réelle/m.test(p0.stdout));
  const cal = lancerCopie(MAQ + 'commande-echue-calculs.js', f); assert.strictEqual(cal.status, 0, cal.stdout.slice(-400));
  if (s === base23) {
    assert.notStrictEqual(lancerCopie(sim, f, { MUTANT: 'regle' }).status, 0, 'MUTANT=regle doit échouer'); assert.notStrictEqual(lancerCopie(sim, f, { MUTANT: 'heure' }).status, 0, 'MUTANT=heure doit échouer');
  }
}, [s => ({ ...s, moteur: un(s.moteur, "if (commandeEchue({ date, maintenantISO, heureMaintenantHHMM, heureLimiteRetardHHMM, fuseauStationConnu })) return", "if (false) return") }),
    s => ({ ...s, p0: un(s.p0, "return t > j ? 'apres' : 'avant';", "return 'apres';") })]);
let base23 = null;

// 24 --------------------------------------------------------------------------------------------------------------------------------------------
ep('24. au-delà de 7 jours : clôture MANUELLE seulement, jamais automatique (la commande reste ouverte, visible, non comptée)', async (s) => {
  const r = run(moteur(s.moteur), { date: add(AUJ, -20), heure: '08:00' }); assert.strictEqual(r.cc.motif, 'reception_a_verifier'); assert.strictEqual(r.cc.volumeL, 15000);
  const j = []; const sb = { console: { error() {}, log() {}, warn() {} } }; vm.createContext(sb); sb.globalThis = sb; vm.runInContext(s.core, sb);
  const parCarburant = await sb.NexusCarburantCommandeDonnees.chargerCommandeEnCoursParCarburant(client({ commandes: [{ id: 'c1', carburants: { sp95: { volumeL: 15000 } }, livraison_prevue_le: add(AUJ, -20), statut: 'validee' }] }, j), 'station-a-fictive');
  assert.strictEqual(parCarburant.sp95.commandeId, 'c1'); assert.strictEqual(j.filter(x => x.update).length, 0, 'aucune écriture');
  assert.ok(!/statut:\s*'annulee'/.test(s.core + s.p0), 'aucun code ne pose le statut annulee');
}, [s => ({ ...s, moteur: un(s.moteur, "if (commandeEchue({ date, maintenantISO, heureMaintenantHHMM, heureLimiteRetardHHMM, fuseauStationConnu })) return", "if (maintenantISO && (Date.parse(maintenantISO) - Date.parse(date)) / 86400000 > 7) return { comptee: false, motif: 'annulee_auto', volumeL: 0, livraisonPrevueLe: date };\n    if (commandeEchue({ date, maintenantISO, heureMaintenantHHMM, heureLimiteRetardHHMM, fuseauStationConnu })) return") })]);

// 25 : non-régression du moteur par empreintes de fonctions ------------------------------------------------------------------------------------
function fonctions(src) {
  const out = {}; const re = /^  (?:async )?function ([A-Za-z0-9_]+)\(/gm; let m; const idx = []; while ((m = re.exec(src))) idx.push([m[1], m.index]);
  idx.forEach(([n, i]) => { const j = src.indexOf('\n  }\n', i); out[n] = sha1(src.slice(i, j < 0 ? undefined : j)); }); return out;
}
// Justification ligne par ligne des seules fonctions du moteur qui changent (écrite dans la PR) :
//  commandeEchue (nouvelle)      : la règle d'échéance, une fonction pure (date passée, ou aujourd'hui dès 20:00 heure de la station ; fuseau inconnu : pas d'échéance le jour même).
//  commandeEnCoursComptee        : signature (+4 paramètres) et UNE ligne : commande échue, motif reception_a_verifier, non comptée. Sans maintenantISO, comportement d'avant.
//  evaluerScenarioCommande       : reçoit et relaie ces 4 paramètres à commandeEnCoursComptee. Aucun calcul de stock ou de volume ne change.
//  evaluerCarburant              : reçoit heureLimiteRetardHHMM et fuseauStationConnu, les passe dans args (heureMaintenantHHMM et maintenantISO y étaient déjà).
//  evaluerCommandeImpossible     : la recherche de rupture n'ajoute plus une commande échue le jour même (même prédicat commandeEchue).
const MODIFIEES = { commandeEchue: 'nouvelle', commandeEnCoursComptee: null, evaluerScenarioCommande: null, evaluerCarburant: null, evaluerCommandeImpossible: null };
const EMPREINTES_MODIFIEES = JSON.parse('{"commandeEchue":"b398dde47b6c23e4cc6fd23fcb69714e8eec396c","commandeEnCoursComptee":"09409996a41d369ee249d2c2b36bdade66bf15ff","evaluerScenarioCommande":"75ec4662829a48c65921ac3e5383c0fd53f49e4c","evaluerCarburant":"57440463a2ec6c5a153d5ff49f6df22a0a9edeec","evaluerCommandeImpossible":"85bae756a865ae2d61835a38e3fba57f88c59245"}');
ep('25. non-régression : les fonctions du moteur sans rapport avec la commande en cours ont l\'empreinte de production ; seules cinq fonctions changent, chacune figée avec son motif', async (s) => {
  const av = fonctions(MOTEUR_REF), ap = fonctions(s.moteur), diff = [];
  for (const k of new Set([...Object.keys(av), ...Object.keys(ap)])) if (av[k] !== ap[k]) diff.push(k);
  assert.deepStrictEqual(diff.sort(), Object.keys(MODIFIEES).sort(), 'fonctions modifiées : ' + diff.join(', '));
  for (const k of Object.keys(MODIFIEES)) assert.strictEqual(ap[k], EMPREINTES_MODIFIEES[k], 'empreinte figée : ' + k);
  assert.ok(Object.keys(av).length >= 60);
}, [s => ({ ...s, moteur: un(s.moteur, "function estPontDeMois(", "function estPontDeMois(/* mutant */ ") }),
    s => ({ ...s, moteur: un(s.moteur, "if (date < maintenantISO) return true;", "if (date <= maintenantISO) return true;") })]);

// 26 : ?v= ---------------------------------------------------------------------------------------------------------------------------------------
ep('26. ?v= renouvelé pour chaque script chargé et modifié (moteur : Brief et Pilotage ; couche données : Brief, Pilotage et Réception ; affichage : Pilotage) ; correctif P0 versionné par le build', async (s) => {
  const pages = { brief: lire('NEXUS-Brief-v1.html'), pilotage: lire('NEXUS-Carburants-Pilotage-v1.html'), reception: s.reception };
  const v = (t, f) => (new RegExp(f.replace(/\./g, '\\.') + '\\?v=([^"]+)"').exec(t) || [])[1];
  // La CI éprouve l'arbre CONSTRUIT, où le build réécrit ?v= en empreinte : on ne fige pas la valeur, on exige qu'elle soit présente, commune et nouvelle.
  const anciens = ['20261230-dir4c', '20261230-pont-couverture-2', '20261229-commande-datee', '20261228-ponts-completion'];
  for (const [f, qui] of [['nexus-carburant-commande-moteur.js', ['brief', 'pilotage']], ['nexus-carburant-commande-donnees-core.js', ['brief', 'pilotage', 'reception']], ['nexus-carburant-commande-affichage.js', ['pilotage']]]) {
    const valeurs = qui.map(p => v(pages[p], f)); valeurs.forEach((x, i) => { assert.ok(x, f + ' ' + qui[i]); assert.ok(!anciens.includes(x), f + ' ' + qui[i] + ' : ancienne valeur'); });
    assert.strictEqual(new Set(valeurs).size, 1, f + ' : valeur commune');
  }
  assert.notStrictEqual(v(pages.pilotage, 'nexus-carburant-commande-affichage.js'), '20261231-echue', 'affichage modifié après la première tête de #794 : valeur renouvelée');
  assert.ok(/injecter\('nexus-carburants-p0-fixes\.js', 'fixes'\)/.test(lire('nexus-header-nav.js')) && /NexusBuild\.versionner\(src\)/.test(lire('nexus-header-nav.js')), 'p0-fixes versionné par NexusBuild');
}, [s => ({ ...s, reception: s.reception.replace(/nexus-carburant-commande-donnees-core\.js\?v=[^"]+"/, 'nexus-carburant-commande-donnees-core.js?v=20261230-dir4c"') })]);

// 27 : câblage de la page Réception ---------------------------------------------------------------------------------------------------------------
ep('27. la page Réception rapproche par la règle unique du chargeur (rapprocherReceptionCommandes), plus par l\'ancienne fermeture de toute la commande', async (s) => {
  assert.ok(/NexusCarburantCommandeDonnees\.rapprocherReceptionCommandes\(nexusClient, siteId, \{/.test(s.reception));
  assert.ok(!/NexusCarburantCommandeDonnees\.rapprocherCommandeReception\(/.test(s.reception), 'ancienne fermeture retirée');
  assert.ok(/lignes: lignesFinales\.map\(l => \(\{ carburant: l\.carburant, quantite_bl_l: l\.quantite_bl_l \}\)\)/.test(s.reception));
}, [s => ({ ...s, reception: s.reception.replace('NexusCarburantCommandeDonnees.rapprocherReceptionCommandes(nexusClient, siteId, {', 'NexusCarburantCommandeDonnees.rapprocherCommandeReception(nexusClient, siteId, {') })]);

(async () => {
  const base = { moteur: MOTEUR, core: CORE, p0: P0, aff: AFF, reception: lire('NEXUS-Carburant-Reception-v1.html') };
  base23 = base;
  let n = 0, m = 0;
  // Deux parties, chacune sous le délai de 30 s de run-tests.js : les épreuves de la règle (défaut), puis la non-régression lourde (16, 23, 25) lancées une par une par test_commande_echue_nonregression_*_20261231.js.
  const LOURDES = [16, 23, 25];
  const CHOIX = (process.env.CE_PARTIE || '').split(',').filter(Boolean); // « 16 » : épreuve et mutants ; « 16p » : l'épreuve seule ; « 16m » : les mutants seuls
  for (const e of EPREUVES.filter(x => { const k = parseInt(x.titre, 10); return CHOIX.length ? CHOIX.some(c => parseInt(c, 10) === k) : LOURDES.indexOf(k) < 0; })) {
    const k = parseInt(e.titre, 10), jetons = CHOIX.filter(c => parseInt(c, 10) === k), seule = jetons.some(c => /p$/.test(c)), mutantsSeuls = jetons.some(c => /m$/.test(c));
    if (!mutantsSeuls) { await e.preuve(base); n++; }
    for (const mut of (seule ? [] : e.mutants)) {
      let rouge = false;
      try { const r = mut(base); if (r && typeof r.then === 'function') { const x = await r; if (x === 'rouge') rouge = true; else await e.preuve(x); } else await e.preuve(r); } catch (err) { if (/ancre absente/.test(String(err && err.message))) throw err; rouge = true; }
      assert.ok(rouge, 'mutant vivant : ' + e.titre); m++;
    }
    console.log('OK ' + e.titre);
  }
  console.log(n + ' épreuves, ' + m + ' mutants tués');
})().catch(e => { console.error(e); process.exit(1); });
