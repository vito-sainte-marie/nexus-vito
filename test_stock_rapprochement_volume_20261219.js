'use strict';

// Épreuve des outils de mesure de STOCK-RAPPROCHEMENT, incrément « base » (migration 20261219120000,
// revue Guardian 7851763589) :
//   outils/stock-rapprochement-volume-test.sql     volume fictif sur deux sites de test (écrit, marqué)
//   outils/stock-rapprochement-volume-retrait.sql  retrait de toutes et seulement ses lignes
//   outils/stock-rapprochement-egalite-json.sql    égalité et rapprochement du JSON (annulé)
//   outils/stock-rapprochement-explain.sql         plan et durée (lecture seule)
//
// Ce canal n'a accès à aucune base : l'épreuve ne joue pas les scripts, elle garde leur forme.
//
//   RÈGLE 1. Les quatre scripts existent.
//   RÈGLE 2. Les scripts qui écrivent ou créent s'arrêtent sur la garde avant toute écriture : site
//            fourni et confirmé (G1), « test » dans l'identifiant (G2), site connu (G3). Le volume et
//            le retrait l'exigent aussi du site B, et exigent B différent de A ; le volume ajoute G4
//            (aucun relevé non marqué sur A ni B) et G5 (moins de 1 000 relevés non marqués en base).
//   RÈGLE 3. Le volume et le retrait n'écrivent que dans les sept tables du jeu (et la table
//            temporaire des articles) ; chaque suppression porte le site ET le marqueur ; aucune mise
//            à jour, troncature, destruction ou modification de structure ; chaque insertion porte le
//            marqueur et un site gardé ; les ventes fictives sont datées de l'an 2000.
//   RÈGLE 4. Le retrait supprime exactement ce que le volume retire avant d'écrire.
//   RÈGLE 5. L'égalité n'écrit que dans ses tables temporaires et finit par rollback ; l'explain est
//            en lecture seule et finit par rollback.
//   RÈGLE 6. L'égalité compare J0, J1 (migration du lot jouée dans la transaction) et J2 (parcours
//            d'index interdits), et rougit sur EGALITE_ROMPUE, RAPPROCHEMENT_INATTENDU,
//            AMBIGU_AVEC_STOCK et RAPPROCHEMENT_AUTRE_SITE ; le rapprochement attendu suit les sept
//            classes du volume.
//   RÈGLE 7. Aucun identifiant de site n'est écrit en dur.
//   RÈGLE 8. La migration du lot et l'index #653 gardent leur empreinte Git.
//   RÈGLE 9. Les valeurs par défaut sont celles mesurées par Guardian pour #653 ; nb_lignes_ventes est
//            déclaré non mesuré ; nb_releves couvre chaque article.
//   RÈGLE 10. Le jeu porte les cas exigés : vente d'un autre site, ambigu, produits sans code-barres,
//            code-barres trouvé par les ventes, rapprochement par le nom seul, casse.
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
  volume: 'stock-rapprochement-volume-test.sql',
  retrait: 'stock-rapprochement-volume-retrait.sql',
  egalite: 'stock-rapprochement-egalite-json.sql',
  explain: 'stock-rapprochement-explain.sql',
};
const MIGRATION_LOT = '20261219120000_stock_rapprochement.sql';
const BLOBS = {
  [MIGRATION_LOT]: 'db5f4aa142ead636f5d48934d750a7b7f624d0b6',
  '20261216120000_stock_etat_index.sql': '26e1e5a0f3a1a85b89afde77bbcbf828cb55c470',
};
const TABLES_DU_JEU = [
  'stock_releves', 'products', 'inventaire_zone_produit', 'inventaire_categories', 'inventaire_zones',
  'inventaire_decenium_snapshots', 'inventaire_decenium_snapshot_lignes',
];
const TEMPORAIRES_VOLUME = ['volumesr_articles'];

