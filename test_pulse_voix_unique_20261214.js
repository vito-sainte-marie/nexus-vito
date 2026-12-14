// Voix unique Pulse/Brief (décision de Guardian du 14/12/2026, voie B) : sur un même jeu de données, chaque secteur dit la même chose dans Pulse et dans le Brief
// (statut du moteur, performance, maîtrise), avec et sans les signaux de risque confirmés. Les deux côtés passent par les mêmes modules.
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }

global.window = global;
['nexus-boussole-moteur.js', 'nexus-carburant-moteur.js', 'nexus-risques-moteur.js', 'nexus-secteurs-catalogue.js', 'nexus-secteurs-moteur.js', 'nexus-pulse-etats.js', 'nexus-lectures-brief.js', 'nexus-pulse-priorites.js']
  .forEach((f) => { require(path.join(__dirname, f)); });
const S = global.NexusSecteursMoteur, E = global.NexusPulseEtats, R = global.NexusRisques, L = global.NexusLecturesBrief;
const APP = lire('NEXUS-App-v1.html'), BRIEF = lire('NEXUS-Brief-v1.html');

const JOUR = '2026-12-14';
const FACTEURS = { evolutionReelle: -0.049, margeReelle: 0.249, cibleMarge: null, dateFinPaire: '2026-11-30',
  margeOfficielle: { etat: 'ok', mois: '2026-11', fin: '2026-11-30', marge: 12000, ca: 48000, couvertureIncomplete: false } };
const SIGNAUX = (k) => Array.from({ length: k }, (_, i) => ({ domaine: 'marge', niveau: 'risque_avere', cle_signal: 'marge:categorie:Categorie ' + (i + 1), impact_mesure_eur: 10 + i, recurrence_count: 3, premiere_detection_le: '2026-11-02' }))
  .concat([{ domaine: 'marge', niveau: 'anomalie', cle_signal: 'marge:categorie:Isolee', impact_mesure_eur: 1, recurrence_count: 1 }, { domaine: 'caisse', niveau: 'signal_faible', cle_signal: 'caisse:quart:2' }]);
const TEMPO = { detailOperations: [], totalJours: 20, statutOperations: 'Sous contrôle', constatLitres: null };
const IDS = ['carburants', 'commerce', 'marge', 'fdj', 'operations'];
const ENTREES = IDS.map((id) => ({ id, label: id, icone: '•', cible: null }));
const COMMUN = { jourStation: JOUR, facteurs: FACTEURS, margePlusResultat: null, constatTempo: TEMPO, controlesVerifyRestants: null, nbCritiquesCaisse: 0, siteId: 'S1', fdjResume: null, carburants: null, finPeriodeMargePlus: null };

// Le côté Pulse est le texte réel de la page : on en extrait construireEtatsDomaines, avec ses vraies entrées.
function pulseDeLaPage(src) {
  const i = src.indexOf('function construireEtatsDomaines('), j = src.indexOf('const echapTexte', i);
  const corps = src.slice(i, j);
  return new Function('NexusSecteursMoteur', 'NexusPulseEtats', 'NexusRisques', 'SEUIL_MIN_POINTAGES_EQUIPE', 'SITE_HOME', 'console', corps + '\nreturn construireEtatsDomaines;')(S, E, R, 30, 'S1', console);
}
const construirePulse = pulseDeLaPage(APP);

function cote(nbSignaux, inv) {
  const bruts = nbSignaux == null ? null : SIGNAUX(nbSignaux);
  const entrees = { alertesInv: inv ? 125 : null, alertesInvCritiques: inv ? 2 : null };
  const pulse = construirePulse(Object.assign({ facteurs: FACTEURS, margePlusResultat: null, constatTempo: TEMPO, controlesVerify: null, domainesRadar: null, statutCarburants: null, siteSecteurs: ENTREES, fdjResume: null, nbCritiquesCaisse: 0, jourStation: JOUR, signauxRisque: bruts }, entrees));
  // Le côté Brief : mêmes modules, entrées du Brief (signaux qualifiés par la fonction partagée).
  const q = bruts ? R.qualifierSignauxPourSecteurs(bruts) : {};
  const brief = S.construireSecteurs(ENTREES, Object.assign({}, COMMUN, { alertesInvOuvertes: entrees.alertesInv, alertesInvCritiquesOuvertes: entrees.alertesInvCritiques }, q));
  return { pulse, brief, lectures: L.construire(brief) };
}

