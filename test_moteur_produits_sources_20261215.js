// Lot « moteur de dépendances », incrément 3 (fiche docs/conception/cockpit/refonte-ux/fiche-moteur-dependances-actions.md ;
// option A de Guardian 7743970198) : les cartes Produits (R4-RENFORT-A, R3-HAUSSE, R2-BAISSE) déclarent leurs dépendances dans `sources`.
//
// Ce qu'elle prouve, sur des ventes FICTIVES (articles et rayons inventés, montants ronds) et un jour FIXE (2026-12-14) :
//   - R4 porte DEUX entrées (ventes de la période affichée, liste d'exclusion produits_appel), sans référentiel ni fraîcheur : aucune fonction
//     existante ne décide la fraîcheur d'une période seule ;
//   - R3 et R2 portent TROIS entrées : `ventes_periode` (fin de la période actuelle de la paire), `ventes_periode_precedente` (fin de la période
//     précédente, connue seulement dans calculerCandidatsProduits), `produits_appel` (complémentaire, sans date de donnée) ; huit clés exactement ;
//   - le référentiel { nom: 'FRAICHEUR_MAX_JOURS', jours } est LU sur la constante de NexusPeriodes (la changer dans le contexte le change) ;
//     la fraîcheur reprend le verdict existant paireFraiche : 'fraiche' sur les cartes émises ; jour de la station indéterminé : 'inconnue', jamais 'ancienne' ;
//   - le moteur pose TOUJOURS `date_lecture: null` (il ne lit pas la date) ; seul NexusConseillerDonnees.recopierDatesLectureProduits la recopie
//     (products → ventes, produits_appel → liste d'exclusion, 'non_lue' si cette lecture a échoué) ; sans dates portées, rien ne change ;
//   - le normaliseur recopie les entrées (copie, pas partage) ; un candidat qui n'en porte pas reçoit les mêmes entrées, période précédente sans date,
//     fraîcheur 'inconnue' ; module NexusPeriodes absent : référentiel null, fraîcheur null ;
//   - câblage : le Cockpit appelle la recopie juste après calculerCandidatsProduits ; aucune autre page ne l'appelle ;
//   - témoin : retirer les lignes `sources` du moteur et du normaliseur laisse toutes les autres clés identiques, octet pour octet.
// Ce qu'elle NE mesure PAS : le rendu du Cockpit (aucun écran ne lit encore `sources`), une vraie lecture de `products`, le jour réel de la station.
// L'identité à l'octet des autres champs sur la référence `.avant.json` est éprouvée par test_moteur_dependances_identite_20261215.js.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }

const JOUR = '2026-12-14';
const MODS = ['nexus-periodes.js', 'nexus-etats-conseiller.js', 'nexus-conseiller.js', 'nexus-conseiller-classement.js', 'nexus-conseiller-donnees.js'];
const CLES = 'cle,date_donnee,date_lecture,disponibilite,fraicheur,nature,referentiel,source';
const T1 = ['2026-11-16', '2026-11-29'], T2 = ['2026-11-30', '2026-12-13'];
// Rayons et articles fictifs : hausse, baisse, stable.
const ARTICLES = [['Rayon A', 'ARTICLE-1', 300, 400], ['Rayon A', 'ARTICLE-2', 400, 200], ['Rayon A', 'ARTICLE-3', 200, 210], ['Rayon B', 'ARTICLE-4', 200, 120], ['Rayon B', 'ARTICLE-5', 100, 150]];
function ventes(t1, t2) {
  const out = [];
  ARTICLES.forEach(([categorie, article, a, b]) => {
    out.push({ categorie, article, ca: a, quantite: Math.round(a / 4), periode_debut: t1[0], periode_fin: t1[1] });
    out.push({ categorie, article, ca: b, quantite: Math.round(b / 4), periode_debut: t2[0], periode_fin: t2[1] });
  });
  return out;
}
const LU_PRODUCTS = '2026-12-14T10:00:01.000Z', LU_APPEL = '2026-12-14T10:00:02.000Z';
const porter = (rows, dates) => { Object.defineProperty(rows, 'dates_lecture', { value: Object.freeze(Object.assign({}, dates)), enumerable: false }); return rows; };

