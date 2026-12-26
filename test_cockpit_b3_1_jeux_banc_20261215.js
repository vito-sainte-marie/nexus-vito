// Lot B3-1 (request-40) : jeux du banc de recette et épreuves CIBLES du lot B3, ROUGES D'ABORD (fiche #615, section 5 ; arbitrage 409#issuecomment-7735793845).
// Aucun code de production n'est modifié. Ce test passe en CI en prouvant TROIS choses, sans rougir la suite :
//   1. les 13 jeux b3-* sont bien formés (fictifs, site isolé, cibles écrites à la main recoupées par un oracle indépendant) et les onze jeux d'origine n'ont pas bougé (empreinte) ;
//   2. chaque épreuve cible (outils/recette/cockpit-banc/cible-b3.js) a EXACTEMENT l'état déclaré ci-dessous contre le code de production actuel : les rouges sont rouges, les gardes sont vertes.
//      Le message d'échec de chaque rouge est imprimé ici : c'est la démonstration que l'épreuve échoue sur le code d'aujourd'hui ;
//   3. les épreuves ne sont pas impossibles : appliquées à une copie corrigée EN MÉMOIRE du classement (jamais écrite), celles qui ne dépendent que du classement passent au vert.
// Mode CIBLE (celui du lot B3-2) : B3_CIBLE=1 node test_cockpit_b3_1_jeux_banc_20261215.js  → les épreuves cibles doivent TOUTES être vertes, sinon code 1 (c'est le but du lot B3-2).
// Quand B3-2 sera livré, il fera passer les états déclarés de ROUGE à VERT, délibérément ; sans cela ce test rougit.
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const BANC = path.join(__dirname, 'outils', 'recette', 'cockpit-banc');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const D = require(path.join(BANC, 'donnees.js'));
const CIBLE = require(path.join(BANC, 'cible-b3.js'));

// État déclaré de chaque épreuve contre le code de production D'AUJOURD'HUI (avant B3-2).
const ETAT_DECLARE = {
  'B3-01': 'vert', 'B3-02': 'rouge', 'B3-03': 'rouge', 'B3-04': 'rouge', 'B3-05': 'rouge', 'B3-06': 'rouge', 'B3-07': 'vert', 'B3-08': 'vert', 'B3-09': 'vert', 'B3-10': 'rouge',
  'B3-11': 'rouge', 'B3-12': 'rouge', 'B3-13': 'rouge', 'B3-14': 'rouge', 'B3-15': 'rouge', 'B3-16': 'rouge', 'B3-17': 'rouge', 'B3-18': 'vert', 'B3-19': 'vert', 'B3-20': 'vert', 'B3-21': 'attente',
};
const etatDe = (e) => (e.ok === null ? 'attente' : e.ok ? 'vert' : 'rouge');
const JOUR = 86400000;

