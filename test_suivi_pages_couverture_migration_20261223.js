'use strict';
// SUIVI-PAGES-CONSULTEES, contre-audit P1 : épreuve STATIQUE de la migration 20261223160000 (couverture et ouvertures de suivi_pages_resume), sans base.
// Ce qu'elle NE prouve PAS : l'application, le résultat sur des données, les ACL réelles : mesures de Guardian sur Test (section « À mesurer sur Test » de la PR).
// Règle 12.10 : règles, mutants. Comptes : fictifs.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const F = { mig: 'supabase/migrations/20261223160000_suivi_pages_resume_couverture.sql', ret: 'supabase/retours/20261223160000_retour_suivi_pages_resume_couverture.sql',
  ancienne: 'supabase/migrations/20261222100000_suivi_pages_resume.sql', qual: 'docs/deploiement/qualification-ordre-migration-code.json' };
const SRC = Object.fromEntries(Object.entries(F).map(([k, f]) => [k, lire(f)]));
let n = 0, echecs = 0;
const ok = (c, m) => { if (c) { n++; console.log('  ok  ' + m); } else { echecs++; console.error('  ECHEC ' + m); } };
const nu = s => s.replace(/--[^\n]*/g, '');
const blobGit = s => crypto.createHash('sha1').update('blob ' + Buffer.byteLength(s) + '\0').update(s).digest('hex');
const corps = s => { const i = s.indexOf('create or replace function'); return s.slice(i, s.indexOf('$fn$;', i) + 5); };

