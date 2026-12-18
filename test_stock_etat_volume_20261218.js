'use strict';

// Épreuve des outils de mesure du lot STOCK-ETAT-INDEX (#653, Guardian 7845568924) :
//   outils/stock-etat-volume-test.sql       volume fictif sur le site de test (écrit, marqué)
//   outils/stock-etat-volume-retrait.sql    retrait de toutes et seulement ses lignes
//   outils/stock-etat-egalite-json.sql      égalité du JSON avant et après index (annulé)
//   outils/stock-etat-explain.sql           plan et durée (lecture seule)
//   outils/stock-etat-volume-mesure-part.sql parts de calibrage, agrégats (lecture seule)
//
// Ce canal n'a accès à aucune base : l'épreuve ne joue pas les scripts, elle garde leur forme.
//
//   RÈGLE 1. Les cinq scripts existent.
//   RÈGLE 2. Les scripts qui écrivent ou créent (volume, retrait, égalité) s'arrêtent sur la garde
//            avant toute écriture : site fourni et confirmé (G1), « test » dans l'identifiant (G2),
//            site connu (G3) ; le volume ajoute G4 (aucun relevé non marqué sur le site) et G5
//            (moins de 1 000 relevés non marqués dans la base).
//   RÈGLE 3. Le volume et le retrait n'écrivent que dans les six tables du jeu ; chaque suppression
//            porte le site ET le marqueur ; aucune mise à jour, troncature, destruction ou
//            modification de structure ; chaque insertion porte le marqueur.
//   RÈGLE 4. Le retrait supprime exactement ce que le volume retire avant d'écrire : mêmes
//            suppressions, même ordre.
//   RÈGLE 5. L'égalité n'écrit que dans ses tables temporaires et finit par rollback ; l'explain et
//            la mesure des parts sont en lecture seule et finissent par rollback.
//   RÈGLE 6. L'égalité compare trois rendus (J0 entrée, J1 après la migration du lot exécutée dans
//            la transaction, J2 parcours d'index interdits) et rougit si l'un diffère.
//   RÈGLE 7. Aucun identifiant de site n'est écrit en dur : le site est lu en paramètre.
//   RÈGLE 8. La migration du lot et la fonction qu'elle accélère gardent leur empreinte Git : les
//            outils ne changent ni règle ni résultat.
//   RÈGLE 9. Les valeurs par défaut du volume sont celles que Guardian a mesurées en Production
//            (7846771032) : part_avec_code_barres 0, part_hors_produits 1, 2 926 articles, 9 jours,
//            123 produits ; l'hypothèse 0,60 a disparu ; part_hors_produits = 1 est accepté et ne
//            fait correspondre aucun produit ; l'ordre (releve_le, importe_le) reste sans ex aequo ;
//            le jeu mixte optionnel est documenté ; la migration documente pourquoi I1 est gardé et
//            pose son retrait en question à Guardian.
//
// Chaque règle est éprouvée par des mutants : une copie altérée, en mémoire, que la vérification
// DOIT refuser.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const assert = require('assert');

const OUTILS = path.join(__dirname, 'outils');
const MIGRATIONS = path.join(__dirname, 'supabase', 'migrations');
const NOMS = {
  volume: 'stock-etat-volume-test.sql',
  retrait: 'stock-etat-volume-retrait.sql',
  egalite: 'stock-etat-egalite-json.sql',
  explain: 'stock-etat-explain.sql',
  part: 'stock-etat-volume-mesure-part.sql',
};
const BLOBS = {
  '20261216120000_stock_etat_index.sql': '26e1e5a0f3a1a85b89afde77bbcbf828cb55c470',
  '20260831134506_stock_rpc_optimisee_sans_vue_lente.sql': '23a85f9d42680e877e129c327125862424fb5e10',
  '20260904175723_verrouiller_rpc_stock_par_site.sql': '13f565aad2c610c02f462c02298fd63693ce01b0',
};
const TABLES_DU_JEU = [
  'stock_releves', 'inventaire_zone_produit', 'inventaire_categories', 'inventaire_zones',
  'inventaire_decenium_snapshots', 'inventaire_decenium_snapshot_lignes',
];

function testSync(nom, fn) {
  try { fn(); console.log(`OK — ${nom}`); }
  catch (e) { console.error(`FAIL — ${nom}\n  ${e.stack}`); process.exitCode = 1; }
}
function blobGit(contenu) {
  const b = Buffer.from(contenu);
  return crypto.createHash('sha1').update(Buffer.concat([Buffer.from(`blob ${b.length}\0`), b])).digest('hex');
}
function sansCommentaires(sql) {
  return sql.split('\n').map(l => l.replace(/--.*$/, '')).join('\n');
}
function plat(sql) { return sansCommentaires(sql).replace(/\s+/g, ' ').toLowerCase(); }
function instructions(sql, motif) {
  // Chaque instruction qui commence par `motif`, jusqu'au point-virgule suivant.
  const p = plat(sql);
  const re = new RegExp(`\\b${motif}\\b[^;]*;`, 'g');
  return p.match(re) || [];
}

function lire() {
  const t = {};
  for (const [cle, nom] of Object.entries(NOMS)) {
    const f = path.join(OUTILS, nom);
    t[cle] = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null;
  }
  return t;
}

// RÈGLE 1
function verifierPresence(t) {
  for (const [cle, nom] of Object.entries(NOMS)) assert.ok(t[cle], `script absent : outils/${nom}`);
}

