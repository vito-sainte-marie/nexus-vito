// Lot moteur de dépendances, INCRÉMENT 1 (fiche #613, arbitrage A2 de Guardian 7735297779, GO 7735971418, request-44) : la date de LECTURE de chaque source.
// Ce que l'épreuve couvre :
//   - chaque chargeur du plan Cockpit (products, produits_appel, v_caisse_ecart_a_traiter, nexus_stock_lire_etat, rappels, dates_courtes_prevention_pertes,
//     dates_courtes_tournees) pose `dates_lecture` = { <source>: ISO } prise à la FIN RÉELLE de la lecture : l'horloge du banc avance d'une seconde à chaque réponse,
//     la date attendue est celle de la réponse de CETTE source (ni l'heure d'appel, ni l'heure de fin du chargeur) ; une seule valeur par source et par chargement ;
//   - une lecture en échec donne null (jamais une date inventée) ; la lecture partagée de `products` et la réponse mémorisée 15 s du Stock Engine gardent la date
//     de LEUR lecture ; au-delà de 15 s, nouvelle lecture, nouvelle date ;
//   - la propriété est NON ÉNUMÉRABLE et gelée : Object.keys, JSON, for..in, la décomposition `...` et assert.deepStrictEqual ne la voient pas ;
//   - témoin : les mêmes chargeurs, la pose neutralisée, rendent des résultats identiques (JSON et deepStrictEqual), sous deux horloges : la date n'influence ni le
//     classement, ni les montants, ni les libellés de ce que lisent Cockpit, Brief, Pulse et Tempo ;
//   - aucun fichier servi, hors les trois chargeurs, ne lit `date_lecture` ou `dates_lecture` : aucun rendu ne peut en dépendre ;
//   - quatre mutants (propriété énumérable, date posée sur la carte hors de `sources`, date du moteur prise AVANT la lecture, date des rappels prise APRÈS le jour de station) doivent faire rougir l'épreuve ;
//     deux de plus depuis l'incrément 3 (valeur non nulle dans `sourcesProduit`, lecture de `rowsBrut.dates_lecture` dans `calculerCandidatsProduits`).
// Ce qu'elle ne couvre pas : le rendu réel des pages (aucun navigateur), une vraie base (client simulé), les lecteurs hors du plan Cockpit (Radar, Stock, Paye…),
// la latence réelle du réseau. Aucune épreuve ne fige un ?v=.
// RETOUCHE DÉCLARÉE (incrément 2, request-47, GO explicite de Guardian 7740847084) : depuis l'incrément 2, la carte rupture porte des entrées `sources`
// (schéma de la fiche #613 §1) dont la clé `date_lecture` recopie la date de lecture du Stock Engine (arbitrage A2). `date_lecture` est donc autorisée
// UNIQUEMENT à l'intérieur de `sources` : l'invisibilité, le témoin et les deux horloges portent sur la sortie SANS `sources` (comparaisons inchangées par
// ailleurs) ; dans `nexus-conseiller.js`, seule la clé `date_lecture: null` de la fabrique des entrées est admise. Toute apparition de `date_lecture` hors
// de `sources` ou hors des chargeurs fait toujours rougir : quatrième mutant (la date posée sur la carte, hors de `sources`).
// RETOUCHE DÉCLARÉE (incrément 3, option A de Guardian 7743970198, GO limité à cette retouche) : l'exception de `nexus-conseiller.js` s'étend au SEUL
// constructeur `sourcesProduit` (entrées `sources` des cartes Produits) et SEULEMENT pour le littéral `date_lecture: null`. Le moteur ne lit toujours pas
// la date : c'est le chargeur (`recopierDatesLectureProduits`, dans nexus-conseiller-donnees.js) qui la recopie. Deux mutants doivent rougir : une valeur
// non nulle dans `sourcesProduit`, une lecture de `rowsBrut.dates_lecture` dans `calculerCandidatsProduits`.
// RETOUCHE DÉCLARÉE (incréments 4 et 5, GO de Guardian 7746653120 et 7746772201, texte et liste des fabriques seulement) : l'exception couvre QUATRE fabriques,
// `sourcesRuptureReelle`, `sourcesProduit`, `sourcesCaisse` et `sourcesRappel`, chacune pour le seul littéral `date_lecture: null`. Pour chacune, deux mutants
// doivent rougir : une valeur non nulle dans la fabrique, une lecture de `dates_lecture` dans la fonction qui l'appelle.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const outil = require('./outils/fixtures/moteur-dependances-identite-20261215.js');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }

const SITE = 'site-fictif', AUJ = '2026-12-14';
const SCRIPTS = outil.FICHIERS.concat(['nexus-conseiller-donnees.js', 'nexus-conseiller-stock-v3.js', 'nexus-stock-moteur.js']);
// Sortie SANS `sources` (retouche de l'incrément 2) : les entrées `sources` sont retirées, le reste est comparé tel quel.
const horsSources = (x) => JSON.parse(JSON.stringify(x, (k, v) => (k === 'sources' && Array.isArray(v) ? undefined : v)));
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const etat = (id, qte, k) => ({ produit_id: id, designation: 'Article ' + id, categorie: 'Rayon ' + (id % 3), actif: true, stock_reference_nature: 'reel', stock_reference: qte, stock_reel_observe: qte,
  stock_reel_observe_le: new Date(Date.UTC(2026, 11, 14 - k, 10)).toISOString(), stock_reference_le: new Date(Date.UTC(2026, 11, 14 - k, 10)).toISOString(), stock_reel_source: 'inventaire' });

// Client simulé : chaque réponse arrive dans une tâche de minuterie et fait avancer l'horloge d'une seconde ; le journal note [source, instant de la réponse].
function monClient(horloge, panne) {
  const journal = [];
  const donnees = {
    products: [{ categorie: 'Rayon A', article: 'Article 1', ca: 10, marge: 3, quantite: 2, periode_debut: '2026-12-01', periode_fin: '2026-12-13' },
      { categorie: 'Rayon B', article: 'Article 2', ca: 20, marge: 5, quantite: 4, periode_debut: '2026-12-01', periode_fin: '2026-12-13' }],
    produits_appel: [{ article: 'Article 2' }],
    v_caisse_ecart_a_traiter: [],
    rappels: [{ id: 'r1', texte: 'Appeler le fournisseur', date_echeance: '2026-12-01', fait: false, site: SITE }, { id: 'r2', texte: 'Fait ce matin', date_echeance: '2026-12-14', fait: true, fait_le: '2026-12-14', site: SITE }],
    dates_courtes_tournees: [],
  };
  const rpcs = { nexus_stock_lire_etat: [etat(1, 0, 2), etat(2, 0, 30), etat(3, 4, 1)], dates_courtes_prevention_pertes: [] };
  function constructeur(nom, source) {
    const q = { plage: null }, b = {};
    ['select', 'eq', 'neq', 'not', 'order', 'or', 'limit', 'gte', 'lte', 'is', 'in'].forEach((m) => { b[m] = () => b; });
    b.range = (a, z) => { q.plage = [a, z]; return b; };
    b.then = (res, rej) => new Promise((r) => setTimeout(() => {
      horloge.ms += 1000; journal.push([nom, new Date(horloge.ms).toISOString()]);
      if (panne && panne.indexOf(nom) >= 0) return r({ data: null, error: { message: 'panne simulée' } });
      let data = source.slice(); if (q.plage) data = data.slice(q.plage[0], q.plage[1] + 1);
      r({ data, error: null });
    }, 0)).then(res, rej);
    return b;
  }
  return { journal, client: { from: (nom) => { if (!(nom in donnees)) throw new Error('table non prévue : ' + nom); return constructeur(nom, donnees[nom]); },
    rpc: (nom) => { if (!(nom in rpcs)) throw new Error('rpc non prévue : ' + nom); return constructeur(nom, rpcs[nom]); } } };
}

function charger(sources, horloge, panne) {
  const D = outil.dateHorloge(horloge);
  const g = vm.createContext({ console: { error() {}, log() {}, warn() {} }, Date: D, Math, JSON, Number, String, Array, Object, Set, Map, RegExp, Intl, Error, Promise, setTimeout });
  g.window = g; g.globalThis = g; g.nexusRequireAuth = true;
  const { client, journal } = monClient(horloge, panne);
  g.nexusClient = client;
  SCRIPTS.forEach((f) => vm.runInContext(sources[f], g, { filename: f }));
  g.nexusAujourdhuiStation = () => new Promise((r) => setTimeout(() => { horloge.ms += 1000; r(AUJ); }, 0)); // le jour de station fait aussi avancer l'horloge
  return { g, client, journal, D: g.NexusConseillerDonnees, DC: g.NexusDatesCourtesDonnees };
}
const derniere = (journal, nom) => { const l = journal.filter((e) => e[0] === nom); return l.length ? l[l.length - 1][1] : undefined; };
const lectures = (journal, nom) => journal.filter((e) => e[0] === nom).length;
const T0 = Date.UTC(2026, 11, 14, 6, 0, 0);

