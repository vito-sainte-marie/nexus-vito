// MULTISITE lot P : les pompes d'une station sont une configuration (station_pompes, station_config.decenium_lignes,
// carburant_index_valeurs.chiffres_decenium), plus une constante du site pilote. Règle 12.10 : règle, épreuve, mutants.
//
// Deux épreuves d'acceptation (fiche #699, sections 1.3, 1.7 et 2.3) :
//  1. ÉQUIVALENCE : pour le site pilote, la configuration posée par la migration redonne, caractère pour caractère, les constantes
//     d'origine de nexus-releves-piste.js, et l'ensemble des triplets (pompe, produit, longueur Decenium) acceptés par l'ancien jeu de
//     contraintes est identique à celui accepté par la nouvelle configuration ;
//  2. SECOND SITE : deux pompes (1 et 2), chacune livre SP et GO, aucune pompe inactive, aucun GNR, fenêtre Decenium de huit lignes
//     dont quatre sans pompe, 7 chiffres sur SP comme sur GO.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const deq = (a, b, m) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), m); // objets issus de bacs vm : on compare les valeurs
const eq = (a, b, m) => { deq(a, b, m); n++; };

const SRC = {
  cfg: lire('nexus-pompes-configuration.js'), mod: lire('nexus-releves-piste.js'), page: lire('NEXUS-Releves-Piste-v1.html'), app: lire('NEXUS-App-v1.html'),
  mig: lire('supabase/migrations/20261223110000_multisite_p_pompes.sql'), ret: lire('supabase/retours/20261223110000_retour_multisite_p_pompes.sql'),
  gnr: lire('supabase/migrations/20261220120000_gnr_releves_piste_pompe5.sql'),
};

function charger(src, nom) { const sb = { console }; sb.window = sb; sb.globalThis = sb; vm.createContext(sb); vm.runInContext(src, sb, { filename: nom }); return sb; }
function modules(over) {
  const m = charger((over && over.mod) || SRC.mod, 'nexus-releves-piste.js');
  const c = charger((over && over.cfg) || SRC.cfg, 'nexus-pompes-configuration.js');
  return { R: m.NexusRelevesPiste, C: c.NexusPompesConfiguration };
}

// ---- Jeu initial du site pilote, lu dans le SQL de la migration (une seule source : le fichier de migration) ----
function jeuInitialDeLaMigration(sql) {
  const bloc = (sql.match(/cross join \(values\s*([\s\S]*?)\)\s*as v\(pompe, produit, rang, pos, ligne, chiffres\)/) || [])[1];
  assert.ok(bloc, 'jeu initial trouvé dans la migration');
  return [...bloc.matchAll(/\((\d+), '([A-Z]+)', (\d+), (\d+), (null(?:::text)?|'[^']*'), (\d+)\)/g)].map(m => ({
    pompe: Number(m[1]), produit: m[2], rang_physique: Number(m[3]), position_decenium: Number(m[4]),
    ligne_decenium: m[5].startsWith('null') ? null : m[5].slice(1, -1), chiffres_decenium: Number(m[6]),
  }));
}

// ---- Second site (valeurs génériques, aucune valeur réelle) : deux pompes, SP et GO, 7 chiffres, huit lignes Decenium ----
const SECOND_SITE = [
  { pompe: 1, produit: 'SP', rang_physique: 1, position_decenium: 1, ligne_decenium: null, chiffres_decenium: 7 },
  { pompe: 1, produit: 'GO', rang_physique: 2, position_decenium: 2, ligne_decenium: null, chiffres_decenium: 7 },
  { pompe: 2, produit: 'SP', rang_physique: 1, position_decenium: 3, ligne_decenium: null, chiffres_decenium: 7 },
  { pompe: 2, produit: 'GO', rang_physique: 2, position_decenium: 4, ligne_decenium: null, chiffres_decenium: 7 },
];

// Prédicat de l'ancien jeu de contraintes (20261220120000) et de la nouvelle configuration, sur un triplet (pompe, produit, longueur).
const ancienAccepte = (p, produit, longueur) => p >= 1 && p <= 5 && ['GO', 'SP', 'GNR'].includes(produit) && (p === 5) === (produit === 'GNR') && longueur === (produit === 'GNR' ? 7 : 6);
const nouveauAccepte = (lignes) => (p, produit, longueur) => ['GO', 'SP', 'GNR'].includes(produit) && lignes.some(l => l.pompe === p && l.produit === produit && l.chiffres_decenium === longueur) && longueur >= 1 && longueur <= 7;
const tripletsDomaine = () => { const t = []; for (let p = 0; p <= 7; p++) for (const pr of ['GO', 'SP', 'GNR', 'XX']) for (let l = 0; l <= 8; l++) t.push([p, pr, l]); return t; };

