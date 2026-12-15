// Cockpit 3b (Guardian 7711862050, 7712423019) : l'état d'une action LU sur des colonnes existantes (pastille), « Traité aujourd'hui (N) » en Suivre. Lecture seule. Données fictives.
// Le banc exécute la vraie construirePlansAction de la page, les vrais modules, un faux client qui compte chaque requête et refuse toute écriture.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const lire = (f, d) => fs.readFileSync(path.join(d || __dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const corps = (src, debut) => { const i = src.indexOf(debut); if (i < 0) return ''; let d = src.indexOf('{', src.indexOf(')', i)), niv = 0, j = d; for (; j < src.length; j++) { if (src[j] === '{') niv++; else if (src[j] === '}') { niv--; if (!niv) break; } } return src.slice(i, j + 1); };
const sansComm = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
const SITE = 'site-fictif', AUJ = '2026-12-14', FUSEAU = 'America/Martinique';
// Instants fictifs : 12:00 UTC = 08:00 à la station.
const AUJ_MATIN = '2026-12-14T12:00:00Z', HIER_SOIR_STATION = '2026-12-14T03:00:00Z' /* 13/12 23:00 à la station */, AUJ_SOIR_STATION = '2026-12-15T02:00:00Z' /* 14/12 22:00 à la station */, HIER = '2026-12-13T15:00:00Z';

function monClient(cfg) {
  const journal = [], ecritures = [];
  const donnees = { products: [], produits_appel: [], journal_decisions: cfg.decisions || [], v_caisse_ecart_a_traiter: [], rappels: cfg.rappels || [], nexus_risk_signals: cfg.signaux || [], dates_courtes_tournees: [{ etat: 'CERTIFIEE', terminee_le: '2026-12-10T12:00:00Z' }] };
  function constructeur(type, nom, source) {
    const q = { filtres: [], appels: [] }, b = {};
    ['select', 'order', 'limit', 'neq', 'gte', 'lte', 'is', 'not', 'in', 'range'].forEach((m) => { b[m] = () => b; });
    b.eq = (c, v) => { q.filtres.push([c, v]); q.appels.push('eq:' + c); return b; };
    b.or = (t) => { q.appels.push('or:' + t); return b; };
    ['insert', 'update', 'upsert', 'delete'].forEach((m) => { b[m] = () => { ecritures.push(m + ':' + nom); return b; }; });
    b.then = (res, rej) => {
      journal.push({ type, nom, site: q.filtres.some(([c, v]) => (c === 'site' || c === 'site_id') && v === SITE), appels: q.appels });
      let data = source.filter((r) => q.filtres.every(([c, v]) => c === 'site' || c === 'site_id' || r[c] === undefined || r[c] === v));
      return Promise.resolve({ data: type === 'rpc' ? (nom === 'dates_courtes_prevention_pertes' ? { dernier_releve: AUJ_MATIN, liste: [] } : []) : data, error: null }).then(res, rej);
    };
    return b;
  }
  return { journal, ecritures, client: { from: (nom) => { if (!(nom in donnees)) throw new Error('table non prévue : ' + nom); return constructeur('from', nom, donnees[nom]); }, rpc: (nom) => constructeur('rpc', nom, []) } };
}
async function ouvrir(dossier, cfg) {
  const { client, journal, ecritures } = monClient(cfg || {});
  const page = lire('NEXUS-Cockpit-v2.html', dossier);
  const g = vm.createContext({ console: { error() {}, log() {}, warn() {} }, Set, Map, Date, Math, JSON, Number, String, Array, Object, Promise, RegExp, Error, setTimeout, Intl });
  g.window = g; g.globalThis = g; g.nexusRequireAuth = true; g.nexusClient = client;
  ['nexus-etats-conseiller.js', 'nexus-conseiller.js', 'nexus-conseiller-donnees.js', 'nexus-risques-donnees.js', 'nexus-conseiller-classement.js', 'nexus-dates-courtes-donnees.js', 'nexus-conseiller-cycle.js'].forEach((f) => vm.runInContext(lire(f, dossier), g, { filename: f }));
  Object.assign(g, { SITE_ACTUEL: SITE, nexusFuseauSite: async () => (cfg && 'fuseau' in cfg ? cfg.fuseau : FUSEAU), nexusAujourdhuiStation: async () => (cfg && 'jour' in cfg ? cfg.jour : AUJ), SOURCES_NON_LUES: new Set(), JOURNAL_NON_LU: false, JOURNAL_DECISIONS: [], VALIDEES_SITE: new Set(), NexusPeriodes: {}, RISQUES_QUALIFIES_SITE: [], PERIODES_TRIEES_MEMOIRE: [], CA_PAR_PERIODE_ARTICLE: {}, PERIODE_AFFICHEE: null, PERIODE_AFFICHEE_FIN: null, TENDANCE_DISPONIBLE: null, MEILLEUR_SUCCES: null, PIRE_RISQUE: null, PRODUITS_EN_BAISSE: [], TOP_VENTES: [], PRODUITS_STRATEGIQUES: null, NexusStock: undefined });
  g.NexusConseillerDonnees = Object.assign({}, g.NexusConseillerDonnees, { chargerCandidatsRuptureReelle: async () => [] });
  vm.runInContext('let JOUR_STATION = null; let STOCK_EN_COURS = false, STOCK_GEN = 0, CHARGEMENT_STOCK = null, HEURE_LECTURE = null;\n' + corps(page, 'function jourDuClassement') + '\n' + corps(page, 'async function chargerJournalDecisions') + '\n' + corps(page, 'async function construirePlansAction') + '\nthis.__ouvrir = async () => { await chargerJournalDecisions(); return construirePlansAction(); };\nthis.__etat = () => ({ traites: TRAITES_DU_JOUR, resolus: SIGNAUX_RESOLUS, qualifies: RISQUES_QUALIFIES_SITE });', g);
  const plans = await g.__ouvrir();
  return { plans, journal, ecritures, etat: g.__etat(), g, page };
}
const R = (id, texte, extra) => Object.assign({ id, texte, site: SITE, fait: false, fait_le: null, date_echeance: '2026-12-20', created_at: '2026-12-01T00:00:00Z' }, extra);
const S = (id, extra) => Object.assign({ id, site_id: SITE, statut: 'surveille', statut_risque: 'actif', niveau: 'anomalie', niveau_confiance: 'A', domaine: 'caisse', cle_signal: 'k' + id, type_signal: 'ecart_caisse', preuve: {}, historique_transitions: [], derniere_detection_le: AUJ_MATIN, premiere_detection_le: '2026-12-01T00:00:00Z', action_declaree_le: null, resolu_le: null }, extra);

