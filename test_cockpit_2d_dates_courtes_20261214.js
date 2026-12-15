// Cockpit, lot 2, incrément 2d : les trois alertes Dates courtes, Cockpit seulement. Fiche docs/conception/cockpit/fiche-lot-2.md ; Guardian 7710307698 ;
// demande docs/handoff/en-attente/DATES-COURTES-CORRECTIF-LISTE-ALERTES-20261214-request-1.md (branche du rail), section 2 ; CDC v4, l. 38 à 42.
// Le banc exécute l'ouverture de Cockpit (vraie construirePlansAction, vrais modules) contre un faux client qui compte chaque requête et applique .neq / .not / .order / .limit.
// Ce que le banc ne mesure pas : le rendu, la durée, le RPC réel (son calcul de `jours_restants` et `age_jours` n'est pas rejoué ici). Aucune épreuve ne fige un ?v=.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const lire = (f, d) => fs.readFileSync(path.join(d || __dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const corps = (src, debut) => { const i = src.indexOf(debut); if (i < 0) return ''; let d = src.indexOf('{', src.indexOf(')', i)), niv = 0, j = d; for (; j < src.length; j++) { if (src[j] === '{') niv++; else if (src[j] === '}') { niv--; if (!niv) break; } } return src.slice(i, j + 1); };
const sansComm = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
const SITE = 'site-fictif', AUJ = '2026-12-14';
const jm = (k) => new Date(Date.UTC(2026, 11, 14 - k, 10)).toISOString();
const dl = (k) => new Date(Date.UTC(2026, 11, 14 + k, 12)).toISOString().slice(0, 10);
const L = (id, jours, age) => ({ cle_article: 'ART-' + id, libelle: 'Produit ' + id, jours_restants: jours, age_jours: age, date_limite: dl(jours) });

