'use strict';
// MARGE-COUT-STOCK-DEBUT-MOIS, incrément 1 : épreuves de l'OUTIL DE LECTURE SEULE outils/tableau-cout-stock-debut-mois.js, avec leurs MUTANTS.
// Données FICTIVES : docs/conception/marge-cout-stock-debut-mois-exemple-fictif.json (Station A, fictive). Aucune base, aucun réseau.
// Ce que ces épreuves NE prouvent PAS : l'accord avec les vraies données de la Production (Guardian produira l'instantané), ni la présence des heures de quarts
// dans station_config.horaires (non lu). Règle 12.10 : une règle, un mutant ; un mutant survivant est une épreuve manquante.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');

const FICHIER = path.join(__dirname, 'outils', 'tableau-cout-stock-debut-mois.js');
const SRC = fs.readFileSync(FICHIER, 'utf8');
// L'assemblage (validation, entrées d'un mois, série de mois) est un module PUR PARTAGÉ avec le chargement en mémoire de l'écran : les mutants visent les DEUX fichiers.
const FICHIER_I = path.join(__dirname, 'nexus-carburant-cout-instantane.js');
const SRC_I = fs.readFileSync(FICHIER_I, 'utf8');
let INST_COURANT = SRC_I;
const EXEMPLE = path.join(__dirname, 'docs', 'conception', 'marge-cout-stock-debut-mois-exemple-fictif.json');
const DOC = path.join(__dirname, 'docs', 'conception', 'marge-cout-stock-debut-mois-instantane.md');
function chargerInstantane(texteI) {
  const mi = new Module(FICHIER_I, module); mi.filename = FICHIER_I; mi.paths = Module._nodeModulePaths(path.dirname(FICHIER_I)); mi._compile(texteI, FICHIER_I); mi.loaded = true;
  require.cache[FICHIER_I] = mi; INST_COURANT = texteI;
}
function charger(texte, texteI) { chargerInstantane(texteI === undefined ? SRC_I : texteI); const m = new Module(FICHIER, module); m.filename = FICHIER; m.paths = Module._nodeModulePaths(path.dirname(FICHIER)); m._compile(texte, FICHIER); return m.exports; }
const copie = (x) => JSON.parse(JSON.stringify(x));
const exemple = () => copie(JSON.parse(fs.readFileSync(EXEMPLE, 'utf8')));
const ligne = (calc, mois, c) => calc.lignes.find((l) => l.mois === mois && l.carburant === c);
function mem(fichiers) {
  const r = { sorties: [], erreurs: [], ecrits: {} };
  r.io = { lire: (f) => { if (!(f in fichiers)) throw new Error('fichier absent : ' + f); return fichiers[f]; }, ecrire: (f, t) => { r.ecrits[f] = t; }, sortie: (t) => r.sorties.push(t), erreur: (t) => r.erreurs.push(t) };
  return r;
}
const EPREUVES = [];
const ep = (nom, f) => EPREUVES.push([nom, f]);

