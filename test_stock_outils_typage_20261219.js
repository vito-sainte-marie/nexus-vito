'use strict';

// Épreuve de typage STATIQUE des outils SQL de mesure du stock (outils/stock-*.sql).
//
// Origine : revue Guardian 7853255555 sur #670. Le script de volume a échoué sur Test avec
// 42883 « function make_date(integer, bigint, integer) does not exist » : la borne de
// generate_series était int - bigint (count(*) rangé dans une variable bigint), l'alias n était
// donc bigint, et PostgreSQL n'a aucune conversion implicite bigint -> int pour make_date.
//
// Ce canal n'a accès à aucune base ni à aucun serveur PostgreSQL : cette épreuve N'EXÉCUTE PAS
// les scripts. Elle infère le type de chaque argument par une analyse prudente du texte. Elle
// ne remplace pas l'exécution réelle, que seul Guardian a faite sur Test.
//
//   RÈGLE 1. Chaque argument de make_date, make_interval, make_timestamp et make_timestamptz
//            est de type int : littéral entier, variable déclarée int, alias de generate_series
//            dont les bornes sont int, colonne de sous-requête int, colonne de table déclarée int
//            dans les migrations, ou expression explicitement convertie par ::int. Un argument
//            bigint, numeric ou de type non inféré rougit (l'analyse refuse de conclure = rouge).
//   RÈGLE 2. Tous les appels make_* du texte sont analysés, et les deux scripts de volume en
//            portent au moins autant qu'aujourd'hui (pas de verdict sur une rubrique vide).
//   RÈGLE 3. Une table temporaire déclarée avec ses colonnes porte « on commit drop » APRÈS la
//            liste des colonnes ; avant, c'est une erreur de syntaxe (seul CREATE TABLE AS
//            accepte « on commit drop as »).
//
// Chaque règle est éprouvée par des mutants : une copie altérée, en mémoire, que la vérification
// DOIT refuser.

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const DOSSIER = path.join(__dirname, 'outils');
const MIGRATIONS = path.join(__dirname, 'supabase', 'migrations');
const MIGRATION_ORDRE = '20260802144312_nexus_inventaire_v1.sql';

function testSync(nom, fn) {
  try { fn(); console.log(`OK : ${nom}`); }
  catch (e) { console.error(`FAIL : ${nom}\n  ${e.stack}`); process.exitCode = 1; }
}

const fichiers = fs.readdirSync(DOSSIER).filter(f => /^stock-.*\.sql$/.test(f)).sort();
const textes = Object.fromEntries(fichiers.map(f => [f, fs.readFileSync(path.join(DOSSIER, f), 'utf8')]));
const migrationOrdre = fs.readFileSync(path.join(MIGRATIONS, MIGRATION_ORDRE), 'utf8');

// Remplace commentaires et contenu des chaînes par des espaces (longueurs et lignes préservées).
function masquer(sql) {
  let out = '';
  let i = 0;
  while (i < sql.length) {
    const c = sql[i];
    if (c === '-' && sql[i + 1] === '-') {
      while (i < sql.length && sql[i] !== '\n') { out += ' '; i++; }
    } else if (c === "'") {
      out += "'"; i++;
      while (i < sql.length) {
        if (sql[i] === "'" && sql[i + 1] === "'") { out += '  '; i += 2; continue; }
        if (sql[i] === "'") { out += "'"; i++; break; }
        out += sql[i] === '\n' ? '\n' : ' '; i++;
      }
    } else { out += c; i++; }
  }
  return out;
}

function ligneDe(texte, pos) { return texte.slice(0, pos).split('\n').length; }

function fermante(t, ouvrante) {
  let d = 0;
  for (let i = ouvrante; i < t.length; i++) {
    if (t[i] === '(') d++;
    else if (t[i] === ')') { d--; if (d === 0) return i; }
  }
  throw new assert.AssertionError({ message: `parenthèse non fermée à ${ouvrante}` });
}