function epreuve(src) {
  const f = [], mig = nu(src.mig), ret = nu(src.ret);
  if (!/create or replace function public\.suivi_pages_resume\(p_site text, p_jours integer\)\s*returns jsonb/.test(mig)) f.push('signature identique');
  if (/security\s+definer/i.test(mig) || !/security invoker/.test(mig) || !/\bstable\b/.test(mig) || !/set search_path = public, pg_temp/.test(mig)) f.push('invoker, stable, search_path fixe');
  if (/row_security|drop function|create table|alter table|create (unique )?index|create policy|create trigger|create view/i.test(mig)) f.push('structure, politique ou row_security touchés');
  if (/\b(insert into|update \w|delete from|truncate)\b/i.test(mig.replace(/raise exception[^;]*;/g, ''))) f.push('écriture');
  if (!/p_jours not in \(7, 30, 90\)/.test(mig) || !/current_employee_role\(\)\) = 'gerant' and p_site = \(select current_employee_site_id\(\)\)/.test(mig) || !/s\.acces_createur_autorise = true/.test(mig)) f.push('accès et période inchangés');
  const acc = /if p_site is null or not \(([\s\S]*?)\) then/.exec(mig);
  if (acc && /manager|caissier|pompiste/.test(acc[1])) f.push('un autre rôle admis');
  const d = /select min\(pc\.vue_le\) into v_depuis([\s\S]*?);/.exec(mig);
  if (!d) f.push('depuis absent');
  else {
    if (!/join employees e on e\.id = pc\.employee_id/.test(d[1])) f.push('depuis : jointure sur les comptes');
    if (!/e\.site_id = p_site and e\.actif = true and e\.compte_test = false/.test(d[1]) || !/pc\.site = p_site/.test(d[1])) f.push('depuis : mêmes comptes que le dénominateur et filtre de site');
  }
  const pers = /with pers as \(([\s\S]*?)\),/.exec(mig);
  if (!pers || !/e\.site_id = p_site and e\.actif = true and e\.compte_test = false/.test(pers[1])) f.push('dénominateur inchangé');
  const ag = /ag as \(([\s\S]*?)\)\s*select/.exec(mig);
  if (!ag || !/count\(\*\)::integer as ouvertures/.test(ag[1]) || !/pc\.vue_le >= v_borne_du and pc\.vue_le < v_borne_au/.test(ag[1]) || !/as jours/.test(ag[1]) || !/max\(pc\.vue_le\) as derniere/.test(ag[1])) f.push('ouvertures : même agrégat, même période que jours et derniere');
  if (!/'ouvertures', coalesce\(a\.ouvertures, 0\)/.test(mig)) f.push('ouvertures rendues, zéro sans ligne');
  for (const [re, m] of [[/count\(distinct \(pc\.vue_le at time zone v_tz\)::date\)::integer as jours/, 'jours inchangés'], [/order by lower\(p\.nom\), p\.id/, 'ordre alphabétique'], [/'couverte', \(v_depuis is not null and v_depuis <= v_borne_du\)/, 'couverte inchangée'],
    [/from pers p left join ag a on a\.employee_id = p\.id/, 'personnes sans ligne rendues']]) if (!re.test(mig)) f.push(m);
  if (/order by[^)]*\b(jours|pages|derniere|ouvertures)\b/.test(mig.replace(/jsonb_build_object\([^)]*\)/g, ''))) f.push('tri par activité interdit');
  const iRev = ['public', 'anon', 'authenticated'].map(r => mig.indexOf('revoke all on function public.suivi_pages_resume(text, integer) from ' + r + ';')), iG = mig.indexOf('grant execute');
  if (iRev.some(i => i < 0) || iG < 0 || iRev.some(i => i > iG)) f.push('revoke avant grant');
  const grants = [...mig.matchAll(/grant ([^;]*?) on function public\.suivi_pages_resume\(text, integer\) to (\w+);/g)].map(m => m[1] + '>' + m[2]);
  if (grants.join('|') !== 'execute>authenticated') f.push('grants : ' + grants.join('|'));
  if (!/^begin;/m.test(mig) || !/^commit;/m.test(mig) || !/set local lock_timeout = '3s'/.test(mig) || !/has_function_privilege\('anon'/.test(mig) || !/not p\.prosecdef and p\.provolatile = 's'/.test(mig)) f.push('transaction, lock_timeout, contrôle de fin');
  // Le corps ne diffère de l'ancien QUE par ces deux changements.
  const retombe = corps(src.mig).replace(/  -- Première ouverture[\s\S]*?compte_test = false;/, '  select min(pc.vue_le) into v_depuis from pages_consultees pc where pc.site = p_site;')
    .replace('           count(*)::integer as ouvertures,\n', '').replace("'ouvertures', coalesce(a.ouvertures, 0), ", '');
  if (retombe !== corps(src.ancienne)) f.push('le corps change autre chose que depuis et ouvertures');
  if (corps(src.ret) !== corps(src.ancienne) || /drop table|delete from|truncate|drop function/i.test(ret)) f.push('retour : corps ancien à l\'identique, rien de destructif');
  if (!/grant execute on function public\.suivi_pages_resume\(text, integer\) to authenticated;/.test(ret) || !/^begin;/m.test(ret) || !/^commit;/m.test(ret)) f.push('retour : droits et transaction');
  let q; try { q = JSON.parse(src.qual).migrations['20261223160000']; } catch (e) { q = null; }
  if (!q) f.push('entrée de qualification absente');
  else {
    if (q.etat !== 'atomique_ou_procedure_speciale' || q.procedure !== F.ret) f.push('etat ou procedure');
    // Mesure de Guardian (Test puis Production, commentaires 8004570863 et 8004626837) : de lui, sur le blob de CE fichier.
    if (!q.mesure || q.mesure.par !== 'Guardian' || q.mesure.source !== 'catalogue' || q.mesure.blob_migration !== blobGit(src.mig) || !/^Guardian \(mesure Test et Production, commentaire 8004626837/.test(q.valide_par || '') || q.valide_le !== '2026-12-23') f.push('mesure de Guardian absente, hors périmètre ou non signée par lui');
    if (!String(q.trace || '').includes(blobGit(src.mig))) f.push('blob périmé dans la qualification');
    if (!/migration avant code/i.test(q.justification || '')) f.push('ordre vis-à-vis du code non dit');
  }
  return f;
}
const rep = (s, a, b) => { if (!s.includes(a)) throw new Error('ancre absente : ' + a.slice(0, 50)); return s.split(a).join(b); };
const MUTANTS = [
  ['SECURITY DEFINER', 'mig', s => rep(s, 'security invoker', 'security definer')],
  ['depuis de toute la station', 'mig', s => rep(s, "from pages_consultees pc join employees e on e.id = pc.employee_id\n   where pc.site = p_site and e.site_id = p_site and e.actif = true and e.compte_test = false;", 'from pages_consultees pc where pc.site = p_site;')],
  ['depuis sans filtre de site', 'mig', s => rep(s, 'where pc.site = p_site and e.site_id = p_site and e.actif = true', 'where e.site_id = p_site and e.actif = true')],
  ['depuis qui garde les comptes de test', 'mig', s => rep(s, 'and e.actif = true and e.compte_test = false;', 'and e.actif = true;')],
  ['ouvertures retirées de l\'agrégat', 'mig', s => rep(s, '           count(*)::integer as ouvertures,\n', '')],
  ['ouvertures non rendues', 'mig', s => rep(s, "'ouvertures', coalesce(a.ouvertures, 0), ", '')],
  ['ouvertures nulles sans ligne', 'mig', s => rep(s, "coalesce(a.ouvertures, 0)", 'a.ouvertures')],
  ['période d\'agrégat élargie', 'mig', s => rep(s, 'pc.vue_le >= v_borne_du and pc.vue_le < v_borne_au', 'pc.vue_le >= v_borne_du')],
  ['jours comptés en lignes', 'mig', s => rep(s, 'count(distinct (pc.vue_le at time zone v_tz)::date)::integer as jours', 'count(*)::integer as jours')],
  ['tri par activité', 'mig', s => rep(s, 'order by lower(p.nom), p.id', 'order by jours desc, p.id')],
  ['manager admis', 'mig', s => rep(s, "(select current_employee_role()) = 'gerant' and p_site", "(select current_employee_role()) = any (array['manager','gerant']) and p_site")],
  ['signature changée', 'mig', s => rep(s, 'suivi_pages_resume(p_site text, p_jours integer)', 'suivi_pages_resume(p_site text, p_jours integer, p_x integer default 0)')],
  ['droit pour anon', 'mig', s => rep(s, 'to authenticated;\n\ncomment', 'to authenticated;\ngrant execute on function public.suivi_pages_resume(text, integer) to anon;\n\ncomment')],
  ['revoke retiré', 'mig', s => rep(s, 'revoke all on function public.suivi_pages_resume(text, integer) from anon;\n', '')],
  ['écriture ajoutée', 'mig', s => rep(s, "  select min(pc.vue_le) into v_depuis", "  delete from pages_consultees where false;\n  select min(pc.vue_le) into v_depuis")],
  ['une autre chose change dans le corps', 'mig', s => rep(s, "v_borne_au := (v_au + 1)::timestamp at time zone v_tz;", "v_borne_au := (v_au + 2)::timestamp at time zone v_tz;")],
  ['colonne ajoutée à la table', 'mig', s => rep(s, 'begin;\nset local', 'begin;\nalter table pages_consultees add column x int;\nset local')],
  ['retour qui ne remet pas l\'ancien corps', 'ret', s => rep(s, "count(distinct pc.page)::integer as pages,", "count(distinct pc.page)::integer as pages, count(*)::integer as ouvertures,")],
  ['retour destructif', 'ret', s => rep(s, 'begin;', 'begin;\ndrop function if exists public.suivi_pages_resume(text, integer);')],
  ['mesure signée par un autre que Guardian', 'qual', s => { const j = JSON.parse(s); j.migrations['20261223160000'].mesure.par = 'CC'; return JSON.stringify(j); }],
  ['mesure vidée', 'qual', s => { const j = JSON.parse(s); j.migrations['20261223160000'].mesure = {}; return JSON.stringify(j); }],
  ['valide_par vidé', 'qual', s => { const j = JSON.parse(s); j.migrations['20261223160000'].valide_par = ''; return JSON.stringify(j); }],
  ['blob mesuré périmé', 'qual', s => { const j = JSON.parse(s); j.migrations['20261223160000'].mesure.blob_migration = '0'.repeat(40); return JSON.stringify(j); }],
  ['blob périmé', 'mig', s => s + '\n-- changement après la qualification\n'],
];
const base = epreuve(SRC); ok(base.length === 0, 'migration, retour et qualification : aucun écart' + (base.length ? ' : ' + base.join(' | ') : ''));
for (const [nom, cible, mut] of MUTANTS) {
  let tue;
  try { tue = epreuve({ ...SRC, [cible]: mut(SRC[cible]) }).length > 0; }
  catch (x) { tue = !/ancre absente/.test(x.message); if (!tue) ok(false, x.message); }
  ok(tue, 'mutant tué : ' + nom);
}
console.log('\n' + n + ' vérifications' + (echecs ? ', ' + echecs + ' échec(s)' : '')); process.exit(echecs ? 1 : 0);
