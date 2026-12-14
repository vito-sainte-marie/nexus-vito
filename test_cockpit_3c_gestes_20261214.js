// Cockpit 3c (Guardian 7712971934, 7713047553) : les gestes du manager sur un signal, par la RPC EXISTANTE `risque_traiter`, et la borne serveur des signaux.
// SÉCURITÉ : ce banc n'utilise qu'un FAUX client et une FAUSSE RPC. `risque_traiter` n'est jamais exécutée contre Test ni contre Production. Aucun aperçu navigateur : rien de visuel n'est vérifié ici.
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
  const journal = [], ecritures = [], appelsRpc = [];
  const donnees = { products: [], produits_appel: [], journal_decisions: cfg.decisions || [], v_caisse_ecart_a_traiter: [], rappels: cfg.rappels || [], nexus_risk_signals: cfg.signaux || [], dates_courtes_tournees: [{ etat: 'CERTIFIEE', terminee_le: '2026-12-10T12:00:00Z' }] };
  function constructeur(type, nom, source) {
    const q = { filtres: [], appels: [] }, b = {};
    ['select', 'order', 'limit', 'neq', 'gte', 'lte', 'is', 'not', 'in', 'range'].forEach((m) => { b[m] = () => b; });
    b.eq = (c, v) => { q.filtres.push([c, v]); q.appels.push('eq:' + c); return b; };
    b.or = (t) => { q.appels.push('or:' + t); q.or = t; return b; };
    ['insert', 'update', 'upsert', 'delete'].forEach((m) => { b[m] = () => { ecritures.push(m + ':' + nom); return b; }; });
    b.then = (res, rej) => {
      journal.push({ type, nom, site: q.filtres.some(([c, v]) => (c === 'site' || c === 'site_id') && v === SITE), appels: q.appels });
      let data = source.filter((r) => { if (!q.or || nom !== 'nexus_risk_signals') return true; return q.or.split(',').some((c) => { const m = /^(\w+)\.(eq|gte)\.(.+)$/.exec(c); if (!m) return false; return m[2] === 'eq' ? String(r[m[1]]) === m[3] : !!r[m[1]] && r[m[1]] >= m[3]; }); }).filter((r) => { if (!q.or || nom !== 'nexus_risk_signals') return true; const m = /^statut\.eq\.(\w+),resolu_le\.gte\.(.+)$/.exec(q.or); return !m || r.statut === m[1] || (r.resolu_le && r.resolu_le >= m[2]); }).filter((r) => q.filtres.every(([c, v]) => c === 'site' || c === 'site_id' || r[c] === undefined || r[c] === v));
      return Promise.resolve({ data: type === 'rpc' ? (nom === 'dates_courtes_prevention_pertes' ? { dernier_releve: AUJ_MATIN, liste: [] } : []) : data, error: null }).then(res, rej);
    };
    return b;
  }
  return { journal, ecritures, appelsRpc, client: { from: (nom) => { if (!(nom in donnees)) throw new Error('table non prévue : ' + nom); return constructeur('from', nom, donnees[nom]); }, rpc: (nom, args) => { if (nom === 'risque_traiter') { appelsRpc.push({ nom, args }); return cfg.rpcTraiter ? cfg.rpcTraiter(args) : Promise.resolve({ data: { id: args.p_id }, error: null }); } return constructeur('rpc', nom, []); } } };
}
async function ouvrir(dossier, cfg) {
  const { client, journal, ecritures, appelsRpc } = monClient(cfg || {});
  const page = lire('NEXUS-Cockpit-v2.html', dossier);
  const g = vm.createContext({ console: { error() {}, log() {}, warn() {} }, Set, Map, Date, Math, JSON, Number, String, Array, Object, Promise, RegExp, Error, setTimeout, Intl });
  g.window = g; g.globalThis = g; g.nexusRequireAuth = true; g.nexusClient = client;
  ['nexus-etats-conseiller.js', 'nexus-conseiller.js', 'nexus-conseiller-donnees.js', 'nexus-risques-donnees.js', 'nexus-conseiller-classement.js', 'nexus-dates-courtes-donnees.js', 'nexus-conseiller-cycle.js'].forEach((f) => vm.runInContext(lire(f, dossier), g, { filename: f }));
  Object.assign(g, { SITE_ACTUEL: SITE, nexusFuseauSite: async () => (cfg && 'fuseau' in cfg ? cfg.fuseau : FUSEAU), nexusAujourdhuiStation: async () => (cfg && 'jour' in cfg ? cfg.jour : AUJ), SOURCES_NON_LUES: new Set(), JOURNAL_NON_LU: false, JOURNAL_DECISIONS: [], VALIDEES_SITE: new Set(), NexusPeriodes: {}, RISQUES_QUALIFIES_SITE: [], PERIODES_TRIEES_MEMOIRE: [], CA_PAR_PERIODE_ARTICLE: {}, PERIODE_AFFICHEE: null, PERIODE_AFFICHEE_FIN: null, TENDANCE_DISPONIBLE: null, MEILLEUR_SUCCES: null, PIRE_RISQUE: null, PRODUITS_EN_BAISSE: [], TOP_VENTES: [], PRODUITS_STRATEGIQUES: null, NexusStock: undefined });
  g.NexusConseillerDonnees = Object.assign({}, g.NexusConseillerDonnees, { chargerCandidatsRuptureReelle: async () => [] });
  vm.runInContext('let JOUR_STATION = null;\n' + corps(page, 'function jourDuClassement') + '\n' + corps(page, 'async function chargerJournalDecisions') + '\n' + corps(page, 'async function construirePlansAction') + '\nthis.__ouvrir = async () => { await chargerJournalDecisions(); return construirePlansAction(); };\nthis.__etat = () => ({ traites: TRAITES_DU_JOUR, resolus: SIGNAUX_RESOLUS, qualifies: RISQUES_QUALIFIES_SITE });', g);
  const plans = await g.__ouvrir();
  return { plans, journal, ecritures, appelsRpc, etat: g.__etat(), g, page };
}
const R = (id, texte, extra) => Object.assign({ id, texte, site: SITE, fait: false, fait_le: null, date_echeance: '2026-12-20', created_at: '2026-12-01T00:00:00Z' }, extra);
const S = (id, extra) => Object.assign({ id, site_id: SITE, statut: 'surveille', statut_risque: 'actif', niveau: 'anomalie', niveau_confiance: 'A', domaine: 'caisse', cle_signal: 'k' + id, type_signal: 'ecart_caisse', preuve: {}, historique_transitions: [], derniere_detection_le: AUJ_MATIN, premiere_detection_le: '2026-12-01T00:00:00Z', action_declaree_le: null, resolu_le: null }, extra);