(async () => {
  // ---- 1. Jeux bien formés
  const MAINT = Date.UTC(2026, 11, 15, 12, 0, 0);
  const golden = '6f7a1e8b0344167c44d632ef6fecfc2fde345f18d0289a3855ccc5dfc11ed7be';
  ok(D.NOMS.length === 11 && crypto.createHash('sha256').update(JSON.stringify(D.NOMS.map((x) => D.construire(x, MAINT)))).digest('hex') === golden, 'les onze jeux d’origine sont identiques à ceux du banc #611 (empreinte de leurs données)');
  const attendus = Object.fromEntries(D.NOMS.map((x) => [x, D.construire(x, MAINT).urgencesAttendues]));
  ok(attendus['donnees-anciennes'] === 2 && attendus.cinq === 5 && attendus.zero === 0, 'l’attendu du jeu « donnees-anciennes » reste celui d’AUJOURD’HUI (2 urgences) ; l’attendu cible (5) est dans l’épreuve cible');
  ok(D.NOMS_B3.length === 13 && new Set(D.NOMS_B3).size === 13 && D.NOMS_B3.every((x) => D.NOMS.indexOf(x) < 0 && /^b3-/.test(x)), 'treize jeux b3-*, distincts des onze d’origine : 5.1 à 5.10, domaines sans délai (D2), frontières du jour de la station, recontrôle avant et après');
  const jeux = Object.fromEntries(D.NOMS_B3.map((x) => [x, D.construire(x, D.MAINTENANT_B3)]));
  const brut = JSON.stringify(Object.values(jeux));
  ok(!/supabase|eyJ|sb_publishable|sb_secret|service_role|@[a-z0-9-]+\.[a-z]{2,}|\bhttps?:\/\//i.test(brut), 'aucun jeu b3 ne contient d’adresse, de clé, de courriel ni de domaine');
  ok(Object.values(jeux).every((j) => j.site === D.SITE && j.tables.v_caisse_ecart_a_traiter.some((r) => r.site === D.AUTRE_SITE) && j.tables.rappels.some((r) => r.site === D.AUTRE_SITE) && j.tables.nexus_risk_signals.some((r) => r.site_id === D.AUTRE_SITE)), 'chaque jeu b3 glisse des lignes d’un AUTRE site (caisse, rappels, signaux)');
  ok(Object.values(jeux).every((j) => j.tables.rappels.every((r) => r.site !== D.SITE) && j.tables.sites.every((s) => /Fictive/.test(s.nom_entreprise))), 'jeux b3 : aucun rappel du site (le total ne porte que les signaux et les plans du jeu) ; sites fictifs');
  ok(Object.values(jeux).every((j) => j.tables.nexus_risk_signals.concat(j.tables.v_caisse_ecart_a_traiter).filter((r) => (r.site_id || r.site) === D.SITE).every((r) => r.id ? /^signal-b3-/.test(r.id) : /^audit-b3-/.test(r.audit_id))), 'jeux b3 : tous les identifiants du site sont fictifs (signal-b3-…, audit-b3-…) ; aucun nom de personne ni d’article');

  // Cibles écrites à la main, recoupées par un oracle INDÉPENDANT du code de production : jours de station entre la dernière observation et le jour de la station, délai du moteur.
  const R = (() => { global.window = global; require('../' + path.basename(__dirname) + '/nexus-ecarts-moteur.js'); return require('./nexus-risques-moteur.js') && global.NexusRisques; })();
  const joursStation = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / JOUR);
  let croisees = 0;
  for (const nom of D.NOMS_B3) {
    const j = jeux[nom], jour = j.b3.jourStation;
    for (const s of j.tables.nexus_risk_signals.filter((r) => r.site_id === D.SITE && r.cible)) {
      const delai = R.delaiSansMesureJours(s.domaine, s.preuve);
      const ref = s.domaine === 'marge' && s.preuve.periode_fin ? s.preuve.periode_fin : (s.derniere_detection_le ? D.jourStationDe(Date.parse(s.derniere_detection_le)) : null);
      const ancien = delai == null ? false : (ref == null || joursStation(ref, jour) > delai);
      const grave = /^[AB]$/.test(s.niveau_confiance) && (s.niveau === 'anomalie' || s.niveau === 'risque_avere');
      const att = grave ? { palier: 'P1', mention: ancien, arec: false } : ancien ? { palier: 'P4', mention: false, arec: true } : { palier: /^[AB]$/.test(s.niveau_confiance) ? 'P2' : 'P4', mention: false, arec: false };
      ok(att.palier === s.cible.palier && att.mention === s.cible.mention && att.arec === s.cible.arecontroler, 'cible de ' + nom + ' / ' + s.id.replace('signal-b3-', '') + ' = oracle (jours de station, délai du moteur) : ' + att.palier + (att.mention ? ' + mention' : '') + (att.arec ? ' + À recontrôler' : ''));
      croisees++;
    }
    for (const r of j.tables.v_caisse_ecart_a_traiter.filter((x) => x.site === D.SITE && x.cible)) {
      const age = joursStation(r.date, jour), ancien = age > 3, grave = r.statut === 'critique';
      const att = grave ? { palier: 'P1', mention: ancien, arec: false } : ancien ? { palier: 'P4', mention: false, arec: true } : { palier: 'P2', mention: false, arec: false };
      ok(att.palier === r.cible.palier && att.mention === r.cible.mention && att.arec === r.cible.arecontroler, 'cible de ' + nom + ' / ' + r.audit_id.replace('audit-b3-', '') + ' (écart de ' + age + ' jours, délai canonique 3) = oracle');
    }
    const c = j.b3.cibles;
    ok(c.total === c.urgences + c.interventions && j.urgencesVisees === c.urgences, nom + ' : total des priorités = urgences + interventions (le Suivre n’y est jamais compté)');
  }
  ok(croisees >= 40, croisees + ' signaux cibles recoupés');
  ok(jeux['b3-frontieres-station'].b3.maintenant === D.MAINTENANT_FRONTIERES && jeux['b3-frontieres-station'].b3.jourStation === '2026-12-14' && D.jourStationDe(Date.parse('2026-12-11T03:30:00Z')) === '2026-12-10', 'jeu frontières : à 00 h 30 locale le 14/12, une observation du 11/12 à 03 h 30 UTC est du 10/12 à la station (4 jours de station, mais 3 jours d’horloge) ; une du 11/12 à 05 h 00 UTC est du 11/12 (3 jours)');

  // ---- 2. États déclarés contre le code de production actuel
  const res = await CIBLE.executer(D);
  console.log('\n  Épreuves cibles du lot B3 contre le code de production actuel :');
  res.forEach((e) => console.log('    ' + etatDe(e).toUpperCase().padEnd(8) + e.id + ' [' + e.regle + '] ' + e.titre + (e.message ? '\n             → ' + e.message : '')));
  console.log('');
  if (process.env.B3_CIBLE === '1') {
    const rouges = res.filter((e) => e.ok === false);
    if (rouges.length) { console.error('  MODE CIBLE : ' + rouges.length + ' épreuve(s) rouge(s) : ' + rouges.map((e) => e.id).join(', ')); process.exitCode = 1; throw new Error('épreuves cibles rouges'); }
    ok(true, 'mode cible : toutes les épreuves cibles sont vertes');
  } else {
    ok(res.length === Object.keys(ETAT_DECLARE).length, 'vingt-et-une épreuves cibles (B3-01 à B3-21)');
    res.forEach((e) => ok(etatDe(e) === ETAT_DECLARE[e.id], e.id + ' : état ' + etatDe(e) + ' (déclaré ' + ETAT_DECLARE[e.id] + ')' + (etatDe(e) !== ETAT_DECLARE[e.id] ? ' — le code de production a changé : mettre à jour l’état déclaré en connaissance de cause' : '')));
    const rouges = res.filter((e) => e.ok === false);
    ok(rouges.length === 13 && rouges.every((e) => e.message && e.message.length > 10), '13 épreuves rouges contre le code actuel, chacune avec son message d’échec (imprimés ci-dessus)');

    // ---- 3. Les épreuves ne sont pas impossibles : classement corrigé EN MÉMOIRE
    const src = fs.readFileSync(path.join(__dirname, 'nexus-conseiller-classement.js'), 'utf8');
    const corrige = src.replace('const r = signalGraveAB(s) && signalFrais(s, aujourdhui) ? REGLES_SIGNAL.urgent\n      : (confianceAB(s) && !signalGraveAB(s)) ? REGLES_SIGNAL.agir',
      'const r = signalGraveAB(s) ? REGLES_SIGNAL.urgent\n      : (s.lecture && s.lecture.nonActualise) ? REGLES_SIGNAL.suivre\n      : (confianceAB(s) && !signalGraveAB(s)) ? REGLES_SIGNAL.agir');
    ok(corrige !== src, 'copie corrigée du classement fabriquée en mémoire (rien n’est écrit sur le disque)');
    const reel = global.NexusClassement, m = { exports: {} };
    new Function('module', 'exports', 'globalThis', 'window', corrige.replace(/\}\)\(typeof window !== 'undefined' \? window : globalThis\);/, '})(globalThis);'))(m, m.exports, global, global);
    const apres = await CIBLE.executer(D);
    global.NexusClassement = reel;
    const e = Object.fromEntries(apres.map((x) => [x.id, etatDe(x)]));
    ok(['B3-01', 'B3-03', 'B3-04', 'B3-05', 'B3-06', 'B3-10'].every((k) => e[k] === 'vert'), 'avec le classement corrigé en mémoire, les épreuves de palier et de total (B3-01, 03, 04, 05, 06, 10) passent au vert : elles sont satisfaisables');
    ok(['B3-02', 'B3-12', 'B3-13', 'B3-14', 'B3-15', 'B3-16', 'B3-17'].every((k) => e[k] === 'rouge'), 'et les autres restent rouges : libellés, audit_date, suppression du délai de 30 jours, lecture de s.lecture, jour de la station, statut expiré (elles exigent d’autres changements du lot B3)');
  }
  console.log('\n' + n + ' vérification(s) passée(s).');
})().catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });
