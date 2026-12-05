// Brief v4 lot S1 : moteur de simulation des objectifs (Guardian 7439757031). Chaque règle est prouvée par un test ET par un mutant.
// Valeurs fictives uniquement. Aucun identifiant réel.
const assert = require('assert'); const fs = require('fs');
const lire = (f) => fs.readFileSync(f, 'utf8');
const SRC_M = lire('nexus-objectifs-moteur.js'), SRC_S = lire('nexus-objectifs-simulation.js');
function charger(src, g) { new Function('g', src.replace(/\}\)\(typeof window !== 'undefined' \? window : globalThis\);\s*$/, '})(g);'))(g); return g; }
const monter = (srcM, srcS) => { const g = {}; charger(srcM || SRC_M, g); charger(srcS || SRC_S, g); const S = g.NexusObjectifsSimulation; S.__moteur = g.NexusObjectifsMoteur; return S; };
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const egal = (a, b, m) => { assert.deepStrictEqual(a, b, m); n++; };

const m12 = (v) => new Array(12).fill(v);
const SAISON = [100, 90, 80, 70, 60, 50, 60, 70, 80, 90, 100, 110]; // forme de saison fictive
const couv = (extra) => Object.assign({ source: 'Source fictive', debut: '2026-01-01', fin: '2026-12-31', joursMesures: 300, joursEcoules: 338, methode: 'Estimation de clôture fictive' }, extra || {});
function entree(extra) {
  return Object.assign({
    station: 'station-fictive', anneeCible: 2027, joursFermes: ['12-25', '01-01'],
    reference: {
      'CARB-VOL-TOT': { mode: 'cloture_estimee', mois: SAISON.map((v) => v * 1000), couverture: couv() },
      'COM-CA': { mode: 'cloture_estimee', mois: m12(6510000), couverture: couv({ source: 'Audits de caisse fictifs' }) }, // 12 x 65 100,00 EUR = 781 200,00 EUR
      'FDJ-VOLUME': { mode: 'glissant12', mois: SAISON.map((v) => v * 1000), couverture: couv() },
    },
    marge: { moisOfficiels: [1, 2, 3, 4].map((i) => ({ mois: '2026-0' + i, complet: true, ttc: 6510000, ht: 6000000, marge: 1800000 })).concat([{ mois: '2026-05', complet: false, ttc: 3000000, ht: 2700000, marge: 800000 }]) },
  }, extra || {});
}

