'use strict';
// MARGE-COUT-STOCK-DEBUT-MOIS, lot 2 : AUCUN ANCIEN CHEMIN DE COÛT NE SUBSISTE dans les lecteurs de MARGE. Le coût des ventes d'une marge affichée vient UNIQUEMENT de la fonction pure
// (nexus-carburant-cout-couches.js, par l'instantané), jamais du coût moyen pondéré (cmpAuxVentes, calculerCmpApresLivraison, calculerCmpProgressif).
//
// Décision de Guardian (#815, consigne 8289112223 et précision 8289223819) :
//  - cmpAuxVentes RESTE dans le noyau verrouillé (nexus-carburant-marge.js), inactive : le retrait physique viendra dans un lot dédié. Elle est donc permise COMME DÉFINITION, jamais comme appel
//    depuis un lecteur : l'épreuve vérifie que analyserMarge, la couche de données et les pages ne l'appellent pas.
//  - LOT 3c (01/01/2027, décisions 7 et 8 du gérant) : la liste des lecteurs EXCLUS est SUPPRIMÉE. Le pied de Pilotage, le Brief (nexus-brief-donnees.js, NEXUS-Brief-v1.html) et le Rapport PDF
//    (NEXUS-Rapport-v1.html, nexus-rapport-direction-moteur.js) lisent l'effet des changements de tarif par la fonction pure ; AUCUN fichier de production n'appelle plus le coût moyen pondéré.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');

