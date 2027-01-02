'use strict';
// MARGE-COUT-STOCK-DEBUT-MOIS, incrément 1 : épreuves de la fonction pure coutDesVentesDuMois (nexus-carburant-cout-couches.js), avec leurs MUTANTS.
// Fiche : docs/conception/marge-cout-stock-debut-mois-fiche.md, section 8.1. Données FICTIVES (Station A, fictive) : aucune valeur réelle.
// Règle 12.10 du référentiel : une règle, un mutant. Chaque mutant est un REMPLACEMENT TEXTUEL exact dans le source du module ; il doit être
// TUÉ, c'est-à-dire faire échouer au moins une épreuve (et les épreuves nommées). Un mutant qui survit est une épreuve manquante : le test échoue.
// Ce que ces épreuves NE prouvent PAS : l'accord avec les données réelles (l'outil de lecture seule les lira, fourni par Guardian), ni aucun branchement
// d'écran (il n'y en a aucun dans cet incrément).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');

const FICHIER = path.join(__dirname, 'nexus-carburant-cout-couches.js');
const SRC = fs.readFileSync(FICHIER, 'utf8');
function charger(texte) { const m = new Module(FICHIER, module); m.filename = FICHIER; m.paths = Module._nodeModulePaths(path.dirname(FICHIER)); m._compile(texte, FICHIER); return m.exports; }

// ---------- aides ----------
const jour = (mois, j) => mois + '-' + String(j).padStart(2, '0');
const jours = (mois, de, a) => { const o = []; for (let j = de; j <= a; j++) o.push(jour(mois, j)); return o; };
// une ligne de ventes par jour (0 L par défaut), position 'apres' sauf indication
const rangees = (mois, de, a, carte, position) => jours(mois, de, a).map((d) => ({ id: 'v' + d, date: d, quart: '1', litres: carte[d] === undefined ? 0 : carte[d], position: (position && position[d]) || 'apres' }));
const C = (litres, cout) => ({ litres, cout });
const eur = (x) => Math.round(x * 100) / 100;

const EPREUVES = [];
const ep = (nom, f) => EPREUVES.push([nom, f]);

// Exemple de la fiche 3.8 (GO), novembre puis décembre, enchaînés par les couches de fin de mois.
function goNovembre(M, plus) {
  return M.coutDesVentesDuMois(Object.assign({
    carburant: 'go', mois: '2026-11', methode: M.METHODES_COUT_CARBURANT.go,
    grainePointZero: { date: '2026-11-01', litres: 10000, cout: 1.0 },
    livraisons: [{ date: '2026-11-05', litres: 10000, cout: 1.1, ligneId: 'n1' }, { date: '2026-11-12', litres: 10000, cout: 1.1, ligneId: 'n2' }],
    ventes: rangees('2026-11', 2, 30, { '2026-11-03': 4000, '2026-11-08': 7000, '2026-11-20': 11000 }),
    joursAttendus: jours('2026-11', 1, 30), tarifDuMois: { prix: 1.1, sourceType: 'facture_fournisseur', traceSource: 'lettre_fournisseur' },
    tracesLignes: { n1: 'facture', n2: 'facture' },   // ATTENDU CHANGÉ (fiche #813, réponse 4) : seule une facture vérifiée confirme ; la valeur de référence de la fiche est celle d'un mois dont les livraisons sont facturées
  }, plus || {}));
}
function goDecembre(M, nov, plus) {
  return M.coutDesVentesDuMois(Object.assign({
    carburant: 'go', mois: '2026-12', methode: M.METHODES_COUT_CARBURANT.go,
    couchesAttendues: nov.couchesFin, couchesEnregistrees: nov.couchesFinEnregistrees, historiqueSoldes: nov.synthese.soldeAExpliquer.historique,
    releveDu1er: { litres: 8000, date: '2026-12-01', dateMesure: '2026-12-01' },
    livraisons: [{ date: '2026-12-03', litres: 15000, cout: 1.2, ligneId: 'd1' }],
    ventes: rangees('2026-12', 1, 31, { '2026-12-02': 3000, '2026-12-10': 14000 }, { '2026-12-01': 'avant' }),
    joursAttendus: jours('2026-12', 1, 31), tarifDuMois: { prix: 1.2, sourceType: 'facture_fournisseur', traceSource: 'lettre_fournisseur' },
    tracesLignes: { d1: 'facture' },
  }, plus || {}));
}
// Décembre à l'échelle de la fiche 3.11 : stock du 1er en deux couches, une livraison, une seule vente de 17 000 L
function decembre311(M, plus) {
  const att = (plus && plus.baisse) ? [C(2000, 1.2), C(6000, 1.1)] : [C(2000, 1.0), C(6000, 1.1)];
  const liv = (plus && plus.baisse) ? 1.0 : 1.2;
  const o = Object.assign({
    carburant: 'go', mois: '2026-12', methode: M.METHODES_COUT_CARBURANT.go, couchesAttendues: att,
    releveDu1er: { litres: 8000, date: '2026-12-01', dateMesure: '2026-12-01' },
    livraisons: [{ date: '2026-12-03', litres: 15000, cout: liv, ligneId: 'L0' }], tracesLignes: { L0: 'facture' },
    ventes: [{ id: 'v', date: '2026-12-10', quart: '1', litres: 17000, position: 'apres' }], tarifDuMois: { prix: liv, sourceType: 'facture_fournisseur', traceSource: 'lettre_fournisseur' },
  }, plus || {});
  delete o.baisse;
  return M.coutDesVentesDuMois(o);
}
const dec = (M, L, plus) => decembre311(M, Object.assign({ releveDu1er: { litres: L, date: '2026-12-01', dateMesure: '2026-12-01' } }, plus || {}));
const litresTotal = (couches) => couches.reduce((a, c) => a + M0.fr(c.litres).nombre(), 0);
let M0 = null;   // module non muté, pour les aides

// GNR de la fiche 3.8
function gnrDecembre(M, plus) {
  return M.coutDesVentesDuMois(Object.assign({
    carburant: 'gnr', mois: '2026-12', methode: M.METHODES_COUT_CARBURANT.gnr, couchesAttendues: [C(2600, 0.95)],
    releveDu1er: { litres: 2600, date: '2026-12-01', dateMesure: '2026-12-01' },
    livraisons: [{ date: '2026-12-10', litres: 5000, cout: 1.15 }],
    ventes: rangees('2026-12', 1, 31, { '2026-12-05': 100, '2026-12-12': 300 }, { '2026-12-01': 'avant' }), joursAttendus: jours('2026-12', 1, 31),
    tarifDuMois: { prix: 1.15, sourceType: 'saisie_manager' },
  }, plus || {}));
}

