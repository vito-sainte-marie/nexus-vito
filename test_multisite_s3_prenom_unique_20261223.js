// MULTISITE lot S3 : un prénom de connexion une seule fois sur NEXUS, tenu par la base (index unique partiel).
// Règle 12.10 : règle, épreuve, mutants. Aucune base : l'épreuve lit les fichiers du dépôt, en tire un modèle de l'index
// (expression, condition) et le fait jouer sur des jeux de comptes fictifs.
//
// Règles :
//  R1 l'index porte sur lower(btrim(nom)), sans unaccent, partiel, unique ;
//  R2 la condition de l'index est celle de nexus_identifiant_de_connexion (migration 20261126090000), mot pour mot ;
//  R3 comportement : doublon refusé, casse et espaces de bord ignorés, compte inactif non test non bloquant, compte de test bloquant ;
//  R4 la migration garde (doublon existant : arrêt avant l'index), est idempotente, borne le verrou ;
//  R5 le retour arrière retire l'index et rien d'autre ;
//  R6 l'erreur 23505 de l'index est traduite pour le créateur (JS, amorçage Test, procédure), le message est le même partout ;
//  R7 la qualification existe, mesurée par Guardian sur ce blob, migration d abord.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Module = require('module');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const F_MIG = 'supabase/migrations/20261223120000_multisite_s3_prenom_unique.sql';
const F_RET = 'supabase/retours/20261223120000_retour_multisite_s3_prenom_unique.sql';
const F_FN = 'supabase/migrations/20261126090000_connexion_lot1_etape1_alias_opaque.sql';
const F_JS = path.join(__dirname, 'outils/controle-prenom-unique.js');

const MESSAGE = 'Ce prénom est déjà utilisé sur NEXUS. Ajoutez une initiale, par exemple « Élodie B. ».';
const INDEX = 'employees_prenom_connexion_unique';

const BASE = {
  mig: lire(F_MIG), ret: lire(F_RET), fn: lire(F_FN), js: lire('outils/controle-prenom-unique.js'),
  gt: lire('outils/recette/gerant_test/gerant_test_creer.sql'), doc: lire('docs/deploiement/procedure-creation-compte-employe.md'),
  qual: lire('docs/deploiement/qualification-ordre-migration-code.json'),
};

const blobGit = s => crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + Buffer.byteLength(s) + '\0'), Buffer.from(s)])).digest('hex');
const sansCommentaires = s => s.split('\n').filter(l => !/^\s*--/.test(l)).join('\n');
const compact = s => s.replace(/\s+/g, ' ').trim();