const INTERDITS_APPEL = ['cmpAuxVentes(', 'calculerCmpApresLivraison(', 'calculerCmpProgressif('];
// Définitions permises : le noyau verrouillé (cmpAuxVentes) et le moteur (calculerCmpApresLivraison, calculerCmpProgressif), qui les DÉFINISSENT.
const DEFINITIONS = ['nexus-carburant-marge.js', 'nexus-carburant-moteur.js'];
// Lecteurs de marge scrutés (pages, modules, outils) : tout fichier de production du dépôt qui n'est ni une épreuve, ni un document, ni une définition (AUCUN lecteur exclu).
function lecteursDeMarge(sources) {
  return Object.keys(sources).filter((f) => !/^test_/.test(f) && !/^docs\//.test(f) && !/^marge-/.test(f) && DEFINITIONS.indexOf(f) < 0);
}
function corpsAnalyserMarge(src) { const a = src.indexOf('function analyserMarge('), b = src.indexOf('\n}\n', a); return src.slice(a, b); }

// Rend la liste des violations pour un jeu de sources { nomDeFichier: texte }.
function violations(sources) {
  const v = [];
  // 1. analyserMarge : aucun ancien chemin de coût, aucune entrée de l'ancien chemin
  const c = corpsAnalyserMarge(sources['nexus-carburant-marge.js']);
  if (!c.length) v.push('analyserMarge introuvable');
  INTERDITS_APPEL.concat(['stockInitialValide', '0000-01-01', 'etatCoutLigne(', 'entrees.livraisons', 'entrees.stocksInitiaux', 'livsNoyau']).forEach((m) => { if (c.indexOf(m) >= 0) v.push('analyserMarge contient « ' + m + ' »'); });
  if (c.indexOf('const cp = coutsParVente(calcul, cle);') < 0 || c.indexOf('analyserExact(') < 0) v.push('analyserMarge ne passe plus par coutsParVente et analyserExact');
  // 2. les lecteurs de marge n'appellent aucun ancien chemin
  lecteursDeMarge(sources).forEach((f) => INTERDITS_APPEL.forEach((m) => { if (sources[f].indexOf(m) >= 0) v.push(f + ' appelle « ' + m + ' »'); }));
  // 3. LOT 3c : le Brief et le Rapport lisent la ligne par le résumé de la marge, avec le compte (session) ; ni coût moyen, ni ancienne ligne « Économie carburant »
  const brief = sources['NEXUS-Brief-v1.html'], rap = sources['NEXUS-Rapport-v1.html'], bd = sources['nexus-brief-donnees.js'], rm = sources['nexus-rapport-direction-moteur.js'];
  if (!/chargerResumeEffetTarif\(nexusClient, SITE_ACTUEL, \{ compte: COMPTE_COURANT/.test(brief)) v.push('le Brief ne lit pas l\'effet des tarifs avec le compte');
  if (!/chargerResumeEffetTarif\(nexusClient, SITE_ID, \{ compte: MANAGER_COURANT/.test(rap)) v.push('le Rapport ne lit pas l\'effet des tarifs avec le compte');
  [['le Brief', brief], ['le Rapport', rap], ['la donnée du Brief', bd], ['le moteur du Rapport', rm]].forEach(([n, s]) => ['calculerEffetPrixStockHerite', 'resumerEffetPrixCarburants', 'libelleEffetPrixStockHerite', 'effetPrixResume', 'Économie carburant'].forEach((m) => { if (s.indexOf(m) >= 0) v.push(n + ' contient encore « ' + m + ' »'); }));
  if (brief.indexOf('Effet des changements de tarif') < 0 && brief.indexOf('ligneEffetTarifResume') < 0) v.push('le Brief n\'affiche pas la ligne « Effet des changements de tarif sur la marge »');
  if (rap.indexOf('TITRE_EFFET_TARIF') < 0) v.push('le Rapport n\'affiche pas « Effet des changements de tarif sur la marge »');
  ['NEXUS-Brief-v1.html', 'NEXUS-Rapport-v1.html'].forEach((f) => ['nexus-carburant-cout-couches.js', 'nexus-carburant-cout-instantane.js', 'nexus-carburant-cout-chargement.js', 'nexus-carburant-marge.js', 'nexus-carburant-marge-donnees.js', 'nexus-carburant-marge-resume.js', 'nexus-carburant-marge-affichage.js'].forEach((s) => { if (sources[f].indexOf('src="' + s + '?v=') < 0) v.push(f + ' ne charge pas ' + s); }));
  // 4. la couche de données de la marge ne lit plus les livraisons ni les stocks initiaux de l'ancien chemin
  const d = sources['nexus-carburant-marge-donnees.js'], a = d.indexOf('async function chargerDonneesMarge'), corpsD = d.slice(a, d.indexOf('\n  }\n', a));
  ['chargerLivraisonsJusquA(', 'chargerStocksInitiaux('].forEach((m) => { if (corpsD.indexOf(m) >= 0) v.push('chargerDonneesMarge appelle « ' + m + ' »'); });
  // 5. la page appelle analyserMarge avec l'instantané, jamais avec des livraisons ni des stocks initiaux
  const page = sources['NEXUS-Carburants-Pilotage-v1.html'];
  (page.match(/analyserMarge\(\{[^}]*\}/g) || []).forEach((x) => { if (/livraisons:|stocksInitiaux:/.test(x)) v.push('la page appelle analyserMarge avec l\'ancien chemin'); if (!/instantane:/.test(x)) v.push('la page appelle analyserMarge sans instantané'); });
  if (!/analyserMarge\(\{/.test(page)) v.push('la page n\'appelle plus analyserMarge');
  const bm = page.indexOf('async function chargerEtRendreMarge()'), corpsMarge = page.slice(bm, page.indexOf('function brancherMarge()', bm));   // LOT 3 : le pied « Tarifs en vigueur » lit aussi l'instantané : les gardes de la MARGE se lisent dans son propre corps
  if (!/chargerInstantane\(/.test(corpsMarge)) v.push('la page ne charge plus l\'instantané');
  // le compte (rôle, site, consultation externe) est transmis au chargeur ET vérifié avant toute lecture : la base refuse en silence (0 ligne), ce refus ne doit jamais passer pour une absence de ventes
  if (!/chargerInstantane\([^)]*compte: MANAGER_COURANT/.test(corpsMarge)) v.push('la page ne transmet pas le compte au chargeur');
  const iGarde = corpsMarge.indexOf('NexusCarburantCoutChargement.lectureAutorisee('), iLecture = corpsMarge.indexOf('NexusCarburantMargeDonnees.chargerDonneesMarge(nexusClient');
  if (iGarde < 0 || iLecture < 0 || iGarde > iLecture) v.push('la page ne vérifie pas le rôle AVANT la première lecture');
  ['nexus-carburant-cout-couches.js', 'nexus-carburant-cout-instantane.js', 'nexus-carburant-cout-chargement.js'].forEach((s) => { if (page.indexOf('src="' + s + '?v=') < 0) v.push('la page ne charge pas ' + s); });
  // 6. les outils qui appellent analyserMarge le font avec l'instantané
  lecteursDeMarge(sources).filter((f) => /analyserMarge\(/.test(sources[f])).forEach((f) => { (sources[f].match(/analyserMarge\(\{[^}]*\}/g) || []).forEach((x) => { if (/livraisons:|stocksInitiaux:/.test(x)) v.push(f + ' appelle analyserMarge avec l\'ancien chemin'); }); });
  return v;
}

function lireSources() {
  const out = {};
  fs.readdirSync(__dirname).filter((f) => /\.(js|html)$/.test(f)).forEach((f) => { out[f] = lire(f); });
  fs.readdirSync(path.join(__dirname, 'outils')).filter((f) => /\.js$/.test(f)).forEach((f) => { out['outils/' + f] = lire('outils/' + f); });
  return out;
}
const S = lireSources();
const v0 = violations(S);
assert.deepStrictEqual(v0, [], 'ancien chemin restant : ' + v0.join(' | '));
console.log('OK aucun lecteur de marge n\'appelle cmpAuxVentes, calculerCmpApresLivraison ni calculerCmpProgressif (' + lecteursDeMarge(S).length + ' fichiers scrutés, ' + DEFINITIONS.length + ' définitions permises, aucun lecteur exclu)');
console.log('OK aucune liste d\'exclusion : le pied de Pilotage, le Brief et le Rapport PDF sont lus comme les autres lecteurs de marge');
assert.ok(!/EXCLUS_PR_INTERFACE|RAISON_EXCLUSION/.test(fs.readFileSync(__filename, 'utf8').replace(/\/\/[^\n]*/g, '').replace(/console\.log\([^\n]*\n/g, '').replace(/assert\.ok\(!\/EXCLUS[^\n]*\n/, '')), 'la liste d\'exclusion est supprimée');

// ---- mutants : chacun doit produire au moins une violation ----
const MUTANTS = [
  ['analyserMarge rappelle cmpAuxVentes', 'nexus-carburant-marge.js', "const cp = coutsParVente(calcul, cle);", "const cp = coutsParVente(calcul, cle); cmpAuxVentes(M, [], []);"],
  ['analyserMarge relit les livraisons de l\'ancien chemin', 'nexus-carburant-marge.js', "const cp = coutsParVente(calcul, cle);", "const cp = coutsParVente(calcul, cle); const livsNoyau = entrees.livraisons;"],
  ['la graine 0000-01-01 revient', 'nexus-carburant-marge.js', "const cp = coutsParVente(calcul, cle);", "const cp = coutsParVente(calcul, cle); const graine = { date: '0000-01-01' };"],
  ['analyserMarge ne passe plus par la fonction pure', 'nexus-carburant-marge.js', "const cp = coutsParVente(calcul, cle);", "const cp = { parVente: {} };"],
  ['le pied de Pilotage rappelle calculerCmpProgressif', 'NEXUS-Carburants-Pilotage-v1.html', "zone.innerHTML = R.piedTarifs(", "M.calculerCmpProgressif([]); zone.innerHTML = R.piedTarifs("],
  ['le Brief rappelle calculerCmpProgressif', 'NEXUS-Brief-v1.html', "async function chargerEffetTarifMarge(carb) {", "async function chargerEffetTarifMarge(carb) { NexusCarburantMoteur.calculerCmpProgressif([]);"],
  ['le Rapport rappelle le coût moyen', 'NEXUS-Rapport-v1.html', "let effetTarifMarge;", "NexusCarburantMoteur.calculerCmpProgressif([]); let effetTarifMarge;"],
  ['la donnée du Brief rappelle le coût moyen', 'nexus-brief-donnees.js', "const mix = M.calculerMixCarburant(actuel.ventes);", "M.calculerCmpProgressif([]); const mix = M.calculerMixCarburant(actuel.ventes);"],
  ['le Brief garde l\'ancienne ligne Économie carburant', 'NEXUS-Brief-v1.html', "data-carb=\"effet-tarif\"", "data-carb=\"effet-tarif\" data-ancien=\"Économie carburant\""],
  ['le moteur du Rapport relit l\'effet prix du stock', 'nexus-rapport-direction-moteur.js', "const effetTarifMarge = carburantsDetail.effetTarifMarge ||", "const effetPrixResume = carburantsDetail.effetPrixResume; const effetTarifMarge = carburantsDetail.effetTarifMarge ||"],
  ['le Brief lit l\'effet sans le compte', 'NEXUS-Brief-v1.html', "{ compte: COMPTE_COURANT, aujourdhui: jour }", "{ aujourdhui: jour }"],
  ['le Rapport lit l\'effet sans le compte', 'NEXUS-Rapport-v1.html', "{ compte: MANAGER_COURANT, aujourdhui: jourEffet }", "{ aujourdhui: jourEffet }"],
  ['le Brief ne charge plus le module de résumé', 'NEXUS-Brief-v1.html', 'src="nexus-carburant-marge-resume.js?v=', 'src="nexus-carburant-marge-autre.js?v='],
  ['le Rapport ne charge plus le module de résumé', 'NEXUS-Rapport-v1.html', 'src="nexus-carburant-marge-resume.js?v=', 'src="nexus-carburant-marge-autre.js?v='],
  ['le Rapport n\'affiche plus la ligne', 'NEXUS-Rapport-v1.html', "pdfSousSection(rapport, NexusCarburantMargeAffichage.TITRE_EFFET_TARIF);", "pdfSousSection(rapport, 'Titre');"],
  ['la page appelle cmpAuxVentes', 'NEXUS-Carburants-Pilotage-v1.html', "const resultat = NexusCarburantMarge.analyserMarge(", "NexusCarburantMarge.cmpAuxVentes(NexusCarburantMoteur, [], []); const resultat = NexusCarburantMarge.analyserMarge("],
  ['la page rappelle analyserMarge avec des livraisons', 'NEXUS-Carburants-Pilotage-v1.html', "tarifs: d.tarifs, instantane: inst.instantane,", "tarifs: d.tarifs, livraisons: d.livraisons, instantane: inst.instantane,"],
  ['la page appelle analyserMarge sans instantané', 'NEXUS-Carburants-Pilotage-v1.html', "instantane: inst.instantane, I: NexusCarburantCoutInstantane,", "I: NexusCarburantCoutInstantane,"],
  ['la page ne transmet plus le compte au chargeur', 'NEXUS-Carburants-Pilotage-v1.html', "moteur: NexusCarburantMoteur, compte: MANAGER_COURANT });", "moteur: NexusCarburantMoteur });"],
  ['la page ne vérifie plus le rôle avant la lecture', 'NEXUS-Carburants-Pilotage-v1.html', "if (!NexusCarburantCoutChargement.lectureAutorisee(MANAGER_COURANT, SITE_ID)) { zone.innerHTML = R.rendre(", "if (false) { zone.innerHTML = R.rendre("],
  ['la page ne charge plus l\'instantané', 'NEXUS-Carburants-Pilotage-v1.html', "await NexusCarburantCoutChargement.chargerInstantane(nexusClient, SITE_ID, { jusquAu: fenetre.fin", "await Promise.resolve(nexusClient, SITE_ID, { jusquAu: fenetre.fin"],
  ['la page oublie un script de la fonction pure', 'NEXUS-Carburants-Pilotage-v1.html', 'src="nexus-carburant-cout-couches.js?v=', 'src="nexus-carburant-cout-autre.js?v='],
  ['la couche de données relit les livraisons', 'nexus-carburant-marge-donnees.js', "const [quarts, tarifs, attendus] = await Promise.all([", "await chargerLivraisonsJusquA(client, siteId, fenetre.fin); const [quarts, tarifs, attendus] = await Promise.all(["],
  ['la couche de données relit les stocks initiaux', 'nexus-carburant-marge-donnees.js', "const [quarts, tarifs, attendus] = await Promise.all([", "await chargerStocksInitiaux(client, siteId); const [quarts, tarifs, attendus] = await Promise.all(["],
  ['l\'outil de revalorisation rappelle analyserMarge avec des livraisons', 'outils/revaloriser-couts-carburant.js', "quartsAttendus: d.quartsAttendus, tarifs: d.tarifs, instantane:", "quartsAttendus: d.quartsAttendus, livraisons: d.livraisons, tarifs: d.tarifs, instantane:"],
  ['un lecteur de marge (affichage) appelle calculerCmpApresLivraison', 'nexus-carburant-marge-affichage.js', "'use strict';", "'use strict'; const _x = () => M.calculerCmpApresLivraison({});"],
  ['le Brief appelle cmpAuxVentes', 'nexus-brief-donnees.js', "const mix = M.calculerMixCarburant(actuel.ventes);", "M.cmpAuxVentes(M, [], []); const mix = M.calculerMixCarburant(actuel.ventes);"],
];
const surv = [];
MUTANTS.forEach(([nom, f, avant, apres]) => {
  const n = S[f].split(avant).length - 1;
  assert.ok(n >= 1, 'mutant « ' + nom + ' » : motif introuvable dans ' + f + ' (' + n + ')');
  const copie = Object.assign({}, S); copie[f] = S[f].replace(avant, apres);
  if (!violations(copie).length) surv.push(nom);
});
assert.deepStrictEqual(surv, [], 'mutants survivants : ' + surv.join(' | '));
console.log('OK ' + MUTANTS.length + ' mutants tués');