console.log('Voix unique Pulse / Brief (14/12/2026)');
for (const [nom, k] of [['sans signal de risque lu', null], ['avec 0 signal confirmé', 0], ['avec les 22 signaux confirmés', 22]]) {
  const c = cote(k, true);
  ok(!c.pulse.indisponible && c.pulse.etats.length === 6, nom + ' : six états rendus');
  IDS.forEach((id) => {
    const e = c.pulse.etats.find((x) => x.cle === id), b = c.brief.find((x) => x.id === id);
    ok(e.statut === b.statut, nom + ' / ' + id + ' : statut du moteur identique (' + b.statut + ')');
    const anomalies = b.lecture.maitrise.etat === 'mesuree' && (b.lecture.maitrise.anomalies || []).length > 0;
    const perfMesuree = b.lecture.performance.etat === 'mesuree';
    // Jamais « non mesuré » pour ce que le Brief mesure ou confirme.
    ok(!(e.classe === 'non-mesure' && (anomalies || (perfMesuree && b.statut))), nom + ' / ' + id + ' : Pulse ne dit pas « non mesuré » pour une lecture que le Brief mesure');
    if (anomalies) ok(e.libelle === 'Anomalie confirmée' || e.classe === 'corriger' || e.classe === 'attention', nom + ' / ' + id + ' : l\'anomalie confirmée du Brief est dite par Pulse (' + e.libelle + ')');
  });
  // Les trois lectures du Brief : le Brief et la page lisent le même `lecture` (même objet, même module).
  const marge = c.brief.find((x) => x.id === 'marge');
  if (k === 22) {
    ok(c.lectures.maitrise.anomalies.some((a) => a.secteur === 'marge' && a.nombre === 22), nom + ' : le Brief confirme 22 catégories tarifaires sur la Marge (lecture Maîtrise)');
    const synthP = E.synthese(c.pulse.etats).texte, nomsBrief = c.lectures.maitrise.anomalies.map((x) => x.secteur).filter((v, i, t) => t.indexOf(v) === i).map((id) => E.ORDRE.includes(id) ? id.charAt(0).toUpperCase() + id.slice(1) : id);
    ok(c.pulse.etats.find((x) => x.cle === 'marge').libelle === 'Anomalie confirmée' && new RegExp('Anomalie confirmée : ' + nomsBrief.join(' et ') + '\\.').test(synthP) && !/À regarder : [^.]*marge/i.test(synthP), nom + ' : la synthèse dit « Anomalie confirmée : ' + nomsBrief.join(', ') + ' » comme le Brief, jamais sous « À regarder » : ' + synthP);
    const prio = global.NexusPulsePriorites.construirePriorites({ etats: c.pulse.etats, jourStation: JOUR, rappels: [], controlesAValider: 0, missionsRestantes: 0, alertesInv: 0, alertesInvCritiques: 0, nbDecisions: 0, plafondDecisions: 3 });
    ok(prio.lignes.some((l) => /marge : anomalie confirmée\./i.test(l.texte)) && !prio.lignes.some((l) => /marge[^.]*: à regarder\./i.test(l.texte)), nom + ' : « Mes priorités » dit aussi « anomalie confirmée », pas « à regarder »');
  } else {
    ok(marge.lecture.maitrise.etat !== 'mesuree' || (marge.lecture.maitrise.anomalies || []).length === 0, nom + ' : aucune anomalie de Marge sans signal confirmé');
  }
  ok(c.pulse.etats.find((x) => x.cle === 'commerce').libelle === 'Performance mesurée', nom + ' : Commerce dit « Performance mesurée » (−4,9 % mesuré dans le Brief)');
}

