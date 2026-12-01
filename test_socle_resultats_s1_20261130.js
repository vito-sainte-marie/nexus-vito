'use strict';
// S1 socle des résultats officiels : garde statique de la migration (sans base, sans git).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const D = __dirname;
const M = fs.readFileSync(path.join(D, 'supabase/migrations/20261130110000_socle_resultats_s1.sql'), 'utf8');
let n = 0;
function t(nom, f) { f(); n++; console.log('OK ' + nom); }
const TABLES = ['graphe', 'generations', 'taches', 'lots', 'lignes', 'courant', 'deplacements', 'instantanes', 'incidents', 'demandes'];
const JOURNAUX = ['graphe', 'lots', 'lignes', 'deplacements', 'instantanes', 'incidents', 'demandes'];

TABLES.forEach(x => t('table resultats_' + x + ' créée', () => {
  assert.ok(new RegExp('create table (if not exists )?public\\.resultats_' + x + '\\b').test(M));
}));
t('RLS activée et forcée sur les 10 tables (boucle unique)', () => {
  assert.ok(/foreach t in array array\['graphe', 'generations', 'taches', 'lots', 'lignes', 'courant', 'deplacements', 'instantanes', 'incidents', 'demandes'\]/.test(M));
  assert.ok(/enable row level security/.test(M) && /force row level security/.test(M));
  assert.ok(/revoke all on public\.%I from public, anon, authenticated/.test(M));
});
t('journaux immuables : trigger ligne et truncate sur les 7 tables', () => {
  assert.ok(/foreach t in array array\['graphe', 'lots', 'lignes', 'deplacements', 'instantanes', 'incidents', 'demandes'\]/.test(M));
  assert.ok(/before update or delete on public\.%I for each row execute function public\.resultats_journal_immuable/.test(M));
  assert.ok(/before truncate on public\.%I for each statement/.test(M));
  assert.ok(/errcode = '55000'|using errcode = '55000'/.test(M));
});
t('chaque clé reçue est enregistrée (resultats_demandes) et consultée avant toute génération', () => {
  assert.ok(/primary key \(site_id, cle_idempotence\)/.test(M));
  const f = M.slice(M.indexOf('function public.resultats_demander'));
  assert.ok(/from public\.resultats_demandes/.test(f), 'consultation de la table des demandes');
  assert.ok((f.match(/insert into public\.resultats_demandes/g) || []).length >= 2, 'clé enregistrée dans le cas en_cours et dans le cas normal');
});
t('aucun grant à anon ni public (hors revoke)', () => {
  M.split('\n').filter(l => /^\s*(execute format\(')?\s*grant\b/i.test(l) || /\bgrant\b.*\bto\b/i.test(l)).forEach(l => {
    assert.ok(!/\bto\s+(anon|public)\b/i.test(l), 'grant interdit : ' + l.trim());
  });
});
t('seules 4 tables lisibles par authenticated, restreintes à la station', () => {
  assert.ok(/foreach t in array array\['lots', 'lignes', 'courant', 'instantanes'\]/.test(M));
  assert.ok(/grant select on public\.%I to authenticated/.test(M));
  assert.ok(/using \(site_id = public\.current_employee_site_id\(\)\)/.test(M));
  assert.ok(!/grant (insert|update|delete|all)[^;]*to authenticated/i.test(M));
});
t('une seule fonction accordée à authenticated : resultats_lire_courant(text,text), sans paramètre de station', () => {
  const g = M.match(/grant execute on function [^;]*to authenticated/gi) || [];
  assert.strictEqual(g.length, 1, 'une seule ouverture attendue');
  assert.ok(/resultats_lire_courant\(text, text\)/.test(g[0]));
  const sig = /function public\.resultats_lire_courant\(([^)]*)\)/.exec(M)[1];
  assert.ok(!/site|station/i.test(sig), 'la lecture déduit la station de l\'appelant : ' + sig);
});
t('toute fonction security definer fixe search_path et ferme public/anon', () => {
  const defs = M.split(/create or replace function /).slice(1).filter(b => /security definer/i.test(b.split(/\n\$\$|\$f\$|as \$/)[0]));
  assert.ok(defs.length >= 8, 'fonctions definer trouvées : ' + defs.length);
  defs.forEach(b => assert.ok(/set search_path = public, pg_temp/.test(b.slice(0, 1500)), 'search_path absent : ' + b.slice(0, 60)));
  assert.ok(/revoke all on function public\.%s from public/.test(M) && /revoke all on function public\.%s from anon/.test(M));
});
t('garde de l\'appelant : actif de employees, errcode 42501, dans lire_courant', () => {
  const b = M.slice(M.indexOf('function public.resultats_lire_courant'));
  assert.ok(/employees/.test(b) && /42501/.test(b));
});
t('instantané : refus version_incompatible sur majeure différente', () => {
  assert.ok(/version_incompatible/.test(M) && /split_part\(a\.version_moteur, '\.', 1\) <> g\.majeure_amont::text/.test(M));
});
t('la migration ne planifie aucun job pg_cron (activation = décision distincte du gérant)', () => {
  assert.ok(!/cron\.schedule\s*\(/.test(M.replace(/^\s*--.*$/gm, '')) && !/cron\.unschedule\s*\(/.test(M.replace(/^\s*--.*$/gm, '')));
  assert.ok(/resultats-recuperer/.test(M) && /select public\.resultats_recuperer\(\)/.test(M));
});
console.log('\n' + n + ' épreuves passées');