function monClient(cfg) {
  const journal = [];
  const donnees = { products: [], produits_appel: [], journal_decisions: [], v_caisse_ecart_a_traiter: [], rappels: [], nexus_risk_signals: [], dates_courtes_tournees: cfg.tournees || [] };
  function constructeur(type, nom, source, args) {
    const q = { filtres: [], ops: [], plage: null, lim: null }, b = {};
    ['select', 'in', 'gte', 'lte', 'is', 'or'].forEach((m) => { b[m] = () => b; });
    b.eq = (c, v) => { q.filtres.push([c, v]); return b; };
    b.neq = (c, v) => { q.ops.push((r) => r[c] !== v); return b; };
    b.not = (c, op, v) => { q.ops.push((r) => (op === 'is' && v === null ? r[c] != null : true)); return b; };
    b.order = (c, o) => { q.tri = [c, !(o && o.ascending === false)]; return b; };
    b.limit = (k) => { q.lim = k; return b; };
    b.range = (a, z) => { q.plage = [a, z]; return b; };
    b.then = (res, rej) => {
      const site = q.filtres.some(([c, v]) => (c === 'site' || c === 'site_id') && v === SITE);
      journal.push({ type, nom, site });
      if (cfg.panne && cfg.panne === nom) return Promise.resolve({ data: null, error: { message: cfg.messagePanne || 'panne simulée' } }).then(res, rej);
      if (cfg.rejet && cfg.rejet === nom) return Promise.reject(new Error('réseau coupé')).then(res, rej);
      if (type === 'rpc') return Promise.resolve({ data: cfg.rpc === undefined ? { dernier_releve: jm(1), liste: [] } : cfg.rpc, error: null }).then(res, rej);
      let data = source.filter((r) => q.ops.every((f) => f(r)));
      if (q.tri) data = data.slice().sort((x, y) => (String(x[q.tri[0]]) < String(y[q.tri[0]]) ? -1 : 1) * (q.tri[1] ? 1 : -1));
      if (q.lim) data = data.slice(0, q.lim); if (q.plage) data = data.slice(q.plage[0], q.plage[1] + 1);
      return Promise.resolve({ data, error: null }).then(res, rej);
    };
    return b;
  }
  return { journal, client: { from: (nom) => { if (!(nom in donnees)) throw new Error('table non prévue : ' + nom); return constructeur('from', nom, donnees[nom]); }, rpc: (nom, args) => { if (nom !== 'dates_courtes_prevention_pertes') throw new Error('rpc non prévue : ' + nom); return constructeur('rpc', nom, [], args); } } };
}
async function ouvrir(dossier, cfg) {
  const { client, journal } = monClient(cfg || {});
  const page = lire('NEXUS-Cockpit-v2.html', dossier);
  const g = vm.createContext({ console: { error() {}, log() {}, warn() {} }, Set, Map, Date, Math, JSON, Number, String, Array, Object, Promise, RegExp, Error, setTimeout });
  g.window = g; g.globalThis = g; g.nexusRequireAuth = true; g.nexusClient = client;
  ['nexus-etats-conseiller.js', 'nexus-conseiller.js', 'nexus-conseiller-donnees.js', 'nexus-risques-donnees.js', 'nexus-conseiller-classement.js', 'nexus-dates-courtes-donnees.js', 'nexus-conseiller-cycle.js'].filter((f) => fs.existsSync(path.join(dossier || __dirname, f))).forEach((f) => vm.runInContext(lire(f, dossier), g, { filename: f }));
  Object.assign(g, { SITE_ACTUEL: SITE, nexusFuseauSite: async () => 'America/Martinique', nexusAujourdhuiStation: async () => AUJ, SOURCES_NON_LUES: new Set(), JOURNAL_NON_LU: false, JOURNAL_DECISIONS: [], VALIDEES_SITE: new Set(), NexusPeriodes: {}, RISQUES_QUALIFIES_SITE: [], PERIODES_TRIEES_MEMOIRE: [], CA_PAR_PERIODE_ARTICLE: {}, PERIODE_AFFICHEE: null, PERIODE_AFFICHEE_FIN: null, TENDANCE_DISPONIBLE: null, MEILLEUR_SUCCES: null, PIRE_RISQUE: null, PRODUITS_EN_BAISSE: [], TOP_VENTES: [], PRODUITS_STRATEGIQUES: null, NexusStock: undefined });
  const f0 = g.NexusConseillerDonnees.chargerCandidatsRuptureReelle; g.NexusConseillerDonnees = Object.assign({}, g.NexusConseillerDonnees, { chargerCandidatsRuptureReelle: async () => [] }); // le stock réel est l'objet de 2c, pas de ce banc
  vm.runInContext('let JOUR_STATION = null; let STOCK_EN_COURS = false, STOCK_GEN = 0, CHARGEMENT_STOCK = null;\n' + corps(page, 'function jourDuClassement') + '\n' + corps(page, 'async function chargerJournalDecisions') + '\n' + corps(page, 'async function construirePlansAction') + '\nthis.__ouvrir = async () => { await chargerJournalDecisions(); return construirePlansAction(); };\nthis.__nonLues = () => Array.from(SOURCES_NON_LUES);', g);
  const plans = await g.__ouvrir();
  return { plans, journal, nonLues: g.__nonLues(), g };
}
const dc = (plans) => plans.filter((p) => p.moteur === 'dates_courtes');
const par = (plans, r) => dc(plans).find((p) => p.ruleId === r);
const classe = (g, p) => { const c = g.NexusClassement.classerPlan(p, AUJ); return c.palier + '/' + c.groupe; };
const rpcDC = (cfg) => Object.assign({ dernier_releve: jm(1) }, cfg);

