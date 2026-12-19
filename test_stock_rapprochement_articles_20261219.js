'use strict';

// Épreuve minimale de forme de supabase/migrations/20261219130000_stock_rapprochement_articles.sql
// (STOCK-RAPPROCHEMENT-2, incrément « base », corrections de Guardian 7862045907).
// Aucune base : l'épreuve garde la forme du fichier, pas le résultat de la fonction.
// Les épreuves E1 à E15, les mutants M1 à M13 et le volume VOLUME-SR2 sont l'étape 2.
//
//   C1. Un article présent mais inchangé (connue_identique) prend son dernier relevé antérieur
//       ou égal à la fin du jour du lot : borne haute seule, aucune borne basse.
//   C2. La borne de fin de journée se calcule dans le fuseau du site (sites.timezone lu dans la
//       requête, filtré par p_site), jamais en fuseau de session.
//   C3. Insertion et suppression : gérant du site ou créateur avec acces_createur_autorise, même
//       clause que la lecture ; aucune politique de mise à jour.
//   C4. cree_par reçoit default auth.uid().

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const SQL = fs.readFileSync(path.join(__dirname, 'supabase/migrations/20261219130000_stock_rapprochement_articles.sql'), 'utf8');

let ok = 0;
let ko = 0;
function cas(nom, f) {
  try { f(); ok++; } catch (e) { ko++; console.error('ECHEC ' + nom + '\n  ' + String(e.message).split('\n')[0]); }
}

function lateralV(sql) {
  const i = sql.indexOf('e.nom is not null and s.site=p_site');
  assert.ok(i > 0, 'lateral v introuvable');
  return sql.slice(i, sql.indexOf(') v on true', i));
}
function politique(sql, nom) {
  const i = sql.indexOf('create policy ' + nom);
  assert.ok(i > 0, 'politique ' + nom + ' introuvable');
  return sql.slice(i, sql.indexOf(';\n', i));
}
const CLAUSE_CREATEUR = /\(select je_suis_createur\(\)\) and exists \(select 1 from sites s where s\.site_id = stock_rapprochement_articles\.site and s\.acces_createur_autorise = true\)/;

function verifier(sql) {
  const e = [];
  const v = lateralV(sql);
  if (/s\.releve_le\s*>=?/.test(v)) e.push('C1 borne basse presente');
  if (!/s\.releve_le<\(\(d\.date_releve\+1\)::timestamp at time zone coalesce\(st\.timezone,'UTC'\)\)/.test(v)) e.push('C1/C2 borne haute dans le fuseau du site absente');
  if (/::timestamptz/.test(v)) e.push('C2 fuseau de session');
  if (!/left join sites st on st\.site_id=p_site/.test(sql)) e.push('C2 sites non lu par p_site');
  for (const n of ['insert_gerant_stock_rapprochement_articles', 'delete_gerant_stock_rapprochement_articles']) {
    const p = politique(sql, n);
    if (!CLAUSE_CREATEUR.test(p)) e.push('C3 clause createur absente de ' + n);
    if (!/current_employee_role\(\)\) = 'gerant'/.test(p)) e.push('C3 role gerant absent de ' + n);
  }
  if (/create policy [a-z_]* on public\.stock_rapprochement_articles for update/.test(sql)) e.push('C3 politique de mise a jour');
  if (!/cree_par\s+uuid default auth\.uid\(\)/.test(sql)) e.push('C4 cree_par sans defaut');
  return e;
}

cas('la migration respecte C1 a C4', () => { assert.deepStrictEqual(verifier(SQL), []); });

const MUTANTS = [
  ['M-C1 borne basse rajoutee (jour du lot seul)', s => s.replace("and s.releve_le<((d.date_releve+1)", "and s.releve_le>=d.date_releve::timestamp and s.releve_le<((d.date_releve+1)")],
  ['M-C2 fuseau de session', s => s.replace("((d.date_releve+1)::timestamp at time zone coalesce(st.timezone,'UTC'))", '(d.date_releve+1)::timestamptz')],
  ['M-C2 sites lu sans filtre de site', s => s.replace('left join sites st on st.site_id=p_site', 'left join sites st on true')],
  ['M-C3 insertion sans createur', s => s.replace(/(insert_gerant_stock_rapprochement_articles[\s\S]*?with check \(\(\(select current_employee_role\(\)\) = 'gerant' and site = \(select current_employee_site_id\(\)\)\))\n\s+or [^\n]+\);/, '$1);')],
  ['M-C3 suppression sans createur', s => s.replace(/(delete_gerant_stock_rapprochement_articles[\s\S]*?using \(\(\(select current_employee_role\(\)\) = 'gerant' and site = \(select current_employee_site_id\(\)\)\))\n\s+or [^\n]+\);/, '$1);')],
  ['M-C3 manager ecrivain', s => s.replace(/(insert_gerant_stock_rapprochement_articles[\s\S]*?)= 'gerant'/, "$1= 'manager'")],
  ['M-C3 politique de mise a jour ajoutee', s => s + "\ncreate policy maj on public.stock_rapprochement_articles for update to authenticated using (true);\n"],
  ['M-C4 cree_par sans defaut', s => s.replace('cree_par    uuid default auth.uid(),', 'cree_par    uuid,')],
];
MUTANTS.forEach(([nom, muter]) => {
  cas('mutant refuse : ' + nom, () => {
    const m = muter(SQL);
    assert.notStrictEqual(m, SQL, 'le mutant ne change rien : ancre perdue');
    assert.ok(verifier(m).length > 0, 'le mutant passe');
  });
});

console.log(ok + '/' + (ok + ko) + ' controles passent.');
process.exit(ko ? 1 : 0);
