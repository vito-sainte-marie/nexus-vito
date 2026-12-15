// Cockpit, lot 2, incrément 2a : la règle unique de classement (nexus-conseiller-classement.js) et son câblage dans la page.
// Fiche docs/conception/cockpit/fiche-lot-2.md ; réponses de Guardian 7708564110 (paliers P1 à P4, ordre stable partout, fraîcheur de 30 jours conservée).
// Aucune épreuve ne fige un ?v= (le build les réécrit).
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const ETATS = require('./nexus-etats-conseiller.js');
const MOD = lire('nexus-conseiller-classement.js');
const PAGE = lire('NEXUS-Cockpit-v2.html');
const sansComm = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');

function charger(src) {
  const avert = [];
  const g = vm.createContext({ console: { warn: (m) => avert.push(m), error() {}, log() {} }, NexusEtatsConseiller: ETATS, Number, String, Date, Math, Array, Object, RegExp });
  vm.runInContext(src, g);
  return { C: g.NexusClassement, avert };
}
const P = (id, moteur, ruleId, etat, extra) => Object.assign({ candidate_id: id, moteur, ruleId, etat, impact_eur: 0 }, extra || {});
const S = (id, niveau, conf, det, impact) => ({ id, niveau, niveau_confiance: conf, derniere_detection_le: det, impact_mesure_eur: impact || 0 });
const AUJ = '2026-12-14';
const jourMoins = (k) => { const d = new Date(Date.UTC(2026, 11, 14 - k)); return d.toISOString().slice(0, 10) + 'T12:00:00Z'; };

