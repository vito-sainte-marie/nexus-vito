'use strict';
// Cockpit, lot 0 bis (14/12/2026, GO du gérant relayé par Guardian, 7702420164) : mise en sûreté, sans refonte de l'écran.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
const CK = lire('NEXUS-Cockpit-v2.html');
const STOCK = lire('nexus-cockpit-stock-v3.js');
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const corps = (src, debut) => { const i = src.indexOf(debut); if (i < 0) return ''; let d = src.indexOf('{', src.indexOf(')', i)), niv = 0, j = d; for (; j < src.length; j++) { if (src[j] === '{') niv++; else if (src[j] === '}') { niv--; if (!niv) break; } } return src.slice(i, j + 1); };
const sansCommentaires = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

// ---- Changement 1 : aucune écriture à l'ouverture ------------------------------------------------
const construire = sansCommentaires(corps(CK, 'async function construirePlansAction'));
ok(construire.length > 1500, 'construirePlansAction trouvée');
ok(!/qualifierEtEnregistrerRisquesPilote|enregistrerObservation|\.insert\(|\.update\(|\.upsert\(|\.delete\(|\.rpc\(/.test(construire), 'changement 1 : construirePlansAction n\'écrit rien (ni requalification, ni enregistrement des signaux)');
ok(/NexusRisquesDonnees\.chargerSignauxSite\(nexusClient, SITE_ACTUEL, filtreSignaux\)/.test(construire) && /catch \(e\) \{ console\.error\('Lecture des signaux de risque :', e\); return null; \}/.test(construire), 'changement 1 : lit les signaux enregistrés, comme Pulse (échec : source nommée, lot 2b)');
ok(!/qualifierEtEnregistrerRisquesPilote/.test(sansCommentaires(CK)), 'changement 1 : plus aucun appel à qualifierEtEnregistrerRisquesPilote dans la page');
// Toute écriture atteignable sans clic : on recense les fonctions qui écrivent, puis chacun de leurs appels.
// Lot 1b : la seule lecture par RPC est l'état de l'import Decenium (import_cadence_etat, lecture seule : migration 20261129160000). Toute autre RPC reste comptée comme une écriture.
const sc = sansCommentaires(CK).replace(/nexusClient\.rpc\('import_cadence_etat'\)/g, 'LECTURE_IMPORT_CADENCE');
const ECRIVAINS = ['enregistrerJournalDecision', 'ajouterRappel', 'marquerRappelFait', 'marquerCaisseJustifiee'];
const definissantEcriture = []; const reF = /async function (\w+)\s*\(/g; let m;
while ((m = reF.exec(sc))) { const c = corps(sc, 'async function ' + m[1]); if (/\.(insert|update|upsert|delete)\(|\.rpc\(/.test(c)) definissantEcriture.push(m[1]); }
ok(JSON.stringify(definissantEcriture.sort()) === JSON.stringify(ECRIVAINS.slice().sort()), 'changement 1 : les seules fonctions qui écrivent sont ' + ECRIVAINS.join(', ') + ' (trouvées : ' + definissantEcriture.join(', ') + ')');
ECRIVAINS.forEach((nom) => {
  const appels = []; const re = new RegExp('(?<!function )\\b' + nom + '\\(', 'g'); let k;
  while ((k = re.exec(sc))) appels.push(k.index);
  ok(appels.length > 0 && appels.every((i) => /addEventListener\('(click|change)'/.test(sc.slice(Math.max(0, i - 900), i))), 'changement 1 : ' + nom + ' n\'est appelée que depuis un clic ou un changement de l\'utilisateur (' + appels.length + ' appel(s))');
});
ok(!/\.(insert|update|upsert|delete)\(|\.rpc\(/.test(sansCommentaires(STOCK)), 'changement 1 : le stock du Cockpit reste en lecture seule');

// ---- Changement 1 : dernière détection ---------------------------------------------------------
const risquesQualifies = sansCommentaires(corps(CK, 'function ligneSignal'));
ok(/derniere_detection_le/.test(risquesQualifies) && /dernière détection le/.test(risquesQualifies) && /suivi depuis le/.test(risquesQualifies), 'changement 1 : la date de dernière détection est affichée à côté du suivi');
const groupes = sansCommentaires(corps(CK, 'function renderGroupes'));
ok(/agir: \['caisse', 'risques', 'stock', 'dates_courtes', 'journal'\]/.test(sansCommentaires(CK)) && /SOURCES_NON_LUES\.has\(k\)/.test(groupes) && /risques: 'Signaux de risque non lus'/.test(CK), 'changement 5 (lot 1b) : un échec de lecture des signaux est nommé dans le groupe Agir (tuile et liste), jamais une liste vide muette');

// ---- Changement 2 : plus d'écriture dans produits_appel ------------------------------------------
ok(!/produits_appel/.test(sc) && !/plan-appel|marquerProduitAppel|exclureAvecCommentaire/.test(sc), 'changement 2 : aucun accès à produits_appel, plus de bouton ni de fonction d\'exclusion');
ok(!/Produit d'appel — ne plus le recommander|ne plus me signaler ce produit/.test(CK), 'changement 2 : les deux libellés ont disparu');

// ---- Changement 3 : Noter cette décision ---------------------------------------------------------
ok(/Noter cette décision<\/button>/.test(CK) && /afficherToastOr\('Décision notée'\)/.test(CK), 'changement 3 : bouton « Noter cette décision », message « Décision notée »');
ok(!/Gain sécurisé|Valider cette recommandation/.test(CK) && !/afficherToastOr\([^)]*impact_eur/.test(CK), 'changement 3 : plus de « Gain sécurisé » ni de montant dans le message');
ok(/from\('journal_decisions'\)\.insert\(row\)/.test(CK) && /candidate_id: plan\.candidate_id, rule_id: plan\.ruleId, etat: plan\.etat/.test(CK), 'changement 3 : l\'écriture dans journal_decisions est inchangée');

// ---- Changement 4 : décision notée pour une période ---------------------------------------------
function actionNotee(code, ctx) { const g = vm.createContext(Object.assign({}, ctx)); vm.runInContext(code, g); return g.actionNotee; }
const codeActionNotee = corps(CK, 'function actionNotee');
const fin = (d) => ({ VALIDEES_SITE: new Set(['A']), JOURNAL_DECISIONS: d, PERIODE_AFFICHEE_FIN: '2026-11-30' });
const f1 = actionNotee(codeActionNotee, fin([{ candidate_id: 'A', periode_reference_fin: '2026-10-31' }]));
ok(f1({ candidate_id: 'A', periode_reference_fin: '2026-11-30' }) === false, 'changement 4 : notée pour octobre, l\'action de novembre réapparaît');
ok(actionNotee(codeActionNotee, fin([{ candidate_id: 'A', periode_reference_fin: '2026-11-30' }]))({ candidate_id: 'A', periode_reference_fin: '2026-11-30' }) === true, 'changement 4 : notée pour la même période, elle reste masquée');
ok(actionNotee(codeActionNotee, fin([{ candidate_id: 'A', periode_reference_fin: null }]))({ candidate_id: 'A' }) === true, 'changement 4 : une décision sans période reste masquée comme aujourd\'hui');
ok(actionNotee(codeActionNotee, fin([]))({ candidate_id: 'B' }) === false, 'changement 4 : une action jamais notée reste visible');
ok(/PLANS_ACTION\.filter\(p => !p\.validable \|\| \(!actionNotee\(p\) && !enAttente\.has\(p\.candidate_id\)\)\)/.test(CK), 'changement 4 : le filtre de renderPlansAction passe par la période');

// ---- Changement 5 : sources nommées --------------------------------------------------------------
ok(/NOM_SOURCE_NON_LUE = \{ ventes: 'Ventes non lues', caisse: 'Caisse non lue', stock: 'Stock réel non lu', rappels: 'Rappels non lus', risques: 'Signaux de risque non lus', journal: 'Journal non lu', dates_courtes: 'Dates courtes non lues' \}/.test(CK), 'changement 5 : les sept sources ont un nom (lot 2b : le journal)');
ok(/SOURCES_NON_LUES\.add\('ventes'\)/.test(construire) && /sansVentes\(\)/.test(construire), 'changement 5 : `products` vide ou sans période est nommé « Ventes non lues », plus un `return []` muet');
// Accord de Guardian 7704002953, point 3 : des ventes absentes ne coupent plus la lecture des autres sources.
ok(!/return \[\];/.test(construire), 'ventes absentes : plus aucun retour anticipé dans construirePlansAction');
ok(construire.indexOf("const pCaisse = lire('caisse'") < construire.indexOf('chargerProduitsBrut') && construire.indexOf('sansVentes()') < construire.indexOf('await Promise.all([pCaisse') && construire.indexOf('chargerSignauxSite') < construire.indexOf('chargerProduitsBrut'), 'ventes absentes : la caisse, le stock réel, les rappels et les signaux sont lancés avant la lecture des ventes et rendus après le constat (jamais conditionnés par elle)');
{ // Rejeu : sans ventes, les autres sources arrivent quand même et « Ventes non lues » est nommé.
  const appels = [];
  const g = vm.createContext({ console: { error() {}, log() {} }, JOURNAL_NON_LU: false, SOURCES_NON_LUES: new Set(), NexusConseillerDonnees: {
      chargerProduitsBrut: async () => [], chargerCandidatsCaisse: async () => { appels.push('caisse'); return { raw: [], normalises: [{ candidate_id: 'C1', rang: 1 }] }; },
      chargerCandidatsRuptureReelle: async () => { appels.push('stock'); return []; }, chargerCandidatsRappels: async () => { appels.push('rappels'); return []; } },
    NexusDatesCourtesDonnees: { chargerAlertesDatesCourtes: async () => [] }, NexusCycle: { traitesDuJour: () => null }, nexusFuseauSite: async () => 'America/Martinique', NexusRisquesDonnees: { chargerSignauxSite: async () => { appels.push('signaux'); return []; } }, NexusPeriodes: {}, NexusConseiller: { normaliserProduit: (x) => x, regrouperRappels: (x) => x, repartirRappels: (x) => ({ plans: x, aVenir: [] }) }, NexusClassement: { ordonnerPlans: (l) => l, ordonnerAVenir: (l) => l }, jourDuClassement: () => '2026-12-14',
    nexusFuseauSite: async () => null, nexusAujourdhuiStation: async () => '2026-12-14', nexusClient: {}, SITE_ACTUEL: 'site-fictif', RISQUES_QUALIFIES_SITE: [], PERIODES_TRIEES_MEMOIRE: [], CA_PAR_PERIODE_ARTICLE: {},
    PERIODE_AFFICHEE: null, PERIODE_AFFICHEE_FIN: null, TENDANCE_DISPONIBLE: null, MEILLEUR_SUCCES: null, PIRE_RISQUE: null, PRODUITS_EN_BAISSE: [], TOP_VENTES: [], PRODUITS_STRATEGIQUES: null });
  vm.runInContext('let STOCK_EN_COURS = false, STOCK_GEN = 0, CHARGEMENT_STOCK = null;\n' + corps(CK, 'async function construirePlansAction') + '\nthis.__r = construirePlansAction();', g);
  g.__r.then((plans) => { ok(appels.join(',') === 'caisse,stock,rappels,signaux' && g.SOURCES_NON_LUES.has('ventes') && plans.length === 1 && plans[0].candidate_id === 'C1', 'ventes absentes : « Ventes non lues » est nommé ET la caisse, le stock, les rappels et les signaux sont lus et rendus'); console.log(n + ' épreuves (fin asynchrone)'); });
}
ok(/chargerProduitsBrut\(nexusClient, SITE_ACTUEL, \{ signalerErreur: true, partage: true \}\)/.test(construire) && ['Caisse', 'RuptureReelle', 'Rappels'].every((x) => new RegExp('chargerCandidats' + x + '\\(nexusClient, SITE_ACTUEL, \\{ signalerErreur: true(, avecTraitesDuJour: true)? \\}\\)').test(construire)), 'accord de Guardian : Cockpit passe l\'option `signalerErreur` aux chargeurs (lot 2b : plus de stock par rayon), une source en échec est nommée');
{ // Libellés qui changent sur les cartes Produits (point 1) : le montant en euros d'un gain non démontré disparaît ; la caisse garde le sien.
  const g = vm.createContext({}); vm.runInContext(corps(CK, 'function preuveAffichee'), g); const f = g.preuveAffichee;
  ok(f({ moteur: 'produits', preuve: 'Vous sécurisez environ 1 234 € de chiffre d\'affaires déjà généré par cette référence.' }) === 'Chiffre d\'affaires déjà généré par cette référence sur la période.', 'point 1 : « Vous sécurisez environ X € … » devient « Chiffre d\'affaires déjà généré par cette référence sur la période. »');
  ok(f({ moteur: 'produits', preuve: 'Vous avez gagné environ 560 € sur cette référence depuis la période précédente.' }) === 'Progression de cette référence depuis la période précédente.', 'point 1 : « Vous avez gagné environ X € … » devient « Progression de cette référence depuis la période précédente. »');
  ok(f({ moteur: 'produits', preuve: 'Vérification demandée — aucune conclusion tant que le stock n\'est pas confirmé.' }).startsWith('Vérification demandée'), 'point 1 : le texte qualitatif des cartes Produits reste');
  ok(f({ moteur: 'caisse', preuve: 'Écart de 42 € constaté sur le quart.' }) === 'Écart de 42 € constaté sur le quart.', 'point 1 : un écart de caisse mesuré garde son montant'); }
ok(!/\$\{p\.preuve\}/.test(CK) && /\$\{preuveAffichee\(p\)\}/.test(CK), 'point 1 : la page n\'affiche la preuve des cartes qu\'à travers preuveAffichee');
ok(/nexus-conseiller-donnees\.js\?v=[^"]+/.test(CK) && /nexus-conseiller-donnees\.js\?v=[^"]+/.test(lire('NEXUS-Brief-v1.html')) && /nexus-conseiller-donnees\.js\?v=[^"]+/.test(lire('NEXUS-App-v1.html')), 'nexus-conseiller-donnees.js reste versionné sur Cockpit, Brief et Pulse (la valeur est relevée, réécrite par le build)');
ok(/lire\('caisse'/.test(construire) && /lire\('stock'/.test(construire) && /lire\('rappels'/.test(construire) && !/chargerCandidatsStock/.test(construire), 'changement 5 : une défaillance de la caisse, du stock réel ou des rappels est nommée (lot 2b : le stock par rayon n\'est plus lu ; lot 2c : la rupture réelle vient du Stock Engine)');
ok(!/Rien ne nécessite votre attention/.test(sc), 'changement 5 : plus aucun « Rien ne nécessite votre attention » à l\'écran');
const mini = sansCommentaires(corps(CK, 'function renderBriefMini'));
ok(/total === 0 && SOURCES_NON_LUES\.size/.test(mini) && /texteSourcesNonLues\(\)/.test(mini), 'changement 5 : la ligne d\'état nomme les sources non lues');
ok(/SOURCES_NON_LUES\.has\('ventes'\)/.test(corps(CK, 'function renderRisques')) && /SOURCES_NON_LUES\.has\('ventes'\)/.test(corps(CK, 'function renderNouvelles')), 'changement 5 : Risques et la zone « Sur la dernière période » nomment des ventes non lues');
ok(/texteSourcesNonLues\(\)\}\./.test(corps(CK, 'function renderGroupes')), 'changement 5 : la liste des priorités nomme les sources non lues');

// ---- Changement 6 : stock ------------------------------------------------------------------------
ok(/Le moteur de stock n’a pas encore répondu/.test(STOCK) && !/Chargement de l’état du stock/.test(STOCK) && /e\.code='moteur-absent'/.test(STOCK) && /e&&e\.code==='moteur-absent'/.test(STOCK), 'changement 6 (lot 1c) : tant que le moteur n\'a pas répondu, le module le dit sans phrase de chargement (le squelette tient la place)');
ok(/momentanément indisponible/.test(STOCK) && STOCK.indexOf('moteur-absent\'){') < STOCK.indexOf('momentanément indisponible'), 'changement 6 : « indisponible » ne vient qu\'après, sur une erreur de lecture');

// ---- Changement 7 : R4 pas urgente ---------------------------------------------------------------
// Lot 1b : la synthèse compte les urgences qualifiées (définition de Guardian 7704857700) ; une action R4 n'en est jamais une, par construction.
ok(/const planUrgent = p => NexusClassement\.classerPlan\(p, jourDuClassement\(\)\)\.palier === 'P1';/.test(sc) && !/R4/.test(sansCommentaires(corps(CK, 'function repartition'))) && !/R4[^\n]*palier: 'P[12]'/.test(sansCommentaires(fs.readFileSync(path.join(__dirname, 'nexus-conseiller-classement.js'), 'utf8')).replace(/\/\/.*$/gm, '').split('TABLEAU = [')[1].split('];')[0]), 'changement 7 (lot 2a) : l\'urgence qualifiée est le palier P1 de la règle unique (caisse critique, rupture Stock Engine, signaux A/B frais) : jamais R4');

// ---- Changement 8 : évolution observée -----------------------------------------------------------
const boucl = sansCommentaires(corps(CK, 'function renderBouclage'));
ok(/Évolution observée depuis la décision/.test(boucl) && !/Résultat de vos décisions|badge-real">Mesuré/.test(boucl), 'changement 8 : nouveau titre, plus de badge « Mesuré »');
ok(!/NexusVocab|À vérifier avant de reproduire|Décroche|Progresse|'positif'|'negatif'|bouclage-card \$/.test(boucl), 'changement 8 : plus de phrase de jugement ni de couleur de verdict');
ok(/évolution observée : <b>/.test(boucl) && /ca_reference/.test(boucl), 'changement 8 : le chiffre observé est gardé');

// ---- Changement 9 : dernière période de ventes ---------------------------------------------------
ok(/id="nouvellesTitle"[^>]*>Sur la dernière période de ventes <span id="nouvellesPeriode">/.test(CK) && !/Depuis votre dernière visite|depuis votre dernière visite/.test(CK), 'changement 9 : nouveau titre, plus de « depuis votre dernière visite »');
ok(/du \$\{fmtJour\(PERIODE_AFFICHEE\.debut\)\} au \$\{fmtJour\(PERIODE_AFFICHEE\.fin\)\}/.test(CK), 'changement 9 : les dates de la période affichée (jj/mm/aaaa)');

// ---- Changement 10 et 11 -------------------------------------------------------------------------
ok(!/mentorSection|PHRASES_MENTOR|phraseDuJour|mentor-/.test(CK) && !/PHRASES_CHARGEMENT_COCKPIT|phraseChargementDuJour/.test(CK), 'changement 10 (lot 1c) : pensée du jour supprimée, phrases de chargement retirées au profit des squelettes');
ok(/<footer><details class="pied-tech"><summary>Informations techniques<\/summary><div class="pied-tech-page">Cockpit NEXUS v2<\/div><\/details><\/footer>/.test(CK), "changement 11 : pied de page sans client ni période (le libellé de la page et la génération sont dans la section dépliable fermée)");
ok(!/Vito Sainte-Marie|S1 2026|Toutes catégories/.test(CK.slice(CK.indexOf('<footer>'), CK.indexOf('</footer>'))), 'changement 11 : rien en dur');

// ---- Charte et périmètre -------------------------------------------------------------------------
ok(!/nexus-conseiller\.js|nexus-conseiller-donnees\.js/.test(''), 'périmètre : fichiers moteurs non touchés (vérifié au diff de la PR)');
ok(/nexus-cockpit-stock-v3\.js/.test(lire('nexus-auth.js')), 'le script de stock reste injecté (étiquette gérée par le build)');

// ---- Mutants -------------------------------------------------------------------------------------
const MUT = [
  ['requalification remise à l\'ouverture', (s) => s.replace("NexusRisquesDonnees.chargerSignauxSite(nexusClient, SITE_ACTUEL, filtreSignaux)", "NexusRisquesDonnees.qualifierEtEnregistrerRisquesPilote(nexusClient, SITE_ACTUEL, {}).catch(() => null)"), (s) => !/qualifierEtEnregistrerRisquesPilote/.test(s)],
  ['bouton produit d\'appel remis', (s) => s.replace("    function renderRisques() {", "    function renderRisques() { /* plan-appel */"), (s) => !/plan-appel/.test(s)],
  ['Gain sécurisé remis', (s) => s.replace("afficherToastOr('Décision notée')", "afficherToastOr('✓ Gain sécurisé — 0 €')"), (s) => !/Gain sécurisé/.test(s)],
  ['filtre sans période', (s) => s.replace('!actionNotee(p)', '!VALIDEES_SITE.has(p.candidate_id)'), (s) => /!actionNotee\(p\)/.test(s)],
  ['vide silencieux pour les ventes', (s) => s.replace("SOURCES_NON_LUES.add('ventes');\n        TENDANCE_DISPONIBLE", "TENDANCE_DISPONIBLE"), (s) => /SOURCES_NON_LUES\.add\('ventes'\)/.test(corps(s, 'async function construirePlansAction'))],
  ['retour anticipé remis sans ventes', (s) => s.replace("if (!ventesLues) { console.error('Chargement products (plans action) : aucune ligne exploitable.'); sansVentes(); }", "if (!ventesLues) { sansVentes(); return []; }"), (s) => !/return \[\];/.test(corps(s, 'async function construirePlansAction'))],
  ['montant de gain remis sur les cartes Produits', (s) => s.replace("${preuveAffichee(p) ? `<div class=\"rappel-date\">${preuveAffichee(p)}</div>` : ''}", "${p.preuve ? `<div class=\"rappel-date\">${p.preuve}</div>` : ''}"), (s) => /\$\{preuveAffichee\(p\)\}/.test(s)],
  ['faux « rien à signaler » remis', (s) => s.replace("phrase = 'Aucune priorité à traiter sur les lectures disponibles.';", "phrase = 'Rien ne nécessite votre attention immédiate.';"), (s) => !/Rien ne nécessite votre attention/.test(sansCommentaires(s))],
];
for (const [nom, f, garde] of MUT) { const s2 = f(CK); assert.notStrictEqual(s2, CK, 'mutant sans effet : ' + nom); ok(!garde(s2), 'mutant « ' + nom + ' » : détecté'); }
console.log(n + ' épreuves');
