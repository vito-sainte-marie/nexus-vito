// Lot B3-1 : ÉPREUVES CIBLES du lot B3 (fiche docs/conception/cockpit/refonte-ux/fiche-realisation-b3.md, section 5 ; arbitrage 409#issuecomment-7735793845).
// Elles décrivent le comportement APRÈS B3 (D1 comptage, D2 domaines sans délai, D3 caisse) et sont écrites pour ÉCHOUER sur le code de production d'aujourd'hui.
// Elles s'exécutent sur le VRAI code de production (moteur de risques, module de données, classement, normaliseurs, sources de la page), jamais sur une copie.
//
//   B3_CIBLE=1 node outils/recette/cockpit-banc/cible-b3.js     → mode CIBLE : sort en code 1 tant qu'une épreuve cible est rouge (c'est le mode du lot B3-2)
//   node outils/recette/cockpit-banc/cible-b3.js                → affiche seulement l'état de chaque épreuve, sort en 0
//
// Le test de la suite (test_cockpit_b3_1_jeux_banc_20261215.js) ne lance PAS le mode cible : il vérifie que les jeux sont bien formés et que chaque épreuve
// a bien l'état déclaré aujourd'hui (rouge ou vert). Quand B3-2 sera livré, ce sont ces états déclarés qu'il faudra faire passer au vert, délibérément.
'use strict';
const fs = require('fs'), path = require('path');
const RACINE = path.join(__dirname, '..', '..', '..');
const lire = (f) => fs.readFileSync(path.join(RACINE, f), 'utf8');
const sansComm = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
const DateReelle = Date;