// ====== L'épreuve complète, jouée sur un jeu de modules (vrais fichiers, puis mutants) ======
function epreuve(M, seedPilote) {
  const { R, C } = M;
  // 1. ÉQUIVALENCE du site pilote
  const pilote = C.disposition(seedPilote, 9);
  assert.ok(pilote.ok, 'le jeu initial du site pilote forme une disposition');
  const D = pilote.disposition;
  deq(Array.from(D.POMPES), Array.from(R.POMPES), 'pompes identiques aux constantes');
  Object.keys(R.ORDRE_PHYSIQUE).forEach(p => deq(Array.from(D.ORDRE_PHYSIQUE[p]), Array.from(R.ORDRE_PHYSIQUE[p]), 'ordre physique de la pompe ' + p));
  deq(Array.from(D.ORDRE_DECENIUM), Array.from(R.ORDRE_DECENIUM), 'ordre Decenium identique');
  deq(JSON.parse(JSON.stringify(D.LIGNE_DECENIUM)), JSON.parse(JSON.stringify(R.LIGNE_DECENIUM)), 'lignes Decenium particulières identiques');
  assert.strictEqual(D.CLE_GNR, R.CLE_GNR);
  deq(JSON.parse(JSON.stringify(D.CHIFFRES)), JSON.parse(JSON.stringify(R.DISPOSITION_PILOTE.CHIFFRES)), 'longueurs identiques');
  assert.strictEqual(D.DECENIUM_LIGNES, 9); assert.strictEqual(D.LIGNES_SANS_POMPE, 0);
  deq(R.ordreRecopieDecenium(D), R.ordreRecopieDecenium(), 'ordre de recopie identique');
  R.ordreRecopieDecenium().forEach(l => assert.strictEqual(R.libelleRecopie(l, D), R.libelleRecopie(l), 'libellé de recopie'));
  ['0000123', '1234567', '0123456'].forEach(v => Object.keys(D.CHIFFRES).forEach(k => deq(R.convertirSeptVersSix(v, k, D), R.convertirSeptVersSix(v, k), 'conversion ' + k + ' ' + v)));
  const nv = nouveauAccepte(seedPilote);
  tripletsDomaine().forEach(([p, pr, l]) => assert.strictEqual(nv(p, pr, l), ancienAccepte(p, pr, l), 'triplet ' + [p, pr, l]));

  // 2. SECOND SITE : deux pompes, huit lignes Decenium, 7 chiffres sur SP et GO, aucun GNR
  const r2 = C.disposition(SECOND_SITE, 8);
  assert.ok(r2.ok); const S = r2.disposition;
  deq(Array.from(S.POMPES), [1, 2]);
  deq(Array.from(S.ORDRE_PHYSIQUE[1]), ['SP', 'GO']); deq(Array.from(S.ORDRE_PHYSIQUE[2]), ['SP', 'GO']);
  assert.strictEqual(S.ORDRE_PHYSIQUE[3], undefined, 'aucune pompe 3');
  deq(Array.from(S.ORDRE_DECENIUM), ['1-SP', '1-GO', '2-SP', '2-GO'], 'quatre lignes portées par une pompe, dans l\'ordre de la fenêtre');
  assert.strictEqual(S.CLE_GNR, null, 'aucun GNR');
  assert.strictEqual(S.DECENIUM_LIGNES, 8); assert.strictEqual(S.LIGNES_SANS_POMPE, 4, 'quatre lignes sans pompe');
  deq(JSON.parse(JSON.stringify(S.CHIFFRES)), { '1-SP': 7, '1-GO': 7, '2-SP': 7, '2-GO': 7 }, '7 chiffres sur SP comme sur GO');
  deq(R.ordreRecopieDecenium(S), [{ pompe: 1, produit: 'SP' }, { pompe: 1, produit: 'GO' }, { pompe: 2, produit: 'SP' }, { pompe: 2, produit: 'GO' }], 'la recopie ne demande que les quatre lignes');
  assert.strictEqual(R.libelleRecopie({ pompe: 1, produit: 'SP' }, S), null, 'aucune ligne à libellé particulier');
  assert.strictEqual(R.libelleRecopie({ pompe: 5, produit: 'GNR' }, S), null, 'le libellé « 1 GNR » n\'existe pas sur ce site');
  ['1-SP', '1-GO', '2-SP', '2-GO'].forEach(k => deq(R.convertirSeptVersSix('0123456', k, S), { valeurDecenium: '0123456', troncatureSansPerte: true, chiffreRetire: null, chiffres: 7 }, 'SP et GO à 7 chiffres : aucune troncature ' + k));
  const toutes = {}; ['1-SP', '1-GO', '2-SP', '2-GO'].forEach(k => { toutes[k] = { recopiee: true }; });
  assert.strictEqual(R.recopieComplete(toutes, S), true, 'recopie complète avec quatre lignes');
  assert.strictEqual(R.recopieComplete(Object.assign({}, toutes, { '2-GO': { recopiee: false } }), S), false);
  const saisies = { '1-SP': '0000100', '1-GO': '0000200', '2-SP': '0000300', '2-GO': '0000400' };
  const rev = R.revueAnomalies(saisies, {}, {}, 'fin_q1', S);
  assert.strictEqual(rev.peutValider, true); assert.strictEqual(rev.lignes.length, 0, 'aucune ligne manquante demandée (pas de pompe 3, 4, 5 ni de GNR)');
  const manque = R.revueAnomalies({ '1-SP': '0000100', '1-GO': '0000200', '2-SP': '0000300' }, {}, {}, 'fin_q1', S);
  deq(manque.lignes.map(l => l.clef), ['2-GO']); assert.strictEqual(manque.peutValider, false);
  assert.strictEqual(R.comparerQ1Q2({}, {}, S).length, 4, 'comparaison Q1/Q2 sur quatre compteurs');
  deq(Object.keys(R.valeursIdentiques({ '1-SP': '0000100', '2-SP': '0000100' }, S)).sort(), ['1-SP', '2-SP']);
  deq(Object.keys(R.valeursIdentiques({ '3-SP': '0000100', '4-SP': '0000100' }, S)), [], 'les pompes 3 et 4 n\'existent pas sur ce site');
  const ns = nouveauAccepte(SECOND_SITE);
  assert.strictEqual(ns(1, 'SP', 7), true); assert.strictEqual(ns(2, 'GO', 7), true);
  assert.strictEqual(ns(1, 'SP', 6), false, 'six chiffres refusés'); assert.strictEqual(ns(1, 'GO', 6), false);
  assert.strictEqual(ns(3, 'SP', 7), false, 'pas de pompe 3'); assert.strictEqual(ns(5, 'GNR', 7), false, 'pas de GNR'); assert.strictEqual(ns(1, 'GNR', 7), false);
  assert.strictEqual(ns(2, 'SP', 8), false);

  // 3. Aucun repli : configuration vide, incohérente ou illisible
  ['VIDE'].forEach(r => deq(C.disposition([], 8), { ok: false, raison: r }));
  assert.strictEqual(C.disposition([SECOND_SITE[0], SECOND_SITE[0]], 8).ok, false, 'pistolet en double');
  assert.strictEqual(C.disposition([SECOND_SITE[0], Object.assign({}, SECOND_SITE[1], { position_decenium: 1 })], 8).ok, false, 'position en double');
  assert.strictEqual(C.disposition([SECOND_SITE[0], SECOND_SITE[1], Object.assign({}, SECOND_SITE[2], { pompe: 3 })], 8).ok, false, 'pompes non consécutives');
  assert.strictEqual(C.disposition(SECOND_SITE, 3).ok, false, 'position hors de la fenêtre Decenium');
  assert.strictEqual(C.disposition([Object.assign({}, SECOND_SITE[0], { chiffres_decenium: 8 })], 8).ok, false, 'longueur hors bornes');
  return true;
}