function testSync(nom, fn) {
  try { fn(); console.log(`OK : ${nom}`); }
  catch (e) { console.error(`FAIL : ${nom}\n  ${e.stack}`); process.exitCode = 1; }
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
const GARDES_B = [
  [/if coalesce\(btrim\(v_site_b\), ''\) = '' then raise exception 'arret g1/, 'G1 site B vide'],
  [/if v_confirmer_b is distinct from v_site_b then raise exception 'arret g1/, 'G1 confirmation B'],
  [/if v_site_b = v_site then raise exception 'arret g1/, 'G1 B différent de A'],
  [/if position\('test' in lower\(v_site_b\)\) = 0 then raise exception 'arret g2/, 'G2 « test » sur B'],
  [/if not exists \(select 1 from public\.sites where site_id = v_site_b\) then raise exception 'arret g3/, 'G3 site B connu'],
];
const GARDES_VOLUME = [
  [/where s\.site in \(v_site, v_site_b\) and not \(s\.categorie is not distinct from c_marque and s\.article like c_marque \|\| ' %'\); if v_non_marques_site > 0 then raise exception 'arret g4/, 'G4 sites A et B sans relevé non marqué'],
  [/if v_non_marques_base >= 1000 then raise exception 'arret g5/, 'G5 base de test'],
];
function premiereEcriture(p) {
  const m = p.match(/\b(delete from|insert into|create index|create temp table)\b/);
  return m ? m.index : Infinity;
}
function verifierGardes(t) {
  for (const cle of ['volume', 'retrait', 'egalite']) {
    const p = plat(t[cle]);
    let gardes = GARDES_COMMUNES;
    if (cle !== 'egalite') gardes = gardes.concat(GARDES_B);
    if (cle === 'volume') gardes = gardes.concat(GARDES_VOLUME);
    const ecrit = premiereEcriture(p);
    for (const [re, nom] of gardes) {
      const m = p.match(re);
      assert.ok(m, `${NOMS[cle]} : garde ${nom} absente`);
      assert.ok(m.index < ecrit, `${NOMS[cle]} : garde ${nom} placée après une écriture`);
    }
    assert.ok(/\\set on_error_stop on/.test(p), `${NOMS[cle]} : ON_ERROR_STOP absent`);
    assert.ok(p.includes("set_config('") && p.includes(":'site_test'") && p.includes(":'confirmer_site'"),
      `${NOMS[cle]} : le site n'est pas lu en paramètre`);
    if (cle !== 'egalite') {
      assert.ok(p.includes(":'site_test_b'") && p.includes(":'confirmer_site_b'"),
        `${NOMS[cle]} : le site B n'est pas lu en paramètre`);
    }
  }
}

// RÈGLE 3
const S = 'v_site(?:_b)?';
const MARQUEUR_PAR_TABLE = {
  stock_releves: new RegExp(`s\\.site = ${S} and s\\.categorie = c_marque and s\\.article like c_marque \\|\\| ' %'`),
  products: new RegExp(`pr\\.site = ${S} and pr\\.categorie = c_marque and pr\\.article like c_marque \\|\\| ' %'`),
  inventaire_zone_produit: /p\.site = v_site and p\.designation like c_marque \|\| ' %'/,
  inventaire_categories: /c\.site = v_site and c\.nom = c_marque/,
  inventaire_zones: /z\.site = v_site and z\.code = lower\(c_marque\) and z\.nom = c_marque/,
  inventaire_decenium_snapshots: /s\.site = v_site and s\.stock_filename like c_marque \|\| ' %'/,
  inventaire_decenium_snapshot_lignes: /l\.site = v_site and l\.designation_brute like c_marque \|\| ' %' and l\.snapshot_id in \(select s\.id from public\.inventaire_decenium_snapshots s where s\.site = v_site and s\.stock_filename like c_marque \|\| ' %'\)/,
};
function verifierEcrituresMarquees(t) {
  for (const cle of ['volume', 'retrait']) {
    const p = plat(t[cle]);
    assert.ok(/c_marque constant text := 'volume-sr'/.test(p), `${NOMS[cle]} : marqueur non déclaré`);
    const pNu = p.replace(/ on commit drop\b/g, ' ');
    for (const interdit of ['update', 'truncate', 'drop', 'alter', 'grant', 'revoke', 'disable trigger']) {
      assert.ok(!new RegExp(`\\b${interdit}\\b`).test(pNu), `${NOMS[cle]} : « ${interdit} » interdit`);
    }
    for (const c of p.match(/\bcreate (?:temp )?table [^ ]+/g) || []) {
      assert.ok(TEMPORAIRES_VOLUME.some(n => c === `create temp table ${n}`), `${NOMS[cle]} : table non temporaire (${c})`);
    }
    const suppressions = instructions(t[cle], 'delete from');
    assert.strictEqual(suppressions.length, 9, `${NOMS[cle]} : neuf suppressions attendues, ${suppressions.length} trouvées`);
    for (const d of suppressions) {
      const table = (d.match(/^delete from public\.(\w+)/) || [])[1];
      assert.ok(TABLES_DU_JEU.includes(table), `${NOMS[cle]} : suppression hors du jeu (${table || d.slice(0, 40)})`);
      assert.ok(MARQUEUR_PAR_TABLE[table].test(d), `${NOMS[cle]} : suppression sans site ET marqueur sur ${table}`);
    }
    for (const site of ['v_site', 'v_site_b']) {
      for (const table of ['stock_releves', 'products']) {
        assert.ok(suppressions.some(d => d.startsWith(`delete from public.${table} `) && d.includes(`.site = ${site} and`)),
          `${NOMS[cle]} : ${table} n'est pas retiré sur ${site}`);
      }
    }
    for (const i of instructions(t[cle], 'insert into')) {
      const pub = (i.match(/^insert into public\.(\w+)/) || [])[1];
      const temp = (i.match(/^insert into (\w+) /) || [])[1];
      const table = pub || temp;
      assert.ok(pub ? TABLES_DU_JEU.includes(pub) : TEMPORAIRES_VOLUME.includes(temp),
        `${NOMS[cle]} : insertion hors du jeu (${table || i.slice(0, 40)})`);
      assert.ok(/\bc_marque\b|p\.designation/.test(i), `${NOMS[cle]} : insertion sans marqueur dans ${table}`);
      if (pub) assert.ok(/\bv_site(?:_b)?\b/.test(i), `${NOMS[cle]} : insertion sans le site gardé dans ${table}`);
      if (pub === 'products') {
        const annees = (i.match(/make_date\((\d+),/g) || []).map(x => x.slice(10, -1));
        assert.ok(annees.length > 0 && annees.every(a => a === '2000'),
          `${NOMS[cle]} : vente fictive hors de l'an 2000 (${annees.join(', ') || 'aucune date'})`);
      }
    }
  }
  assert.strictEqual(instructions(t.retrait, 'insert into').length, 0, 'le retrait ne doit rien insérer');
  const lignes = instructions(t.volume, 'insert into').find(i => i.startsWith('insert into public.inventaire_decenium_snapshot_lignes'));
  assert.ok(lignes && /p\.designation like c_marque \|\| ' %'/.test(lignes) && /sn\.stock_filename like c_marque \|\| ' %'/.test(lignes),
    'les lignes de snapshot ne sont pas tirées des seuls produits et snapshots marqués');
  for (const cle of ['volume', 'retrait']) {
    assert.ok(t[cle].includes('produits_retrait_demande (20261203110000 l.16-43)'),
      `${NOMS[cle]} : le déclencheur de suppression des ventes n'est pas documenté`);
  }
  assert.ok(t.volume.includes('produits_import_demande (20261201100000 l.384-415)'),
    'volume : le déclencheur d\'insertion des ventes n\'est pas documenté');
}

// RÈGLE 4
function verifierRetraitSymetrique(t) {
  assert.deepStrictEqual(instructions(t.retrait, 'delete from'), instructions(t.volume, 'delete from'),
    'le retrait et le retrait préalable du volume divergent');
}

// RÈGLE 5
function verifierSansEcriture(t) {
  const e = plat(t.egalite);
  for (const i of instructions(t.egalite, 'insert into')) {
    assert.ok(/^insert into egalitesr_\w+ /.test(i), `égalité : insertion hors table temporaire (${i.slice(0, 50)})`);
  }
  const tables = e.match(/\bcreate (?:temp )?table [^ ]+/g) || [];
  assert.ok(tables.length > 0, 'égalité : aucune table temporaire');
  for (const c of tables) {
    assert.ok(/^create temp table egalitesr_\w+$/.test(c), `égalité : table non temporaire (${c})`);
  }
  // Chaque table temporaire disparaît avec la transaction ; ON COMMIT se place après les colonnes.
  for (const c of e.match(/\bcreate temp table egalitesr_\w+ [^;]*;/g) || []) {
    assert.ok(/^create temp table egalitesr_\w+ (?:on commit drop as |\([^;]*\) on commit drop;$)/.test(c),
      `égalité : table temporaire sans « on commit drop » bien placé (${c.slice(0, 60)})`);
  }
  const eNu = e.replace(/ on commit drop\b/g, ' ');
  for (const interdit of ['delete from', 'update', 'truncate', 'drop', 'alter table', 'commit', 'grant', 'revoke']) {
    assert.ok(!new RegExp(`\\b${interdit}\\b`).test(eNu), `égalité : « ${interdit} » interdit`);
  }
  assert.ok(/rollback;\s*$/.test(e.trim()), 'égalité : ne finit pas par rollback');
  assert.ok(/\bbegin;/.test(e), 'égalité : pas de transaction');
  const p = plat(t.explain);
  assert.ok(/\bbegin read only;/.test(p), `${NOMS.explain} : pas en lecture seule`);
  assert.ok(/rollback;\s*$/.test(p.trim()), `${NOMS.explain} : ne finit pas par rollback`);
  for (const interdit of ['insert into', 'delete from', 'update', 'truncate', 'drop', 'alter', 'create', 'commit']) {
    assert.ok(!new RegExp(`\\b${interdit}\\b`).test(p), `${NOMS.explain} : « ${interdit} » interdit`);
  }
}

// RÈGLE 6
const VERDICTS = [
  [/if \(select count\(\*\) from egalitesr_j\) <> 3 or \(select j from egalitesr_j where etape = 'j1'\) is distinct from \(select j from egalitesr_j where etape = 'j2'\) then raise exception 'egalite_rompue/, 'J1 = J2'],
  [/if \(select fonction_du_lot_a_l_entree from egalitesr_entree\) and \(select j from egalitesr_j where etape = 'j0'\) is distinct from \(select j from egalitesr_j where etape = 'j1'\) then raise exception 'egalite_rompue/, 'J0 = J1 au second passage'],
  [/if \(select count\(distinct \(releves, lignes, produits, ventes\)\) from egalitesr_empreinte\) <> 1 then raise exception 'egalite_rompue/, 'tables lues inchangées'],
  [/if not exists \(select 1 from egalitesr_attendu\) then raise exception 'rapprochement_inattendu/, 'produits fictifs présents'],
  [/if exists \(select 1 from egalitesr_attendu where obtenu is distinct from attendu\) then raise exception 'rapprochement_inattendu/, 'classes attendues'],
  [/if exists \(select 1 from egalitesr_attendu where obtenu = 'ambigu' and import_id is not null\) then raise exception 'ambigu_avec_stock/, 'ambigu sans stock'],
  [/and not exists \(select 1 from public\.stock_releves s where s\.id::text = e\.v ->> 'stock_theorique_import_id' and s\.site = current_setting\('egalitesr\.site'\)\)\) then raise exception 'rapprochement_autre_site/, 'relevés du site'],
];
const CLASSES = "(array['code_barres', 'code_barres_ventes', 'ambigu', 'nom', 'nom', 'aucun', 'aucun']) [((substring(e.v ->> 'designation' from '([0-9]+)$')::int - 1) % 7) + 1] attendu";
function verifierComparaison(t) {
  const e = plat(t.egalite);
  const iMig = e.indexOf(`\\ir ../supabase/migrations/${MIGRATION_LOT}`);
  const i0 = e.indexOf("insert into egalitesr_j select 'j0', public.nexus_stock_lire_etat_donnees(");
  const i1 = e.indexOf("insert into egalitesr_j select 'j1', public.nexus_stock_lire_etat_donnees(");
  const iOff = e.indexOf('set local enable_indexscan = off; set local enable_bitmapscan = off; set local enable_indexonlyscan = off;');
  const i2 = e.indexOf("insert into egalitesr_j select 'j2', public.nexus_stock_lire_etat_donnees(");
  const iApres = e.indexOf("insert into egalitesr_empreinte select 'apres'");
  assert.ok(i0 >= 0 && iMig > i0 && i1 > iMig && iOff > i1 && i2 > iOff && iApres > i2,
    'égalité : J0, migration, J1, index interdits, J2, empreinte de sortie hors d\'ordre ou absents');
  for (const [re, nom] of VERDICTS) assert.ok(re.test(e), `égalité : verdict ${nom} absent ou muet`);
  assert.ok(e.includes(CLASSES), 'égalité : le rapprochement attendu ne suit plus les sept classes du volume');
  assert.ok(t.egalite.includes('Seul le second passage est\n-- probant'), 'égalité : les deux passages ne sont pas documentés');
}

// RÈGLE 7
function verifierAucunSiteEnDur(t) {
  for (const [cle, src] of Object.entries(t)) {
    const p = plat(src);
    for (const m of p.match(/\bv_site(?:_b)? text := [^;]*;/g) || []) {
      assert.ok(/^v_site(?:_b)? text := current_setting\('(?:volumesr|egalitesr)\.site(?:_b)?'\);$/.test(m), `${NOMS[cle]} : site non lu en paramètre (${m})`);
    }
    assert.ok(!/site(?:_id)?\s*=\s*'[^']*'/.test(p), `${NOMS[cle]} : site comparé à un littéral`);
    assert.ok(!/\bsite in \('/.test(p), `${NOMS[cle]} : site comparé à une liste de littéraux`);
  }
}

// RÈGLE 8
function verifierEmpreintes(contenus) {
  for (const [nom, blob] of Object.entries(BLOBS)) {
    assert.strictEqual(blobGit(contenus[nom]), blob, `${nom} a changé : une règle ou un résultat pourrait changer`);
  }
}

// RÈGLE 9
const DEFAUTS = [
  ['\\set nb_releves 28000\n', 'nb_releves 28000'],
  ['\\set nb_articles 2926\n', 'nb_articles 2926'],
  ['\\set nb_jours 9\n', 'nb_jours 9'],
  ['\\set nb_produits 123\n', 'nb_produits 123'],
  ['\\set nb_lignes_snapshot 5700\n', 'nb_lignes_snapshot 5700'],
  ['\\set nb_lignes_ventes 20000\n', 'nb_lignes_ventes 20000'],
];
function verifierParametres(t) {
  const v = t.volume;
  for (const [attendu, nom] of DEFAUTS) assert.ok(v.includes(attendu), `volume : défaut ${nom} absent`);
  assert.ok(v.includes('nb_lignes_ventes = 20000 n\'est PAS mesuré'), 'volume : nb_lignes_ventes présenté comme mesuré');
  const p = plat(v);
  assert.ok(p.includes('if v_nb_releves < v_nb_articles then raise exception'), 'volume : un article peut n\'avoir aucun relevé');
  assert.ok(p.includes('if v_nb_produits not between 7 and 2000 then raise exception'), 'volume : moins de sept produits, une classe peut manquer');
  assert.ok(p.includes('make_interval(mins => g.k) + make_interval(secs => g.j)'), 'volume : importe_le peut faire des ex aequo');
}

// RÈGLE 10
const JEU = [
  ["case when (a - 1) % 7 in (0, 1, 2, 4, 5) then '0719' || lpad(a::text, 9, '0') end", 'produits sans code-barres (classes 3 et 6)'],
  ["select c_marque || ' vente ' || lpad(a::text, 4, '0') || ' bis', '0719' || lpad(a::text, 9, '0') from generate_series(1, v_nb_produits) a where (a - 1) % 7 = 2) v", 'second nom de vente sous le même code-barres (ambigu)'],
  ["upper(c_marque || ' produit ' || lpad(a::text, 4, '0'))", 'désignation relevée en capitales (casse)'],
  ["select v_site_b, make_date(2000, 1, 1), make_date(2000, 1, 31), c_marque, c_marque || ' hors 00001', '0719' || lpad(a::text, 9, '0'), 1 from generate_series(1, v_nb_produits) a where (a - 1) % 7 = 5;", 'vente du site B sous un nom relevé sur A'],
  ["from generate_series(1, v_nb_produits) a where (a - 1) % 7 in (5, 6);", 'relevés du site B sur les désignations AUCUN et CASSE'],
  ["case when ar.varie and g.k % 2 = 0 then replace(ar.article, ' ', ' ') || ' ' else ar.article end", 'espaces variés dans les relevés'],
];
function verifierJeu(t) {
  const p = plat(t.volume);
  for (const [attendu, nom] of JEU) assert.ok(p.includes(attendu), `volume : cas absent du jeu, ${nom}`);
}

const t = lire();
const contenus = Object.fromEntries(Object.keys(BLOBS).map(n => [n, fs.readFileSync(path.join(MIGRATIONS, n), 'utf8')]));
const regles = [
  ['RÈGLE 1 présence', () => verifierPresence(t)],
  ['RÈGLE 2 gardes avant écriture, A et B', () => verifierGardes(t)],
  ['RÈGLE 3 écritures marquées, ventes de l\'an 2000', () => verifierEcrituresMarquees(t)],
  ['RÈGLE 4 retrait symétrique', () => verifierRetraitSymetrique(t)],
  ['RÈGLE 5 égalité et explain sans écriture', () => verifierSansEcriture(t)],
  ['RÈGLE 6 comparaison J0 J1 J2 et verdicts', () => verifierComparaison(t)],
  ['RÈGLE 7 aucun site en dur', () => verifierAucunSiteEnDur(t)],
  ['RÈGLE 8 migration du lot et index #653 inchangés', () => verifierEmpreintes(contenus)],
  ['RÈGLE 9 paramètres', () => verifierParametres(t)],
  ['RÈGLE 10 cas du jeu', () => verifierJeu(t)],
];
for (const [nom, fn] of regles) testSync(nom, fn);

function remplacer(cle, avant, apres) {
  if (!t[cle].includes(avant)) throw new Error(`mutant inapplicable : « ${avant.slice(0, 60)} » absent de ${NOMS[cle]}`);
  return { ...t, [cle]: t[cle].replace(avant, apres) };
}
const mutants = [
  ['script d\'égalité absent', () => verifierPresence({ ...t, egalite: null })],
  ['garde G2 retirée du volume', () => verifierGardes(remplacer('volume', "if position('test' in lower(v_site)) = 0 then", 'if false then'))],
  ['garde G2 du site B retirée du retrait', () => verifierGardes(remplacer('retrait', "if position('test' in lower(v_site_b)) = 0 then", 'if false then'))],
  ['garde A différent de B retirée du volume', () => verifierGardes(remplacer('volume', 'if v_site_b = v_site then', 'if false then'))],
  ['garde G3 du site B retirée du volume', () => verifierGardes(remplacer('volume', 'where site_id = v_site_b) then', 'where site_id = v_site) then'))],
  ['G4 limitée au site A', () => verifierGardes(remplacer('volume', 'where s.site in (v_site, v_site_b)', 'where s.site = v_site'))],
  ['garde G5 relâchée', () => verifierGardes(remplacer('volume', 'if v_non_marques_base >= 1000 then', 'if v_non_marques_base >= 1000000 then'))],
  ['confirmation B retirée du retrait', () => verifierGardes(remplacer('retrait', 'if v_confirmer_b is distinct from v_site_b then', 'if false then'))],
  ['site en dur dans l\'égalité', () => verifierGardes(remplacer('egalite', ":'site_test', true)", "'x', true)"))],
  ['ventes supprimées sans site', () => verifierEcrituresMarquees(remplacer('retrait', "where pr.site = v_site_b and pr.categorie = c_marque", 'where pr.categorie = c_marque'))],
  ['ventes supprimées sans marqueur', () => verifierEcrituresMarquees(remplacer('retrait', "where pr.site = v_site and pr.categorie = c_marque and pr.article like c_marque || ' %';", 'where pr.site = v_site;'))],
  ['ventes du site B jamais retirées par le volume', () => verifierEcrituresMarquees(remplacer('volume', 'where pr.site = v_site_b and pr.categorie', 'where pr.site = v_site and pr.categorie'))],
  ['relevés du site B jamais retirés', () => verifierEcrituresMarquees(remplacer('retrait', 'where s.site = v_site_b and s.categorie', 'where s.site = v_site and s.categorie'))],
  ['mise à jour glissée', () => verifierEcrituresMarquees(remplacer('volume', '\ncommit;', '\nupdate public.products set quantite = 0;\ncommit;'))],
  ['insertion hors du jeu', () => verifierEcrituresMarquees(remplacer('volume', '\ncommit;', "\ninsert into public.inventaire_comptages (site) select v_site || c_marque;\ncommit;"))],
  ['table de travail durable', () => verifierEcrituresMarquees(remplacer('volume', 'create temp table volumesr_articles', 'create table volumesr_articles'))],
  ['vente fictive datée de 2026', () => verifierEcrituresMarquees(remplacer('volume', 'select v_site_b, make_date(2000, 1, 1), make_date(2000, 1, 31)', 'select v_site_b, make_date(2026, 1, 1), make_date(2026, 1, 31)'))],
  ['déclencheur de suppression non documenté', () => verifierEcrituresMarquees(remplacer('retrait', 'produits_retrait_demande (20261203110000 l.16-43)', 'un déclencheur'))],
  ['retrait qui oublie les ventes du site B', () => verifierRetraitSymetrique(remplacer('retrait', "where pr.site = v_site_b and pr.categorie = c_marque and pr.article like c_marque || ' %';", "where pr.site = v_site_b and pr.categorie = c_marque and pr.article like c_marque || ' x%';"))],
  ['égalité qui valide', () => verifierSansEcriture(remplacer('egalite', '\nrollback;\n', '\ncommit;\n'))],
  ['égalité qui supprime', () => verifierSansEcriture(remplacer('egalite', '\nrollback;\n', '\ndelete from public.products;\nrollback;\n'))],
  ['égalité qui crée une table durable', () => verifierSansEcriture(remplacer('egalite', 'create temp table egalitesr_j (', 'create table egalitesr_j ('))],
  ['ON COMMIT placé avant les colonnes', () => verifierSansEcriture(remplacer('egalite', 'create temp table egalitesr_j (etape text primary key, j jsonb not null) on commit drop;', 'create temp table egalitesr_j on commit drop (etape text primary key, j jsonb not null);'))],
  ['explain hors lecture seule', () => verifierSansEcriture(remplacer('explain', 'begin read only;', 'begin;'))],
  ['J2 sans interdiction des index', () => verifierComparaison(remplacer('egalite', 'set local enable_bitmapscan = off;', ''))],
  ['migration du lot non rejouée', () => verifierComparaison(remplacer('egalite', `\\ir ../supabase/migrations/${MIGRATION_LOT}`, '\\ir ../supabase/migrations/20261216120000_stock_etat_index.sql'))],
  ['verdict J1 = J2 muet', () => verifierComparaison(remplacer('egalite', "raise exception 'EGALITE_ROMPUE : le JSON", "raise notice 'EGALITE_ROMPUE : le JSON"))],
  ['ventes absentes de l\'empreinte', () => verifierComparaison(remplacer('egalite', 'count(distinct (releves, lignes, produits, ventes)) from egalitesr_empreinte) <> 1', 'count(distinct (releves, lignes, produits)) from egalitesr_empreinte) <> 1'))],
  ['verdict ambigu muet', () => verifierComparaison(remplacer('egalite', "raise exception 'AMBIGU_AVEC_STOCK", "raise notice 'AMBIGU_AVEC_STOCK"))],
  ['verdict autre site sans filtre de site', () => verifierComparaison(remplacer('egalite', "\n                                   and s.site = current_setting('egalitesr.site'))) then", ')) then'))],
  ['classe CASSE attendue en nom', () => verifierComparaison(remplacer('egalite', "'nom', 'nom', 'aucun', 'aucun'", "'nom', 'nom', 'aucun', 'nom'"))],
  ['site écrit en dur dans le volume', () => verifierAucunSiteEnDur(remplacer('volume', "v_site_b text := current_setting('volumesr.site_b');", "v_site_b text := 'site-test-x';"))],
  ['site de test en dur', () => verifierAucunSiteEnDur(remplacer('egalite', "where l.site = current_setting('egalitesr.site')) lignes", "where l.site = 'quelconque') lignes"))],
  ['migration du lot modifiée', () => verifierEmpreintes({ ...contenus, [MIGRATION_LOT]: contenus[MIGRATION_LOT] + '\n' })],
  ['index #653 modifié', () => verifierEmpreintes({ ...contenus, '20261216120000_stock_etat_index.sql': contenus['20261216120000_stock_etat_index.sql'].replace('create index', 'create unique index') })],
  ['défaut nb_jours changé', () => verifierParametres(remplacer('volume', '\\set nb_jours 9\n', '\\set nb_jours 1\n'))],
  ['nb_lignes_ventes présenté comme mesuré', () => verifierParametres(remplacer('volume', 'nb_lignes_ventes = 20000 n\'est PAS mesuré', 'nb_lignes_ventes = 20000 est mesuré'))],
  ['borne nb_releves retirée', () => verifierParametres(remplacer('volume', 'if v_nb_releves < v_nb_articles then', 'if false then'))],
  ['ambigu retiré du jeu', () => verifierJeu(remplacer('volume', "select c_marque || ' vente ' || lpad(a::text, 4, '0') || ' bis', '0719'", "select c_marque || ' vente ' || lpad(a::text, 4, '0') || ' bis', '0729'"))],
  ['vente du site B retirée du jeu', () => verifierJeu(remplacer('volume', "select v_site_b, make_date(2000, 1, 1)", "select v_site, make_date(2000, 1, 1)"))],
  ['casse retirée du jeu', () => verifierJeu(remplacer('volume', "upper(c_marque || ' produit '", "(c_marque || ' produit '"))],
];
for (const [nom, fn] of mutants) {
  testSync(`mutant refusé : ${nom}`, () => assert.throws(fn, assert.AssertionError));
}