(async () => {
  const C = require('./nexus-conseiller-cycle.js');
  // ---- Chaque état sur la bonne colonne
  ok(C.etatSignal(S('a', { statut_risque: 'en_traitement' })).code === 'pris' && C.etatSignal(S('a', { statut_risque: 'en_traitement' })).libelle === 'Pris en charge', 'signal : statut_risque = en_traitement donne « Pris en charge »');
  const conv = C.etatSignal(S('a', { statut_risque: 'sous_surveillance', action_declaree_le: AUJ_MATIN }));
  ok(conv.code === 'converti' && conv.libelle === 'Converti en action' && conv.le === AUJ_MATIN, 'signal : action_declaree_le donne « Converti en action » (avec sa date)');
  const res = C.etatSignal(S('a', { statut: 'resolu', statut_risque: 'resolu', resolu_le: AUJ_MATIN }));
  ok(res.code === 'resolu' && res.libelle === 'Résolu' && res.le === AUJ_MATIN, 'signal : statut resolu et resolu_le donnent « Résolu »');
  ok(C.etatSignal(S('a', { statut: 'resolu', statut_risque: null, resolu_le: null })).code === 'resolu' && C.etatSignal(S('a', { statut: 'surveille', statut_risque: 'resolu' })).code === 'resolu', 'signal : « Résolu » se lit sur `statut` seul, ou sur `statut_risque` seul');
  ok(C.etatSignal(S('a', { statut_risque: 'en_traitement', action_declaree_le: AUJ_MATIN })).code === 'converti', 'plusieurs colonnes renseignées : le dernier état atteint gagne');
  ok(C.etatSignal(S('a')) === null && C.etatSignal(S('a', { statut_risque: 'sous_surveillance' })) === null && C.etatSignal(S('a', { statut_risque: null })) === null && C.etatSignal(null) === null, 'aucune colonne d’état : AUCUNE pastille (actif, sous surveillance seule, NULL, absent)');
  ok(C.etatRappel(R('r', 'x', { fait: true, fait_le: AUJ_MATIN })).code === 'resolu' && C.etatRappel(R('r', 'x')) === null, 'rappel : fait / fait_le donne « Résolu », sinon aucun état');
  ok(C.etatCaisse({ commentaire_le: AUJ_MATIN }).code === 'resolu' && C.etatCaisse({ commentaire_le: null }) === null && C.etatCaisse({}) === null, 'caisse : commentaire_le donne « Résolu », sinon aucun état');
  ok(C.etatDecision({ candidate_id: 'P1', created_at: AUJ_MATIN }).code === 'pris' && C.etatDecision({ candidate_id: 'P1' }).code !== 'resolu' && C.etatDecision(null) === null, 'décision notée : « Pris en charge », jamais « Résolu »');
  ok(!('vu' in C.LIBELLE) && !Object.values(C.LIBELLE).includes('Vu'), 'aucun état « Vu » : aucune colonne ne le porte pour les signaux de risque');
  // ---- Jour de la station
  ok(C.jourDeStation(HIER_SOIR_STATION, FUSEAU) === '2026-12-13' && C.jourDeStation(AUJ_SOIR_STATION, FUSEAU) === '2026-12-14', 'le jour est celui de la station : 23 h la veille à Fort-de-France reste la veille, 22 h le jour même reste le jour (ni le jour UTC)');
  ok(C.jourDeStation(AUJ_MATIN, null) === null && C.jourDeStation(null, FUSEAU) === null && C.jourDeStation('pas une date', FUSEAU) === null, 'fuseau ou instant inconnu : null');
  // ---- « Traité aujourd'hui » : exactement les résolus du jour de la station
  const resolus = [S('s-auj', { statut: 'resolu', statut_risque: 'resolu', resolu_le: AUJ_MATIN }), S('s-hier', { statut: 'resolu', statut_risque: 'resolu', resolu_le: HIER }), S('s-hier-soir', { statut: 'resolu', statut_risque: 'resolu', resolu_le: HIER_SOIR_STATION }), S('s-soir', { statut: 'resolu', statut_risque: 'resolu', resolu_le: AUJ_SOIR_STATION }), S('s-sans-date', { statut: 'resolu', statut_risque: 'resolu', resolu_le: null }), S('s-ouvert', { statut_risque: 'en_traitement' })];
  const faits = [R('r-auj', 'Fait ce matin', { fait: true, fait_le: AUJ_MATIN }), R('r-hier', 'Fait hier', { fait: true, fait_le: HIER }), R('r-ouvert', 'Pas fait')];
  const T = C.traitesDuJour({ signaux: resolus, rappels: faits }, AUJ, FUSEAU);
  ok(T.map((t) => t.id).sort().join() === 'r-auj,s-auj,s-soir', 'exactement les résolus du jour de la station : ni ceux d’hier (même à 23 h), ni les non résolus, ni un résolu sans date');
  ok(C.traitesDuJour({ signaux: resolus, rappels: faits }, AUJ, null) === null && C.traitesDuJour({ signaux: resolus, rappels: faits }, null, FUSEAU) === null, 'jour ou fuseau inconnu : rien n’est compté (null), jamais un compte deviné');
  ok(C.traitesDuJour({ signaux: [], rappels: [] }, AUJ, FUSEAU).length === 0, 'aucun résolu : liste vide');
  // ---- Ouverture réelle : mêmes requêtes, aucune écriture
  const cfg = { signaux: resolus.concat([S('s-surv')]), rappels: faits, decisions: [] };
  const O = await ouvrir(__dirname, cfg);
  ok(O.ecritures.length === 0, 'aucune écriture à l’ouverture');
  ok(O.journal.filter((r) => r.nom === 'rappels').length === 1 && O.journal.filter((r) => r.nom === 'nexus_risk_signals').length === 1, 'une seule requête pour les rappels et une pour les signaux : aucune requête de plus');
  ok(O.journal.length === 8, 'même nombre de requêtes qu\u2019avant 3b sur ce banc réduit (8) ; le total du banc complet (17) est gardé par l\u2019épreuve 2b');
  ok(O.journal.every((r) => r.site || r.nom === 'dates_courtes_prevention_pertes'), 'toute requête reste filtrée par site (hors RPC Dates courtes qui dérive le site du compte)');
  ok(O.etat.traites.map((t) => t.id).sort().join() === 'r-auj,s-auj,s-soir', 'à l’ouverture : « Traité aujourd’hui » compte exactement les résolus du jour de la station');
  ok(O.etat.qualifies.every((s) => s.statut === 'surveille') && !O.etat.qualifies.some((s) => /^s-(auj|hier|soir)/.test(s.id)), 'les signaux résolus ne redeviennent jamais des signaux à traiter : seuls les « surveille » restent dans le groupe');
  ok(!O.plans.some((p) => p.rappelId === 'r-auj' || p.rappelId === 'r-hier'), 'un rappel fait ne devient jamais une carte');
  ok(O.plans.some((p) => p.rappelId === 'r-ouvert'), 'un rappel non fait reste une carte');
  const rq = O.journal.find((r) => r.nom === 'rappels');
  ok(rq.appels.some((a) => /^or:fait\.eq\.false,fait_le\.gte\.2026-12-13T00:00:00\.000Z$/.test(a)) && !rq.appels.includes('eq:fait'), 'rappels : la même requête, filtre élargi aux faits depuis la veille (borne large, jour exact tranché en mémoire)');
  const sq = O.journal.find((r) => r.nom === 'nexus_risk_signals');
  ok(!sq.appels.includes('eq:statut'), 'signaux : pas de filtre de statut simple côté serveur (le tri se fait ensuite ; la borne de 3c est un « ou » nommé, gardé par l’épreuve 3c)');
  const SF = await ouvrir(__dirname, Object.assign({}, cfg, { fuseau: null }));
  ok(SF.etat.traites === null, 'fuseau inconnu à l’ouverture : pas de « Traité aujourd’hui »');
  // Brief et Pulse : requête de rappels inchangée (sans l'option, `eq fait false`).
  const { client, journal } = monClient({ rappels: faits });
  const gb = vm.createContext({ console: { error() {}, log() {} }, Set, Map, Date, Math, JSON, Number, String, Array, Object, Promise, RegExp, Error }); gb.window = gb; gb.globalThis = gb;
  ['nexus-etats-conseiller.js', 'nexus-conseiller.js', 'nexus-conseiller-donnees.js'].forEach((f) => vm.runInContext(lire(f), gb));
  gb.nexusAujourdhuiStation = async () => AUJ;
  await gb.NexusConseillerDonnees.chargerCandidatsRappels(client, SITE);
  ok(journal[0].appels.includes('eq:fait') && !journal[0].appels.some((a) => a.startsWith('or:')), 'sans l’option (Brief, Pulse) : la requête de rappels est exactement celle d’avant');

  // ---- Rendu : pastille et « Traité aujourd'hui » (vraies fonctions de la page)
  const rg = (dossier, traites, signal) => {
    const g = vm.createContext({ console: { error() {} }, Set, Map, Date, Math, JSON, Number, String, Array, Object, RegExp, Intl });
    const page = lire('NEXUS-Cockpit-v2.html', dossier);
    vm.runInContext(lire('nexus-conseiller-cycle.js', dossier), g);
    g.TRAITES_DU_JOUR = traites; g.NexusRisques = { domaineLabelSignal: () => 'Caisse', sujetSignal: () => 'écart', genererPhraseContexte: () => 'Écart de caisse\nmotif' }; g.impactDeLaJustification = () => null;
    vm.runInContext('const echapperAVenir = ' + page.match(/const echapperAVenir = [^\n]+/)[0].replace(/^const echapperAVenir = /, '') + '\n' + corps(page, 'function pastilleEtat') + '\n' + corps(page, 'function traitesHtml') + '\n' + corps(page, 'function gestesSignalHtml') + '\n' + corps(page, 'function ligneSignal') + '\nthis.__p = pastilleEtat; this.__t = traitesHtml; this.__l = ligneSignal;', g);
    return g;
  };
  const rd = rg(__dirname, T);
  const lignePris = rd.__l(S('a', { statut_risque: 'en_traitement' }), false).html, ligneRien = rd.__l(S('b'), false).html, ligneConv = rd.__l(S('c', { statut_risque: 'sous_surveillance', action_declaree_le: AUJ_MATIN }), true).html;
  ok(/<span class="pastille-etat" data-etat="pris">Pris en charge<\/span>/.test(lignePris) && !/pastille-etat/.test(ligneRien), 'la carte d’un signal « en traitement » porte la pastille « Pris en charge » ; un signal sans colonne d’état n’en porte aucune');
  ok(/data-etat="converti">Converti en action le 14\/12</.test(ligneConv), 'compacte (urgences) : « Converti en action le 14/12 »');
  ok(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(rd.__p(C.etatSignal(S('a', { statut_risque: 'en_traitement' })))), 'aucun emoji d’état');
  const th = rd.__t();
  ok(/<summary>Traité aujourd'hui \(3\)<\/summary>/.test(th) && (th.match(/<li /g) || []).length === 3 && /Fait ce matin/.test(th), '« Traité aujourd’hui (3) », replié, avec le détail de chaque élément');
  ok(!/Fait hier|Pas fait/.test(th), 'ni le rappel d’hier ni le rappel non fait dans « Traité aujourd’hui »');
  ok(rg(__dirname, null).__t() === '' && rg(__dirname, []).__t() === '', 'rien à afficher (null ou vide) : aucune ligne');
  ok(!/<img/.test(rg(__dirname, [{ source: 'rappel', id: 'x', libelle: '<img src=x onerror=1>', le: AUJ_MATIN }]).__t()), 'texte échappé');

  // ---- Câblage statique
  const pc = sansComm(lire('NEXUS-Cockpit-v2.html'));
  ok(/if \(g === 'suivre'\) corps \+= signauxObservationHtml\(r\.groupes\.suivre\.signaux\) \+ traitesHtml\(\);/.test(pc) && !/suivre: r\.groupes\.suivre\.plans\.length \+ r\.groupes\.suivre\.signaux\.length \+ BOUCLAGE_N \+ \(MEILLEUR_SUCCES \? 1 : 0\) \+/.test(pc) && !/TRAITES_DU_JOUR/.test(pc.split('function repartition')[1].split('return r;')[0]), '« Traité aujourd’hui » est ajouté en fin de Suivre, hors compte');
  ok(/pastilleEtat\(NexusCycle\.etatDecision\(m\.decision\)\)/.test(pc), 'l’évolution observée est rattachée à la décision notée (pastille « Pris en charge »), jamais « Résolu »');
  ok(!/displayed_at|acknowledged_at/.test(sansComm(lire('NEXUS-Cockpit-v2.html') + lire('nexus-conseiller-cycle.js') + lire('nexus-conseiller-donnees.js'))), 'rien ne lit ni n’écrit displayed_at ou acknowledged_at');
  const cy = sansComm(lire('nexus-conseiller-cycle.js'));
  ok(!/\.from\(|\.rpc\(|insert|update\(|upsert|delete|Date\.now\(|new Date\(\)/.test(cy), 'le module de cycle est pur : ni lecture, ni écriture, ni horloge implicite');
  const css = lire('NEXUS-Cockpit-v2.html').match(/\.pastille-etat\{[^\n]*/)[0];
  ok(!/#[0-9a-fA-F]{3,6}\b|rgba?\(/.test(css), 'la pastille n’emploie que des jetons');
  ok(!/pastilleEtat|pastille-etat|etatSignal|NexusCycle/.test(sansComm(lire('NEXUS-Brief-v1.html') + lire('NEXUS-App-v1.html'))), 'Pulse et Brief n’affichent aucune pastille');
  // pas de pastille inventée pour ruptures, Dates courtes, comptages : aucun normaliseur ne porte d'état
  ok(!/etatDe|pastilleEtat|pastille-etat/.test(sansComm(lire('nexus-conseiller.js') + lire('nexus-dates-courtes-donnees.js'))), 'aucune pastille ni état pour ruptures, Dates courtes ni comptages');

  // ---- Mutants
  const rep = (src, a, b) => { if (!src.includes(a)) throw new Error('motif absent : ' + a); return src.replace(a, b); };
  async function vu(nom, fichier, a, b, test) {
    const tmp = fs.mkdtempSync('/tmp/mut3b-');
    try { fs.readdirSync(__dirname).filter((x) => /^(nexus-.*\.js|NEXUS-Cockpit-v2\.html)$/.test(x)).forEach((x) => fs.copyFileSync(path.join(__dirname, x), path.join(tmp, x))); fs.writeFileSync(path.join(tmp, fichier), rep(lire(fichier), a, b));
      let r; try { r = await test(tmp); } catch (e) { r = true; } ok(r === true, 'mutant « ' + nom + ' » : détecté'); } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  }
  const cyc = (d) => { const g = vm.createContext({ Intl, Date }); vm.runInContext(lire('nexus-conseiller-cycle.js', d), g); return g.NexusCycle; };
  const cy2 = 'nexus-conseiller-cycle.js';
  await vu('en_traitement lu comme converti', cy2, "if (s.statut_risque === 'en_traitement') return etat('pris', null);", "if (s.statut_risque === 'en_traitement') return etat('converti', null);", async (d) => cyc(d).etatSignal(S('a', { statut_risque: 'en_traitement' })).code !== 'pris');
  await vu('action_declaree_le ignorée', cy2, "if (s.action_declaree_le) return etat('converti', s.action_declaree_le);", '', async (d) => cyc(d).etatSignal(S('a', { action_declaree_le: AUJ_MATIN })) === null || cyc(d).etatSignal(S('a', { action_declaree_le: AUJ_MATIN })).code !== 'converti');
  await vu('resolu_le ignorée', cy2, "|| s.resolu_le) return", ") return", async (d) => cyc(d).etatSignal(S('a', { statut: 'surveille', statut_risque: 'actif', resolu_le: AUJ_MATIN })) === null);
  await vu('sous_surveillance donne une pastille', cy2, "if (s.statut_risque === 'en_traitement') return etat('pris', null);", "if (s.statut_risque === 'en_traitement' || s.statut_risque === 'sous_surveillance') return etat('pris', null);", async (d) => cyc(d).etatSignal(S('a', { statut_risque: 'sous_surveillance' })) !== null);
  await vu('un signal sans colonne reçoit un état par défaut', cy2, "if (s.statut_risque === 'en_traitement') return etat('pris', null);\n    return null;", "if (s.statut_risque === 'en_traitement') return etat('pris', null);\n    return etat('pris', null);", async (d) => cyc(d).etatSignal(S('a')) !== null);
  await vu('un rappel non fait est résolu', cy2, "(r.fait === true || r.fait_le)", "(r.fait === true || r.fait_le || true)", async (d) => cyc(d).etatRappel(R('r', 'x')) !== null);
  await vu('caisse lue sur une autre colonne', cy2, "c && c.commentaire_le ?", "c && c.commentaire ?", async (d) => cyc(d).etatCaisse({ commentaire_le: AUJ_MATIN }) === null);
  await vu('une décision devient « Résolu »', cy2, "etat('pris', d.created_at || d.date)", "etat('resolu', d.created_at || d.date)", async (d) => cyc(d).etatDecision({ candidate_id: 'P', created_at: AUJ_MATIN }).code !== 'pris');
  await vu('jour UTC au lieu du jour de la station', cy2, "{ timeZone: fuseau, year", "{ timeZone: 'UTC', year", async (d) => cyc(d).jourDeStation(HIER_SOIR_STATION, FUSEAU) !== '2026-12-13');
  await vu('« Traité aujourd’hui » compte aussi hier', cy2, "jourDeStation(et.le, fuseau) === jour) out.push({ source: 'risque'", "jourDeStation(et.le, fuseau) <= jour) out.push({ source: 'risque'", async (d) => cyc(d).traitesDuJour({ signaux: resolus, rappels: [] }, AUJ, FUSEAU).length !== 2);
  await vu('« Traité aujourd’hui » compte les non résolus', cy2, "if (et && et.code === 'resolu' && jourDeStation", "if (et && jourDeStation", async (d) => cyc(d).traitesDuJour({ signaux: [S('x', { action_declaree_le: AUJ_MATIN })], rappels: [] }, AUJ, FUSEAU).length !== 0);
  await vu('jour inconnu compté quand même', cy2, "if (!jour || !fuseau) return null;", "if (!fuseau) return null;", async (d) => cyc(d).traitesDuJour({ signaux: resolus, rappels: faits }, null, FUSEAU) !== null);
  await vu('le rappel fait d’hier compte', cy2, "if (et && et.le && jourDeStation(et.le, fuseau) === jour) out.push({ source: 'rappel'", "if (et && et.le) out.push({ source: 'rappel'", async (d) => cyc(d).traitesDuJour({ signaux: [], rappels: faits }, AUJ, FUSEAU).length !== 1);
  await vu('les rappels faits deviennent des cartes', 'nexus-conseiller-donnees.js', "lignes.filter(r => !(r.fait === true)).map(", "lignes.map(", async (d) => (await ouvrir(d, cfg)).plans.some((p) => p.rappelId === 'r-auj'));
  await vu('les signaux résolus redeviennent à traiter', 'NEXUS-Cockpit-v2.html', "RISQUES_QUALIFIES_SITE = tousSignaux.filter(s => s.statut === 'surveille');", "RISQUES_QUALIFIES_SITE = tousSignaux;", async (d) => (await ouvrir(d, cfg)).etat.qualifies.some((s) => s.statut === 'resolu'));
  await vu('une requête de plus pour les rappels', 'nexus-conseiller-donnees.js', "const jour = await global.nexusAujourdhuiStation(siteId);\n    if (!jour) console.error('Rappels", "await client.from('rappels').select('id').eq('site', siteId);\n    const jour = await global.nexusAujourdhuiStation(siteId);\n    if (!jour) console.error('Rappels", async (d) => (await ouvrir(d, cfg)).journal.length !== 8);
  await vu('le filtre de site des rappels disparaît', 'nexus-conseiller-donnees.js', "const q = client.from('rappels').select('*').eq('site', siteId);", "const q = client.from('rappels').select('*');", async (d) => (await ouvrir(d, cfg)).journal.some((r) => r.nom === 'rappels' && !r.site));
  await vu('Brief reçoit la requête élargie', 'nexus-conseiller-donnees.js', "return (veille ? q.or(", "return (true ? q.or(", async (d) => { const { client: c2, journal: j2 } = monClient({ rappels: faits }); const g2 = vm.createContext({ console: { error() {}, log() {} }, Set, Map, Date, Math, JSON, Number, String, Array, Object, Promise, RegExp, Error }); g2.window = g2; g2.globalThis = g2; ['nexus-etats-conseiller.js', 'nexus-conseiller.js', 'nexus-conseiller-donnees.js'].forEach((f) => vm.runInContext(lire(f, d), g2)); g2.nexusAujourdhuiStation = async () => AUJ; await g2.NexusConseillerDonnees.chargerCandidatsRappels(c2, SITE); return j2[0].appels.some((a) => a.startsWith('or:')); });
  await vu('une écriture à l’ouverture', 'NEXUS-Cockpit-v2.html', "      SIGNAUX_RESOLUS = tousSignaux.filter(s => s.statut === 'resolu');", "      SIGNAUX_RESOLUS = tousSignaux.filter(s => s.statut === 'resolu'); await nexusClient.from('rappels').update({ fait: true });", async (d) => (await ouvrir(d, cfg)).ecritures.length > 0);
  await vu('pastille sans colonne : toujours une pastille', 'NEXUS-Cockpit-v2.html', "return et ? `<span class=\"pastille-etat\"", "return true ? `<span class=\"pastille-etat\"", async (d) => /pastille-etat/.test(rg(d, T).__l(S('b'), false).html));
  await vu('pastille retirée des signaux', 'NEXUS-Cockpit-v2.html', "<span class=\"risque-niveau\">${entete}</span>${pastille}${motif}", "<span class=\"risque-niveau\">${entete}</span>${motif}", async (d) => !/pastille-etat/.test(rg(d, T).__l(S('a', { statut_risque: 'en_traitement' }), false).html));
  await vu('« Traité aujourd’hui » compté dans Suivre', 'NEXUS-Cockpit-v2.html', "suivre: mesuresDecisions().filter(NexusCycle.estAReexaminer).length,", "suivre: mesuresDecisions().filter(NexusCycle.estAReexaminer).length + (TRAITES_DU_JOUR || []).length,", async (d) => /TRAITES_DU_JOUR/.test(sansComm(lire('NEXUS-Cockpit-v2.html', d)).split('function repartition')[1].split('return r;')[0]));
  await vu('compte faux', 'NEXUS-Cockpit-v2.html', "<summary>Traité aujourd'hui (${l.length})</summary>", "<summary>Traité aujourd'hui (${l.length + 1})</summary>", async (d) => !/\(3\)/.test(rg(d, T).__t()));
  await vu('texte non échappé', 'NEXUS-Cockpit-v2.html', "t.source === 'rappel' ? echapperAVenir(t.libelle)", "t.source === 'rappel' ? t.libelle", async (d) => /<img/.test(rg(d, [{ source: 'rappel', id: 'x', libelle: '<img src=x onerror=1>', le: AUJ_MATIN }]).__t()));
  await vu('« Vu » inventé', cy2, "const LIBELLE = { pris: 'Pris en charge',", "const LIBELLE = { vu: 'Vu', pris: 'Pris en charge',", async (d) => 'vu' in cyc(d).LIBELLE);
  console.log('\n' + n + ' épreuves');
})().catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });
