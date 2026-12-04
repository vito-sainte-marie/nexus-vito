// Brief v4 lot E, étape 2 : moteur des objectifs et du potentiel. Épreuves + mutants (chaque règle doit rougir si on la casse).
const assert = require('assert'); const fs = require('fs');
const SRC = fs.readFileSync('nexus-objectifs-moteur.js', 'utf8');
function charger(src) { const g = {}; new Function('globalThis', 'window', src.replace(/\(typeof window[^\n]*\);?\s*$/, '')).call(null, g, undefined); return g; }
function charger2(src) { const g = {}; const f = new Function('g', src.replace(/\}\)\(typeof window !== 'undefined' \? window : globalThis\);\s*$/, '})(g);')); f(g); return g.NexusObjectifsMoteur; }

const saison = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => ({ mois: m, valeur: m === 8 ? 200 : 100 })); // août plus fort
const objectifsLignes = [
  { id: 'a', statut: 'remplace', cible: 1000, propose_le: '2026-01-02', valide_le: '2026-01-03', valide_par: 'p1', motif: 'initial' },
  { id: 'b', statut: 'officiel', cible: 800, remplace_id: 'a', propose_le: '2026-06-01', valide_le: '2026-06-02', valide_par: 'p2', motif: 'travaux' },
];
function epreuves(M) {
  let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
  // 1. saisonnalité
  const r = M.repartirParSaisonnalite(saison, 1300, 0);
  ok(r.etat === 'ok', 'répartition possible avec douze mois');
  ok(r.mois[7].cible > r.mois[0].cible * 1.9, 'août (saison forte) reçoit près du double, pas cible/12');
  ok(r.mois[0].cible !== Math.round(1300 / 12) || r.mois[7].cible !== r.mois[0].cible, 'pas une répartition égale');
  ok(r.mois.reduce((s, x) => s + x.cible, 0) === 1300 && r.annee === 1300, 'les mois somment exactement la cible annuelle');
  ok(r.trimestres.reduce((s, x) => s + x.cible, 0) === 1300, 'les trimestres somment exactement la cible annuelle');
  ok(r.trimestres[0].cible === r.mois[0].cible + r.mois[1].cible + r.mois[2].cible, 'trimestre = somme de ses mois');
  const e = M.repartirParSaisonnalite(saison, 1000.01, 2);
  ok(Math.round(e.mois.reduce((s, x) => s + Math.round(x.cible * 100), 0)) === 100001, 'réconciliation exacte au centime');
  ok(M.repartirParSaisonnalite(saison.slice(0, 11), 1300, 0).etat === 'pas_assez_de_recul', 'onze mois : pas assez de recul');
  ok(M.repartirParSaisonnalite([], 1300, 0).etat === 'pas_assez_de_recul', 'aucun historique : pas assez de recul');
  ok(M.repartirParSaisonnalite(saison, -5, 0).etat === 'cible_invalide', 'cible négative refusée');
  // 2. trajectoire
  const att = M.cibleAttendueADate(r, 2026, '2026-02-28');
  ok(att === r.mois[0].cible + r.mois[1].cible, 'fin de février : janvier + février, pas un prorata de l\'année');
  ok(Math.abs(att - 1300 * 59 / 365) > 1, 'la trajectoire n\'est pas la droite annuelle');
  const t = M.trajectoire(r, 2026, '2026-02-28', att + 10, 1300);
  ok(t.lecture === 'en_avance_ou_a_la_trajectoire' && t.reste_a_realiser === 1300 - att - 10, 'reste à réaliser = cible − réalisé');
  ok(M.trajectoire({ etat: 'pas_assez_de_recul' }, 2026, '2026-02-28', 1, 10).etat === 'indisponible', 'sans répartition, pas de trajectoire');
  // 3. projection
  const base = { cible: 900, realise: 600, periodeDebut: '2026-01-01', periodeFin: '2026-01-31', jourCourant: '2026-01-20', joursMesures: 20, joursOuvertsRestants: 11 };
  ok(M.projeter(base).etat === 'atteint_a_ce_rythme', 'rythme suffisant');
  ok(M.projeter(Object.assign({}, base, { cible: 5000 })).etat === 'pas_atteint_a_ce_rythme', 'rythme insuffisant');
  ok(M.projeter(Object.assign({}, base, { jourCourant: '2026-01-10', joursMesures: 10 })).etat === 'trop_tot', 'avant la moitié : trop tôt');
  ok(M.projeter(Object.assign({}, base, { jourCourant: '2026-01-16', joursMesures: 16 })).etat !== 'trop_tot', 'à la moitié : on peut dire');
  ok(M.projeter(Object.assign({}, base, { joursMesures: 9 })).etat === 'trop_tot', 'trop peu de jours mesurés : trop tôt');
  const trou = M.projeter(Object.assign({}, base, { jourCourant: '2026-01-20', joursMesures: 10, realise: 600 }));
  ok(trou.rythme_par_jour_mesure === 60, 'les jours sans mesure ne diluent pas le rythme (pas de zéro)');
  // 3 bis. phrases de situation : un libellé par cas
  const tr = (lecture) => ({ etat: 'ok', lecture });
  const pj = (etat) => ({ etat });
  ok(M.phraseSituation({ cible: null }).trajectoire === 'Aucun objectif officiel posé pour cette période.', 'phrase : sans objectif');
  ok(/Réalisé non mesuré/.test(M.phraseSituation({ cible: 10, realise: null }).trajectoire), 'phrase : réalisé non mesuré (jamais zéro)');
  ok(M.phraseSituation({ cible: 10, realise: 5, trajectoire: { etat: 'indisponible' }, projection: pj('trop_tot') }).trajectoire === 'Pas assez de recul pour comparer à la saison.', 'phrase : pas assez de recul');
  ok(M.phraseSituation({ cible: 10, realise: 5, trajectoire: tr('en_avance_ou_a_la_trajectoire'), projection: pj('trop_tot') }).trajectoire === 'En avance sur la trajectoire de la saison.', 'phrase : en avance');
  ok(M.phraseSituation({ cible: 10, realise: 5, trajectoire: tr('en_retard_sur_la_trajectoire'), projection: pj('trop_tot') }).trajectoire === 'En retard sur la trajectoire de la saison.', 'phrase : en retard');
  ok(M.phraseSituation({ cible: 10, realise: 5, trajectoire: tr('en_retard_sur_la_trajectoire'), projection: pj('trop_tot') }).projection === 'Trop tôt pour dire si l\'objectif sera atteint.', 'phrase : trop tôt pour dire');
  ok(M.phraseSituation({ cible: 10, realise: 5, trajectoire: tr('en_retard_sur_la_trajectoire'), projection: pj('atteint_a_ce_rythme') }).projection === 'Objectif atteint à ce rythme.', 'phrase : atteint à ce rythme');
  ok(M.phraseSituation({ cible: 10, realise: 5, trajectoire: tr('en_avance_ou_a_la_trajectoire'), projection: pj('pas_atteint_a_ce_rythme') }).projection === 'Objectif pas atteint à ce rythme.', 'phrase : pas atteint à ce rythme');
  // 4. révisions
  const h = M.historiqueRevisions(objectifsLignes);
  ok(h.initial.cible === 1000 && h.revisions.length === 1 && h.revisions[0].sens === 'a_la_baisse' && h.revisions[0].motif === 'travaux' && h.revisions[0].auteur === 'p2' && h.courant.cible === 800, 'initial, révision à la baisse, auteur, motif');
  const l = M.lireEcartAuxObjectifs(900, 1000, 800);
  ok(l.lecture === 'atteint_apres_revision_a_la_baisse' && l.atteint_initial === false && l.objectif_revu_a_la_baisse === true, 'atteint après baisse distingué d\'une meilleure performance');
  ok(M.lireEcartAuxObjectifs(1100, 1000, 1000).lecture === 'atteint', 'meilleure performance : atteint, sans mention de révision');
  // 5. potentiel
  const p = M.potentiel([
    { moteur: 'tarif', cle: 'art1', nature: 'marge_eur', montant: 100, unite: 'EUR', statut: 'estime' },
    { moteur: 'stock', cle: 'art1', nature: 'marge_eur', montant: 100, unite: 'EUR', statut: 'estime' },
    { moteur: 'stock', cle: 'art2', nature: 'marge_eur', montant: 50, unite: 'EUR', statut: 'estime' },
    { moteur: 'carb', cle: 'c1', nature: 'litres', montant: 3000, unite: 'L', statut: 'estime' },
    { moteur: 'tarif', cle: 'art3', nature: 'marge_eur', montant: 20, unite: 'EUR', statut: 'realise' },
  ], ['tarif', 'stock', 'carb']);
  const eur = p.par_nature.find((x) => x.nature === 'marge_eur'); const lit = p.par_nature.find((x) => x.nature === 'litres');
  ok(eur.estime === 150, 'article vu par deux moteurs compté une seule fois');
  ok(eur.realise === 20 && eur.estime === 150, 'estimé et réalisé séparés');
  ok(lit.estime === 3000 && p.par_nature.length === 2 && p.total_toutes_natures === null, 'natures différentes jamais additionnées');
  ok(p.doublons_ecartes.length === 1, 'le doublon écarté est tracé');
  // 6. origine
  ok(/pas encore validée/.test(M.mentionOrigine('proposition_nexus', 'propose')), 'proposition de NEXUS non validée marquée');
  ok(!/pas encore/.test(M.mentionOrigine('proposition_nexus', 'officiel')), 'validée : plus de « pas encore »');
  ok(M.mentionOrigine('gerant', 'propose') === null, 'objectif du gérant : aucune mention');
  return n;
}
const n = epreuves(charger2(SRC));
const mutants = [
  ['répartition égale (cible/12)', 'brut[m] = cibleUnites * moyenne[m] / total;', 'brut[m] = cibleUnites / 12;'],
  ['reste non distribué', 'for (let i = 0; i < reste; i++) base[ordre[i]] += 1;', ''],
  ['douze mois non exigés', 'manquants.length > 12 - MOIS_MINIMUM_RECUL', 'manquants.length > 6'],
  ['trajectoire en droite', 'cumul += repartition.mois[m - 1].cible;', 'cumul += repartition.mois[m - 1].cible;'],
  ['projection avant la moitié', 'ecoules * 2 < total', 'ecoules * 4 < total'],
  ['jours mesurés non exigés', 'p.joursMesures >= JOURS_MESURES_MINIMUM', 'true'],
  ['jour sans mesure compté zéro', 'p.realise / p.joursMesures', 'p.realise / ecoules'],
  ['révision à la baisse non lue', "n.cible < cur.cible ? 'a_la_baisse'", "n.cible < cur.cible ? 'a_la_hausse'"],
  ['doublon compté deux fois', 'if (!ex) { choisis[k] = g; return; }', 'choisis[k + Math.random()] = g; return;'],
  ['estimé mêlé au réalisé', "if (g.statut === 'realise') n.realise += g.montant; else n.estime += g.montant;", 'n.estime += g.montant;'],
  ['natures additionnées', 'total_toutes_natures: null', 'total_toutes_natures: 1'],
  ['phrase en retard lue en avance', "'En retard sur la trajectoire de la saison.'", "'En avance sur la trajectoire de la saison.'"],
  ['trop tôt lu comme atteint', "if (!j || j.etat === 'trop_tot') projection", "if (!j) projection"],
  ['proposition non marquée', "if (origine === 'proposition_nexus' && statut !== 'officiel')", 'if (false)'],
];
// Le mutant « droite » doit réellement changer le comportement : on remplace la formule par un prorata annuel.
mutants[3] = ['trajectoire en droite', 'return cumul;\n  }\n  function trajectoire', 'return repartition.annee * (joursEntre(annee + \'-01-01\', jourCourant) / 365);\n  }\n  function trajectoire'];
mutants.forEach(([nom, a, b]) => {
  assert.ok(SRC.includes(a), 'ancre du mutant « ' + nom + ' » introuvable');
  let rouge = false; try { epreuves(charger2(SRC.replace(a, b))); } catch (x) { rouge = true; }
  assert.ok(rouge, 'mutant « ' + nom + ' » non détecté');
});
console.log('OK — moteur des objectifs : ' + n + ' vérifications, ' + mutants.length + ' mutants détectés\n' + n + '/' + n);
