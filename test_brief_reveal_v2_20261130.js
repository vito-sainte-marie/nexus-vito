'use strict';
// V2 Reveal Brief : le lot ne touche qu'au chargement. Épreuves structurelles (aucune donnée Production).
const assert = require('assert'); const fs = require('fs'); const path = require('path');
const h = fs.readFileSync(path.join(__dirname, 'NEXUS-Brief-v1.html'), 'utf8');
let n = 0; function t(nom, f) { f(); n++; console.log('OK ' + nom); }
t('#briefRoot est une section Skeleton en attente, avec espace réservé', () => {
  assert.ok(/<div id="briefRoot" class="nsk-sec" data-racine data-state="wait" aria-busy="true"/.test(h));
  assert.ok(/#briefRoot\.nsk-sec\[data-state="wait"\][^{]*\{min-height:70vh;\}/.test(h));
  assert.ok(h.includes('ch-squelette') && !h.includes('briefLoadingMsg') && !h.includes('briefLoadingChecklist'), 'squelette de structure à la place de l\'écran d\'attente (lot CH-1)');
});
t('scripts Skeleton/Reveal posés avant le script principal, épinglés par ?v=, sans async', () => {
  const a = h.indexOf('nexus-skeleton.js?v='), b = h.indexOf('nexus-reveal.js?v='), c = h.indexOf('nexus-brief-donnees.js?v='), d = h.indexOf('JOURNAL_PROMISE');
  assert.ok(c > 0 && a > c && b > a && d > b, 'Skeleton et Reveal viennent après les données du Brief et avant le script principal');
  assert.ok(/<script (?:defer )?src="nexus-skeleton\.js\?v=/.test(h) && /<script (?:defer )?src="nexus-reveal\.js\?v=/.test(h) && !/<script[^>]*\basync\b[^>]*nexus-(skeleton|reveal)/.test(h));
});
t('le journal des décisions part en parallèle, est attendu avant le calcul, et sa relance recrée la promesse', () => {
  const iPromesse = h.indexOf('JOURNAL_PROMISE = lancerJournalDecisions()'), iAttente = h.indexOf('await JOURNAL_PROMISE'), iLecture = h.indexOf('VALIDEES_SITE.has');
  assert.ok(iPromesse > 0 && iAttente > 0);
  assert.ok(!/await chargerJournalDecisions\(\)/.test(h), 'plus de chargement du journal en série');
  if (iLecture > 0) assert.ok(iAttente < iLecture, 'le journal doit être attendu avant la première lecture de VALIDEES_SITE');
  assert.ok(/if \(!JOURNAL_PROMISE\) JOURNAL_PROMISE = lancerJournalDecisions\(\)/.test(h), 'relance après échec : promesse neuve');
});
t('premier rendu via NexusSkeleton.charge, rendus suivants inchangés', () => {
  assert.ok(/NexusSkeleton\.charge\(racine, premiereCharge/.test(h) && /rang === 1/.test(h));
  assert.ok(/renderBrief\(\);/.test(h));
});

// ---- Identité V1 / V2 de construireBrief et relance du journal : données fictives, client simulé, aucune base ----
const vm = require('vm');
const D = __dirname;
const extraire = src => { const l = src.split('\n'); const i = l.findIndex(x => /^  async function construireBrief\(\)/.test(x)); const j = l.findIndex((x, k) => k > i && /^  }$/.test(x)); return l.slice(i, j + 1).join('\n'); };
const CB_V1 = extraire(fs.readFileSync(path.join(D, 'test_brief_reveal_v2_20261130_v1_construireBrief.txt'), 'utf8')); // V1 figée (production ec73aba6)
const CB_V2 = extraire(h);
const QUALIF = (() => { const l = h.split('\n'); const i = l.findIndex(x => /^  function qualifierSignauxRisque\(/.test(x)); const j = l.findIndex((x, k) => k > i && /^  }$/.test(x)); return l.slice(i, j + 1).join('\n'); })(); // lot CH-2b : helper partagé par l'assemblage complet et les cartes Performance partielles
const HL = h.split('\n');
const iJ = HL.findIndex(x => /^  async function chargerJournalDecisions\(\)/.test(x));
const JOURNAL_SRC = 'let VALIDEES_SITE = new Set(); let JOURNAL_DECISIONS = []; let JOURNAL_PROMISE = null;\n' + HL.slice(iJ, iJ + 13).join('\n');
const SRCS = [...h.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(m => m[1].replace(/\?v=.*$/, '')).filter(s => !/^https?:/.test(s) && !['nexus-theme.js', 'nexus-demarrer-principal.js', 'nexus-charger-pdf.js', 'nexus-skeleton.js', 'nexus-reveal.js', 'nexus-desktop.js', 'nexus-header-nav.js', 'nexus-auth.js', 'nexus-diag-perf.js', 'nexus-carburant-commande-donnees.js', 'nexus-bandeau-environnement.js'].includes(s));
const AUJ = new Date().toISOString().slice(0, 10);
function jeu() {
  const r = {};
  r.sites = [{ site_id: 's-fictif', timezone: 'Europe/Paris' }];
  r.fdj_games = [{ id: 'g1', nom: 'Jeu fictif' }];
  r.products = Array.from({ length: 40 }, (_, i) => ({ id: 'p' + i, site_id: 's-fictif', name: 'Produit fictif ' + i, category: ['Boissons', 'Snacks', 'Hygiène', 'Auto'][i % 4], price_ttc: 1 + i * 0.35, cost_ht: 0.5 + i * 0.2, stock: i % 7, qty_sold: i * 3, margin: (i % 5) * 0.1, created_at: '2026-0' + (1 + i % 9) + '-10T10:00:00Z', updated_at: '2026-11-01T10:00:00Z' }));
  r.journal_decisions = [{ id: 'j1', site_id: 's-fictif', candidate_id: 'c-fic-1', decision: 'validee', created_at: '2026-11-20T10:00:00Z' }, { id: 'j2', site_id: 's-fictif', candidate_id: 'c-fic-2', decision: 'refusee', created_at: '2026-11-21T10:00:00Z' }];
  r.advisor_messages = [{ id: 'm1', site_id: 's-fictif', message: 'Message fictif', created_at: '2026-11-25T10:00:00Z' }];
  r.audits_caisse = [{ id: 'a1', site_id: 's-fictif', date: AUJ, ecart: -12.5, quart: 'Q1', created_at: AUJ + 'T08:00:00Z' }];
  r.carburant_releves = [{ id: 'cr1', site_id: 's-fictif', date: AUJ, carburant: 'SP95', volume: 1200, created_at: AUJ + 'T07:00:00Z' }];
  return r;
}
function fauxClient(rows, delaiDe, echecs) {
  const mk = table => {
    const attente = () => new Promise(r => setTimeout(r, delaiDe(table)));
    const rep = () => { if (echecs && echecs[table] > 0) { echecs[table]--; throw new Error('échec simulé ' + table); } return { data: JSON.parse(JSON.stringify(rows[table] || [])), error: null, count: (rows[table] || []).length }; };
    const p = new Proxy(function () {}, { get(_, k) {
      if (k === 'then') return (res, rej) => attente().then(rep).then(res, rej);
      if (k === 'single' || k === 'maybeSingle') return () => ({ then: (res, rej) => attente().then(() => ({ data: (rows[table] || [])[0] || null, error: null })).then(res, rej) });
      return () => p;
    } });
    return p;
  };
  return { from: mk, rpc: n => mk('rpc:' + n), auth: { getSession: async () => ({ data: { session: null } }) } };
}
async function lancer(cb, delaiDe, echecs, prechargerJournal) {
  const ctx = { console: { log() {}, warn() {}, error() {}, info() {}, debug() {} }, setTimeout, clearTimeout, Promise, Date, Intl, JSON, Math, performance: { mark() {}, measure() {}, now: () => 0 } };
  ctx.window = ctx; ctx.self = ctx;
  ctx.document = { readyState: 'complete', addEventListener() {}, getElementById() { return null; }, querySelector() { return null; }, querySelectorAll() { return []; }, createElement() { return { style: {}, setAttribute() {}, appendChild() {} }; }, head: { appendChild() {} }, body: { appendChild() {} } };
  ctx.localStorage = { getItem() { return null; }, setItem() {} };
  vm.createContext(ctx);
  SRCS.forEach(s => vm.runInContext(fs.readFileSync(path.join(D, s), 'utf8'), ctx, { filename: s }));
  // LOT 3c : V2 enchaîne chargerEffetTarifMarge (ligne « Effet des changements de tarif sur la marge », lecture d'un module testé à part) ; V1 figée ne l'a pas. Écart DÉCLARÉ : la doublure rend la donnée telle quelle, pour comparer le reste octet pour octet.
  Object.assign(ctx, { chargerEffetTarifMarge: async (carb) => carb, nexusClient: fauxClient(jeu(), delaiDe, echecs), SITE_ACTUEL: 's-fictif', SITE_SECTEURS_CONFIG: { type_commerce: 'station-service' }, ROLE_REEL_COURANT: 'gerant', FUSEAU_STATION: 'Europe/Paris', DIAG_PERF: false, SUR_AXES_PARTIELS: null, DIAG_FINS: [], ANIMATION_CHARGEMENT: null, SEUIL_MIN_POINTAGES_EQUIPE: 3, MOTEUR_SOURCE: 'test' });
  const auth = fs.readFileSync(path.join(D, 'nexus-auth.js'), 'utf8');
  vm.runInContext(auth.slice(auth.indexOf('/* NEXUS-FUSEAU-METIER:DEBUT'), auth.indexOf('/* NEXUS-FUSEAU-METIER:FIN */')), ctx);
  vm.runInContext(JOURNAL_SRC, ctx);
  vm.runInContext(QUALIF, ctx);
  if (prechargerJournal) await vm.runInContext('chargerJournalDecisions()', ctx); // V1 n'a pas de chargement du journal : état préalable identique
  vm.runInContext(cb + '\n;globalThis.__cb = construireBrief;', ctx);
  return ctx;
}
const DELAIS = {
  'journal en premier': t0 => (t0 === 'journal_decisions' ? 1 : 8),
  'journal en dernier': t0 => (t0 === 'journal_decisions' ? 60 : 2),
  'tout immédiat': () => 0,
};
(async () => {
  for (const [nom, dl] of Object.entries(DELAIS)) {
    const c1 = await lancer(CB_V1, dl, null, true), c2 = await lancer(CB_V2, dl, null, false);
    // DIR-1 : V2 ne qualifie plus à l'ouverture (plus de `requalification`) et porte l'état de lecture des signaux et les paramètres du geste de mise à jour.
    // On compare donc le reste, octet pour octet.
    const sans = (o, cles) => { const c = JSON.parse(JSON.stringify(o)); cles.forEach(k => delete c[k]); return JSON.stringify(c); };
    const r1 = sans(await c1.__cb(), ['requalification']), r2 = sans(await c2.__cb(), ['signauxLus', 'paramsQualification']);
    assert.ok(r1.length > 2000, 'le brief simulé est vide : la comparaison ne prouverait rien');
    assert.strictEqual(r2, r1, 'V2 doit rendre exactement le même objet que V1 (' + nom + ')');
    n++; console.log('OK construireBrief V2 identique à V1, octet pour octet — ' + nom + ' (' + r1.length + ' octets)');
  }
  // un journal qui échoue une fois puis réussit : la relance recrée la promesse, sans rejet non géré
  const rejets = []; const surRejet = e => rejets.push(e); process.on('unhandledRejection', surRejet);
  const ctx = await lancer(CB_V2, () => 1, { journal_decisions: 1 }, false);
  let echec = null; try { await ctx.__cb(); } catch (e) { echec = e; }
  assert.ok(echec, 'le premier essai devait échouer avec le journal');
  assert.strictEqual(vm.runInContext('JOURNAL_PROMISE', ctx), null, 'la promesse rejetée doit être oubliée');
  const ref = JSON.stringify(await (await lancer(CB_V2, () => 1, null, false)).__cb());
  const r = JSON.stringify(await ctx.__cb());
  assert.strictEqual(r, ref, 'la relance doit rendre le brief complet');
  assert.ok(vm.runInContext('JOURNAL_PROMISE', ctx), 'la promesse de la relance est conservée');
  await new Promise(x => setTimeout(x, 20)); process.off('unhandledRejection', surRejet);
  assert.strictEqual(rejets.length, 0, 'aucun rejet non géré');
  n++; console.log('OK journal en échec puis relance réussie : promesse recréée, aucun rejet non géré');
  // Lot CH-2b : les cartes Performance partielles (tout sauf Carburants) sont identiques, champ pour champ, à celles du Brief complet, et arrivent avant lui.
  for (const [nom, dl] of Object.entries(DELAIS)) {
    const c = await lancer(CB_V2, dl, null, false), vus = []; let fini = false;
    c.SUR_AXES_PARTIELS = axes => { vus.push({ axes, avantFin: !fini }); };
    const brief = await c.__cb(); fini = true;
    assert.strictEqual(vus.length, 1, 'une seule livraison partielle (' + nom + ')');
    assert.ok(vus[0].avantFin, 'livrées avant le Brief complet (' + nom + ')');
    assert.ok(!vus[0].axes.some(a => a.id === 'carburants'), 'Carburants attend sa donnée (' + nom + ')');
    assert.ok(['commerce', 'marge', 'fdj'].every(id => vus[0].axes.some(a => a.id === id)), 'Boutique, Marge et FDJ livrés (' + nom + ')');
    vus[0].axes.forEach(a => assert.strictEqual(JSON.stringify(a), JSON.stringify(brief.axes.find(x => x.id === a.id)), 'carte ' + a.id + ' identique au Brief complet (' + nom + ')'));
    n++; console.log('OK cartes partielles identiques au Brief complet, livrées avant lui — ' + nom);
  }
  console.log(n + ' épreuves passées');
})().catch(e => { console.error('ÉCHEC', e); process.exit(1); });