// Boîte de confirmation : le vrai code de la page, un faux document.
function boite(dossier, opts) {
  opts = opts || {};
  const page = lire('NEXUS-Cockpit-v2.html', dossier);
  const a = page.indexOf('    // Lot 3c : confirmation visible'), b = page.indexOf("    const GROUPES = ['agir'");
  if (a < 0 || b < 0) throw new Error('bloc 3c introuvable');
  const els = {}, ecout = {};
  const el = (id) => els[id] || (els[id] = { id, hidden: true, textContent: '', value: '', disabled: false, isConnected: true, focus() { doc.actif = this; }, querySelectorAll: () => ['gesteMotif', 'gesteAnnuler', 'gesteConfirmer'].map((i) => el(i)) });
  const doc = { actif: null, getElementById: el, addEventListener: (t, f) => { (ecout[t] = ecout[t] || []).push(f); }, get activeElement() { return doc.actif; } };
  const { client, appelsRpc } = monClient({ rpcTraiter: opts.rpcTraiter });
  const g = vm.createContext({ console: { error() {}, log() {}, warn() {} }, document: doc, Promise, JSON, Array, String, Date, Math, Intl, Object, RegExp, Error, Set });
  g.window = g; g.globalThis = g; g.nexusClient = client; g.SITE_ACTUEL = SITE;
  vm.runInContext(lire('nexus-conseiller-cycle.js', dossier), g);
  vm.runInContext(lire('nexus-risques-donnees.js', dossier), g);
  const releves = { relectures: 0, rendus: 0, toasts: [] };
  g.RISQUES_QUALIFIES_SITE = opts.signaux || []; g.PLANS_ACTION = [];
  g.construirePlansAction = async () => { releves.relectures++; return []; }; g.renderPlansAction = () => { releves.rendus++; }; g.afficherToastOr = (t) => releves.toasts.push(t);
  vm.runInContext(corps(page, 'function gestesSignalHtml') + '\n' + page.slice(a, b) + '\nthis.__gestes = gestesSignalHtml;', g);
  const cible = (id) => ({ id, closest: () => null });
  const clic = (cibleEl) => (ecout.click || []).forEach((f) => f({ target: cibleEl, stopPropagation() {} }));
  const clicGeste = (idSignal, action) => clic({ id: '', dataset: { signalId: idSignal, action }, closest: (s) => (s === '.signal-geste' ? { dataset: { signalId: idSignal, action } } : null) });
  const taper = (v) => { el('gesteMotif').value = v; (ecout.input || []).forEach((f) => f({ target: el('gesteMotif') })); };
  const touche = (key, shiftKey) => { const e = { key, shiftKey: !!shiftKey, prevented: false, preventDefault() { this.prevented = true; } }; (ecout.keydown || []).forEach((f) => f(e)); return e; };
  return { g, el, doc, releves, appelsRpc, clic, clicGeste, taper, touche, cible, gestes: g.__gestes };
}
const attendre = () => new Promise((r) => setImmediate(r));