// ---- Lecture de l'index dans la migration ----
function lireIndex(sql) {
  const code = compact(sansCommentaires(sql));
  const m = code.match(/create (unique )?index (?:if not exists )?(\w+) on (?:public\.)?employees \((.+?)\)( where (.+?))?;/);
  if (!m) return null;
  return { unique: !!m[1], nom: m[2], expression: m[3].trim(), predicat: m[5] ? m[5].trim() : null };
}
// ---- Condition lue dans la fonction de connexion ----
function lireFonction(sql) {
  const i = sql.indexOf('create or replace function public.nexus_identifiant_de_connexion');
  assert.ok(i >= 0, 'fonction de connexion introuvable');
  const corps = compact(sansCommentaires(sql.slice(i, sql.indexOf('revoke all on function public.nexus_identifiant_de_connexion', i))));
  const m = corps.match(/where \(e\.actif = true or e\.compte_test = true\) and lower\(btrim\(e\.nom\)\) = lower\(btrim\(coalesce\(p_prenom, ''\)\)\)/);
  if (!m) return null;
  return { predicat: 'actif = true or compte_test = true', expression: 'lower(btrim(nom))' };
}
// ---- Modèle exécutable : applique l'expression et le prédicat lus dans le SQL ----
function modele(idx) {
  const fns = [...idx.expression.matchAll(/(\w+)\(/g)].map(m => m[1]).filter(f => f !== 'nom').reverse();
  const FONCTIONS = { lower: s => s.toLowerCase(), btrim: s => s.replace(/^ +| +$/g, '') };
  for (const f of fns) assert.ok(FONCTIONS[f], `fonction inconnue dans l'index : ${f}`);
  const cle = nom => fns.reduce((v, f) => FONCTIONS[f](v), String(nom));
  const termes = (idx.predicat || 'true').split(/ or /).map(t => t.trim());
  const retient = e => termes.some(t => t === 'true' || (t === 'actif = true' && e.actif === true) || (t === 'compte_test = true' && e.compte_test === true));
  return { cle, retient };
}
// Insère dans une table fictive ; renvoie '23505' si l'index refuse.
function inserer(table, e, mod) {
  if (mod.retient(e) && table.some(x => mod.retient(x) && mod.cle(x.nom) === mod.cle(e.nom))) return '23505';
  table.push(e);
  return 'ok';
}

// ---- Règles ----
function regles(t) {
  const R = {};
  const idx = lireIndex(t.mig);
  R.R1 = () => {
    assert.ok(idx, 'index introuvable');
    assert.ok(idx.unique, 'index non unique');
    assert.strictEqual(idx.nom, INDEX);
    assert.strictEqual(idx.expression, 'lower(btrim(nom))', 'expression');
    assert.ok(idx.predicat, 'index non partiel');
    assert.ok(!/unaccent/i.test(sansCommentaires(t.mig)), 'unaccent dans le code de la migration');
    assert.strictEqual((sansCommentaires(t.mig).match(/create (unique )?index/g) || []).length, 1, 'un seul index');
  };
  R.R2 = () => {
    const f = lireFonction(t.fn);
    assert.ok(f, 'condition de la fonction illisible');
    assert.ok(idx, 'index introuvable');
    assert.strictEqual(idx.predicat, f.predicat, 'condition de l\'index différente de celle de la fonction');
    assert.strictEqual(idx.expression, f.expression, 'expression de l\'index différente de celle de la fonction');
  };
  R.R3 = () => {
    assert.ok(idx, 'index introuvable');
    const mod = modele(idx);
    const base = () => [{ id: 1, nom: 'Marc', actif: true, compte_test: false }];
    let tab = base();
    assert.strictEqual(inserer(tab, { id: 2, nom: 'Marc', actif: true, compte_test: false }, mod), '23505', 'doublon exact accepté');
    tab = base();
    assert.strictEqual(inserer(tab, { id: 2, nom: 'MARC', actif: true, compte_test: false }, mod), '23505', 'majuscules acceptées');
    tab = base();
    assert.strictEqual(inserer(tab, { id: 2, nom: '  marc  ', actif: true, compte_test: false }, mod), '23505', 'espaces de bord acceptés');
    tab = base();
    assert.strictEqual(inserer(tab, { id: 2, nom: 'Marc B.', actif: true, compte_test: false }, mod), 'ok', 'initiale refusée');
    tab = [{ id: 1, nom: 'Marc', actif: false, compte_test: false }];
    assert.strictEqual(inserer(tab, { id: 2, nom: 'Marc', actif: true, compte_test: false }, mod), 'ok', 'compte inactif bloquant');
    tab = base();
    assert.strictEqual(inserer(tab, { id: 2, nom: 'Marc', actif: false, compte_test: false }, mod), 'ok', 'nouvel inactif bloqué');
    tab = [{ id: 1, nom: 'Marc', actif: false, compte_test: true }];
    assert.strictEqual(inserer(tab, { id: 2, nom: 'marc', actif: true, compte_test: false }, mod), '23505', 'compte de test non bloquant');
    tab = base();
    assert.strictEqual(inserer(tab, { id: 2, nom: 'Marc', actif: false, compte_test: true }, mod), '23505', 'nouveau compte de test accepté');
  };
  R.R4 = () => {
    const code = sansCommentaires(t.mig);
    assert.ok(/set local lock_timeout = '\d+s'/.test(code), 'lock_timeout absent');
    assert.ok(/create unique index if not exists/.test(code), 'index non idempotent');
    const iDo = code.indexOf('do $$'), iIdx = code.indexOf('create unique index');
    assert.ok(iDo >= 0 && iDo < iIdx, 'garde absente ou après l\'index');
    const garde = code.slice(iDo, iIdx);
    assert.ok(/group by lower\(btrim\(e\.nom\)\)/.test(garde) && /having count\(\*\) > 1/.test(garde), 'garde : regroupement absent');
    assert.ok(/where e\.actif = true or e\.compte_test = true/.test(garde), 'garde : condition absente');
    assert.ok(/raise exception/.test(garde), 'garde : pas d\'arrêt');
    assert.ok(!/concurrently/i.test(code), 'CONCURRENTLY interdit dans une migration transactionnelle');
    assert.ok(!/\b(insert|update|delete|drop|alter|grant|revoke|truncate)\b/i.test(code), 'écriture ou changement de droit dans la migration');
  };
  R.R5 = () => {
    const code = sansCommentaires(t.ret);
    assert.ok(/drop index if exists public\.employees_prenom_connexion_unique;/.test(code), 'drop index absent');
    assert.ok(/^\s*begin;/m.test(code) && /commit;\s*$/.test(code), 'transaction absente');
    assert.ok(!/\b(delete|update|insert|truncate|alter|create)\b/i.test(code), 'retour qui écrit autre chose');
    assert.strictEqual((code.match(/\bdrop\b/gi) || []).length, 1, 'un seul drop');
  };
  R.R6 = () => {
    const mod = chargerJs(t.js);
    assert.strictEqual(mod.MESSAGE_PRENOM_PRIS, MESSAGE, 'message JS');
    assert.strictEqual(mod.INDEX_PRENOM_UNIQUE, INDEX, 'nom d\'index JS');
    assert.strictEqual(mod.traduireErreurPrenom({ code: '23505', constraint: INDEX }), MESSAGE, 'erreur par contrainte');
    assert.strictEqual(mod.traduireErreurPrenom({ code: '23505', message: `duplicate key value violates unique constraint "${INDEX}"` }), MESSAGE, 'erreur par message');
    assert.strictEqual(mod.traduireErreurPrenom({ code: '23505', message: 'duplicate key value violates unique constraint "employees_pkey"' }), null, 'autre contrainte traduite à tort');
    assert.strictEqual(mod.traduireErreurPrenom({ code: '23503', constraint: INDEX }), null, 'autre code traduit à tort');
    assert.strictEqual(mod.traduireErreurPrenom(null), null, 'null');
    assert.ok(mod.MESSAGE_REFUS && mod.controlerPrenom, 'contrôle existant conservé');
    assert.ok(t.gt.includes(`raise exception 'refus : ${MESSAGE}'`), 'amorçage : message');
    assert.ok(/exception when unique_violation then/.test(t.gt), 'amorçage : unique_violation non traitée');
    assert.ok(t.gt.indexOf('begin\n    insert into public.employees') >= 0, 'amorçage : insertion hors bloc protégé');
    assert.ok(t.doc.includes(MESSAGE), 'procédure : message');
    assert.ok(t.doc.includes(INDEX) && t.doc.includes('23505'), 'procédure : index ou code absent');
    assert.ok(t.doc.includes('traduireErreurPrenom'), 'procédure : outil JS absent');
  };
  R.R7 = () => {
    const j = JSON.parse(t.qual).migrations['20261223120000'];
    assert.ok(j, 'qualification absente');
    assert.strictEqual(j.etat, 'atomique_ou_procedure_speciale');
    // Mesure posée par Guardian sur Test (commentaire 7969060022) : elle ne qualifie que le fichier qu'elle a lu.
    assert.strictEqual(j.mesure.par, 'Guardian', 'mesure posée par un autre que Guardian');
    assert.strictEqual(j.mesure.blob_migration, blobGit(t.mig), 'mesure prise sur un autre fichier que la migration');
    assert.ok(/^Guardian \(mesure Test, commentaire \d+/.test(j.valide_par), 'valide_par : pas Guardian');
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(j.valide_le), 'valide_le absent');
    assert.ok(j.trace.includes(blobGit(t.mig)), 'blob de la migration absent de la trace (la migration a changé ?)');
    assert.ok(/migration d abord/.test(j.justification), 'ordre migration puis code absent');
    assert.strictEqual(j.procedure, F_RET);
    assert.ok(j.objets_crees.some(o => o.includes(INDEX)), 'objet créé absent');
  };
  R.R8 = () => {
    for (const [k, v] of Object.entries({ mig: t.mig, ret: t.ret, js: t.js, gt: t.gt, doc: t.doc })) {
      if (k === 'gt') continue; // l'amorçage d'origine porte ses propres caractères
      assert.ok(!/[\u2013\u2014\u00a0]/.test(v), `${k} : tiret long ou espace insécable`);
    }
  };
  return R;
}
function chargerJs(src) {
  const m = new Module(F_JS, module);
  m.filename = F_JS; m.paths = Module._nodeModulePaths(path.dirname(F_JS)); m._compile(src, F_JS);
  return m.exports;
}
const rouge = (r, t) => { try { regles(t)[r](); return false; } catch (e) { return true; } };

const R = regles(BASE);
for (const r of Object.keys(R)) { R[r](); console.log(`  ✓ ${r}`); }

// ---- Mutants ----
const rep = (f, a, b) => t => { assert.ok(t[f].includes(a), `ancre absente (${f}) : ${a}`); return { ...t, [f]: t[f].split(a).join(b) }; };
const rep1 = (f, a, b) => t => { assert.ok(t[f].includes(a), `ancre absente (${f}) : ${a}`); return { ...t, [f]: t[f].replace(a, () => b) }; };
const MUTANTS = [
  ['R1', 'index non unique', rep1('mig', '\ncreate unique index if not exists', '\ncreate index if not exists')],
  ['R1', 'index non partiel', rep1('mig', '  where actif = true or compte_test = true;', ';')],
  ['R1', 'unaccent dans l\'expression', rep1('mig', 'on public.employees (lower(btrim(nom)))', 'on public.employees (lower(unaccent(btrim(nom))))')],
  ['R1', 'btrim retiré', rep1('mig', 'on public.employees (lower(btrim(nom)))', 'on public.employees (lower(nom))')],
  ['R1', 'lower retiré', rep1('mig', 'on public.employees (lower(btrim(nom)))', 'on public.employees (btrim(nom))')],
  ['R1', 'second index', rep1('mig', 'comment on index', 'create unique index employees_autre on public.employees (nom);\ncomment on index')],
  ['R2', 'compte_test retiré de la condition', rep1('mig', 'where actif = true or compte_test = true;', 'where actif = true;')],
  ['R2', 'actif retiré de la condition', rep1('mig', 'where actif = true or compte_test = true;', 'where compte_test = true;')],
  ['R2', 'condition en et', rep1('mig', 'where actif = true or compte_test = true;', 'where actif = true and compte_test = true;')],
  ['R2', 'fonction de connexion changée', rep1('fn', 'where (e.actif = true or e.compte_test = true)\n      and lower(btrim(e.nom))', 'where (e.actif = true)\n      and lower(btrim(e.nom))')],
  ['R3', 'compte de test ignoré', rep1('mig', 'where actif = true or compte_test = true;', 'where actif = true;')],
  ['R3', 'inactifs comptés', rep1('mig', 'where actif = true or compte_test = true;', 'where actif = true or compte_test = true or true;')],
  ['R3', 'casse respectée', rep1('mig', 'on public.employees (lower(btrim(nom)))', 'on public.employees (btrim(nom))')],
  ['R3', 'espaces de bord respectés', rep1('mig', 'on public.employees (lower(btrim(nom)))', 'on public.employees (lower(nom))')],
  ['R4', 'garde retirée', t => { const i = t.mig.indexOf('do $$'), j = t.mig.indexOf('$$;', i) + 3; return { ...t, mig: t.mig.slice(0, i) + t.mig.slice(j) }; }],
  ['R4', 'garde sans arrêt', rep1('mig', "raise exception 'multisite S3", "raise notice 'multisite S3")],
  ['R4', 'garde après l\'index', t => { const i = t.mig.indexOf('do $$'), j = t.mig.indexOf('$$;', i) + 3; const g = t.mig.slice(i, j); return { ...t, mig: t.mig.slice(0, i) + t.mig.slice(j).replace('comment on index', g + '\ncomment on index') }; }],
  ['R4', 'lock_timeout retiré', rep1('mig', "set local lock_timeout = '3s';", '')],
  ['R4', 'index non idempotent', rep1('mig', '\ncreate unique index if not exists', '\ncreate unique index')],
  ['R4', 'CONCURRENTLY', rep1('mig', '\ncreate unique index if not exists', '\ncreate unique index concurrently if not exists')],
  ['R4', 'migration qui supprime des lignes', rep1('mig', 'comment on index', "delete from public.employees where false;\ncomment on index")],
  ['R5', 'retour sans drop', rep1('ret', 'drop index if exists public.employees_prenom_connexion_unique;', 'select 1;')],
  ['R5', 'retour sans transaction', rep1('ret', 'commit;', '')],
  ['R5', 'retour qui supprime des lignes', rep1('ret', 'commit;', 'delete from public.employees;\ncommit;')],
  ['R6', 'message JS modifié', rep1('js', "'Ce prénom est déjà utilisé sur NEXUS.", "'Prénom pris.")],
  ['R6', 'toute 23505 traduite', rep1('js', "return texte.includes(INDEX_PRENOM_UNIQUE) ? MESSAGE_PRENOM_PRIS : null;", 'return MESSAGE_PRENOM_PRIS;')],
  ['R6', 'code SQLSTATE non vérifié', rep1('js', "String(err.code) !== '23505'", 'false')],
  ['R6', 'amorçage sans traitement de l\'erreur', rep1('gt', 'exception when unique_violation then', 'exception when no_data_found then')],
  ['R6', 'amorçage avec un autre message', rep1('gt', "raise exception 'refus : Ce prénom est déjà utilisé", "raise exception 'refus : doublon, déjà utilisé")],
  ['R6', 'procédure sans le message', rep1('doc', MESSAGE, 'Prénom pris.')],
  ['R6', 'procédure sans l\'outil JS', rep1('doc', 'traduireErreurPrenom', 'traduire')],
  ['R7', 'qualification retirée', t => { const j = JSON.parse(t.qual); delete j.migrations['20261223120000']; return { ...t, qual: JSON.stringify(j) }; }],
  ['R7', 'mesure posée par un autre que Guardian', t => { const j = JSON.parse(t.qual); j.migrations['20261223120000'].mesure.par = 'cc'; return { ...t, qual: JSON.stringify(j) }; }],
  ['R7', 'mesure prise sur un autre fichier', t => { const j = JSON.parse(t.qual); j.migrations['20261223120000'].mesure.blob_migration = '0'.repeat(40); return { ...t, qual: JSON.stringify(j) }; }],
  ['R7', 'valide_par vidé', t => { const j = JSON.parse(t.qual); j.migrations['20261223120000'].valide_par = ''; return { ...t, qual: JSON.stringify(j) }; }],
  ['R7', 'validée par un autre que Guardian', t => { const j = JSON.parse(t.qual); j.migrations['20261223120000'].valide_par = 'cc'; return { ...t, qual: JSON.stringify(j) }; }],
  ['R7', 'migration retouchée sans refaire la trace', rep1('mig', 'Idempotente : create unique index if not exists.', 'Idempotente : create unique index if not exists. (retouchée)')],
  ['R8', 'tiret long dans la migration', rep1('mig', 'Objet : un seul index', 'Objet \u2014 un seul index')],
  ['R8', 'espace insécable dans le retour', rep1('ret', 'Retour de MULTISITE', 'Retour\u00a0de MULTISITE')],
];
for (const r of Object.keys(R)) assert.ok(MUTANTS.some(([rr]) => rr === r), `${r} : aucun mutant`);
for (const [r, nom, f] of MUTANTS) {
  const muté = f(BASE);
  assert.ok(Object.keys(BASE).some(k => muté[k] !== BASE[k]), `mutant sans effet : ${nom}`);
  assert.ok(rouge(r, muté), `mutant survivant (${r}) : ${nom}`);
  console.log(`  ✓ mutant tué (${r}) : ${nom}`);
}
console.log('\ntest_multisite_s3_prenom_unique_20261223 : OK');