function contexte(sources, sansPeriodes) {
  const g = vm.createContext({ console: { error() {}, log() {}, warn() {} }, Set, Map, Date, Math, JSON, Number, String, Array, Object, Promise, RegExp, Error, Intl, setTimeout });
  g.window = g; g.globalThis = g;
  MODS.forEach((f) => vm.runInContext(sources[f], g, { filename: f }));
  if (sansPeriodes) g.NexusPeriodes = undefined; // `delete` sur le bac à sable ne retire pas la propriété du global interne de vm
  return g;
}
const copie = (x) => JSON.parse(JSON.stringify(x));
const parCle = (c) => Object.fromEntries((c.sources || []).map((s) => [s.cle, s]));
const horsSources = (x) => JSON.parse(JSON.stringify(x, (k, v) => (k === 'sources' && Array.isArray(v) ? undefined : v)));

async function controles(sources) {
  const echecs = [], verifies = [];
  const verif = (c, m) => { verifies.push(m); if (!c) echecs.push(m); };
  const g = contexte(sources), C = g.NexusConseiller, K = g.NexusPeriodes;
  const cands = C.calculerCandidatsProduits(ventes(T1, T2), { dateDuJour: JOUR });
  const r4 = cands.filter((c) => c.rule_id === 'R4-RENFORT-A'), r3 = cands.filter((c) => c.rule_id === 'R3-HAUSSE'), r2 = cands.filter((c) => c.rule_id === 'R2-BAISSE');
  verif(r4.length > 0 && r3.length > 0 && r2.length > 0, 'jeu fictif : au moins une carte R4, R3 et R2');
  const toutes = cands.map((c) => c.sources || []).flat();
  verif(cands.every((c) => Array.isArray(c.sources)) && toutes.every((s) => Object.keys(s).sort().join() === CLES), 'chaque carte porte `sources`, huit clés exactement (schéma §1)');
  // 1. R4 : deux entrées, ni référentiel ni fraîcheur
  verif(r4.every((c) => c.sources.length === 2 && c.sources[0].cle === 'ventes_periode' && c.sources[0].date_donnee === T2[1] && c.sources[1].cle === 'produits_appel')
    && r4.every((c) => c.sources.every((s) => s.referentiel === null && s.fraicheur === null)), 'R4 : ventes_periode (fin de la période affichée) et produits_appel, référentiel null, fraîcheur null');
  // 2. R3/R2 : trois entrées, la période précédente connue
  const comp = r3.concat(r2);
  verif(comp.every((c) => c.sources.length === 3 && parCle(c).ventes_periode.date_donnee === T2[1] && parCle(c).ventes_periode_precedente.date_donnee === T1[1]),
    'R3/R2 : ventes_periode = fin de la période actuelle, ventes_periode_precedente = fin de la période précédente de la paire');
  verif(comp.every((c) => ['ventes_periode', 'ventes_periode_precedente'].every((k) => { const s = parCle(c)[k]; return s.source === 'products' && s.nature === 'determinante' && s.disponibilite === 'lue'
    && s.referentiel && s.referentiel.nom === 'FRAICHEUR_MAX_JOURS' && s.referentiel.jours === K.FRAICHEUR_MAX_JOURS && Object.keys(s.referentiel).sort().join() === 'jours,nom' && s.fraicheur === 'fraiche'; })),
    'R3/R2 : ventes déterminantes, référentiel { FRAICHEUR_MAX_JOURS, jours de la constante }, fraîcheur fraiche (verdict paireFraiche)');
  verif(cands.every((c) => { const a = parCle(c).produits_appel; return a && a.source === 'produits_appel' && a.nature === 'complementaire' && a.date_donnee === null && a.disponibilite === 'lue' && a.fraicheur === null && a.referentiel === null; }),
    'produits_appel : complémentaire, sans date de donnée, ni référentiel ni fraîcheur');
  verif(toutes.every((s) => s.date_lecture === null), 'moteur : date_lecture toujours null (le moteur ne lit pas la date)');
  // 3. Le référentiel est lu, pas recopié
  const gl = contexte(sources); const j0 = gl.NexusPeriodes.FRAICHEUR_MAX_JOURS; gl.NexusPeriodes.FRAICHEUR_MAX_JOURS = j0 + 9;
  const cl = gl.NexusConseiller.calculerCandidatsProduits(ventes(T1, T2), { dateDuJour: JOUR }).filter((c) => c.rule_id !== 'R4-RENFORT-A');
  verif(cl.length > 0 && cl.every((c) => parCle(c).ventes_periode.referentiel.jours === j0 + 9), 'référentiel lu sur la constante existante (la changer dans le contexte le change)');
  // 4. Jour de la station indéterminé : 'inconnue', jamais 'ancienne'
  const gi = contexte(sources); gi.NexusPeriodes.dateDuJourStation = () => null;
  const ci = gi.NexusConseiller.calculerCandidatsProduits(ventes(T1, T2), { fuseau: 'America/Martinique' }).filter((c) => c.rule_id !== 'R4-RENFORT-A');
  verif(ci.length > 0 && ci.every((c) => parCle(c).ventes_periode.fraicheur === 'inconnue' && parCle(c).ventes_periode_precedente.fraicheur === 'inconnue'), 'jour de la station indéterminé : fraîcheur inconnue, jamais ancienne');
  // 5. Normaliseur : copie des entrées ; repli sans entrées
  const norm = cands.map(C.normaliserProduit);
  verif(norm.every((p, i) => JSON.stringify(p.sources) === JSON.stringify(cands[i].sources) && p.sources !== cands[i].sources && p.sources.every((s, k) => s !== cands[i].sources[k])), 'normaliseur : mêmes entrées, recopiées (pas partagées)');
  const nu = Object.assign({}, r3[0]); delete nu.sources; const rp = C.normaliserProduit(nu);
  verif(rp.sources.length === 3 && parCle(rp).ventes_periode_precedente.date_donnee === null && ['ventes_periode', 'ventes_periode_precedente'].every((k) => parCle(rp)[k].fraicheur === 'inconnue'),
    'candidat sans entrées : mêmes entrées, période précédente sans date, fraîcheur inconnue (jamais inventée)');
  const gs = contexte(sources, true);
  verif(gs.NexusConseiller.normaliserProduit(nu).sources.every((s) => s.referentiel === null && s.fraicheur === null), 'module NexusPeriodes absent : référentiel null, fraîcheur null');
  // 6. Recopie de la date par le chargeur
  const D = g.NexusConseillerDonnees;
  const p1 = copie(cands); D.recopierDatesLectureProduits(p1, porter(ventes(T1, T2), { products: LU_PRODUCTS, produits_appel: LU_APPEL }));
  const e1 = p1.map((c) => c.sources).flat();
  verif(e1.filter((s) => s.source === 'products').every((s) => s.date_lecture === LU_PRODUCTS) && e1.filter((s) => s.source === 'produits_appel').every((s) => s.date_lecture === LU_APPEL && s.disponibilite === 'lue'),
    'recopie : products sur les ventes, produits_appel sur la liste d\'exclusion, chacune sa date');
  verif(JSON.stringify(horsSources(p1)) === JSON.stringify(horsSources(cands)), 'recopie : aucune autre clé de la carte ne change');
  const p2 = copie(cands); D.recopierDatesLectureProduits(p2, porter(ventes(T1, T2), { products: LU_PRODUCTS, produits_appel: null }));
  verif(p2.map((c) => c.sources).flat().filter((s) => s.source === 'produits_appel').every((s) => s.date_lecture === null && s.disponibilite === 'non_lue'), 'lecture de produits_appel en échec : date null, non_lue');
  const p3 = copie(cands); D.recopierDatesLectureProduits(p3, ventes(T1, T2)); D.recopierDatesLectureProduits(p3, []);
  verif(JSON.stringify(p3) === JSON.stringify(cands), 'sans dates portées (repli, autres pages) : rien ne change, date null');
  // 7. Câblage : le Cockpit seul appelle la recopie, juste après le moteur
  const cockpit = sources['NEXUS-Cockpit-v2.html'];
  const iMoteur = cockpit.indexOf('candidats = NexusConseiller.calculerCandidatsProduits(rowsBrut'), iRecopie = cockpit.indexOf('NexusConseillerDonnees.recopierDatesLectureProduits(candidats, rowsBrut)');
  const iNorm = cockpit.indexOf('candidats.map(NexusConseiller.normaliserProduit)');
  verif(iMoteur >= 0 && iRecopie > iMoteur && iNorm > iRecopie, 'Cockpit : recopie appelée après calculerCandidatsProduits et avant la normalisation');
  const autres = Object.keys(sources).filter((f) => /\.html$/.test(f) && f !== 'NEXUS-Cockpit-v2.html' && sources[f].indexOf('recopierDatesLectureProduits') >= 0);
  verif(autres.length === 0, 'aucune autre page n\'appelle la recopie (trouvées : ' + (autres.join(', ') || 'aucune') + ')');
  return { echecs, verifies };
}
function variante(base, remplacements) {
  const s = Object.assign({}, base);
  Object.keys(remplacements).forEach((f) => remplacements[f].forEach(([a, b]) => { if (s[f].indexOf(a) < 0) throw new Error('ancre absente dans ' + f + ' : ' + a); s[f] = s[f].split(a).join(b); }));
  return s;
}