function installer() {
  global.window = global;
  ['nexus-ecarts-moteur.js', 'nexus-risques-moteur.js', 'nexus-risques-donnees.js', 'nexus-etats-conseiller.js', 'nexus-conseiller-classement.js', 'nexus-conseiller.js', 'nexus-conseiller-cycle.js']
    .forEach((f) => { try { require(path.join(RACINE, f)); } catch (e) { throw new Error('chargement de ' + f + ' : ' + e.message); } });
  global.nexusDecalerJour = (jour, n) => new DateReelle(Date.parse(jour + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
}
function jourDe(t, fuseau) { return new Intl.DateTimeFormat('en-CA', { timeZone: fuseau, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new DateReelle(t)); }
// Horloge figée : `new Date()` et `Date.now()` rendent `t` ; le jour de la station est celui du fuseau du banc.
function figer(t, fuseau) {
  class Figee extends DateReelle { constructor(...a) { if (a.length) super(...a); else super(t); } static now() { return t; } }
  global.Date = Figee;
  global.nexusAujourdhuiStation = async (site, instant) => jourDe(instant != null ? new DateReelle(instant).getTime() : t, fuseau);
  global.nexusFuseauSite = async () => fuseau;
}
function liberer() { global.Date = DateReelle; delete global.nexusAujourdhuiStation; delete global.nexusFuseauSite; }

// Client Supabase minimal : mêmes filtres que le banc de recette (eq, neq, gte, lte, or sur eq/gte/lte), lecture seule.
function client(tables) {
  const cmp = { eq: (x, v) => x === undefined ? true : String(x) === String(v), neq: (x, v) => String(x) !== String(v), gte: (x, v) => x != null && x >= v, lte: (x, v) => x != null && x <= v };
  return { from(nom) {
    const f = [], ors = [], q = {};
    q.select = () => q;
    ['eq', 'neq', 'gte', 'lte'].forEach((op) => { q[op] = (c, v) => { f.push([c, op, v]); return q; }; });
    q.or = (t) => { ors.push(String(t).split(',').map((p) => { const m = /^(\w+)\.(eq|neq|gte|lte)\.(.*)$/.exec(p); return m ? [m[1], m[2], m[3]] : null; }).filter(Boolean)); return q; };
    q.order = () => q;
    q.then = (res, rej) => Promise.resolve((tables[nom] || []).filter((l) => f.every(([c, op, v]) => cmp[op](l[c], v)) && ors.every((g) => g.some(([c, op, v]) => cmp[op](l[c], v)))))
      .then((data) => ({ data: data.map((x) => JSON.parse(JSON.stringify(x))), error: null })).then(res, rej);
    return q;
  } };
}

// Ce que la page fait aujourd'hui des signaux : la même requête (NEXUS-Cockpit-v2.html) puis son propre filtre, lu dans le source de la page.
const PAGE = lire('NEXUS-Cockpit-v2.html');
function filtrePage() {
  const m = /RISQUES_QUALIFIES_SITE = tousSignaux\.filter\((s => [^;]*?)\);/.exec(PAGE);
  if (!m) throw new Error('format inattendu : la ligne RISQUES_QUALIFIES_SITE de NEXUS-Cockpit-v2.html a changé, l’épreuve doit être relue');
  return new Function('return ' + m[1])();
}
async function signauxDuCockpit(jeu, t) {
  const R = global.NexusRisquesDonnees, jour = jourDe(t, jeu.b3.fuseau);
  figer(t, jeu.b3.fuseau);
  try {
    const filtres = { surveilleOuResoluDepuis: new DateReelle(Date.parse(jour + 'T00:00:00Z') - 86400000).toISOString(), signalerErreur: true };
    const lus = await R.chargerSignauxSite(client(jeu.tables), jeu.site, filtres);
    return { jour, lus, retenus: lus.filter(filtrePage()) };
  } finally { liberer(); }
}
const GRAVE = (s) => /^[AB]$/.test(s.niveau_confiance) && (s.niveau === 'anomalie' || s.niveau === 'risque_avere');
// ORACLE de la règle cible, calculé sur la lecture du moteur (s.lecture) et nulle part ailleurs : aucun calcul de jours, aucun seuil propre.
function oracle(s) {
  const ancien = !!(s.lecture && s.lecture.nonActualise);
  if (GRAVE(s)) return { palier: 'P1', mention: ancien, arecontroler: false, compte: true };
  if (ancien) return { palier: 'P4', mention: false, arecontroler: true, compte: false };
  return /^[AB]$/.test(s.niveau_confiance) ? { palier: 'P2', mention: false, arecontroler: false, compte: true } : { palier: 'P4', mention: false, arecontroler: false, compte: false };
}
const ligneCible = (c) => c ? (c.palier + (c.mention ? ' + « Mesure ancienne, à recontrôler »' : '') + (c.arecontroler ? ' + « À recontrôler »' : '') + (c.compte ? ', compté' : ', hors total')) : 'absent';
const id = (s) => String(s.id).replace('signal-b3-', '');

async function executer(D) {
  installer();
  const C = global.NexusClassement, N = global.NexusConseiller, R = global.NexusRisques;
  const T = D.MAINTENANT_B3, jeux = {};
  D.NOMS_B3.forEach((n) => { jeux[n] = D.construire(n, T); });
  const res = [];
  const ep = (idE, regle, titre, ok, message) => res.push({ id: idE, regle, titre, ok: !!ok, message: ok ? '' : message });
  const sources = { classement: sansComm(lire('nexus-conseiller-classement.js')), page: sansComm(PAGE), donnees: sansComm(lire('nexus-risques-donnees.js')) };

  // Paliers rendus par le code de production pour les signaux retenus par la page.
  async function paliers(nom) {
    const j = jeux[nom], { jour, retenus, lus } = await signauxDuCockpit(j, j.b3.maintenant);
    return { jour, lus, retenus, p: Object.fromEntries(retenus.map((s) => [id(s), C.classerSignal(s, jour).palier])) };
  }
  const ecarts = (liste, rendu, cible) => liste.filter((s) => !rendu[id(s)] || rendu[id(s)] !== cible(s)).map((s) => id(s) + ' : ' + (rendu[id(s)] || 'ABSENT') + ' au lieu de ' + cible(s));

  // B3-01 garde D1 : un grave non résolu ancien de moins de 30 jours est déjà une urgence (ne doit pas régresser)
  { const { p } = await paliers('b3-graves-3j'), j = jeux['b3-graves-3j'];
    const mal = Object.entries(p).filter(([, v]) => v !== 'P1').map(([k, v]) => k + ' : ' + v);
    ep('B3-01', 'D1', 'graves de 2 à 10 jours : toujours en Urgences (garde de non-régression)', mal.length === 0 && Object.keys(p).length === j.b3.cibles.urgences, 'hors Urgences : ' + mal.join(' ; ')); }

  // B3-02 libellés exacts présents dans le code de production
  { const tout = sources.classement + sources.page;
    ep('B3-02', 'D1', 'les libellés exacts « Mesure ancienne, à recontrôler » (grave) et « À recontrôler » (non grave) existent dans le code de production',
      tout.includes('Mesure ancienne, à recontrôler') && /À recontrôler/.test(tout), 'aucun des deux libellés n’est présent dans nexus-conseiller-classement.js ni dans NEXUS-Cockpit-v2.html (aucune mention d’ancienneté ne peut donc s’afficher)'); }

  // B3-03 graves au-delà de 3 et de 45 jours, quel que soit l'âge : Urgences
  { const { p, retenus } = await paliers('b3-graves-45j'); const j = jeux['b3-graves-45j'];
    const mal = ecarts(retenus, p, () => 'P1').concat(retenus.length < 5 ? ['seulement ' + retenus.length + ' signal(aux) sur 5 lus'] : []);
    ep('B3-03', 'D1', 'marge à 44 et 46 jours, inventaire à 13, 15 et 40 jours : tous en Urgences, quel que soit l’âge', mal.length === 0, mal.join(' ; ')); }

  // B3-04 non graves anciens : Suivre ; à jour : Agir (A, B) ou Suivre (C, D)
  { const nom = 'b3-non-graves-anciens', { p, retenus } = await paliers(nom);
    const mal = ecarts(retenus, p, (s) => oracle(s).palier);
    ep('B3-04', 'D1', 'non graves : anciens en Suivre « À recontrôler », à jour en Agir (A, B) ou en Suivre (C, D)', mal.length === 0, mal.join(' ; ')); }

  // B3-05 total des priorités : grave non résolu compté, non grave ancien exclu
  { const nom = 'b3-non-graves-anciens', { p } = await paliers(nom), j = jeux[nom];
    const total = Object.values(p).filter((v) => v === 'P1' || v === 'P2').length;
    ep('B3-05', 'D1', 'total des priorités : un non grave ancien n’y est pas compté', total === j.b3.cibles.total, 'total calculé par le code actuel : ' + total + ', attendu : ' + j.b3.cibles.total + ' (le signal à 10 jours reste en Agir)'); }

  // B3-06 compteurs égaux à la lecture du moteur (oracle indépendant)
  { const nom = 'b3-compteurs-egaux', { p, retenus } = await paliers(nom), j = jeux[nom];
    const orac = { urgences: retenus.filter((s) => oracle(s).palier === 'P1').length, interventions: retenus.filter((s) => oracle(s).palier === 'P2').length, suivre: retenus.filter((s) => oracle(s).palier === 'P4').length };
    const reel = { urgences: Object.values(p).filter((v) => v === 'P1').length, interventions: Object.values(p).filter((v) => v === 'P2').length, suivre: Object.values(p).filter((v) => v === 'P4').length };
    const cibleOk = orac.urgences === j.b3.cibles.urgences && orac.interventions === j.b3.cibles.interventions && orac.suivre === j.b3.cibles.suivre;
    if (!cibleOk) throw new Error('le jeu ' + nom + ' et l’oracle divergent : ' + JSON.stringify(orac) + ' / ' + JSON.stringify(j.b3.cibles));
    ep('B3-06', 'D1', 'compteurs de la page égaux à la lecture du moteur (urgences, interventions, Suivre)', JSON.stringify(reel) === JSON.stringify(orac), 'page actuelle ' + JSON.stringify(reel) + ' ; lecture du moteur ' + JSON.stringify(orac)); }

  // B3-07, B3-08 gardes : recontrôle
  { const a = jeux['b3-recontrole-avant'].tables.nexus_risk_signals.find((s) => s.site_id === D.SITE), b = jeux['b3-recontrole-apres'].tables.nexus_risk_signals.find((s) => s.site_id === D.SITE);
    ep('B3-07', 'D1', 'recontrôle : première observation et historique conservés (le jeu le décrit ; la migration du serveur ne réécrit jamais premiere_detection_le)',
      a.premiere_detection_le === b.premiere_detection_le && b.historique_transitions.length >= a.historique_transitions.length && !/^\s+premiere_detection_le\s*=/m.test(lire('supabase/migrations/20261204150000_risques_lot_d_etats_et_delais.sql')),
      'première observation ou historique non conservés');
    const avant = (await signauxDuCockpit(jeux['b3-recontrole-avant'], jeux['b3-recontrole-avant'].b3.maintenant)).lus[0], apres = (await signauxDuCockpit(jeux['b3-recontrole-apres'], jeux['b3-recontrole-apres'].b3.maintenant)).lus[0];
    ep('B3-08', 'D3', 'validité actuelle distincte du fait historique : avant recontrôle la mesure est ancienne, après elle est à jour, la première observation est la même',
      avant.lecture.nonActualise === true && apres.lecture.nonActualise === false && avant.premiere_detection_le === apres.premiere_detection_le, 'avant ' + avant.lecture.nonActualise + ', après ' + apres.lecture.nonActualise); }

  // B3-09 et B3-10 : domaines sans délai
  { const nom = 'b3-domaines-sans-delai', { retenus, p, lus } = await paliers(nom);
    ep('B3-09', 'D2', 'domaines sans délai (équipe, stock) : aucun délai artificiel, jamais une mesure dite ancienne',
      R.delaiSansMesureJours('equipe', {}) === null && R.delaiSansMesureJours('stock', {}) === null && lus.every((s) => s.lecture.nonActualise === false), 'un délai ou un état « ancien » existe pour équipe ou stock');
    const grave = retenus.find((s) => id(s) === 'eq40');
    ep('B3-10', 'D2', 'un grave de domaine sans délai (équipe, 40 jours) reste en Urgences, sans mention d’ancienneté', !!grave && p.eq40 === 'P1', 'équipe grave à 40 jours : ' + (p.eq40 || 'ABSENT') + ' au lieu de P1'); }

  // B3-11 à B3-13 : caisse (D3)
  { const nom = 'b3-caisse-ancienne', j = jeux[nom], plans = j.tables.v_caisse_ecart_a_traiter.filter((r) => r.site === D.SITE).map((r) => ({ r, c: N.normaliserCaissePersonne(r) }));
    const rendu = {}; plans.forEach(({ r, c }) => { rendu[r.audit_id.replace('audit-b3-', '')] = C.classerPlan(c, j.b3.jourStation).palier; });
    const mal = plans.filter(({ r }) => rendu[r.audit_id.replace('audit-b3-', '')] !== r.cible.palier).map(({ r }) => r.audit_id.replace('audit-b3-', '') + ' (écart de ' + jourMoinsTxt(r.date, j.b3.jourStation) + ' jours) : ' + rendu[r.audit_id.replace('audit-b3-', '')] + ' au lieu de ' + r.cible.palier);
    ep('B3-11', 'D3', 'écarts de caisse : critique ancien reste en Urgences, non critique de plus de 3 jours passe en Suivre « À recontrôler » (délai canonique du moteur)', mal.length === 0, mal.join(' ; '));
    ep('B3-12', 'D3', 'le fait historique (date de l’écart) est porté par le candidat (audit_date), distinct de la validité actuelle', plans.every(({ r, c }) => c.audit_date === r.date), 'le candidat caisse ne porte pas audit_date (champ absent : ' + plans.filter(({ c }) => c.audit_date === undefined).length + ' sur ' + plans.length + ')');
    ep('B3-13', 'D3', 'la règle concurrente de Cockpit (30 jours de fraîcheur d’un signal) est supprimée', !/FRAICHEUR_JOURS\s*=\s*30/.test(sources.classement) && !/signalFrais/.test(sources.classement), 'nexus-conseiller-classement.js porte encore FRAICHEUR_JOURS = 30 et signalFrais'); }

  // B3-14 source canonique : le classement ou la page lit s.lecture
  ep('B3-14', 'D1', 'source canonique : Cockpit lit la qualification du moteur (s.lecture.nonActualise) et ne calcule aucune ancienneté de signal',
    /lecture\.(nonActualise|statut)/.test(sources.classement + sources.page) && !/ageJours\([^)]*derniere_detection_le/.test(sources.classement), 'ni le classement ni la page ne lisent s.lecture ; le classement calcule lui-même l’âge de la dernière détection');

  // B3-15 jour de la station aux dates frontières
  { const j = jeux['b3-frontieres-station'], { lus } = await signauxDuCockpit(j, j.b3.maintenant);
    const par = Object.fromEntries(lus.map((s) => [id(s), s.lecture.nonActualise])), mal = [];
    [['fa', true], ['fb', true], ['fc', false]].forEach(([k, v]) => { if (par[k] !== v) mal.push(k + ' : nonActualise ' + par[k] + ' au lieu de ' + v); });
    ep('B3-15', 'D3', 'jour de la station (America/Martinique) et non instant du navigateur, aux dates frontières (00 h 30 locale)', mal.length === 0, mal.join(' ; ')); }

  // B3-16 et B3-17 : statut expiré et aucune disparition
  { const j = jeux['b3-expire'], { lus, retenus } = await signauxDuCockpit(j, j.b3.maintenant);
    ep('B3-16', 'D1', 'un signal grave au statut « expire » (sans écrivain) est lu et retenu : il ne disparaît pas', lus.some((s) => s.statut === 'expire') && retenus.some((s) => s.statut === 'expire'), 'lu par la requête : ' + lus.filter((s) => s.statut === 'expire').length + ', retenu par la page : ' + retenus.filter((s) => s.statut === 'expire').length + ' (la requête et le filtre de la page ne gardent que « surveille »)');
    const k = jeux['b3-aucune-disparition'], r = await signauxDuCockpit(k, k.b3.maintenant);
    const attendus = k.tables.nexus_risk_signals.filter((s) => s.site_id === D.SITE && s.statut !== 'resolu').map(id), vus = r.retenus.map(id);
    const manquants = attendus.filter((x) => vus.indexOf(x) < 0);
    ep('B3-17', 'D1', 'aucune disparition automatique : chaque problème non résolu (ancien, sans date, sans mesure, expiré) reste visible ; seul le résolu sort', manquants.length === 0 && vus.indexOf('res') < 0, 'disparus : ' + manquants.join(', ')); }

  // B3-18 clôture et délais inchangés
  { const D4 = R.DELAIS_SANS_MESURE_JOURS;
    ep('B3-18', 'D3', 'règles de clôture et délais du moteur inchangés (caisse 3, FDJ 3, carburant 3, marge 45, inventaire 14 ; 10 conformes caisse et FDJ, 2 ailleurs)',
      D4.caisse === 3 && D4.fdj === 3 && D4.carburant === 3 && D4.marge === 45 && R.delaiSansMesureJours('inventaire', {}) === 14 && R.SEUIL_CONFORMES_CONSECUTIFS === 10 && R.seuilMesuresConsecutives('caisse') === 10 && R.seuilMesuresConsecutives('fdj') === 10 && R.seuilMesuresConsecutives('inventaire') === 2 && R.seuilMesuresConsecutives('carburant') === 2 && R.seuilMesuresConsecutives('marge') === 2, 'une règle de clôture ou un délai a changé'); }

  // B3-19 gestes et droits inchangés
  { const geste = /s\.domaine === 'fdj' \? b\('resoudre'/.test(sources.page), ecritures = /from\('nexus_risk_signals'\)[^;]{0,200}\.(insert|update|upsert|delete)\(/.test(sources.page + sources.classement), garde = /nexusRequireGestion\(/.test(sources.page);
    ep('B3-19', 'D3', 'gestes et droits inchangés : « Résoudre » seulement pour la FDJ, aucune écriture directe sur les signaux, garde gérant / manager conservée', geste && !ecritures && garde, 'geste FDJ ' + geste + ', écriture directe ' + ecritures + ', garde ' + garde); }

  // B3-20 un événement (un audit) est compté une fois ; B3-21 dédoublonnage plan / signal : en attente
  { const j = jeux['b3-caisse-piste'], ids = j.tables.v_caisse_ecart_a_traiter.filter((r) => r.site === D.SITE).map((r) => r.audit_id);
    ep('B3-20', 'D1', 'caisse et piste : un même audit n’est jamais deux lignes (un audit = un plan, côté piste ou côté boutique)', new Set(ids).size === ids.length, 'audit en double');
    res.push({ id: 'B3-21', regle: 'D5', titre: 'plan d’audit et signal du même quart : un seul compte', ok: null, message: j.b3.enAttente }); }
  return res;
}
function jourMoinsTxt(date, jour) { return Math.round((Date.parse(jour + 'T00:00:00Z') - Date.parse(date + 'T00:00:00Z')) / 86400000); }

module.exports = { executer, oracle };
if (require.main === module) {
  const D = require('./donnees.js');
  executer(D).then((res) => {
    let rouges = 0;
    res.forEach((e) => { const t = e.ok === null ? 'EN ATTENTE' : e.ok ? 'vert' : 'ROUGE'; if (e.ok === false) rouges++; console.log(t.padEnd(10) + e.id + ' [' + e.regle + '] ' + e.titre + (e.message ? '\n           → ' + e.message : '')); });
    console.log('\n' + res.length + ' épreuves, ' + rouges + ' rouge(s).');
    if (process.env.B3_CIBLE === '1' && rouges) process.exitCode = 1;
  }).catch((e) => { console.error(e && e.stack || e); process.exitCode = 2; });
}