// Les entrées de l'accueil sont les mêmes que celles du Brief : alertes inventaire passées au moteur.
const avecInv = cote(22, true), sansInv = cote(22, false);
ok(avecInv.brief.find((x) => x.id === 'operations').lecture.maitrise.etat !== undefined && !!avecInv.pulse.etats.find((x) => x.cle === 'operations'), 'Opérations : même construction des deux côtés avec les alertes inventaire');
IDS.forEach((id) => ok(avecInv.pulse.etats.find((x) => x.cle === id).statut === avecInv.brief.find((x) => x.id === id).statut, 'Opérations/tous : statut égal avec alertes inventaire (' + id + ')'));

// Câblage de la page et du Brief : une seule règle de qualification, une seule lecture de signaux supplémentaire pour l'accueil.
ok(/function qualifierSignauxRisque\(signauxRisqueBruts\) \{ return NexusRisques\.qualifierSignauxPourSecteurs\(signauxRisqueBruts\); \}/.test(BRIEF) && !/signauxRisqueMargeQualifies = signauxRisqueBruts\s*\n\s*\.filter/.test(BRIEF), 'le Brief ne garde plus sa propre copie de la règle : il appelle NexusRisques.qualifierSignauxPourSecteurs');
ok((APP.match(/chargerSignauxSite\(/g) || []).length === 1 && /chargerSignauxSite\(nexusClient, SITE_HOME, \{ statut: 'surveille' \}\)\.catch\(\(\) => null\)/.test(APP), 'l\'accueil lit les signaux une seule fois, comme le Brief (statut surveille), null en cas d\'échec');
ok(!/qualifierEtEnregistrerRisquesPilote|enregistrerObservation|resoudreSignal/.test(APP), 'l\'accueil n\'écrit aucun signal (la requalification du jour reste celle du Brief)');
ok(/nexus-risques-moteur\.js\?v=[^"]+/.test(APP) && /nexus-risques-donnees\.js\?v=/.test(APP), 'la page charge les modules de risques');

// ---- mutants ----
function avecApp(mut) { return pulseDeLaPage(mut); }
const mutants = [
  ['Pulse ne passe plus les signaux au moteur', APP.replace("...(signauxRisque ? NexusRisques.qualifierSignauxPourSecteurs(signauxRisque) : {}),", ''), (c) => c.pulse.etats.find((x) => x.cle === 'marge').libelle !== 'Anomalie confirmée'],
  ['Pulse ne passe plus les alertes inventaire', APP.replace('alertesInvOuvertes: alertesInv, alertesInvCritiquesOuvertes: alertesInvCritiques,', ''), null],
];
{
  const m = mutants[0]; ok(m[1] !== APP, 'mutant « ' + m[0] + ' » : applicable');
  const f = avecApp(m[1]);
  const bruts = SIGNAUX(22);
  const p = f({ facteurs: FACTEURS, margePlusResultat: null, constatTempo: TEMPO, controlesVerify: null, domainesRadar: null, statutCarburants: null, siteSecteurs: ENTREES, fdjResume: null, nbCritiquesCaisse: 0, jourStation: JOUR, signauxRisque: bruts });
  ok(p.etats.find((x) => x.cle === 'marge').libelle !== 'Anomalie confirmée', 'mutant « ' + m[0] + ' » : l\'épreuve le détecte (Marge ne dit plus l\'anomalie)');
}
{
  const E0 = E.etatsPulse;
  const mut = (secteurs, ids, opt) => E0(secteurs.map((s) => Object.assign({}, s, { lecture: null })), ids, opt);
  const c = cote(22, true);
  const p = mut(c.brief, IDS, { jourStation: JOUR });
  ok(p.find((x) => x.cle === 'commerce').classe === 'non-mesure' && p.find((x) => x.cle === 'marge').classe === 'non-mesure', 'mutant « Pulse ne lit que le mot de statut » : redit « non mesuré » pour Commerce et Marge, l\'épreuve le détecte');
}
console.log(n + ' épreuves');
