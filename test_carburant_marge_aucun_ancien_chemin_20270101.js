'use strict';
// MARGE-COUT-STOCK-DEBUT-MOIS, lot 2 : AUCUN ANCIEN CHEMIN DE COÛT NE SUBSISTE dans les lecteurs de MARGE. Le coût des ventes d'une marge affichée vient UNIQUEMENT de la fonction pure
// (nexus-carburant-cout-couches.js, par l'instantané), jamais du coût moyen pondéré (cmpAuxVentes, calculerCmpApresLivraison, calculerCmpProgressif).
//
// Décision de Guardian (#815, consigne 8289112223 et précision 8289223819) :
//  - cmpAuxVentes RESTE dans le noyau verrouillé (nexus-carburant-marge.js), inactive : le retrait physique viendra dans un lot dédié. Elle est donc permise COMME DÉFINITION, jamais comme appel
//    depuis un lecteur : l'épreuve vérifie que analyserMarge, la couche de données et les pages ne l'appellent pas.
//  - Le lot 2 vise les lecteurs de MARGE. Trois lecteurs sont EXCLUS, parce qu'ils valorisent le STOCK RESTANT (calculerCmpProgressif), pas une marge :
//    le pied de Pilotage, le Brief (nexus-brief-donnees.js) et le Rapport PDF (NEXUS-Rapport-v1.html).
//    RAISON DE L'EXCLUSION : « ces trois lecteurs sont refaits dans la PR d'interface (décisions 7 et 8 du gérant) ».
//    Dans la PR d'interface, cette épreuve sera étendue et la liste EXCLUS_PR_INTERFACE ci-dessous supprimée.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');

const INTERDITS_APPEL = ['cmpAuxVentes(', 'calculerCmpApresLivraison(', 'calculerCmpProgressif('];
// Lecteurs exclus du lot 2, avec leur raison. Pour chacun, SEUL calculerCmpProgressif est toléré (le stock restant) : cmpAuxVentes et calculerCmpApresLivraison restent interdits partout.
const RAISON_EXCLUSION = 'ces deux lecteurs (Brief, Rapport PDF) sont refaits dans la tranche 3c de la PR d\'interface (décision 8 du gérant) ; le pied de Pilotage est refait et n\'est plus exclu (tranche 3b, décision 7)';
const EXCLUS_PR_INTERFACE = ['nexus-brief-donnees.js', 'NEXUS-Rapport-v1.html'];   // TRANCHE 3c À VENIR : la liste disparaît quand le Brief et le Rapport PDF sont refaits
// Définitions permises : le noyau verrouillé (cmpAuxVentes) et le moteur (calculerCmpApresLivraison, calculerCmpProgressif), qui les DÉFINISSENT.
const DEFINITIONS = ['nexus-carburant-marge.js', 'nexus-carburant-moteur.js'];
// Lecteurs de marge scrutés (pages, modules, outils) : tout fichier de production du dépôt qui n'est ni une épreuve, ni un document, ni une définition, ni un lecteur exclu.
function lecteursDeMarge(sources) {
  return Object.keys(sources).filter((f) => !/^test_/.test(f) && !/^docs\//.test(f) && !/^marge-/.test(f) && DEFINITIONS.indexOf(f) < 0 && EXCLUS_PR_INTERFACE.indexOf(f) < 0);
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
  // 3. les lecteurs exclus : seul calculerCmpProgressif est toléré
  EXCLUS_PR_INTERFACE.forEach((f) => ['cmpAuxVentes(', 'calculerCmpApresLivraison('].forEach((m) => { if (sources[f].indexOf(m) >= 0) v.push(f + ' (lecteur exclu) appelle « ' + m + ' » : seul calculerCmpProgressif est toléré'); }));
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
assert.ok(RAISON_EXCLUSION.length > 20 && EXCLUS_PR_INTERFACE.length === 2, 'l\'exclusion est une liste nommée, avec sa raison');
EXCLUS_PR_INTERFACE.forEach((f) => assert.ok(S[f], 'lecteur exclu existant : ' + f));
const v0 = violations(S);
assert.deepStrictEqual(v0, [], 'ancien chemin restant : ' + v0.join(' | '));
console.log('OK aucun lecteur de marge n\'appelle cmpAuxVentes, calculerCmpApresLivraison ni calculerCmpProgressif (' + lecteursDeMarge(S).length + ' fichiers scrutés, ' + DEFINITIONS.length + ' définitions permises, ' + EXCLUS_PR_INTERFACE.length + ' lecteurs exclus : ' + EXCLUS_PR_INTERFACE.join(', ') + ')');
console.log('OK exclusion déclarée : ' + RAISON_EXCLUSION);
// Le Brief et le Rapport valorisent bien le stock restant par calculerCmpProgressif (l'exclusion n'est pas vide de sens : si elle l'était, on la retirerait)
assert.ok(EXCLUS_PR_INTERFACE.every((f) => S[f].indexOf('calculerCmpProgressif') >= 0), 'chaque lecteur exclu appelle bien calculerCmpProgressif (sinon il n\'a plus besoin d\'être exclu)');
console.log('OK chaque lecteur exclu appelle calculerCmpProgressif : l\'exclusion est justifiée');

// ---- mutants : chacun doit produire au moins une violation ----
const MUTANTS = [
  ['analyserMarge rappelle cmpAuxVentes', 'nexus-carburant-marge.js', "const cp = coutsParVente(calcul, cle);", "const cp = coutsParVente(calcul, cle); cmpAuxVentes(M, [], []);"],
  ['analyserMarge relit les livraisons de l\'ancien chemin', 'nexus-carburant-marge.js', "const cp = coutsParVente(calcul, cle);", "const cp = coutsParVente(calcul, cle); const livsNoyau = entrees.livraisons;"],
  ['la graine 0000-01-01 revient', 'nexus-carburant-marge.js', "const cp = coutsParVente(calcul, cle);", "const cp = coutsParVente(calcul, cle); const graine = { date: '0000-01-01' };"],
  ['analyserMarge ne passe plus par la fonction pure', 'nexus-carburant-marge.js', "const cp = coutsParVente(calcul, cle);", "const cp = { parVente: {} };"],
  ['le pied de Pilotage rappelle calculerCmpProgressif', 'NEXUS-Carburants-Pilotage-v1.html', "zone.innerHTML = R.piedTarifs(", "M.calculerCmpProgressif([]); zone.innerHTML = R.piedTarifs("],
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
  ['le Brief (lecteur exclu) appelle cmpAuxVentes', 'nexus-brief-donnees.js', "calculerCmpProgressif", "cmpAuxVentes(M, [], []); calculerCmpProgressif"],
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