async function chargerTout(sources, t0, panne) {
  const h = { ms: t0 };
  const c = charger(sources, h, panne);
  const o = {};
  o.lignes = await c.D.chargerProduitsLignes(c.client, SITE);
  o.brut = await c.D.chargerProduitsBrut(c.client, SITE);
  o.caisse = await c.D.chargerCandidatsCaisse(c.client, SITE);
  o.rupture = panne ? null : await c.D.chargerCandidatsRuptureReelle(c.client, SITE, { attenteMs: 0 });
  o.rappels = await c.D.chargerCandidatsRappels(c.client, SITE, { avecTraitesDuJour: true });
  o.dc = await c.DC.chargerAlertesDatesCourtes(c.client, SITE);
  return { o, c, h };
}

// Les contrôles rendent la liste de leurs échecs (au lieu de lever) pour que les mutants puissent être jugés par les MÊMES contrôles.
async function controles(sources) {
  const echecs = [], verifies = [];
  const verif = (c, m) => { verifies.push(m); if (!c) echecs.push(m); };
  const { o, c } = await chargerTout(sources, T0);
  const j = c.journal;
  const cles = (x) => x && x.dates_lecture ? Object.keys(x.dates_lecture).sort().join(',') : '(aucune)';
  // 1. Une date par source, celle de la réponse de CETTE source
  verif(cles(o.lignes) === 'products,produits_appel' && cles(o.lignes.sansAppel) === 'products,produits_appel', 'products : clés products et produits_appel, sur le conteneur et sur sansAppel');
  verif(o.lignes.dates_lecture.products === j.filter((e) => e[0] === 'products')[0][1], 'products : date = instant de la réponse de products (1re lecture)');
  verif(o.lignes.dates_lecture.produits_appel === j.filter((e) => e[0] === 'produits_appel')[0][1], 'produits_appel : date = instant de la réponse de produits_appel');
  verif(o.lignes.dates_lecture.products !== o.lignes.dates_lecture.produits_appel, 'deux sources lues en parallèle gardent chacune sa date');
  verif(o.brut.dates_lecture && o.brut.dates_lecture.products === j.filter((e) => e[0] === 'products')[1][1], 'chargerProduitsBrut : la date de SA lecture (2e lecture de products), pas celle de la précédente');
  verif(cles(o.caisse) === 'v_caisse_ecart_a_traiter' && o.caisse.dates_lecture.v_caisse_ecart_a_traiter === derniere(j, 'v_caisse_ecart_a_traiter'), 'caisse : une clé, date = réponse de v_caisse_ecart_a_traiter');
  verif(cles(o.rupture) === 'nexus_stock_lire_etat' && o.rupture.dates_lecture.nexus_stock_lire_etat === derniere(j, 'nexus_stock_lire_etat'), 'rupture réelle : date = réponse de nexus_stock_lire_etat (fin réelle de la lecture du moteur)');
  verif(cles(o.rappels) === 'rappels' && o.rappels.dates_lecture.rappels === derniere(j, 'rappels'), 'rappels : date = réponse de rappels, pas l\'heure de fin du chargeur (le jour de station a encore avancé l\'horloge)');
  verif(Array.isArray(o.rappels.traites) && o.rappels.traites.length === 1, 'rappels avecTraitesDuJour : `.traites` est conservé');
  verif(cles(o.dc) === 'dates_courtes_prevention_pertes,dates_courtes_tournees' && o.dc.dates_lecture.dates_courtes_prevention_pertes === derniere(j, 'dates_courtes_prevention_pertes')
    && o.dc.dates_lecture.dates_courtes_tournees === derniere(j, 'dates_courtes_tournees'), 'dates courtes : deux clés, chacune à la réponse de sa source');
  const toutes = [o.lignes, o.caisse, o.rupture, o.rappels, o.dc].map((x) => Object.values(x.dates_lecture)).flat();
  verif(toutes.every((v) => ISO.test(v)), 'toutes les dates sont des horodatages ISO (UTC, millisecondes)');
  // 2. Invisibilité
  const invisible = (x) => !Object.keys(x).includes('dates_lecture') && !JSON.stringify(horsSources(x)).includes('lecture') && !Object.prototype.propertyIsEnumerable.call(x, 'dates_lecture')
    && !('dates_lecture' in Object.assign({}, x)) && (() => { for (const k in x) if (k === 'dates_lecture') return false; return true; })() && Object.isFrozen(x.dates_lecture);
  verif([o.lignes, o.lignes.sansAppel, o.brut, o.caisse, o.rupture, o.rappels, o.dc].every(invisible), 'non énumérable et gelée : Object.keys, JSON, for..in, Object.assign/décomposition ne la voient pas');
  verif(Array.isArray(o.rupture) && !('date_lecture' in Object.assign({}, await c.g.NexusStock.chargerEtat(SITE))) && JSON.stringify(await c.g.NexusStock.chargerEtat(SITE)).indexOf('date_lecture') < 0, 'Stock Engine : `date_lecture` absente de JSON et des copies');
  // 3. Pannes : null, jamais une date inventée
  const P = await chargerTout(sources, T0, ['products', 'produits_appel', 'v_caisse_ecart_a_traiter', 'rappels', 'dates_courtes_tournees']);
  verif(P.o.lignes.dates_lecture.products === null && P.o.lignes.dates_lecture.produits_appel === null && P.o.lignes.sansAppel.dates_lecture.products === null, 'panne de products et produits_appel : null');
  verif(P.o.caisse.dates_lecture.v_caisse_ecart_a_traiter === null && P.o.rappels.dates_lecture.rappels === null, 'panne de caisse et de rappels : null');
  verif(P.o.dc.dates_lecture.dates_courtes_tournees === null && ISO.test(P.o.dc.dates_lecture.dates_courtes_prevention_pertes) && P.o.dc.incomplet === true, 'dates courtes, tournées en panne : null pour elles, date pour la RPC lue');
  // 4. Lectures mémorisées : la date de LEUR lecture
  {
    const h = { ms: T0 }, k = charger(sources, h);
    const a = await k.D.chargerProduitsLignes(k.client, SITE, { partage: true }); const b = await k.D.chargerProduitsLignes(k.client, SITE, { partage: true });
    verif(lectures(k.journal, 'products') === 1 && a.dates_lecture.products === b.dates_lecture.products && a.dates_lecture.products === derniere(k.journal, 'products')
      && b.dates_lecture.produits_appel !== a.dates_lecture.produits_appel, 'lecture partagée de products : une lecture, une date, reprise telle quelle ; produits_appel relu a sa propre date');
    const r1 = await k.D.chargerCandidatsRuptureReelle(k.client, SITE, { attenteMs: 0 }); h.ms += 5000;
    const r2 = await k.D.chargerCandidatsRuptureReelle(k.client, SITE, { attenteMs: 0 });
    verif(lectures(k.journal, 'nexus_stock_lire_etat') === 1 && r1.dates_lecture.nexus_stock_lire_etat === r2.dates_lecture.nexus_stock_lire_etat, 'Stock Engine mémorisé (< 15 s) : une lecture, la même date');
    h.ms += 20000; const r3 = await k.D.chargerCandidatsRuptureReelle(k.client, SITE, { attenteMs: 0 });
    verif(lectures(k.journal, 'nexus_stock_lire_etat') === 2 && r3.dates_lecture.nexus_stock_lire_etat === derniere(k.journal, 'nexus_stock_lire_etat') && r3.dates_lecture.nexus_stock_lire_etat !== r1.dates_lecture.nexus_stock_lire_etat, 'au-delà de 15 s : nouvelle lecture, nouvelle date');
  }
  return { echecs, verifies };
}

