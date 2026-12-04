// Lot A0 du Brief v4 « marge du Brief sur le résultat officiel » (#392 / #409, GO Guardian 7396956761). Test seulement : aucune migration.
// Le taux de marge de la station vient d'UNE source partagée (NexusMargeOfficielle, résultat officiel `@station`), lue pareil par le
// Brief, l'Accueil, la boussole et l'Indice Marge du Radar. Aucun repli sur `products`. Vrais modules, données fictives, aucun réseau.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const lireDisque = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
let echecs = 0, ok = 0;
const t = (nom, fn) => Promise.resolve().then(fn).then(() => { ok++; console.log('  ok   ' + nom); }, e => { echecs++; process.exitCode = 1; console.log('  FAIL ' + nom + '\n       ' + e.message); });

const ligne = (indicateur, etat, valeur) => ({ indicateur, dimension: '@station', etat, valeur, unite: null, constat: null });
const lot = lignes => ({ lot_id: 'x', generation: 1, periode_close: false, publie_le: '2026-12-03T15:00:00Z', somme_controle: 'x', lignes });
const complet = (etat, jc, jm, taux) => lot([
  ligne('marge_estimee_pmp', etat, 160), ligne('ca_commercial_ht', etat, 350), ligne('taux_marge', etat, taux === undefined ? 45.71 : taux),
  ligne('jours_couverts', 'mesure', jc), ligne('jours_du_mois', 'mesure', jm), ligne('chevauchements_imports', 'mesure', 0),
  ligne('lignes_a_qualifier', etat, 0), ligne('lignes_sans_marge', 'mesure', 0)]);
const vide = lot([ligne('marge_estimee_pmp', 'non_mesure', null), ligne('ca_commercial_ht', 'non_mesure', null), ligne('chevauchements_imports', 'mesure', 0)]);

// Montage : `lire(f)` rend la source (éventuellement mutée) ; `reponses` : mois -> { data, error } du faux serveur.
function monter(lire) {
  const g = { console }; g.window = g; g.globalThis = g; vm.createContext(g);
  g.NexusJoursFeries = require('./nexus-jours-feries.js');
  ['nexus-conseiller.js', 'nexus-marge.js', 'nexus-periodes.js', 'nexus-produits-mesure.js', 'nexus-marge-officielle.js', 'nexus-tempo.js',
   'nexus-indice.js', 'nexus-boussole-moteur.js', 'nexus-carburant-moteur.js', 'nexus-secteurs-moteur.js']
    .forEach(f => vm.runInContext(lire(f), g, { filename: f }));
  return g;
}
function faux(reponses, appels) {
  return { rpc: (nom, args) => { (appels || []).push([nom, args.p_moteur, args.p_periode]); const r = reponses[args.p_periode] || { data: null, error: null }; return Promise.resolve(r); } };
}
// Lignes de `products` fictives qui donneraient 24,1 % si elles étaient recalculées : elles ne doivent PAS donner le taux.
const L = (article, ca, marge) => ({ site: 'vito', periode_debut: '2026-10-05', periode_fin: '2026-11-09', categorie: 'Rayon A', article, code_barres: null, ca, marge, quantite: 10, prix_achat: null, tva: 20 });
const produits = () => [L('A', 1000, 300), L('B', 500, 100)];

