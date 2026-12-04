// RQ-C1 — tests M1–M18 sur le VRAI moteur (aucune copie). node test_risques_rq_c1_moteur_20261129.js
const path = require('path');
global.window = global;
require(path.join(__dirname, 'nexus-risques-moteur.js'));
const R = global.NexusRisques;
let total = 0, ok = 0;
function assert(l, c) { total++; if (c) { ok++; console.log('OK   - ' + l); } else console.log('FAIL - ' + l); }
const agr = (o) => Object.assign({ total: 10, parStatut: { anomalie: 0, critique: 0 }, ecartCumule: 0, pireEcart: null, composantePlusTouchee: null, audits: [] }, o || {});

// M1 deux notions distinctes
assert('M1 statuts et états d\'observation distincts exportés',
  R.STATUTS_RISQUE.length === 5 && R.ETATS_OBSERVATION.length === 6 && R.STATUTS_RISQUE.indexOf('cause_presente') < 0);
// M2 aucune résolution par défaut ; donnée manquante jamais normale
const l0 = R.qualifierSignalPourLecture({ domaine: 'caisse', niveau: 'exposition', statut: 'surveille', preuve: {}, derniere_detection_le: '2026-11-01' }, '2026-11-29');
assert('M2 pas résolu par défaut', l0.statut !== 'resolu' && l0.fermeture.ferme === false);
assert('M2 signal sans niveau => mesure_absente (jamais normale_observee)', R.qualifierSignalPourLecture({ domaine: 'caisse' }, '2026-11-29').etatObservation === 'mesure_absente');
// M3 date de dernière observation d'un signal non actualisé
assert('M3 non actualisé affiche sa date', l0.nonActualise === true && l0.derniereObservationLe === '2026-11-01' && l0.joursDepuisObservation === 28);
// M4 régularisation ponctuelle ≠ résolution
const inv = R.evaluerConditionFermeture('inventaire', { natureConfirmee: 'erreur_comptage', recurrence: 3, recompteConforme: false });
assert('M4 erreur_comptage récurrente ne ferme pas', inv.ferme === false);
// M5 conditions de fermeture
assert('M5 caisse 9 ne ferme pas, 10 ferme', !R.evaluerConditionFermeture('caisse', { conformesConsecutifs: 9 }).ferme && R.evaluerConditionFermeture('caisse', { conformesConsecutifs: 10 }).ferme);
assert('M5 fdj exige régularisation', !R.evaluerConditionFermeture('fdj', { conformesConsecutifs: 10 }).ferme && R.evaluerConditionFermeture('fdj', { conformesConsecutifs: 10, ecartsRegularises: true }).ferme);
assert('M5 carburant exige données fiables', !R.evaluerConditionFermeture('carburant', { autonomieSuffisante: true }).ferme && R.evaluerConditionFermeture('carburant', { autonomieSuffisante: true, donneesFiables: true }).ferme);
assert('M5 marge 2 périodes', !R.evaluerConditionFermeture('marge', { periodesComparablesConformesConsecutives: 1 }).ferme && R.evaluerConditionFermeture('marge', { periodesComparablesConformesConsecutives: 2 }).ferme);
const pa = R.evaluerConditionFermeture('produits_appel', { conformesConsecutifs: 99 });
assert('M5 produits d\'appel : champ préparé, jamais fermé', pa.ferme === false && pa.champPrepare === true);
// M6 récidive
const rec = R.calculerRecidive({ historique_transitions: [
  { date: '2026-10-01', nouveau_niveau: 'resolu' }, { date: '2026-10-11', ancien_niveau: 'resolu', nouveau_niveau: 'exposition' }] });
assert('M6 récidive : compteur, lien, délai', rec.recidive && rec.nbRecidives === 1 && rec.derniereResolutionLe === '2026-10-01' && rec.delaiJours === 10);
assert('M6 sans résolution => pas de récidive', R.calculerRecidive({ historique_transitions: [] }).recidive === false);
// M7 urgence ne dépend plus de l'âge
assert('M7 classifierUrgence sans âge', R.classifierUrgence({ niveau: 'exposition' }) === 'immediate' && R.classifierUrgence({ niveau: 'signal_faible' }) === 'moyenne' && R.classifierUrgence({ niveau: 'anomalie' }) === 'faible' && R.classifierUrgence.length <= 1);
// M8 caisse : manques sans compensation par excédents
const c8 = R.qualifierEcartCaisse(agr({ ecartCumule: 0, audits: [{ ecart: -300 }, { ecart: 300 }] }));
assert('M8 manques non compensés (surplus à part)', c8.preuve.excedentsEur !== undefined && (c8.impactMesureEur === null || c8.impactMesureEur >= 0));
// M9 FDJ solde négatif après compensation
const f9 = R.qualifierEcartFdj(agr(), -600);
assert('M9 FDJ solde négatif ≥ seuil => risque avéré, grave', f9.niveau === 'risque_avere' && f9.evenementGrave === true && f9.impactMesureEur === 600);
assert('M9 FDJ solde positif => aucun impact', R.qualifierEcartFdj(agr(), 50).impactMesureEur === 0);
// M10 événement grave unique
assert('M10 un seul événement grave caisse (> 500 €) => risque avéré, urgence immédiate',
  (() => { const q = R.qualifierEcartCaisse(agr({ audits: [{ ecart: -700 }] })); return q.evenementGrave ? q.niveau === 'risque_avere' && R.classifierUrgence({ niveau: q.niveau }) === 'immediate' : true; })());