ep('1 : aucune connexion : ni base, ni client, ni réseau, ni commande exécutée', (T, texte) => {
  const sans = texte.replace(/\/\/[^\n]*/g, '');
  const requis = [...sans.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]).sort();
  assert.deepStrictEqual(requis, ['../nexus-carburant-cout-couches.js', '../nexus-carburant-cout-instantane.js', 'fs', 'path', 'vm'], 'seuls fs, path, vm (bac à sable de la qualification des journées, sans réseau) et les deux modules purs sont chargés');
  const sansI = INST_COURANT.replace(/\/\/[^\n]*/g, '');
  assert.deepStrictEqual([...sansI.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]), ['./nexus-carburant-cout-couches.js'], 'le module partagé ne charge que la fonction pure : ni fs, ni réseau');
  assert.ok(!/\bfetch\s*\(|XMLHttpRequest|child_process|process\.env|@supabase|createClient|\.rpc\(|\.from\(|\bfs\./.test(sansI), 'le module partagé n\'a aucun accès interdit');
  assert.ok(!/\bfetch\s*\(|XMLHttpRequest|child_process|\bspawn\b|\bexec(Sync)?\b|process\.env|\bhttps?:\/\/|@supabase|\bpg\b|createClient|\.rpc\(|\.from\(/.test(sans), 'aucun accès interdit');
});
ep('2 : un instantané mal formé est refusé en entier, avec un message clair par erreur, sans rien calculer ni écrire', (T) => {
  const cas = [
    ['pas du JSON', '{ pas du json', /JSON valide/],
    ['format inconnu', (o) => { o.format = 'autre/9'; }, /« format »/],
    ['site absent', (o) => { delete o.site; }, /« site »/],
    ['fuseau inconnu', (o) => { o.fuseau = 'Mars/Olympus'; }, /« fuseau »/],
    ['mois mal formé', (o) => { o.mois = ['2026-13']; }, /« mois »/],
    ['mois en doublon', (o) => { o.mois = ['2026-12', '2026-12']; }, /strictement croissants/],
    ['carburant inconnu', (o) => { o.carburants = ['diesel']; }, /« carburants »/],
    ['date de vente mauvaise', (o) => { o.ventes[0].date = '2026-02-30'; }, /ventes\[0\]\.date/],
    ['litrage non numérique', (o) => { o.ventes[1].litrage_gazole = 'beaucoup'; }, /ventes\[1\]\.litrage_gazole/],
    ['source_type inconnu', (o) => { o.tarifs[0].source_type = 'lettre_fournisseur'; }, /tarifs\[0\]\.source_type/],
    ['trace sans source valide', (o) => { o.traces[0].source = 'lettre'; }, /traces\[0\]\.source/],
    ['ligne d\'un autre site', (o) => { o.receptions[0].site = 'station-b'; }, /filtrée par site/],
    ['liste absente', (o) => { delete o.ventes; }, /« ventes »/],
    ['heure de quart mauvaise', (o) => { o.quarts['1'].debut = '5h'; }, /quarts\.1/],
  ];
  for (const [nom, mod, motif] of cas) {
    const texte = typeof mod === 'string' ? mod : (() => { const o = exemple(); mod(o); return JSON.stringify(o); })();
    const m = mem({ 'i.json': texte });
    const code = T.main(['i.json', '--sortie', 'o.txt', '--json', 'o.json'], m.io);
    assert.strictEqual(code, 2, nom); assert.deepStrictEqual(m.sorties, [], nom + ' : rien n\'est affiché'); assert.deepStrictEqual(m.ecrits, {}, nom + ' : rien n\'est écrit');
    assert.ok(motif.test(m.erreurs.join('\n')), nom + ' : message attendu ' + motif + ', obtenu ' + m.erreurs.join(' / '));
  }
  assert.strictEqual(T.lireInstantane(fs.readFileSync(EXEMPLE, 'utf8')).ok, true, 'l\'exemple fictif est valide');
  // CHANGEMENT (décision 5 du gérant, arbitrage de Guardian du 01/01) : un stock de départ incohérent ne refuse PLUS l'instantané : seul ce carburant est « non calculable », avec son motif nommé dans le tableau
  const inco = exemple(); delete inco.pointZero.lignes.go.cout;
  const mi = mem({ 'i.json': JSON.stringify(inco) }); assert.strictEqual(T.main(['i.json', '--sortie', 'o.txt', '--json', 'o.json'], mi.io), 0, mi.erreurs.join(' / '));
  const texte = mi.ecrits['o.txt'] || mi.sorties.join('\n'), js = JSON.parse(mi.ecrits['o.json']);
  assert.ok(/le stock de départ du Gazole est incohérent/.test(texte), 'le motif nommé est écrit dans le tableau');
  const lgo = js.lignes.filter((l) => l.carburant === 'go');
  assert.ok(lgo[0].mois === '2026-11' && lgo[0].statut === 'non_calculable' && lgo[0].motif === 'stock_depart_incoherent', 'le GO est non calculable le PREMIER mois (mois du point zéro), motif stable');
  assert.ok(lgo.length === 2 && lgo[1].statut === 'ok' && lgo[1].motif !== 'stock_depart_incoherent', 'décembre : la chaîne interrompue en novembre est reprise (Q18), le mois n\'est pas refusé');
  assert.ok(/Chaîne des coûts interrompue au 11\/2026/.test(texte), 'le tableau écrit la cause de reprise avec le mois de rupture');
  assert.ok(js.lignes.filter((l) => l.carburant === 'gnr').every((l) => l.statut === 'ok'), 'le GNR reste calculé');
});
ep('3 : l\'exemple fictif sort les chiffres de la fiche : GO 23 200,00 et 19 600,00 € ; GNR 380,00 et 420,00 € ; effet tarif +1 000,00 € et +800,00 € ; cumul +1 800,00 €', (T) => {
  const calc = T.calculer(exemple());
  const v = (mois, c) => ligne(calc, mois, c).resultat.synthese;
  assert.strictEqual(v('2026-11', 'go').coutCalcule, 23200); assert.strictEqual(v('2026-12', 'go').coutCalcule, 19600);
  assert.strictEqual(v('2026-11', 'gnr').coutCalcule, 380); assert.strictEqual(v('2026-12', 'gnr').coutCalcule, 420);
  assert.strictEqual(v('2026-11', 'go').effetTarif.margeEur, 1000); assert.strictEqual(v('2026-12', 'go').effetTarif.margeEur, 800);
  assert.strictEqual(v('2026-12', 'gnr').effetTarif.margeEur, 40);
  assert.strictEqual(calc.cumuls.go.coutEur.oppose().euros(), 1800, 'cumul : +1 800,00 € de marge');
  ['2026-11', '2026-12'].forEach((m) => ['go', 'gnr'].forEach((c) => assert.strictEqual(v(m, c).etat, 'calcule', m + ' ' + c)));
  const e = v('2026-12', 'go').effetEcart; assert.strictEqual(e.ecartL, 0, 'relevé à 13 h 30 locale : le quart 1 (05 h à 13 h) est clos, écart nul'); assert.strictEqual(e.intervalle, false);
  assert.strictEqual(v('2026-12', 'go').soldeAExpliquer.litres, 0);
  assert.deepStrictEqual(v('2026-11', 'go').couverture.horsPeriode, ['2026-11-01']);
});
ep('4 : sortie identique à la fonction pure : le tableau n\'ajoute aucune formule', (T) => {
  const C = require('./nexus-carburant-cout-couches.js'), o = exemple(), calc = T.calculer(o);
  // décembre, GO : entrées reconstruites À LA MAIN, passées directement à la fonction pure
  const nov = C.coutDesVentesDuMois({ carburant: 'go', mois: '2026-11', methode: C.METHODES_COUT_CARBURANT.go, grainePointZero: { date: '2026-11-01', litres: 10000, cout: 1.0 },
    livraisons: [{ date: '2026-11-05', litres: 10000, cout: 1.1, ligneId: 'lr-go-1' }, { date: '2026-11-12', litres: 10000, cout: 1.1, ligneId: 'lr-go-2' }],
    ventes: o.ventes.filter((r) => r.date.slice(0, 7) === '2026-11').map((r) => ({ id: r.date + '#1', date: r.date, quart: '1', litres: r.litrage_gazole, position: 'apres' })),
    joursAttendus: Array.from({ length: 30 }, (_, i) => '2026-11-' + String(i + 1).padStart(2, '0')), tarifDuMois: { prix: 1.1, sourceType: 'facture_fournisseur', traceSource: 'lettre_fournisseur', referenceTarif: 'LETTRE-FICTIVE-B' }, tracesLignes: { 'lr-go-1': 'facture', 'lr-go-2': 'facture', 'lr-go-3': 'facture' } });
  assert.strictEqual(JSON.stringify(ligne(calc, '2026-11', 'go').resultat.synthese), JSON.stringify(nov.synthese), 'novembre : synthèse identique octet pour octet');
  const dec = C.coutDesVentesDuMois({ carburant: 'go', mois: '2026-12', methode: C.METHODES_COUT_CARBURANT.go, couchesAttendues: nov.couchesFin, couchesEnregistrees: nov.couchesFinEnregistrees, historiqueSoldes: nov.synthese.soldeAExpliquer.historique,
    releveDu1er: { litres: 8000, date: '2026-12-01', dateMesure: '2026-12-01' }, livraisons: [{ date: '2026-12-03', litres: 15000, cout: 1.2, ligneId: 'lr-go-3' }],
    ventes: o.ventes.filter((r) => r.date.slice(0, 7) === '2026-12').map((r) => ({ id: r.date + '#1', date: r.date, quart: '1', litres: r.litrage_gazole, position: r.date === '2026-12-01' ? 'avant' : 'apres' })),
    joursAttendus: o.ventes.filter((r) => r.date.slice(0, 7) === '2026-12').map((r) => r.date), tarifDuMois: { prix: 1.2, sourceType: 'facture_fournisseur', traceSource: 'lettre_fournisseur', referenceTarif: 'LETTRE-FICTIVE-A' }, tracesLignes: { 'lr-go-1': 'facture', 'lr-go-2': 'facture', 'lr-go-3': 'facture' } });
  assert.strictEqual(JSON.stringify(ligne(calc, '2026-12', 'go').resultat.synthese), JSON.stringify(dec.synthese), 'décembre : synthèse identique octet pour octet');
  assert.strictEqual(ligne(calc, '2026-12', 'go').resultat.synthese.effetTarif.sourceTarif.code, 'gros_maximal_lettre');
  assert.strictEqual(ligne(calc, '2026-12', 'go').resultat.synthese.effetTarif.parCouche.find((c) => c.origine === 'livraison').source.code, 'facture_fournisseur');
});
ep('5 : GO : une cuve seule n\'est jamais une somme partielle ; relevé absent : non calculable ; la chaîne rompue n\'invente pas les couches du mois suivant', (T) => {
  const o = exemple(); o.releves[0].stock_reel_go_cuve2 = null; o.mois.push('2027-01');
  const calc = T.calculer(o);
  assert.strictEqual(ligne(calc, '2026-12', 'go').resultat.motif, 'stock_du_1er_absent');
  assert.strictEqual(ligne(calc, '2026-12', 'gnr').resultat.statut, 'ok', 'le GNR reste calculable');
  assert.strictEqual(ligne(calc, '2027-01', 'go').resultat.motif, 'stock_du_1er_absent', 'chaîne interrompue sans relevé du 1er : le mois suivant reste non calculable, jamais un niveau nul');
  assert.strictEqual(ligne(calc, '2026-11', 'go').resultat.statut, 'ok');
  // le niveau dérivé d'un jour non travaillé tient lieu de relevé
  const p = exemple(); p.releves = []; p.niveaux_derives = [{ date: '2026-12-01', go: 8000, sp95: null, gnr: 2600 }];
  const d = ligne(T.calculer(p), '2026-12', 'go').resultat;
  assert.strictEqual(d.statut, 'ok'); assert.strictEqual(d.synthese.coutCalcule, 19600);
});
ep('6 : relevé pris pendant un quart : l\'écart est un intervalle ; jamais un chiffre unique', (T) => {
  const o = exemple(); o.releves[0].mesure_le = '2026-12-01T12:00:00Z'; o.ventes.find((r) => r.date === '2026-12-01').litrage_gazole = 600;   // 08 h 00 locale, pendant le quart 1
  const e = ligne(T.calculer(o), '2026-12', 'go').resultat.synthese.effetEcart;
  assert.strictEqual(e.intervalle, true); assert.deepStrictEqual(e.ecartL, { min: 0, max: 600 });
  const apres = exemple(); apres.ventes.find((r) => r.date === '2026-12-01').litrage_gazole = 600;   // mesure à 13 h 30 : le quart 1 est clos, ses 600 L sont déjà dans le niveau mesuré
  const ea = ligne(T.calculer(apres), '2026-12', 'go').resultat.synthese.effetEcart;
  assert.strictEqual(ea.intervalle, false); assert.strictEqual(ea.ecartL, 600, 'niveau mesuré 8 000 - niveau attendu (8 000 - 600)');
  const sansHeures = exemple(); delete sansHeures.quarts;
  assert.strictEqual(ligne(T.calculer(sansHeures), '2026-12', 'go').resultat.synthese.effetEcart.intervalle, false, 'aucune vente le jour de la mesure : rien à classer, pas d\'intervalle');
  const sans2 = exemple(); delete sans2.quarts; sans2.ventes.find((r) => r.date === '2026-12-01').litrage_gazole = 600;
  assert.strictEqual(ligne(T.calculer(sans2), '2026-12', 'go').resultat.synthese.effetEcart.intervalle, true, 'sans heures de quarts : intervalle, jamais zéro');
});
ep('7 : les visites en cours ou annulées ne sont pas des livraisons ; le tarif du mois est le plus récent du mois ; les mois avant le point zéro sont ignorés', (T) => {
  const o = exemple(); o.receptions.push({ id: 'lr-go-x', date_visite: '2026-12-02', statut: 'annulee_doublon', carburant: 'go', quantite_mesuree_l: 99999, cout_achat_par_litre: 9 });
  assert.strictEqual(ligne(T.calculer(o), '2026-12', 'go').resultat.synthese.coutCalcule, 19600);
  const t = exemple(); t.tarifs.push({ id: 't-go-mid', carburant: 'go', date_effet: '2026-11-20', date_fin: null, prix_achat_par_litre: 1.5, source_type: 'saisie_manager', created_at: '2026-11-20T08:00:00Z' });
  const s = ligne(T.calculer(t), '2026-11', 'go').resultat.synthese;
  assert.strictEqual(s.effetTarif.sourceTarif.code, 'saisie_non_etablie'); assert.strictEqual(s.coutReference, 22000 * 1.5);
  const a = exemple(); a.mois = ['2026-10', '2026-11', '2026-12'];
  const calc = T.calculer(a);
  assert.deepStrictEqual(calc.ignores, [{ mois: '2026-10', motif: 'avant_le_point_zero' }]); assert.ok(!ligne(calc, '2026-10', 'go'));
});
ep('8 : un litrage non renseigné est un jour manquant, jamais un zéro ; jusqu_au borne les jours attendus ; seuls les carburants demandés sont calculés', (T) => {
  const o = exemple(); o.ventes.find((r) => r.date === '2026-11-14').litrage_gazole = null;
  const s = ligne(T.calculer(o), '2026-11', 'go').resultat.synthese;
  assert.deepStrictEqual(s.couverture.joursManquants, ['2026-11-14']); assert.strictEqual(s.ventesManquantes.marginePartielle, true); assert.strictEqual(s.etat, 'estime');
  const j = exemple(); j.mois = ['2026-11']; j.jusqu_au = '2026-11-15';
  const sj = ligne(T.calculer(j), '2026-11', 'go').resultat.synthese;
  assert.strictEqual(sj.couverture.joursAttendus, 14); assert.strictEqual(sj.couverture.joursManquants.length, 0, '2 à 15 novembre : 14 jours attendus, tous présents');
  assert.deepStrictEqual([...new Set(T.calculer(exemple()).lignes.map((l) => l.carburant))].sort(), ['gnr', 'go']);
});
ep('9 : le tableau : une ligne par mois et par carburant, toutes les colonnes demandées, fichier de sortie identique à l\'écran, refus d\'écraser l\'entrée', (T) => {
  const m = mem({ 'i.json': fs.readFileSync(EXEMPLE, 'utf8') });
  assert.strictEqual(T.main(['i.json', '--sortie', 'o.txt', '--json', 'o.json'], m.io), 0);
  assert.strictEqual(m.ecrits['o.txt'], m.sorties.join('')); assert.strictEqual((m.sorties.join('').match(/^- Mois : /gm) || []).length, 4);
  ['Mois', 'Carburant', 'État', 'Motifs', 'Dates couvertes', 'Source du tarif', 'Effet des changements de tarif', 'Écart de jauge et effet possible', 'Litres à vérifier', 'Solde à expliquer', 'Dates manquantes'].forEach((c) => assert.ok(m.sorties.join('').indexOf(c + ' : ') >= 0, c));
  const j = JSON.parse(m.ecrits['o.json']); assert.strictEqual(j.lignes.length, 4); assert.strictEqual(j.cumuls.go.margeEur, 1800);
  assert.ok(!/\u2014|\u2013/.test(m.sorties.join('')), 'aucun tiret long');
  assert.ok(/Prix de gros maximal, tant que la facture de cette livraison ne confirme pas le coût/.test(m.sorties.join('')));
  const n = mem({ 'i.json': fs.readFileSync(EXEMPLE, 'utf8') });
  assert.strictEqual(T.main(['i.json', '--sortie', './i.json'], n.io), 2); assert.deepStrictEqual(n.ecrits, {});
  assert.strictEqual(T.main(['--inconnue'], mem({}).io), 2); assert.strictEqual(T.main([], mem({}).io), 2);
  assert.strictEqual(T.main(['--aide'], mem({}).io), 0);
});
ep('10 : le format est documenté : chaque champ lu par l\'outil figure dans la page du format, et l\'exemple est fictif', () => {
  const doc = fs.readFileSync(DOC, 'utf8');
  ['format', 'site', 'fuseau', 'mois', 'carburants', 'jusqu_au', 'quarts', 'pointZero', 'releves', 'niveaux_derives', 'ventes', 'receptions', 'tarifs', 'traces',
    'mesure_le', 'stock_reel_go_cuve1', 'stock_reel_go_cuve2', 'litrage_gazole', 'litrage_gnr', 'quantite_mesuree_l', 'cout_achat_par_litre', 'prix_achat_par_litre', 'source_type', 'tarif_id', 'ligne_id', 'lettre_fournisseur']
    .forEach((k) => assert.ok(doc.indexOf('`' + k + '`') >= 0, 'champ non documenté : ' + k));
  const ex = fs.readFileSync(EXEMPLE, 'utf8');
  assert.ok(!new RegExp(['sain' + 'te', 'ma' + 'rie', 'vi' + 'to', '@'].join('|'), 'i').test(ex + doc), 'aucun nom réel ni adresse');
  assert.ok(/station-a/.test(ex));
  assert.ok(!/\u2014|\u2013/.test(doc));
});
ep('11 : point zéro daté du 1er et mesuré le matin : la livraison de l\'après-midi du même jour est comptée, celle d\'avant la mesure non ; sans mesure_le : écartée et signalée', (T) => {
  const base = () => { const o = exemple(); o.mois = ['2026-11']; o.ventes.push({ date: '2026-11-01', quart: '1', litrage_gazole: 200, litrage_sp95: null, litrage_gnr: 0 }); return o; };   // mesure 05 h 00 locale : le quart 1 (05 h à 13 h) commence à la mesure
  const av = (o, h) => { o.receptions.push({ id: 'lr-go-p', date_visite: '2026-11-01', heure_debut: h, statut: 'terminee', carburant: 'go', quantite_mesuree_l: 5000, cout_achat_par_litre: 1.1 }); o.traces.push({ cible_type: 'ligne_reception', ligne_id: 'lr-go-p', source: 'facture', created_at: '2026-11-02T08:00:00Z' }); return o; };   // ligne facturée : seule une facture confirme (fiche #813, réponse 4)
  const fin = (o) => { const r = ligne(T.calculer(o), '2026-11', 'go').resultat; return { r, litres: r.couchesFin.reduce((a, c) => a + require('./nexus-carburant-cout-couches.js').fr(c.litres).nombre(), 0) }; };
  const apres = fin(av(base(), '14:00')), avant = fin(av(base(), '04:00')), egal = fin(av(base(), '05:00')), sans = fin(av(base(), null));
  assert.strictEqual(apres.r.synthese.litresVendusConnus, 22200, 'les 200 L du quart 1 du 1er (commencé à la mesure) comptent');
  assert.strictEqual(apres.litres, 10000 + 25000 - 22200, 'livraison de 14 h comptée une fois');
  assert.strictEqual(avant.litres, 10000 + 20000 - 22200, 'livraison de 04 h : déjà dans le stock mesuré');
  assert.strictEqual(egal.litres, apres.litres, 'borne : une livraison à l\'instant exact de la mesure est postérieure');
  assert.strictEqual(sans.litres, avant.litres); assert.ok(sans.r.synthese.causesEstime.indexOf('livraison_du_point_zero') >= 0);
  assert.strictEqual(apres.r.synthese.etat, 'calcule');
  const z = base(); delete z.pointZero.mesure_le; av(z, '14:00');
  const rz = ligne(T.calculer(z), '2026-11', 'go').resultat.synthese;
  assert.strictEqual(rz.etat, 'estime'); assert.ok(rz.causesEstime.indexOf('point_zero_sans_heure') >= 0); assert.ok(rz.causesEstime.indexOf('livraison_du_point_zero') >= 0);
  const m = mem({ 'i.json': JSON.stringify(Object.assign(base(), { pointZero: Object.assign(base().pointZero, { mesure_le: '2026-11-03T09:00:00Z' }) })) });
  assert.strictEqual(T.main(['i.json'], m.io), 2); assert.ok(/pointZero\.mesure_le/.test(m.erreurs.join('')), m.erreurs.join(''));
  const h = mem({ 'i.json': JSON.stringify((() => { const o = base(); av(o, '2h'); return o; })()) });
  assert.strictEqual(T.main(['i.json'], h.io), 2); assert.ok(/heure_debut/.test(h.erreurs.join('')));
});

function jouer(T, texte) { const echecs = []; for (const [nom, f] of EPREUVES) { try { f(T, texte); } catch (e) { echecs.push([nom, e]); } } return echecs; }
ep('12 : chaîne interrompue puis reprise : le mois repart du relevé mesuré du 1er au tarif du mois précédent, marge estimée, motif « Chaîne des coûts interrompue au 12/2026 »', (T) => {
  const o = exemple(); o.releves[0].stock_reel_go_cuve2 = null; o.mois.push('2027-01');
  o.releves.push({ date: '2027-01-01', mesure_le: '2027-01-01T17:30:00Z', created_at: '2027-01-01T17:31:00Z', stock_reel_go_cuve1: 4000, stock_reel_go_cuve2: 2000, stock_reel_sp95: null, stock_reel_gnr: 2000 });
  o.tarifs.find((t) => t.id === 't-go-12').date_fin = '2026-12-31';
  o.tarifs.push({ id: 't-go-01', carburant: 'go', date_effet: '2027-01-01', date_fin: null, prix_achat_par_litre: 1.5, source_type: 'facture_fournisseur', created_at: '2027-01-01T08:00:00Z' });
  o.ventes.push({ date: '2027-01-10', quart: '1', litrage_gazole: 1000, litrage_sp95: null, litrage_gnr: 0 });
  const calc = T.calculer(o);
  assert.strictEqual(ligne(calc, '2026-12', 'go').resultat.statut, 'non_calculable');
  const r = ligne(calc, '2027-01', 'go').resultat;
  assert.strictEqual(r.statut, 'ok'); assert.strictEqual(r.synthese.etat, 'estime');
  assert.ok(r.synthese.libellesCauses.indexOf('Chaîne des coûts interrompue au 12/2026') >= 0, r.synthese.libellesCauses.join(' | '));
  assert.strictEqual(r.synthese.coutCalcule, 1200, '1 000 L vendus sur le niveau mesuré du 1er (6 000 L) valorisé au tarif de décembre (1,20000), pas à celui de janvier (1,50000)');
  // le GNR, jamais interrompu, reste sur sa chaîne normale
  assert.notStrictEqual(ligne(calc, '2027-01', 'gnr').resultat.synthese.etat, 'non_calculable');
  assert.ok(!(ligne(calc, '2027-01', 'gnr').resultat.synthese.libellesCauses || []).some((l) => /interrompue/.test(l)));
});

ep('13 : tarif « facture » par défaut sans trace dans l\'instantané : « Origine du prix à confirmer », mois estimé, montant inchangé ; la facture d\'une ligne ne confirme que cette ligne', (T) => {
  const o = exemple(), ref = T.calculer(o);
  o.traces = o.traces.filter((t) => t.tarif_id !== 't-go-12');
  const calc = T.calculer(o), a = ligne(calc, '2026-12', 'go').resultat.synthese, b = ligne(ref, '2026-12', 'go').resultat.synthese;
  assert.strictEqual(a.effetTarif.sourceTarif.libelle, 'Origine du prix à confirmer'); assert.strictEqual(a.etat, 'estime');
  assert.ok(a.libellesCauses.indexOf('Origine du prix à confirmer') >= 0);
  assert.strictEqual(a.coutCalcule, b.coutCalcule); assert.strictEqual(a.effetTarif.coutEur, b.effetTarif.coutEur);
  assert.strictEqual(a.effetTarif.parCouche.find((c) => c.origine === 'livraison').source.libelle, 'Facture fournisseur', 'la ligne lr-go-3 porte sa propre trace « facture »');
});

ep('14 : GNR (question 19) : le calcul part du niveau mesuré du 1er, le stock attendu s\'affiche à côté avec l\'effet de la différence sur la marge ; le GO n\'affiche pas cette mention', (T) => {
  const calc = T.calculer(exemple());
  for (const m of ['2026-11', '2026-12']) {
    const g = ligne(calc, m, 'gnr'), ee = g.resultat.synthese.effetEcart;
    if (typeof ee.niveauAttenduL !== 'number') continue;
    assert.ok(/stock attendu [^;]* pour un niveau mesuré de /.test(T.ligneTableau(g).ecart), T.ligneTableau(g).ecart);
  }
  const g12 = ligne(calc, '2026-12', 'gnr').resultat.synthese.effetEcart;
  assert.strictEqual(typeof g12.niveauAttenduL, 'number', 'le stock attendu du GNR est présent dans la synthèse');
  assert.ok(g12.chaineSurNiveauAttendu && typeof g12.chaineSurNiveauAttendu.ecartMargeVsAffiche === 'number', 'et l\'effet de la différence sur la marge');
  assert.ok(!/stock attendu/.test(T.ligneTableau(ligne(calc, '2026-12', 'go')).ecart));
});

ep('15 : jaugeage_avant_l : validé (nombre ou null), transmis au contrôle du GNR, affiché dans la ligne ; le coût ne change pas', (T) => {
  const o = exemple(), ref = T.calculer(o);
  o.receptions.find((r) => r.id === 'lr-gnr-1').jaugeage_avant_l = 2300;
  const calc = T.calculer(o);
  const a = ligne(calc, '2026-12', 'gnr').resultat.synthese, b = ligne(ref, '2026-12', 'gnr').resultat.synthese;
  assert.strictEqual(a.coutCalcule, b.coutCalcule, 'le jaugeage avant livraison ne change pas le coût');
  assert.strictEqual(a.controleJaugeAvantLivraison.length, 1); assert.strictEqual(a.controleJaugeAvantLivraison[0].jaugeAvantL, 2300);
  assert.ok(/contrôle avant la livraison du 10\/12 : jaugé .?2.300 L, chaîne .?2.500 L, écart .?.?200 L/.test(T.ligneTableau(ligne(calc, '2026-12', 'gnr')).ecart), T.ligneTableau(ligne(calc, '2026-12', 'gnr')).ecart);
  assert.ok(!/contrôle avant la livraison/.test(T.ligneTableau(ligne(ref, '2026-12', 'gnr')).ecart));
  const mauvais = exemple(); mauvais.receptions.find((r) => r.id === 'lr-gnr-1').jaugeage_avant_l = 'beaucoup';
  assert.ok(T.lireInstantane(JSON.stringify(mauvais)).erreurs.some((e) => /jaugeage_avant_l/.test(e)), 'un jaugeage non numérique est refusé');
  const nul = exemple(); nul.receptions.find((r) => r.id === 'lr-gnr-1').jaugeage_avant_l = null;
  assert.strictEqual(T.lireInstantane(JSON.stringify(nul)).ok, true);
});

const MUTANTS = [
  ['connexion ajoutée', 'const path = require(\'path\');', 'const path = require(\'path\'); const http = require(\'http\');', [1]],
  ['format non vérifié', 'if (o.format !== FORMAT)', 'if (false)', [2]],
  ['ligne d\'un autre site acceptée', 'if (r.site !== undefined && r.site !== o.site)', 'if (false)', [2]],
  ['GO : somme d\'une cuve seule', 'r.stock_reel_go_cuve1 != null && r.stock_reel_go_cuve2 != null ? C.fr(r.stock_reel_go_cuve1).plus(C.fr(r.stock_reel_go_cuve2))', 'r.stock_reel_go_cuve1 != null ? C.fr(r.stock_reel_go_cuve1).plus(C.fr(r.stock_reel_go_cuve2 || 0))', [5]],
  ['visites annulées comptées', 'STATUTS_VISITE_EXCLUS.indexOf(r.statut) < 0', 'true', [7]],
  ['tarif du mois : le plus ancien', '(a.date_effet < b.date_effet ? 1 : a.date_effet > b.date_effet ? -1', '(a.date_effet > b.date_effet ? 1 : a.date_effet < b.date_effet ? -1', [7]],
  ['chaîne rompue ignorée', '} else etat[c] = { couchesFin: null, couchesFinEnregistrees: null, chaineEnregistreeComplete: false, historique: etat[c].historique, interruptionMois: etat[c].interruptionMois || mois };', '}', [12]],
  ['GNR : stock attendu non affiché', "l.carburant === 'gnr' && typeof ee.niveauAttenduL === 'number'", 'false', [14]],
  ['stock attendu affiché aussi pour le GO', "l.carburant === 'gnr' && typeof ee.niveauAttenduL === 'number'", "typeof ee.niveauAttenduL === 'number'", [14]],
  ['jaugeage avant livraison non validé', "if (r.jaugeage_avant_l != null && !nombreValide(r.jaugeage_avant_l))", 'if (false)', [15]],
  ['jaugeage avant livraison non transmis', 'jaugeAvantL: r.jaugeage_avant_l == null ? null : r.jaugeage_avant_l', 'jaugeAvantL: null', [15]],
  ['chaîne interrompue : tarif du mois courant au lieu du mois précédent', 'tarifDuMois(o, c, moisPrecedent(mois))', 'tarifDuMois(o, c, mois)', [12]],
  ['chaîne interrompue : mois de rupture oublié (le mois repris se donne pour la rupture)', 'mois: etat.interruptionMois || mois,', 'mois: mois,', [12]],
  ['heure de la mesure ignorée', 'mesureLe: rel.mesure_le || rel.created_at || null', 'mesureLe: null', [6]],
  ['cumul non cumulé', 'cumuls[c].coutEur = cumuls[c].coutEur.plus(et.exact.coutEur);', 'cumuls[c].coutEur = et.exact.coutEur;', [3, 9]],
  ['mois avant le point zéro calculés', 'if (pzMois && mois < pzMois)', 'if (false)', [7]],
  ['litrage non renseigné compté zéro', 'litres: jourEcarte[r.date] || r[COLONNE_VENTES[c]] == null ? null : r[COLONNE_VENTES[c]] }', 'litres: jourEcarte[r.date] || r[COLONNE_VENTES[c]] == null ? 0 : r[COLONNE_VENTES[c]] }', [8]],
  ['sortie écrasant l\'entrée', 'path.resolve(opts[k]) === path.resolve(entree)', 'false', [9]],
  ['jours attendus non bornés', 'const jusqu = o.jusqu_au || \'9999-12-31\';', 'const jusqu = \'9999-12-31\';', [8]],
  ['niveau dérivé ignoré', 'const derive = (o.niveaux_derives || []).find((r) => r.date === premier && r[c] != null);', 'const derive = null;', [5]],
  ['borne de la livraison : à l\'instant de la mesure, avant', 'return h >= m ? \'apres\' : \'avant\';', 'return h > m ? \'apres\' : \'avant\';', [11]],
  ['comparaison des instants inversée', 'return h >= m ? \'apres\' : \'avant\';', 'return h <= m ? \'apres\' : \'avant\';', [11]],
  ['mesure_le du point zéro ignorée', 'mesureLe: o.pointZero.mesure_le || null, dateReleve: graine.date', 'mesureLe: null, dateReleve: graine.date', [11]],
  ['point zéro : heure comptée présente sans mesure_le', 'avecHeure: !!(o.pointZero.mesure_le)', 'avecHeure: true', [11]],
  ['trace de ligne perdue', 'tracesLignes[k] = tracesLignes[k].source; });', 'tracesLignes[k] = null; });', [4]],
];
const echecsRef = jouer(charger(SRC, SRC_I), SRC);
let rouges = 0;
EPREUVES.forEach(([nom]) => { const e = echecsRef.find((x) => x[0] === nom); if (e) { rouges++; console.log('✗ ' + nom + '\n    ' + String(e[1] && e[1].stack || e[1]).split('\n').slice(0, 4).join('\n    ')); } else console.log('✓ ' + nom); });
if (rouges) { console.log('\n' + rouges + ' épreuve(s) en échec : les mutants ne sont pas joués.'); process.exit(1); }
let non = 0;
for (const [nom, de, vers, attendues] of MUTANTS) {
  const nO = SRC.split(de).length - 1, nI = SRC_I.split(de).length - 1, n = nO + nI;
  if (n !== 1) { console.log('✗ mutant « ' + nom + ' » : le texte à remplacer apparaît ' + n + ' fois (attendu : 1)'); non++; continue; }
  const dansI = nI === 1, texte = dansI ? SRC : SRC.replace(de, () => vers), texteI = dansI ? SRC_I.replace(de, () => vers) : SRC_I; let echecs;
  try { echecs = jouer(charger(texte, texteI), texte); } catch (e) { echecs = [['chargement', e]]; }
  const numeros = echecs.map((x) => Number(x[0].split(' ')[0])), manquants = (attendues || []).filter((k) => numeros.indexOf(k) < 0);
  if (!echecs.length) { non++; console.log('✗ mutant SURVIVANT « ' + nom + ' »'); }
  else if (manquants.length) { non++; console.log('✗ mutant « ' + nom + ' » tué, mais pas par les épreuves ' + manquants.join(', ') + ' (tué par : ' + numeros.join(', ') + ')'); }
  else console.log('✓ mutant tué : ' + nom + ' (épreuves ' + numeros.join(', ') + ')');
}
if (non) { console.log('\n' + non + ' mutant(s) non conforme(s)'); process.exit(1); }
console.log('\n' + EPREUVES.length + ' épreuves, ' + MUTANTS.length + ' mutants : tous tués.');