async function epreuves(lire, nom) {
  const g = monter(lire);
  const M = g.NexusMargeOfficielle, IDX = g.NexusIndice;
  const FIN = '2026-11-20';
  const siteOk = faux({ '2026-11': { data: complet('partiel', 20, 30), error: null } });

  await t(nom + 'mois civil, partiel avec jours couverts : « N jours sur M », taux exact de la ligne @station', async () => {
    const c = await M.charger(siteOk, { fin: FIN });
    assert.strictEqual(c.etat, 'ok'); assert.strictEqual(c.mois, '2026-11'); assert.strictEqual(c.couvertureIncomplete, true);
    assert.ok(Math.abs(M.taux(c) - 0.4571) < 1e-9, 'taux ' + M.taux(c));
    assert.ok(/novembre 2026, partiel : 20 jours sur 30/.test(M.phrasePeriode(c)), M.phrasePeriode(c));
  });
  await t(nom + 'indépendance : la lecture de la marge ne dépend d\'aucun autre moteur (ni Tempo, ni jours fériés)', async () => {
    const seul = { console }; seul.window = seul; seul.globalThis = seul; vm.createContext(seul);
    vm.runInContext(lire('nexus-marge-officielle.js'), seul);
    const c = await seul.NexusMargeOfficielle.charger(siteOk, { fin: FIN });
    assert.strictEqual(c.etat, 'ok'); assert.ok(Math.abs(seul.NexusMargeOfficielle.taux(c) - 0.4571) < 1e-9);
    assert.ok(!/NexusTempo|NexusJoursFeries/.test(lire('nexus-marge-officielle.js').replace(/\/\/.*$/gm, '')));
  });
  await t(nom + 'une seule lecture : resultats_lire_courant, moteur produits, trois mois civils', async () => {
    const appels = []; await M.charger(faux({}, appels), { fin: '2026-11-20' });
    assert.strictEqual(JSON.stringify(appels), JSON.stringify([['resultats_lire_courant', 'produits', '2026-11'], ['resultats_lire_courant', 'produits', '2026-10'], ['resultats_lire_courant', 'produits', '2026-09']]));
  });
  await t(nom + 'les quatre états sans chiffre sont dits et distincts, jamais un zéro', async () => {
    const e42501 = { error: { code: '42501', message: 'réservé' }, data: null };
    const cas = {
      attente: faux({}), refuse: faux({ '2026-11': e42501 }), indisponible: faux({ '2026-11': { data: null, error: { code: 'XX', message: 'panne' } } }),
      non_mesure: faux({ '2026-11': { data: vide, error: null } }) };
    const phrases = new Set();
    for (const [etat, client] of Object.entries(cas)) {
      const c = await M.charger(client, { fin: FIN });
      assert.strictEqual(c.etat, etat); assert.strictEqual(M.taux(c), null);
      const f = IDX.calculerFacteurs(produits(), { natures: [], margeOfficielle: c });
      assert.strictEqual(f.margeReelle, null, etat + ' : aucun repli sur products');
      phrases.add(M.phraseEtat(c));
    }
    assert.strictEqual(phrases.size, 4, 'quatre phrases distinctes');
  });
  await t(nom + 'une lecture qui lève devient « indisponible », sans exception ni calcul de remplacement', async () => {
    const c = await M.charger({ rpc: () => Promise.reject(new Error('réseau')) }, { fin: FIN });
    assert.strictEqual(c.etat, 'indisponible'); assert.strictEqual(M.taux(c), null);
  });
  await t(nom + 'NO FALLBACK : products donne 24,1 %, le résultat officiel 45,71 % : seul le second sort ; sans résultat, null', async () => {
    const off = await M.charger(siteOk, { fin: FIN });
    assert.ok(Math.abs(IDX.calculerFacteurs(produits(), { natures: [], margeOfficielle: off }).margeReelle - 0.4571) < 1e-9);
    assert.strictEqual(IDX.calculerFacteurs(produits(), { natures: [] }).margeReelle, null);
    // Sans période d'import mais avec résultat officiel : la marge reste lue.
    assert.ok(Math.abs(IDX.calculerFacteurs([], { natures: [], margeOfficielle: off }).margeReelle - 0.4571) < 1e-9);
  });
  await t(nom + 'calculerScore : sans résultat officiel, aucun score de marge ; avec résultat et cible, un score', async () => {
    const off = await M.charger(siteOk, { fin: FIN });
    assert.strictEqual(IDX.calculerScore(produits()), null);
    assert.strictEqual(IDX.calculerScore(produits(), { natures: [], cibleMarge: 0.40 }), null);
    assert.strictEqual(IDX.calculerScore(produits(), { natures: [], cibleMarge: 0.40, margeOfficielle: { etat: 'attente' } }), null);
    const sc = IDX.calculerScore(produits(), { natures: [], cibleMarge: 0.40, margeOfficielle: off });
    assert.ok(Number.isFinite(sc) && sc > 50, 'score ' + sc);
  });
  await t(nom + 'cible neutre : sans cible valide la marge ne note pas, mais se lit avec son mois', async () => {
    const off = await M.charger(siteOk, { fin: FIN });
    const f = IDX.calculerFacteurs(produits(), { natures: [], cibleMarge: null, margeOfficielle: off });
    const s = g.NexusSecteursMoteur.construireSecteurs([{ id: 'marge', cible: 'x' }], { facteurs: f, margePlusResultat: { nbEcarts: 0 } })[0];
    assert.strictEqual(s.statut, 'Non évaluée'); assert.ok(/45\.7 %/.test(s.detail) && /partiel : 20 jours sur 30/.test(s.detail), s.detail);
  });
  await t(nom + 'une seule valeur : Brief (secteur), Accueil (facteurs), boussole (score) lisent la même marge', async () => {
    const off = await M.charger(siteOk, { fin: FIN });
    const f = IDX.calculerFacteurs(produits(), { natures: [], cibleMarge: 0.40, margeOfficielle: off });
    const s = g.NexusSecteursMoteur.construireSecteurs([{ id: 'marge', cible: 'x' }], { facteurs: f, margePlusResultat: { nbEcarts: 0 } })[0];
    assert.ok(/45\.7 %/.test(s.detail), s.detail);
    const B = g.NexusBoussoleMoteur;
    assert.strictEqual(B.scoreDepuisMarge(f.margeReelle, f.cibleMarge), Math.round(50 + (0.4571 - 0.40) * 100));
    // « Accueil » : le chargeur réel de l'Accueil, avec le vrai moteur, rend le même taux.
    const ctx = { console }; ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
    ['nexus-marge-officielle.js', 'nexus-tempo.js'].forEach(x => { if (x === 'nexus-tempo.js') { ctx.NexusJoursFeries = g.NexusJoursFeries; vm.runInContext(lire('nexus-periodes.js'), ctx); } vm.runInContext(lire(x), ctx); });
    ctx.NexusIndice = IDX; ctx.NexusMargeOfficielle = M; ctx.NexusCibleMarge = { nonEvalue: () => ({}), cibleNotante: () => null };
    ctx.NexusConseillerDonnees = { chargerProduitsLignes: async () => ({ toutes: produits(), sansAppel: produits() }) };
    ctx.NexusConseiller = { calculerCandidatsProduits: () => [], normaliserProduit: x => x };
    ctx.NexusProduitsMesure = { chargerNatures: async () => [] };
    vm.runInContext(lire('nexus-app-donnees.js'), ctx);
    const home = await ctx.NexusAppDonnees.calculerCandidatsHome(siteOk, 'vito', 'manager');
    assert.strictEqual(home.facteurs.margeReelle, f.margeReelle, 'Accueil = Brief');
  });
  await t(nom + 'les trois écrans passent le résultat officiel à calculerFacteurs, et chargent le module partagé', () => {
    for (const [fichier, src] of [['NEXUS-Brief-v1.html', lire('NEXUS-Brief-v1.html')], ['NEXUS-Radar-Manager-v1.html', lire('NEXUS-Radar-Manager-v1.html')], ['nexus-app-donnees.js', lire('nexus-app-donnees.js')]]) {
      const m = src.match(/calculerFacteurs\([^;]*;/g) || [];
      assert.ok(m.length && m.every(x => /margeOfficielle/.test(x)), fichier + ' : calculerFacteurs sans margeOfficielle (lecture locale sur products)');
      assert.ok(/NexusMargeOfficielle\.charger\(/.test(src), fichier + ' : ne lit pas la source partagée');
    }
    for (const page of ['NEXUS-Brief-v1.html', 'NEXUS-App-v1.html', 'NEXUS-Radar-Manager-v1.html']) {
      const s = lire(page);
      const i = s.indexOf('nexus-marge-officielle.js'), j = s.indexOf('nexus-indice.js');
      assert.ok(i > 0 && i < j, page + ' : nexus-marge-officielle.js absent ou après nexus-indice.js');
    }
  });
  await t(nom + 'l\'Indice ne calcule plus la marge de la station à partir des lignes (aucun appel à margeDirectrice pour le taux)', () => {
    const src = lire('nexus-indice.js');
    const code = src.replace(/\/\/.*$/gm, '').replace(/NexusMargeOfficielle\.taux\(/g, '');
    assert.ok(!/\.taux\b/.test(code) && !/\bdAff\b/.test(code), 'le taux de products est relu dans nexus-indice.js');
    assert.ok(/NexusMargeOfficielle\.taux\(/.test(src));
  });
  await t(nom + 'la source partagée ne lit que resultats_lire_courant : aucune table, aucune écriture', () => {
    const src = lire('nexus-marge-officielle.js').replace(/\/\/.*$/gm, '');
    assert.ok(!/\.from\(|\.insert\(|\.update\(|\.upsert\(|\.delete\(/.test(src));
    const rpcs = [...src.matchAll(/\.rpc\(\s*'([^']+)'/g)].map(x => x[1]);
    assert.strictEqual(JSON.stringify(rpcs), JSON.stringify(['resultats_lire_courant']));
  });
}

// Mutants : chacun doit faire rougir au moins une épreuve.
const mutants = [
  ['repli sur products : l\'Indice recalcule la marge quand le résultat manque', f => f === 'nexus-indice.js' ? (s => s.replace('const margeReelle = global.NexusMargeOfficielle ? global.NexusMargeOfficielle.taux(margeOfficielle) : null;',
     'const margeReelle = (global.NexusMargeOfficielle ? global.NexusMargeOfficielle.taux(margeOfficielle) : null) ?? (global.NexusProduitsMesure.margeDirectrice(rowsBrut, []) || {}).taux ?? null;')) : null],
  ['calculerScore rétabli sur products', f => f === 'nexus-indice.js' ? (s => s.replace('const facteurs = calculerFacteurs(rowsBrut, options);\n    return facteurs ? calculerIndiceNexus', 'const facteurs = calculerFacteurs(rowsBrut, options); if (facteurs && facteurs.margeReelle == null && global.NexusProduitsMesure) { const d = global.NexusProduitsMesure.margeDirectrice(rowsBrut, []); if (d && d.etat === \'calculable\') facteurs.margeReelle = d.taux; }\n    return facteurs ? calculerIndiceNexus')) : null],
  ['lecture locale rétablie à l\'Accueil (margeOfficielle retirée)', f => f === 'nexus-app-donnees.js' ? (s => s.replace(', margeOfficielle });', ' });')) : null],
  ['lecture locale rétablie au Brief', f => f === 'NEXUS-Brief-v1.html' ? (s => s.replace('cibleMarge: NexusCibleMarge.cibleNotante(cibleRes), margeOfficielle });', 'cibleMarge: NexusCibleMarge.cibleNotante(cibleRes) });')) : null],
  ['lecture locale rétablie au Radar', f => f === 'NEXUS-Radar-Manager-v1.html' ? (s => s.replace(', margeOfficielle });', ' });')) : null],
  ['mois partiel non dit', f => f === 'nexus-marge-officielle.js' ? (s => s.replace("return mois + ', partiel : ' + carte.joursCouverts", "return mois + ' : ' + carte.joursCouverts")) : null],
  ['état refusé confondu avec indisponible', f => f === 'nexus-marge-officielle.js' ? (s => s.replace('if (e === \'refuse\') return "Marge réservée aux managers et au gérant.";', '')) : null],
  ['lecture hors résultat officiel (table products)', f => f === 'nexus-marge-officielle.js' ? (s => s.replace('async function charger(client, options) {', "async function charger(client, options) {\n    client.from('products');")) : null],
  ['script partagé non chargé par le Radar', f => f === 'NEXUS-Radar-Manager-v1.html' ? (s => s.replace('<script src="nexus-marge-officielle.js', '<script src="x-marge-officielle.js')) : null],
];

(async () => {
  await epreuves(lireDisque, '');
  for (const [nom, fab] of mutants) {
    const avant = echecs;
    const lireMute = f => { const m = fab(f); return m ? m(lireDisque(f)) : lireDisque(f); };
    // Le mutant doit réellement changer la source.
    const touche = ['nexus-indice.js', 'nexus-app-donnees.js', 'NEXUS-Brief-v1.html', 'NEXUS-Radar-Manager-v1.html', 'nexus-marge-officielle.js'].filter(f => fab(f) && fab(f)(lireDisque(f)) !== lireDisque(f));
    assert.ok(touche.length === 1, 'mutant « ' + nom + ' » sans effet sur la source');
    const sauve = [echecs, ok]; const log = console.log; console.log = () => {};
    let rouge = false;
    try { await epreuves(lireMute, ''); rouge = echecs > sauve[0]; } catch (e) { rouge = true; }
    console.log = log; echecs = sauve[0]; ok = sauve[1]; process.exitCode = echecs ? 1 : 0;
    await t('mutant rougit : ' + nom, () => assert.ok(rouge, 'aucune épreuve n\'a rougi'));
  }
  console.log(echecs ? echecs + ' échec(s)' : 'Tout est vert (' + ok + ' épreuves)');
})();
