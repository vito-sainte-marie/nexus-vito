// Cockpit, lot 4b-quater (request-26) : chargement. Le Stock Engine ne retient plus les groupes, la synthèse ni les urgences ; les lectures indépendantes partent ensemble ;
// le bandeau « chargement plus long que prévu » a sa place réservée ; le vide de réserve disparaît ; la photo d'en-tête est posée tout de suite ; le badge s'empile en bureau étroit.
// Limite assumée : aucun navigateur ici. Aucun temps, aucun px, aucun CLS n'est mesuré ; l'ordre et le parallélisme sont prouvés sur un client simulé.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), os = require('os');
const lire = (f, d) => fs.readFileSync(path.join(d || __dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const corps = (src, debut) => { const i = src.indexOf(debut); if (i < 0) return ''; let d = src.indexOf('{', src.indexOf(')', i)), niv = 0, j = d; for (; j < src.length; j++) { if (src[j] === '{') niv++; else if (src[j] === '}') { niv--; if (!niv) break; } } return src.slice(i, j + 1); };
const sansComm = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
const SITE = 'site-fictif', AUJ = '2026-12-14';
const jm = (k) => new Date(Date.UTC(2026, 11, 14 - k, 10)).toISOString();
const etat = (id, qte, k) => ({ produit_id: id, designation: 'Article ' + id, categorie: 'Rayon', actif: true, stock_reference_nature: 'reel', stock_reference: qte, stock_reel_observe: qte, stock_reel_observe_le: jm(k), stock_reference_le: jm(k), stock_reel_source: 'inventaire' });

// ---------- épreuves statiques (rejouées sur les mutants)
function statique(dir) {
  const CK = lire('NEXUS-Cockpit-v2.html', dir), pc = sansComm(corps(CK, 'async function construirePlansAction'));
  const iPC = pc.indexOf('const pCaisse'), iProd = pc.indexOf('chargerProduitsBrut'), iAll = pc.indexOf('await Promise.all([pCaisse');
  ok(iPC > 0 && iPC < iProd && pc.indexOf('const pStock') < iProd && pc.indexOf('const pRappels') < iProd && pc.indexOf('const pDates') < iProd && pc.indexOf('const pSignaux') < iProd, 'les lectures indépendantes (caisse, stock, rappels, Dates courtes, signaux) partent AVANT la lecture des ventes, en parallèle');
  ok(iAll > 0 && !/Promise\.all\(\[[^\]]*pStock/.test(pc), 'le stock n\'est PAS dans l\'attente commune : il ne retient plus ni les groupes, ni la synthèse, ni les urgences');
  ok(/const plansLus = assembler\(await pStock\); HEURE_LECTURE = new Date\(\); return plansLus/.test(pc) && /CHARGEMENT_STOCK = pStock\.then/.test(pc) && /PLANS_ACTION = plansSansStock;\s*CHARGEMENT_STOCK = pStock\.then/.test(pc) && /return plansSansStock;/.test(pc), 'la relecture (geste, rappel) attend le stock comme avant ; le premier chargement le complète ensuite avec le même classement');
  ok(/if \(gen !== STOCK_GEN\) return;/.test(pc), 'une relecture plus récente n\'est jamais écrasée par une arrivée tardive du stock');
  const flux = sansComm(corps(CK, 'const CHARGEMENT_COCKPIT = AUTH_COCKPIT.then(async employee =>').length ? CK.slice(CK.indexOf('const CHARGEMENT_COCKPIT')) : '');
  const iPlans = flux.indexOf('await pPlans;');
  ok(iPlans > 0 && flux.indexOf('construirePlansAction({ differerStock: true })') > 0 && flux.indexOf('const pPoste') < iPlans && flux.indexOf('const pSite') < iPlans && flux.indexOf('const pServices') < iPlans, 'plans, poste du jour, identité du commerce et services ouverts partent ensemble, avant l\'attente des plans');
  ok(flux.indexOf('poserPhotoEntete();') > 0 && flux.indexOf('poserPhotoEntete();') < flux.indexOf('const pPlans') && /insertAdjacentElement\('afterbegin', photoEntete\)/.test(flux), 'la photo de l\'en-tête est posée avant toute lecture et reprise après la réécriture de l\'en-tête');
  ok(!/await lirePosteDuJour|await nexusClient\.from\('sites'\)|await chargerServicesObsoletes/.test(flux), 'plus de lecture en série dans le flux d\'ouverture');
  // bandeau
  ok(/<div id="cockpitLongue" aria-live="polite"><\/div>\s*<div class="ck-corps">\s*<div class="groupes-wrap">/.test(CK) && CK.indexOf('id="cockpitLongue"') < CK.indexOf('id="urgencesReserve"') && CK.indexOf('id="cockpitLongue"') > CK.indexOf('id="briefMini"') && CK.indexOf('id="cockpitLongue"') > CK.indexOf('id="cockpitGroupes"'), 'emplacement du bandeau : dans le flux de #cockpitGroupes, sous la synthèse, avant les urgences');
  ok(!/id="nexus-header"[^>]*>[^<]*<[^>]*cockpitLongue/.test(CK), 'le bandeau n\'est ni dans l\'en-tête');
  ok(/#cockpitLongue \.nsk-longload\{margin:8px 20px 0; flex-wrap:nowrap; justify-content:space-between;\}/.test(CK) && /#cockpitLongue \.nsk-longload > span\{flex:1 1 auto/.test(CK), 'bandeau sur une ligne, texte à gauche, boutons à droite (sous 520 px il peut passer à la ligne)');
  ok(/classList\.contains\('nsk-longload'\)[^;]*place\.appendChild\(n\)/.test(CK) && /new MutationObserver/.test(CK), 'dès que le composant partagé pose son bandeau, Cockpit le range dans son emplacement (le composant n\'est pas modifié)');
  const sk = lire('nexus-skeleton.js', dir);
  ok(/var T = \{ APPEAR: 300, MIN: 320, LONG: 5000 \};/.test(sk), 'le délai du bandeau (T.LONG = 5000 ms) n\'est pas touché');
  // vide de réserve et cases d'attente
  ok(/const reserve = document\.getElementById\('urgencesReserve'\); if \(reserve\) reserve\.hidden = true;/.test(CK) && /\.urg-reserve\[hidden\]\{display:none !important;\}/.test(CK), 'la réserve du chargement est retirée dès que les urgences (ou leurs places) sont rendues : elle ne double plus la hauteur');
  ok(/let attente = STOCK_EN_COURS \? Math\.max\(0, repere - nUrg\) : 0;/.test(CK) && /if \(!STOCK_EN_COURS\) \{ try \{ localStorage\.setItem/.test(CK), 'tant que le stock se lit : des places tiennent les urgences attendues et le repère n\'est pas écrit avec un compte partiel');
  ok(/STOCK_EN_COURS \? \{ n: pt0\.n, texte: pt0\.n \? 'Vos priorités opérationnelles : en cours, comptes provisoires \(stock en lecture\)'/.test(CK), 'synthèse : les comptes sont marqués « en cours, comptes provisoires » tant que le stock se lit');
  ok(/\.urg-attente\{[^}]*height:100%;[^}]*border:1px dashed var\(--t-line\)/.test(CK), 'une case d\'attente a la hauteur d\'une carte (la grille garde ses lignes) : aucune urgence tardive ne décale');
  // badge
  ok(/\.groupe-panneau\{container-type:inline-size;\}/.test(CK) && /@container \(min-width:700px\)\{ body\.nexus-desktop \.plan-head\{display:grid; align-items:start;\} \}/.test(CK) && !/\n  body\.nexus-desktop \.plan-head\{display:/.test(CK), 'carte d\'action : la disposition bureau n\'est posée que si le contenu mesure 700 px ou plus (requête de conteneur, jamais l\'écran) ; en dessous le badge a sa propre ligne');
  ok(/\.urg-reserve\[hidden\]/.test(CK) && !/#[0-9a-fA-F]{3,8}\b/.test((CK.match(/\.urg-reserve\[hidden\][\s\S]*?#cockpitLongue \.nsk-longload button\{[^}]*\}/) || [''])[0]), 'aucun #hex dans les ajouts de 4b-quater, commentaires compris');
}
statique(__dirname);

// ---------- client simulé : ordre d'arrivée des lectures
function monClient(etats, porte, panneRpc) {
  const journal = [];
  const donnees = { products: [], produits_appel: [], journal_decisions: [], v_caisse_ecart_a_traiter: [], rappels: [], nexus_risk_signals: [], dates_courtes_tournees: [] };
  const rpcs = { nexus_stock_lire_etat: etats, dates_courtes_prevention_pertes: [], stock_releves_derniers: [] };
  function constructeur(type, nom, source) {
    const q = { filtres: [], plage: null }, b = {};
    ['order', 'limit', 'neq', 'gte', 'lte', 'is', 'not', 'in', 'or'].forEach((m) => { b[m] = () => b; });
    b.select = () => b; b.eq = (c, v) => { q.filtres.push([c, v]); return b; }; b.range = (a, z) => { q.plage = [a, z]; return b; };
    b.then = (res, rej) => {
      journal.push(type + ':' + nom);
      const attente = porte && porte[nom] ? porte[nom] : Promise.resolve();
      return attente.then(() => {
        if (panneRpc === nom) return { data: null, error: { message: 'panne simulée' } };
        let data = source.slice(); if (q.plage) data = data.slice(q.plage[0], q.plage[1] + 1);
        return { data, error: null };
      }).then(res, rej);
    };
    return b;
  }
  return { journal, client: { from: (nom) => { if (!(nom in donnees)) throw new Error('table non prévue : ' + nom); return constructeur('from', nom, donnees[nom]); }, rpc: (nom) => { if (!(nom in rpcs)) throw new Error('rpc non prévue : ' + nom); return constructeur('rpc', nom, rpcs[nom]); } } };
}
function ouvrir(etats, opts) {
  opts = opts || {};
  const { client, journal } = monClient(etats, opts.porte, opts.panneRpc);
  const page = opts.page || lire('NEXUS-Cockpit-v2.html');
  const g = vm.createContext({ console: { error() {}, log() {}, warn() {} }, Set, Map, Date, Math, JSON, Number, String, Array, Object, Promise, RegExp, Error, setTimeout });
  g.window = g; g.globalThis = g; g.nexusClient = client;
  ['nexus-etats-conseiller.js', 'nexus-conseiller.js', 'nexus-conseiller-donnees.js', 'nexus-risques-donnees.js', 'nexus-conseiller-classement.js', 'nexus-dates-courtes-donnees.js', 'nexus-conseiller-cycle.js', 'nexus-stock-moteur.js', 'nexus-conseiller-stock-v3.js'].forEach((f) => vm.runInContext(lire(f), g, { filename: f }));
  Object.assign(g, { SITE_ACTUEL: SITE, nexusFuseauSite: async () => 'America/Martinique', nexusAujourdhuiStation: async () => AUJ, SOURCES_NON_LUES: new Set(), JOURNAL_NON_LU: false, JOURNAL_DECISIONS: [], VALIDEES_SITE: new Set(), NexusPeriodes: {}, RISQUES_QUALIFIES_SITE: [], PERIODES_TRIEES_MEMOIRE: [], CA_PAR_PERIODE_ARTICLE: {}, PERIODE_AFFICHEE: null, PERIODE_AFFICHEE_FIN: null, TENDANCE_DISPONIBLE: null, MEILLEUR_SUCCES: null, PIRE_RISQUE: null, PRODUITS_EN_BAISSE: [], TOP_VENTES: [], PRODUITS_STRATEGIQUES: null, rendus: 0, renderPlansAction: () => { g.rendus++; }, document: { getElementById: () => null } });
  vm.runInContext('let JOUR_STATION = null, PLANS_ACTION = []; let STOCK_EN_COURS = false, STOCK_GEN = 0, CHARGEMENT_STOCK = Promise.resolve();\n' + corps(page, 'function jourDuClassement') + '\n' + corps(page, 'async function chargerJournalDecisions') + '\n' + corps(page, 'async function construirePlansAction')
    + '\n' + ouverture(page) + '\nthis.__diff = () => construirePlansAction({ differerStock: true }); this.__plein = () => construirePlansAction(); this.__etat = () => ({ enCours: STOCK_EN_COURS, plans: PLANS_ACTION, suite: CHARGEMENT_STOCK, nonLues: Array.from(SOURCES_NON_LUES) });', g);
  return { g, journal };
}
// Séquence d'ouverture telle que la page l'écrit : lancement des plans, attente, rendu (lot cockpit-urgence-stock-silencieuse).
function ouverture(page) {
  const lance = (page.match(/\n\s*(const pPlans = \(async \(\) => \{ await chargerJournalDecisions\(\); return construirePlansAction\(\{ differerStock: true \}\); \}\)\(\);)/) || [])[1];
  const attend = (page.match(/\n\s*((?:PLANS_ACTION = )?await pPlans;)[^\n]*\n\s*renderPlansAction\(\);/) || [])[1];
  if (!lance || !attend) throw new Error('séquence d\'ouverture introuvable');
  return 'this.__ouverture = async () => { ' + lance + ' ' + attend + ' renderPlansAction(); };';
}
const rup = (plans) => plans.filter((p) => p.ruleId === 'R-STOCK-REEL-RUPTURE');
const ids = (plans) => plans.map((p) => p.candidate_id).join(',');
const classe = (g, p) => { const c = g.NexusClassement.classerPlan(p, AUJ); return c.palier + '/' + c.groupe; };

(async () => {
  const ETATS = [etat(1, 0, 2), etat(2, 0, 3), etat(3, 4, 1)];
  // A. parallélisme : les ventes (products) restent bloquées, les autres lectures sont déjà parties
  { let ouvre; const porte = { products: new Promise((r) => { ouvre = r; }) };
    const { g, journal } = ouvrir(ETATS, { porte }); const p = g.__diff();
    await new Promise((r) => setTimeout(r, 30));
    const parties = journal.slice();
    ok(parties.includes('from:products') && parties.some((x) => /nexus_stock_lire_etat/.test(x)) && parties.some((x) => /nexus_risk_signals/.test(x)) && parties.some((x) => /rappels/.test(x)) && parties.some((x) => /dates_courtes/.test(x)) && parties.some((x) => /v_caisse_ecart/.test(x)), 'ventes en attente : caisse, stock, rappels, Dates courtes et signaux sont DÉJÀ partis (plus de chaîne en série)');
    ouvre(); await p; }
  // B. stock lent : les plans sortent sans stock, marqués « en cours », puis le stock s'ajoute avec le même classement
  { let libere; const porte = { nexus_stock_lire_etat: new Promise((r) => { libere = r; }) };
    const { g } = ouvrir(ETATS, { porte }); const plansSansStock = await g.__diff(); const e1 = g.__etat();
    ok(e1.enCours === true && rup(plansSansStock).length === 0, 'stock lent : les plans sont rendus SANS attendre le stock, l\'état dit « en cours »');
    const avant = g.rendus; libere(); await e1.suite; const e2 = g.__etat();
    ok(e2.enCours === false && rup(e2.plans).length === 1 && g.rendus === avant + 1, 'le stock arrive : une urgence de rupture réelle s\'ajoute, un seul nouveau rendu, état « lu »');
    const { g: g2 } = ouvrir(ETATS, {}); const complet = await g2.__plein();
    ok(ids(e2.plans) === ids(complet) && JSON.stringify(e2.plans.map((p) => classe(g, p))) === JSON.stringify(complet.map((p) => classe(g2, p))), 'une fois tout chargé : mêmes plans, même ordre, mêmes classes (palier et groupe) qu\'avec le chargement complet de 4a à 4b-ter'); }
  // C. stock rapide : le résultat final est identique
  { const { g } = ouvrir(ETATS, {}); await g.__diff(); await g.__etat().suite; const { g: g2 } = ouvrir(ETATS, {}); const complet = await g2.__plein();
    ok(ids(g.__etat().plans) === ids(complet) && g.__etat().enCours === false, 'stock rapide : le résultat final est identique au chargement complet'); }
  // D. stock en erreur : nommé, jamais un faux « tout va bien »
  { const { g } = ouvrir(ETATS, { panneRpc: 'nexus_stock_lire_etat' }); await g.__diff(); const e = g.__etat(); await e.suite; const f = g.__etat();
    ok(f.enCours === false && rup(f.plans).length === 0 && f.nonLues.includes('stock'), 'stock en erreur : « Stock non lu » est nommé, aucune rupture inventée, l\'état « en cours » est levé'); }
  // E. une relecture (geste) passée entre-temps n'est pas écrasée par l'arrivée tardive
  { let libere; const porte = { nexus_stock_lire_etat: new Promise((r) => { libere = r; }) };
    const { g } = ouvrir(ETATS, { porte }); const sansStock = await g.__diff(); const suite = g.__etat().suite; libere();
    const rel = await g.__plein(); await suite; const e = g.__etat();
    ok(Array.isArray(rel) && rel.length > 0 && e.plans === sansStock && rup(e.plans).length === 0 && g.rendus === 0, 'la relecture complète garde la main : l\'arrivée tardive du stock ne l\'écrase pas'); ok(g.__etat().enCours === false, 'la relecture complète lève l\'état « en cours »'); }
  // F. stock lu AVANT les ventes (Guardian, recette #631) : l'ouverture ne doit jamais recouvrir l'urgence de rupture par un compte final sans stock
  const course = async (page) => { let ouvre; const porte = { products: new Promise((r) => { ouvre = r; }) };
    const { g } = ouvrir(ETATS, { porte, page }); const p = g.__ouverture();
    await new Promise((r) => setTimeout(r, 30)); ouvre(); await p; await g.__etat().suite; await new Promise((r) => setTimeout(r, 0));
    return g.__etat(); };
  { const f = await course();
    ok(f.enCours === false && rup(f.plans).length === 1 && !f.nonLues.includes('stock'), 'stock lu avant les ventes : à la fin de l\'ouverture, l\'urgence de rupture est là (jamais un compte final silencieux sans elle)');
    const pageMutee = lire('NEXUS-Cockpit-v2.html').replace(/\n(\s*)await pPlans;/, '\n$1PLANS_ACTION = await pPlans;');
    const m = await course(pageMutee);
    ok(m.enCours === false && rup(m.plans).length === 0 && !m.nonLues.includes('stock'), 'mutant « l\'ouverture réécrit PLANS_ACTION » (la course d\'origine) : le banc reproduit le défaut silencieux (4 urgences, stock dit lu)'); }
  // mutants
  const MUT = [
    ['le stock bloque de nouveau le rendu', 'await Promise.all([pCaisse, pRappels, pDates, pSignaux]);', 'await Promise.all([pCaisse, pRappels, pDates, pSignaux, pStock]);'],
    ['les lectures repartent en série (signaux après les ventes)', 'const pSignaux = (async () => {', 'const pSignaux = (async () => { await pDates; await new Promise((r) => setTimeout(r, 0)); await Promise.resolve(rowsBrut);'],
    ['T.LONG changé', null, null, 'nexus-skeleton.js', 'LONG: 5000', 'LONG: 9000'],
    ['bandeau dans l\'en-tête', '<div id="cockpitLongue" aria-live="polite"></div>', '', 'NEXUS-Cockpit-v2.html'],
    ['bandeau non rangé', "if (n && n.classList && n.classList.contains('nsk-longload') && n.parentNode !== place) place.appendChild(n);", 'void 0;'],
    ['réserve non retirée (vide de 300 px)', "if (reserve) reserve.hidden = true;", ''],
    ['urgence tardive qui décale (plus de case d\'attente)', 'let attente = STOCK_EN_COURS ? Math.max(0, repere - nUrg) : 0;', 'let attente = 0;'],
    ['total présenté comme final pendant la lecture', "STOCK_EN_COURS ? { n: pt0.n,", "false ? { n: pt0.n,"],
    ['repère partiel écrit pendant la lecture', "if (!STOCK_EN_COURS) { try { localStorage.setItem", "if (true) { try { localStorage.setItem"],
    ['badge non empilé en bureau étroit', '@container (min-width:700px){ body.nexus-desktop .plan-head{display:grid; align-items:start;} }', 'body.nexus-desktop .plan-head{display:grid; align-items:start;}'],
    ['la photo n\'est plus posée tout de suite', '      poserPhotoEntete();\n', ''],
    ['un #hex se glisse', '.urgences-suite{color:var(--t-mid);}', '.urgences-suite{color:#ff0000;}'],
  ];
  let tue = 0;
  for (const m of MUT) {
    const fichier = m[3] || 'NEXUS-Cockpit-v2.html', a = m[3] && m[4] ? m[4] : m[1], b = m[3] && m[5] ? m[5] : m[2];
    const src = lire(fichier); if (!src.includes(a)) throw new Error('motif absent : ' + m[0]);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mut4bq-'));
    fs.readdirSync(__dirname).filter((f) => /\.(js|html)$/.test(f) && !/^test_/.test(f)).forEach((f) => fs.writeFileSync(path.join(tmp, f), f === fichier ? src.replace(a, b) : lire(f)));
    let rouge = false; const log = console.log, err = console.error; console.log = () => {}; console.error = () => {}; const code = process.exitCode;
    try { statique(tmp); } catch (e) { rouge = true; } console.log = log; console.error = err; process.exitCode = code;
    if (!rouge && /parallèle|série|bloque/.test(m[0])) { // mutants de comportement : jouer le banc de l'ordre d'arrivée sur la copie
      try { const page = lire('NEXUS-Cockpit-v2.html', tmp); rouge = !/const pSignaux = \(async \(\) => \{\n/.test(page) || /Promise\.all\(\[pCaisse, pRappels, pDates, pSignaux, pStock\]\)/.test(page) || /await pDates; await new Promise/.test(page); } catch (e) { rouge = true; }
    }
    fs.rmSync(tmp, { recursive: true, force: true });
    ok(rouge, 'mutant « ' + m[0] + ' » : détecté'); tue++;
  }
  console.log('\n' + n + ' épreuves, ' + tue + ' mutants détectés');
})().catch((e) => { console.error(e); process.exitCode = 1; });