// Témoin : la pose neutralisée dans les trois chargeurs (la propriété n'existe plus).
const NEUTRE = { 'nexus-conseiller-donnees.js': [["Object.defineProperty(cible, 'dates_lecture', ", '((c) => c)(cible, ']], 'nexus-dates-courtes-donnees.js': [["Object.defineProperty(alertes, 'dates_lecture', ", '((c) => c)(alertes, ']],
  'nexus-stock-moteur.js': [["Object.defineProperty(rows,'date_lecture',", '((c)=>c)(rows,'], ["Object.defineProperty(out,'date_lecture',", '((c)=>c)(out,']] };
function variante(base, remplacements) {
  const s = Object.assign({}, base);
  Object.keys(remplacements).forEach((f) => remplacements[f].forEach(([a, b]) => { if (s[f].indexOf(a) < 0) throw new Error('ancre absente dans ' + f + ' : ' + a); s[f] = s[f].split(a).join(b); }));
  return s;
}
// Les résultats viennent d'un contexte vm : assert.deepStrictEqual refuse deux royaumes différents (prototypes distincts). On les rapatrie donc en recopiant
// leurs propriétés PROPRES ÉNUMÉRABLES (exactement ce que deepStrictEqual compare ; une propriété non énumérable n'est pas recopiée, comme elle n'est pas comparée).
const rapatrier = (x) => { if (x === null || typeof x !== 'object') return x; if (Object.prototype.toString.call(x) === '[object Date]') return new Date(x.getTime());
  if (Object.prototype.toString.call(x) === '[object Set]') return new Set([...x].map(rapatrier)); const c = Array.isArray(x) ? [] : {}; Object.keys(x).forEach((k) => { if (k === 'sources' && Array.isArray(x[k])) return; c[k] = rapatrier(x[k]); }); return c; }; // sortie SANS `sources`
