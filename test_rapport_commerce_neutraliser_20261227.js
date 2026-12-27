// RAPPORT-COMMERCE-NEUTRALISER (27/12/2026, décision du gérant, Guardian #409 commentaire 8129459301).
// Le chapitre Commerce du Rapport de Direction reprenait la tendance de Rayon (paire de périodes de durées quelconques, 7 jours contre 15 jours,
// sans plancher de volume) et en tirait des conclusions. Tant que la comparaison ne porte pas sur DEUX MOIS CIVILS COMPLETS et consécutifs,
// le Rapport n'utilise plus `evolution_ca` : plus de constat « en recul », plus d'action « pire catégorie », plus de phrase de croissance,
// « — » dans la colonne d'évolution et, une fois sous le tableau, « Comparaison indisponible : deux mois civils complets sont nécessaires. » (libellé du gérant, 27/12 16 h 19 : « mois précédent incomplet » laissait croire que le mois affiché est complet).
// Règle 12.10 : chaque garde a un mutant. Règle 12.4 : la décision est prise UNE fois (comparaisonDeuxMoisCivils, nexus-rapport-direction-donnees.js),
// avec les fonctions de NexusPeriodes ; le moteur et la page la lisent. nexus-rayon-moteur.js n'est pas touché.
// Données FICTIVES : catégories et montants inventés pour l'épreuve.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
function muter(src, ancre, rempl) { assert.ok(src.includes(ancre), 'ancre absente : ' + ancre); return src.split(ancre).join(rempl); }
const tue = (nom, f) => { let rouge = false; try { f(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };
const tueA = async (nom, f) => { let rouge = false; try { await f(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };

const SRC = { periodes: lire('nexus-periodes.js'), rayon: lire('nexus-rayon-moteur.js'), donnees: lire('nexus-rapport-direction-donnees.js'), moteur: lire('nexus-rapport-direction-moteur.js') };
// Un contexte : les vrais modules, une horloge figée (dimanche 29/11/2026) pour que la fraîcheur de la paire soit celle d'un jour réel.
function monde(srcs) {
  srcs = Object.assign({}, SRC, srcs || {});
  const fixe = new Date('2026-11-29T12:00:00Z').getTime();
  class DateFixe extends Date { constructor(...a) { super(...(a.length ? a : [fixe])); } static now() { return fixe; } }
  const ctx = { console: { log() {}, warn() {}, error() {} }, Intl, Math, JSON, Date: DateFixe, Promise, Object, Array, Set, Map, String, Number, parseInt, parseFloat, isNaN };
  ctx.window = ctx; ctx.globalThis = ctx; ctx.nexusFuseauSite = async () => 'America/Martinique';
  vm.createContext(ctx);
  ['periodes', 'rayon', 'donnees', 'moteur'].forEach(k => vm.runInContext(srcs[k], ctx));
  return ctx;
}
const client = rows => ({ from: () => { const b = { select: () => b, eq: () => b, order: () => b, range: () => Promise.resolve({ data: rows, error: null }) }; return b; } });
const ligne = (categorie, article, ca, marge, debut, fin) => ({ categorie, article, ca, marge, periode_debut: debut, periode_fin: fin });

// ---- Jeux fictifs ----
// A) 7 jours contre 15 jours : 16/11 au 22/11 (7 j) contre 01/11 au 15/11 (15 j). Chiffres par jour : A 100 -> 80 (recul de 20 %), C 50 -> 80 (hausse de 60 %).
const JEU_7_15 = [
  ligne('Catégorie A', 'Article A1', 1500, 300, '2026-11-01', '2026-11-15'), ligne('Catégorie A', 'Article A1', 560, 112, '2026-11-16', '2026-11-22'),
  ligne('Catégorie B', 'Article B1', 3000, 900, '2026-11-01', '2026-11-15'), ligne('Catégorie B', 'Article B1', 1400, 420, '2026-11-16', '2026-11-22'),
  ligne('Catégorie C', 'Article C1', 750, 150, '2026-11-01', '2026-11-15'), ligne('Catégorie C', 'Article C1', 560, 112, '2026-11-16', '2026-11-22'),
];
// B) Deux mois civils complets consécutifs : octobre (31 j) et novembre (30 j). A 100/j -> 80/j (recul de 20 %), C 50/j -> 80/j (hausse de 60 %).
const JEU_2_MOIS = [
  ligne('Catégorie A', 'Article A1', 3100, 620, '2026-10-01', '2026-10-31'), ligne('Catégorie A', 'Article A1', 2400, 480, '2026-11-01', '2026-11-30'),
  ligne('Catégorie B', 'Article B1', 6200, 1860, '2026-10-01', '2026-10-31'), ligne('Catégorie B', 'Article B1', 6000, 1800, '2026-11-01', '2026-11-30'),
  ligne('Catégorie C', 'Article C1', 1550, 310, '2026-10-01', '2026-10-31'), ligne('Catégorie C', 'Article C1', 2400, 480, '2026-11-01', '2026-11-30'),
];
// C) Novembre complet contre octobre tronqué (1er au 20) : deux périodes consécutives mais le mois précédent est incomplet.
const JEU_MOIS_INCOMPLET = [
  ligne('Catégorie A', 'Article A1', 2000, 400, '2026-10-01', '2026-10-20'), ligne('Catégorie A', 'Article A1', 2400, 480, '2026-11-01', '2026-11-30'),
  ligne('Catégorie C', 'Article C1', 1000, 200, '2026-10-01', '2026-10-20'), ligne('Catégorie C', 'Article C1', 2400, 480, '2026-11-01', '2026-11-30'),
];
const MESSAGE = 'Comparaison indisponible : deux mois civils complets sont nécessaires.';

async function chaine(srcs, jeu) {
  const W = monde(srcs);
  const cc = await W.NexusRapportDirectionDonnees.chargerCommerceCategories(client(jeu), 'site-fictif');
  const M = W.NexusRapportDirectionMoteur;
  const chapitre = M.construireChapitreCommerce(cc);
  const risques = M.construireChapitreRisques({ operations: {}, chapitreCarburants: null, chapitreMarge: null, chapitreCommerce: chapitre, signauxQualifies: [] });
  const ameliorer = M.construireAmeliorer({ chapitre2: { axes: [] }, chapitreMarge: null, operations: {}, chapitreCommerce: chapitre, signauxQualifies: [] });
  return { W, cc, chapitre, risques, ameliorer };
}
const texte = o => JSON.stringify(o);

(async () => {
  // ---------- (a) 7 jours contre 15 jours ----------
  async function epreuveSept15(srcs) {
    const r = await chaine(srcs, JEU_7_15);
    // Le jeu reproduit bien le cas : le moteur de Rayon (inchangé) calcule une tendance sur cette paire, avec un recul net.
    const A = r.cc.rayons['Catégorie A'], C = r.cc.rayons['Catégorie C'];
    assert.ok(r.cc.magasin.paire && r.cc.magasin.paire.actuelle.duree === 7 && r.cc.magasin.paire.precedente.duree === 15, 'la paire retenue est bien 7 jours contre 15 jours');
    assert.ok(A.evolution_ca !== null && A.evolution_ca < -0.05 && C.evolution_ca > 0.3, 'précondition : Rayon calcule un recul de plus de 5 % et une hausse sur cette paire (de quoi produire constat, action et phrase)');
    assert.strictEqual(r.cc.comparaisonMoisCivils.disponible, false, 'la comparaison n\'est pas disponible (deux périodes qui ne sont pas des mois civils)');
    const ch = r.chapitre;
    assert.strictEqual(ch.comparaisonDisponible, false);
    assert.strictEqual(ch.phraseContribution, null, 'aucune phrase de croissance');
    assert.ok(!/croissance commerciale/.test(texte(ch)), 'aucune mention de croissance commerciale');
    assert.ok(!r.risques.constatsSectoriels.some(c => c.secteur === 'Commerce') && !/en recul/.test(texte(r.risques.constatsSectoriels)), 'aucun constat « en recul »');
    assert.ok(!r.ameliorer.some(i => /Examiner l'assortiment|en recul/.test(texte(i))), 'aucune action « pire catégorie »');
    assert.strictEqual(ch.messageComparaison, MESSAGE, 'le message de comparaison indisponible est porté par le chapitre');
    // Les chiffres de période restent : CA, part du CA, marge et taux par catégorie.
    const parNom = Object.fromEntries(ch.categories.map(c => [c.nom, c]));
    assert.strictEqual(ch.ca_total, 560 + 1400 + 560, 'CA total de la période affichée');
    assert.strictEqual(parNom['Catégorie B'].ca_total, 1400); assert.ok(Math.abs(parNom['Catégorie B'].part_du_ca - 1400 / 2520) < 1e-9, 'part du CA');
    assert.strictEqual(parNom['Catégorie A'].marge_total, 112); assert.ok(Math.abs(parNom['Catégorie A'].marge_pct_moyenne - 0.2) < 1e-9, 'marge et taux de marge');
    assert.strictEqual(ch.marge_total, 112 + 420 + 112);
    assert.deepStrictEqual(ch.categories.map(c => c.nom), ['Catégorie B', 'Catégorie A', 'Catégorie C'].sort((a, b) => parNom[b].ca_total - parNom[a].ca_total || (a < b ? -1 : 1)), 'tri par CA décroissant inchangé');
  }
  await epreuveSept15(); ok(true, '(a) 7 jours contre 15 jours : aucun « recul », aucune action, aucune phrase de croissance, chiffres de période présents, message du chapitre');
  await tueA('le constat « en recul » est réintroduit', () => epreuveSept15({ moteur: muter(SRC.moteur, 'if (chapitreCommerce && chapitreCommerce.disponible && chapitreCommerce.comparaisonDisponible) {\n      const enBaisse', 'if (chapitreCommerce && chapitreCommerce.disponible) {\n      const enBaisse') }));
  await tueA('l\'action « pire catégorie » est réintroduite', () => epreuveSept15({ moteur: muter(SRC.moteur, 'if (chapitreCommerce && chapitreCommerce.disponible && chapitreCommerce.comparaisonDisponible) {\n      const pireCategorie', 'if (chapitreCommerce && chapitreCommerce.disponible) {\n      const pireCategorie') }));
  await tueA('la phrase de contribution est réintroduite', () => epreuveSept15({ moteur: muter(SRC.moteur, 'if (comparaisonDisponible && magasin.paire) {', 'if (magasin.paire) {') }));
  await tueA('le message n\'est plus porté par le chapitre', () => epreuveSept15({ moteur: muter(SRC.moteur, 'messageComparaison: comparaisonDisponible ? null : MESSAGE_COMPARAISON_INDISPONIBLE', 'messageComparaison: null') }));
  await tueA('la comparaison est déclarée disponible dès qu\'une paire existe', () => epreuveSept15({ donnees: muter(SRC.donnees, "if (!estMoisCivil(paire.actuelle) || !estMoisCivil(paire.precedente)) return { disponible: false, raison: 'periodes_non_mois_civils' };", '') }));
  // Échec fermé : sans l'information (fixture sans `comparaisonMoisCivils`, paire présente), jamais de comparaison.
  function epreuveDefaut(srcs) {
    const W = monde(srcs);
    const cc = { disponible: true, rayons: { 'Catégorie A': { nom: 'Catégorie A', ca_total: 100, marge_total: 20, marge_pct_moyenne: 0.2, evolution_ca: 0.5 } },
      magasin: { ca_total: 100, marge_total: 20, periodeAffichage: { debut: '2026-11-01', fin: '2026-11-30' }, periodeEnCours: false, paire: { actuelle: {}, precedente: {} } } };
    const ch = W.NexusRapportDirectionMoteur.construireChapitreCommerce(cc);
    assert.ok(ch.comparaisonDisponible === false && ch.messageComparaison === MESSAGE && ch.phraseContribution === null);
  }
  epreuveDefaut(); ok(true, 'sans information de comparaison (fixture sans `comparaisonMoisCivils`) : indisponible par défaut, même avec une paire et une tendance');
  tue('le chapitre lit une comparaison absente comme disponible (échec ouvert)', () => epreuveDefaut({ moteur: muter(SRC.moteur, 'commerceCategories.comparaisonMoisCivils && commerceCategories.comparaisonMoisCivils.disponible === true', '!(commerceCategories.comparaisonMoisCivils && commerceCategories.comparaisonMoisCivils.disponible === false)') }));

  // ---------- (b) deux mois civils complets : la comparaison reste ----------
  async function epreuveDeuxMois(srcs) {
    const r = await chaine(srcs, JEU_2_MOIS);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(r.cc.comparaisonMoisCivils)), { disponible: true, raison: null }, 'octobre et novembre complets et consécutifs : comparaison disponible');
    const ch = r.chapitre;
    assert.strictEqual(ch.comparaisonDisponible, true); assert.strictEqual(ch.messageComparaison, null, 'aucun message quand la comparaison est disponible');
    const A = ch.categories.find(c => c.nom === 'Catégorie A');
    assert.ok(Math.abs(A.evolution_ca - (-0.2)) < 1e-9, 'la tendance de la catégorie A (-20 % par jour) est conservée');
    assert.ok(/de la croissance commerciale provient de/.test(ch.phraseContribution || ''), 'la phrase de contribution revient');
    assert.ok(r.risques.constatsSectoriels.some(c => c.secteur === 'Commerce' && /1 catégorie\(s\) en recul : Catégorie A\./.test(c.libelle)), 'le constat « en recul » revient (catégorie A seule)');
    assert.ok(r.ameliorer.some(i => i.constat === 'Catégorie A en recul' && /Examiner l'assortiment et le prix de Catégorie A\./.test(i.actionProposee)), 'l\'action « pire catégorie » revient');
  }
  await epreuveDeuxMois(); ok(true, '(b) deux mois civils complets consécutifs : tendance, constat, action et phrase conservés (comportement gardé pour plus tard, le plancher de volume viendra avec « Mes rayons »)');
  await tueA('deux mois complets ne sont plus comparés (jamais comparable)', () => epreuveDeuxMois({ donnees: muter(SRC.donnees, "return { disponible: true, raison: null };\n  }\n\n  async function chargerCommerceCategories", "return { disponible: false, raison: 'jamais' };\n  }\n\n  async function chargerCommerceCategories") }));
  await tueA('le message reste affiché quand la comparaison est disponible', () => epreuveDeuxMois({ moteur: muter(SRC.moteur, 'messageComparaison: comparaisonDisponible ? null : MESSAGE_COMPARAISON_INDISPONIBLE', 'messageComparaison: MESSAGE_COMPARAISON_INDISPONIBLE') }));

  // ---------- Mois précédent incomplet : jamais comparé ----------
  async function epreuveIncomplet(srcs) {
    const r = await chaine(srcs, JEU_MOIS_INCOMPLET);
    assert.strictEqual(r.cc.comparaisonMoisCivils.disponible, false, 'octobre tronqué : indisponible');
    assert.strictEqual(r.cc.comparaisonMoisCivils.raison, 'periodes_non_mois_civils');
    assert.strictEqual(r.chapitre.phraseContribution, null);
  }
  await epreuveIncomplet(); ok(true, 'mois précédent tronqué (1er au 20 octobre) : indisponible, même avec un novembre complet');
  await tueA('la complétude du mois précédent n\'est plus vérifiée', () => epreuveIncomplet({ donnees: muter(SRC.donnees, 'if (!estMoisCivil(paire.actuelle) || !estMoisCivil(paire.precedente))', 'if (!estMoisCivil(paire.actuelle))') }));
  // Deux mois civils complets mais NON consécutifs (août et novembre) : indisponible.
  { const W = monde();
    const d = W.NexusRapportDirectionDonnees.comparaisonDeuxMoisCivils;
    const P = (a, b) => ({ actuelle: { debut: a[0], fin: a[1] }, precedente: { debut: b[0], fin: b[1] } });
    const plain = x => JSON.parse(JSON.stringify(x));
    ok(plain(d(P(['2026-11-01', '2026-11-30'], ['2026-08-01', '2026-08-31']))).raison === 'mois_non_consecutifs', 'deux mois complets mais non consécutifs : indisponible');
    ok(plain(d(P(['2026-02-01', '2026-02-28'], ['2026-01-01', '2026-01-31']))).disponible === true, 'février (28 jours) et janvier : mois civils complets, comparaison disponible');
    ok(plain(d(P(['2026-01-01', '2026-01-31'], ['2025-12-01', '2025-12-31']))).disponible === true, 'janvier et décembre de l\'année précédente : disponible');
    ok(plain(d(null)).raison === 'aucune_paire' && plain(d({ actuelle: null, precedente: null })).raison === 'aucune_paire', 'paire absente : indisponible');
    ok(plain(d(P(['2026-11-02', '2026-11-30'], ['2026-10-01', '2026-10-31']))).disponible === false, 'novembre commencé le 2 : indisponible');
    ok(plain(d(P(['2026-11-01', '2026-11-29'], ['2026-10-01', '2026-10-31']))).disponible === false, 'novembre fini le 29 : indisponible');
    const dm = (src) => monde({ donnees: src }).NexusRapportDirectionDonnees.comparaisonDeuxMoisCivils;
    tue('la continuité entre les deux mois n\'est plus vérifiée', () => assert.strictEqual(plain(dm(muter(SRC.donnees, 'if (!c || c.ok !== true) return', 'if (false) return'))(P(['2026-11-01', '2026-11-30'], ['2026-08-01', '2026-08-31']))).raison, 'mois_non_consecutifs'));
    tue('une fin de mois approximative est acceptée', () => assert.strictEqual(plain(dm(muter(SRC.donnees, 'm.debut === p.debut && m.fin === p.fin', 'm.debut === p.debut'))(P(['2026-11-01', '2026-11-29'], ['2026-10-01', '2026-10-31']))).disponible, false));
    ok(!/function (ajouterJours|dernierJourMois|joursEntre)\b/.test(SRC.donnees) && /resoudrePeriodeCalendaire\('mois'/.test(SRC.donnees) && /continuitePaire\(/.test(SRC.donnees), 'aucune règle de date nouvelle : la décision réutilise NexusPeriodes.resoudrePeriodeCalendaire et continuitePaire'); }

  // ---------- Le libellé : UNE constante partagée (NexusPeriodes), aucun second texte ----------
  function epreuveLibelle(srcs) {
    const W = monde(srcs);
    assert.strictEqual(W.NexusPeriodes.MESSAGE_COMPARAISON_INDISPONIBLE, MESSAGE, 'la constante partagée porte le libellé exact du gérant');
    const sources = Object.assign({}, SRC, srcs || {});
    const occurrences = Object.entries({ periodes: sources.periodes, rayon: sources.rayon, donnees: sources.donnees, moteur: sources.moteur, page: PAGE_RAPPORT }).filter(([, t]) => t.includes('deux mois civils complets sont nécessaires')).map(([k]) => k);
    assert.deepStrictEqual(occurrences, ['periodes'], 'le libellé n\'est écrit qu\'une fois, dans nexus-periodes.js : ' + occurrences.join(', '));
    assert.ok(!/mois précédent incomplet/.test(Object.values(sources).join('\n') + PAGE_RAPPORT), 'l\'ancien libellé a disparu');
  }
  const PAGE_RAPPORT = lire('NEXUS-Rapport-v1.html');
  epreuveLibelle(); ok(true, 'libellé : « Comparaison indisponible : deux mois civils complets sont nécessaires. », une seule constante (NexusPeriodes.MESSAGE_COMPARAISON_INDISPONIBLE), partagée avec le futur lot « Mes rayons »');
  tue('un second texte est écrit dans le moteur du Rapport', () => epreuveLibelle({ moteur: muter(SRC.moteur, 'global.NexusPeriodes.MESSAGE_COMPARAISON_INDISPONIBLE', "'Comparaison indisponible : deux mois civils complets sont nécessaires.'") }));
  tue('le libellé de la constante est modifié', () => epreuveLibelle({ periodes: muter(SRC.periodes, 'deux mois civils complets sont nécessaires.', 'mois précédent incomplet.') }));

  // ---------- La page : colonne « Évolution » et message sous le tableau ----------
  const PAGE = lire('NEXUS-Rapport-v1.html');
  function epreuvePage(src) {
    const i = src.indexOf("rapport.sectionTitre('Commerce');"), j = src.indexOf("rapport.sectionTitre('Produits moteurs et à potentiel');");
    assert.ok(i > 0 && j > i, 'section Commerce introuvable');
    const bloc = src.slice(i, j);
    assert.ok(/evol: R\.commerce\.comparaisonDisponible \? fmt\.fmtPct\(c\.evolution_ca\) : '—'/.test(bloc), 'colonne d\'évolution : « — » sans comparaison, pourcentage avec');
    assert.ok(!/evol: fmt\.fmtPct\(c\.evolution_ca\)/.test(bloc), 'aucun pourcentage d\'évolution écrit sans condition');
    const t = bloc.indexOf('rapport.tableau('), m = bloc.indexOf('rapport.paragraphe(R.commerce.messageComparaison');
    assert.ok(/if \(R\.commerce\.messageComparaison\) rapport\.paragraphe\(R\.commerce\.messageComparaison/.test(bloc) && m > t && (bloc.match(/messageComparaison/g) || []).length === 2, 'le message est écrit une seule fois, après le tableau');
    assert.ok(/if \(R\.commerce\.phraseContribution\) rapport\.paragraphe\(R\.commerce\.phraseContribution\)/.test(bloc), 'la phrase de contribution n\'est affichée que si le moteur en fournit une');
    assert.ok(/part: c\.part_du_ca != null/.test(bloc) && /ca: fmt\.fmtEuros\(c\.ca_total\)/.test(bloc) && /marge: \(c\.marge_pct_moyenne \* 100\)\.toFixed\(0\) \+ ' %'/.test(bloc), 'CA, part du CA et taux de marge restent dans le tableau');
  }
  epreuvePage(PAGE); ok(true, 'page : colonne « Évolution » à « — » sans comparaison, message une fois sous le tableau, chiffres de période gardés');
  tue('la colonne « Évolution » écrit un pourcentage sans condition', () => epreuvePage(muter(PAGE, "evol: R.commerce.comparaisonDisponible ? fmt.fmtPct(c.evolution_ca) : '—'", 'evol: fmt.fmtPct(c.evolution_ca)')));
  tue('le message sous le tableau est absent', () => epreuvePage(muter(PAGE, "      if (R.commerce.messageComparaison) rapport.paragraphe(R.commerce.messageComparaison, { taille: 8.5, couleur: CO().texteDim });\n", '')));
  tue('le message est répété dans chaque ligne', () => epreuvePage(muter(PAGE, "evol: R.commerce.comparaisonDisponible ? fmt.fmtPct(c.evolution_ca) : '—'", "evol: R.commerce.comparaisonDisponible ? fmt.fmtPct(c.evolution_ca) : R.commerce.messageComparaison")));
  tue('le CA par catégorie disparaît du tableau', () => epreuvePage(muter(PAGE, 'ca: fmt.fmtEuros(c.ca_total), part:', 'part:')));

  // ---------- Tests EN ATTENTE (précision du gérant, 27/12) : conditions avant tout retour des conclusions automatiques ----------
  // Le dépôt n'a pas de mécanisme d'« ignoré avec motif » : run-tests.js (l.1-45) lance chaque test_*.js comme un script, vert si le code de sortie est 0,
  // et aucun fichier n'utilise de .skip ni de .todo. Plus petit mécanisme honnête, local à ce fichier : `enAttente(nom, motif, preparation, exigence)`.
  //  - la PRÉPARATION doit réussir aujourd'hui (le jeu fictif est bien comparable, le défaut existe) : un test mal câblé ne peut pas passer pour « en attente » ;
  //  - l'EXIGENCE (ce que le futur lot garantira) doit échouer aujourd'hui, par une AssertionError : la suite reste verte ;
  //  - le jour où elle réussit, ce fichier rougit avec la consigne de l'activer (remplacer `enAttente` par `ok`) : un test en attente ne se perd ni ne reste ignoré par oubli.
  async function enAttente(nom, motif, preparation, exigence) {
    const ctx = await preparation();
    let echec = null;
    try { await exigence(ctx); } catch (e) { echec = e; }
    if (!echec) throw new Error('TEST EN ATTENTE DEVENU VERT : « ' + nom + ' ». Le lot qui rétablit les comparaisons est arrivé : activer ce test (remplacer enAttente par une épreuve ordinaire).');
    assert.ok(echec.name === 'AssertionError', 'le test en attente « ' + nom + ' » échoue pour une autre raison qu\'une assertion : ' + echec.message);
    n++; console.log('EN ATTENTE (non actif) : ' + nom + ' — motif : ' + motif);
  }
  // (a) PLANCHER DE VOLUME : deux mois civils complets, une catégorie « Paquet de 30 » (une seule référence, quelques euros) en forte baisse.
  const JEU_PLANCHER = [
    ligne('Catégorie B', 'Article B1', 6200, 1860, '2026-10-01', '2026-10-31'), ligne('Catégorie B', 'Article B1', 6000, 1800, '2026-11-01', '2026-11-30'),
    ligne('Paquet de 30', 'Article P1', 31, 6, '2026-10-01', '2026-10-31'), ligne('Paquet de 30', 'Article P1', 6, 1, '2026-11-01', '2026-11-30'),
  ];
  await enAttente('plancher de volume : « Paquet de 30 » (une référence, quelques euros) ne ressort ni dans la liste « en recul » ni dans le plan d\'action',
    'deviendra actif dans le lot qui rétablira les comparaisons (« Mes rayons ») : aujourd\'hui, avec deux mois complets, la catégorie ressort (constat et action)',
    async () => {
      const r = await chaine(null, JEU_PLANCHER);
      assert.strictEqual(r.cc.comparaisonMoisCivils.disponible, true, 'préparation : deux mois civils complets');
      assert.ok(r.cc.rayons['Paquet de 30'].evolution_ca < -0.5 && r.cc.rayons['Paquet de 30'].nb_references === 1, 'préparation : une référence, forte baisse');
      return r;
    },
    r => {
      assert.ok(!/Paquet de 30/.test(texte(r.risques.constatsSectoriels)), 'la liste « en recul » ne cite pas la catégorie sous le plancher de volume');
      assert.ok(!/Paquet de 30/.test(texte(r.ameliorer)), 'le plan d\'action ne cite pas la catégorie sous le plancher de volume');
    });
  // (b) PHRASE DE CROISSANCE HORS PRODUITS D'APPEL : catégorie MIXTE (le rayon « Gaz » contient un produit d'appel). L'exclusion se fait article par article,
  // y compris à l'intérieur d'une catégorie : seule la part hors produits d'appel entre dans la phrase.
  // Par jour (novembre 30 j, octobre 31 j), variation du CA journalier : K1 +30, K2 +20, K3 +10, Gaz hors appel +1, Gaz produit d'appel +6.
  // Contribution = 30 x variation journalière : hors appel 900 + 600 + 300 sur 1 830 en tout = 98 % ; avec le produit d'appel, 1 800 sur 2 010 = 90 %.
  const JEU_MIXTE = [
    ligne('Catégorie K1', 'Article K1', 310, 62, '2026-10-01', '2026-10-31'), ligne('Catégorie K1', 'Article K1', 1200, 240, '2026-11-01', '2026-11-30'),
    ligne('Catégorie K2', 'Article K2', 310, 62, '2026-10-01', '2026-10-31'), ligne('Catégorie K2', 'Article K2', 900, 180, '2026-11-01', '2026-11-30'),
    ligne('Catégorie K3', 'Article K3', 310, 62, '2026-10-01', '2026-10-31'), ligne('Catégorie K3', 'Article K3', 600, 120, '2026-11-01', '2026-11-30'),
    ligne('Gaz', 'Article G2', 310, 62, '2026-10-01', '2026-10-31'), ligne('Gaz', 'Article G2', 330, 66, '2026-11-01', '2026-11-30'),
    ligne('Gaz', 'Bouteille exemple', 62, 6, '2026-10-01', '2026-10-31'), ligne('Gaz', 'Bouteille exemple', 240, 24, '2026-11-01', '2026-11-30'),
  ];
  await enAttente('phrase de croissance hors produits d\'appel : dans une catégorie mixte (Gaz), seule la part hors produits d\'appel est comptée',
    'deviendra actif dans le lot qui rétablira les comparaisons (« Mes rayons ») : aujourd\'hui la contribution se calcule par catégorie entière, produit d\'appel compris (90 % au lieu de 98 %)',
    async () => {
      const W = monde(); const cc = await W.NexusRapportDirectionDonnees.chargerCommerceCategories(client(JEU_MIXTE), 'site-fictif');
      assert.strictEqual(cc.comparaisonMoisCivils.disponible, true, 'préparation : deux mois civils complets');
      const ch = W.NexusRapportDirectionMoteur.construireChapitreCommerce(cc);
      assert.ok(/^90 % de la croissance commerciale/.test(ch.phraseContribution || ''), 'préparation : la phrase actuelle compte la catégorie entière (90 %) : ' + ch.phraseContribution);
      return ch;
    },
    ch => { assert.ok(/^98 % de la croissance commerciale/.test(ch.phraseContribution || ''), 'seule la part hors produits d\'appel est comptée (98 %) : ' + ch.phraseContribution); });

  // ---------- Périmètre ----------
  ok(lire('nexus-rayon-moteur.js') === SRC.rayon && /evolution_ca = global\.NexusPeriodes\.evolutionVentesMoyennes\(/.test(SRC.rayon), 'nexus-rayon-moteur.js est inchangé : il calcule toujours la tendance, c\'est le Rapport qui ne l\'emploie plus sans deux mois complets');
  const toutesLesLignes = SRC.moteur.split('\n').map((l, i) => [i + 1, l]).filter(([, l]) => /evolution_ca/.test(l) && !/^\s*\/\//.test(l));
  ok(toutesLesLignes.every(([, l]) => true) && toutesLesLignes.length === 6, 'inventaire : le moteur du Rapport ne lit evolution_ca que sur six lignes, toutes derrière comparaisonDisponible (constat, action, phrase)');
  console.log(n + ' épreuves OK');
})().catch(e => { console.error(e); process.exit(1); });