ep('1 : valeurs de référence GO (fiche 3.8) : 23 200,00 € en novembre, 19 600,00 € en décembre, stock de fin 6 000 L à 1,20000', (M) => {
  const nov = goNovembre(M);
  assert.strictEqual(nov.statut, 'ok'); assert.strictEqual(nov.synthese.coutCalcule, 23200);
  assert.deepStrictEqual(nov.couchesFin.map((c) => [M.fr(c.litres).nombre(), M.fr(c.cout).nombre()]), [[8000, 1.1]], 'le stock du 1er décembre garde le tarif de novembre, intact');
  const d = goDecembre(M, nov);
  assert.strictEqual(d.statut, 'ok'); assert.strictEqual(d.synthese.coutCalcule, 19600);
  assert.deepStrictEqual(d.couchesFin.map((c) => [M.fr(c.litres).nombre(), M.fr(c.cout).nombre()]), [[6000, 1.2]]);
  assert.strictEqual(d.synthese.etat, 'calcule'); assert.strictEqual(nov.synthese.etat, 'calcule');
});
ep('2 : ordre des couches : le stock du 1er sort avant les livraisons, quelle que soit l\'heure des livraisons', (M) => {
  const a = goNovembre(M), b = goNovembre(M, { livraisons: [{ date: '2026-11-02', litres: 10000, cout: 1.1 }, { date: '2026-11-25', litres: 10000, cout: 1.1 }] });
  assert.strictEqual(b.synthese.coutCalcule, a.synthese.coutCalcule, 'la date d\'une livraison du mois ne change pas le coût');
  const p = a.ventes.find((v) => v.id === 'v2026-11-03');
  assert.deepStrictEqual(p.parts.map((x) => M.fr(x.cout).nombre()), [1.0], 'les 4 000 premiers litres sortent du stock du 1er, à son coût');
  const q = a.ventes.find((v) => v.id === 'v2026-11-08');
  assert.deepStrictEqual(q.parts.map((x) => [M.fr(x.litres).nombre(), M.fr(x.cout).nombre()]), [[6000, 1.0], [1000, 1.1]]);
});
ep('3 : méthode par carburant : GO et SP95 en couches, GNR en prix moyen ; constante exportée et gelée, identique pour toutes les stations', (M) => {
  assert.deepStrictEqual({ ...M.METHODES_COUT_CARBURANT }, { go: 'premier_entre_premier_sorti', sp95: 'premier_entre_premier_sorti', gnr: 'prix_moyen' });
  assert.ok(Object.isFrozen(M.METHODES_COUT_CARBURANT));
  // GNR : aucune des ventes ne sort à « couches » : le coût d'après la livraison est un mélange, pas le tarif de la livraison
  const r = gnrDecembre(M);
  const apres = r.ventes.find((v) => v.id === 'v2026-12-12');
  assert.ok(Math.abs(apres.coutParLitre.nombre() - 13 / 12) < 1e-12);
  // SP95 se comporte comme GO
  const sp = M.coutDesVentesDuMois(Object.assign({}, goNovembre(M), { carburant: 'sp95' }));
  assert.ok(sp.statut, 'ok');
});
ep('4 : méthode non définie : refus visible, aucun repli (ni premier entré, premier sorti, ni prix moyen)', (M) => {
  for (const methode of [undefined, null, '', 'cmp', 'fifo']) {
    const r = goNovembre(M, { methode });
    assert.strictEqual(r.statut, 'non_calculable'); assert.strictEqual(r.motif, 'methode_non_definie'); assert.strictEqual(r.synthese.etat, 'non_calculable');
    assert.strictEqual(r.synthese.coutCalcule, null);
  }
  assert.strictEqual(M.libelleMotif('methode_non_definie', { nom: 'GNR' }), 'Coût non calculable : aucune méthode de coût n\'est définie pour le GNR.');
});
ep('5 : stock du 1er absent : non calculable, jamais le coût de la livraison seule ; GNR sans livraison calculable ; GNR avec livraison : stock avant livraison inconnu', (M) => {
  const r = decembre311(M, { releveDu1er: null });
  assert.strictEqual(r.statut, 'non_calculable'); assert.strictEqual(r.motif, 'stock_du_1er_absent');
  assert.ok(/n'est pas relevé/.test(r.synthese.libelleMotif));
  const g1 = gnrDecembre(M, { releveDu1er: null, livraisons: [] });
  assert.strictEqual(g1.statut, 'ok', 'GNR sans livraison : calculable sans relevé, coût du stock précédent connu, ventes complètes');
  assert.strictEqual(g1.synthese.coutCalcule, eur(400 * 0.95));
  const g2 = gnrDecembre(M, { releveDu1er: null });
  assert.strictEqual(g2.motif, 'stock_avant_livraison_inconnu');
  const g3 = gnrDecembre(M, { releveDu1er: null, livraisons: [], ventes: rangees('2026-12', 1, 31, { '2026-12-05': 100 }).filter((v) => v.date !== '2026-12-07') });
  assert.strictEqual(g3.statut, 'non_calculable', 'sans relevé, les ventes du mois doivent être complètes');
});
ep('6 : GNR (fiche 3.8) : 1,08333 €/L après la livraison, 420,00 € en décembre, stock de fin 7 200 L à 1,08333', (M) => {
  const r = gnrDecembre(M);
  assert.strictEqual(r.statut, 'ok'); assert.strictEqual(r.synthese.coutCalcule, 420);
  assert.strictEqual(M.fr(r.couchesFin[0].cout).nombre().toFixed(5), '1.08333'); assert.strictEqual(M.fr(r.couchesFin[0].litres).nombre(), 7200);
  const premierEntre = 400 * 0.95;
  assert.notStrictEqual(r.synthese.coutCalcule, premierEntre, 'le premier entré, premier sorti aurait donné 380,00 €');
  assert.strictEqual(r.synthese.effetTarif.coutEur, -40, 'effet tarif : 420,00 - 400 x 1,15 = -40,00 € sur le coût');
  assert.strictEqual(r.synthese.effetTarif.margeEur, 40);
});
ep('7 : deux livraisons de GNR dans le même mois : 1,10266 €/L et 422,90 €', (M) => {
  const r = gnrDecembre(M, {
    livraisons: [{ date: '2026-12-10', litres: 5000, cout: 1.15 }, { date: '2026-12-20', litres: 3000, cout: 1.15 }],
    ventes: rangees('2026-12', 1, 31, { '2026-12-05': 100, '2026-12-15': 150, '2026-12-22': 150 }, { '2026-12-01': 'avant' }),
  });
  assert.strictEqual(r.statut, 'ok');
  const v3 = r.ventes.find((v) => v.id === 'v2026-12-22');
  assert.strictEqual(v3.coutParLitre.nombre().toFixed(5), '1.10266');
  assert.strictEqual(r.synthese.coutCalcule, 422.9);
  const v2 = r.ventes.find((v) => v.id === 'v2026-12-15'); assert.strictEqual(v2.coutParLitre.nombre().toFixed(5), '1.08333');
});
ep('8 : chaîne de stock GNR : un jour manquant avant la livraison rend le stock inconnu ; jamais compté à zéro', (M) => {
  const r = gnrDecembre(M, { ventes: rangees('2026-12', 1, 31, { '2026-12-05': 100, '2026-12-12': 300 }, { '2026-12-01': 'avant' }).filter((v) => v.date !== '2026-12-07') });
  assert.strictEqual(r.statut, 'non_calculable'); assert.strictEqual(r.motif, 'stock_avant_livraison_inconnu');
  assert.ok(/livraison du 10 décembre/.test(r.synthese.libelleMotif), r.synthese.libelleMotif);
  // un quart en cours au moment de la mesure, avant la livraison : le stock avant livraison est inconnu lui aussi
  const r2 = gnrDecembre(M, { ventes: rangees('2026-12', 1, 31, { '2026-12-01': 50, '2026-12-05': 100, '2026-12-12': 300 }, { '2026-12-01': 'en_cours' }) });
  assert.strictEqual(r2.motif, 'stock_avant_livraison_inconnu');
  // un jour manquant APRÈS la livraison ne bloque pas : le coût est connu, la marge est partielle
  const r3 = gnrDecembre(M, { ventes: rangees('2026-12', 1, 31, { '2026-12-05': 100, '2026-12-12': 300 }, { '2026-12-01': 'avant' }).filter((v) => v.date !== '2026-12-20') });
  assert.strictEqual(r3.statut, 'ok'); assert.deepStrictEqual(r3.synthese.ventesManquantes.jours, ['2026-12-20']);
});
ep('9 : chaîne GNR : le stock avant la livraison vient du relevé du 1er et des ventes après la mesure, pas d\'une mesure à la livraison', (M) => {
  // relevé 2 500 L au lieu de 2 600 : stock avant livraison = 2 500 - 100 = 2 400 L (et non 2 500 attendus)
  const r = gnrDecembre(M, { releveDu1er: { litres: 2500, date: '2026-12-01', dateMesure: '2026-12-01' } });
  assert.strictEqual(r.statut, 'ok');
  const mel = (2400 * 0.95 + 5000 * 1.15) / 7400;
  assert.strictEqual(r.synthese.coutCalcule, eur(100 * 0.95 + 300 * mel));
  const alt = r.synthese.effetEcart.chaineSurNiveauAttendu;
  assert.strictEqual(alt.coutEur, 420);
  assert.strictEqual(alt.ecartMargeVsAffiche, eur(r.synthese.coutCalcule - 420));
  assert.strictEqual(r.synthese.effetEcart.affiche, 'niveauMesure');
  assert.ok(/la marge serait supérieure de 0,54 €/.test(r.synthese.effetEcart.phrase.texte), r.synthese.effetEcart.phrase.texte);
});
ep('10 : ventes supérieures au stock : litres sans couche écartés, motif écrit, aucun coût inventé', (M) => {
  const r = decembre311(M, { ventes: [{ id: 'v', date: '2026-12-10', quart: '1', litres: 24000, position: 'apres' }] });
  assert.strictEqual(r.statut, 'non_calculable'); assert.strictEqual(r.motif, 'ventes_superieures_au_stock');
  assert.strictEqual(r.synthese.litresNonCouverts, 1000);
  assert.ok(/1 000 L/.test(r.synthese.libelleMotif), r.synthese.libelleMotif);
  const g = gnrDecembre(M, { ventes: rangees('2026-12', 1, 31, { '2026-12-05': 100, '2026-12-12': 9000 }, { '2026-12-01': 'avant' }) });
  assert.strictEqual(g.motif, 'ventes_superieures_au_stock');
});
ep('11 : livraison sans coût : libellé exact, coût du stock avant livraison, cause « prix d\'achat manquant »', (M) => {
  const r = decembre311(M, { couchesAttendues: [C(8000, 1.1)], livraisons: [{ date: '2026-12-03', litres: 15000, cout: null }], tarifDuMois: { prix: 1.2, sourceType: 'facture_fournisseur', traceSource: 'lettre_fournisseur' } });
  assert.strictEqual(r.statut, 'ok'); assert.strictEqual(r.synthese.coutCalcule, 18700);
  assert.strictEqual(r.synthese.etat, 'estime'); assert.ok(r.synthese.causesEstime.indexOf('prix_achat_manquant') >= 0);
  assert.strictEqual(M.LIBELLE_PRIX_ACHAT_MANQUANT, 'Prix d\'achat manquant. Calcul estimé à partir du coût du stock avant livraison.');
  assert.ok(r.synthese.libellesCauses.indexOf('Prix d\'achat manquant. Calcul estimé à partir du coût du stock avant livraison.') >= 0);
  const vide = decembre311(M, { couchesAttendues: [{ litres: 8000, cout: null }], livraisons: [{ date: '2026-12-03', litres: 15000, cout: null }] });
  assert.strictEqual(vide.statut, 'non_calculable', 'aucun coût à reprendre : jamais zéro');
});
ep('12 : chaînage des mois : les couches de fin du mois M sont celles du mois M+1 ; le GNR traverse trois mois sans changer de coût', (M) => {
  const nov = goNovembre(M), d = goDecembre(M, nov);
  assert.strictEqual(litresTotal(nov.couchesFin), 8000, 'les couches de fin de novembre existent');
  assert.strictEqual(d.statut, 'ok', 'elles sont les couches attendues de décembre');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(d.couchesFinEnregistrees)), JSON.parse(JSON.stringify(d.couchesFin)), 'sans écart, les deux piles coïncident');
  let g = gnrDecembre(M, { livraisons: [] }), att = g.couchesFin;
  for (const mois of ['2027-01', '2027-02']) {
    g = M.coutDesVentesDuMois({ carburant: 'gnr', mois, methode: 'prix_moyen', couchesAttendues: att, livraisons: [], releveDu1er: null, ventes: rangees(mois, 1, 28, { [mois + '-10']: 50 }), joursAttendus: jours(mois, 1, 28) });
    assert.strictEqual(g.statut, 'ok'); assert.strictEqual(M.fr(g.couchesFin[0].cout).nombre(), 0.95); att = g.couchesFin;
  }
  assert.strictEqual(M.fr(att[0].litres).nombre(), 2600 - 400 - 100);
});
ep('13 : relevé pris APRÈS l\'ouverture (3.10) : seules les ventes postérieures à l\'heure de la mesure sortent du stock du 1er ; écart 0, coût 19 600,00 € une seule fois', (M) => {
  const quarts = { 1: { debut: '05:00', fin: '09:30' }, 2: { debut: '09:30', fin: '17:00' } };
  const cl = M.classerVentes([{ id: 'q1', date: '2026-12-01', quart: '1', litres: 600 }, { id: 'q2', date: '2026-12-01', quart: '2', litres: 0 }, { id: 'j0', date: '2026-11-30', quart: '2', litres: 10 }, { id: 'j2', date: '2026-12-02', quart: '1', litres: 5 }],
    { mesureLe: '2026-12-01T14:00:00Z', dateReleve: '2026-12-01', fuseau: 'America/Martinique', quarts });
  assert.strictEqual(cl.dateMesure, '2026-12-01');
  assert.deepStrictEqual(cl.ventes.map((v) => v.position), ['avant', 'en_cours', 'avant', 'apres'], 'mesure à 10 h 00 locale : le quart 1 est clos, le quart 2 est en cours');
  const ventes = [{ id: 'q1', date: '2026-12-01', quart: '1', litres: 600, position: 'avant' }, { id: 'a', date: '2026-12-10', quart: '1', litres: 16400, position: 'apres' }];
  const r = M.coutDesVentesDuMois({ carburant: 'go', mois: '2026-12', methode: 'premier_entre_premier_sorti', couchesAttendues: [C(8000, 1.1)], releveDu1er: { litres: 7400, date: '2026-12-01', dateMesure: '2026-12-01' },
    livraisons: [{ date: '2026-12-03', litres: 15000, cout: 1.2, ligneId: 'L1' }], tracesLignes: { L1: 'facture' }, ventes, tarifDuMois: { prix: 1.2, sourceType: 'facture_fournisseur', traceSource: 'lettre_fournisseur' } });   // ligne facturée : seule une facture confirme
  assert.strictEqual(r.synthese.effetEcart.ecartL, 0, 'niveau mesuré 7 400 - niveau attendu (8 000 - 600) = 0');
  assert.strictEqual(r.synthese.coutCalcule, 19600);
  assert.strictEqual(r.synthese.effetEcart.effetNonNul, false); assert.strictEqual(r.synthese.etat, 'calcule');
  assert.strictEqual(r.litresAExpliquer, 0);
});
ep('14 : quart en cours ou heures absentes : écart en intervalle, jamais un chiffre unique ; marge estimée', (M) => {
  const quarts = { 1: { debut: '05:00', fin: '09:30' } };
  const cl = M.classerVentes([{ id: 'q1', date: '2026-12-01', quart: '1', litres: 600 }], { mesureLe: '2026-12-01T11:00:00Z', dateReleve: '2026-12-01', fuseau: 'America/Martinique', quarts });
  assert.strictEqual(cl.ventes[0].position, 'en_cours', 'relevé à 07 h 00 locale, pendant le quart 1');
  const a = M.classerVentes([{ id: 'q', date: '2026-12-01', quart: '1', litres: 600 }, { id: 'q2', date: '2026-12-01', quart: '9', litres: 1 }], { mesureLe: '2026-12-01T11:00:00Z', dateReleve: '2026-12-01', fuseau: 'America/Martinique', quarts });
  assert.strictEqual(a.ventes[1].position, 'inconnue', 'quart sans heures : inconnu, jamais zéro');
  const b = M.classerVentes([{ id: 'q', date: '2026-12-01', quart: '1', litres: 600 }], { mesureLe: null, dateReleve: '2026-12-01', quarts });
  assert.strictEqual(b.ventes[0].position, 'inconnue', 'sans heure de mesure : inconnu');
  assert.throws(() => M.classerVentes([], { mesureLe: '2026-12-01T11:00:00Z', dateReleve: '2026-12-01' }), /fuseau/);
  const r = M.coutDesVentesDuMois({ carburant: 'go', mois: '2026-12', methode: 'premier_entre_premier_sorti', couchesAttendues: [C(8000, 1.1)], releveDu1er: { litres: 7800, date: '2026-12-01', dateMesure: '2026-12-01' },
    livraisons: [{ date: '2026-12-03', litres: 15000, cout: 1.2 }], ventes: [{ id: 'q1', date: '2026-12-01', quart: '1', litres: 600, position: cl.ventes[0].position }, { id: 'a', date: '2026-12-10', quart: '1', litres: 16400, position: 'apres' }], tarifDuMois: { prix: 1.2, sourceType: 'facture_fournisseur', traceSource: 'lettre_fournisseur' } });
  const e = r.synthese.effetEcart;
  assert.strictEqual(e.intervalle, true); assert.deepStrictEqual(e.ecartL, { min: -200, max: 400 });
  assert.deepStrictEqual(e.ecartPct, { min: -2.5, max: 5.41 });
  assert.strictEqual(e.jaugeageAVerifier, false, 'l\'intervalle contient 0 : pas de « Jaugeage à vérifier »');
  assert.strictEqual(e.scenarios, null, 'aucun chiffre unique inventé'); assert.strictEqual(r.litresAExpliquer, null);
  assert.ok(/entre −200 L et \+400 L/.test(e.phrase.texte), e.phrase.texte);
  assert.strictEqual(r.synthese.soldeAExpliquer.litres, null);
  // granularité absente traitée comme zéro : le quart inconnu ne doit pas faire un écart unique
  assert.ok(typeof e.ecartL === 'object');
});
ep('15 : écart positif : excédent de 300 L, coût 19 400,00 € sur la pile attendue, 300 L « à vérifier » sans prix, phrase « supérieure de 30 € », intervalle de 30 € à 60 €', (M) => {
  const r = dec(M, 8300), e = r.synthese.effetEcart;
  assert.strictEqual(r.synthese.coutCalcule, 19400); assert.strictEqual(r.litresAExpliquer, 300); assert.strictEqual(e.affiche, 'pileAttendue');
  assert.strictEqual(e.scenarios.couchesRecentes.coutEur, 19370); assert.strictEqual(e.scenarios.couchesAnciennes.coutEur, 19340);
  assert.strictEqual(e.phrase.texte, 'Si les 300 L proviennent de l\'ancien stock, la marge serait supérieure de 30 €. Selon la couche d\'origine : de 30 € à 60 €.');
  assert.deepStrictEqual(e.intervalleMargeEur, { de: 30, a: 60 });
  assert.strictEqual(r.synthese.etat, 'estime'); assert.ok(r.synthese.causesEstime.indexOf('ecart_jaugeage') >= 0);
  // une seule couche : un seul montant, sans intervalle
  const u = dec(M, 8300, { couchesAttendues: [C(8000, 1.1)] });
  assert.strictEqual(u.synthese.coutCalcule, 19600); assert.strictEqual(u.synthese.effetEcart.scenarios.couchesRecentes.coutEur, 19570); assert.strictEqual(u.synthese.effetEcart.scenarios.couchesAnciennes.coutEur, 19570);
  assert.strictEqual(u.synthese.effetEcart.phrase.texte, 'Si les 300 L proviennent de l\'ancien stock, la marge serait supérieure de 30 €.');
});
ep('16 : écart négatif et plafond : manque de 300 L, 17 000 L vendus : 19 430,00 € (et non 19 400,00 €) ; S ≤ L : aucun changement ; L < S < A : +10,00 € ; fin de mois 5 700 L', (M) => {
  const r = dec(M, 7700), e = r.synthese.effetEcart;
  assert.strictEqual(r.synthese.coutCalcule, 19430); assert.strictEqual(e.coutPileAttendueEur, 19400); assert.strictEqual(e.affiche, 'couchesRecentes');
  assert.strictEqual(r.litresAExpliquer, -300);
  assert.deepStrictEqual(r.couchesFin.map((c) => [M.fr(c.litres).nombre(), M.fr(c.cout).nombre()]), [[5700, 1.2]], 'fin de mois 5 700 L');
  assert.ok(e.scenarios.couchesRecentes && e.scenarios.couchesAnciennes, 'les deux scénarios sont portés par la sortie');
  const s = dec(M, 7700, { ventes: [{ id: 'v', date: '2026-12-10', quart: '1', litres: 7000, position: 'apres' }] });
  assert.strictEqual(s.synthese.coutCalcule, 7500); assert.strictEqual(s.synthese.effetEcart.coutPileAttendueEur, 7500, 'S <= L : le plafond ne change pas le coût affiché');
  // CORRECTION DE LA FICHE 3.11 : le scénario « couches anciennes » vaut 7 530,00 € (1 700 L à 1,00000 + 5 300 L à 1,10000), pas 7 500,00 € : l'effet n'est pas nul
  assert.strictEqual(s.synthese.effetEcart.scenarios.couchesRecentes.coutEur, 7500); assert.strictEqual(s.synthese.effetEcart.scenarios.couchesAnciennes.coutEur, 7530);
  assert.strictEqual(s.synthese.effetEcart.scenarios.couchesAnciennes.ecartMargeVsAffiche, -30); assert.strictEqual(s.synthese.etat, 'estime');
  const m = dec(M, 7700, { ventes: [{ id: 'v', date: '2026-12-10', quart: '1', litres: 7800, position: 'apres' }] });
  assert.strictEqual(m.synthese.coutCalcule, 8390); assert.strictEqual(m.synthese.effetEcart.coutPileAttendueEur, 8380);
  assert.strictEqual(m.synthese.effetEcart.coutPileAttendueEur + 10, m.synthese.coutCalcule);
});
ep('17 : hausse du tarif, manque : 19 430,00 € (récentes) et 19 460,00 € (anciennes), marge surestimée de 30,00 € par rapport au scénario ancien, phrase « inférieure de 30 € au plus »', (M) => {
  const e = dec(M, 7700).synthese.effetEcart;
  assert.strictEqual(e.scenarios.couchesRecentes.coutEur, 19430); assert.strictEqual(e.scenarios.couchesAnciennes.coutEur, 19460);
  assert.strictEqual(e.scenarios.couchesAnciennes.ecartMargeVsAffiche, -30, 'la marge du scénario ancien est inférieure de 30 € : le chiffre affiché la surestime');
  assert.strictEqual(e.margeAfficheeVsPileAttendue, -30, 'comparée à la pile attendue, la marge affichée est plus basse de 30 €');
  assert.strictEqual(e.phrase.texte, 'Si les 300 L manquants provenaient de l\'ancien stock, la marge serait inférieure de 30 € au plus.');
  assert.strictEqual(e.phrase.auPlus, true); assert.strictEqual(e.phrase.sens, 'inferieure');
});
ep('18 : baisse du tarif, manque : pile attendue 18 000,00 €, récentes 17 970,00 €, anciennes 17 940,00 € ; la marge affichée AUGMENTE de 30,00 € ; phrase « supérieure de 30 € au plus »', (M) => {
  const r = dec(M, 7700, { baisse: true }), e = r.synthese.effetEcart;
  assert.strictEqual(e.coutPileAttendueEur, 18000); assert.strictEqual(r.synthese.coutCalcule, 17970);
  assert.strictEqual(e.scenarios.couchesAnciennes.coutEur, 17940);
  assert.strictEqual(e.margeAfficheeVsPileAttendue, 30, 'le plafond augmente la marge quand le tarif baisse : jamais « jamais surestimée »');
  assert.strictEqual(e.scenarios.couchesAnciennes.ecartMargeVsAffiche, 30);
  assert.strictEqual(e.phrase.texte, 'Si les 300 L manquants provenaient de l\'ancien stock, la marge serait supérieure de 30 € au plus.');
  assert.strictEqual(e.phrase.sens, 'superieure');
});
ep('19 : hausse et baisse, excédent : de +30,00 € à +60,00 € en hausse, de -30,00 € à -60,00 € en baisse ; phrases « supérieure » puis « inférieure »', (M) => {
  const h = dec(M, 8300).synthese.effetEcart, b = dec(M, 8300, { baisse: true }).synthese.effetEcart;
  assert.deepStrictEqual(h.intervalleMargeEur, { de: 30, a: 60 }); assert.deepStrictEqual(b.intervalleMargeEur, { de: -60, a: -30 });
  assert.strictEqual(dec(M, 8300, { baisse: true }).synthese.coutCalcule, 18000);
  assert.strictEqual(b.scenarios.couchesRecentes.coutEur, 18030); assert.strictEqual(b.scenarios.couchesAnciennes.coutEur, 18060);
  assert.strictEqual(b.phrase.texte, 'Si les 300 L proviennent de l\'ancien stock, la marge serait inférieure de 30 €. Selon la couche d\'origine : de 30 € à 60 € de moins.');
  assert.ok(/supérieure de 30 €\./.test(h.phrase.texte));
  // excédent de 80 L (+1,00 %) : de +8,00 € à +16,00 €
  const p = dec(M, 8080).synthese.effetEcart; assert.deepStrictEqual(p.intervalleMargeEur, { de: 8, a: 16 }); assert.strictEqual(p.ecartPct, 1);
});
ep('20 : écart qui persiste deux mois : « Solde à expliquer » +300 L (pas 600 L), écart nouveau 0 L, historique conservé, valorisation de janvier 15 000,00 € ; déclaration simulée : solde 0 L, historique conservé', (M) => {
  const d = dec(M, 8300);
  assert.strictEqual(d.synthese.soldeAExpliquer.litres, 300); assert.strictEqual(d.synthese.soldeAExpliquer.ecartNouveauL, 300);
  assert.deepStrictEqual(d.couchesFin.map((c) => [M.fr(c.litres).nombre(), M.fr(c.cout).nombre()]), [[6000, 1.2]], 'l\'excédent n\'est affecté à aucune couche');
  const janvier = (att, enr, hist, releve, plus) => M.coutDesVentesDuMois(Object.assign({ carburant: 'go', mois: '2027-01', methode: 'premier_entre_premier_sorti', couchesAttendues: att, couchesEnregistrees: enr, historiqueSoldes: hist,
    releveDu1er: { litres: releve, date: '2027-01-01', dateMesure: '2027-01-01' }, livraisons: [{ date: '2027-01-05', litres: 10000, cout: 1.3 }],
    ventes: [{ id: 'j', date: '2027-01-10', quart: '1', litres: 12000, position: 'apres' }], tarifDuMois: { prix: 1.3, sourceType: 'facture_fournisseur', traceSource: 'lettre_fournisseur' } }, plus || {}));
  const j = janvier(d.couchesFin, d.couchesFinEnregistrees, d.synthese.soldeAExpliquer.historique, 6300);
  assert.strictEqual(j.synthese.soldeAExpliquer.litres, 300, 'le solde reste 300 L, pas 600 L'); assert.strictEqual(j.synthese.soldeAExpliquer.ecartNouveauL, 0);
  assert.deepStrictEqual(j.synthese.soldeAExpliquer.historique, [{ mois: '2026-12', litres: 300 }, { mois: '2027-01', litres: 300 }]);
  assert.strictEqual(j.synthese.coutCalcule, 15000);
  const sans = janvier(d.couchesFin, d.couchesFinEnregistrees, d.synthese.soldeAExpliquer.historique, 6300, { couchesAttendues: d.couchesFin });
  assert.strictEqual(sans.synthese.coutCalcule, 15000);
  // février : une déclaration de 300 L explique l'écart
  const f = M.coutDesVentesDuMois({ carburant: 'go', mois: '2027-02', methode: 'premier_entre_premier_sorti', couchesAttendues: j.couchesFin, couchesEnregistrees: j.couchesFinEnregistrees, historiqueSoldes: j.synthese.soldeAExpliquer.historique,
    releveDu1er: { litres: 4300, date: '2027-02-01', dateMesure: '2027-02-01' }, livraisons: [], ventes: [{ id: 'f', date: '2027-02-10', quart: '1', litres: 1000, position: 'apres' }], litresExpliquesCumules: 300 });
  assert.strictEqual(f.synthese.soldeAExpliquer.litres, 0);
  assert.deepStrictEqual(f.synthese.soldeAExpliquer.historique, [{ mois: '2026-12', litres: 300 }, { mois: '2027-01', litres: 300 }, { mois: '2027-02', litres: 0 }], 'historique conservé, rien n\'est effacé');
  // un manque qui persiste : le solde se calcule sur la chaîne des ENREGISTREMENTS, jamais sur la pile corrigée par la mesure
  const m = dec(M, 7700);
  assert.strictEqual(m.synthese.soldeAExpliquer.litres, -300);
  const jm = janvier(m.couchesFin, m.couchesFinEnregistrees, m.synthese.soldeAExpliquer.historique, 5700);
  assert.strictEqual(jm.synthese.soldeAExpliquer.litres, -300, 'le manque de décembre persiste'); assert.strictEqual(jm.synthese.soldeAExpliquer.ecartNouveauL, 0);
  assert.strictEqual(litresTotal(m.couchesFin), 5700); assert.strictEqual(litresTotal(m.couchesFinEnregistrees), 6000);
  // chaîne incomplète : le solde est non calculable, jamais un faux zéro
  const inc = janvier(d.couchesFin, d.couchesFinEnregistrees, d.synthese.soldeAExpliquer.historique, 6300, { chaineEnregistreeComplete: false });
  assert.strictEqual(inc.synthese.soldeAExpliquer.litres, null); assert.strictEqual(inc.synthese.soldeAExpliquer.motif, 'chaine_incomplete');
});
ep('21 : source du tarif : lettre (même sur « facture_fournisseur » par défaut), barème, facture, saisie manager ; une saisie manager seule n\'est JAMAIS « prix de gros maximal »', (M) => {
  const GM = 'Prix de gros maximal, tant que la facture de cette livraison ne confirme pas le coût';
  const s = (t) => M.sourceDuTarif(t);
  assert.deepStrictEqual(s({ sourceType: 'facture_fournisseur', traceSource: 'lettre_fournisseur' }), { code: 'gros_maximal_lettre', libelle: GM });
  assert.strictEqual(s({ sourceType: 'saisie_manager', traceSource: 'lettre_fournisseur' }).code, 'gros_maximal_lettre');
  assert.strictEqual(s({ sourceType: 'facture_fournisseur', traceSource: 'correction_tarif', referenceTarif: 'ARRETE-FICTIF-02' }).code, 'gros_maximal_lettre');
  assert.strictEqual(s({ sourceType: 'facture_fournisseur', traceSource: 'correction_tarif', referenceTarif: '  ' }).code, 'origine_a_confirmer', 'correction sans référence : rien n\'établit la pièce');
  assert.deepStrictEqual(s({ sourceType: 'bareme' }), { code: 'gros_maximal_bareme', libelle: GM });
  assert.deepStrictEqual(s({ sourceType: 'facture_fournisseur' }), { code: 'origine_a_confirmer', libelle: 'Origine du prix à confirmer' }, 'un tarif « facture » par défaut, sans trace, n\'est jamais « Facture fournisseur »');
  assert.deepStrictEqual(s({ sourceType: 'saisie_manager' }), { code: 'saisie_non_etablie', libelle: 'Saisie manager : source non établie' });
  assert.notStrictEqual(s({ sourceType: 'saisie_manager' }).libelle, GM);
  for (const t of [{ sourceType: 'autre' }, { sourceType: 'bareme', traceSource: 'retour' }, { sourceType: 'facture_fournisseur', traceSource: 'non_precise' }, { sourceType: 'inconnu' }, {}, null]) assert.strictEqual(s(t).code, 'non_etablie');
  // dans la synthèse : une livraison dont la trace dit « facture » porte « Facture fournisseur », l'autre le libellé du tarif
  const r = decembre311(M, { tarifDuMois: { prix: 1.2, sourceType: 'facture_fournisseur', traceSource: 'lettre_fournisseur' }, livraisons: [{ date: '2026-12-03', litres: 15000, cout: 1.2, ligneId: 'L1' }], tracesLignes: { L1: 'facture' } });
  const liv = r.synthese.effetTarif.parCouche.filter((c) => c.origine === 'livraison'), stock = r.synthese.effetTarif.parCouche.filter((c) => c.origine === 'stock_du_1er');
  assert.strictEqual(liv[0].source.code, 'facture_fournisseur'); assert.strictEqual(stock[0].source.code, 'stock_du_1er');
  assert.strictEqual(r.synthese.effetTarif.sourceTarif.code, 'gros_maximal_lettre');
  const r2 = decembre311(M, { tarifDuMois: { prix: 1.2, sourceType: 'facture_fournisseur', traceSource: 'lettre_fournisseur' }, livraisons: [{ date: '2026-12-03', litres: 15000, cout: 1.2, ligneId: 'L1' }], tracesLignes: { L1: 'tarif' } });
  assert.strictEqual(r2.synthese.effetTarif.parCouche.filter((c) => c.origine === 'livraison')[0].source.code, 'gros_maximal_lettre');
  const r3 = decembre311(M, { tarifDuMois: null });
  assert.strictEqual(r3.synthese.effetTarif.disponible, false); assert.strictEqual(r3.synthese.effetTarif.motif, 'tarif_du_mois_absent');
});
ep('22 : aucune affectation de l\'écart : l\'excédent ne change ni les couches de fin ni la valorisation affichée ; « Marge estimée » même sous 3 %, « Jaugeage à vérifier » au-delà seulement', (M) => {
  const a = dec(M, 8000), b = dec(M, 8300);
  assert.strictEqual(a.synthese.coutCalcule, b.synthese.coutCalcule, 'valorisation sur la pile attendue pour un excédent, quel que soit L');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a.couchesFin)), JSON.parse(JSON.stringify(b.couchesFin)));
  const p1 = dec(M, 8080).synthese;
  assert.strictEqual(p1.etat, 'estime'); assert.strictEqual(p1.effetEcart.jaugeageAVerifier, false, '+1,00 % : estimé sans « Jaugeage à vérifier »');
  // +3,75 % avec effet nul (1 500 L vendus, tous du plus ancien stock) : « Jaugeage à vérifier » seulement
  const p2 = dec(M, 8300, { ventes: [{ id: 'v', date: '2026-12-10', quart: '1', litres: 1500, position: 'apres' }] }).synthese;
  assert.strictEqual(p2.effetEcart.ecartPct, 3.75); assert.strictEqual(p2.effetEcart.jaugeageAVerifier, true); assert.strictEqual(p2.effetEcart.effetNonNul, false); assert.strictEqual(p2.etat, 'calcule');
  assert.strictEqual(M.LIBELLE_JAUGEAGE, 'Jaugeage à vérifier'); assert.strictEqual(M.LIBELLES_CAUSES.ecart_jaugeage, 'Marge estimée : écart de jauge d\'origine inconnue');
  assert.strictEqual(dec(M, 8300).synthese.effetEcart.jaugeageAVerifier, true);
  assert.strictEqual(dec(M, 7700).synthese.effetEcart.ecartPct, -3.75); assert.strictEqual(dec(M, 7700).synthese.effetEcart.jaugeageAVerifier, true, 'un manque de 3,75 % est au-delà de 3 %');
});
ep('23 : mois de démarrage : la graine datée du point zéro tient lieu de stock du 1er ; aucun relevé exigé ; ventes antérieures hors calcul ; quart du point zéro écarté', (M) => {
  const base = { carburant: 'go', mois: '2026-11', methode: 'premier_entre_premier_sorti', grainePointZero: { date: '2026-11-15', litres: 10000, cout: 1.0 }, livraisons: [], tarifDuMois: { prix: 1.0, sourceType: 'facture_fournisseur', traceSource: 'lettre_fournisseur' } };
  const ventes = [{ id: 'a', date: '2026-11-10', quart: '1', litres: 500, position: 'avant' }, { id: 'b', date: '2026-11-15', quart: '1', litres: 200, position: 'avant' },
    { id: 'c', date: '2026-11-15', quart: '2', litres: 300, position: 'inconnue' }, { id: 'd', date: '2026-11-16', quart: '1', litres: 1000, position: 'apres' }];
  const r = M.coutDesVentesDuMois(Object.assign({}, base, { ventes, joursAttendus: ['2026-11-10', '2026-11-15', '2026-11-16'] }));
  assert.strictEqual(r.statut, 'ok', 'aucun relevé du 1er exigé ce mois-là');
  assert.strictEqual(r.synthese.coutCalcule, 1000, 'seules les ventes postérieures au point zéro sortent des couches');
  assert.strictEqual(r.synthese.litresVendusConnus, 1000); assert.strictEqual(r.synthese.litresNonCouverts, 1000);
  assert.ok(r.synthese.causesEstime.indexOf('quart_du_point_zero') >= 0); assert.strictEqual(r.synthese.etat, 'estime');
  assert.deepStrictEqual(r.synthese.couverture.horsPeriode, ['2026-11-10', '2026-11-15']);
  assert.deepStrictEqual(r.synthese.couverture.joursManquants, []);
  assert.strictEqual(r.synthese.soldeAExpliquer.litres, 0); assert.strictEqual(r.synthese.soldeAExpliquer.motif, 'point_zero');
  const propre = M.coutDesVentesDuMois(Object.assign({}, base, { ventes: [ventes[0], ventes[1], ventes[3]] }));
  assert.strictEqual(propre.synthese.etat, 'calcule');
  assert.deepStrictEqual(propre.couchesFin.map((c) => M.fr(c.litres).nombre()), [9000]);
});
ep('24 : synthèse en trois composantes séparées : identité exacte, signe de margeEur, cumul des mois, écart hors identité, ventes manquantes sans montant', (M) => {
  const nov = goNovembre(M), d = goDecembre(M, nov);
  [nov, d].forEach((r) => {
    const s = r.synthese;
    assert.ok(s.exact.coutCalcule.egal(s.exact.coutReference.plus(s.effetTarif.exact.coutEur)), 'coutCalcule = coutReference + effetTarif.coutEur, sans tolérance');
    assert.ok(s.effetTarif.exact.margeEur.egal(s.effetTarif.exact.coutEur.oppose()));
    assert.ok(s.effetTarif.parCouche.reduce((a, c) => a.plus(c.exact.coutEur), M.fr(0)).egal(s.effetTarif.exact.coutEur));
  });
  assert.strictEqual(nov.synthese.effetTarif.coutEur, -1000); assert.strictEqual(nov.synthese.effetTarif.margeEur, 1000);
  assert.strictEqual(d.synthese.effetTarif.coutEur, -800); assert.strictEqual(d.synthese.effetTarif.margeEur, 800);
  assert.ok(nov.synthese.effetTarif.exact.margeEur.plus(d.synthese.effetTarif.exact.margeEur).egal(M.fr(1800)), 'cumul : +1 800,00 € de marge');
  assert.strictEqual(nov.synthese.coutReference, 24200); assert.strictEqual(d.synthese.coutReference, 20400);
  // l'effet de l'écart reste séparé : l'identité tient aussi avec un écart, et le coût de référence ne bouge pas
  const e = dec(M, 7700).synthese;
  assert.ok(e.exact.coutCalcule.egal(e.exact.coutReference.plus(e.effetTarif.exact.coutEur)));
  assert.strictEqual(e.coutReference, 20400);
  // ventes manquantes : des dates, aucun montant
  const m = goDecembre(M, nov, { ventes: rangees('2026-12', 1, 31, { '2026-12-02': 3000, '2026-12-10': 14000 }, { '2026-12-01': 'avant' }).filter((v) => v.date !== '2026-12-20') });
  assert.deepStrictEqual(Object.keys(m.synthese.ventesManquantes).sort(), ['jours', 'marginePartielle']);
  assert.deepStrictEqual(m.synthese.ventesManquantes, { jours: ['2026-12-20'], marginePartielle: true });
});
ep('25 : effet tarif au tarif du mois de la vente : nul quand le stock est acheté au tarif ; positif sur la marge quand il est moins cher ; négatif quand il est plus cher ; mois sans tarif : non disponible', (M) => {
  const base = { carburant: 'go', mois: '2026-12', methode: 'premier_entre_premier_sorti', couchesAttendues: [C(8000, 1.2)], releveDu1er: { litres: 8000, date: '2026-12-01', dateMesure: '2026-12-01' }, livraisons: [], ventes: [{ id: 'v', date: '2026-12-10', quart: '1', litres: 5000, position: 'apres' }] };
  const egal = M.coutDesVentesDuMois(Object.assign({}, base, { tarifDuMois: { prix: 1.2, sourceType: 'facture_fournisseur', traceSource: 'lettre_fournisseur' } })).synthese.effetTarif;
  assert.strictEqual(egal.coutEur, 0); assert.strictEqual(egal.margeEur === 0, true);
  const moins = M.coutDesVentesDuMois(Object.assign({}, base, { tarifDuMois: { prix: 1.3, sourceType: 'facture_fournisseur', traceSource: 'lettre_fournisseur' } })).synthese.effetTarif;
  assert.strictEqual(moins.coutEur, -500); assert.strictEqual(moins.margeEur, 500);
  const plus = M.coutDesVentesDuMois(Object.assign({}, base, { tarifDuMois: { prix: 1.0, sourceType: 'facture_fournisseur', traceSource: 'lettre_fournisseur' } })).synthese.effetTarif;
  assert.strictEqual(plus.coutEur, 1000); assert.strictEqual(plus.margeEur, -1000);
  const sans = M.coutDesVentesDuMois(Object.assign({}, base, { tarifDuMois: null })).synthese;
  assert.strictEqual(sans.effetTarif.disponible, false); assert.strictEqual(sans.coutReference, null); assert.strictEqual(sans.coutCalcule, 6000);
  // le tarif du mois précédent ne se substitue pas : seul le prix passé compte
  const mauvais = M.coutDesVentesDuMois(Object.assign({}, base, { tarifDuMois: { prix: 1.1, sourceType: 'facture_fournisseur', traceSource: 'lettre_fournisseur' } })).synthese.effetTarif;
  assert.strictEqual(mauvais.coutEur, 500);
});
ep('26 : dates réellement couvertes : jours manquants exacts, marge partielle, répartition estimée après un jour manquant', (M) => {
  const nov = goNovembre(M);
  const ventes = rangees('2026-12', 1, 31, { '2026-12-02': 3000, '2026-12-10': 14000 }, { '2026-12-01': 'avant' });
  ventes.find((v) => v.date === '2026-12-05').litres = null;
  const r = goDecembre(M, nov, { ventes: ventes.filter((v) => v.date !== '2026-12-20') });
  const c = r.synthese.couverture;
  assert.deepStrictEqual(c.joursManquants, ['2026-12-05', '2026-12-20']); assert.strictEqual(c.joursCouverts, 29); assert.strictEqual(c.joursAttendus, 31);
  assert.strictEqual(c.de, '2026-12-01'); assert.strictEqual(c.a, '2026-12-31');
  assert.strictEqual(r.synthese.ventesManquantes.marginePartielle, true); assert.strictEqual(r.synthese.etat, 'estime');
  assert.ok(r.synthese.causesEstime.indexOf('repartition_estimee') >= 0, 'la vente du 10 dépend des litres du 5 : répartition estimée');
  assert.ok(r.synthese.causesEstime.indexOf('ventes_manquantes') >= 0);
  const v10 = r.ventes.find((v) => v.id === 'v2026-12-10'); assert.ok(v10.cas.indexOf('repartition_estimee') >= 0);
  // l'année complète est dite complète
  assert.deepStrictEqual(nov.synthese.couverture.joursManquants, []);
  // un jour manquant sans conséquence sur les couches (une seule couche restante) n'estime pas la répartition
  const u = M.coutDesVentesDuMois({ carburant: 'go', mois: '2026-12', methode: 'premier_entre_premier_sorti', couchesAttendues: [C(8000, 1.2)], releveDu1er: { litres: 8000, date: '2026-12-01', dateMesure: '2026-12-01' }, livraisons: [],
    ventes: [{ id: 'v', date: '2026-12-10', quart: '1', litres: 100, position: 'apres' }], joursAttendus: ['2026-12-05', '2026-12-10'] });
  assert.ok(u.synthese.causesEstime.indexOf('repartition_estimee') < 0);
});
ep('27 : écart avec la méthode actuelle : 142,11 € en novembre et 34,54 € en décembre (règle non branchée : le coût moyen par livraison reste celui du moteur)', (M) => {
  require('./nexus-carburant-moteur.js');
  const calc = globalThis.NexusCarburantMoteur.calculerCmpApresLivraison;
  const c1 = calc({ cmpPrecedent: 1.0, stockAvantL: 6000, quantiteLivreeL: 10000, coutAchatParLitre: 1.1 });
  const c2 = calc({ cmpPrecedent: c1, stockAvantL: 9000, quantiteLivreeL: 10000, coutAchatParLitre: 1.1 });
  const actuelNov = 4000 * 1.0 + 7000 * c1 + 11000 * c2;
  const c3 = calc({ cmpPrecedent: c2, stockAvantL: 5000, quantiteLivreeL: 15000, coutAchatParLitre: 1.2 });
  const actuelDec = 3000 * c2 + 14000 * c3;
  const nov = goNovembre(M), d = goDecembre(M, nov);
  assert.strictEqual(eur(actuelNov), 23342.11); assert.strictEqual(eur(actuelDec), 19634.54);
  assert.strictEqual(eur(actuelNov - nov.synthese.coutCalcule), 142.11); assert.strictEqual(eur(actuelDec - d.synthese.coutCalcule), 34.54);
});
ep('28 : pureté : aucune lecture, aucune horloge, aucun réseau, aucun DOM, aucun tirage', (M, texte) => {
  const sans = texte.replace(/\/\/[^\n]*/g, '');
  assert.ok(!/\bfetch\s*\(|XMLHttpRequest|Date\.now|new Date\(\s*\)|Math\.random|\brequire\s*\(|\bprocess\b|document\.|localStorage|\.rpc\(|\.from\(|supabase/i.test(sans), 'aucun accès interdit dans le module');
});
ep('29 : mentions exactes : libellés de la source du tarif et de la cause « prix d\'achat manquant »', (M) => {
  assert.deepStrictEqual({ ...M.LIBELLES_SOURCE_TARIF }, {
    gros_maximal_lettre: 'Prix de gros maximal, tant que la facture de cette livraison ne confirme pas le coût',
    gros_maximal_bareme: 'Prix de gros maximal, tant que la facture de cette livraison ne confirme pas le coût',
    facture_fournisseur: 'Facture fournisseur', origine_a_confirmer: 'Origine du prix à confirmer', saisie_non_etablie: 'Saisie manager : source non établie', non_etablie: 'Source non établie',
  });
  assert.strictEqual(M.LIBELLES_CAUSES.prix_achat_manquant, 'Prix d\'achat manquant. Calcul estimé à partir du coût du stock avant livraison.');
});
ep('30 : GNR : une vente le jour d\'une livraison est estimée (ordre inconnu) ; une ligne à 0 L ne l\'est pas', (M) => {
  const avec = gnrDecembre(M, { ventes: rangees('2026-12', 1, 31, { '2026-12-05': 100, '2026-12-10': 50, '2026-12-12': 250 }, { '2026-12-01': 'avant' }) });
  assert.strictEqual(avec.statut, 'ok'); assert.ok(avec.synthese.causesEstime.indexOf('livraison_dans_le_quart') >= 0); assert.strictEqual(avec.synthese.etat, 'estime');
  assert.strictEqual(gnrDecembre(M).synthese.etat, 'calcule', 'les lignes à 0 L du jour de la livraison n\'estiment rien');
});

// Point zéro daté du 1er, mesuré au petit matin (06 h 00 locale), AVANT une livraison du même jour (données fictives)
const QUARTS_PZ = { 1: { debut: '04:00', fin: '06:00' }, 2: { debut: '06:00', fin: '14:00' }, 3: { debut: '05:00', fin: '08:00' } };
const MESURE_PZ = '2026-11-01T10:00:00Z';   // 06 h 00 à America/Martinique
function novPointZero(M, plus) {
  const brutes = [{ id: 'q1', date: '2026-11-01', quart: '1', litres: 100 }, { id: 'q2', date: '2026-11-01', quart: '2', litres: 200 }, { id: 'n2', date: '2026-11-02', quart: '1', litres: 300 }];
  const cl = M.classerVentes(brutes, { mesureLe: (plus && 'mesureLe' in plus) ? plus.mesureLe : MESURE_PZ, dateReleve: '2026-11-01', fuseau: 'America/Martinique', quarts: QUARTS_PZ });
  const o = { carburant: 'go', mois: '2026-11', methode: M.METHODES_COUT_CARBURANT.go, grainePointZero: { date: '2026-11-01', litres: 10000, cout: 1.0, avecHeure: !(plus && plus.mesureLe === null) },
    livraisons: [{ date: '2026-11-01', litres: 5000, cout: 1.1, position: 'apres', ligneId: 'p1' }, { date: '2026-11-01', litres: 777, cout: 9, position: 'avant', ligneId: 'p0' }],
    ventes: cl.ventes, joursAttendus: ['2026-11-02'], tarifDuMois: { prix: 1.1, sourceType: 'facture_fournisseur', traceSource: 'lettre_fournisseur' } };
  if (plus) Object.keys(plus).forEach((k) => { if (k !== 'mesureLe') o[k] = plus[k]; });
  return M.coutDesVentesDuMois(o);
}
ep('31 : point zéro le matin, livraison l\'après-midi du même jour : la livraison est comptée, les ventes avant la mesure non, les ventes après oui, la livraison d\'avant la mesure est déjà dans le stock', (M) => {
  const cl = M.classerVentes([{ id: 'a', date: '2026-11-01', quart: '1', litres: 1 }, { id: 'b', date: '2026-11-01', quart: '2', litres: 1 }, { id: 'c', date: '2026-11-01', quart: '3', litres: 1 }], { mesureLe: MESURE_PZ, dateReleve: '2026-11-01', fuseau: 'America/Martinique', quarts: QUARTS_PZ });
  assert.deepStrictEqual(cl.ventes.map((v) => v.position), ['avant', 'apres', 'en_cours'], 'borne : un quart qui finit à l\'instant de la mesure est avant, un quart qui commence à cet instant est après');
  const r = novPointZero(M, { ventes: cl.ventes.slice(0, 2).map((v, i) => Object.assign({}, v, { litres: [100, 200][i] })).concat([{ id: 'n2', date: '2026-11-02', quart: '1', litres: 300, position: 'apres' }]) });
  assert.strictEqual(r.statut, 'ok');
  assert.strictEqual(r.synthese.litresVendusConnus, 500, 'les 200 L du quart 2 (après la mesure) et les 300 L du 2 comptent');
  assert.strictEqual(r.synthese.litresNonCouverts, 100, 'les 100 L du quart 1 étaient déjà sortis du stock mesuré');
  assert.deepStrictEqual(r.couchesFin.map((c) => [M.fr(c.litres).nombre(), M.fr(c.cout).nombre()]), [[9500, 1], [5000, 1.1]], 'la livraison de 5 000 L est comptée UNE fois, celle de 777 L (avant la mesure) ne l\'est pas');
  assert.strictEqual(r.synthese.etat, 'calcule'); assert.strictEqual(r.synthese.coutCalcule, 500);
});
ep('32 : point zéro : quart en cours lors de la mesure = intervalle ; sans heure de mesure : comportement actuel (écarte, signale) avec un motif clair', (M) => {
  const ventes = [{ id: 'q3', date: '2026-11-01', quart: '3', litres: 400, position: 'en_cours' }, { id: 'n2', date: '2026-11-02', quart: '1', litres: 500, position: 'apres' }];
  const r = novPointZero(M, { ventes });
  assert.strictEqual(r.synthese.coutCalcule, 500); assert.strictEqual(r.synthese.etat, 'estime'); assert.ok(r.synthese.causesEstime.indexOf('quart_du_point_zero') >= 0);
  assert.deepStrictEqual(r.synthese.quartDuPointZero, { litres: 400, intervalleCoutEur: { de: 500, a: 900 } }, 'aucun quart compté : 500 ; tout le quart compté : 900');
  assert.ok(r.synthese.causesEstime.indexOf('point_zero_sans_heure') < 0);
  // sans mesure_le : ni la livraison ni les ventes du jour ne sont comptées, et le motif le dit
  const s = novPointZero(M, { mesureLe: null, livraisons: [{ date: '2026-11-01', litres: 5000, cout: 1.1, ligneId: 'p1' }] });
  assert.strictEqual(s.synthese.etat, 'estime'); assert.ok(s.synthese.causesEstime.indexOf('livraison_du_point_zero') >= 0); assert.ok(s.synthese.causesEstime.indexOf('point_zero_sans_heure') >= 0);
  assert.ok(/Fournir pointZero\.mesure_le/.test(s.synthese.libellesCauses.join(' ')));
  assert.strictEqual(s.synthese.quartDuPointZero, null); assert.deepStrictEqual(s.couchesFin.map((c) => M.fr(c.litres).nombre()), [9700], 'la livraison n\'est pas comptée : 10 000 - 300');
});

ep('33 : chaîne interrompue puis reprise : le mois repart du relevé mesuré du 1er, valorisé au tarif du mois précédent, marge estimée avec le motif exact ; les mois suivants se calculent depuis là', (M) => {
  const o = { carburant: 'go', mois: '2026-12', methode: M.METHODES_COUT_CARBURANT.go, chaineInterrompue: { mois: '2026-11', prixMoisPrecedent: 1.0 },
    releveDu1er: { litres: 6000, date: '2026-12-01', dateMesure: '2026-12-01' }, livraisons: [{ date: '2026-12-03', litres: 5000, cout: 1.2, ligneId: 'r1' }],
    ventes: [{ id: 'a', date: '2026-12-01', quart: '1', litres: 200, position: 'avant' }, { id: 'v', date: '2026-12-10', quart: '1', litres: 2000, position: 'apres' }], tarifDuMois: { prix: 1.2, sourceType: 'facture_fournisseur', traceSource: 'lettre_fournisseur' } };
  const r = M.coutDesVentesDuMois(o), sy = r.synthese;
  assert.strictEqual(r.statut, 'ok'); assert.strictEqual(sy.etat, 'estime');
  assert.strictEqual(sy.coutCalcule, 2200 * 1.0, 'les 2 200 L vendus (dont 200 L du quart clos) sortent du stock d\'ouverture, valorisé à 1,00000 (tarif du mois précédent), pas à 1,20000');
  assert.ok(sy.causesEstime.indexOf('chaine_interrompue') >= 0); assert.ok(sy.libellesCauses.indexOf('Chaîne des coûts interrompue au 11/2026') >= 0, sy.libellesCauses.join(' | '));
  assert.strictEqual(M.libelleChaineInterrompue('2026-11'), 'Chaîne des coûts interrompue au 11/2026');
  assert.strictEqual(sy.effetEcart.ecartL, 0, 'le niveau mesuré est le point de départ à son heure : écart nul');
  assert.strictEqual(sy.soldeAExpliquer.litres, 0); assert.strictEqual(sy.soldeAExpliquer.motif, 'chaine_interrompue');
  assert.deepStrictEqual(r.couchesFin.map((c) => [M.fr(c.litres).nombre(), M.fr(c.cout).nombre()]), [[4000, 1], [5000, 1.2]]);
  // le mois suivant se calcule normalement depuis les couches de fin ; il reste estimé tant qu'il vend une couche héritée de la reprise
  const j = M.coutDesVentesDuMois({ carburant: 'go', mois: '2027-01', methode: M.METHODES_COUT_CARBURANT.go, couchesAttendues: r.couchesFin, couchesEnregistrees: r.couchesFinEnregistrees, historiqueSoldes: sy.soldeAExpliquer.historique,
    releveDu1er: { litres: 9000, date: '2027-01-01', dateMesure: '2027-01-01' }, livraisons: [], ventes: [{ id: 'j', date: '2027-01-10', quart: '1', litres: 1000, position: 'apres' }], tarifDuMois: { prix: 1.3, sourceType: 'facture_fournisseur', traceSource: 'lettre_fournisseur' } });
  assert.strictEqual(j.statut, 'ok'); assert.strictEqual(j.synthese.coutCalcule, 1000); assert.strictEqual(j.synthese.etat, 'estime');
  assert.ok(j.synthese.libellesCauses.indexOf('Chaîne des coûts interrompue au 11/2026') >= 0, 'le motif se transmet avec la couche');
  // GNR : la couche unique hérite de la reprise
  const g = M.coutDesVentesDuMois({ carburant: 'gnr', mois: '2026-12', methode: M.METHODES_COUT_CARBURANT.gnr, chaineInterrompue: { mois: '2026-11', prixMoisPrecedent: 0.95 }, releveDu1er: { litres: 2600, date: '2026-12-01', dateMesure: '2026-12-01' },
    livraisons: [], ventes: [{ id: 'g', date: '2026-12-05', quart: '1', litres: 100, position: 'apres' }], tarifDuMois: { prix: 1.15, sourceType: 'saisie_manager' } });
  assert.strictEqual(g.synthese.coutCalcule, 95); assert.strictEqual(g.synthese.etat, 'estime'); assert.ok(/11\/2026/.test(g.synthese.libellesCauses.join(' ')));
  assert.ok(g.couchesFin[0].cas && g.couchesFin[0].cas.indexOf('chaine_interrompue') === 0);
});
ep('34 : chaîne interrompue sans relevé du 1er : le mois reste non calculable, jamais un niveau nul ; sans tarif du mois précédent : refus ; sans chaîne interrompue déclarée : comportement inchangé', (M) => {
  const base = { carburant: 'go', mois: '2026-12', methode: M.METHODES_COUT_CARBURANT.go, chaineInterrompue: { mois: '2026-11', prixMoisPrecedent: 1.0 }, livraisons: [], ventes: [{ id: 'v', date: '2026-12-10', quart: '1', litres: 100, position: 'apres' }] };
  const a = M.coutDesVentesDuMois(Object.assign({}, base, { releveDu1er: null }));
  assert.strictEqual(a.statut, 'non_calculable'); assert.strictEqual(a.motif, 'stock_du_1er_absent'); assert.strictEqual(a.synthese.coutCalcule, null);
  const b = M.coutDesVentesDuMois(Object.assign({}, base, { releveDu1er: { litres: 6000, date: '2026-12-01', dateMesure: '2026-12-01' }, chaineInterrompue: { mois: '2026-11', prixMoisPrecedent: null } }));
  assert.strictEqual(b.motif, 'tarif_mois_precedent_absent');
  const c = M.coutDesVentesDuMois(Object.assign({}, base, { chaineInterrompue: null, releveDu1er: { litres: 6000, date: '2026-12-01', dateMesure: '2026-12-01' } }));
  assert.strictEqual(c.motif, 'stock_initial_absent');
  const d = M.coutDesVentesDuMois(Object.assign({}, base, { releveDu1er: { litres: 6000, date: '2026-12-01', dateMesure: '2026-12-01' }, tarifDuMois: { prix: 1.1, sourceType: 'facture_fournisseur', traceSource: 'lettre_fournisseur' } }));
  assert.strictEqual(d.statut, 'ok'); assert.strictEqual(d.synthese.coutCalcule, 100, 'valorisé au tarif du mois précédent (1,00000), pas au tarif du mois (1,10000)');
});

ep('35 : tarif « facture » par défaut sans trace : « Origine du prix à confirmer », le montant RESTE dans le calcul, le mois n\'est plus « calculé » ; « Facture fournisseur » pour la seule ligne dont la trace dit facture', (M) => {
  const sans = decembre311(M, { tarifDuMois: { prix: 1.2, sourceType: 'facture_fournisseur' }, livraisons: [{ date: '2026-12-03', litres: 5000, cout: 1.3, ligneId: 'L1' }, { date: '2026-12-04', litres: 4000, cout: 1.4, ligneId: 'L2' }], tracesLignes: { L1: 'facture' } });
  // ATTENDU CHANGÉ (fiche #813, réponse 4) : `avec` garde la lettre du fournisseur MAIS les deux lignes vendues sont facturées ; avant, la ligne L2 sans facture passait sous la lettre sans rendre le mois estimé
  const avec = decembre311(M, { tarifDuMois: { prix: 1.2, sourceType: 'facture_fournisseur', traceSource: 'lettre_fournisseur' }, livraisons: [{ date: '2026-12-03', litres: 5000, cout: 1.3, ligneId: 'L1' }, { date: '2026-12-04', litres: 4000, cout: 1.4, ligneId: 'L2' }], tracesLignes: { L1: 'facture', L2: 'facture' } });
  assert.strictEqual(sans.synthese.effetTarif.sourceTarif.libelle, 'Origine du prix à confirmer');
  assert.ok(sans.synthese.causesEstime.indexOf('origine_prix_a_confirmer') >= 0); assert.strictEqual(sans.synthese.etat, 'estime');
  assert.ok(sans.synthese.libellesCauses.indexOf('Origine du prix à confirmer') >= 0);
  assert.strictEqual(avec.synthese.causesEstime.indexOf('origine_prix_a_confirmer'), -1); assert.strictEqual(avec.synthese.etat, 'calcule');
  // le montant reste dans le calcul : mêmes coûts, même effet de tarif, seule l'étiquette change
  assert.strictEqual(sans.synthese.coutCalcule, avec.synthese.coutCalcule); assert.strictEqual(sans.synthese.effetTarif.coutEur, avec.synthese.effetTarif.coutEur);
  assert.notStrictEqual(sans.synthese.effetTarif.coutEur, 0, 'l\'effet de tarif reste compté');
  const liv = sans.synthese.effetTarif.parCouche.filter((c) => c.origine === 'livraison');
  const l1 = liv.find((c) => M.fr(c.cout).nombre() === 1.3), l2 = liv.find((c) => M.fr(c.cout).nombre() === 1.4);
  assert.ok(l1 && l2, 'les deux lignes sont vendues'); assert.strictEqual(l1.source.libelle, 'Facture fournisseur', 'la ligne dont la trace dit facture');
  assert.strictEqual(l2.source.libelle, 'Origine du prix à confirmer', 'l\'autre ligne ne reçoit pas la facture de sa voisine');
  // un effet de tarif nul ne rend pas le mois estimé pour cette seule cause
  const nul = decembre311(M, { tarifDuMois: { prix: 1.2, sourceType: 'facture_fournisseur' }, livraisons: [{ date: '2026-12-03', litres: 15000, cout: 1.2, ligneId: 'L1' }], tracesLignes: {} });
  if (nul.synthese.effetTarif.coutEur === 0) assert.strictEqual(nul.synthese.causesEstime.indexOf('origine_prix_a_confirmer'), -1);
});

ep('36 : GNR : le jaugeage juste avant la livraison CONTRÔLE la chaîne (écart signé, jamais dans le coût) ; absent : aucun contrôle, jamais un zéro ; GO : aucun contrôle', (M) => {
  const sans = gnrDecembre(M);
  const avec = gnrDecembre(M, { livraisons: [{ date: '2026-12-10', litres: 5000, cout: 1.15, jaugeAvantL: 2480 }] });
  assert.deepStrictEqual(sans.synthese.controleJaugeAvantLivraison, [], 'pas de jaugeage : pas de contrôle');
  const k = avec.synthese.controleJaugeAvantLivraison;
  assert.strictEqual(k.length, 1); assert.strictEqual(k[0].stockChaineL, 2500); assert.strictEqual(k[0].jaugeAvantL, 2480); assert.strictEqual(k[0].ecartL, -20); assert.strictEqual(k[0].approximatif, false);
  assert.strictEqual(avec.synthese.coutCalcule, sans.synthese.coutCalcule, 'le jaugeage avant livraison n\'entre jamais dans le coût');
  assert.strictEqual(avec.synthese.etat, sans.synthese.etat);
  const zero = gnrDecembre(M, { livraisons: [{ date: '2026-12-10', litres: 5000, cout: 1.15, jaugeAvantL: 0 }] }).synthese.controleJaugeAvantLivraison;
  assert.strictEqual(zero.length, 1); assert.strictEqual(zero[0].ecartL, -2500, 'un jaugeage de 0 L est une mesure, pas une absence');
  const jourLiv = gnrDecembre(M, { livraisons: [{ date: '2026-12-12', litres: 5000, cout: 1.15, jaugeAvantL: 2500 }] }).synthese.controleJaugeAvantLivraison;
  assert.strictEqual(jourLiv[0].approximatif, true, 'des ventes le jour de la livraison : ordre inconnu');
  const go = decembre311(M, { livraisons: [{ date: '2026-12-03', litres: 15000, cout: 1.2, jaugeAvantL: 8000 }] });
  assert.deepStrictEqual(go.synthese.controleJaugeAvantLivraison, [], 'le contrôle ne vaut que pour le GNR');
});

// ---------- exécution ----------
function jouer(M, texte) {
  const echecs = [];
  for (const [nom, f] of EPREUVES) { try { f(M, texte); } catch (e) { echecs.push([nom, e]); } }
  return echecs;
}
// ---------- mutants : un remplacement textuel, une règle ----------
ep('37 : un barème ou une saisie du manager ne CONFIRME JAMAIS un coût (Q16 et décision 4 du gérant) : « estimé », source « Prix de gros maximal » ; seule une facture sur la ligne confirme, et seulement cette ligne ; la lettre du fournisseur ne confirme pas non plus (décision du gérant, fiche #813, réponse 4)', (M) => {
  const liv = (cout, id) => [{ date: '2026-12-03', litres: 15000, cout, ligneId: id }];
  const bar = decembre311(M, { tarifDuMois: { prix: 1.2, sourceType: 'bareme' }, livraisons: liv(1.2, 'L1'), tracesLignes: {} });
  const livBar = bar.synthese.effetTarif.parCouche.find((c) => c.origine === 'livraison'); assert.ok(livBar && M.fr(livBar.cout).nombre() === 1.2, 'la ligne vendue coûte exactement le prix du barème : le mois est estimé quand même, ce n\'est pas un écart de prix qui le décide');
  assert.strictEqual(bar.synthese.etat, 'estime'); assert.ok(bar.synthese.causesEstime.indexOf('origine_prix_a_confirmer') >= 0);
  assert.strictEqual(bar.synthese.effetTarif.sourceTarif.code, 'gros_maximal_bareme'); assert.ok(/^Prix de gros maximal/.test(bar.synthese.effetTarif.sourceTarif.libelle));
  const conf = decembre311(M, { tarifDuMois: { prix: 1.2, sourceType: 'bareme' }, livraisons: liv(1.2, 'L1'), tracesLignes: { L1: 'facture' } });
  assert.strictEqual(conf.synthese.etat, 'calcule', 'la facture de la ligne vendue la confirme'); assert.strictEqual(conf.synthese.causesEstime.indexOf('origine_prix_a_confirmer'), -1);
  const autre = decembre311(M, { tarifDuMois: { prix: 1.2, sourceType: 'bareme' }, livraisons: [{ date: '2026-12-03', litres: 15000, cout: 1.2, ligneId: 'L1' }], tracesLignes: { L2: 'facture' } });
  assert.strictEqual(autre.synthese.etat, 'estime', 'la facture d\'une autre ligne ne confirme pas celle-ci');
  const man = decembre311(M, { tarifDuMois: { prix: 1.2, sourceType: 'saisie_manager' }, livraisons: liv(1.2, 'L1'), tracesLignes: {} });
  assert.strictEqual(man.synthese.etat, 'estime'); assert.ok(man.synthese.causesEstime.indexOf('origine_prix_a_confirmer') >= 0);
  // aucune livraison vendue : aucune ligne à confirmer, le stock du 1er n'a pas d'origine de tarif
  const sansLiv = decembre311(M, { tarifDuMois: { prix: 1.2, sourceType: 'bareme' }, livraisons: liv(1.2, 'L1'), ventes: [{ id: 'v', date: '2026-12-10', quart: '1', litres: 5000, position: 'apres' }], tracesLignes: {} });
  assert.strictEqual(sansLiv.synthese.etat, 'calcule', 'seul le stock du 1er est vendu : aucun coût de livraison en jeu');
  // ATTENDU CHANGÉ (fiche #813, réponse 4) : la lettre du fournisseur ne confirme pas ; une ligne vendue sans facture sous un tarif de lettre rend le mois « estimé » (avant : « calculé », « règle inchangée »)
  const lettre = decembre311(M, { tarifDuMois: { prix: 1.2, sourceType: 'facture_fournisseur', traceSource: 'lettre_fournisseur' }, livraisons: liv(1.2, 'L1'), tracesLignes: {} });
  assert.strictEqual(lettre.synthese.etat, 'estime'); assert.ok(lettre.synthese.causesEstime.indexOf('origine_prix_a_confirmer') >= 0); assert.strictEqual(lettre.synthese.effetTarif.sourceTarif.code, 'gros_maximal_lettre');
  assert.strictEqual(lettre.synthese.confirmationCout.litresConfirmes, 8000, 'seuls les 8 000 L du stock du 1er (sans information d\'origine : confirmés par défaut, point en attente d\'arbitrage) ; les 9 000 L de la ligne sous lettre, sans facture, ne le sont pas');
  const lettreFacturee = decembre311(M, { tarifDuMois: { prix: 1.2, sourceType: 'facture_fournisseur', traceSource: 'lettre_fournisseur' }, livraisons: liv(1.2, 'L1'), tracesLignes: { L1: 'facture' } });
  assert.strictEqual(lettreFacturee.synthese.etat, 'calcule', 'la facture de la ligne la confirme, même sous un tarif de lettre');
});
ep('38 : un stock de départ incohérent rend NON CALCULABLE ce carburant seul, avec un motif nommé (jamais ignoré en silence, jamais un refus de tout)', (M) => {
  const r = M.coutDesVentesDuMois({ carburant: 'go', mois: '2026-11', methode: M.METHODES_COUT_CARBURANT.go, grainePointZero: null, stockDepartIncoherent: true, livraisons: [], ventes: rangees('2026-11', 2, 30, { '2026-11-03': 4000 }), joursAttendus: jours('2026-11', 1, 30), tarifDuMois: { prix: 1.1, sourceType: 'facture_fournisseur', traceSource: 'lettre_fournisseur' } });
  assert.strictEqual(r.statut, 'non_calculable'); assert.strictEqual(r.motif, 'stock_depart_incoherent'); assert.deepStrictEqual(r.synthese.motifs, ['stock_depart_incoherent']);
  assert.strictEqual(r.synthese.libelleMotif, 'Coût non calculable : le stock de départ du Gazole est incohérent.');
  assert.deepStrictEqual(r.ventes, [], 'aucun coût de vente inventé');
  const bon = M.coutDesVentesDuMois({ carburant: 'go', mois: '2026-11', methode: M.METHODES_COUT_CARBURANT.go, grainePointZero: { date: '2026-11-01', litres: 10000, cout: 1.0 }, livraisons: [], ventes: rangees('2026-11', 2, 30, { '2026-11-03': 4000 }), joursAttendus: jours('2026-11', 1, 30), tarifDuMois: { prix: 1.1, sourceType: 'facture_fournisseur', traceSource: 'lettre_fournisseur' } });
  assert.strictEqual(bon.statut, 'ok', 'le même mois avec un stock de départ cohérent se calcule');
});

const MUTANTS = [
  ['ordre des couches inversé', 'const parts = []; let pos = ZERO, reste = litres, cur = debut;\n  for (const c of pile) {', 'const parts = []; let pos = ZERO, reste = litres, cur = debut;\n  for (const c of pile.slice().reverse()) {', [1, 2]],
  ['GNR en premier entré, premier sorti', 'gnr: PMP }', 'gnr: FIFO }', [3, 6]],
  ['défaut silencieux pour une méthode non définie', 'return refus(\'methode_non_definie\');', 'void 0;', [4]],
  ['repli quand le stock du 1er est absent', 'if (methode === FIFO && !base) return', 'if (methode === FIFO && !base && false) return', [5]],
  ['GNR sans livraison bloqué', 'if (livraisons.length) return refus(\'stock_avant_livraison_inconnu\', { ctx: { dateLivraison: livraisons[0].date } });', 'return refus(\'stock_du_1er_absent\');', [5]],
  ['seconde livraison pondérée sans la première', '    stock = nouveauStock;\n', '', [7]],
  ['ventes d\'un jour manquant comptées à zéro', 'const manquant = ctx.manquantes.filter((m) => m.date >= ctx.dateMesure && m.date <= l.date);', 'const manquant = [];', [8]],
  ['couche fictive au dernier coût (ventes supérieures au stock)', 'if (sansCouche.signe() > 0) {', 'if (false) {', [10]],
  ['libellé ancien de la livraison sans coût', 'const LIBELLE_PRIX_ACHAT_MANQUANT = \'Prix d\\\'achat manquant. Calcul estimé à partir du coût du stock avant livraison.\';', 'const LIBELLE_PRIX_ACHAT_MANQUANT = \'livraison sans coût : le coût moyen d\\\'avant est repris\';', [11, 29]],
  ['couches perdues d\'un mois à l\'autre', 'couchesFin = restant(pileAffichee, litresVendusConnus);', 'couchesFin = [];', [1, 12, 20]],
  ['écart calculé contre le niveau attendu à l\'ouverture (double compte)', 'const Amax = T.moins(Sclos), Amin = T.moins(Sclos).moins(Sflou);', 'const Amax = T, Amin = T.moins(Sflou);', [13]],
  ['quart en cours traité comme clos', 'else position = \'en_cours\';', 'else position = \'avant\';', [13, 14]],
  ['granularité absente traitée comme une vente postérieure', 'position = \'inconnue\';   // heure de mesure', 'position = \'apres\';   // heure de mesure', [14]],
  ['plafond absent', 'if (!ecart.intervalle && emin.signe() < 0) pileAffichee = pourE(emin).recent;', 'if (false) pileAffichee = pourE(emin).recent;', [16, 17, 18]],
  ['manque retiré de l\'ancien stock pour le scénario affiché', 'pileAffichee = pourE(emin).recent;   // manque', 'pileAffichee = pourE(emin).ancien;   // manque', [16, 17]],
  ['plafond appliqué aussi à l\'excédent', 'if (!ecart.intervalle && emin.signe() < 0) pileAffichee', 'if (!ecart.intervalle && emin.signe() !== 0) pileAffichee', [15, 19, 22]],
  ['sens de la phrase écrit en dur', 'sens = (f) => (f.signe() > 0 ? \'supérieure\' : \'inférieure\');', 'sens = (f) => \'inférieure\';', [15, 18, 19]],
  ['scénarios permutés', 'return { recent: retirer(pileAtt, T.moins(m), m), ancien: retirer(pileAtt, minFr(sd, T), m) };', 'return { ancien: retirer(pileAtt, T.moins(m), m), recent: retirer(pileAtt, minFr(sd, T), m) };', [16, 17]],
  ['borne la plus éloignée choisie', 'const proche = a.abs().cmp(b.abs()) <= 0 ? a : b', 'const proche = a.abs().cmp(b.abs()) >= 0 ? a : b', [15, 19]],
  ['cumul additif (600 L au lieu de 300 L)', 'solde = { litres: s.nombre(),', 'solde = { litres: s.plus(prec).nombre(),', [20]],
  ['historique écrasé', 'historique: historique.concat([{ mois, litres: s.nombre() }]), motif: null', 'historique: [{ mois, litres: s.nombre() }], motif: null', [20]],
  ['solde recalculé sur la pile corrigée par la mesure', 'const Tenr = litresDe(enregistrees);', 'const Tenr = litresDe(attendues);', [20]],
  ['saisie manager libellée « prix de gros maximal »', 'else if (st === \'saisie_manager\') code = \'saisie_non_etablie\';', 'else if (st === \'saisie_manager\') code = \'gros_maximal_bareme\';', [21]],
  ['lettre prise pour une facture (source lue du seul source_type)', 'if (ts === \'lettre_fournisseur\') code = \'gros_maximal_lettre\';', 'if (false) code = \'gros_maximal_lettre\';', [21]],
  ['libellé maintenu après une trace « facture »', 'traces[c.ligneId] === \'facture\' ?', 'false ?', [21]],
  ['zéro inventé quand le tarif manque', 'if (!tarif) effetTarif = { disponible: false, motif: \'tarif_du_mois_absent\' };', 'if (!tarif) effetTarif = { disponible: true, coutEur: 0, margeEur: 0, parCouche: [], sourceTarif: null, exact: { coutEur: ZERO, margeEur: ZERO } };', [21, 25]],
  ['référence = coût d\'ouverture de la fenêtre', 'const ce = c.litres.fois(c.cout.moins(tarif.prixFr));', 'const ce = c.litres.fois(c.cout.moins(attendues[0].cout || ZERO));', [24, 25]],
  ['signe de margeEur inversé', 'margeEur: coutEurExact.oppose().euros(),', 'margeEur: coutEurExact.euros(),', [6, 24, 25]],
  ['effet de l\'écart ajouté à l\'effet tarif', 'const coutEurExact = sommeFr(parCouche.map((c) => c.exact.coutEur));', 'const coutEurExact = sommeFr(parCouche.map((c) => c.exact.coutEur)).plus(ecart.disponible ? ecart.ecartMin : ZERO);', [24]],
  ['dates manquantes absentes', 'const couverture = { de: joursCouverts[0] || null, a: joursCouverts[joursCouverts.length - 1] || null, joursAttendus: jours.length, joursCouverts: joursCouverts.length, joursManquants, horsPeriode };', 'const couverture = { de: joursCouverts[0] || null, a: joursCouverts[joursCouverts.length - 1] || null, joursAttendus: jours.length, joursCouverts: joursCouverts.length, joursManquants: [], horsPeriode };', [26]],
  ['total présenté comme complet', 'soldeAExpliquer: solde, quartDuPointZero: quartPZ, controleJaugeAvantLivraison: controleJauge,\n    ventesManquantes: { jours: joursManquants, marginePartielle: joursManquants.length > 0 },', 'soldeAExpliquer: solde, quartDuPointZero: quartPZ, controleJaugeAvantLivraison: controleJauge,\n    ventesManquantes: { jours: joursManquants, marginePartielle: false },', [24, 26]],
  ['répartition estimée absente après un jour manquant', 'if (apres && coutsDistinctsApres(pileAffichee, v.debut)) { v.cas.push(\'repartition_estimee\'); }', '', [26]],
  ['ventes antérieures au point zéro comptées', 'if (graine && v.date < graine.date) {', 'if (false) {', [23]],
  ['quart du point zéro compté', 'if (graine && v.date === graine.date && v.position !== \'apres\') {', 'if (false) {', [23]],
  ['relevé du 1er exigé le mois du point zéro', 'const base = graine ? { litres: graine.litres, dateMesure: graine.date } : relv;', 'const base = relv;', [23]],
  ['seuil de 3 % appliqué à l\'estimation', 'if (nonNul) causes.add(\'ecart_jaugeage\');', 'if (nonNul && effetEcart.jaugeageAVerifier) causes.add(\'ecart_jaugeage\');', [22]],
  ['estimé sans effet', 'const nonNul = ev.signe() !== 0 && (!ecR.egal(ZERO) || !ecA.egal(ZERO) || !coutPile.egal(coutAff));', 'const nonNul = ev.signe() !== 0;', [22]],
  ['écart en intervalle traité comme un chiffre unique', 'intervalle: Sflou.signe() > 0,', 'intervalle: false,', [14]],
  ['prix moyen remplacé par le coût de la dernière livraison', 'stock.fois(cout).plus(l.litres.fois(cl)).sur(nouveauStock)', 'cl', [6, 7]],
  ['vente à 0 L le jour d\'une livraison estimée', 'const cas = v.litres.signe() > 0 && ordre.some', 'const cas = ordre.some', [30]],
  ['borne de fin de quart : un quart qui finit à la mesure est en cours', 'else if (f <= minutesMesure) position = \'avant\';', 'else if (f < minutesMesure) position = \'avant\';', [31]],
  ['borne de début de quart : un quart qui commence à la mesure est en cours', 'else if (d >= minutesMesure) position = \'apres\';', 'else if (d > minutesMesure) position = \'apres\';', [31]],
  ['comparaison des instants : date du jour de la mesure mal comparée', 'if (v.date < dateMesure) position = \'avant\';', 'if (v.date <= dateMesure) position = \'avant\';', [31]],
  ['livraison d\'avant la mesure comptée deux fois', '(l.date === graine.date && l.position === \'apres\')', '(l.date === graine.date && l.position !== null)', [31]],
  ['livraison de l\'après-midi écartée', '(l.date === graine.date && l.position === \'apres\')', '(false)', [31]],
  ['quart en cours compté comme vendu avant la mesure sans intervalle', 'if (graine && quartsPZ.length) {', 'if (false) {', [32]],
  ['sans heure : livraison du jour comptée en silence', 'const livraisonDuPointZero = graine ? livraisonsBrutes.some((l) => l.date === graine.date && l.position !== \'apres\' && l.position !== \'avant\') : false;', 'const livraisonDuPointZero = false;', [32]],
  ['sans heure : motif absent', 'if (graine && !graine.avecHeure && (livraisonDuPointZero || quartPointZeroEcarte)) causes.add(\'point_zero_sans_heure\');', '', [32]],
  ['motif de la chaîne interrompue absent : mois marqué confirmé', 'if (moisInterrompu) causes.add(\'chaine_interrompue\');', '', [33]],
  ['motif de la chaîne interrompue sans son libellé exact', '(c === \'chaine_interrompue\' ? libelleChaineInterrompue(moisInterrompu) : (LIBELLES_CAUSES[c] || c))', '(LIBELLES_CAUSES[c] || c)', [33]],
  ['motif non transmis aux mois suivants', 'cas: \'chaine_interrompue:\' + e.chaineInterrompue.mois,', 'cas: null,', [33]],
  ['tarif du mois précédent remplacé par le tarif du mois', 'cout: fr(e.chaineInterrompue.prixMoisPrecedent)', 'cout: fr(e.tarifDuMois.prix)', [34]],
  ['relevé du 1er absent non refusé', 'if (!relv) return refus(\'stock_du_1er_absent\', { ctx: { dateRelevee: mois + \'-01\' } });\n    if (estNul', 'if (estNul', [34]],
  ['tarif du mois précédent absent non refusé', 'if (estNul(e.chaineInterrompue.prixMoisPrecedent)) return refus(\'tarif_mois_precedent_absent\');', '', [34]],
  ['niveau mesuré sans les ventes du quart clos', 'relv.litres.plus(fermee)', 'relv.litres', [33]],
  ['reprise sans solde remis au point de départ', 'if (repriseChaine) { solde = {', 'if (false) { solde = {', [33]],
  ['relevé du 1er absent traité comme zéro', "|| e.releveDu1er.date || null } : null;", "|| e.releveDu1er.date || null } : { litres: fr(0), date: null, dateMesure: null };", [34]],
  ['tarif sans trace libellé « Facture fournisseur »', "else if (st === 'facture_fournisseur') code = 'origine_a_confirmer';", "else if (st === 'facture_fournisseur') code = 'facture_fournisseur';", [21, 35]],
  ['facture d\'une AUTRE ligne appliquée à celle-ci', "traces[c.ligneId] === 'facture'", "Object.keys(traces).some((k) => traces[k] === 'facture')", [35]],
  ['montant retiré du calcul quand l\'origine est à confirmer', "if (src.code === 'origine_a_confirmer' && !coutEurExact.egal(ZERO)) causes.add('origine_prix_a_confirmer');", "if (src.code === 'origine_a_confirmer' && !coutEurExact.egal(ZERO)) { causes.add('origine_prix_a_confirmer'); coutEurExact.litresRetires = 1; return { statut: 'non_calculable', motif: 'origine_prix_a_confirmer', synthese: { etat: 'non_calculable', coutCalcule: null } }; }", [35]],
  ['origine à confirmer sans effet sur l\'état du mois', "!coutEurExact.egal(ZERO)) causes.add('origine_prix_a_confirmer');", "!coutEurExact.egal(ZERO)) void 0;", [35]],
  ['un barème confirme', "const SOURCES_QUI_NE_CONFIRMENT_JAMAIS = ['gros_maximal_bareme', 'saisie_non_etablie', 'gros_maximal_lettre'];", "const SOURCES_QUI_NE_CONFIRMENT_JAMAIS = ['saisie_non_etablie', 'gros_maximal_lettre'];", [37]],
  ['une saisie du manager confirme', "const SOURCES_QUI_NE_CONFIRMENT_JAMAIS = ['gros_maximal_bareme', 'saisie_non_etablie', 'gros_maximal_lettre'];", "const SOURCES_QUI_NE_CONFIRMENT_JAMAIS = ['gros_maximal_bareme', 'gros_maximal_lettre'];", [37]],
  ['une ligne au tarif d\'une lettre, sans facture, est comptée non estimée (la lettre sort de la liste)', "const SOURCES_QUI_NE_CONFIRMENT_JAMAIS = ['gros_maximal_bareme', 'saisie_non_etablie', 'gros_maximal_lettre'];", "const SOURCES_QUI_NE_CONFIRMENT_JAMAIS = ['gros_maximal_bareme', 'saisie_non_etablie'];", [37]],
  ['une ligne au tarif d\'une lettre, sans facture, est comptée confirmée', "confirmee: !estNul(l.cout) && !!l.ligneId && traces[l.ligneId] === 'facture', position", "confirmee: !estNul(l.cout) && ((!!l.ligneId && traces[l.ligneId] === 'facture') || (!!tarif && sourceDuTarif(tarif).code === 'gros_maximal_lettre')), position", [37]],
  ['la facture de la ligne ne confirme plus un barème', "c.origine === 'livraison' && c.litres > 0 && SOURCES_QUI_NE_CONFIRMENT_JAMAIS.indexOf(c.source.code) >= 0", "c.origine === 'livraison' && c.litres > 0 && SOURCES_QUI_NE_CONFIRMENT_JAMAIS.indexOf(src.code) >= 0", [37]],
  ['un stock de départ incohérent est ignoré', "if (e.stockDepartIncoherent) return refus('stock_depart_incoherent');", '', [38]],
  ['jaugeage avant livraison utilisé dans le calcul', 'const nouveauStock = stock.plus(l.litres);', 'const nouveauStock = (l.jaugeAvantL !== null ? l.jaugeAvantL : stock).plus(l.litres);', [36]],
  ['écart du contrôle de signe inversé', 'ecartL: l.jaugeAvantL.moins(stock).nombre()', 'ecartL: stock.moins(l.jaugeAvantL).nombre()', [36]],
  ['jaugeage absent lu comme zéro', 'jaugeAvantL: estNul(l.jaugeAvantL) ? null : fr(l.jaugeAvantL) }));', 'jaugeAvantL: fr(l.jaugeAvantL || 0) }));', [36]],
  ['contrôle jamais marqué approximatif', 'approximatif: memeJour }', 'approximatif: false }', [36]],
  ['horloge ajoutée', 'const UNITE = 100000;', 'const UNITE = 100000; const _maintenant = Date.now();', [28]],
];
function epreuveNumero(nom) { return Number(nom.split(' ')[0]); }

const pointCritique = process.argv.includes('--sans-mutants');
M0 = charger(SRC);
let rouges = 0;
const echecsRef = jouer(M0, SRC);
EPREUVES.forEach(([nom]) => { const e = echecsRef.find((x) => x[0] === nom); if (e) { rouges++; console.log('✗ ' + nom + '\n    ' + String(e[1] && e[1].stack || e[1]).split('\n').slice(0, 4).join('\n    ')); } else console.log('✓ ' + nom); });
if (rouges) { console.log('\n' + rouges + ' épreuve(s) en échec sur le module non muté : les mutants ne sont pas joués.'); process.exit(1); }

if (!pointCritique) {
  let survivants = 0;
  for (const [nom, de, vers, attendues] of MUTANTS) {
    const n = SRC.split(de).length - 1;
    if (n !== 1) { console.log('✗ mutant « ' + nom + ' » : le texte à remplacer apparaît ' + n + ' fois (attendu : 1)'); survivants++; continue; }
    let echecs;
    try { echecs = jouer(charger(SRC.replace(de, () => vers)), SRC.replace(de, () => vers)); } catch (e) { echecs = [['chargement', e]]; }
    const numeros = echecs.map((x) => epreuveNumero(x[0]));
    const manquants = (attendues || []).filter((k) => numeros.indexOf(k) < 0);
    if (!echecs.length) { survivants++; console.log('✗ mutant SURVIVANT « ' + nom + ' » : aucune épreuve ne le voit'); }
    else if (manquants.length) { survivants++; console.log('✗ mutant « ' + nom + ' » tué, mais pas par les épreuves ' + manquants.join(', ') + ' (tué par : ' + numeros.join(', ') + ')'); }
    else console.log('✓ mutant tué : ' + nom + ' (épreuves ' + numeros.join(', ') + ')');
  }
  if (survivants) { console.log('\n' + survivants + ' mutant(s) non conforme(s)'); process.exit(1); }
}
console.log('\n' + EPREUVES.length + ' épreuves, ' + (pointCritique ? 0 : MUTANTS.length) + ' mutants : tous tués.');