function decouper(t, separateurs) {
  const parts = [];
  let d = 0, debut = 0;
  for (let i = 0; i < t.length; i++) {
    if (t[i] === '(') d++;
    else if (t[i] === ')') d--;
    else if (d === 0 && separateurs.includes(t[i])) {
      parts.push(t.slice(debut, i)); debut = i + 1;
    }
  }
  parts.push(t.slice(debut));
  return parts;
}

const RANG = { int: 1, bigint: 2, numeric: 3, inconnu: 9 };
function pire(a, b) { return RANG[a] >= RANG[b] ? a : b; }
function typeNom(n) {
  n = n.toLowerCase();
  if (['int', 'integer', 'int4', 'smallint', 'int2'].includes(n)) return 'int';
  if (['bigint', 'int8'].includes(n)) return 'bigint';
  if (['numeric', 'decimal', 'real', 'float8', 'double'].includes(n)) return 'numeric';
  return 'inconnu';
}

// Colonnes de table utilisées dans un argument make_*, typées depuis les migrations.
function colonnesTables(migration) {
  const m = migration.match(/\bordre_affichage\s+(int|integer|bigint|numeric)\b/i);
  return { ordre_affichage: m ? typeNom(m[1]) : 'inconnu' };
}

function variables(masque) {
  const v = {};
  for (const m of masque.matchAll(/^\s+([vc]_\w+)\s+(?:constant\s+)?(\w+)/gm)) {
    const t = typeNom(m[2]);
    v[m[1]] = v[m[1]] && v[m[1]] !== t ? 'inconnu' : t;
  }
  return v;
}

function typeDe(expr, ctx) {
  const e = expr.trim();
  if (!e) return 'inconnu';
  // Opérateurs binaires au niveau 0 (le « - » unaire de tête est ignoré).
  const operandes = [];
  let d = 0, debut = 0;
  for (let i = 0; i < e.length; i++) {
    const c = e[i];
    if (c === '(') d++;
    else if (c === ')') d--;
    else if (d === 0 && '+-*/%'.includes(c) && e.slice(0, i).trim()) {
      operandes.push(e.slice(debut, i)); debut = i + 1;
    }
  }
  operandes.push(e.slice(debut));
  if (operandes.length > 1) return operandes.map(o => typeDe(o, ctx)).reduce(pire);
  const o = e.replace(/^-\s*/, '');
  const conv = o.match(/^([\s\S]*)::\s*(\w+)$/);
  if (conv && equilibre(conv[1])) return typeNom(conv[2]);
  if (/^\d+$/.test(o)) return 'int';
  if (/^\d*\.\d+$/.test(o)) return 'numeric';
  if (o.startsWith('(') && fermante(o, 0) === o.length - 1) return typeDe(o.slice(1, -1), ctx);
  const appel = o.match(/^(\w+)\s*\(/);
  if (appel && fermante(o, o.indexOf('(')) === o.length - 1) {
    const f = appel[1].toLowerCase();
    const args = decouper(o.slice(o.indexOf('(') + 1, -1), ',');
    if (f === 'greatest' || f === 'least') return args.map(a => typeDe(a, ctx)).reduce(pire);
    if (f === 'count') return 'bigint';
    if (['ceil', 'ceiling', 'floor', 'round', 'extract', 'trunc'].includes(f)) return 'numeric';
    return 'inconnu';
  }
  const id = o.match(/^(?:(\w+)\.)?(\w+)$/);
  if (id) {
    const [, alias, nom] = id;
    if (alias && ctx.alias[`${alias}.${nom}`]) return ctx.alias[`${alias}.${nom}`];
    if (!alias && ctx.alias[nom]) return ctx.alias[nom];
    if (!alias && ctx.vars[nom]) return ctx.vars[nom];
    if (alias && ctx.colonnes[nom]) return ctx.colonnes[nom];
  }
  return 'inconnu';
}
function equilibre(s) {
  let d = 0;
  for (const c of s) { if (c === '(') d++; else if (c === ')') { d--; if (d < 0) return false; } }
  return d === 0;
}

// Alias d'une instruction : generate_series(...) X, et colonnes de (select ... from ...) G.
function aliasDe(instr, ctx) {
  const alias = {};
  const c = { ...ctx, alias };
  for (const m of instr.matchAll(/\bgenerate_series\s*\(/gi)) {
    const o = m.index + m[0].length - 1;
    const f = fermante(instr, o);
    const apres = instr.slice(f + 1).match(/^\s+(?:as\s+)?(\w+)/i);
    if (!apres || /^(where|join|cross|on|group|order|limit|union)$/i.test(apres[1])) continue;
    const t = decouper(instr.slice(o + 1, f), ',').map(a => typeDe(a, c)).reduce(pire, 'int');
    alias[apres[1]] = alias[apres[1]] ? pire(alias[apres[1]], t) : t;
  }
  for (const m of instr.matchAll(/\(\s*select\b/gi)) {
    const f = fermante(instr, m.index);
    const apres = instr.slice(f + 1).match(/^\s+(?:as\s+)?(\w+)/i);
    if (!apres || /^(where|join|cross|on|group|order|limit|union)$/i.test(apres[1])) continue;
    const corps = instr.slice(m.index + m[0].length, f);
    const from = corps.search(/\sfrom\s/i);
    if (from < 0) continue;
    for (const item of decouper(corps.slice(0, from), ',')) {
      const a = item.trim().match(/^([\s\S]*?)\s+as\s+(\w+)$/i) || item.trim().match(/^(([\w.]+))$/);
      if (!a) continue;
      const nom = a[2].includes('.') ? a[2].split('.').pop() : a[2];
      alias[`${apres[1]}.${nom}`] = typeDe(a[1], c);
    }
  }
  return alias;
}

// Analyse un texte : liste des appels make_* avec le type de chaque argument.
function analyser(nom, texte, migration) {
  const masque = masquer(texte);
  const ctxBase = { vars: variables(masque), colonnes: colonnesTables(migration), alias: {} };
  const appels = [];
  for (const m of masque.matchAll(/\bmake_(date|interval|timestamptz|timestamp)\s*\(/gi)) {
    const o = m.index + m[0].length - 1;
    const f = fermante(masque, o);
    const debut = masque.lastIndexOf(';', m.index) + 1;
    let fin = masque.indexOf(';', f); if (fin < 0) fin = masque.length;
    const ctx = { ...ctxBase, alias: aliasDe(masque.slice(debut, fin), ctxBase) };
    const args = decouper(masque.slice(o + 1, f), ',').map(a => a.replace(/^\s*\w+\s*=>\s*/, ''));
    appels.push({ ou: `outils/${nom}:${ligneDe(texte, m.index)}`, fonction: m[0].replace(/\s*\($/, ''),
                  args: args.map(a => ({ expr: a.trim().replace(/\s+/g, ' '), type: typeDe(a, ctx) })) });
  }
  return { appels, bruts: (masque.match(/\bmake_\w+/gi) || []).length };
}

function verifierTypage(tx, migration = migrationOrdre) {
  for (const [nom, texte] of Object.entries(tx)) {
    for (const a of analyser(nom, texte, migration).appels) {
      for (const arg of a.args) {
        assert.strictEqual(arg.type, 'int',
          `${a.ou} : ${a.fonction}(… ${arg.expr} …) reçoit un argument ${arg.type}, il faut int (ou ::int)`);
      }
    }
  }
}

const MINIMUMS = { 'stock-rapprochement-volume-test.sql': 13, 'stock-etat-volume-test.sql': 6 };
function verifierCouverture(tx) {
  for (const [nom, min] of Object.entries(MINIMUMS)) {
    assert.ok(tx[nom] !== undefined, `outils/${nom} absent du balayage`);
    const r = analyser(nom, tx[nom], migrationOrdre);
    assert.ok(r.appels.length >= min, `outils/${nom} : ${r.appels.length} appels make_* analysés, au moins ${min} attendus`);
  }
  for (const [nom, texte] of Object.entries(tx)) {
    const r = analyser(nom, texte, migrationOrdre);
    assert.strictEqual(r.appels.length, r.bruts, `outils/${nom} : ${r.bruts} mentions make_* pour ${r.appels.length} appels analysés`);
  }
}

function verifierTablesTemporaires(tx) {
  for (const [nom, texte] of Object.entries(tx)) {
    const masque = masquer(texte);
    for (const m of masque.matchAll(/\bcreate\s+temp(?:orary)?\s+table\s+\w+\s+on\s+commit\s+drop\s+(?!as\b)/gi)) {
      assert.fail(`outils/${nom}:${ligneDe(texte, m.index)} : « on commit drop » avant la liste des colonnes (erreur de syntaxe)`);
    }
  }
}

function remplacer(nom, avant, apres) {
  const t = textes[nom];
  assert.ok(t.split(avant).length === 2, `ancre de mutant non unique ou absente dans ${nom} : ${avant}`);
  return { ...textes, [nom]: t.replace(avant, apres) };
}

testSync('balayage : au moins les deux scripts de volume', () => verifierCouverture(textes));
testSync('RÈGLE 1 : tous les arguments make_* sont int', () => verifierTypage(textes));
testSync('RÈGLE 3 : on commit drop après les colonnes', () => verifierTablesTemporaires(textes));
testSync('l\'appel corrigé de Guardian 7853255555 est bien analysé', () => {
  const r = analyser('stock-rapprochement-volume-test.sql', textes['stock-rapprochement-volume-test.sql'], migrationOrdre);
  const vise = r.appels.filter(a => a.args.some(x => x.expr === '1 + n % 12'));
  assert.strictEqual(vise.length, 2, 'les deux make_date(2000, 1 + n % 12, 1) doivent être analysés');
});

const RV = 'stock-rapprochement-volume-test.sql';
const EV = 'stock-etat-volume-test.sql';
const mutants = [
  ['bigint passé à make_date (défaut 7853255555)', () => verifierTypage(remplacer(RV, 'greatest(v_nb_ventes - v_n_ventes, 0)::int) n;', 'greatest(v_nb_ventes - v_n_ventes, 0)) n;'))],
  ['variable déclarée bigint', () => verifierTypage(remplacer(RV, 'v_nb_jours int :=', 'v_nb_jours bigint :='))],
  ['numeric passé à make_interval par un alias', () => verifierTypage(remplacer(EV, 'from generate_series(1, v_nb_snapshots) s) x;', 'from generate_series(1, v_nb_snapshots::numeric) s) x;'))],
  ['colonne de sous-requête bigint', () => verifierTypage(remplacer(RV, '(i - 1) / v_nb_articles as k', '(i - 1)::bigint / v_nb_articles as k'))],
  ['make_timestamp avec un bigint', () => verifierTypage(remplacer(RV, '\n  -- G1\n', '\n  -- G1\n  perform make_timestamp(2000, v_n, 1, 0, 0, 0);\n'))],
  ['appel en majuscules avec un bigint', () => verifierTypage(remplacer(RV, '\n  -- G1\n', '\n  -- G1\n  perform MAKE_DATE(2000, v_n, 1);\n'))],
  ['argument de type non inféré', () => verifierTypage(remplacer(RV, 'make_date(2000, m, 1), (make_date', 'make_date(2000, abs(m), 1), (make_date'))],
  ['extract non converti', () => verifierTypage(remplacer(RV, '\n  -- G1\n', '\n  -- G1\n  perform make_interval(days => extract(day from now()));\n'))],
  ['ordre_affichage passé en bigint dans la migration', () => verifierTypage(textes, migrationOrdre.replace(/(\n\s*ordre_affichage\s+)int\b/g, '$1bigint'))],
  ['scripts de volume absents du balayage', () => verifierCouverture({ 'stock-etat-explain.sql': textes['stock-etat-explain.sql'] })],
  ['appel make_* non analysé', () => verifierCouverture(remplacer(RV, '\n  -- G1\n', '\n  -- G1\n  perform make_time(1, 2, 3);\n'))],
  ['on commit drop avant les colonnes (#653, l.93 avant correction)', () => verifierTablesTemporaires(remplacer('stock-etat-egalite-json.sql', 'create temp table egalite653_j (etape text primary key, j jsonb not null) on commit drop;', 'create temp table egalite653_j on commit drop (etape text primary key, j jsonb not null);'))],
  ['on commit drop avant les colonnes (rapprochement)', () => verifierTablesTemporaires(remplacer('stock-rapprochement-egalite-json.sql', 'create temp table egalitesr_j (etape text primary key, j jsonb not null) on commit drop;', 'create temp table egalitesr_j on commit drop (etape text primary key, j jsonb not null);'))],
];
for (const [nom, fn] of mutants) {
  testSync(`mutant refusé : ${nom}`, () => assert.throws(fn, assert.AssertionError));
}

// RÈGLE 4 (STOCK-RAPPROCHEMENT-2, scripts VOLUME-SR2). Les quatre scripts outils/stock-rapprochement2-*.sql :
//   (a) sont dans le balayage et portent \set ON_ERROR_STOP on ;
//   (b) portent les gardes G1 (confirmation), G2 (« test ») et G3 (site connu) AVANT leur première écriture ;
//   (c) le volume, l'égalité et l'explain finissent par rollback ; seul le retrait finit par commit ;
//   (d) le volume ne contient aucun commit ; (e) aucune écriture hors marqueur VOLUME-SR2 dans le retrait.
const SR2 = ['stock-rapprochement2-volume-test.sql', 'stock-rapprochement2-volume-retrait.sql',
  'stock-rapprochement2-explain-test.sql', 'stock-rapprochement2-egalite-json.sql'];
function verifierSR2(tx) {
  for (const nom of SR2) {
    const t = tx[nom];
    assert.ok(t !== undefined, `outils/${nom} absent du balayage`);
    const m = masquer(t);
    assert.ok(/\\set ON_ERROR_STOP on/.test(t), `${nom} : ON_ERROR_STOP absent`);
    for (const g of ['G1', 'G2', 'G3']) assert.ok(t.includes('ARRET ' + g), `${nom} : garde ${g} absente`);
    const premiereEcriture = m.search(/\b(insert\s+into|delete\s+from|update\s+public|create\s+function|create\s+temp)/i);
    const garde = t.indexOf('ARRET G3');
    const ecritureApresGarde = m.search(/\b(insert\s+into|delete\s+from)\b/i);
    assert.ok(premiereEcriture < 0 || garde < ecritureApresGarde || ecritureApresGarde < 0, `${nom} : écriture avant les gardes`);
    const fin = m.trimEnd().split(/\s+/).slice(-1)[0];
    const attendu = nom.includes('retrait') ? 'commit;' : 'rollback;';
    assert.strictEqual(fin, attendu, `${nom} : doit finir par ${attendu}`);
    if (!nom.includes('retrait')) assert.ok(!/\bcommit\s*;/i.test(m.replace(/on\s+commit\s+drop/gi, '')), `${nom} : commit interdit`);
  }
  const volume = tx['stock-rapprochement2-volume-test.sql'];
  for (const c of ['connue_identique', '23:30', "'rejetee'", 'timezone = null', 'truncate', 'acces_createur_autorise']) {
    assert.ok(volume.includes(c), `volume SR2 : cas « ${c} » absent`);
  }
  for (const c of ['row-level security', 'like '+"'%row-level security%'", 'request.jwt.claims', 'set local role authenticated', 'reset role', 'NON TESTE', 'est_createur, false) = false']) {
    assert.ok(volume.includes(c), `volume SR2 : identité simulée, « ${c} » absent`);
  }
  for (const m of volume.matchAll(/has_table_privilege\(([^)]*)\)/g)) {
    assert.ok(!/,[^,]*,\s*'[^']*,[^']*'\s*$/.test(m[1]), `volume SR2 : has_table_privilege avec plusieurs droits (vrai dès qu'un seul existe) : ${m[0]}`);
  }
  for (const d of ['update', 'truncate']) assert.ok(volume.includes(`not has_table_privilege('authenticated', 'public.stock_rapprochement_articles', '${d}')`), `volume SR2 : authenticated sans ${d} non vérifié`);
  const retrait = masquer(tx['stock-rapprochement2-volume-retrait.sql']);
  for (const d of retrait.matchAll(/delete\s+from[^;]*;/gi)) {
    assert.ok(/c_marque/.test(d[0]), `retrait : suppression sans marqueur : ${d[0].slice(0, 60)}`);
  }
}
function sr2(nom, avant, apres) { return remplacer(nom, avant, apres); }
testSync('RÈGLE 4 : scripts VOLUME-SR2 (gardes, rollback, cas sur base)', () => verifierSR2(textes));
[
  ['garde G2 retirée du volume', () => verifierSR2(sr2('stock-rapprochement2-volume-test.sql', "'ARRET G2 : un identifiant", "'ARRET X2 : un identifiant"))],
  ['volume qui finit par commit', () => verifierSR2({ ...textes, 'stock-rapprochement2-volume-test.sql': textes['stock-rapprochement2-volume-test.sql'].replace(/rollback;\s*$/, 'commit;\n') })],
  ['explain qui finit par commit', () => verifierSR2({ ...textes, 'stock-rapprochement2-explain-test.sql': textes['stock-rapprochement2-explain-test.sql'].replace(/rollback;\s*$/, 'commit;\n') })],
  ['cas 23 h 30 retiré', () => verifierSR2(sr2('stock-rapprochement2-volume-test.sql', "time '23:30'", "time '22:30'").constructor === Object ? { ...textes, 'stock-rapprochement2-volume-test.sql': textes['stock-rapprochement2-volume-test.sql'].split('23:30').join('22:30') } : textes)],
  ['suppression du retrait sans marqueur', () => verifierSR2({ ...textes, 'stock-rapprochement2-volume-retrait.sql': textes['stock-rapprochement2-volume-retrait.sql'].replace("delete from public.inventaire_categories c where c.site = v_site and c.nom = c_marque;", 'delete from public.inventaire_categories c where c.site = v_site;') })],
  ['droits authenticated en un seul appel à plusieurs droits', () => verifierSR2({ ...textes, 'stock-rapprochement2-volume-test.sql': textes['stock-rapprochement2-volume-test.sql'].replace("has_table_privilege('authenticated', 'public.stock_rapprochement_articles', 'select') and", "has_table_privilege('authenticated', 'public.stock_rapprochement_articles', 'select, insert, delete') and") })],
  ['update de authenticated non verifie', () => verifierSR2({ ...textes, 'stock-rapprochement2-volume-test.sql': textes['stock-rapprochement2-volume-test.sql'].replace("not has_table_privilege('authenticated', 'public.stock_rapprochement_articles', 'update')", "true") })],
  ['refus accepte sur le code seul (cas 12)', () => verifierSR2({ ...textes, 'stock-rapprochement2-volume-test.sql': textes['stock-rapprochement2-volume-test.sql'].replace("v_refus := v_msg like '%row-level security%';", "v_refus := true;") })],
  ['identite simulee retiree', () => verifierSR2({ ...textes, 'stock-rapprochement2-volume-test.sql': textes['stock-rapprochement2-volume-test.sql'].split('set local role authenticated').join('-- retire') })],
  ['script SR2 absent', () => verifierSR2({ 'stock-etat-explain.sql': textes['stock-etat-explain.sql'] })],
].forEach(([nom, fn]) => testSync(`mutant refusé (SR2) : ${nom}`, () => assert.throws(fn, assert.AssertionError)));