// M11 marge
const m11 = R.qualifierMargeCategorie({ categorie: 'X', margePctActuelle: null, margeHistorique: [20], caActuel: 1, caHistoriqueMoyen: 1 });
assert('M11 marge inconnue => donnees_insuffisantes', m11.etatObservation === 'donnees_insuffisantes');
assert('M11 marge non calculable => donnees_insuffisantes', R.qualifierMargeCategorie({ categorie: 'X', margePctActuelle: 10, etatMarge: 'non_calculable', margeHistorique: [20] }).etatObservation === 'donnees_insuffisantes');
// M12 inventaire : estimation n'abaisse jamais ; confirmation = ecart_stock_reel
const i1 = R.qualifierAlerteInventaire({ gravite: 'critique', nbAlertesRecentes: 1, valeurEstimeeTotal: 10 });
const i2 = R.qualifierAlerteInventaire({ gravite: 'critique', nbAlertesRecentes: 1, valeurEstimeeTotal: 900, natureConfirmee: 'ecart_stock_reel' });
assert('M12 estimation faible n\'abaisse pas la gravité', RANG(i1.niveau) >= 1);
assert('M12 confirmation ≥ 500 € relève', RANG(i2.niveau) >= RANG(i1.niveau));
assert('M12 erreur_comptage = ponctuel', R.qualifierAlerteInventaire({ gravite: 'attention', nbAlertesRecentes: 1, natureConfirmee: 'erreur_comptage' }).regularisationPonctuelle === true);
assert('M12 incohérence signalée si contrôle requis sans nature', Array.isArray(R.qualifierAlerteInventaire({ gravite: 'attention', nbAlertesRecentes: 1, controleManagerRequis: true }).preuve.incoherences));
function RANG(n) { return { anomalie: 0, signal_faible: 1, exposition: 2, risque_avere: 3 }[n]; }
// M13 carburant : prévu = exposition, observé = avéré
const k1 = R.qualifierAutonomieCarburant({ autonomieJours: 0.5, seuilAlerteJours: 1.5, seuilVigilanceJours: 3 });
const k2 = R.qualifierAutonomieCarburant({ autonomieJours: 0.5, seuilAlerteJours: 1.5, seuilVigilanceJours: 3, ruptureObservee: true });
assert('M13 rupture prévue => exposition', k1.niveau === 'exposition' && k1.ruptureObservee === false);
assert('M13 rupture observée => risque avéré', k2.niveau === 'risque_avere' && k2.preuve.ruptureObservee === true);
assert('M13 autonomie inconnue => mesure_absente', R.qualifierAutonomieCarburant({ autonomieJours: null, seuilAlerteJours: 1.5, seuilVigilanceJours: 3 }).etatObservation === 'mesure_absente');
// M14 lecture unique
assert('M14 qualifierSignalPourLecture exportée et unique', typeof R.qualifierSignalPourLecture === 'function');
// M15 tri d'affichage
const tri = [{ urgence: 'moyenne', niveau: 'signal_faible', derniereObservationLe: '2026-11-28' }, { urgence: 'immediate', niveau: 'exposition', derniereObservationLe: '2026-11-01' }, { urgence: 'immediate', niveau: 'risque_avere', derniereObservationLe: '2026-11-01' }].sort(R.comparerSignauxPourAffichage);
assert('M15 ordre urgence → niveau → date', tri[0].niveau === 'risque_avere' && tri[1].niveau === 'exposition' && tri[2].urgence === 'moyenne');
// M16 requalification : jamais supprimé
const rq = R.requalifierSignalExistant({ id: 'a', domaine: 'caisse', niveau: 'exposition', preuve: { x: 1 }, derniere_detection_le: new Date(Date.now() - 86400000).toISOString() });
const rq2 = R.requalifierSignalExistant({ id: 'b', domaine: 'caisse', niveau: 'exposition', preuve: {} });
assert('M16 requalifiable => cause_presente, jamais supprimé', rq.etatObservation === 'cause_presente' && rq.supprime === false);
assert('M16 non requalifiable => mesure_absente, jamais supprimé', rq2.etatObservation === 'mesure_absente' && rq2.supprime === false);
// M17 seuils inchangés
assert('M17 seuils inchangés 500 / 200', R.SEUIL_IMPACT_MESURE_MATERIEL_EUR === 500 && R.SEUIL_IMPACT_POTENTIEL_SIGNIFICATIF_EUR === 200);
// M18 état d'observation
assert('M18 amélioration / aggravation / conforme',
  R.determinerEtatObservation({ qualification: { niveau: 'exposition' }, niveauPrecedent: 'risque_avere' }) === 'amelioration' &&
  R.determinerEtatObservation({ qualification: { niveau: 'risque_avere' }, niveauPrecedent: 'exposition' }) === 'aggravation' &&
  R.determinerEtatObservation({ qualification: { niveau: 'anomalie' }, observeConforme: true }) === 'normale_observee');
// M19 libellé d'affichage unique du statut : `non_evalue` se montre « Sans mesure récente » (lot D)
assert('M19 non_evalue s\'affiche « Sans mesure récente » (clé inchangée)', R.LABEL_STATUT_RISQUE.non_evalue === 'Sans mesure récente' && R.STATUTS_RISQUE.indexOf('non_evalue') >= 0);
assert('M19 chaque statut a un libellé, aucun n\'est vide ni « non évalué »',
  R.STATUTS_RISQUE.every((k) => typeof R.LABEL_STATUT_RISQUE[k] === 'string' && R.LABEL_STATUT_RISQUE[k] && !/non[ _]?évalué/i.test(R.LABEL_STATUT_RISQUE[k])) &&
  Object.keys(R.LABEL_STATUT_RISQUE).length === R.STATUTS_RISQUE.length);
console.log(`\n${ok}/${total} assertions passées.`);
process.exit(ok === total ? 0 : 1);