const resume = (o) => rapatrier({ lignes: o.lignes, brut: o.brut, caisse: o.caisse, rupture: o.rupture, rappels: o.rappels, traites: o.rappels.traites, dc: o.dc, incomplet: o.dc.incomplet });

// Règle de lecture : hors des trois chargeurs, aucun fichier servi ne nomme `date_lecture`/`dates_lecture`. Dans `nexus-conseiller.js`, seul le littéral
// `date_lecture: null` des deux fabriques d'entrées `sources` est neutralisé (une occurrence chacune, dans le corps de la fonction) ; toute autre mention compte.
const CHARGEURS = ['nexus-conseiller-donnees.js', 'nexus-dates-courtes-donnees.js', 'nexus-stock-moteur.js'];
function neutraliser(t, fonction, litteral) {
  const i = t.indexOf('function ' + fonction + '('); if (i < 0) return t; const fin = t.indexOf('\n  }\n', i); const corps = t.slice(i, fin);
  return t.slice(0, i) + corps.replace(litteral, 'X') + t.slice(fin);
}
const fabriques = (t) => neutraliser(neutraliser(neutraliser(neutraliser(t, 'sourcesRuptureReelle', 'date_lecture: null, disponibilite:'), 'sourcesProduit', 'date_lecture: null'), 'sourcesCaisse', 'date_lecture: null'), 'sourcesRappel', 'date_lecture: null');
function lecteursDeLaDate(fichiers, texte) { return fichiers.filter((f) => /dates?_lecture/.test(f === 'nexus-conseiller.js' ? fabriques(texte(f)) : texte(f))).sort(); }