(async () => {
  const frais = jm(5); // une tournée terminée il y a 5 jours : pas d'alerte de contrôle
  // ---- (a) Périmés
  const A = await ouvrir(__dirname, { rpc: rpcDC({ liste: [L(1, -3, 2), L(2, -1, 0), L(3, -40, 5), L(4, -2, 9), L(5, -9, 20), L(6, 3, 1)] }), tournees: [{ etat: 'CERTIFIEE', terminee_le: frais }] });
  const per = par(A.plans, 'DC-PERIMES');
  ok(per && per.decision === '5 produits périmés à retirer ou vérifier.', 'périmés : « 5 produits périmés à retirer ou vérifier. » (le produit à 3 jours n\'est pas compté)');
  ok(classe(A.g, per) === 'P2/agir', 'périmés : palier P2, groupe Agir');
  ok(!A.plans.some((p) => A.g.NexusClassement.classerPlan(p, AUJ).palier === 'P1' && p.moteur === 'dates_courtes'), 'périmés : jamais une urgence (aucune alerte Dates courtes en P1)');
  ok(/relevé Dates courtes du \d\d\/\d\d/.test(per.preuve) && per.cible === 'NEXUS-Dates-Courtes-v1.html?filtre=perimes', 'la source et la date du relevé sont affichées ; le lien mène à la liste filtrée sur les périmés');
  ok(/3 relevés de 7 jours ou moins : à retirer/.test(per.pourquoi) && /présence à vérifier/.test(per.pourquoi), 'relevés mêlés : « à retirer » pour les récents, « présence à vérifier » pour les anciens');
  const Pa = await ouvrir(__dirname, { rpc: rpcDC({ liste: [L(1, -3, 8), L(2, -1, 30)] }), tournees: [{ etat: 'CERTIFIEE', terminee_le: frais }] });
  const pa = par(Pa.plans, 'DC-PERIMES');
  ok(pa.decision === '2 produits périmés : présence à vérifier.' && !/à retirer|retirer/.test(pa.decision + pa.pourquoi) && pa.nature === 'Vérifier', 'relevé de plus de 7 jours : « présence à vérifier », jamais une demande de retrait');
  ok(par((await ouvrir(__dirname, { rpc: rpcDC({ liste: [L(1, -3, 7)] }), tournees: [{ terminee_le: frais, etat: 'CERTIFIEE' }] })).plans, 'DC-PERIMES').decision === '1 produit périmé à retirer ou vérifier.', 'relevé de 7 jours : « à retirer » (bord), et le singulier est bon');
  ok(/présence à vérifier/.test(par((await ouvrir(__dirname, { rpc: rpcDC({ liste: [{ cle_article: 'X', jours_restants: -1, date_limite: dl(-1) }] }), tournees: [{ terminee_le: frais, etat: 'CERTIFIEE' }] })).plans, 'DC-PERIMES').decision), 'âge du relevé inconnu : jamais une demande de retrait');
  // ---- (b) Date limite dans 14 jours
  const B = await ouvrir(__dirname, { rpc: rpcDC({ liste: [L(1, 0, 1), L(2, 14, 1), L(3, 15, 1), L(4, -1, 1), L(5, 6, 1)] }), tournees: [{ etat: 'CERTIFIEE', terminee_le: frais }] });
  const pr = par(B.plans, 'DC-ECHEANCE-14J');
  ok(pr && pr.decision === '3 produits arrivent à date limite d’ici 14 jours.', 'échéance : 0, 6 et 14 jours comptés ; 15 jours exclu ; périmé (-1) exclu : 3 produits');
  ok(classe(B.g, pr) === 'P3/organiser', 'échéance : groupe Organiser');
  ok(new RegExp('la plus proche le ' + dl(0).slice(8, 10) + '/' + dl(0).slice(5, 7)).test(pr.pourquoi), 'échéance : la date la plus proche est donnée');
  ok(pr.cible === 'NEXUS-Dates-Courtes-v1.html?filtre=14j', 'échéance : le lien mène à la liste filtrée sur les 14 jours');
  ok(!/présence à vérifier/.test(pr.pourquoi), 'échéance : relevés de 7 jours ou moins, pas de « présence à vérifier »');
  const Bn = await ouvrir(__dirname, { rpc: rpcDC({ liste: [L(1, 15, 1), L(2, 40, 1), L(3, -2, 1)] }), tournees: [{ etat: 'CERTIFIEE', terminee_le: frais }] });
  ok(!par(Bn.plans, 'DC-ECHEANCE-14J') && !!par(Bn.plans, 'DC-PERIMES'), 'à 15 jours : pas d\'alerte d\'échéance ; un périmé seul ne la déclenche pas');
  const Ba = await ouvrir(__dirname, { rpc: rpcDC({ liste: [L(1, 4, 9), L(2, 10, 20)] }), tournees: [{ etat: 'CERTIFIEE', terminee_le: frais }] });
  ok(/Le relevé a plus de 7 jours : présence à vérifier\./.test(par(Ba.plans, 'DC-ECHEANCE-14J').pourquoi) && !/retirer|retrait/.test(par(Ba.plans, 'DC-ECHEANCE-14J').decision + par(Ba.plans, 'DC-ECHEANCE-14J').pourquoi), 'échéance : relevé de plus de 7 jours : « présence à vérifier », jamais un retrait');
  ok(!/présence/.test(par((await ouvrir(__dirname, { rpc: rpcDC({ liste: [L(1, 4, 9), L(2, 10, 3)] }), tournees: [{ etat: 'CERTIFIEE', terminee_le: frais }] })).plans, 'DC-ECHEANCE-14J').pourquoi), 'échéance : un seul produit au relevé récent suffit pour ne pas tout classer « à vérifier »');
  // ---- (c) Contrôle ancien
  const ctl = async (k, extra) => (await ouvrir(__dirname, { rpc: rpcDC({ liste: [] }), tournees: [{ etat: 'CERTIFIEE', terminee_le: jm(k) }].concat(extra || []) }));
  ok(!par((await ctl(14)).plans, 'DC-CONTROLE-ANCIEN'), 'contrôle : dernière tournée terminée il y a 14 jours : pas d\'alerte');
  const C15 = await ctl(15), c15 = par(C15.plans, 'DC-CONTROLE-ANCIEN');
  ok(c15 && /Dernier contrôle des dates courtes le 29\/11 : à refaire\./.test(c15.decision) && /^Contrôle des dates courtes à faire/.test(c15.decision), 'contrôle : à 15 jours, « Contrôle des dates courtes à faire. Dernier contrôle des dates courtes le 29/11 : à refaire. »');
  ok(classe(C15.g, c15) === 'P3/organiser', 'contrôle : groupe Organiser');
  const ann = await ctl(20, [{ etat: 'ANNULEE', terminee_le: jm(1) }]);
  ok(par(ann.plans, 'DC-CONTROLE-ANCIEN') && /le 24\/11/.test(par(ann.plans, 'DC-CONTROLE-ANCIEN').decision), 'contrôle : une tournée ANNULÉE récente est ignorée (la dernière tournée terminée date de 20 jours)');
  ok(par((await ctl(20, [{ etat: 'EN_COURS', terminee_le: null }])).plans, 'DC-CONTROLE-ANCIEN') && !par((await ctl(3, [{ etat: 'EN_COURS', terminee_le: null }])).plans, 'DC-CONTROLE-ANCIEN'), 'contrôle : une tournée en cours (sans fin) ne compte pas, une terminée récente suffit');
  const aucune = await ouvrir(__dirname, { rpc: rpcDC({ liste: [] }), tournees: [] });
  ok(/Aucun contrôle enregistré : à faire\./.test(par(aucune.plans, 'DC-CONTROLE-ANCIEN').decision), 'contrôle : aucune tournée terminée du tout : « Aucun contrôle enregistré : à faire. »');
  ok(!par((await ouvrir(__dirname, { rpc: rpcDC({ liste: [] }), tournees: [{ etat: 'CERTIFIEE', terminee_le: jm(30) }] })).plans, 'DC-PERIMES') && !!par((await ouvrir(__dirname, { rpc: rpcDC({ liste: [] }), tournees: [{ etat: 'CERTIFIEE', terminee_le: jm(30) }] })).plans, 'DC-CONTROLE-ANCIEN'), 'les périmés sont indépendants du délai de contrôle (et inversement)');
  // ---- Requêtes et isolation
  const T = await ouvrir(__dirname, { rpc: rpcDC({ liste: [L(1, -3, 2)] }), tournees: [{ etat: 'CERTIFIEE', terminee_le: frais }] });
  const nDC = T.journal.filter((r) => r.nom === 'dates_courtes_prevention_pertes' || r.nom === 'dates_courtes_tournees');
  ok(nDC.length === 2 && T.journal.filter((r) => r.nom === 'dates_courtes_prevention_pertes').length === 1, 'deux lectures nouvelles à l\'ouverture : le RPC (une fois) et la dernière tournée terminée (une fois)');
  ok(T.journal.filter((r) => !r.site).map((r) => r.nom).join() === 'dates_courtes_prevention_pertes', 'toute requête porte son filtre de site, sauf le RPC qui dérive le site du compte (vérifié par l\'épreuve d\'isolation)');
  ok(T.journal.filter((r) => r.nom === 'products').length === 1, 'les autres lectures d\'ouverture ne bougent pas (products lu une fois)');
  // ---- Pannes
  const Pr = await ouvrir(__dirname, { panne: 'dates_courtes_prevention_pertes', tournees: [{ etat: 'CERTIFIEE', terminee_le: jm(30) }] });
  ok(Pr.nonLues.includes('dates_courtes') && !par(Pr.plans, 'DC-PERIMES') && !par(Pr.plans, 'DC-ECHEANCE-14J') && !!par(Pr.plans, 'DC-CONTROLE-ANCIEN'), 'RPC en échec : « Dates courtes non lues », aucune alerte de produit inventée, le contrôle (autre lecture) reste calculé');
  const Pt = await ouvrir(__dirname, { panne: 'dates_courtes_tournees', rpc: rpcDC({ liste: [L(1, -3, 2)] }) });
  ok(Pt.nonLues.includes('dates_courtes') && !!par(Pt.plans, 'DC-PERIMES') && !par(Pt.plans, 'DC-CONTROLE-ANCIEN'), 'tournées illisibles : « Dates courtes non lues », les périmés restent, jamais un contrôle « ancien » deviné');
  const Pe = await ouvrir(__dirname, { rejet: 'dates_courtes_prevention_pertes', panne: 'dates_courtes_tournees' });
  ok(Pe.nonLues.includes('dates_courtes') && dc(Pe.plans).length === 0, 'les deux lectures en échec : source nommée, aucune alerte, jamais un faux zéro');
  const Pd = await ouvrir(__dirname, { panne: 'dates_courtes_prevention_pertes', messagePanne: 'droit_refuse : Prévention des pertes est réservée à la gestion', tournees: [{ etat: 'CERTIFIEE', terminee_le: jm(30) }] });
  ok(dc(Pd.plans).length === 0 && !Pd.nonLues.includes('dates_courtes'), 'compte hors gestion (droit_refuse) : aucune alerte et pas de panne nommée');
  ok(!(await ouvrir(__dirname, { rpc: null, tournees: [{ etat: 'CERTIFIEE', terminee_le: frais }] })).nonLues.includes('dates_courtes'), 'réponse vide du RPC : aucune alerte, pas d\'erreur');
  ok(!T.nonLues.includes('dates_courtes'), 'lecture saine : rien n\'est nommé non lu à tort');
  // ---- Portée : Cockpit seulement
  ['NEXUS-App-v1.html', 'NEXUS-Brief-v1.html', 'nexus-app-donnees.js', 'nexus-brief-donnees.js', 'nexus-conseiller-donnees.js', 'nexus-conseiller.js'].forEach((f) => ok(!/NexusDatesCourtesDonnees|nexus-dates-courtes-donnees|dates_courtes_prevention_pertes|DC-PERIMES|DC-ECHEANCE|DC-CONTROLE|moteur: *'dates_courtes'/.test(lire(f)), f + ' : aucune alerte Dates courtes (Pulse et Brief n\'en ont pas)'));
  const page = lire('NEXUS-Cockpit-v2.html'), pc = sansComm(page);
  ok(/<script src="nexus-dates-courtes-donnees\.js\?v=[^"]+"><\/script>/.test(page) && page.indexOf('nexus-dates-courtes-donnees.js') < page.indexOf('const GROUPES = ['), 'seul Cockpit charge le module Dates courtes');
  const pages = fs.readdirSync(__dirname).filter((f) => /^NEXUS-.*\.html$/.test(f) && f !== 'NEXUS-Cockpit-v2.html' && /nexus-dates-courtes-donnees/.test(lire(f)));
  ok(pages.length === 0, 'aucune autre page ne charge le module des alertes');
  ok(/lire\('dates_courtes', NexusDatesCourtesDonnees\.chargerAlertesDatesCourtes\(nexusClient, SITE_ACTUEL, \{ signalerErreur: true \}\), \[\]\)/.test(pc) && /candidatsDatesCourtes\.incomplet/.test(pc) && /dates_courtes: 'Dates courtes non lues'/.test(pc), 'Cockpit appelle la fonction unique et nomme « Dates courtes non lues »');
  const mod = sansComm(lire('nexus-dates-courtes-donnees.js'));
  ok((mod.match(/\.rpc\(/g) || []).length === 1 && (mod.match(/\.from\(/g) || []).length === 1 && !/\.insert\(|\.update\(|\.upsert\(|\.delete\(/.test(mod), 'le module : une lecture RPC, une lecture de table, aucune écriture');
  ok(/chargerAlertesDatesCourtes, calculerAlertes/.test(mod) && !/fuseau|timezone/.test(mod.replace(/Fuseau|FUSEAU/g, '')) === false || /America\/Martinique/.test(lire('nexus-dates-courtes-donnees.js')), 'le fuseau America/Martinique en dur du RPC est documenté dans le module');
  ok(!/rappels/.test(mod), 'le rappel avant passation n\'est pas codé');
  const C = new (class { })();
  const cm = lire('nexus-conseiller-classement.js');
  ok(/moteur: 'dates_courtes', ruleId: 'DC-PERIMES',\s+palier: 'P2', groupe: 'agir'/.test(cm) && /ruleId: 'DC-ECHEANCE-14J',\s+palier: 'P3', groupe: 'organiser'/.test(cm) && /ruleId: 'DC-CONTROLE-ANCIEN', palier: 'P3', groupe: 'organiser'/.test(cm), 'le tableau de classement (2a) porte le moteur dates_courtes');
  const regles = [...mod.matchAll(/'(DC-[A-Z0-9-]+)'/g)].map((m) => m[1]).filter((v, i, a) => a.indexOf(v) === i);
  ok(regles.length === 3 && regles.every((r) => T.g.NexusClassement.connu('dates_courtes', r)), 'chaque règle produite par le module est connue du tableau : ' + regles.join(', '));
  ok(T.g.NexusClassement.classerPlan({ moteur: 'dates_courtes', ruleId: 'DC-INCONNUE', etat: '🟡 À VÉRIFIER' }, AUJ).palier === 'P4', 'une règle Dates courtes inconnue tombe dans Suivre');

  // ---- Page Dates courtes : lecture du paramètre `filtre` (seule modification de la page)
  const dcp = lire('NEXUS-Dates-Courtes-v1.html'), lib = require('./nexus-dates-courtes-liste.js');
  const pf = { perimes: (it) => Number(it.jours_restants) < 0, j14: (it) => Number(it.jours_restants) >= 0 && Number(it.jours_restants) <= 14 };
  ok(/new URLSearchParams\(location\.search\)\.get\('filtre'\)/.test(dcp) && /v === 'perimes' \|\| v === '14j'/.test(dcp), 'la page lit ?filtre= et n\'accepte que perimes et 14j');
  ok(/if \(f === 'perimes'\) return Number\(it\.jours_restants\) < 0;/.test(dcp) && /if \(f === '14j'\) return Number\(it\.jours_restants\) >= 0 && Number\(it\.jours_restants\) <= 14;/.test(dcp), 'la page filtre : périmés = moins de 0 jour ; 14j = de 0 à 14 jours, périmés exclus');
  ok(/horizon: FILTRE_URL \? 'tout' : '2m'/.test(dcp), 'avec filtre, l\'horizon est « Tout » (sinon la liste filtrée serait coupée à 2 mois)');
  const jeu = [-3, 0, 14, 15, 70].map((j) => L(j + 100, j, 1));
  ok(lib.preparer(jeu.filter(pf.perimes), { horizon: 'tout' }).vues.length === 1 && lib.preparer(jeu.filter(pf.j14), { horizon: 'tout' }).vues.length === 2, 'jeu à 0, 14, 15 jours : le filtre 14j garde 0 et 14, jamais le périmé ni 15');
  // ---- Mutants
  const rep = (src, a, b) => { if (!src.includes(a)) throw new Error('motif absent : ' + a); return src.replace(a, b); };
  async function avecMutant(fichier, a, b, f) { const tmp = fs.mkdtempSync('/tmp/mut2d-'); try { fs.readdirSync(__dirname).filter((x) => /^(nexus-.*\.js|NEXUS-(Cockpit|App|Brief)-v[12]\.html)$/.test(x)).forEach((x) => fs.copyFileSync(path.join(__dirname, x), path.join(tmp, x))); fs.writeFileSync(path.join(tmp, fichier), rep(lire(fichier), a, b)); return await f(tmp); } finally { fs.rmSync(tmp, { recursive: true, force: true }); } }
  const vu = async (nom, fichier, a, b, test) => { const r = await avecMutant(fichier, a, b, async (d) => { try { return await test(d); } catch (e) { return true; } }); ok(r === true, 'mutant « ' + nom + ' » : détecté'); };
  const bords14 = async (d) => { const x = await ouvrir(d, { rpc: rpcDC({ liste: [L(1, 14, 1), L(2, 15, 1), L(3, -1, 1)] }), tournees: [{ etat: 'CERTIFIEE', terminee_le: frais }] }); const p = par(x.plans, 'DC-ECHEANCE-14J'); return !(p && /^1 produit arrive/.test(p.decision)); };
  const bords15 = async (d) => { const a = await ouvrir(d, { rpc: rpcDC({ liste: [] }), tournees: [{ etat: 'CERTIFIEE', terminee_le: jm(14) }] }), b = await ouvrir(d, { rpc: rpcDC({ liste: [] }), tournees: [{ etat: 'CERTIFIEE', terminee_le: jm(15) }] }); return !(!par(a.plans, 'DC-CONTROLE-ANCIEN') && par(b.plans, 'DC-CONTROLE-ANCIEN')); };
  await vu('échéance à 13 jours', 'nexus-dates-courtes-donnees.js', 'SEUIL_PROCHE_JOURS = 14', 'SEUIL_PROCHE_JOURS = 13', bords14);
  await vu('échéance à 15 jours', 'nexus-dates-courtes-donnees.js', 'SEUIL_PROCHE_JOURS = 14', 'SEUIL_PROCHE_JOURS = 15', bords14);
  await vu('les périmés entrent dans l\'échéance', 'nexus-dates-courtes-donnees.js', 'jours(l) >= 0 && jours(l) <= SEUIL_PROCHE_JOURS', 'jours(l) <= SEUIL_PROCHE_JOURS', bords14);
  await vu('le lien des périmés mène à la liste entière', 'nexus-dates-courtes-donnees.js', "perimes: CIBLE + '?filtre=perimes'", "perimes: CIBLE", async (d) => par((await ouvrir(d, { rpc: rpcDC({ liste: [L(1, -3, 2)] }), tournees: [{ etat: 'CERTIFIEE', terminee_le: frais }] })).plans, 'DC-PERIMES').cible !== 'NEXUS-Dates-Courtes-v1.html?filtre=perimes');
  await vu('la page filtre 14j jusqu\'à 15', 'NEXUS-Dates-Courtes-v1.html', "Number(it.jours_restants) <= 14;", "Number(it.jours_restants) <= 15;", async (d) => !/Number\(it\.jours_restants\) <= 14;/.test(lire('NEXUS-Dates-Courtes-v1.html', d)));
  await vu('la page garde l\'horizon 2 mois avec filtre', 'NEXUS-Dates-Courtes-v1.html', "horizon: FILTRE_URL ? 'tout' : '2m'", "horizon: '2m'", async (d) => !/horizon: FILTRE_URL \? 'tout'/.test(lire('NEXUS-Dates-Courtes-v1.html', d)));
  await vu('contrôle à 14 jours', 'nexus-dates-courtes-donnees.js', 'SEUIL_CONTROLE_JOURS = 15', 'SEUIL_CONTROLE_JOURS = 14', bords15);
  await vu('contrôle à 16 jours', 'nexus-dates-courtes-donnees.js', 'SEUIL_CONTROLE_JOURS = 15', 'SEUIL_CONTROLE_JOURS = 16', bords15);
  const sept = async (d) => { const x = await ouvrir(d, { rpc: rpcDC({ liste: [L(1, -3, 7), L(2, -3, 8)] }), tournees: [{ etat: 'CERTIFIEE', terminee_le: frais }] }); const y = await ouvrir(d, { rpc: rpcDC({ liste: [L(1, -3, 8)] }), tournees: [{ etat: 'CERTIFIEE', terminee_le: frais }] }); return !(/à retirer ou vérifier/.test(par(x.plans, 'DC-PERIMES').decision) && /présence à vérifier/.test(par(y.plans, 'DC-PERIMES').decision)); };
  await vu('seuil du relevé à 8 jours', 'nexus-dates-courtes-donnees.js', 'SEUIL_RELEVE_JOURS = 7', 'SEUIL_RELEVE_JOURS = 8', sept);
  await vu('seuil du relevé à 6 jours', 'nexus-dates-courtes-donnees.js', 'SEUIL_RELEVE_JOURS = 7', 'SEUIL_RELEVE_JOURS = 6', sept);
  await vu('un âge inconnu autorise le retrait', 'nexus-dates-courtes-donnees.js', "const releveAncien = (l) => !(typeof l.age_jours === 'number' && l.age_jours <= SEUIL_RELEVE_JOURS);", "const releveAncien = (l) => typeof l.age_jours === 'number' && l.age_jours > SEUIL_RELEVE_JOURS;", async (d) => !/présence à vérifier/.test(par((await ouvrir(d, { rpc: rpcDC({ liste: [{ cle_article: 'X', jours_restants: -1, date_limite: dl(-1) }] }), tournees: [{ etat: 'CERTIFIEE', terminee_le: frais }] })).plans, 'DC-PERIMES').decision));
  await vu('les périmés deviennent une urgence', 'nexus-conseiller-classement.js', "ruleId: 'DC-PERIMES',        palier: 'P2'", "ruleId: 'DC-PERIMES',        palier: 'P1'", async (d) => { const x = await ouvrir(d, { rpc: rpcDC({ liste: [L(1, -3, 2)] }), tournees: [{ etat: 'CERTIFIEE', terminee_le: frais }] }); return classe(x.g, par(x.plans, 'DC-PERIMES')) !== 'P2/agir'; });
  await vu('les périmés passent dans Organiser', 'nexus-conseiller-classement.js', "ruleId: 'DC-PERIMES',        palier: 'P2', groupe: 'agir'", "ruleId: 'DC-PERIMES',        palier: 'P2', groupe: 'organiser'", async (d) => { const x = await ouvrir(d, { rpc: rpcDC({ liste: [L(1, -3, 2)] }), tournees: [{ etat: 'CERTIFIEE', terminee_le: frais }] }); return classe(x.g, par(x.plans, 'DC-PERIMES')) !== 'P2/agir'; });
  await vu('l\'échéance passe dans Agir', 'nexus-conseiller-classement.js', "ruleId: 'DC-ECHEANCE-14J',   palier: 'P3', groupe: 'organiser'", "ruleId: 'DC-ECHEANCE-14J',   palier: 'P3', groupe: 'agir'", async (d) => { const x = await ouvrir(d, { rpc: rpcDC({ liste: [L(1, 4, 2)] }), tournees: [{ etat: 'CERTIFIEE', terminee_le: frais }] }); return classe(x.g, par(x.plans, 'DC-ECHEANCE-14J')) !== 'P3/organiser'; });
  await vu('une tournée annulée compte', 'nexus-dates-courtes-donnees.js', ".neq('etat', 'ANNULEE')", '', async (d) => { const x = await ctlAvec(d); return !par(x.plans, 'DC-CONTROLE-ANCIEN'); });
  async function ctlAvec(d) { return ouvrir(d, { rpc: rpcDC({ liste: [] }), tournees: [{ etat: 'CERTIFIEE', terminee_le: jm(20) }, { etat: 'ANNULEE', terminee_le: jm(1) }] }); }
  await vu('une tournée sans fin compte', 'nexus-dates-courtes-donnees.js', ".not('terminee_le', 'is', null)", '', async (d) => { const x = await ouvrir(d, { rpc: rpcDC({ liste: [] }), tournees: [{ etat: 'EN_COURS', terminee_le: null }, { etat: 'CERTIFIEE', terminee_le: jm(20) }] }); return !par(x.plans, 'DC-CONTROLE-ANCIEN') || !/le 24\/11/.test(par(x.plans, 'DC-CONTROLE-ANCIEN').decision); });
  await vu('la lecture des tournées perd son filtre de site', 'nexus-dates-courtes-donnees.js', ".eq('site', siteId)", '', async (d) => (await ouvrir(d, { rpc: rpcDC({ liste: [] }), tournees: [] })).journal.some((r) => r.nom === 'dates_courtes_tournees' && !r.site));
  await vu('la lecture incomplète n\'est plus nommée', 'nexus-dates-courtes-donnees.js', 'alertes.incomplet = !rpcOk || !tourOk || jour === null;', 'alertes.incomplet = false;', async (d) => !(await ouvrir(d, { panne: 'dates_courtes_prevention_pertes', tournees: [] })).nonLues.includes('dates_courtes'));
  await vu('un compte hors gestion voit une panne', 'nexus-dates-courtes-donnees.js', "if (refus) return [];", '', async (d) => (await ouvrir(d, { panne: 'dates_courtes_prevention_pertes', messagePanne: 'droit_refuse : x', tournees: [{ etat: 'CERTIFIEE', terminee_le: jm(30) }] })).nonLues.includes('dates_courtes'));
  await vu('sans tournées, un contrôle ancien est deviné', 'nexus-dates-courtes-donnees.js', "if (!tourOk || jour === null) alertes = alertes.filter((a) => a.ruleId !== 'DC-CONTROLE-ANCIEN');", '', async (d) => !!par((await ouvrir(d, { panne: 'dates_courtes_tournees', rpc: rpcDC({ liste: [] }) })).plans, 'DC-CONTROLE-ANCIEN'));
  await vu('Pulse charge les alertes', 'NEXUS-App-v1.html', '<script defer src="nexus-conseiller-donnees.js', '<script defer src="nexus-dates-courtes-donnees.js?v=x"></script>\n<script defer src="nexus-conseiller-donnees.js', async (d) => /nexus-dates-courtes-donnees/.test(lire('NEXUS-App-v1.html', d)));
  await vu('Brief appelle le RPC des alertes', 'nexus-brief-donnees.js', "async function chargerCandidatsStock(client, siteId) {", "async function chargerCandidatsStock(client, siteId) { await client.rpc('dates_courtes_prevention_pertes');", async (d) => /dates_courtes_prevention_pertes/.test(lire('nexus-brief-donnees.js', d)));
  await vu('Cockpit n\'appelle plus la fonction', 'NEXUS-Cockpit-v2.html', "const pDates = lire('dates_courtes', NexusDatesCourtesDonnees.chargerAlertesDatesCourtes(nexusClient, SITE_ACTUEL, { signalerErreur: true }), []);", 'const pDates = Promise.resolve([]);', async (d) => par((await ouvrir(d, { rpc: rpcDC({ liste: [L(1, -3, 2)] }), tournees: [{ etat: 'CERTIFIEE', terminee_le: frais }] })).plans, 'DC-PERIMES') === undefined);
  console.log('\n' + n + ' épreuves');
})().catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });
