'use strict';

// Épreuve de forme de `supabase/migrations/20261216120000_stock_etat_index.sql`
// (lot STOCK-ETAT-INDEX, Guardian #409, 7791998565 et 7792212315).
//
// Ce canal n'a accès à aucune base : cette épreuve ne dit pas que le
// planificateur prendra les index (cela se mesure sur Test, par explain). Elle
// garde ce que la forme du fichier peut garantir :
//
//   RÈGLE 1. Un index sur expression ne sert que si son expression est
//            identique à celle de la requête. Les expressions de I1 et I2 sont
//            donc EXTRAITES de la fonction (20260831134506, l.48-49) et non
//            recopiées à la main : si la fonction change, l'épreuve rougit.
//   RÈGLE 2. Le lot contient exactement trois index et rien d'autre : ni
//            fonction, ni droit, ni politique, ni écriture de données, ni DDL
//            destructif, ni concurrently (interdit dans une transaction).
//   RÈGLE 3. La fonction et son enveloppe ne changent pas : leurs fichiers
//            gardent leur empreinte Git.
//   RÈGLE 4. L'attente du verrou est bornée (set local lock_timeout = '3s').
//
// Chaque règle est éprouvée par des mutants : une copie altérée du fichier,
// en mémoire, que la vérification DOIT refuser.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const assert = require('assert');

const MIGRATIONS = path.join(__dirname, 'supabase', 'migrations');
const FICHIER = path.join(MIGRATIONS, '20261216120000_stock_etat_index.sql');
const FONCTION = path.join(MIGRATIONS, '20260831134506_stock_rpc_optimisee_sans_vue_lente.sql');
const ENVELOPPE = path.join(MIGRATIONS, '20260904175723_verrouiller_rpc_stock_par_site.sql');

// Empreintes Git (git hash-object) des deux fichiers au moment du lot.
const BLOB_FONCTION = '23a85f9d42680e877e129c327125862424fb5e10';
const BLOB_ENVELOPPE = '13f565aad2c610c02f462c02298fd63693ce01b0';

function testSync(nom, fn) {
  try { fn(); console.log(`OK — ${nom}`); }
  catch (e) { console.error(`FAIL — ${nom}\n  ${e.stack}`); process.exitCode = 1; }
}

function blobGit(contenu) {
  const corps = Buffer.from(contenu, 'utf8');
  return crypto.createHash('sha1')
    .update(Buffer.concat([Buffer.from(`blob ${corps.length}\0`), corps]))
    .digest('hex');
}

function sansCommentaires(sql) {
  return sql.split('\n').map(l => l.replace(/--.*$/, '')).join('\n');
}

// Minuscules et blancs retirés HORS des littéraux : ' ' et '' restent
// distincts (sinon le mutant « '' devient ' ' » passerait).
function minifier(sql) {
  let sortie = '';
  let dansLitteral = false;
  for (const c of sql) {
    if (c === "'") { dansLitteral = !dansLitteral; sortie += c; continue; }
    if (!dansLitteral && /\s/.test(c)) continue;
    sortie += dansLitteral ? c : c.toLowerCase();
  }
  return sortie;
}

// RÈGLE 1 : expressions extraites de la fonction, alias `s.` retiré.
const lignesFonction = fs.readFileSync(FONCTION, 'utf8').split('\n');
const l48 = minifier(lignesFonction[47]);
const l49 = minifier(lignesFonction[48]);
const l55 = minifier(lignesFonction[54]);

function extraire(ligne, motif, quoi) {
  const m = ligne.match(motif);
  assert.ok(m, `${quoi} introuvable dans la fonction : la requête a changé, l'index doit suivre`);
  return m[1].replace(/\bs\./g, '');
}

const EXPR_CODE = extraire(l48, /and(nullif\(btrim\(s\.code_barres\),''\))=p\.code_barres/, 'bras code-barres (l.48)');
const EXPR_CODE_2 = extraire(l49, /and(nullif\(btrim\(s\.code_barres\),''\))isnull/, 'garde code-barres vide (l.49)');
const EXPR_ARTICLE = extraire(l49, /and(lower\(btrim\(s\.article\)\))=lower\(btrim\(p\.designation\)\)/, 'bras désignation (l.49)');

const ATTENDUS = [
  "setlocallock_timeout='3s'",
  `createindexifnotexistsidx_stock_releves_site_code_barres_normonpublic.stock_releves(site,(${EXPR_CODE}))where${EXPR_CODE}isnotnull`,
  `createindexifnotexistsidx_stock_releves_site_article_normonpublic.stock_releves(site,(${EXPR_ARTICLE}))where${EXPR_CODE_2}isnull`,
  'createindexifnotexistsidx_decenium_snapshot_lignes_site_produitonpublic.inventaire_decenium_snapshot_lignes(site,produit_id)whereproduit_idisnotnull',
];

const INTERDITS = /\b(function|procedure|trigger|grant|revoke|policy|alter|drop|truncate|insert|update|delete|begin|commit|rollback|concurrently|security|view)\b/;

// Renvoie la liste des écarts : vide si le fichier est conforme.
function verifier(sql) {
  const ecarts = [];
  const code = sansCommentaires(sql);
  const interdit = code.toLowerCase().match(INTERDITS);
  if (interdit) ecarts.push(`mot interdit : ${interdit[1]}`);
  const instructions = code.split(';').map(minifier).filter(Boolean);
  if (instructions.length !== ATTENDUS.length) {
    ecarts.push(`${instructions.length} instruction(s) au lieu de ${ATTENDUS.length}`);
  }
  ATTENDUS.forEach((attendu, i) => {
    if (instructions[i] !== attendu) ecarts.push(`instruction ${i + 1} : ${instructions[i]} ≠ ${attendu}`);
  });
  return ecarts;
}