(async () => {
  const sources = {}; SCRIPTS.forEach((f) => { sources[f] = lire(f); });
  console.log('Incrément 1 : date de lecture par source');
  const R = await controles(sources);
  R.verifies.forEach((m) => ok(R.echecs.indexOf(m) < 0, m));

  console.log('Témoin : la date ne change rien à ce que les pages lisent');
  const temoin = variante(sources, NEUTRE);
  for (const t of [T0, Date.UTC(2031, 6, 1, 23, 59, 59)]) {
    const brutAvec = (await chargerTout(sources, t)).o, brutSans = (await chargerTout(temoin, t)).o;
    const avec = resume(brutAvec), sans = resume(brutSans);
    ok(['lignes', 'brut', 'caisse', 'rupture', 'rappels', 'dc'].every((k) => brutSans[k].dates_lecture === undefined && brutAvec[k].dates_lecture !== undefined), 'témoin bien neutralisé (aucune date posée) — horloge ' + new Date(t).toISOString());
    let egal = true; try { assert.deepStrictEqual(avec, sans); } catch (e) { egal = false; }
    ok(egal && JSON.stringify(avec) === JSON.stringify(sans), 'mêmes résultats avec et sans la date (deepStrictEqual et JSON) — horloge ' + new Date(t).toISOString());
  }
  const a = resume((await chargerTout(sources, T0)).o), b = resume((await chargerTout(sources, Date.UTC(2031, 6, 1, 23, 59, 59))).o);
  ok(JSON.stringify(a) === JSON.stringify(b), 'deux horloges distantes de quatre ans : résultats sérialisés identiques');

  console.log('Aucun lecteur de la date hors des chargeurs');
  const servis = fs.readdirSync(__dirname).filter((f) => /\.(js|html)$/.test(f) && !/^test_/.test(f) && f !== 'run-tests.js');
  const lecteurs = lecteursDeLaDate(servis, (f) => lire(f));
  ok(JSON.stringify(lecteurs) === JSON.stringify(CHARGEURS), 'seuls les trois chargeurs nomment `date_lecture`/`dates_lecture`, hors le littéral `date_lecture: null` des quatre fabriques `sourcesRuptureReelle`, `sourcesProduit`, `sourcesCaisse` et `sourcesRappel` (trouvés : ' + lecteurs.join(', ') + ')');
  {
    // Les deux mutants de l'incrément 3 jugés par la MÊME règle de lecture, sur le texte muté de nexus-conseiller.js (les autres fichiers lus sur le disque).
    const mutantsLecture = [
      ['valeur non nulle dans `sourcesProduit`', [["source, nature, date_donnee: jour, date_lecture: null, disponibilite: 'lue',", "source, nature, date_donnee: jour, date_lecture: '2026-12-14T06:00:00.000Z', disponibilite: 'lue',"]]],
      ['lecture de `rowsBrut.dates_lecture` dans `calculerCandidatsProduits`', [["    if (!periodeAffichage) return [];\n    // Incrément 3 du lot moteur", "    if (!periodeAffichage) return [];\n    const lus = rowsBrut.dates_lecture;\n    // Incrément 3 du lot moteur"]]],
      ['valeur non nulle dans `sourcesCaisse`', [["      date_lecture: null, disponibilite: 'lue', fraicheur: null, referentiel: null }];", "      date_lecture: '2026-12-14T06:00:00.000Z', disponibilite: 'lue', fraicheur: null, referentiel: null }];"]]],
      ['lecture de `dates_lecture` dans `normaliserCaissePersonne`', [["  function normaliserCaissePersonne(c) {\n", "  function normaliserCaissePersonne(c) {\n    const lus = c.dates_lecture;\n"]]],
      ['valeur non nulle dans `sourcesRappel`', [["source: 'rappels', nature: 'determinante', date_donnee: null,\n      date_lecture: null,", "source: 'rappels', nature: 'determinante', date_donnee: null,\n      date_lecture: '2026-12-14T06:00:00.000Z',"]]],
      ['lecture de `dates_lecture` dans `normaliserRappel`', [["  function normaliserRappel(r, aujourdhui) {\n", "  function normaliserRappel(r, aujourdhui) {\n    const lus = r.dates_lecture;\n"]]],
    ];
    for (const [nom, r] of mutantsLecture) {
      const mute = variante({ 'nexus-conseiller.js': lire('nexus-conseiller.js') }, { 'nexus-conseiller.js': r })['nexus-conseiller.js'];
      const l = lecteursDeLaDate(servis, (f) => (f === 'nexus-conseiller.js' ? mute : lire(f)));
      ok(JSON.stringify(l) !== JSON.stringify(CHARGEURS) && l.indexOf('nexus-conseiller.js') >= 0, 'mutant « ' + nom + ' » : rouge (nexus-conseiller.js compté parmi les lecteurs : ' + l.join(', ') + ')');
    }
  }

  console.log('Mutants : l\'épreuve doit rougir');
  const mutants = [
    ['propriété énumérable', { 'nexus-conseiller-donnees.js': [["value: Object.freeze(Object.assign({}, dates)), enumerable: false", "value: Object.freeze(Object.assign({}, dates)), enumerable: true"]] }],
    ['date du moteur prise AVANT la lecture', { 'nexus-stock-moteur.js': [["const lu=new Date().toISOString();", 'const lu=lu0;'], ["const {data,error}=await nexusClient.rpc(", 'const lu0=new Date().toISOString(); const {data,error}=await nexusClient.rpc(']] }],
    ['date posée sur la carte, hors de `sources`', { 'nexus-conseiller-donnees.js': [['      s.date_lecture = porteur.date_lecture;\n', '      s.date_lecture = porteur.date_lecture; c.date_lecture = porteur.date_lecture;\n']] }],
    ['date des rappels prise APRÈS le jour de station', { 'nexus-conseiller-donnees.js': [["const dates = { rappels: error ? null : horodaterLecture() };", 'let dates = { rappels: null };'], ["if (!jour) console.error('Rappels", "if (!error) dates = { rappels: horodaterLecture() }; if (!jour) console.error('Rappels"]] }],
  ];
  for (const [nom, r] of mutants) {
    let echecs; try { echecs = (await controles(variante(sources, r))).echecs; } catch (e) { echecs = ['levée : ' + e.message]; }
    ok(echecs.length > 0, 'mutant « ' + nom + ' » : rouge (' + echecs.length + ' contrôle(s), dont « ' + echecs[0] + ' »)');
  }
  console.log(n + ' assertions, toutes vertes');
})().catch((e) => { console.error(e); process.exitCode = 1; });