function verifier(src) {
  const { C, avert } = charger(src);
  const res = []; const v = (m, c) => res.push([m, !!c]);
  const cl = (p) => { const r = C.classerPlan(p, AUJ); return r.palier + '/' + r.groupe; };
  // 1. matrice moteur × état → palier / groupe
  v('caisse critique : P1, Agir', cl(P('c1', 'caisse', 'R-CAISSE-ECART', '🔴 CRITIQUE')) === 'P1/agir');
  v('caisse à vérifier : P2, Agir (pas une urgence)', cl(P('c2', 'caisse', 'R-CAISSE-ECART', '🟡 À VÉRIFIER')) === 'P2/agir');
  v('rupture réelle comptée il y a 7 jours : P1, Agir', cl(P('s1', 'stock', 'R-STOCK-REEL-RUPTURE', '📦 RUPTURE OBSERVÉE', { stock_date: jourMoins(7) })) === 'P1/agir');
  v('rupture réelle comptée il y a 8 jours : P3, Organiser', cl(P('s1b', 'stock', 'R-STOCK-REEL-RUPTURE', '📦 À COMPTER', { stock_date: jourMoins(8) })) === 'P3/organiser');
  v('rupture réelle sans date de comptage : jamais une urgence', cl(P('s1c', 'stock', 'R-STOCK-REEL-RUPTURE', '📦 RUPTURE OBSERVÉE')) === 'P3/organiser');
  v('comptage de rayon : P3, Organiser', cl(P('s2', 'stock', 'R-STOCK-RAYON', '📦 À COMPTER')) === 'P3/organiser');
  v('stock théorique à vérifier : P3, Organiser', cl(P('s3', 'stock', 'R-STOCK-THEORIQUE-VERIFIER', '📦 À VÉRIFIER')) === 'P3/organiser');
  v('écart de stock comparable : P3, Organiser', cl(P('s4', 'stock', 'R-STOCK-ECART-COMPARABLE', '📦 ÉCART')) === 'P3/organiser');
  v('rappel en retard : P3, Organiser', cl(P('r1', 'rappel', 'RAPPEL-MANUEL', '⚠️ RAPPEL EN RETARD')) === 'P3/organiser');
  v('rappel à venir : P3, Organiser', cl(P('r2', 'rappel', 'RAPPEL-MANUEL', '📌 RAPPEL')) === 'P3/organiser');
  const horsC = (p) => { const r = C.classerPlan(p, AUJ); return r.hors === true && r.groupe === null && r.palier === null && r.connu === true; };
  v('R4 : hors Cockpit (lot 4a, A3), connu du tableau, jamais une urgence', horsC(P('p1', 'produits', 'R4-RENFORT-A', '🔥 À AGIR', { impact_eur: 5000 })) && C.horsCockpit(P('p1', 'produits', 'R4-RENFORT-A', '🔥 À AGIR'), AUJ));
  v('R3 : hors Cockpit (lot 4a, A4)', horsC(P('p2', 'produits', 'R3-HAUSSE', '📈 OPPORTUNITÉ', { impact_eur: 5000 })));
  v('R2 d\'au moins 100 € : P3, Développer ; sous 100 € : hors Cockpit (seuil provisoire de 100 €, A2)', cl(P('p3', 'produits', 'R2-BAISSE', '🟡 À SURVEILLER', { impact_eur: 100 })) === 'P3/developper' && cl(P('p3', 'produits', 'R2-BAISSE', '🟡 À SURVEILLER', { impact_eur: 407.5 })) === 'P3/developper' && horsC(P('p4', 'produits', 'R2-BAISSE', '🟡 À SURVEILLER', { impact_eur: 99.99 })) && horsC(P('p5', 'produits', 'R2-BAISSE', '🟡 À SURVEILLER')) && C.SEUIL_DEVELOPPER_EUR === 100 && C.PLAFOND_DEVELOPPER === 5);
  const sept = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((x, i) => P('R2-' + x, 'produits', 'R2-BAISSE', '🟡 À SURVEILLER', { impact_eur: 100 + i * 10 }));
  const dev = C.selectionnerDeveloppement(sept.concat([P('R3', 'produits', 'R3-HAUSSE', '📈 OPPORTUNITÉ', { impact_eur: 9999 }), P('R4', 'produits', 'R4-RENFORT-A', '🔥 À AGIR', { impact_eur: 9999 }), P('R2-petit', 'produits', 'R2-BAISSE', '🟡 À SURVEILLER', { impact_eur: 50 })]), AUJ).map((p) => p.candidate_id).join(',');
  v('Développer : cinq au plus, R2 d\'au moins 100 € seulement, par montant décroissant (jamais R3, R4 ni une petite baisse)', dev === 'R2-g,R2-f,R2-e,R2-d,R2-c');
  v('Développer : le résultat ne dépend pas de l\'ordre d\'entrée', C.selectionnerDeveloppement(sept.slice().reverse(), AUJ).map((p) => p.candidate_id).join(',') === dev);
  ['marge', 'scanner_tarifaire', 'tempo', 'advisor', 'fdj', 'coach', 'commande_carburant'].forEach((m) => v('moteur ' + m + ' : P4, Suivre (comme avant)', cl(P('x-' + m, m, 'X', '')) === 'P4/suivre'));
  // 2. signaux : fraîcheur de 30 jours conservée (J-29 oui, J-30 non, sans date non)
  const sg = (s) => { const r = C.classerSignal(s, AUJ); return r.palier + '/' + r.groupe; };
  v('signal anomalie A à J-29 : P1, Agir', sg(S('a', 'anomalie', 'A', jourMoins(29))) === 'P1/agir');
  v('signal risque avéré B à J-0 : P1, Agir', sg(S('b', 'risque_avere', 'B', jourMoins(0))) === 'P1/agir');
  v('signal anomalie A à J-30 : P4, Suivre', sg(S('c', 'anomalie', 'A', jourMoins(30))) === 'P4/suivre');
  v('signal anomalie A à J-31 : P4, Suivre', sg(S('d', 'anomalie', 'A', jourMoins(31))) === 'P4/suivre');
  v('signal anomalie A sans date : P4, Suivre', sg(S('e', 'anomalie', 'A', null)) === 'P4/suivre');
  v('signal moins grave A ou B : P2, Agir (sans urgence, même ancien)', sg(S('f', 'signal_faible', 'A', jourMoins(2))) === 'P2/agir' && sg(S('g', 'signal_faible', 'B', jourMoins(90))) === 'P2/agir');
  v('signal de confiance C ou D : P4, Suivre', sg(S('h', 'anomalie', 'C', jourMoins(1))) === 'P4/suivre' && sg(S('i', 'risque_avere', 'D', jourMoins(1))) === 'P4/suivre');
  v('âge en jours : bords lisibles', C.ageJours('2026-12-14T08:00:00Z', AUJ) === 0 && C.ageJours('2026-11-14', AUJ) === 30 && C.ageJours('n’importe quoi', AUJ) === null && C.ageJours('2026-12-14', null) === null);
  // 3. exhaustivité : tout moteur et tout ruleId que les normaliseurs produisent est dans le tableau
  const srcN = lire('nexus-conseiller.js') + '\n' + lire('nexus-conseiller-stock-v3.js');
  const moteurs = new Set([...srcN.matchAll(/moteur: *'([a-z_]+)'/g)].map((m) => m[1]).concat([...srcN.matchAll(/moteur:'([a-z_]+)'/g)].map((m) => m[1])));
  const regles = new Set([...srcN.matchAll(/ruleId: *'([A-Za-z0-9_-]+)'/g)].map((m) => m[1]).concat([...srcN.matchAll(/ruleId:'([A-Za-z0-9_-]+)'/g)].map((m) => m[1])));
  v('les normaliseurs produisent bien des moteurs et des règles à vérifier (garde contre une extraction vide)', moteurs.size >= 10 && regles.size >= 8);
  v('chaque moteur produit par un normaliseur est connu du tableau', [...moteurs].every((m) => C.TABLEAU.some((r) => r.moteur === m)));
  v('chaque règle littérale produite est connue de son moteur', [...regles].filter((r) => !/^R[2-4]|^S1-|^R5|^R6/.test(r)).every((r) => C.connu(/^R-CAISSE/.test(r) ? 'caisse' : /^R-STOCK/.test(r) ? 'stock' : /^RAPPEL/.test(r) ? 'rappel' : /^COMMANDE/.test(r) ? 'commande_carburant' : '?', r)));
  // 4. candidat inconnu : Suivre avec avertissement, jamais Agir ni urgence
  const inc = C.classerPlan(P('z', 'moteur_futur', 'R-NOUVEAU', '🔥 À AGIR'));
  v('moteur inconnu : P4, Suivre, avertissement, connu = faux', inc.palier === 'P4' && inc.groupe === 'suivre' && inc.connu === false && avert.some((a) => /moteur_futur/.test(a)));
  v('ruleId inconnu d\'un moteur nommé : même traitement', C.classerPlan(P('z2', 'caisse', 'R-AUTRE', '🔴 CRITIQUE')).palier === 'P4');
  // 5. ordre : palier, rang du tableau, impact décroissant, identifiant ; indépendant de l'entrée et du jour
  const jeu = [
    P('P-R2', 'produits', 'R2-BAISSE', '🟡 À SURVEILLER', { impact_eur: 900 }), P('C-V1', 'caisse', 'R-CAISSE-ECART', '🟡 À VÉRIFIER', { impact_eur: 10 }), P('C-K2', 'caisse', 'R-CAISSE-ECART', '🔴 CRITIQUE', { impact_eur: 50 }),
    P('C-K1', 'caisse', 'R-CAISSE-ECART', '🔴 CRITIQUE', { impact_eur: 200 }), P('R-A', 'rappel', 'RAPPEL-MANUEL', '📌 RAPPEL'), P('R-B', 'rappel', 'RAPPEL-MANUEL', '⚠️ RAPPEL EN RETARD'),
    P('P-R4', 'produits', 'R4-RENFORT-A', '🔥 À AGIR', { impact_eur: 5 }), P('S-U', 'stock', 'R-STOCK-REEL-RUPTURE', '📦 RUPTURE OBSERVÉE', { stock_date: jourMoins(1) }), P('C-K3', 'caisse', 'R-CAISSE-ECART', '🔴 CRITIQUE', { impact_eur: 50 }),
  ];
  const ordre = (l) => C.ordonnerPlans(l, AUJ).map((p) => p.candidate_id).join(',');
  const attendu = 'C-K1,C-K2,C-K3,S-U,C-V1,P-R2,R-B,R-A,P-R4';
  v('ordre attendu : P1 (rang, impact décroissant, identifiant), P2, puis P3 (rang du tableau puis impact : R2 à 900 € avant le rappel en retard, puis le rappel à venir), puis le plan hors Cockpit (R4) en dernier', ordre(jeu) === attendu);
  let stable = true; for (let t = 0; t < 40; t++) { const m = jeu.slice(); for (let i = m.length - 1; i > 0; i--) { const j = (t * 7 + i * 13) % (i + 1); [m[i], m[j]] = [m[j], m[i]]; } if (ordre(m) !== attendu) stable = false; }
  v('l\'ordre ne dépend pas de l\'ordre d\'entrée (40 permutations)', stable);
  const memoDate = Date; let tousJours = true; for (const d of ['2026-12-14T08:00:00Z', '2027-03-02T08:00:00Z']) { const D = class extends memoDate { constructor(...a) { super(...(a.length ? a : [d])); } static now() { return new memoDate(d).getTime(); } }; const sauve = global.Date; global.Date = D; try { if (ordre(jeu) !== attendu) tousJours = false; } finally { global.Date = sauve; } }
  v('l\'ordre ne dépend pas du jour (aucune graine du jour)', tousJours);
  v('le tri ne modifie pas la liste d\'entrée', (() => { const c = jeu.map((p) => p.candidate_id).join(','); ordre(jeu); return jeu.map((p) => p.candidate_id).join(',') === c; })());
  const sigs = [S('s-b', 'anomalie', 'A', jourMoins(5), 10), S('s-a', 'anomalie', 'A', jourMoins(5), 10), S('s-new', 'anomalie', 'B', jourMoins(1), 1), S('s-imp', 'risque_avere', 'A', jourMoins(5), 99), S('s-vieux', 'anomalie', 'A', jourMoins(40), 500), S('s-faible', 'signal_faible', 'A', jourMoins(1), 0)];
  v('signaux : urgents par détection récente, puis impact, puis identifiant ; puis Agir ; puis Suivre', C.ordonnerSignaux(sigs, AUJ).map((s) => s.id).join(',') === 's-new,s-imp,s-a,s-b,s-faible,s-vieux');
  v('signaux : indépendant de l\'ordre d\'entrée', C.ordonnerSignaux(sigs.slice().reverse(), AUJ).map((s) => s.id).join(',') === 's-new,s-imp,s-a,s-b,s-faible,s-vieux');
  // 6. pureté du module
  const code = sansComm(src);
  v('module pur : aucune lecture, aucune écriture, aucun hasard, aucune horloge cachée', !/\.from\(|\.rpc\(|fetch\(|\.insert\(|\.update\(|\.upsert\(|\.delete\(|Math\.random|new Date\(|Date\.now|localStorage|nexusClient/.test(code));
  return res;
}
const ref = verifier(MOD); ref.forEach(([m, c]) => ok(c, m));

// ---- Câblage dans la page ----------------------------------------------------------------------------------
const pc = sansComm(PAGE);
const entete = PAGE.slice(0, PAGE.indexOf('<body>'));
ok(/<script src="nexus-conseiller-classement\.js\?v=[^"]+"><\/script>/.test(PAGE) && PAGE.indexOf('nexus-conseiller-classement.js') > PAGE.indexOf('nexus-etats-conseiller.js') && PAGE.indexOf('nexus-conseiller-classement.js') < PAGE.indexOf('const GROUPES = ['), 'la page charge le module de classement après les états du Conseiller et avant son premier usage');
ok(/const planUrgent = p => NexusClassement\.classerPlan\(p, jourDuClassement\(\)\)\.palier === 'P1';/.test(pc) && /const groupePlan = p => NexusClassement\.classerPlan\(p, jourDuClassement\(\)\)\.groupe;/.test(pc) && /const signalUrgent = s => NexusClassement\.classerSignal\(s, jourDuClassement\(\)\)\.palier === 'P1';/.test(pc) && /const groupeSignal = s => NexusClassement\.classerSignal\(s, jourDuClassement\(\)\)\.groupe;/.test(pc), 'urgence et groupe de la page = palier et groupe de la règle unique');
ok(!/GROUPE_PAR_MOTEUR|estCaisseCritique|estRuptureStock|FRAICHEUR_JOURS|function ageJours|signalFrais|signalGraveAB/.test(pc), 'la page ne porte plus aucune règle de classement : ni groupe par moteur, ni périmètre d\'urgence, ni fraîcheur');
ok(!/fusionnerEtSelectionner|genererGraineJour|ordonnerPriorites/.test(pc), 'Cockpit n\'utilise plus la fusion à graine du jour');
ok(/const assembler = \(cStock\) => NexusClassement\.ordonnerPlans\(\[\]\.concat\(candidatsProduitsNormalises, candidatsCaisse, cStock, rappelsRepartis\.plans, candidatsDatesCourtes\), jourDuClassement\(\)\);/.test(pc), 'les plans sont rendus dans l\'ordre de la règle : produits, caisse, stock et rappels y entrent tous');
ok(/JOUR_STATION = await pJour;/.test(pc), 'la fraîcheur se compte sur le jour de la station, avec le jour de l\'appareil en repli');
ok(!/MAX_URGENCES/.test(pc) && !/Voir les \$\{autres\.length\} autres urgences/.test(pc), 'lot 4b : plus de plafond, toutes les urgences sont visibles');
['NEXUS-App-v1.html', 'NEXUS-Brief-v1.html'].forEach((f) => ok(!/nexus-conseiller-classement|NexusClassement/.test(lire(f)), f + ' ne charge pas la règle (Pulse et Brief gardent leur classement jusqu\'à leur lot)'));
ok(lire('test_cockpit_isolation_site_20261214.js').includes("'NEXUS-Cockpit-v2.html'") && !/\.from\(|\.rpc\(/.test(sansComm(MOD)), 'aucune lecture nouvelle : le module n\'appelle ni .from ni .rpc (l\'épreuve d\'isolation reste la garde des lectures)');

// ---- Mutants ----------------------------------------------------------------------------------------------
const rep = (a, b) => (s) => { if (!s.includes(a)) throw new Error('motif absent : ' + a); return s.replace(a, b); };
const MUT = [
  ['une caisse à vérifier devient urgente', rep("ruleId: 'R-CAISSE-ECART', quand: 'urgent', palier", "ruleId: 'R-CAISSE-ECART', palier")],
  ['la rupture réelle sort des urgences', rep("ruleId: 'R-STOCK-REEL-RUPTURE', quand: 'recent7', palier: 'P1'", "ruleId: 'R-STOCK-REEL-RUPTURE', quand: 'recent7', palier: 'P3'")],
  ['un rappel en retard passe dans Agir', rep("quand: 'retard',   palier: 'P3', groupe: 'organiser'", "quand: 'retard',   palier: 'P3', groupe: 'agir'")],
  ['les produits passent dans Suivre', (s) => s.replace(/groupe: 'developper'/g, "groupe: 'suivre'")],
  ['R4 revient dans Cockpit', rep("{ moteur: 'produits', ruleId: 'R4-RENFORT-A',                    palier: null, groupe: null, rang: 9 }", "{ moteur: 'produits', ruleId: 'R4-RENFORT-A',                    palier: 'P3', groupe: 'developper', rang: 1 }")],
  ['R3 revient dans Cockpit', rep("{ moteur: 'produits', ruleId: 'R3-HAUSSE',                       palier: null, groupe: null, rang: 9 }", "{ moteur: 'produits', ruleId: 'R3-HAUSSE',                       palier: 'P3', groupe: 'developper', rang: 1 }")],
  ['les petites baisses R2 reviennent', rep("{ moteur: 'produits', ruleId: 'R2-BAISSE',                       palier: null, groupe: null, rang: 9 }", "{ moteur: 'produits', ruleId: 'R2-BAISSE',                       palier: 'P3', groupe: 'developper', rang: 1 }")],
  ['seuil de Développer à 0', rep('const SEUIL_DEVELOPPER_EUR = 100;', 'const SEUIL_DEVELOPPER_EUR = 0;')],
  ['plafond de Développer à 6', rep('const PLAFOND_DEVELOPPER = 5;', 'const PLAFOND_DEVELOPPER = 6;')],
  ['Développer sans plafond', rep('.slice(0, PLAFOND_DEVELOPPER)', '')],
  ['seuil exclusif (100 € exclu)', rep("return (Number(p.impact_eur) || 0) >= SEUIL_DEVELOPPER_EUR;", "return (Number(p.impact_eur) || 0) > SEUIL_DEVELOPPER_EUR;")],
  ['un candidat inconnu entre dans Agir', rep("return { palier: 'P4', groupe: 'suivre', rang: 9, connu: false };", "return { palier: 'P2', groupe: 'agir', rang: 9, connu: false };")],
  ['un candidat inconnu entre sans avertissement', rep("avertir('plan:'", "(function () {})('plan:'")],
  ['fraîcheur de 31 jours', rep('const FRAICHEUR_JOURS = 30;', 'const FRAICHEUR_JOURS = 31;')],
  ['fraîcheur de 29 jours', rep('const FRAICHEUR_JOURS = 30;', 'const FRAICHEUR_JOURS = 29;')],
  ['un signal sans date reste une urgence', rep('return a !== null && a < FRAICHEUR_JOURS;', 'return a === null || a < FRAICHEUR_JOURS;')],
  ['la fraîcheur est ignorée', rep('signalGraveAB(s) && signalFrais(s, aujourdhui) ?', 'signalGraveAB(s) ?')],
  ['la confiance C devient urgente', rep('const confianceAB = s => /^[AB]$/i', 'const confianceAB = s => /^[ABC]$/i')],
  ['un signal ancien et grave reste dans Agir', rep(': (confianceAB(s) && !signalGraveAB(s)) ? REGLES_SIGNAL.agir', ': confianceAB(s) ? REGLES_SIGNAL.agir')],
  ['un signal moins grave passe dans Suivre', rep("agir:     { palier: 'P2', groupe: 'agir'", "agir:     { palier: 'P2', groupe: 'suivre'")],
  ['le rang du tableau est ignoré', rep('a.c.rang - b.c.rang\n      || impactPlan', '0\n      || impactPlan')],
  ['l\'impact croissant', rep('impactPlan(b.x) - impactPlan(a.x)', 'impactPlan(a.x) - impactPlan(b.x)')],
  ['l\'identifiant n\'est plus le dernier départage', rep("|| cmpTexte(String(a.x.candidate_id), String(b.x.candidate_id));", '|| 0;')],
  ['signaux : la détection la plus ancienne d\'abord', rep('cmpTexte(jourDe(b.x.derniere_detection_le), jourDe(a.x.derniere_detection_le))', 'cmpTexte(jourDe(a.x.derniere_detection_le), jourDe(b.x.derniere_detection_le))')],
  ['une graine du jour revient', rep("const impactPlan = p =>", "const alea = () => Math.random();\n  const impactPlan = p =>")],
  ['le tri modifie la liste d\'entrée', rep("return (plans || []).map(x => ({ x, c: classerPlan(x, aujourdhui) }))", "plans.reverse(); return (plans || []).map(x => ({ x, c: classerPlan(x, aujourdhui) }))")],
  ['un moteur est retiré du tableau', rep("    { moteur: 'tempo',              palier: 'P4', groupe: 'suivre', rang: 2 },\n", '')],
  ['le module lit la base', rep("const PALIERS = ['P1'", "const lecture = (c) => c.from('products');\n  const PALIERS = ['P1'")],
];
MUT.forEach(([nom, f]) => { const s2 = f(MOD); ok(s2 !== MOD && (() => { try { return verifier(s2).some(([, c]) => !c); } catch (e) { return true; } })(), 'mutant « ' + nom + ' » : détecté'); });
// Mutants de câblage (page)
const MUTP = [
  ['la page réintroduit la fusion à graine du jour', rep('const assembler = (cStock) => NexusClassement.ordonnerPlans([].concat(candidatsProduitsNormalises, candidatsCaisse, cStock, rappelsRepartis.plans, candidatsDatesCourtes), jourDuClassement());', 'const assembler = (cStock) => NexusConseiller.fusionnerEtSelectionner([candidatsProduitsNormalises, candidatsCaisse, cStock, candidatsRappels], { n: 99, site: SITE_ACTUEL, jour: JOUR_STATION });')],
  ['la page redécide du groupe', rep("const groupePlan = p => NexusClassement.classerPlan(p, jourDuClassement()).groupe;", "const GROUPE_PAR_MOTEUR = {}; const groupePlan = p => GROUPE_PAR_MOTEUR[p.moteur] || 'suivre';")],
  ['les stocks sortent de la liste', rep('candidatsCaisse, cStock, rappelsRepartis.plans, candidatsDatesCourtes), jourDuClassement());', 'candidatsCaisse, candidatsRappels, candidatsDatesCourtes), jourDuClassement());')],
];
MUTP.forEach(([nom, f]) => { const s2 = f(PAGE); ok(s2 !== PAGE && (() => { const pc2 = sansComm(s2);
  return !(/const groupePlan = p => NexusClassement\.classerPlan\(p, jourDuClassement\(\)\)\.groupe;/.test(pc2) && !/GROUPE_PAR_MOTEUR|fusionnerEtSelectionner/.test(pc2) && /candidatsProduitsNormalises, candidatsCaisse, candidatsStock, rappelsRepartis\.plans, candidatsDatesCourtes\), jourDuClassement\(\)\);/.test(pc2)); })(), 'mutant de câblage « ' + nom + ' » : détecté'); });
console.log('\n' + n + ' épreuves');