async function epreuveLecture(M) {
  const { C } = M;
  const client = (pompes, config) => ({ from: t => { const q = { _f: {}, select() { return q; }, eq(c, v) { q._f[c] = v; return q; },
    maybeSingle() { return q.then ? Promise.resolve(config) : Promise.resolve(config); }, then(res, rej) { return Promise.resolve(pompes).then(res, rej); } };
    q.table = t; return q; } });
  const a = await C.charger(client({ data: SECOND_SITE, error: null }, { data: { decenium_lignes: 8 }, error: null }), 'second-site');
  assert.ok(a.ok && a.disposition.POMPES.length === 2);
  const v = await C.charger(client({ data: [], error: null }, { data: { decenium_lignes: 8 }, error: null }), 'second-site');
  deq(v, { ok: false, raison: 'VIDE' });
  const e1 = await C.charger(client({ data: SECOND_SITE, error: { message: 'refus' } }, { data: { decenium_lignes: 8 }, error: null }), 'second-site');
  deq(e1, { ok: false, raison: 'ILLISIBLE' }, 'erreur de lecture : aucun repli');
  const e2 = await C.charger(client({ data: SECOND_SITE, error: null }, { data: { decenium_lignes: 8 }, error: { message: 'refus' } }), 'second-site');
  deq(e2, { ok: false, raison: 'ILLISIBLE' });
  const e3 = await C.charger({ from: () => { throw new Error('réseau'); } }, 'second-site');
  deq(e3, { ok: false, raison: 'ILLISIBLE' }, 'exception : aucun repli');
  deq(await C.charger(null, 'x'), { ok: false, raison: 'ILLISIBLE' });
  // La lecture filtre sur le site et ne lit que les colonnes nommées
  const vus = []; await C.charger({ from: t => { const q = { select(c) { vus.push([t, 'select', c]); return q; }, eq(c, x) { vus.push([t, 'eq', c, x]); return q; }, maybeSingle() { return Promise.resolve({ data: null, error: null }); }, then(r) { return Promise.resolve({ data: [], error: null }).then(r); } }; return q; } }, 'S1');
  assert.ok(vus.filter(x => x[1] === 'eq' && x[2] === 'site' && x[3] === 'S1').length === 2, 'deux lectures, filtrées sur le site');
  return true;
}