function epreuves(S) {
  const sim = S.creer(entree());
  const G = (s, id) => s.resultats.grandeurs[id];
  const geste = (r) => { assert.ok(r.ok, 'geste refusé : ' + r.raison); return r.simulation; };

  // --- 1. unités entières, saisies ---
  egal(S.lireDecimal('820260,57', 2), { ok: true, unites: 82026057 }, 'euros lus en centimes');
  egal(S.lireDecimal('820 260.57', 2), { ok: true, unites: 82026057 }, 'espaces et point acceptés');
  egal(S.lireDecimal(820260.57, 2), { ok: true, unites: 82026057 }, 'un nombre est lu comme une chaîne décimale, sans flottant');
  egal(S.lireDecimal('0,1', 2).unites, 10, 'zéro virgule un euro = 10 centimes');
  egal(S.lireDecimal('1234', 0), { ok: true, unites: 1234 }, 'litres entiers');
  ['820260,575', '820260,570'].forEach((t) => egal(S.lireDecimal(t, 2).raison, 'trop_de_decimales', 'refus de plus de décimales que l\'unité : ' + t));
  ['123,5', '123.0', '1,'].forEach((t) => ok(!S.lireDecimal(t, 0).ok, 'litres décimaux refusés : ' + t));
  ['', 'abc', '1e5', '--1', '1,2,3'].forEach((t) => ok(!S.lireDecimal(t, 2).ok, 'saisie illisible refusée : ' + t));
  ok(!S.lireDecimal('99999999999999999999', 0).ok, 'valeur démesurée refusée');
  egal(S.diviser(5, 2), 3, 'demi vers l\'extérieur'); egal(S.diviser(-5, 2), -3, 'symétrique pour les négatifs'); egal(S.diviser(4, 3), 1, 'arrondi au plus proche');
  egal(S.diviser(BigInt(78120000) * 10500n, 10000), 82026000, 'produit exact en BigInt');

  // --- 2. deux modes ---
  let s = geste(S.reglerPourcent(sim, 'COM-CA', '0'));
  egal(G(s, 'COM-CA').objectif.cible, 78120000, 'curseur à 0 : la cible égale la référence');
  s = geste(S.reglerPourcent(sim, 'COM-CA', '5'));
  egal(G(s, 'COM-CA').objectif, { mode: 'pct', cible: 82026000, raison: null, pctBp: 500 }, '+5 % sur 781 200,00 EUR TTC = 820 260,00 EUR');
  s = geste(S.reglerPourcent(sim, 'COM-CA', '2,5'));
  egal(G(s, 'COM-CA').objectif.cible, 80073000, '+2,5 %');
  s = geste(S.reglerPourcent(sim, 'CARB-VOL-TOT', '0,01'));
  egal(G(s, 'CARB-VOL-TOT').objectif.cible, 960096, 'centième de pour cent sur 960 000 litres, arrondi à l\'unité');
  ok(!S.reglerPourcent(sim, 'COM-CA', '1,234').ok, 'pourcentage à plus de deux décimales refusé');
  // cible saisie conservée
  let a = geste(S.reglerCible(geste(S.reglerPourcent(sim, 'COM-CA', '5')), 'COM-CA', '820260,57'));
  egal(G(a, 'COM-CA').objectif.cible, 82026057, 'cible saisie 820 260,57 conservée exactement');
  egal(G(a, 'COM-CA').objectif.mode, 'cible', 'mode cible');
  ok(G(a, 'COM-CA').objectif.pctBp === 500 || G(a, 'COM-CA').objectif.pctBp === 500, 'le pourcentage affiché est dérivé, jamais réinjecté');
  const autre = geste(S.reglerPourcent(a, 'CARB-VOL-TOT', '3'));
  egal(G(autre, 'COM-CA').objectif.cible, 82026057, 'cible conservée après changement d\'un autre réglage');
  const refChange = geste(S.changerReference(a, 'COM-CA', { mode: 'saisie', mois: m12(7000000), couverture: couv() }));
  egal(G(refChange, 'COM-CA').objectif.cible, 82026057, 'cible conservée après changement de référence');
  egal(G(refChange, 'COM-CA').reference.saisie, true, 'référence saisie marquée comme telle');
  const scs = S.scenarios(a);
  const apresB = S.surScenario(scs, 'B', (x) => S.reglerPourcent(x, 'COM-CA', '9'));
  ok(apresB.ok, 'geste sur le scénario B');
  egal(apresB.scenarios[0], scs[0], 'scénario A inchangé'); egal(apresB.scenarios[2], scs[2], 'scénario C inchangé');
  egal(G(apresB.scenarios[1].simulation, 'COM-CA').objectif.pctBp, 900, 'scénario B modifié');
  egal(G(scs[0].simulation, 'COM-CA').objectif.cible, 82026057, 'cible saisie conservée au changement de scénario');
  ok(apresB.scenarios[0] === scs[0] && apresB.scenarios[2] === scs[2], 'les autres scénarios sont rendus tels quels');
  ok(scs[0].simulation !== scs[1].simulation, 'trois objets indépendants');
  ok(!S.surScenario(scs, 'Z', (x) => S.reglerPourcent(x, 'COM-CA', '1')).ok, 'scénario inconnu refusé');

  // --- 3. refus : zéro, négatif, baisse totale ---
  egal(S.reglerCible(sim, 'COM-CA', '0').raison, 'nul', 'cible 0 refusée');
  egal(S.reglerCible(sim, 'COM-CA', '-5').raison, 'negatif', 'cible -5 refusée');
  egal(S.reglerPourcent(sim, 'COM-CA', '-100').raison, 'baisse_totale', 'baisse de 100 % refusée');
  egal(S.cibleDepuisPourcent(78120000, -10000).raison, 'baisse_totale', 'fonction de cible : baisse de 100 % refusée'); egal(S.cibleDepuisPourcent(78120000, -10001).raison, 'baisse_totale', 'fonction de cible : au-delà aussi');
  egal(S.reglerPourcent(sim, 'COM-CA', '-150').raison, 'baisse_totale', 'baisse de plus de 100 % refusée');
  ok(S.reglerPourcent(sim, 'COM-CA', '-99,99').ok, 'baisse de 99,99 % acceptée tant que la cible reste positive');
  egal(S.reglerPourcent(sim, 'CARB-VOL-TOT', '-99,99').raison, undefined, 'litres : -99,99 % laisse 100 litres');
  const mini = S.creer(entree({ reference: Object.assign({}, entree().reference, { 'CARB-VOL-TOT': { mois: m12(1), couverture: couv() } }) }));
  egal(S.reglerPourcent(mini, 'CARB-VOL-TOT', '-99,99').raison, 'cible_nulle', 'une cible qui arrondit à zéro est refusée');
  ok(!S.reglerCible(sim, 'GRANDEUR-INCONNUE', '5').ok, 'grandeur inconnue refusée');
  const intacte = S.reglerCible(sim, 'COM-CA', '0');
  ok(intacte.simulation === sim, 'un refus rend la simulation inchangée');

  // --- 4. mois ajustés ---
  const base = geste(S.reglerCible(sim, 'CARB-VOL-TOT', '1200000'));
  const sansAj = G(base, 'CARB-VOL-TOT').repartition;
  egal(sansAj.etat, 'ok', 'répartition proposée'); egal(sansAj.somme, 1200000, 'somme exacte');
  const aj = geste(S.ajusterMois(base, 'CARB-VOL-TOT', 7, '150000'));
  let rep = G(aj, 'CARB-VOL-TOT').repartition;
  egal(rep.mois[6], { mois: 7, cible: 150000, ajuste: true }, 'mois ajusté conservé tel quel');
  egal(rep.somme, 1200000, 'la somme reste l\'objectif annuel'); egal(rep.etat, 'ok', 'état ok');
  const aj2 = geste(S.reglerCible(aj, 'CARB-VOL-TOT', '1500000'));
  rep = G(aj2, 'CARB-VOL-TOT').repartition;
  egal(rep.mois[6].cible, 150000, 'mois ajusté conservé après changement de l\'objectif annuel'); egal(rep.somme, 1500000, 'les mois libres absorbent le changement');
  const libres = rep.mois.filter((x) => !x.ajuste);
  ok(libres.length === 11 && libres.every((x) => Number.isInteger(x.cible) && x.cible >= 0), 'mois libres entiers et positifs');
  // saison : les mois libres gardent la forme de la saison (le mois le plus fort reste plus fort que le plus faible)
  ok(rep.mois[10].cible > rep.mois[5].cible, 'les mois libres suivent la saison');
  // dépassement
  const dep = geste(S.ajusterMois(geste(S.ajusterMois(base, 'CARB-VOL-TOT', 1, '900000')), 'CARB-VOL-TOT', 2, '900000'));
  rep = G(dep, 'CARB-VOL-TOT').repartition;
  egal(rep.etat, 'depassement', 'mois ajustés au-delà de l\'année : dépassement');
  ok(rep.mois.every((x) => x.cible >= 0), 'jamais de mois négatif'); ok(rep.mois.filter((x) => !x.ajuste).every((x) => x.cible === 0), 'mois libres à zéro');
  ok(!S.controler(dep).controles.find((c) => c.grandeur === 'CARB-VOL-TOT' && c.code === 'mois_trimestres_annee').ok, 'le dépassement rougit le contrôle');
  // tous ajustés
  let tous = base; for (let m = 1; m <= 12; m++) tous = geste(S.ajusterMois(tous, 'CARB-VOL-TOT', m, String(100000)));
  rep = G(tous, 'CARB-VOL-TOT').repartition;
  egal(rep.etat, 'ok', 'douze mois ajustés dont la somme égale l\'objectif : ok'); egal(rep.ecartAnnee, 0, 'aucun écart');
  egal(rep.somme, 1200000, 'somme de douze fois 100000');
  tous = geste(S.ajusterMois(tous, 'CARB-VOL-TOT', 12, '90000'));
  rep = G(tous, 'CARB-VOL-TOT').repartition;
  egal(rep.etat, 'ecart', 'écart de -10000'); egal(rep.ecartAnnee, -10000, 'écart signé');
  ok(rep.mois.every((x) => x.ajuste), 'aucun rééquilibrage silencieux : tous les mois restent tels que saisis');
  const somme = geste(S.prendreSommeCommeObjectif(tous, 'CARB-VOL-TOT'));
  egal(G(somme, 'CARB-VOL-TOT').objectif.cible, 1190000, 'geste : prendre la somme des mois comme objectif annuel');
  egal(G(somme, 'CARB-VOL-TOT').repartition.etat, 'ok', 'état ok après le geste');
  let zeros = base; for (let m = 1; m <= 12; m++) zeros = geste(S.ajusterMois(zeros, 'CARB-VOL-TOT', m, '0'));
  egal(S.prendreSommeCommeObjectif(zeros, 'CARB-VOL-TOT').raison, 'somme_nulle', 'somme nulle : geste refusé');
  egal(S.prendreSommeCommeObjectif(aj, 'CARB-VOL-TOT').ok, true, 'douze mois établis (dont une partie proposée) : geste permis');
  const annule = geste(S.annulerAjustements(tous, 'CARB-VOL-TOT'));
  egal(G(annule, 'CARB-VOL-TOT').repartition.mois.filter((x) => x.ajuste).length, 0, 'geste : annuler les ajustements');
  egal(G(annule, 'CARB-VOL-TOT').repartition.somme, 1200000, 'retour à la répartition de la saison');
  egal(S.prendreSommeCommeObjectif(aj, 'GRANDEUR-X').raison, 'grandeur_inconnue', 'geste sur grandeur inconnue refusé');
  ok(!S.ajusterMois(base, 'CARB-VOL-TOT', 13, '5').ok && !S.ajusterMois(base, 'CARB-VOL-TOT', 0, '5').ok, 'mois hors 1 à 12 refusé');
  ok(!S.ajusterMois(base, 'CARB-VOL-TOT', 3, '-5').ok && !S.ajusterMois(base, 'CARB-VOL-TOT', 3, '5,5').ok, 'mois négatif ou décimal en litres refusé');
  ok(S.retirerAjustement(aj, 'CARB-VOL-TOT', 7).ok && G(S.retirerAjustement(aj, 'CARB-VOL-TOT', 7).simulation, 'CARB-VOL-TOT').repartition.mois[6].ajuste === false, 'retirer un ajustement');

  // --- 5. pas assez de recul ---
  const peu = S.creer(entree({ reference: Object.assign({}, entree().reference, { 'CARB-VOL-TOT': { mode: 'cloture_estimee', mois: [1000, 2000, 3000, null, null, null, null, null, null, null, null, null], couverture: couv() } }) }));
  rep = G(peu, 'CARB-VOL-TOT').repartition;
  egal(rep.etat, 'pas_assez_de_recul', 'moins de 12 mois connus : pas assez de recul'); egal(rep.mois.length, 0, 'aucune répartition proposée');
  egal(G(peu, 'CARB-VOL-TOT').reference.moisSur12, '3 mois connus sur 12', 'couverture : mois connus sur 12');
  egal(S.prendreSommeCommeObjectif(peu, 'CARB-VOL-TOT').raison, 'incomplet', 'moins de douze mois : geste refusé');
  egal(G(peu, 'CARB-VOL-TOT').reference.annuelle, null, 'référence annuelle inconnue');
  egal(G(peu, 'CARB-VOL-TOT').objectif.raison, 'reference_inconnue', 'objectif en pourcentage impossible sans référence');
  egal(S.reglerPourcent(peu, 'CARB-VOL-TOT', '-100').raison, 'baisse_totale', 'baisse de 100 % refusée même sans référence connue');
  let sg = geste(S.reglerCible(peu, 'CARB-VOL-TOT', '120000'));
  for (let m = 1; m <= 11; m++) { sg = geste(S.ajusterMois(sg, 'CARB-VOL-TOT', m, '10000')); }
  egal(G(sg, 'CARB-VOL-TOT').repartition.etat, 'incomplet', 'onze mois saisis : incomplet');
  sg = geste(S.ajusterMois(sg, 'CARB-VOL-TOT', 12, '10000'));
  egal(G(sg, 'CARB-VOL-TOT').repartition.etat, 'ok', 'douze mois saisis dont la somme égale la cible : ok');
  egal(G(sg, 'CARB-VOL-TOT').repartition.somme, 120000, 'somme des douze mois saisis');
  sg = geste(S.ajusterMois(sg, 'CARB-VOL-TOT', 12, '10001'));
  egal(G(sg, 'CARB-VOL-TOT').repartition.etat, 'ecart', 'écart quand la somme diffère');
  egal(G(sg, 'CARB-VOL-TOT').repartition.ecartAnnee, 1, 'écart de 1');
  const zero = S.creer(entree({ reference: Object.assign({}, entree().reference, { 'CARB-VOL-TOT': { mois: m12(0), couverture: couv() } }) }));
  egal(G(zero, 'CARB-VOL-TOT').repartition.etat, 'pas_assez_de_recul', 'une référence à zéro ne se répartit pas');

  // --- 5b. référence annuelle portée à part du profil de saison (Guardian 7440860002) ---
  const estimee = S.creer(entree({ reference: Object.assign({}, entree().reference, { 'CARB-VOL-TOT': { mode: 'cloture_estimee', estime: true, annuelle: 960000, mois: [1000, 2000, 3000, null, null, null, null, null, null, null, null, null], couverture: couv({ joursMesures: 200, joursEcoules: 338 }) } }) }));
  egal(G(estimee, 'CARB-VOL-TOT').reference.annuelle, 960000, 'référence annuelle estimée portée telle quelle');
  egal(G(estimee, 'CARB-VOL-TOT').reference.estime, true, 'référence marquée estimée');
  const est5 = geste(S.reglerPourcent(estimee, 'CARB-VOL-TOT', '5'));
  egal(G(est5, 'CARB-VOL-TOT').objectif.cible, 1008000, 'le pourcentage s\'applique à l\'estimation, même avec moins de 12 mois connus');
  egal(G(est5, 'CARB-VOL-TOT').repartition.etat, 'pas_assez_de_recul', 'le profil de saison reste « pas assez de recul » sous 12 mois connus');
  egal(G(est5, 'CARB-VOL-TOT').effort.ecartAnnuel, 48000, 'effort calculé sur l\'écart à l\'estimation');
  egal(G(sim, 'CARB-VOL-TOT').reference.estime, false, 'référence non estimée par défaut');
  egal(G(S.creer(entree({ reference: { 'CARB-VOL-TOT': { annuelle: -5, mois: m12(1), couverture: couv() } } })), 'CARB-VOL-TOT').reference.annuelle, 12, 'valeur annuelle invalide écartée : somme des mois');

  // --- 6. calendrier ---
  egal(S.calendrier(2027, ['12-25', '01-01']).annuel, 363, '363 jours d\'ouverture en 2027 avec 12-25 et 01-01');
  egal(S.calendrier(2027, null).annuel, 365, '365 jours sans paramètre');
  egal(S.calendrier(2027, null).renseigne, false, 'sans paramètre : renseigne = false');
  egal(S.calendrier(2027, ['12-25', '01-01']).renseigne, true, 'avec paramètre : renseigne = true');
  egal(S.calendrier(2028, ['02-29']).annuel, 365, '29 février 2028 retiré');
  egal(S.calendrier(2027, ['12-25', '01-01']).mois[11], 30, 'décembre 2027 : 30 jours ouverts');
  egal(S.calendrier(2027, []).annuel, 365, 'liste vide : calendrier complet');
  const e1 = G(geste(S.reglerPourcent(sim, 'COM-CA', '5')), 'COM-CA').effort;
  egal(e1, { ecartAnnuel: 3906000, joursOuverts: 363, parJour: S.diviser(3906000, 363) }, 'effort par jour = écart annuel / jours d\'ouverture');
  const e2 = G(geste(S.reglerPourcent(sim, 'COM-CA', '-5')), 'COM-CA').effort;
  ok(e2.parJour === -S.diviser(3906000, 363) && e2.ecartAnnuel === -3906000, 'effort négatif symétrique');
  const sansCal = S.creer(entree({ joursFermes: null }));
  egal(sansCal.resultats.calendrier.annuel, 365, 'simulation sans calendrier : 365'); egal(sansCal.resultats.calendrier.renseigne, false, 'indicateur non renseigné porté par la simulation');
  egal(G(geste(S.reglerPourcent(sansCal, 'COM-CA', '5')), 'COM-CA').effort.joursOuverts, 365, 'effort calculé sur 365 jours sans paramètre');
  egal(G(sim, 'COM-CA').effort.parJour, 0, 'curseur à 0 : effort nul');

  // --- 7. contrôle avant proposition ---
  let c = S.controler(geste(S.reglerPourcent(sim, 'COM-CA', '5')));
  ok(c.ok === true && c.controles.length === 12, 'contrôle vert : quatre lignes par grandeur, trois grandeurs');
  ok(c.controles.every((x) => typeof x.libelle === 'string' && x.libelle.length > 10 && !/[—–]/.test(x.libelle)), 'libellés lisibles, sans tiret long');
  c = S.controler(peu);
  ok(c.ok === false && c.controles.find((x) => x.grandeur === 'CARB-VOL-TOT' && x.code === 'reference_connue').ok === false, 'référence inconnue : contrôle rouge');
  const sansCible = S.creer(entree({ reference: Object.assign({}, entree().reference, { 'COM-CA': { mois: m12(null), couverture: couv() } }) }));
  ok(S.controler(sansCible).controles.find((x) => x.grandeur === 'COM-CA' && x.code === 'cible_positive').ok === false, 'cible absente : contrôle rouge');
  ok(S.controler(tous).controles.find((x) => x.grandeur === 'CARB-VOL-TOT' && x.code === 'mois_trimestres_annee').ok === false, 'écart : contrôle rouge');
  ok(S.controler(somme).controles.filter((x) => x.grandeur === 'CARB-VOL-TOT').every((x) => x.ok), 'après le geste : contrôle vert');

  // --- 8. couverture de la référence ---
  const cv = G(sim, 'FDJ-VOLUME').reference;
  egal(cv.couverture.source, 'Source fictive', 'couverture : source'); egal(cv.couverture.debut, '2026-01-01', 'couverture : début'); egal(cv.couverture.fin, '2026-12-31', 'couverture : fin');
  egal(cv.couverture.joursMesures, 300, 'couverture : jours mesurés'); egal(cv.couverture.joursEcoules, 338, 'couverture : jours écoulés');
  egal(cv.couverture.moisConnus, 12, 'couverture : mois connus'); egal(cv.couverture.methode, 'Estimation de clôture fictive', 'couverture : méthode');
  egal(cv.mode, 'glissant12', 'mode de référence porté'); egal(cv.saisie, false, 'référence non saisie');

  // --- 9. marge brute boutique ---
  const mg = (s2) => s2.resultats.marge_boutique;
  egal(mg(sim).etat, 'chiffree', 'marge chiffrée sur quatre mois complets');
  egal(mg(sim).rapport.nombre, 4, 'le mois partiel n\'entre pas dans le rapport');
  egal(mg(sim).rapport.ttc, 26040000, 'somme des TTC'); egal(mg(sim).rapport.ht, 24000000, 'somme des HT');
  egal(mg(sim).tauxMarqueBp, 3000, 'taux de marque mesuré : 30,00 % du CA HT');
  // cible TTC 781 200,00 : HT = 781 200 x 24 / 26,04 = 720 000,00 ; marge = 30 % = 216 000,00
  egal(mg(sim).cible, 21600000, 'marge = CA TTC / rapport TTC/HT x taux de marque');
  const m5 = geste(S.reglerPourcent(sim, 'COM-CA', '5'));
  egal(mg(m5).cible, S.diviser(BigInt(82026000) * 24000000n * 3000n, 26040000n * 10000n), 'la marge suit l\'objectif de CA TTC');
  const peuMarge = S.creer(entree({ marge: { moisOfficiels: [{ mois: '2026-01', complet: true, ttc: 6510000, ht: 6000000, marge: 1800000 }, { mois: '2026-02', complet: true, ttc: 6510000, ht: 6000000, marge: 1800000 }] } }));
  egal(mg(peuMarge).etat, 'non_chiffree', 'moins de trois mois : non chiffrée'); egal(mg(peuMarge).raison, 'rapport_non_mesurable', 'raison dite'); egal(mg(peuMarge).cible, null, 'jamais de chiffre inventé');
  egal(mg(S.creer(entree({ marge: { moisOfficiels: [] } }))).etat, 'non_chiffree', 'aucun mois : non chiffrée');
  const sansTaux = S.creer(entree({ marge: { moisOfficiels: [1, 2, 3].map((i) => ({ mois: '2026-0' + i, complet: true, ttc: 6510000, ht: 6000000, marge: null })) } }));
  egal(mg(sansTaux).raison, 'taux_de_marque_inconnu', 'sans marge mesurée ni taux saisi : non chiffrée');
  const saisi = geste(S.reglerMarge(sansTaux, { moisOfficiels: sansTaux.marge.moisOfficiels, tauxMarqueBp: 2500 }));
  egal(mg(saisi).tauxMarqueBp, 2500, 'taux de marque saisi'); egal(mg(saisi).tauxSaisi, true, 'taux saisi marqué');
  egal(mg(saisi).cible, S.diviser(BigInt(78120000) * 18000000n * 2500n, 19530000n * 10000n), 'marge avec taux saisi');
  egal(mg(S.creer(entree({ reference: { 'COM-CA': { mois: m12(null), couverture: couv() } } }))).raison, 'cible_absente', 'sans cible de CA : non chiffrée');
  egal(sim.resultats.marge_carburants, null, 'marge carburants : champ null (étude S7)');
  egal(sim.marge_carburants, null, 'champ null sur l\'objet aussi');
  ok(!/tarif_seuils/.test(SRC_S.replace(/\/\/.*$/gm, '')), 'le module ne touche jamais tarif_seuils');

  // --- 10. objet complet, versionné, sérialisable sans perte ---
  const obj = geste(S.ajusterMois(geste(S.reglerCible(geste(S.reglerPourcent(sim, 'COM-CA', '5')), 'CARB-VOL-TOT', '1250000')), 'CARB-VOL-TOT', 3, '99999'));
  ['version', 'moteur', 'station', 'anneeCible', 'reference', 'reglages', 'ajustes', 'resultats', 'marge', 'calendrier', 'marge_carburants'].forEach((k) => ok(k in obj, 'objet complet : ' + k));
  egal(obj.version, 1, 'version de l\'objet'); egal(obj.moteur, 'S1.0', 'version du moteur'); egal(obj.station, 'station-fictive', 'station'); egal(obj.anneeCible, 2027, 'année cible');
  const texte = S.serialiser(obj);
  egal(JSON.parse(texte), obj, 'sérialisation sans perte'); egal(S.lire(texte).simulation, obj, 'relecture sans perte'); egal(S.serialiser(S.lire(texte).simulation), texte, 'aller-retour identique');
  ok(!S.lire('{"version":99}').ok && !S.lire('pas du json').ok, 'version inconnue ou illisible refusée');
  const nombres = []; (function parcourir(x) { if (typeof x === 'number') nombres.push(x); else if (x && typeof x === 'object') Object.keys(x).forEach((k) => parcourir(x[k])); })(obj);
  ok(nombres.length > 100 && nombres.every(Number.isSafeInteger), 'aucun flottant dans l\'objet : seulement des entiers sûrs');
  // pureté : une simulation figée traverse tous les gestes sans erreur ni modification
  const fige = JSON.parse(JSON.stringify(obj)); (function geler(x) { if (x && typeof x === 'object') { Object.keys(x).forEach((k) => geler(x[k])); Object.freeze(x); } })(fige);
  const avant = JSON.stringify(fige);
  S.reglerPourcent(fige, 'COM-CA', '1'); S.reglerCible(fige, 'COM-CA', '1000'); S.ajusterMois(fige, 'COM-CA', 1, '1'); S.annulerAjustements(fige, 'COM-CA'); S.changerReference(fige, 'COM-CA', { mois: m12(1) }); S.scenarios(fige); S.controler(fige); S.prendreSommeCommeObjectif(fige, 'COM-CA');
  egal(JSON.stringify(fige), avant, 'les gestes ne modifient jamais leur entrée');
  ok(!/\b(document|window\.|fetch|XMLHttpRequest|localStorage|sessionStorage|Date\.now|new Date\(\)|Math\.random|setTimeout|require\()/.test(SRC_S.replace(/\/\/.*$/gm, '').replace(/typeof window !== 'undefined' \? window : globalThis/, '')), 'module pur : ni DOM, ni réseau, ni horloge, ni hasard');
  ok(!/parseFloat|toFixed|Math\.round|Math\.floor|Math\.ceil/.test(SRC_S.replace(/\/\/.*$/gm, '')), 'aucun arrondi ni lecture en flottant dans le module');

  // --- 10b. répartition exacte, ex aequo départagés par le mois ---
  egal(S.__moteur.repartirEntiers(m12(1), 100, {}).mois.map((x) => x.cible), [9, 9, 9, 9, 8, 8, 8, 8, 8, 8, 8, 8], 'plus grands restes, ex aequo au mois le plus ancien');
  egal(S.__moteur.repartirEntiers([3, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 10, {}).mois.map((x) => x.cible), [8, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 'poids 3 pour 1 : 7,5 et 2,5, le reste va au premier');
  egal(S.__moteur.repartirEntiers([5, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 11, { 1: 4 }).mois.map((x) => x.cible), [4, 7, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 'mois fixé conservé, le libre prend le reste');
  // mois libres sans poids de saison : jamais de partage à parts égales (revue Guardian 7440110117)
  const sansSaison = S.__moteur.repartirEntiers([5, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 100, { 1: 10, 2: 10 });
  egal(sansSaison.etat, 'pas_assez_de_recul', 'tous les mois libres sans poids : pas assez de recul'); egal(sansSaison.mois.map((x) => x.mois), [1, 2], 'seuls les mois fixés restent');
  egal(S.__moteur.repartirEntiers([5, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 100, { 1: 10, 3: 10 }).etat, 'ok', 'un mois libre porte un poids : répartition proposée');
  egal(S.__moteur.repartirEntiers(m12(0), 12, { 1: 0 }).etat, 'pas_assez_de_recul', 'poids tous nuls : pas assez de recul');
  const refZeros = S.creer(entree({ reference: Object.assign({}, entree().reference, { 'CARB-VOL-TOT': { mois: [1000, 1000, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], couverture: couv() } }) }));
  let zs = geste(S.reglerCible(refZeros, 'CARB-VOL-TOT', '100000'));
  egal(G(zs, 'CARB-VOL-TOT').repartition.etat, 'ok', 'saison portée par deux mois : répartition proposée');
  zs = geste(S.ajusterMois(geste(S.ajusterMois(zs, 'CARB-VOL-TOT', 1, '10')), 'CARB-VOL-TOT', 2, '10'));
  egal(G(zs, 'CARB-VOL-TOT').repartition.etat, 'pas_assez_de_recul', 'simulation : mois libres sans saison, pas de répartition proposée');
  ok(/Saisissez-les/.test(G(zs, 'CARB-VOL-TOT').repartition.message) && G(zs, 'CARB-VOL-TOT').repartition.mois.length === 2, 'message dit de saisir les mois libres ; seuls les mois fixés figurent');


  // --- 11. deux mille répartitions aléatoires, exactes ---
  let graine = 20261205; const hasard = (max) => { graine = (graine * 1103515245 + 12345) % 2147483648; return graine % (max + 1); };
  for (let i = 0; i < 2000; i++) {
    const poids = []; for (let m = 0; m < 12; m++) poids.push(hasard(5) === 0 ? 0 : hasard(2000000));
    if (!poids.some((v) => v > 0)) poids[hasard(11)] = 1 + hasard(100);
    const total = 1 + hasard(i % 3 === 0 ? 1000000000 : 5000);
    const fixes = {}; const nf = hasard(12); for (let k = 0; k < nf; k++) fixes[1 + hasard(11)] = hasard(Math.floor(total / 6) + 5);
    const M = S.__moteur; const r = M.repartirEntiers(poids, total, fixes);
    const somme2 = r.mois.reduce((x, y) => x + y.cible, 0);
    ok(r.mois.every((x) => Number.isInteger(x.cible) && x.cible >= 0) && (r.etat === 'pas_assez_de_recul' || r.mois.length === 12), 'entiers positifs, tirage ' + i);
    const sommeFixes = Object.keys(fixes).reduce((x, k) => x + fixes[k], 0);
    if (Object.keys(fixes).length === 12) ok(r.etat === (sommeFixes === total ? 'ok' : 'ecart') && somme2 === sommeFixes, 'tous fixés, tirage ' + i);
    else if (sommeFixes > total) ok(r.etat === 'depassement' && r.mois.filter((x) => !x.ajuste).every((x) => x.cible === 0), 'dépassement, tirage ' + i);
    else if (r.etat === 'pas_assez_de_recul') ok([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((m) => !(m in fixes)).every((m) => poids[m - 1] === 0), 'pas assez de recul seulement si les mois libres sont sans poids, tirage ' + i);
    else ok(r.etat === 'ok' && somme2 === total, 'somme exacte, tirage ' + i + ' (' + somme2 + ' pour ' + total + ')');
    r.mois.filter((x) => x.ajuste).forEach((x) => assert.strictEqual(x.cible, fixes[x.mois]));
    if (r.etat !== 'pas_assez_de_recul') ok(r.trimestres.reduce((x, y) => x + y.cible, 0) === somme2, 'trimestres = mois, tirage ' + i);
  }
}
let moteurCache = null; function monterMoteur() { if (!moteurCache) { const g = {}; charger(SRC_M, g); moteurCache = g.NexusObjectifsMoteur; } return moteurCache; }

(function main() {
  epreuves(monter());
  // anciennes épreuves du moteur : la règle unique de répartition ne change pas pour l'ancien appel
  const Mo = monterMoteur();
  const ancien = Mo.repartirParSaisonnalite(SAISON.map((v, i) => ({ mois: i + 1, valeur: v })), 1200, 0);
  ok(ancien.etat === 'ok' && ancien.annee === 1200, 'ancien appel de repartirParSaisonnalite inchangé');
  const nouveau = Mo.repartirParSaisonnalite(SAISON.map((v, i) => ({ mois: i + 1, valeur: v })), 1200, 0, { entiers: true });
  ok(nouveau.mois.map((x) => x.cible).join() === ancien.mois.map((x) => x.cible).join(), 'même répartition par l\'ancien et le nouveau chemin (une seule règle)');
  // mutants
  const mutS = [
    ['arrondi vers le bas', "const q = (2n * abs + B) / (2n * B);", "const q = abs / B;"],
    ['négatif arrondi dans l\'autre sens', "return Number(neg ? -q : q);", "return Number(q);"],
    ['décimales tolérées', "if (frac.length > decimales) return { ok: false, raison: 'trop_de_decimales' };", ""],
    ['baisse de 100 % acceptée', "if (bp <= -10000) return { ok: false, raison: 'baisse_totale' };", ""],
    ['baisse de 100 % acceptée sans référence', "if (p.bp <= -10000) return 'baisse_totale';", ""],
    ['cible nulle acceptée', "if (!(cible >= 1)) return { ok: false, raison: 'cible_nulle' };", ""],
    ['cible zéro acceptée', "if (r.unites === 0) return 'nul';", ""],
    ['cible négative acceptée', "if (r.unites < 0) return 'negatif'; if (r.unites === 0) return 'nul';", "if (r.unites === 0) return 'nul';"],
    ['cible saisie reconvertie depuis le pourcentage', "if (reg.mode === 'cible') { cible = sur(reg.cibleSaisie)", "if (false) { cible = sur(reg.cibleSaisie)"],
    ['mois ajusté perdu au changement de cible', "const fixes = {}; cleAjustes.forEach((m) => { fixes[m] = aj[m]; });", "const fixes = {};"],
    ['calendrier non lu', "mois.push(M.joursOuvertsEntre(annee + '-' + pad(m) + '-01', annee + '-' + pad(m) + '-' + pad(M.joursDuMois(annee, m)), fermes));", "mois.push(M.joursDuMois(annee, m));"],
    ['estimation ignorée', "const referenceAnnuelle = (ref) => (ref.annuelle !== null ? ref.annuelle :", "const referenceAnnuelle = (ref) => (false ? ref.annuelle :"],
    ['sans paramètre non signalé', "renseigne: Array.isArray(joursFermes)", "renseigne: true"],
    ['mois partiel dans le rapport', "x.complet === true", "true"],
    ['rapport sous le minimum', "if (mois.length < MOIS_MINIMUM_RAPPORT) return", "if (false) return"],
    ['marge sans taux de marque', "BigInt(ttc) * 10000n);", "BigInt(ttc) * 10000n / BigInt(taux) * 10000n);"],
    ['scénarios liés', "function scenarios(sim) { return ['A', 'B', 'C'].map((nom) => ({ nom, simulation: clone(sim) })); }", "function scenarios(sim) { return ['A', 'B', 'C'].map((nom) => ({ nom, simulation: sim })); }"],
    ['entrée modifiée', "const s = clone(sim); delete s.resultats;\n    const r = f(s);", "const s = sim; delete s.resultats;\n    const r = f(s);"],
    ['sans recul, répartition proposée', "const recul = ref.couverture.moisConnus === 12 &&", "const recul = true ||"],
    ['contrôle trimestres ignoré', "const egal = complet && trimSomme !== null && moisSomme === trimSomme && r.objectif.cible !== null && moisSomme === r.objectif.cible;", "const egal = true;"],
    ['couverture non portée', "couverture: clone(ref.couverture), moisSur12:", "couverture: {}, moisSur12:"],
    ['somme nulle acceptée', "if (!(somme > 0)) return refus(sim, 'somme_nulle');", ""],
    ['marge carburants chiffrée', "marge_carburants: null };\n  }\n  const avecResultats", "marge_carburants: 0 };\n  }\n  const avecResultats"],
  ];
  const mutM = [
    ['reste mal réparti', "valeurs[rests[i].m] += 1n;", "valeurs[rests[0].m] += 1n;"],
    ['dépassement non détecté', "else if (sommeFixes > T) etat = 'depassement';", "else if (false) etat = 'depassement';"],
    ['dépassement toléré en silence', "else if (sommeFixes > T) etat = 'depassement';", "else if (sommeFixes > T + 1000000000n) etat = 'depassement';"],
    ['mois libres sans saison partagés à parts égales', "if (W === 0n) {\n        const fixesSeuls", "if (W === -1n) {\n        const fixesSeuls"],
    ['ex aequo au mois le plus récent', "(x.r === y.r ? x.m - y.m : (x.r > y.r ? -1 : 1))", "(x.r === y.r ? y.m - x.m : (x.r > y.r ? -1 : 1))"],
  ];
  const attrape = (nom, ancre, remp, src, mont) => { assert.ok(src.includes(ancre), 'ancre du mutant « ' + nom + ' » introuvable'); let rouge = false; try { epreuves(mont(src.replace(ancre, remp))); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant « ' + nom + ' » non détecté'); };
  mutS.forEach(([nom, a, b]) => attrape(nom, a, b, SRC_S, (x) => monter(null, x)));
  mutM.forEach(([nom, a, b]) => attrape(nom, a, b, SRC_M, (x) => monter(x, null)));
  console.log('OK — simulation des objectifs S1 : ' + n + ' vérifications, ' + (mutS.length + mutM.length) + ' mutants détectés');
})();