const sql = fs.readFileSync(FICHIER, 'utf8');

testSync('les expressions extraites de la fonction sont celles attendues (garde de l\'extraction elle-même)', () => {
  assert.strictEqual(EXPR_CODE, "nullif(btrim(code_barres),'')");
  assert.strictEqual(EXPR_CODE_2, EXPR_CODE);
  assert.strictEqual(EXPR_ARTICLE, 'lower(btrim(article))');
  assert.ok(l55.includes('l.produit_id=p.produit_id'), 'la latérale ss ne filtre plus par produit_id (l.55)');
  assert.ok(l55.startsWith('wherel.site=p_site'), 'la latérale ss ne filtre plus par site (l.55)');
});

testSync('la migration contient exactement I1, I2, I3 et le lock_timeout, rien d\'autre', () => {
  assert.deepStrictEqual(verifier(sql), []);
});

testSync('la fonction et son enveloppe sont inchangées (empreintes Git)', () => {
  assert.strictEqual(blobGit(fs.readFileSync(FONCTION, 'utf8')), BLOB_FONCTION, 'fonction modifiée');
  assert.strictEqual(blobGit(fs.readFileSync(ENVELOPPE, 'utf8')), BLOB_ENVELOPPE, 'enveloppe modifiée');
});

testSync('l\'épreuve d\'empreinte Git calcule comme git hash-object', () => {
  assert.strictEqual(blobGit(''), 'e69de29bb2d1d6434b8b29ae775ad8c2e48c5391');
  assert.strictEqual(blobGit('x\n'), '587be6b4c3f93f93c489c0111bba5596147a26cb');
});

function remplacer(texte, avant, apres) {
  // Ancre unique : une ancre présente aussi dans le commentaire d'en-tête
  // ferait muter le commentaire, et le mutant passerait pour une raison fausse.
  assert.strictEqual(texte.split(avant).length - 1, 1, `ancre de mutant absente ou non unique : ${avant}`);
  return texte.replace(avant, apres);
}

const I1_PREDICAT = "where nullif(btrim(code_barres), '') is not null;";
const I2_PREDICAT = "where nullif(btrim(code_barres), '') is null;";

const MUTANTS = [
  ["'' devient ' ' dans I1", s => remplacer(s, "(nullif(btrim(code_barres), '')))", "(nullif(btrim(code_barres), ' ')))")],
  ['lower retiré de I2', s => remplacer(s, '(lower(btrim(article)))', '(btrim(article))')],
  ['btrim devient trim dans I1', s => remplacer(s, "(site, (nullif(btrim(code_barres)", "(site, (nullif(trim(code_barres)")],
  ['prédicats de I1 et I2 échangés', s => remplacer(remplacer(remplacer(s, I1_PREDICAT, '@@1'), I2_PREDICAT, I1_PREDICAT), '@@1', I2_PREDICAT)],
  ['prédicat de I3 sur quantite_stock', s => remplacer(s, 'where produit_id is not null;', 'where quantite_stock is not null;')],
  ['I3 sans site', s => remplacer(s, 'inventaire_decenium_snapshot_lignes (site, produit_id)', 'inventaire_decenium_snapshot_lignes (produit_id)')],
  ['fonction ajoutée', s => s + '\ncreate or replace function public.nexus_stock_lire_etat_donnees(p_site text) returns jsonb language sql as $$ select null::jsonb $$;\n'],
  ['quatrième index ajouté', s => s + '\ncreate index if not exists idx_inventaire_loc_zone on public.stock_releves (site, article);\n'],
  ['if not exists retiré', s => remplacer(s, 'create index if not exists idx_stock_releves_site_article_norm', 'create index idx_stock_releves_site_article_norm')],
  ['concurrently ajouté', s => remplacer(s, 'create index if not exists idx_decenium_snapshot_lignes_site_produit', 'create index concurrently if not exists idx_decenium_snapshot_lignes_site_produit')],
  ['lock_timeout retiré', s => remplacer(s, "set local lock_timeout = '3s';", '')],
  ['lock_timeout allongé', s => remplacer(s, "lock_timeout = '3s'", "lock_timeout = '30s'")],
  ['droit accordé', s => s + '\ngrant select on public.stock_releves to anon;\n'],
  ['index détruit', s => s + '\ndrop index if exists public.idx_stock_releves_site_article_norm;\n'],
];

MUTANTS.forEach(([nom, muter]) => {
  testSync(`mutant refusé : ${nom}`, () => {
    const mutant = muter(sql);
    assert.notStrictEqual(mutant, sql, 'le mutant ne change rien');
    assert.ok(verifier(mutant).length > 0, 'la vérification accepte le mutant');
  });
});

testSync('mutant refusé : la fonction source change d\'expression (l.48)', () => {
  const altere = lignesFonction[47].replace("nullif(btrim(s.code_barres),'')", "nullif(trim(s.code_barres),'')");
  assert.notStrictEqual(altere, lignesFonction[47]);
  assert.throws(() => extraire(minifier(altere), /and(nullif\(btrim\(s\.code_barres\),''\))=p\.code_barres/, 'bras code-barres (l.48)'));
});