// RÈGLE 2
const GARDES_COMMUNES = [
  [/if coalesce\(btrim\(v_site\), ''\) = '' then raise exception 'arret g1/, 'G1 site vide'],
  [/if v_confirmer is distinct from v_site then raise exception 'arret g1/, 'G1 confirmation'],
  [/if position\('test' in lower\(v_site\)\) = 0 then raise exception 'arret g2/, 'G2 « test »'],
  [/if not exists \(select 1 from public\.sites where site_id = v_site\) then raise exception 'arret g3/, 'G3 site connu'],
];
const GARDES_VOLUME = [
  [/if v_non_marques_site > 0 then raise exception 'arret g4/, 'G4 site sans relevé non marqué'],
  [/if v_non_marques_base >= 1000 then raise exception 'arret g5/, 'G5 base de test'],
];
function premiereEcriture(p) {
  const m = p.match(/\b(delete from|insert into|create index|create temp table)\b/);
  return m ? m.index : Infinity;
}
function verifierGardes(t) {
  for (const cle of ['volume', 'retrait', 'egalite']) {
    const p = plat(t[cle]);
    const gardes = cle === 'volume' ? GARDES_COMMUNES.concat(GARDES_VOLUME) : GARDES_COMMUNES;
    const ecrit = premiereEcriture(p);
    for (const [re, nom] of gardes) {
      const m = p.match(re);
      assert.ok(m, `${NOMS[cle]} : garde ${nom} absente`);
      assert.ok(m.index < ecrit, `${NOMS[cle]} : garde ${nom} placée après une écriture`);
    }
    assert.ok(/\\set on_error_stop on/.test(p), `${NOMS[cle]} : ON_ERROR_STOP absent`);
    assert.ok(p.includes("set_config('") && p.includes(":'site_test'") && p.includes(":'confirmer_site'"),
      `${NOMS[cle]} : le site n'est pas lu en paramètre`);
  }
}

// RÈGLE 3
const MARQUEUR_PAR_TABLE = {
  stock_releves: /s\.site = v_site and s\.categorie = c_marque and s\.article like c_marque \|\| ' %'/,
  inventaire_zone_produit: /p\.site = v_site and p\.designation like c_marque \|\| ' %'/,
  inventaire_categories: /c\.site = v_site and c\.nom = c_marque/,
  inventaire_zones: /z\.site = v_site and z\.code = lower\(c_marque\) and z\.nom = c_marque/,
  inventaire_decenium_snapshots: /s\.site = v_site and s\.stock_filename like c_marque \|\| ' %'/,
  inventaire_decenium_snapshot_lignes: /l\.site = v_site and l\.designation_brute like c_marque \|\| ' %' and l\.snapshot_id in \(select s\.id from public\.inventaire_decenium_snapshots s where s\.site = v_site and s\.stock_filename like c_marque \|\| ' %'\)/,
};
function verifierEcrituresMarquees(t) {
  for (const cle of ['volume', 'retrait']) {
    const p = plat(t[cle]);
    assert.ok(/c_marque constant text := 'volume-653'/.test(p), `${NOMS[cle]} : marqueur non déclaré`);
    for (const interdit of ['update', 'truncate', 'drop', 'alter', 'grant', 'revoke', 'disable trigger']) {
      assert.ok(!new RegExp(`\\b${interdit}\\b`).test(p), `${NOMS[cle]} : « ${interdit} » interdit`);
    }
    const suppressions = instructions(t[cle], 'delete from');
    assert.strictEqual(suppressions.length, 6, `${NOMS[cle]} : six suppressions attendues, ${suppressions.length} trouvées`);
    for (const d of suppressions) {
      const table = (d.match(/^delete from public\.(\w+)/) || [])[1];
      assert.ok(TABLES_DU_JEU.includes(table), `${NOMS[cle]} : suppression hors du jeu (${table})`);
      assert.ok(MARQUEUR_PAR_TABLE[table].test(d), `${NOMS[cle]} : suppression sans site ET marqueur sur ${table}`);
    }
    for (const i of instructions(t[cle], 'insert into')) {
      const table = (i.match(/^insert into public\.(\w+)/) || [])[1];
      assert.ok(TABLES_DU_JEU.includes(table), `${NOMS[cle]} : insertion hors du jeu (${table || i.slice(0, 40)})`);
      assert.ok(/\bc_marque\b|p\.designation/.test(i), `${NOMS[cle]} : insertion sans marqueur dans ${table}`);
      assert.ok(/\bv_site\b/.test(i), `${NOMS[cle]} : insertion sans le site gardé dans ${table}`);
    }
  }
  assert.strictEqual(instructions(t.retrait, 'insert into').length, 0, 'le retrait ne doit rien insérer');
  // Les lignes de snapshot reprennent la désignation d'un produit marqué : la jointure l'exige.
  const lignes = instructions(t.volume, 'insert into').find(i => i.startsWith('insert into public.inventaire_decenium_snapshot_lignes'));
  assert.ok(lignes && /p\.designation like c_marque \|\| ' %'/.test(lignes) && /sn\.stock_filename like c_marque \|\| ' %'/.test(lignes),
    'les lignes de snapshot ne sont pas tirées des seuls produits et snapshots marqués');
}

// RÈGLE 4
function verifierRetraitSymetrique(t) {
  const v = instructions(t.volume, 'delete from');
  const r = instructions(t.retrait, 'delete from');
  assert.deepStrictEqual(r, v, 'le retrait et le retrait préalable du volume divergent');
}

// RÈGLE 5
function verifierSansEcriture(t) {
  const e = plat(t.egalite);
  for (const i of instructions(t.egalite, 'insert into')) {
    assert.ok(/^insert into egalite653_\w+ /.test(i), `égalité : insertion hors table temporaire (${i.slice(0, 50)})`);
  }
  for (const c of e.match(/\bcreate (?:temp )?table [^ ]+/g) || []) {
    assert.ok(/^create temp table egalite653_\w+$/.test(c), `égalité : table non temporaire (${c})`);
  }
  const eNu = e.replace(/ on commit drop\b/g, ' ');
  for (const interdit of ['delete from', 'update', 'truncate', 'drop', 'alter table', 'commit', 'grant', 'revoke']) {
    assert.ok(!new RegExp(`\\b${interdit}\\b`).test(eNu), `égalité : « ${interdit} » interdit`);
  }
  assert.ok(/rollback;\s*$/.test(e.trim()), 'égalité : ne finit pas par rollback');
  assert.ok(/\bbegin;/.test(e), 'égalité : pas de transaction');
  for (const cle of ['explain', 'part']) {
    const p = plat(t[cle]);
    assert.ok(/\bbegin read only;/.test(p), `${NOMS[cle]} : pas en lecture seule`);
    assert.ok(/rollback;\s*$/.test(p.trim()), `${NOMS[cle]} : ne finit pas par rollback`);
    for (const interdit of ['insert into', 'delete from', 'update', 'truncate', 'drop', 'alter', 'create', 'commit']) {
      assert.ok(!new RegExp(`\\b${interdit}\\b`).test(p), `${NOMS[cle]} : « ${interdit} » interdit`);
    }
  }
}

// RÈGLE 6
function verifierComparaison(t) {
  const e = plat(t.egalite);
  const iMig = e.indexOf('\\ir ../supabase/migrations/20261216120000_stock_etat_index.sql');
  const i0 = e.indexOf("insert into egalite653_j select 'j0', public.nexus_stock_lire_etat_donnees(");
  const i1 = e.indexOf("insert into egalite653_j select 'j1', public.nexus_stock_lire_etat_donnees(");
  const iOff = e.indexOf('set local enable_indexscan = off; set local enable_bitmapscan = off; set local enable_indexonlyscan = off;');
  const i2 = e.indexOf("insert into egalite653_j select 'j2', public.nexus_stock_lire_etat_donnees(");
  assert.ok(i0 >= 0 && iMig > i0 && i1 > iMig && iOff > i1 && i2 > iOff, 'égalité : J0, migration, J1, index interdits, J2 hors d\'ordre ou absents');
  assert.ok(/if \(select count\(distinct j\) from egalite653_j\) <> 1 or \(select count\(\*\) from egalite653_j\) <> 3 then raise exception 'egalite_rompue/.test(e),
    'égalité : le verdict ne rougit pas sur une différence');
  assert.ok(/if \(select count\(distinct \(releves, lignes, produits\)\) from egalite653_empreinte\) <> 1 then raise exception 'egalite_rompue/.test(e),
    'égalité : l\'invariance des tables lues n\'est pas exigée');
}

// RÈGLE 7
function verifierAucunSiteEnDur(t) {
  for (const [cle, src] of Object.entries(t)) {
    const p = plat(src);
    assert.ok(!/'vito-|'nexus-station|station-test'/.test(p), `${NOMS[cle]} : identifiant de site écrit en dur`);
    assert.ok(!/site(?:_id)?\s*=\s*'[^']*'/.test(p), `${NOMS[cle]} : site comparé à un littéral`);
  }
}

// RÈGLE 9
const DEFAUTS = [
  ['\\set part_avec_code_barres 0\n', 'part_avec_code_barres 0 par défaut'],
  ['\\set part_hors_produits 1\n', 'part_hors_produits 1 par défaut'],
  ['\\set nb_articles 2926\n', 'nb_articles 2926 par défaut'],
  ['\\set nb_jours 9\n', 'nb_jours 9 par défaut'],
  ['\\set nb_produits 123\n', 'nb_produits 123 par défaut'],
];
function verifierParametresMesures(t, migration) {
  const v = t.volume;
  for (const [attendu, nom] of DEFAUTS) assert.ok(v.includes(attendu), `volume : ${nom} absent`);
  assert.ok(!/0[.,]60\b/.test(v), 'volume : l\'hypothèse 0,60 est encore écrite');
  const p = plat(v);
  assert.ok(p.includes("if v_part_hors not between 0 and 1 then raise exception"), 'volume : part_hors_produits = 1 refusé');
  assert.ok(p.includes('v_nb_corresp := least(v_nb_produits, round(v_nb_articles * (1 - v_part_hors)))::int;'),
    'volume : la correspondance produit ne suit pas part_hors_produits');
  assert.ok(!/when g\.a <= v_nb_produits/.test(p), 'volume : un produit correspond encore sans passer par nb_corresp');
  assert.ok(p.includes('make_interval(mins => g.k) + make_interval(secs => g.a)'), 'volume : importe_le peut faire des ex aequo');
  assert.ok(v.includes('SECOND JEU, MIXTE, OPTIONNEL') && v.includes('-v part_avec_code_barres=0.5'),
    'volume : le jeu mixte optionnel n\'est pas documenté');
  assert.ok(migration.includes('Le retrait de I1 est une question posée') && migration.includes('pg_relation_size'),
    'migration : la question sur I1 et ce qu\'il faut mesurer ne sont pas écrits');
}

// RÈGLE 8
function verifierEmpreintes(contenus) {
  for (const [nom, blob] of Object.entries(BLOBS)) {
    assert.strictEqual(blobGit(contenus[nom]), blob, `${nom} a changé : une règle ou un résultat pourrait changer`);
  }
}

const t = lire();
const MIGRATION_LOT = '20261216120000_stock_etat_index.sql';
const contenus = Object.fromEntries(Object.keys(BLOBS).map(n => [n, fs.readFileSync(path.join(MIGRATIONS, n), 'utf8')]));
const regles = [
  ['RÈGLE 1 présence', () => verifierPresence(t)],
  ['RÈGLE 2 gardes avant écriture', () => verifierGardes(t)],
  ['RÈGLE 3 écritures marquées', () => verifierEcrituresMarquees(t)],
  ['RÈGLE 4 retrait symétrique', () => verifierRetraitSymetrique(t)],
  ['RÈGLE 5 égalité, explain et parts sans écriture', () => verifierSansEcriture(t)],
  ['RÈGLE 6 comparaison J0 J1 J2', () => verifierComparaison(t)],
  ['RÈGLE 7 aucun site en dur', () => verifierAucunSiteEnDur(t)],
  ['RÈGLE 8 migration et fonction inchangées', () => verifierEmpreintes(contenus)],
  ['RÈGLE 9 paramètres mesurés, jeu mixte, question I1', () => verifierParametresMesures(t, contenus[MIGRATION_LOT])],
];
for (const [nom, fn] of regles) testSync(nom, fn);

function remplacer(cle, avant, apres) {
  if (!t[cle].includes(avant)) throw new Error(`mutant inapplicable : « ${avant.slice(0, 60)} » absent de ${NOMS[cle]}`);
  return { ...t, [cle]: t[cle].replace(avant, apres) };
}
const mutants = [
  ['script de retrait absent', () => verifierPresence({ ...t, retrait: null })],
  ['garde G2 retirée du volume', () => verifierGardes(remplacer('volume', "if position('test' in lower(v_site)) = 0 then", 'if false then'))],
  ['garde G4 retirée du volume', () => verifierGardes(remplacer('volume', 'if v_non_marques_site > 0 then', 'if false then'))],
  ['garde G5 relâchée', () => verifierGardes(remplacer('volume', 'if v_non_marques_base >= 1000 then', 'if v_non_marques_base >= 1000000 then'))],
  ['confirmation retirée du retrait', () => verifierGardes(remplacer('retrait', 'if v_confirmer is distinct from v_site then', 'if false then'))],
  ['site en dur dans l\'égalité', () => verifierGardes(remplacer('egalite', ":'site_test', true)", "'x', true)"))],
  ['suppression sans marqueur', () => verifierEcrituresMarquees(remplacer('retrait', "s.site = v_site and s.categorie = c_marque and s.article like c_marque || ' %';", 's.site = v_site;'))],
  ['suppression sans site', () => verifierEcrituresMarquees(remplacer('retrait', "where p.site = v_site and p.designation like c_marque || ' %';", "where p.designation like c_marque || ' %';"))],
  ['mise à jour glissée', () => verifierEcrituresMarquees(remplacer('volume', 'commit;', 'update public.stock_releves set quantite_reelle = 0;\ncommit;'))],
  ['insertion hors du jeu', () => verifierEcrituresMarquees(remplacer('volume', 'commit;', "insert into public.inventaire_comptages (site) select v_site || c_marque;\ncommit;"))],
  ['retrait qui oublie les lignes de snapshot', () => verifierRetraitSymetrique(remplacer('retrait', "where l.site = v_site and l.designation_brute like c_marque || ' %'", "where l.site = v_site and l.designation_brute like c_marque || '%'"))],
  ['égalité qui valide', () => verifierSansEcriture(remplacer('egalite', '\nrollback;\n', '\ncommit;\n'))],
  ['égalité qui supprime', () => verifierSansEcriture(remplacer('egalite', '\nrollback;\n', '\ndelete from public.stock_releves;\nrollback;\n'))],
  ['égalité qui crée une table durable', () => verifierSansEcriture(remplacer('egalite', 'create temp table egalite653_j on commit drop', 'create table egalite653_j'))],
  ['explain hors lecture seule', () => verifierSansEcriture(remplacer('explain', 'begin read only;', 'begin;'))],
  ['parts qui écrivent', () => verifierSansEcriture(remplacer('part', 'rollback;', "insert into public.stock_releves (site) values ('x');\nrollback;"))],
  ['J2 sans interdiction des index', () => verifierComparaison(remplacer('egalite', 'set local enable_bitmapscan = off;', ''))],
  ['migration non rejouée', () => verifierComparaison(remplacer('egalite', '\\ir ../supabase/migrations/20261216120000_stock_etat_index.sql', ''))],
  ['verdict muet', () => verifierComparaison(remplacer('egalite', "raise exception 'EGALITE_ROMPUE : le JSON", "raise notice 'EGALITE_ROMPUE : le JSON"))],
  ['site réel en dur', () => verifierAucunSiteEnDur(remplacer('volume', "current_setting('volume653.site')", "'vito-x'"))],
  ['site de test en dur', () => verifierAucunSiteEnDur(remplacer('part', "where site = :'site' and quantite_theorique", "where site = 'quelconque' and quantite_theorique"))],
  ['migration modifiée', () => verifierEmpreintes({ ...contenus, '20261216120000_stock_etat_index.sql': contenus['20261216120000_stock_etat_index.sql'] + '\n' })],
  ['fonction modifiée', () => verifierEmpreintes({ ...contenus, '20260831134506_stock_rpc_optimisee_sans_vue_lente.sql': contenus['20260831134506_stock_rpc_optimisee_sans_vue_lente.sql'].replace('limit 1', 'limit 2') })],
  ['défaut part_avec_code_barres remis à 0.60', () => verifierParametresMesures(remplacer('volume', '\\set part_avec_code_barres 0\n', '\\set part_avec_code_barres 0.60\n'), contenus[MIGRATION_LOT])],
  ['défaut part_hors_produits remis à 0.50', () => verifierParametresMesures(remplacer('volume', '\\set part_hors_produits 1\n', '\\set part_hors_produits 0.50\n'), contenus[MIGRATION_LOT])],
  ['défaut nb_jours changé', () => verifierParametresMesures(remplacer('volume', '\\set nb_jours 9\n', '\\set nb_jours 1\n'), contenus[MIGRATION_LOT])],
  ['hypothèse 0,60 réécrite en commentaire', () => verifierParametresMesures(remplacer('volume', '-- FORME DU JEU :', '-- part_avec_code_barres = 0.60 (hypothèse)\n-- FORME DU JEU :'), contenus[MIGRATION_LOT])],
  ['part_hors_produits = 1 refusé', () => verifierParametresMesures(remplacer('volume', 'if v_part_hors not between 0 and 1 then', 'if v_part_hors < 0 or v_part_hors >= 1 then'), contenus[MIGRATION_LOT])],
  ['correspondance qui ignore part_hors_produits', () => verifierParametresMesures(remplacer('volume', 'least(v_nb_produits, round(v_nb_articles * (1 - v_part_hors)))::int', 'least(v_nb_produits, v_nb_articles)'), contenus[MIGRATION_LOT])],
  ['passe retirée de importe_le (ex aequo)', () => verifierParametresMesures(remplacer('volume', '+ make_interval(mins => g.k) ', ''), contenus[MIGRATION_LOT])],
  ['jeu mixte non documenté', () => verifierParametresMesures(remplacer('volume', 'SECOND JEU, MIXTE, OPTIONNEL', 'SECOND JEU'), contenus[MIGRATION_LOT])],
  ['question I1 retirée de la migration', () => verifierParametresMesures(t, contenus[MIGRATION_LOT].replace('Le retrait de I1 est une question posée', 'I1 est retiré'))],
];
for (const [nom, fn] of mutants) {
  testSync(`mutant refusé : ${nom}`, () => assert.throws(fn, assert.AssertionError));
}
