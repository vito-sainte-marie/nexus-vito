#!/usr/bin/env node
// MULTISITE-TRINITE, lot a7 : rattrapage du dépôt pour employees_public
// (migration 20261217110000_multisite_a7_rattrapage_employees_public.sql).
//
// Règles gardées (règle -> épreuve -> mutants) :
//   R1  la vue est en security_invoker = true (droits et RLS de l'appelant) ;
//   R2  anon n'a plus le SELECT, et la migration ne rend aucun droit à anon ni à public ;
//   R3  forme : transaction, lock_timeout, aucune donnée touchée, aucune redéfinition de la vue
//       (un create or replace pourrait changer les colonnes), 20261201180000 non touchée ;
//   R4  l'état final rejoué depuis le dépôt (baseline + 20260904105148 + a7) est celui attendu,
//       et rejouer a7 sur cet état ne change rien (idempotence).

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, 'supabase/migrations');
const MIG = '20261217110000_multisite_a7_rattrapage_employees_public.sql';
const SOURCE = fs.readFileSync(path.join(DIR, MIG), 'utf8');

const sansCommentaires = sql => sql.split('\n').map(l => l.replace(/--.*$/, '')).join('\n');

// Modèle d'état de la vue : options + privilèges par rôle, rejoué sur les énoncés du texte.
function rejouer(etat, sqlBrut) {
  const sql = sansCommentaires(sqlBrut);
  const e = { invoker: etat.invoker, droits: Object.fromEntries(Object.entries(etat.droits).map(([k, v]) => [k, new Set(v)])) };
  const TOUS = ['select', 'insert', 'update', 'delete', 'truncate', 'references', 'trigger'];
  const re = /(grant|revoke)\s+([\w,\s]+?)\s+on\s+(?:table\s+)?"?public"?\."?employees_public"?\s+(to|from)\s+"?(\w+)"?\s*;|alter view\s+public\.employees_public\s+set\s*\(\s*security_invoker\s*=\s*(true|false)\s*\)|alter view\s+public\.employees_public\s+reset\s*\(\s*security_invoker\s*\)/gi;
  let m;
  while ((m = re.exec(sql))) {
    if (/^alter/i.test(m[0])) { e.invoker = /reset/i.test(m[0]) ? false : m[5].toLowerCase() === 'true'; continue; }
    const privs = /^all/i.test(m[2].trim()) ? TOUS : m[2].split(',').map(s => s.trim().toLowerCase());
    const role = m[4].toLowerCase();
    e.droits[role] = e.droits[role] || new Set();
    for (const p of privs) (m[1].toLowerCase() === 'grant' ? e.droits[role].add(p) : e.droits[role].delete(p));
  }
  return e;
}
const fige = e => JSON.stringify({ invoker: e.invoker, droits: Object.fromEntries(Object.entries(e.droits).map(([k, v]) => [k, [...v].sort()]).sort()) });

const VIDE = { invoker: false, droits: {} };
function etatDepot(a7) {
  const fichiers = fs.readdirSync(DIR).filter(f => f.endsWith('.sql')).sort();
  let e = VIDE;
  for (const f of fichiers) {
    const txt = f === MIG ? a7 : fs.readFileSync(path.join(DIR, f), 'utf8');
    if (/employees_public/.test(txt)) e = rejouer(e, txt);
  }
  return e;
}

const REGLES = {
  R1_security_invoker(sql) {
    const s = sansCommentaires(sql);
    assert.ok(/alter view public\.employees_public set \(security_invoker = true\);/.test(s), 'security_invoker = true absent');
  },
  R2_anon_sans_select(sql) {
    const s = sansCommentaires(sql);
    assert.ok(/revoke select on public\.employees_public from anon;/.test(s), 'SELECT anon non retiré');
    assert.ok(!/\bgrant\b/i.test(s), 'la migration accorde un droit');
  },
  R3_forme(sql) {
    const s = sansCommentaires(sql);
    assert.ok(/^\s*begin;\s*\nset local lock_timeout = '\d+s';/m.test(s), 'begin + lock_timeout absent');
    assert.ok(/commit;\s*$/.test(s.trim() + '\n'), 'commit final absent');
    assert.ok(!/create (or replace )?view/i.test(s), 'la vue est redéfinie');
    assert.ok(!/\b(insert into|update public\.|delete from|drop )/i.test(s), 'données ou objets touchés');
    assert.ok(!/connexion_createur|20261201180000/.test(s), '20261201180000 touchée');
  },
  R4_etat_rejoue_et_idempotence(sql) {
    const fin = etatDepot(sql);
    assert.strictEqual(fin.invoker, true, 'état rejoué : security_invoker faux');
    assert.ok(!(fin.droits.anon || new Set()).size, `état rejoué : anon garde ${[...(fin.droits.anon || [])].join(',')}`);
    assert.ok((fin.droits.authenticated || new Set()).has('select'), 'état rejoué : authenticated perd le SELECT');
    assert.ok((fin.droits.service_role || new Set()).has('select'), 'état rejoué : service_role perd le SELECT');
    assert.strictEqual(fige(rejouer(fin, sql)), fige(fin), 'rejouer a7 sur l\'état final change quelque chose');
  },
};

const MUTANTS = [
  ['R1', 'security_invoker retiré', s => s.replace('alter view public.employees_public set (security_invoker = true);', '')],
  ['R1', 'security_invoker à false', s => s.replace('security_invoker = true);', 'security_invoker = false);')],
  ['R2', 'revoke anon retiré', s => s.replace('revoke select on public.employees_public from anon;', '')],
  ['R2', 'SELECT rendu à anon', s => s.replace('revoke select on public.employees_public from anon;', 'grant select on public.employees_public to anon;')],
  ['R3', 'lock_timeout retiré', s => s.replace("set local lock_timeout = '5s';", '')],
  ['R3', 'vue redéfinie', s => s.replace('commit;', 'create or replace view public.employees_public as select id from public.employees;\ncommit;')],
  ['R4', 'revoke visant authenticated', s => s.replace('from anon;', 'from authenticated;')],
  ['R4', 'security_invoker retiré (état rejoué)', s => s.replace('alter view public.employees_public set (security_invoker = true);', '')],
];

function rouge(r, sql) {
  const f = Object.entries(REGLES).find(([k]) => k.startsWith(r + '_'))[1];
  try { f(sql); return false; } catch { return true; }
}

for (const [nom, f] of Object.entries(REGLES)) { f(SOURCE); console.log(`  ✓ ${nom}`); }
for (const r of Object.keys(REGLES).map(k => k.split('_')[0])) assert.ok(MUTANTS.some(([x]) => x === r), `${r} : aucun mutant`);
for (const [r, nom, mut] of MUTANTS) {
  const m = mut(SOURCE);
  assert.notStrictEqual(m, SOURCE, `mutant sans effet : ${nom}`);
  assert.ok(rouge(r, m), `mutant survivant (${r}) : ${nom}`);
  console.log(`  ✓ mutant tué (${r}) : ${nom}`);
}

// Aucun code applicatif ne lit la vue (le retrait du SELECT anon ne casse aucun écran).
const lecteurs = fs.readdirSync(__dirname)
  .filter(f => /\.(html|js)$/.test(f) && !f.startsWith('test_'))
  .filter(f => /employees_public/.test(fs.readFileSync(path.join(__dirname, f), 'utf8')));
assert.deepStrictEqual(lecteurs, [], `lecteurs de employees_public : ${lecteurs.join(', ')}`);
console.log('  ✓ aucun écran ni script ne lit employees_public');

console.log('\ntest_multisite_a7_employees_public_20261217 : OK');
