// Tempo V2, carte Boutique branchée sur le résultat OFFICIEL de la station (S2-Boutique, #409, arbitrages A1 et D).
// Aucun accès réseau : les réponses de resultats_lire_courant sont des jeux écrits ici, au format de la fonction serveur.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
let echecs = 0;
function t(nom, fn) { try { fn(); console.log('  ok   ' + nom); } catch (e) { echecs++; process.exitCode = 1; console.log('  FAIL ' + nom + '\n       ' + e.message); } }

const w = {}; const g = { window: w, console, globalThis: null }; g.globalThis = g; vm.createContext(g);
vm.runInContext(lire('nexus-periodes.js'), g); w.NexusJoursFeries = require('./nexus-jours-feries.js'); g.NexusJoursFeries = w.NexusJoursFeries;
vm.runInContext(lire('nexus-marge-officielle.js'), g); vm.runInContext(lire('nexus-tempo.js'), g);
const T = g.NexusTempo || w.NexusTempo;
const page = lire('NEXUS-Tempo-v2.html');

const ligne = (indicateur, etat, valeur) => ({ indicateur, dimension: '@station', etat, valeur, unite: null, constat: null });
const lot = (lignes) => ({ lot_id: 'x', generation: 1, periode_close: false, publie_le: '2026-12-03T15:00:00Z', somme_controle: 'x', lignes });
const complet = (etat, jc, jm, sansMarge) => lot([
  ligne('marge_estimee_pmp', etat, 160), ligne('ca_commercial_ht', etat, 350), ligne('taux_marge', etat, 45.71),
  ligne('jours_couverts', jc ? 'mesure' : 'non_mesure', jc || null), ligne('jours_du_mois', 'mesure', jm),
  ligne('chevauchements_imports', 'mesure', 0), ligne('lignes_a_qualifier', etat, 0), ligne('lignes_sans_marge', 'mesure', sansMarge || 0)]);
const vide = lot([ligne('marge_estimee_pmp', 'non_mesure', null), ligne('ca_commercial_ht', 'non_mesure', null), ligne('chevauchements_imports', 'mesure', 0)]);
const chev = lot([ligne('marge_estimee_pmp', 'non_mesure', null), ligne('ca_commercial_ht', 'non_mesure', null), ligne('chevauchements_imports', 'mesure', 2)]);
const R = (mois, data, error) => ({ mois, data: data || null, error: error || null });

