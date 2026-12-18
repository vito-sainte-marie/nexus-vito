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
//   RÈGLE 5. La fiche de qualification porte la mesure de Guardian (7848968358)
//            liée au blob recalculé du fichier.
//   RÈGLE 6. Successeur (STOCK-RAPPROCHEMENT, 20261219120000, arbitrage A8) : ce
//            fichier reste tel que mesuré, mais I2 y est remplacé par I4. La
//            migration suivante retire I2 et lui seul ; la fonction qu'elle pose
//            lit encore l'expression d'I1 (latérale sa) et le filtre d'I3
//            (latérale ss) ; plus aucune requête ne lit l'expression d'I2.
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

// RÈGLE 5 (Guardian 7848968358, 18/12). La mesure du protocole #653 sur Test est
// inscrite dans la fiche 20261216120000 et liée au blob RECALCULÉ du fichier :
// toute modification de la migration la rend périmée et rougit cette épreuve.
// Les chiffres sont ceux du commentaire, rien d'autre.
const FICHE = JSON.parse(fs.readFileSync(path.join(__dirname, 'docs', 'deploiement', 'qualification-ordre-migration-code.json'), 'utf8')).migrations['20261216120000'];
function mesureFiche(fiche, blobFichier) {
  const m = fiche && fiche.mesure;
  assert.ok(m, 'mesure présente');
  assert.strictEqual(m.blob_migration, blobFichier, 'blob de la mesure = blob du fichier');
  assert.strictEqual(m.blob_provenance, 'git hash-object supabase/migrations/20261216120000_stock_etat_index.sql');
  assert.ok(m.source === 'catalogue' && m.par === 'Guardian' && m.le === '2026-12-18T17:59:09Z' && m.lecture_seule === false && /PostgreSQL 17\.6/.test(m.moteur), 'source, auteur, horodatage du commentaire 7848968358, moteur');
  assert.ok(/7848968358/.test(fiche.valide_par) && /7848968358/.test(m.outil), 'valide_par et outil citent 7848968358');
  for (const t of ['part_avec_code_barres = 0', '7 295 / 6 295 / 6 282 ms', '19 / 12 / 11 ms', '38 / 12 / 12 ms', '12 347 ms', '164 ms', 'I2 site_article_norm 408 kB', 'a = b vrai', 'I1 garde', 'VOLUME-653', 'RESTE sur le site de test', 'Production non appliquee'])
    assert.ok(m.verdict.includes(t), `verdict : « ${t} »`);
  assert.ok(/VOLUME-653/.test(fiche.prochaine_action), 'prochaine_action : volume restant sur Test');
}
testSync('règle 5 : mesure Guardian 7848968358 présente, blob égal au fichier, chiffres du commentaire', () => {
  mesureFiche(FICHE, blobGit(sql));
});
// RÈGLE 6 : I2 remplacé par I4 dans 20261219120000 ; I1 et I3 servent toujours.
const SUCCESSEUR = fs.readFileSync(path.join(MIGRATIONS, '20261219120000_stock_rapprochement.sql'), 'utf8');
const NOM_I1 = 'idx_stock_releves_site_code_barres_norm';
const NOM_I2 = 'idx_stock_releves_site_article_norm';
const NOM_I3 = 'idx_decenium_snapshot_lignes_site_produit';
function verifierSuccesseur(src) {
  const ecarts = [];
  const instr = sansCommentaires(src).split(';').map(minifier).filter(Boolean);
  const drops = instr.filter(i => /^dropindex/.test(i));
  if (drops.length !== 1 || drops[0] !== `dropindexifexistspublic.${NOM_I2}`) ecarts.push(`retraits d'index : ${drops.join(' | ') || 'aucun'} (attendu : I2 seul)`);
  const corps = minifier(sansCommentaires(src));
  if (!corps.includes(`and${EXPR_CODE.replace(/code_barres/, 's.code_barres')}=p.code_barres`)) ecarts.push('la latérale sa ne lit plus l\'expression d\'I1');
  if (!corps.includes('wherel.site=p_siteandl.produit_id=p.produit_id')) ecarts.push('la latérale ss ne lit plus le filtre d\'I3');
  if (corps.includes(`lower(btrim(s.article))`) || corps.includes('lower(btrim(article))')) ecarts.push('une requête lit encore l\'expression d\'I2');
  for (const nom of [NOM_I1, NOM_I3]) if (corps.includes(`index${nom}`) || corps.includes(`.${nom}`)) ecarts.push(`${nom} touché`);
  return ecarts;
}
testSync('règle 6 : 20261219120000 remplace I2 par I4, I1 et I3 servent toujours', () => {
  assert.deepStrictEqual(verifierSuccesseur(SUCCESSEUR), []);
});
const MUTANTS_SUCCESSEUR = [
  ['I1 retiré aussi', s => s + `\ndrop index if exists public.${NOM_I1};\n`],
  ['I2 conservé', s => remplacer(s, `drop index if exists public.${NOM_I2};`, '')],
  ['sa sur trim au lieu de btrim', s => remplacer(s, "and nullif(btrim(s.code_barres),'')=p.code_barres", "and nullif(trim(s.code_barres),'')=p.code_barres")],
  ['ss sans site', s => remplacer(s, 'where l.site=p_site and l.produit_id=p.produit_id', 'where l.produit_id=p.produit_id')],
  ['sn retombe sur lower(btrim)', s => remplacer(s, 'and produits_norm_nom(s.article)=case', 'and lower(btrim(s.article))=case')],
];
MUTANTS_SUCCESSEUR.forEach(([nom, muter]) => {
  testSync(`mutant refusé (successeur) : ${nom}`, () => {
    const mutant = muter(SUCCESSEUR);
    assert.notStrictEqual(mutant, SUCCESSEUR, 'le mutant ne change rien');
    assert.ok(verifierSuccesseur(mutant).length > 0, 'la vérification accepte le mutant');
  });
});

// La garde ordre migration → code elle-même (outils/garde-ordre-migration-code.js) est
// rejouée par le job « Construire et éprouver l'artefact », qui dispose de origin/production :
// elle n'est pas appelée ici, le checkout de non-regression ne porte pas cette référence.
const MUTANTS_FICHE = [
  ['mesure retirée', f => { delete f.mesure; }],
  ['mesure datée autrement que le commentaire', f => { f.mesure.le = '2026-12-18T12:00:00Z'; }],
  ['valide_par ne cite plus 7848968358', f => { f.valide_par = 'Guardian'; }],
  ['volume restant effacé du verdict', f => { f.mesure.verdict = f.mesure.verdict.split('VOLUME-653').join('volume'); }],
  ['I1 retiré du verdict', f => { f.mesure.verdict = f.mesure.verdict.replace('I1 garde', 'I1 retire'); }],
  ['durée sans index altérée', f => { f.mesure.verdict = f.mesure.verdict.replace('12 347 ms', '1 234 ms'); }],
];
MUTANTS_FICHE.forEach(([nom, muter]) => {
  testSync(`mutant refusé (fiche) : ${nom}`, () => {
    const f = JSON.parse(JSON.stringify(FICHE));
    muter(f);
    assert.throws(() => mesureFiche(f, blobGit(sql)));
  });
});
testSync('mutant refusé (fiche) : fichier modifié après la mesure', () => {
  assert.throws(() => mesureFiche(FICHE, blobGit(sql + '\n')));
});