(async () => {
  const sources = {}; MODS.forEach((f) => { sources[f] = lire(f); });
  fs.readdirSync(__dirname).filter((f) => /^NEXUS-.*\.html$/.test(f)).forEach((f) => { sources[f] = lire(f); });
  console.log('Incrément 3 : dépendances des cartes Produits');
  const R = await controles(sources);
  R.verifies.forEach((m) => ok(R.echecs.indexOf(m) < 0, m));

  console.log('Témoin : `sources` ne change aucune autre clé des cartes');
  const sansLignes = (t) => t.split('\n').filter((l) => !/^\s+sources: sourcesProduit\('R[234]-/.test(l)).join('\n');
  const temoin = Object.assign({}, sources, { 'nexus-conseiller.js': sansLignes(variante(sources, { 'nexus-conseiller.js': [[
    '      sources: Array.isArray(c.sources)\n        ? c.sources.map(s => Object.assign({}, s, { referentiel: s.referentiel ? Object.assign({}, s.referentiel) : null }))\n        : sourcesProduit(c.rule_id, c.periode_reference_fin, null, null),\n', '']] })['nexus-conseiller.js']) });
  for (const opts of [{ dateDuJour: JOUR }, { dateDuJour: '2027-03-01' }]) {
    const ga = contexte(sources), gt = contexte(temoin);
    const a = ga.NexusConseiller.calculerCandidatsProduits(ventes(T1, T2), opts), t = gt.NexusConseiller.calculerCandidatsProduits(ventes(T1, T2), opts);
    const an = copie(a.map(ga.NexusConseiller.normaliserProduit)), tn = copie(t.map(gt.NexusConseiller.normaliserProduit));
    ok(t.every((c) => !('sources' in c)) && tn.every((c) => !('sources' in c)) && an.every((c) => 'sources' in c), 'témoin bien neutralisé (aucune entrée `sources`, moteur et normaliseur) — jour ' + opts.dateDuJour);
    const ah = horsSources(copie(a)), anh = horsSources(an);
    let egal = true; try { assert.deepStrictEqual(ah, copie(t)); assert.deepStrictEqual(anh, tn); } catch (e) { egal = false; }
    ok(egal && JSON.stringify(ah) === JSON.stringify(copie(t)) && JSON.stringify(anh) === JSON.stringify(tn), 'sans `sources`, candidats et cartes normalisées identiques (deepStrictEqual et JSON) — jour ' + opts.dateDuJour);
  }

  console.log('Mutants : l\'épreuve doit rougir');
  const mutants = [
    ['période précédente = période actuelle', { 'nexus-conseiller.js': [['paire.actuelle.fin, paire.precedente.fin, fraicheurPaire())', 'paire.actuelle.fin, paire.actuelle.fin, fraicheurPaire())']] }],
    ['référentiel recopié', { 'nexus-conseiller.js': [["typeof K.FRAICHEUR_MAX_JOURS === 'number' ? K.FRAICHEUR_MAX_JOURS : null", "typeof K.FRAICHEUR_MAX_JOURS === 'number' ? 21 : null"]] }],
    ['jour inconnu jugé ancien', { 'nexus-conseiller.js': [["if (K.agePaireJours(paire, jour) === null) return 'inconnue';", "if (K.agePaireJours(paire, jour) === null) return 'ancienne';"]] }],
    ['R4 doté d\'un référentiel', { 'nexus-conseiller.js': [["const comparee = ruleId === 'R3-HAUSSE' || ruleId === 'R2-BAISSE';", 'const comparee = true;']] }],
    ['normaliseur sans recopie', { 'nexus-conseiller.js': [['      sources: Array.isArray(c.sources)\n', '      sources: false\n']] }],
    ['date des ventes non recopiée', { 'nexus-conseiller-donnees.js': [["if (s.source === 'products') s.date_lecture = typeof lus.products === 'string' ? lus.products : null;", "if (s.source === 'products') s.date_lecture = null;"]] }],
    ['échec de produits_appel tu', { 'nexus-conseiller-donnees.js': [["if (lus.produits_appel === null) s.disponibilite = 'non_lue';", '']] }],
    ['recopie non câblée sur le Cockpit', { 'NEXUS-Cockpit-v2.html': [['NexusConseillerDonnees.recopierDatesLectureProduits(candidats, rowsBrut);', 'void 0;']] }],
  ];
  for (const [nom, r] of mutants) {
    let echecs; try { echecs = (await controles(variante(sources, r))).echecs; } catch (e) { echecs = ['levée : ' + e.message]; }
    ok(echecs.length > 0, 'mutant « ' + nom + ' » : rouge (' + echecs.length + ' contrôle(s), dont « ' + echecs[0] + ' »)');
  }
  console.log(n + ' épreuves');
})().catch((e) => { console.error(e && e.message); process.exitCode = 1; });