t('mois récents : trois mois, du plus récent au plus ancien, passage d\'année', () => {
  const J = JSON.stringify;
  assert.strictEqual(J(T.moisRecents('2026-12-03', 3)), J(['2026-12', '2026-11', '2026-10']));
  assert.strictEqual(J(T.moisRecents('2027-01-15', 3)), J(['2027-01', '2026-12', '2026-11']));
  assert.strictEqual(J(T.moisRecents('n\'importe quoi', 3)), '[]');
});
t('A1 : un mois complet mesuré donne marge 160, CA 350, taux 45,71 %, 30 jours sur 30', () => {
  const c = T.carteBoutiqueOfficielle([R('2026-11', complet('mesure', 30, 30))]);
  assert.strictEqual(c.etat, 'ok'); assert.strictEqual(c.couvertureIncomplete, false); assert.strictEqual(c.lignesSansMarge, 0);
  assert.strictEqual(c.marge, 160); assert.strictEqual(c.ca, 350); assert.ok(Math.abs(c.taux - 0.4571) < 1e-9);
  assert.strictEqual(c.debut, '2026-11-01'); assert.strictEqual(c.fin, '2026-11-30');
});
t('A1 : un mois partiel dit « N jours sur M » et reste affiché', () => {
  const c = T.carteBoutiqueOfficielle([R('2026-11', complet('partiel', 21, 30))]);
  assert.strictEqual(c.etat, 'ok'); assert.strictEqual(c.couvertureIncomplete, true); assert.strictEqual(c.lignesSansMarge, 0); assert.strictEqual(c.joursCouverts, 21); assert.strictEqual(c.joursDuMois, 30);
});
t('partiel : un mois entièrement couvert dont des lignes n\'ont pas de marge n\'est PAS une couverture incomplète', () => {
  const c = T.carteBoutiqueOfficielle([R('2026-11', complet('partiel', 30, 30, 3))]);
  assert.strictEqual(c.etat, 'ok'); assert.strictEqual(c.couvertureIncomplete, false); assert.strictEqual(c.lignesSansMarge, 3);
  assert.strictEqual(c.joursCouverts, 30); assert.strictEqual(c.joursDuMois, 30);
});
t('partiel : les deux causes ensemble restent distinctes', () => {
  const c = T.carteBoutiqueOfficielle([R('2026-11', complet('partiel', 21, 30, 2))]);
  assert.strictEqual(c.couvertureIncomplete, true); assert.strictEqual(c.lignesSansMarge, 2);
});
t('page : « Mois partiel : N jours sur M » seulement si la couverture est incomplète ; les lignes sans marge ont leur texte', () => {
  assert.ok(/mi\.couvertureIncomplete \? 'Mois partiel : ' \+ mi\.joursCouverts/.test(page));
  assert.ok(/pluriel\(mi\.lignesSansMarge, 'ligne sans marge', 'lignes sans marge'\) \+ ' \(marge partielle\)'/.test(page));
  assert.ok(!/mi\.partiel\b/.test(page), 'l\'ancien drapeau partiel ne sert plus à la couverture');
});
t('une seule voix : la carte ne porte aucune tendance issue de la comparaison d\'import (ab)', () => {
  const i = page.indexOf("habiller('indBoutique'");
  assert.ok(i > 0 && /habiller\('indBoutique', \{ evol: 'Tendance non déterminée'/.test(page.slice(i, i + 200)));
  assert.ok(!/habiller\('indBoutique', \{ evol: evolBoutique/.test(page));
});
t('A1 : le plus récent mois MESURÉ est retenu ; un mois sans résultat ou vide est sauté', () => {
  const c = T.carteBoutiqueOfficielle([R('2026-12'), R('2026-11', vide), R('2026-10', complet('mesure', 31, 31))]);
  assert.strictEqual(c.etat, 'ok'); assert.strictEqual(c.mois, '2026-10');
});
t('chevauchement : un mois non mesuré pour cause de chevauchement est signalé, jamais sommé', () => {
  const c = T.carteBoutiqueOfficielle([R('2026-11', chev), R('2026-10', complet('mesure', 31, 31))]);
  assert.strictEqual(c.etat, 'ok'); assert.strictEqual(c.mois, '2026-10');
  assert.strictEqual(JSON.stringify(c.moisNonMesure), JSON.stringify({ mois: '2026-11', chevauchement: true }));
  const seul = T.carteBoutiqueOfficielle([R('2026-11', chev)]);
  assert.strictEqual(seul.etat, 'non_mesure'); assert.strictEqual(seul.moisNonMesure.chevauchement, true);
});
t('D : aucun résultat publié donne « attente », jamais un calcul', () => {
  assert.strictEqual(T.carteBoutiqueOfficielle([R('2026-12'), R('2026-11'), R('2026-10')]).etat, 'attente');
});
t('droit refusé (42501) : « refuse », même si un autre mois est lisible', () => {
  assert.strictEqual(T.carteBoutiqueOfficielle([R('2026-12', null, { code: '42501', message: 'x' }), R('2026-11', complet('mesure', 30, 30))]).etat, 'refuse');
});
t('erreur de lecture sans résultat : « indisponible » ; un autre mois lisible garde la carte', () => {
  assert.strictEqual(T.carteBoutiqueOfficielle([R('2026-12', null, { message: 'réseau' }), R('2026-11')]).etat, 'indisponible');
  assert.strictEqual(T.carteBoutiqueOfficielle([R('2026-12', null, { message: 'réseau' }), R('2026-11', complet('mesure', 30, 30))]).etat, 'ok');
  assert.strictEqual(T.carteBoutiqueOfficielle([]).etat, 'indisponible');
});
t('une ligne mesurée sans valeur n\'est jamais prise pour zéro', () => {
  const l = lot([ligne('marge_estimee_pmp', 'mesure', null), ligne('ca_commercial_ht', 'mesure', 350)]);
  assert.notStrictEqual(T.carteBoutiqueOfficielle([R('2026-11', l)]).etat, 'ok');
});
t('page : lit le résultat officiel du moteur « produits » sur trois mois, sans repli', () => {
  assert.ok(/nexusClient\.rpc\('resultats_lire_courant', \{ p_moteur: 'produits', p_periode: m \}\)/.test(page));
  assert.ok(/T\.moisRecents\(bornes\.fin, 3\)/.test(page));
  assert.ok(/T\.carteBoutiqueOfficielle\(repOfficielles\)/.test(page));
  assert.ok(!/T\.resumerMargeImport\(/.test(page) && !/margeDirectrice/.test(page), 'aucun calcul de marge dans la page');
});
t('libellé : « produits d\'appel inclus » sur la carte ; « hors produits d\'appel » ne qualifie plus la marge de la carte', () => {
  assert.ok(/horsAppel\.textContent = " · produits d'appel inclus"/.test(page));
  assert.ok(!/horsAppel\.textContent = " · hors produits d'appel"/.test(page));
});
t('états : attente, refus, indisponible et non mesuré ont chacun leur texte, sans chiffre inventé', () => {
  for (const s of ['Résultat officiel non publié', 'Réservé aux managers et au gérant', 'Résultat officiel indisponible', 'Mois non mesuré', 'Aucun calcul de remplacement n\\\'est affiché', 'jours sur ']) assert.ok(page.includes(s), s);
});
t('l\'évolution d\'import à import descend au niveau 3 et la carte y renvoie', () => {
  assert.ok(page.includes("titre: 'Évolution d\\'un import à l\\'autre'") && page.includes("'Comparaison d\\'un import à l\\'autre : voir le détail'"));
});

// Mutants : la garde doit rougir.
const mut = [
  ['repli sur le calcul du navigateur', s => s.replace('const mi = T.carteBoutiqueOfficielle(repOfficielles);', 'const mi = T.carteBoutiqueOfficielle(repOfficielles); if (mi.etat !== "ok") T.resumerMargeImport(rProd.data, [], NexusPeriodes.analyserPeriodes, {});'), /T\.resumerMargeImport\(/],
  ['ancien libellé', s => s.replace("produits d'appel inclus\"", "hors produits d'appel\""), /horsAppel\.textContent = " · produits d'appel inclus"/],
  ['tendance d\'import sur la carte', s => s.replace("habiller('indBoutique', { evol: 'Tendance non déterminée'", "habiller('indBoutique', { evol: evolBoutique"), /habiller\('indBoutique', \{ evol: 'Tendance non déterminée'/],
  ['mois fixe', s => s.replace('T.moisRecents(bornes.fin, 3)', "['2026-11']"), /T\.moisRecents\(bornes\.fin, 3\)/]
];
for (const [nom, f, re] of mut) t('mutant rougit : ' + nom, () => {
  const x = f(page); assert.notStrictEqual(x, page, 'ancre périmée');
  if (nom === 'repli sur le calcul du navigateur') assert.ok(/T\.resumerMargeImport\(/.test(x)); else assert.ok(!re.test(x));
});
setTimeout(() => console.log(echecs ? '\n' + echecs + ' échec(s)' : '\nTout est vert'), 0);