(async () => {
  const D = require('./nexus-risques-donnees.js');
  const mod = (() => { const g = vm.createContext({ console: { error() {}, log() {}, warn() {} }, Set, Map, Date, Math, JSON, Number, String, Array, Object, Promise, RegExp, Error }); g.window = g; g.globalThis = g; vm.runInContext(lire('nexus-risques-donnees.js'), g); return g.NexusRisquesDonnees; })();
  void D;
  // ---- Le geste : un seul chemin d'écriture, la RPC existante, avec les bons arguments
  const sig = S('sig-1');
  { const { client, appelsRpc, ecritures } = monClient({});
    const r = await mod.traiterSignal(client, SITE, sig, 'prendre_en_charge', '  Pris par la responsable  ');
    ok(appelsRpc.length === 1 && appelsRpc[0].nom === 'risque_traiter' && appelsRpc[0].args.p_id === 'sig-1' && appelsRpc[0].args.p_action === 'prendre_en_charge' && appelsRpc[0].args.p_motif === 'Pris par la responsable' && Object.keys(appelsRpc[0].args).length === 3, 'la RPC reçoit exactement (p_id, p_action, p_motif) : identifiant du signal, action, motif nettoyé');
    ok(r.refus === null && r.signal && r.signal.id === 'sig-1' && ecritures.length === 0, 'succès : le signal rendu vient de la RPC, aucune écriture directe sur une table'); }
  for (const [mo, action, msg] of [['', 'prendre_en_charge', /motif/i], ['   ', 'prendre_en_charge', /motif/i], [null, 'resoudre', /motif/i], ['x', 'supprimer', /action inconnue/i]]) {
    const { client, appelsRpc } = monClient({}); const r = await mod.traiterSignal(client, SITE, sig, action, mo);
    ok(appelsRpc.length === 0 && r.signal === null && msg.test(r.refus.message), 'refus avant tout appel : motif « ' + mo + ' » / action « ' + action + ' » (message nommé)'); }
  { const { client, appelsRpc } = monClient({}); const r = await mod.traiterSignal(client, SITE, S('autre', { site_id: 'site-autre' }), 'prendre_en_charge', 'x');
    ok(appelsRpc.length === 0 && r.refus.code === '42501', 'un signal d’un autre site n’est jamais envoyé à la RPC'); }
  { const { client, appelsRpc } = monClient({}); const r = await mod.traiterSignal(client, SITE, { site_id: SITE }, 'prendre_en_charge', 'x');
    ok(appelsRpc.length === 0 && r.signal === null && r.refus, 'sans identifiant de signal : aucun appel'); }
  { const { client } = monClient({ rpcTraiter: async () => ({ data: null, error: { code: '42501', message: 'risque_traiter : réservé au manager et au gérant' } }) });
    const r = await mod.traiterSignal(client, SITE, sig, 'prendre_en_charge', 'x');
    ok(r.signal === null && r.refus.code === '42501' && r.refus.message === 'réservé au manager et au gérant', 'refus de droit de la RPC : rendu nommé, préfixe technique retiré, jamais un succès'); }
  { const { client } = monClient({ rpcTraiter: async () => ({ data: null, error: { code: '55000', message: 'la résolution par décision du manager n’existe que pour la FDJ' } }) });
    const r = await mod.traiterSignal(client, SITE, sig, 'resoudre', 'x');
    ok(r.signal === null && r.refus.code === '55000' && /FDJ/.test(r.refus.message), 'refus métier (résolution hors FDJ) : message de la base rendu tel quel'); }
  ok(JSON.stringify(mod.ACTIONS_GESTE) === JSON.stringify(['prendre_en_charge', 'declarer_action_ponctuelle', 'resoudre']), 'le Cockpit n’offre que trois actions : prendre en charge, déclarer une action, résoudre');

  // ---- Boutons sur la carte : selon l'état lu, jamais d'écriture, « Résoudre » seulement pour la FDJ
  { const B = boite(__dirname, {});
    const h0 = B.gestes(S('a')), hf = B.gestes(S('b', { domaine: 'fdj' })), hp = B.gestes(S('c', { statut_risque: 'en_traitement' })), hc = B.gestes(S('d', { statut_risque: 'sous_surveillance', action_declaree_le: AUJ_MATIN })), hr = B.gestes(S('e', { statut: 'resolu', resolu_le: AUJ_MATIN }));
    ok(/data-action="prendre_en_charge"/.test(h0) && /data-action="declarer_action_ponctuelle"/.test(h0) && !/data-action="resoudre"/.test(h0), 'signal non pris : « Prendre en charge » et « Déclarer une action », pas « Résoudre » hors FDJ');
    ok(/data-action="resoudre"/.test(hf), 'signal FDJ : « Résoudre » est proposé');
    ok(!/prendre_en_charge/.test(hp) && /declarer_action_ponctuelle/.test(hp), 'signal pris en charge : plus de « Prendre en charge »');
    ok(!/declarer_action_ponctuelle|prendre_en_charge/.test(hc), 'signal converti en action : ni prise en charge ni nouvelle déclaration');
    ok(hr === '' && B.gestes({ domaine: 'fdj' }) === '', 'signal résolu ou sans identifiant : aucun bouton');
    ok(/type="button"/.test(h0) && !/emoji|[\u{1F300}-\u{1FAFF}]/u.test(h0) && /Prendre en charge/.test(h0), 'libellés sobres en français, boutons de type button');
    ok(B.appelsRpc.length === 0, 'afficher les boutons n’écrit rien'); }

  // ---- La boîte : ouverture, motif obligatoire, un seul clic de confirmation, double clic, échec nommé, relecture
  { const B = boite(__dirname, { signaux: [S('sig-1')] });
    B.clicGeste('sig-1', 'prendre_en_charge');
    ok(B.el('gesteDialogue').hidden === false && B.el('gesteFond').hidden === false && B.appelsRpc.length === 0, 'un clic sur le geste OUVRE la confirmation et n’écrit rien');
    ok(B.doc.actif === B.el('gesteMotif') && B.el('gesteConfirmer').disabled === true && /Prendre en charge/.test(B.el('gesteTitre').textContent), 'le focus va au motif, « Confirmer » est désactivé tant que le motif est vide, le titre nomme le geste');
    B.clic(B.el('gesteConfirmer')); await attendre();
    ok(B.appelsRpc.length === 0 && B.el('gesteStatut').textContent === '', 'clic sur « Confirmer » avec un motif vide : aucune écriture, aucun message d’échec (la page refuse avant d’appeler)');
    B.taper('   ');
    ok(B.el('gesteConfirmer').disabled === true, 'un motif d’espaces ne débloque pas « Confirmer »');
    B.taper('Appel passé à la caissière');
    ok(B.el('gesteConfirmer').disabled === false, 'un motif saisi débloque « Confirmer »');
    ok(B.appelsRpc.length === 0, 'saisir un motif n’écrit pas non plus');
    B.clic(B.el('gesteConfirmer')); B.clic(B.el('gesteConfirmer')); B.clic(B.el('gesteConfirmer')); await attendre(); await attendre();
    ok(B.appelsRpc.length === 1 && B.appelsRpc[0].args.p_id === 'sig-1' && B.appelsRpc[0].args.p_action === 'prendre_en_charge' && B.appelsRpc[0].args.p_motif === 'Appel passé à la caissière', 'confirmation (triple clic) : UNE seule écriture, avec le bon signal, la bonne action, le bon motif');
    ok(B.releves.relectures === 1 && B.releves.rendus === 1 && B.releves.toasts.join() === 'Signal pris en charge.', 'succès : relecture réelle des plans, nouveau rendu, message de confirmation (la pastille vient de la base, pas d’une écriture optimiste)');
    ok(B.el('gesteDialogue').hidden === true && B.el('gesteFond').hidden === true, 'succès : la boîte se ferme'); }
  { // échec : message nommé, boîte ouverte, aucune relecture, aucun faux succès, nouvelle tentative possible
    let n = 0; const B = boite(__dirname, { signaux: [S('sig-1', { domaine: 'fdj' })], rpcTraiter: async () => (++n === 1 ? { data: null, error: { code: '55000', message: 'fermeture non prouvée' } } : { data: { id: 'sig-1' }, error: null }) });
    B.clicGeste('sig-1', 'resoudre'); B.taper('Série conforme'); B.clic(B.el('gesteConfirmer')); await attendre(); await attendre();
    ok(/^Échec : fermeture non prouvée/.test(B.el('gesteStatut').textContent) && B.el('gesteDialogue').hidden === false && B.releves.relectures === 0 && B.releves.toasts.length === 0, 'échec : message nommé (celui de la base), boîte ouverte, ni relecture ni message de succès');
    ok(B.el('gesteConfirmer').disabled === false, 'après un échec, « Confirmer » est de nouveau possible');
    B.clic(B.el('gesteConfirmer')); await attendre(); await attendre();
    ok(B.appelsRpc.length === 2 && B.releves.relectures === 1 && B.releves.toasts.join() === 'Signal résolu.', 'une nouvelle tentative réussie ferme la boîte et relit'); }
  { // double clic pendant l'attente : une seule écriture même si la RPC est lente
    let rendre; const B = boite(__dirname, { signaux: [S('sig-1')], rpcTraiter: () => new Promise((r) => { rendre = r; }) });
    B.clicGeste('sig-1', 'declarer_action_ponctuelle'); B.taper('Bon de commande fait');
    B.clic(B.el('gesteConfirmer')); await attendre(); B.clic(B.el('gesteConfirmer')); B.clic(B.el('gesteConfirmer')); await attendre();
    ok(B.appelsRpc.length === 1 && B.el('gesteConfirmer').disabled === true && /en cours/i.test(B.el('gesteStatut').textContent), 'RPC en attente : clics répétés = une seule écriture, bouton bloqué, état annoncé');
    rendre({ data: { id: 'sig-1' }, error: null }); await attendre(); await attendre();
    ok(B.releves.relectures === 1, 'la réponse tardive ne relit qu’une fois'); }
  { // annuler, Échap, fond : rien n'est écrit, le focus revient au bouton
    const B = boite(__dirname, { signaux: [S('sig-1')] });
    const bouton = { isConnected: true, dataset: { signalId: 'sig-1', action: 'prendre_en_charge' }, focus() { B.doc.actif = this; } };
    const ouvrir2 = () => B.clic({ id: '', closest: (s) => (s === '.signal-geste' ? bouton : null) });
    ouvrir2(); B.taper('essai'); B.clic(B.el('gesteAnnuler'));
    ok(B.el('gesteDialogue').hidden === true && B.appelsRpc.length === 0 && B.doc.actif === bouton, '« Annuler » : ferme, n’écrit rien, rend le focus au bouton d’origine');
    ouvrir2(); const e = B.touche('Escape');
    ok(B.el('gesteDialogue').hidden === true && e.prevented && B.appelsRpc.length === 0, 'Échap ferme sans écrire');
    ouvrir2(); B.clic(B.el('gesteFond'));
    ok(B.el('gesteDialogue').hidden === true && B.appelsRpc.length === 0, 'un clic sur le fond ferme sans écrire');
    ouvrir2(); B.taper('x'); B.el('gesteConfirmer').disabled = false; B.doc.actif = B.el('gesteConfirmer'); const t = B.touche('Tab');
    ok(t.prevented && B.doc.actif === B.el('gesteMotif'), 'Tab sur le dernier élément reboucle sur le premier : le focus reste dans la boîte');
    ouvrir2(); B.doc.actif = B.el('gesteMotif'); const t2 = B.touche('Tab', true);
    ok(t2.prevented && B.doc.actif !== B.el('gesteMotif'), 'Maj+Tab sur le premier élément reboucle sur le dernier');
    B.clicGeste('inconnu', 'prendre_en_charge'); ok(B.appelsRpc.length === 0, 'un signal introuvable ne fait rien'); }

  // ---- Accessibilité et charte : lues dans la page
  { const page = lire('NEXUS-Cockpit-v2.html'); const css = (page.match(/\.signal-gestes\{[\s\S]*?(?=\n\s*\.plan-valider, \.plan-rappel-fait\{)/) || [''])[0];
    ok(/id="gesteDialogue" role="alertdialog" aria-modal="true" aria-labelledby="gesteTitre" aria-describedby="gesteTexte" hidden/.test(page), 'la confirmation est un alertdialog modal nommé et décrit');
    ok(/<label for="gesteMotif">Motif \(obligatoire\)<\/label>\s*<textarea id="gesteMotif"[^>]*required aria-required="true"/.test(page) && /id="gesteStatut" class="geste-statut" role="alert"/.test(page), 'motif : libellé relié, champ requis, erreur annoncée (role alert)');
    ok(/\.signal-geste\{[^}]*min-height:44px/.test(css) && /\.geste-actions button\{min-height:44px/.test(css) && /focus-visible/.test(css), 'cibles de 44 px et focus visible');
    ok(/\.signal-geste\{[^}]*border:1px solid var\(--t-line\); border-radius:8px[^}]*color:var\(--t-cyan\)/.test(css) && /\.plan-lien\{[^}]*border:1px solid var\(--hairline\); border-radius:8px/.test(page), 'lot 4-bis : les gestes ont l’allure du bouton secondaire de la page (contour, rayon 8 px, jetons --t-*), comme .plan-lien');
    ok(css.length > 200 && !/#[0-9a-fA-F]{3,6}\b|rgba?\(/.test(css), 'la feuille de 3c n’emploie que des jetons');
    ok(!/<button[^>]*signal-geste[^>]*onclick/.test(page), 'aucun bouton de geste ne porte de gestionnaire en ligne'); }

  // ---- Borne serveur des signaux
  const resolusGeste = [S('r-auj', { statut: 'resolu', statut_risque: 'resolu', resolu_le: AUJ_MATIN }), S('r-hier', { statut: 'resolu', statut_risque: 'resolu', resolu_le: HIER }), S('r-3j', { statut: 'resolu', statut_risque: 'resolu', resolu_le: '2026-12-11T15:00:00Z' }), S('surv-ancien', { derniere_detection_le: '2026-06-01T00:00:00Z' })];
  const O = await ouvrir(__dirname, { signaux: resolusGeste, rappels: [], decisions: [] });
  const sq = O.journal.find((r) => r.nom === 'nexus_risk_signals');
  ok(sq.appels.includes('or:statut.eq.surveille,resolu_le.gte.2026-12-13T00:00:00.000Z') && !sq.appels.includes('eq:statut'), 'signaux : borne serveur « surveille OU résolu depuis la veille du jour de la station » (même calcul que les rappels)');
  const rq = O.journal.find((r) => r.nom === 'rappels');
  ok(rq.appels.some((a) => /^or:fait\.eq\.false,fait_le\.gte\.2026-12-13T00:00:00\.000Z$/.test(a)), 'l’élargissement des rappels reste en place');
  const ids = O.etat.resolus ? O.etat.resolus.map((s) => s.id) : null;
  ok(O.etat.qualifies.some((s) => s.id === 'surv-ancien'), 'un signal « surveille » est toujours lu, même ancien');
  ok(O.etat.traites.map((t) => t.id).sort().join() === 'r-auj', 'Traité aujourd’hui : le résolu du jour seulement (celui d’hier est lu mais n’est pas « du jour »)');
  { const { client, journal } = monClient({ signaux: resolusGeste });
    const lus = await mod.chargerSignauxSite(client, SITE, { surveilleOuResoluDepuis: '2026-12-13T00:00:00.000Z' });
    ok(lus.map((s) => s.id).sort().join() === 'r-auj,r-hier,surv-ancien', 'un signal résolu il y a 3 jours n’est PAS lu ; résolu hier et aujourd’hui le sont ; un « surveille » toujours');
    void journal; void ids; }
  const SF = await ouvrir(__dirname, { signaux: resolusGeste, rappels: [], decisions: [], jour: null });
  const sq2 = SF.journal.find((r) => r.nom === 'nexus_risk_signals');
  ok(sq2.appels.includes('eq:statut') && !sq2.appels.some((a) => /^or:/.test(a)), 'jour de station inconnu : seulement les « surveille », rien d’inventé');
  ok(O.ecritures.length === 0 && O.appelsRpc.length === 0 && SF.appelsRpc.length === 0, 'aucune écriture ni RPC de geste à l’ouverture');
  ok(O.journal.length === 8 && O.journal.every((r) => r.site || r.nom === 'dates_courtes_prevention_pertes'), 'même nombre de requêtes (8 sur ce banc réduit), toutes filtrées par site : aucune table ni lecture de plus');

  // ---- Droits : aucune élévation côté page, la RPC reste l'arbitre
  { const page = lire('NEXUS-Cockpit-v2.html') + lire('nexus-risques-donnees.js');
    ok(!/from\('nexus_risk_signals'\)\s*\.(update|insert|upsert|delete)/.test(page), 'aucune écriture directe sur nexus_risk_signals');
    ok(!/service_role|SUPABASE_SERVICE/.test(page), 'aucune clé de service'); }
  ok(!/\.rpc\('risque_traiter'/.test(lire('NEXUS-Brief-v1.html') + lire('NEXUS-App-v1.html')), 'Pulse et Brief n’appellent pas risque_traiter');

  // ---- Mutants
  const rep = (src, a, b) => { if (!src.includes(a)) throw new Error('motif absent : ' + a); return src.replace(a, b); };
  async function vu(nom, fichier, a, b, test) {
    const tmp = fs.mkdtempSync('/tmp/mut3c-');
    try { fs.readdirSync(__dirname).filter((x) => /^(nexus-.*\.js|NEXUS-Cockpit-v2\.html)$/.test(x)).forEach((x) => fs.copyFileSync(path.join(__dirname, x), path.join(tmp, x))); fs.writeFileSync(path.join(tmp, fichier), rep(lire(fichier, tmp), a, b));
      let r; try { r = !(await test(tmp)); } catch (e) { r = true; } ok(r === true, 'mutant « ' + nom + ' » : détecté'); } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  }
  const scenario = async (d, o) => { const B = boite(d, Object.assign({ signaux: [S('sig-1')] }, o || {})); B.clicGeste('sig-1', 'prendre_en_charge'); return B; };
  const CK = 'NEXUS-Cockpit-v2.html', RD = 'nexus-risques-donnees.js';
  await vu('écriture dès le clic sur le geste', CK, "gesteEnCours = { signal, action, origine };", "gesteEnCours = { signal, action, origine }; NexusRisquesDonnees.traiterSignal(nexusClient, SITE_ACTUEL, signal, action, 'auto');", async (d) => (await scenario(d)).appelsRpc.length === 0);
  await vu('motif facultatif (bouton jamais désactivé)', CK, "document.getElementById('gesteConfirmer').disabled = true;\n      document.getElementById('gesteFond')", "document.getElementById('gesteConfirmer').disabled = false;\n      document.getElementById('gesteFond')", async (d) => (await scenario(d)).el('gesteConfirmer').disabled === true);
  await vu('motif vide accepté à la confirmation', CK, "if (!motif) return;                                              // motif obligatoire", '', async (d) => { const B = await scenario(d); B.clic(B.el('gesteConfirmer')); await attendre(); await attendre(); return B.appelsRpc.length === 0 && B.el('gesteStatut').textContent === ''; });
  await vu('motif non nettoyé : espaces acceptés par la page', RD, "if (!motif || !String(motif).trim()) return refus('22023', 'Le motif est obligatoire.');", '', async (d) => { const { client, appelsRpc } = monClient({}); const g = vm.createContext({ console: { error() {} }, Promise, String }); g.window = g; vm.runInContext(lire(RD, d), g); await g.NexusRisquesDonnees.traiterSignal(client, SITE, sig, 'prendre_en_charge', '   '); return appelsRpc.length === 0; });
  await vu('mauvaise action transmise', RD, "p_action: action,", "p_action: 'resoudre',", async (d) => { const { client, appelsRpc } = monClient({}); const g = vm.createContext({ console: { error() {} }, Promise, String }); g.window = g; vm.runInContext(lire(RD, d), g); await g.NexusRisquesDonnees.traiterSignal(client, SITE, sig, 'prendre_en_charge', 'x'); return appelsRpc[0].args.p_action === 'prendre_en_charge'; });
  await vu('mauvais identifiant transmis', RD, "p_id: signal.id,", "p_id: siteId,", async (d) => { const { client, appelsRpc } = monClient({}); const g = vm.createContext({ console: { error() {} }, Promise, String }); g.window = g; vm.runInContext(lire(RD, d), g); await g.NexusRisquesDonnees.traiterSignal(client, SITE, sig, 'prendre_en_charge', 'x'); return appelsRpc[0].args.p_id === 'sig-1'; });
  await vu('signal d’un autre site envoyé quand même', RD, "if (signal.site_id && signal.site_id !== siteId) return refus('42501', 'Ce signal n\\u2019appartient pas à ce site.');", '', async (d) => { const { client, appelsRpc } = monClient({}); const g = vm.createContext({ console: { error() {} }, Promise, String }); g.window = g; vm.runInContext(lire(RD, d), g); await g.NexusRisquesDonnees.traiterSignal(client, SITE, S('x', { site_id: 'site-autre' }), 'prendre_en_charge', 'x'); return appelsRpc.length === 0; });
  await vu('action inconnue acceptée', RD, "if (ACTIONS_GESTE.indexOf(action) === -1) return refus('22023', 'Action inconnue.');", '', async (d) => { const { client, appelsRpc } = monClient({}); const g = vm.createContext({ console: { error() {} }, Promise, String }); g.window = g; vm.runInContext(lire(RD, d), g); await g.NexusRisquesDonnees.traiterSignal(client, SITE, sig, 'supprimer', 'x'); return appelsRpc.length === 0; });
  await vu('échec sans message nommé', CK, "st.textContent = 'Échec : ' + ((refus && refus.message) || 'le geste n\\u2019a pas été enregistré') + '.';", "st.textContent = '';", async (d) => { const B = boite(d, { signaux: [S('sig-1')], rpcTraiter: async () => ({ data: null, error: { code: '55000', message: 'fermeture non prouvée' } }) }); B.clicGeste('sig-1', 'prendre_en_charge'); B.taper('x'); B.clic(B.el('gesteConfirmer')); await attendre(); await attendre(); return /fermeture non prouvée/.test(B.el('gesteStatut').textContent); });
  await vu('échec : la boîte se ferme comme un succès', CK, "        gesteOccupe = false; btn.disabled = !document.getElementById('gesteMotif').value.trim(); return;", "        fermerGeste(); return;", async (d) => { const B = boite(d, { signaux: [S('sig-1')], rpcTraiter: async () => ({ data: null, error: { code: '55000', message: 'x' } }) }); B.clicGeste('sig-1', 'prendre_en_charge'); B.taper('x'); B.clic(B.el('gesteConfirmer')); await attendre(); await attendre(); return B.el('gesteDialogue').hidden === false; });
  await vu('double clic : plusieurs écritures', CK, "if (!gesteEnCours || gesteOccupe) return;                       // double clic : une seule écriture", "if (!gesteEnCours) return;", async (d) => { const B = boite(d, { signaux: [S('sig-1')], rpcTraiter: () => new Promise(() => {}) }); B.clicGeste('sig-1', 'prendre_en_charge'); B.taper('x'); B.clic(B.el('gesteConfirmer')); await attendre(); B.clic(B.el('gesteConfirmer')); await attendre(); return B.appelsRpc.length === 1; });
  await vu('pas de relecture après succès (écriture optimiste)', CK, "PLANS_ACTION = await construirePlansAction();                    // relecture", "// relecture", async (d) => { const B = boite(d, { signaux: [S('sig-1')] }); B.clicGeste('sig-1', 'prendre_en_charge'); B.taper('x'); B.clic(B.el('gesteConfirmer')); await attendre(); await attendre(); return B.releves.relectures === 1; });
  await vu('le focus ne revient pas au bouton', CK, "if (origine && origine.isConnected) origine.focus();", '', async (d) => { const B = boite(d, { signaux: [S('sig-1')] }); const bt = { isConnected: true, dataset: { signalId: 'sig-1', action: 'prendre_en_charge' }, focus() { B.doc.actif = this; } }; B.clic({ id: '', closest: (s) => (s === '.signal-geste' ? bt : null) }); B.clic(B.el('gesteAnnuler')); return B.doc.actif === bt; });
  await vu('Échap sans effet', CK, "if (e.key === 'Escape') { e.preventDefault(); fermerGeste(); return; }", '', async (d) => { const B = await scenario(d); B.touche('Escape'); return B.el('gesteDialogue').hidden === true; });
  await vu('focus non piégé', CK, "if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }", '', async (d) => { const B = await scenario(d); B.taper('x'); B.doc.actif = B.el('gesteConfirmer'); return B.touche('Tab').prevented === true; });
  await vu('« Résoudre » proposé hors FDJ', CK, "${s.domaine === 'fdj' ? b('resoudre', 'Résoudre') : ''}", "${b('resoudre', 'Résoudre')}", async (d) => !/resoudre/.test(boite(d, {}).gestes(S('a'))));
  await vu('boutons sur un signal déjà résolu', CK, "if (et && et.code === 'resolu') return '';", '', async (d) => boite(d, {}).gestes(S('e', { statut: 'resolu', resolu_le: AUJ_MATIN })) === '');
  await vu('borne serveur retirée', CK, "{ surveilleOuResoluDepuis: new Date(Date.parse(jourSignaux + 'T00:00:00Z') - 86400000).toISOString(), signalerErreur: true }", "{ signalerErreur: true }", async (d) => { const o = await ouvrir(d, { signaux: resolusGeste, rappels: [], decisions: [] }); return o.journal.find((r) => r.nom === 'nexus_risk_signals').appels.some((a) => /^or:statut\.eq\.surveille,resolu_le\.gte\./.test(a)); });
  await vu('borne serveur : veille mal calculée (jour même)', CK, "Date.parse(jourSignaux + 'T00:00:00Z') - 86400000", "Date.parse(jourSignaux + 'T00:00:00Z')", async (d) => { const o = await ouvrir(d, { signaux: resolusGeste, rappels: [], decisions: [] }); return o.journal.find((r) => r.nom === 'nexus_risk_signals').appels.includes('or:statut.eq.surveille,resolu_le.gte.2026-12-13T00:00:00.000Z'); });
  await vu('la donnée ignore la borne', RD, "else if (f.surveilleOuResoluDepuis) requete = requete.or('statut.eq.surveille,resolu_le.gte.' + f.surveilleOuResoluDepuis);", '', async (d) => { const g = vm.createContext({ console: { error() {} }, Promise, String, Array }); g.window = g; vm.runInContext(lire(RD, d), g); const { client } = monClient({ signaux: resolusGeste }); const l = await g.NexusRisquesDonnees.chargerSignauxSite(client, SITE, { surveilleOuResoluDepuis: '2026-12-13T00:00:00.000Z' }); return !l.some((s) => s.id === 'r-3j'); });
  await vu('borne : les « surveille » perdus', RD, "'statut.eq.surveille,resolu_le.gte.'", "'resolu_le.gte.'", async (d) => { const g = vm.createContext({ console: { error() {} }, Promise, String, Array }); g.window = g; vm.runInContext(lire(RD, d), g); const { client } = monClient({ signaux: resolusGeste }); const l = await g.NexusRisquesDonnees.chargerSignauxSite(client, SITE, { surveilleOuResoluDepuis: '2026-12-13T00:00:00.000Z' }); return l.some((s) => s.id === 'surv-ancien'); });
  await vu('sans jour de station : tout relu', CK, "{ statut: 'surveille', signalerErreur: true }", "{ signalerErreur: true }", async (d) => { const o = await ouvrir(d, { signaux: resolusGeste, rappels: [], decisions: [], jour: null }); return o.journal.find((r) => r.nom === 'nexus_risk_signals').appels.includes('eq:statut'); });
  console.log('\n' + n + ' épreuves, tout est vert.');
})().catch((e) => { console.error(e); process.exitCode = 1; });