(async () => {
  const seed = jeuInitialDeLaMigration(SRC.mig);
  eq(seed.length, 9, 'neuf pistolets au jeu initial'); n--;

  // 1. Le vrai code passe les deux épreuves
  const M0 = modules();
  epreuve(M0, seed); await epreuveLecture(M0);

  // 2. Mutants du JavaScript : chacun doit rougir l'épreuve (règle 12.10)
  const mutants = [
    ['mod', 'le GNR seul a 7 chiffres (retour à la règle du produit)', "const chiffres = Number(((disp || DISPOSITION_PILOTE).CHIFFRES || {})[cle]) || 6;", "const chiffres = cle === CLE_GNR ? 7 : 6;"],
    ['mod', 'la conversion ignore la configuration (toujours 6)', "const chiffres = Number(((disp || DISPOSITION_PILOTE).CHIFFRES || {})[cle]) || 6;", "const chiffres = 6;"],
    ['mod', 'la recopie ignore la configuration', "return (disp || DISPOSITION_PILOTE).ORDRE_DECENIUM.map(k => {", "return DISPOSITION_PILOTE.ORDRE_DECENIUM.map(k => {"],
    ['mod', 'la revue redemande les cinq pompes du site pilote', "const d = disp || DISPOSITION_PILOTE, lignes = [];", "const d = DISPOSITION_PILOTE, lignes = [];"],
    ['mod', 'la comparaison Q1/Q2 garde les neuf compteurs', "const d = disp || DISPOSITION_PILOTE, clefs = [];", "const d = DISPOSITION_PILOTE, clefs = [];"],
    ['mod', 'les doublons de valeur lisent les pompes du site pilote', "const d = disp || DISPOSITION_PILOTE, parValeur = {};", "const d = DISPOSITION_PILOTE, parValeur = {};"],
    ['mod', 'la complétude de la recopie ignore la configuration', "return ordreRecopieDecenium(disp).every(l =>", "return ordreRecopieDecenium().every(l =>"],
    ['mod', 'le libellé « 1 GNR » est lu du site pilote', "const l = ligne && (disp || DISPOSITION_PILOTE).LIGNE_DECENIUM[", "const l = ligne && DISPOSITION_PILOTE.LIGNE_DECENIUM["],
    ['cfg', 'la fenêtre Decenium suit l\'ordre des pompes, pas la position', ".sort((a, b) => a.position - b.position)", ""],
    ['cfg', 'la longueur vient du produit (6 sauf GNR)', "CHIFFRES[cleDe(l.pompe, l.produit)] = l.chiffres;", "CHIFFRES[cleDe(l.pompe, l.produit)] = l.produit === 'GNR' ? 7 : 6;"],
    ['cfg', 'une position en double est acceptée', "if (new Set(L.map(l => l.position)).size !== L.length) return { ok: false, raison: 'INCOHERENTE' };", ""],
    ['cfg', 'des pompes non consécutives sont acceptées', "if (pompes.some((p, i) => p !== i + 1)) return { ok: false, raison: 'INCOHERENTE' };", ""],
    ['cfg', 'une position hors de la fenêtre est acceptée', "L.some(l => l.position > longueur)", "false"],
    ['cfg', 'une longueur de 8 chiffres est acceptée', "l.chiffres > 7", "l.chiffres > 8"],
    ['cfg', 'le GNR est supposé sur la pompe 5', "CLE_GNR: gnr.length === 1 ? cleDe(gnr[0].pompe, gnr[0].produit) : null,", "CLE_GNR: '5-GNR',"],
    ['cfg', 'une configuration vide retombe sur le site pilote', "if (!L.length) return { ok: false, raison: 'VIDE' };", "if (!L.length) return disposition(JSON.parse('[]'), 9);"],
    ['cfg', 'une erreur de lecture est ignorée', "if (!p || p.error || !Array.isArray(p.data)) return { ok: false, raison: 'ILLISIBLE' };", "if (!p || !Array.isArray(p.data)) return { ok: false, raison: 'ILLISIBLE' };"],
    ['cfg', 'la lecture de la longueur de fenêtre n\'est pas contrôlée', "if (c && c.error) return { ok: false, raison: 'ILLISIBLE' };", ""],
    ['cfg', 'une exception de lecture est propagée', "} catch (e) { return { ok: false, raison: 'ILLISIBLE' }; }", "} catch (e) { throw e; }"],
    ['cfg', 'la lecture oublie le filtre de site', ".select(COLONNES).eq('site', site),", ".select(COLONNES),"],
  ];
  for (const [quoi, nom, a, b] of mutants) {
    const base = quoi === 'mod' ? SRC.mod : SRC.cfg;
    assert.strictEqual(base.split(a).length - 1, 1, 'ancre du mutant « ' + nom + ' » présente une fois');
    const M = modules({ [quoi]: base.replace(a, () => b) });
    let rouge = false;
    try { epreuve(M, seed); await epreuveLecture(M); } catch (e) { rouge = true; }
    assert.ok(rouge, 'le mutant « ' + nom + ' » doit rougir l\'épreuve'); n++;
  }

  // 3. Équivalence du jeu initial : mutants de la migration (une ligne modifiée, retirée, dupliquée, une longueur changée)
  const mutantsSeed = [
    ['une position change', s => s.map((l, i) => i === 2 ? Object.assign({}, l, { position_decenium: 9 }) : l)],
    ['une longueur change', s => s.map((l, i) => i === 0 ? Object.assign({}, l, { chiffres_decenium: 7 }) : l)],
    ['une ligne est retirée', s => s.filter((l, i) => i !== 4)],
    ['deux positions identiques', s => s.map((l, i) => i === 0 ? Object.assign({}, l, { position_decenium: 1 }) : l)],
    ['le GNR perd sa ligne Decenium', s => s.map(l => l.produit === 'GNR' ? Object.assign({}, l, { ligne_decenium: null }) : l)],
    ['le rang physique est inversé', s => s.map(l => l.pompe === 1 ? Object.assign({}, l, { rang_physique: 3 - l.rang_physique }) : l)],
    ['un pistolet inactif accepté (pompe 6)', s => s.concat([{ pompe: 6, produit: 'SP', rang_physique: 1, position_decenium: 9, ligne_decenium: null, chiffres_decenium: 6 }])],
  ];
  mutantsSeed.forEach(([nom, f]) => { let rouge = false; try { epreuve(M0, f(seed)); } catch (e) { rouge = true; } assert.ok(rouge, 'le mutant de jeu initial « ' + nom + ' » doit rougir'); n++; });

  // 4. La page lit la configuration, jamais les constantes du site pilote
  const P = SRC.page;
  ok(/NexusPompesConfiguration\.charger\(nexusClient, emp\.site_id\)/.test(P), 'page : disposition lue de la configuration du site');
  ok(!/R\.(POMPES|ORDRE_PHYSIQUE|CLE_GNR|ORDRE_DECENIUM|LIGNE_DECENIUM)\b/.test(P), 'page : aucune constante du site pilote lue dans le module');
  ok(/if \(!disposition\.ok\) \{[^}]*MESSAGES\[disposition\.raison\]/.test(P) && /await chargerDisposition\(\);[\s\S]{0,260}await chargerHabilitations\(\)/.test(P), 'page : sans configuration lisible, aucun écran de saisie (message en clair)');
  ok(/R\.(revueAnomalies|comparerQ1Q2|valeursIdentiques|ordreRecopieDecenium|recopieComplete|libelleRecopie)\([^)]*\bD\)/.test(P) && !/R\.ordreRecopieDecenium\(\)/.test(P), 'page : la disposition est passée aux fonctions du module');
  ok(!/huit compteurs|1 GNR \(pompe 5\)|cinq pompes|pompes 2 à 4/.test(P), 'page : aucun nombre ni libellé du site pilote écrit en dur');
  ok(/if \(D\.CLE_GNR\) try/.test(P), 'page : la référence GNR n\'est cherchée que si la station a une ligne GNR');
  const pagesCharg = fs.readdirSync(__dirname).filter(f => /^NEXUS-.*\.html$/.test(f));
  ['nexus-releves-piste.js', 'nexus-pompes-configuration.js'].forEach(js => {
    const re = new RegExp('<script[^>]*src="' + js.replace(/\./g, '\\.') + '(?:\\?v=([^"]*))?"');
    const vs = pagesCharg.filter(p => re.test(lire(p))).map(p => [p, lire(p).match(re)[1]]);
    ok(vs.length >= 1, js + ' : chargé par au moins une page');
    // Format de l'arbre source (date-heure) ou de l'arbre construit par outils/build.sh (empreinte de 12 caractères) : la CI mesure l'arbre construit.
    vs.forEach(([p, v]) => ok(/^(\d{8}-\d{4}|[0-9a-f]{12})$/.test(v || ''), p + ' : ' + js + ' versionné (' + v + ')'));
    ok(new Set(vs.map(x => x[1])).size === 1, js + ' : la même version sur toutes les pages qui le chargent');
  });
  ok(pagesCharg.filter(p => /nexus-releves-piste\.js/.test(lire(p))).sort().join() === 'NEXUS-App-v1.html,NEXUS-Releves-Piste-v1.html', 'les deux pages qui chargent le module sont versionnées');

  // 5. SQL : structure, droits et retour
  const M = SRC.mig, sansCommentaires = M.replace(/--.*$/gm, '');
  ok(/create table if not exists public\.station_pompes/.test(M), 'table station_pompes');
  ok(/constraint station_pompes_pkey primary key \(site, pompe, produit\)/.test(M) && /unique \(site, position_decenium\)/.test(M) && /unique \(site, pompe, produit, chiffres_decenium\)/.test(M) && /unique \(site, pompe, rang_physique\)/.test(M), 'clés : pistolet, position Decenium, rang, cible de la clé étrangère');
  ok(!/pompe\s*(=|<=|between)\s*5|pompe >= 1 and pompe <= 5|produit\s*=\s*'GNR'/.test(sansCommentaires.replace(/\(select[\s\S]*?cross join/, '')), 'aucune borne ni aucun produit en dur dans les contraintes de station_pompes ni de la table de valeurs');
  ok(/generated always as \(length\(valeur_decenium\)::smallint\) stored/.test(M), 'chiffres_decenium est une colonne générée (aucune écriture)');
  ok(/foreign key \(site, pompe, produit, chiffres_decenium\)\s+references public\.station_pompes \(site, pompe, produit, chiffres_decenium\)/.test(M), 'clé étrangère composite vers la configuration');
  ok(/check \(valeur_decenium ~ '\^\[0-9\]\{1,7\}\$'\)/.test(M) && /check \(chiffres_decenium < 7 or valeur_decenium = valeur_sept_chiffres\)/.test(M), 'contraintes structurelles de remplacement');
  ['pompe_check', 'pompe5_gnr_check', 'valeur_decenium_check', 'gnr_sans_troncature_check'].forEach(c => ok(new RegExp('drop constraint if exists carburant_index_valeurs_' + c).test(M), 'ancienne contrainte retirée : ' + c));
  ok(!/drop constraint if exists carburant_index_valeurs_produit_check/.test(M), 'la liste fermée des carburants connus reste');
  ok(/'\^\[0-9\]\{' \|\| \(select v0\.chiffres_decenium from carburant_index_valeurs v0 where v0\.id = p_valeur_id\)::text \|\| '\}\$'/.test(M) && !/= 'GNR' then '\^\[0-9\]\{7\}\$'/.test(M), 'la correction lit la longueur de la ligne, plus le produit');
  ok(/security definer/.test(M.slice(M.indexOf('create or replace function public.carburant_index_corriger_valeur'))) && /set search_path to 'public'/.test(M), 'correction : DEFINER et search_path conservés');
  ok(!/\bgrant\b[^;]*carburant_index_valeurs|\brevoke\b[^;]*carburant_index_valeurs|policy[^;]*on public\.carburant_index_valeurs/i.test(sansCommentaires), 'aucun droit ni politique ne change sur carburant_index_valeurs');
  ok(/alter table public\.station_pompes enable row level security/.test(M) && /revoke all on public\.station_pompes from anon/.test(M) && /revoke all on public\.station_pompes from public/.test(M), 'RLS activée, anon et public sans droit');
  ok(!/\bto (anon|public)\b/.test(sansCommentaires), 'aucune politique ni droit pour anon ou public');
  ok(/current_employee_role\(\)\) = any \(array\['manager', 'gerant'\]\) and site = \(select current_employee_site_id\(\)\)/.test(M), 'écriture : managers et gérants du site seulement');
  ok(/grant update \(rang_physique, position_decenium, ligne_decenium, chiffres_decenium\)/.test(M), 'mise à jour : colonnes de réglage seulement (site, pompe et produit immuables)');
  ok(/STATION_POMPES_IDENTITE_IMMUABLE/.test(M) && /STATION_POMPES_POSITION_HORS_FENETRE/.test(M), 'déclencheur de cohérence');
  ok(/on conflict \(site, pompe, produit\) do nothing/.test(M) && /add column if not exists/.test(M) && /create table if not exists/.test(M), 'rejouable');
  ok(!/vito-/.test(M + SRC.ret), 'aucun identifiant de site écrit dans la migration ni dans le retour');
  ok(M.indexOf('insert into public.station_pompes') < M.indexOf('add column if not exists chiffres_decenium') && M.indexOf('add column if not exists chiffres_decenium') < M.indexOf('foreign key (site, pompe, produit, chiffres_decenium)'), 'ordre : jeu initial, colonne, clé étrangère');
  ok(M.indexOf("do $ctrl$") > 0 && /des relevés existants n''ont pas de ligne de configuration/.test(M), 'vérification des relevés existants avant la clé étrangère');
  ok(/update public\.station_config set decenium_lignes = 9/.test(M) && M.indexOf('insert into public.station_pompes') < M.indexOf('update public.station_config set decenium_lignes = 9'), 'longueur de fenêtre posée après le jeu initial (le déclencheur de cohérence ne la voit pas avant)');
  // La fonction remplacée est celle de 20261220120000, un seul contrôle de longueur changé
  const corpsAvant = SRC.gnr.slice(SRC.gnr.indexOf('create or replace function public.carburant_index_corriger_valeur'), SRC.gnr.indexOf('$$;', SRC.gnr.indexOf('begin', SRC.gnr.indexOf('create or replace function public.carburant_index_corriger_valeur'))) + 3);
  const corpsApres = M.slice(M.indexOf('create or replace function public.carburant_index_corriger_valeur'), M.indexOf('$$;', M.indexOf('begin', M.indexOf('create or replace function public.carburant_index_corriger_valeur'))) + 3);
  const lignesDe = s => s.split('\n').filter(l => !/^\s*--/.test(l)).join('\n');
  const diff = lignesDe(corpsApres).split('\n').filter(l => !lignesDe(corpsAvant).split('\n').includes(l));
  ok(diff.length === 1 && /chiffres_decenium/.test(diff[0]), 'la fonction de correction ne change que son contrôle de longueur');
  // Retour arrière
  const R2 = SRC.ret;
  ok(/RETOUR REFUSE/.test(R2) && /exists \(select 1 from public\.station_pompes p where not exists/.test(R2), 'retour : refuse de perdre la configuration d\'une station sans relevé');
  ok(/drop constraint if exists carburant_index_valeurs_pompe_config_fk/.test(R2) && /drop column if exists chiffres_decenium/.test(R2) && /drop table if exists public\.station_pompes/.test(R2) && /drop column if exists decenium_lignes/.test(R2), 'retour : clé, colonne générée, table et colonne de fenêtre retirées');
  ok(R2.indexOf('drop constraint if exists carburant_index_valeurs_pompe_config_fk') < R2.indexOf('drop column if exists chiffres_decenium') && R2.indexOf('drop column if exists chiffres_decenium') < R2.indexOf('drop table if exists public.station_pompes'), 'retour : la clé étrangère tombe avant la colonne et la table');
  ok(corpsAvant && R2.includes(corpsAvant), 'retour : le corps de la fonction est restitué tel que livré par 20261220120000');
  ok(/check \(\(produit = 'GNR' and valeur_decenium ~ '\^\[0-9\]\{7\}\$'\)/.test(R2) && /check \(\(pompe = 5\) = \(produit = 'GNR'\)\)/.test(R2), 'retour : anciennes contraintes restituées');

  // 6. Mutants du SQL
  const sqlOk = (m) => {
    assert.ok(/foreign key \(site, pompe, produit, chiffres_decenium\)\s+references public\.station_pompes \(site, pompe, produit, chiffres_decenium\)/.test(m));
    assert.ok(/generated always as \(length\(valeur_decenium\)::smallint\) stored/.test(m));
    assert.ok(/alter table public\.station_pompes enable row level security/.test(m) && /revoke all on public\.station_pompes from anon/.test(m));
    assert.ok(/'\^\[0-9\]\{' \|\| \(select v0\.chiffres_decenium/.test(m));
    assert.ok(/grant update \(rang_physique, position_decenium, ligne_decenium, chiffres_decenium\)/.test(m));
    assert.ok(!/\bto (anon|public)\b/.test(m.replace(/--.*$/gm, '')));
    assert.ok(/check \(chiffres_decenium < 7 or valeur_decenium = valeur_sept_chiffres\)/.test(m));
    assert.ok(m.indexOf('insert into public.station_pompes ') > 0 && m.indexOf('insert into public.station_pompes ') < m.indexOf('add column if not exists chiffres_decenium'));
    assert.ok(/on conflict \(site, pompe, produit\) do nothing/.test(m));
    assert.ok(/STATION_POMPES_IDENTITE_IMMUABLE/.test(m));
    return true;
  };
  sqlOk(M);
  [
    ['la clé étrangère oublie la longueur', m => m.replace('foreign key (site, pompe, produit, chiffres_decenium)', 'foreign key (site, pompe, produit)')],
    ['la colonne de longueur devient libre', m => m.replace('generated always as (length(valeur_decenium)::smallint) stored', 'default 6')],
    ['la RLS de la configuration saute', m => m.replace('alter table public.station_pompes enable row level security;', '')],
    ['anon garde un droit', m => m.replace('revoke all on public.station_pompes from anon;', 'grant select on public.station_pompes to anon;')],
    ['la correction ne lit plus la longueur', m => m.replace("(select v0.chiffres_decenium from carburant_index_valeurs v0 where v0.id = p_valeur_id)::text", "'6'")],
    ['la mise à jour s\'ouvre à toutes les colonnes', m => m.replace('grant update (rang_physique, position_decenium, ligne_decenium, chiffres_decenium)', 'grant update')],
    ['la troncature n\'est plus contrôlée', m => m.replace('chiffres_decenium < 7 or valeur_decenium = valeur_sept_chiffres', 'true')],
    ['le jeu initial arrive après la clé étrangère', m => m.replace('insert into public.station_pompes ', 'insert into public.autre_table ')],
    ['le jeu initial écrase une configuration', m => m.replace('on conflict (site, pompe, produit) do nothing', 'on conflict (site, pompe, produit) do update set chiffres_decenium = excluded.chiffres_decenium')],
    ['l\'identité d\'un pistolet devient modifiable', m => m.replace('STATION_POMPES_IDENTITE_IMMUABLE', 'STATION_POMPES_AUTRE')],
  ].forEach(([nom, f]) => { const m = f(M); assert.notStrictEqual(m, M, nom); assert.throws(() => sqlOk(m), undefined, 'le mutant SQL « ' + nom + ' » doit rougir'); n++; });

  // 7. Prose : ni tiret long ni espace insécable
  [SRC.cfg, SRC.mig, SRC.ret, lire('test_multisite_p_pompes_20261223.js')].forEach(t => ok(!/[\u2013\u2014\u00a0\u202f]/.test(t), 'ni tiret long ni espace insécable'));

  console.log('test_multisite_p_pompes_20261223 : ' + n + ' vérifications OK');
})().catch(e => { console.error(e); process.exit(1); });
