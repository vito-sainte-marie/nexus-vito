'use strict';
// SUIVI-PAGES-CONSULTEES, incrément 1 : épreuve STATIQUE de la migration 20261221100000, sans base. Les CHECK et la tranche sont extraits du SQL et rejoués en
// JavaScript sur des jeux qui diffèrent. Ce que cette épreuve NE prouve PAS : l'application sur une base, les noms réels des contraintes et des index sur Test,
// les ACL, l'EXECUTE des fonctions des politiques, la présence de pg_cron, la durée de pose, le comportement réel de `on conflict do nothing` : tout cela est la
// mesure de Guardian (outils/suivi-pages-rls-test.sql, non joué ici). Règle 12.10 : chaque règle a son épreuve et ses mutants. Sites et comptes : fictifs.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const F = { mig: 'supabase/migrations/20261221100000_suivi_pages_consultees.sql', ret: 'supabase/retours/20261221100000_retour_suivi_pages_consultees.sql', qual: 'docs/deploiement/qualification-ordre-migration-code.json', sql: 'outils/suivi-pages-rls-test.sql' };
const SRC = { mig: lire(F.mig), ret: lire(F.ret), qual: lire(F.qual), sql: lire(F.sql) };
let n = 0, echecs = 0;
const ok = (c, m) => { if (c) { n++; console.log('  ok  ' + m); } else { echecs++; console.error('  ECHEC ' + m); } };
const nu = s => s.replace(/--[^\n]*/g, '');
const blobGit = s => crypto.createHash('sha1').update('blob ' + Buffer.byteLength(s) + '\0').update(s).digest('hex');
const PAGES = [['NEXUS-Cockpit-v2', true], ['a', true], ['NEXUS-Pages-Consultees-v1.html', true], ['a'.repeat(80), true], ['NEXUS-X?retour=1', false], ['NEXUS-X#haut', false], ['dossier/NEXUS-X', false], ['', false], ['a'.repeat(81), false], ['NEXUS X', false], ['NEXUS-é', false], ['NEXUS-X\n', false]];
// Instants : (secondes depuis l'époque, tranche attendue) ; deux instants dans la même tranche, deux tranches, et deux instants proches à cheval sur une frontière.
const T0 = 1800000000 - (1800000000 % 300);

function epreuve(src) {
  const f = [], mig = nu(src.mig), ret = nu(src.ret);
  // Page : CHECK par expression régulière.
  const chk = /page\s+text not null check \(page ~ '([^']+)'\)/.exec(mig);
  if (!chk) f.push('CHECK de page absent');
  else for (const [p, att] of PAGES) { const r = new RegExp(chk[1]).test(p); if (r !== att) f.push('page « ' + p.slice(0, 20) + ' » : ' + r + ' au lieu de ' + att); }
  // Tranche : colonne générée, 300 secondes ; dédoublonnage par index unique.
  const tr = /tranche\s+bigint generated always as \(\(floor\(extract\(epoch from \(vue_le at time zone 'UTC'\)\) \/ (\d+)\)\)::bigint\) stored/.exec(mig);
  if (!tr) f.push('colonne tranche absente');
  else {
    const d = Number(tr[1]), t = s => Math.floor(s / d);
    if (d !== 300) f.push('la tranche doit faire 300 secondes');
    if (t(T0 + 10) !== t(T0 + 290)) f.push('deux instants de la même tranche : tranches différentes');
    if (t(T0 + 10) === t(T0 + 370)) f.push('six minutes plus tard : même tranche');
    if (t(T0 + 295) === t(T0 + 305) && d === 300) f.push('frontière : deux instants à 10 secondes sur deux tranches doivent être séparés');
  }
  const idx = [...mig.matchAll(/create (unique )?index if not exists (\w+)\s+on public\.pages_consultees \(([^)]*)\)/g)].map(m => (m[1] ? 'U ' : '') + m[3].replace(/\s+/g, ' ').trim());
  for (const att of ['U site, employee_id, page, tranche', 'site, vue_le', 'site, employee_id, vue_le']) if (!idx.includes(att)) f.push('index absent : ' + att);
  if (idx.length !== 3) f.push('trois index attendus, ' + idx.length);
  // Colonne générée : jamais extract(epoch from), date_part ou date_trunc directement sur un timestamptz (STABLE, 42P17).
  const tz = [...mig.matchAll(/^\s+(\w+)\s+timestamptz\b/gm)].map(m => m[1]);
  if (tz.length < 1) f.push('aucune colonne timestamptz repérée');
  for (const g of mig.matchAll(/generated always as \(([\s\S]*?)\) stored/g)) for (const c of tz) if (new RegExp('(extract\\s*\\(\\s*\\w+\\s+from\\s+|date_part\\s*\\(\\s*\\S+\\s*,\\s*|date_trunc\\s*\\(\\s*\\S+\\s*,\\s*)' + c + '\\b').test(g[1])) f.push('colonne générée sur timestamptz non immuable : ' + c);
  // Colonnes : défauts et références.
  for (const [re, m] of [[/employee_id uuid not null default auth\.uid\(\) references public\.employees\(id\) on delete cascade/, 'employee_id : défaut auth.uid(), employees, cascade'], [/site\s+text not null references public\.sites\(site_id\)/, 'site référence sites'], [/vue_le\s+timestamptz not null default now\(\)/, 'vue_le : heure du serveur par défaut']]) if (!re.test(mig)) f.push(m);
  // Politiques : une insertion pour soi et son site, une lecture gérant et créateur autorisé ; jamais update, delete ni all.
  const pol = [...mig.matchAll(/create policy (\w+) on public\.pages_consultees for (\w+) to (\w+)/g)].map(m => m[2] + ':' + m[3]);
  if (pol.sort().join() !== 'insert:authenticated,select:authenticated') f.push('politiques : ' + pol.join());
  if (/for (update|delete|all)\b/i.test(mig)) f.push('politique update, delete ou all');
  const ins = /for insert to authenticated\s+with check \(([^;]*)\);/.exec(mig), sel = /for select to authenticated\s+using \(([^;]*)\);/.exec(mig);
  if (!ins || !/employee_id = \(select auth\.uid\(\)\)/.test(ins[1]) || !/site = \(select current_employee_site_id\(\)\)/.test(ins[1]) || /\bor\b/.test(ins[1])) f.push('insertion : employee_id = auth.uid() et site = site du compte, sans branche or');
  if (!sel || !/= 'gerant' and site = \(select current_employee_site_id\(\)\)/.test(sel[1]) || !/je_suis_createur\(\)\) and exists \(select 1 from sites s where s\.site_id = pages_consultees\.site and s\.acces_createur_autorise = true\)/.test(sel[1]) || /manager|caissier|pompiste/.test(sel[1])) f.push('lecture : gérant du site et créateur autorisé, ni manager ni autre rôle');
  if (!/alter table public\.pages_consultees enable row level security/.test(mig)) f.push('RLS non activée');
  // Droits : revoke avant grant, insertion par colonnes, rien pour anon ni public, aucun grant execute.
  const iRev = ['public', 'anon', 'authenticated'].map(r => mig.indexOf('revoke all on public.pages_consultees from ' + r + ';')), iGrant = mig.search(/\bgrant\b/);
  if (iRev.some(i => i < 0) || iRev.some(i => i > iGrant)) f.push('revoke all de public, anon et authenticated avant tout grant');
  const grants = [...mig.matchAll(/grant ([^;]*?) on public\.pages_consultees to (\w+);/g)].map(m => m[1].replace(/\s+/g, ' ') + '>' + m[2]);
  if (grants.sort().join('|') !== 'insert (site, employee_id, page)>authenticated|select>authenticated') f.push('grants : ' + grants.join(' | '));
  if (/grant execute|grant all|to anon|to public\b(?!;)/i.test(mig.replace(/revoke all[^;]*;/g, ''))) f.push('grant execute, grant all, ou droit pour anon ou public');
  // Aucune fonction, aucun SECURITY DEFINER, aucun row_security ; garde multisite ; transaction.
  if (/security definer|create (or replace )?function|row_security|create view|create trigger (?!zz_nexus_site_garde)/i.test(mig)) f.push('fonction, SECURITY DEFINER, row_security, vue ou déclencheur non prévu');
  if (!/create trigger zz_nexus_site_garde\s+before insert on public\.pages_consultees\s+for each row execute function public\.nexus_garde_site_ligne\('site'\)/.test(mig)) f.push('garde multisite absente');
  if (!/^begin;/m.test(mig) || !/^commit;/m.test(mig) || !/set local lock_timeout = '3s'/.test(mig)) f.push('transaction ou lock_timeout');
  // Purge pg_cron : idempotente, 90 jours, échoue sans pg_cron.
  const iUn = mig.indexOf('cron.unschedule'), iSc = mig.indexOf('cron.schedule');
  if (iUn < 0 || iSc < 0 || iUn > iSc || !/jobname = 'nexus_purge_pages_consultees'/.test(mig) || !/cron\.schedule\('nexus_purge_pages_consultees'/.test(mig)) f.push('tâche pg_cron non idempotente (unschedule puis schedule, même nom)');
  if (!/delete from public\.pages_consultees where vue_le < now\(\) - interval '90 days'/.test(mig)) f.push('commande de purge à 90 jours');
  if (!/pg_cron absent/.test(mig) || !/not exists \(select 1 from pg_extension where extname = 'pg_cron'\)/.test(mig)) f.push('sans pg_cron la migration doit échouer');
  // Retour arrière : refuse s'il y a des lignes, supprime la tâche puis la table.
  if (!src.ret) f.push('retour arrière absent');
  else {
    const g = ret.indexOf('RETOUR REFUSE'), u = ret.indexOf('cron.unschedule'), d = ret.indexOf('drop table if exists public.pages_consultees');
    if (g < 0 || u < 0 || d < 0 || !(g < u && u < d)) f.push('retour : garde, puis suppression de la tâche, puis de la table');
    if (!/nexus\.confirmer_perte_pages_consultees/.test(ret) || !/exists \(select 1 from public\.pages_consultees\)/.test(ret)) f.push('retour : refus si des lignes existent, confirmation explicite');
    if (/\bdelete from\b|\btruncate\b/.test(ret)) f.push('retour : suppression de lignes par delete ou truncate');
  }
  // Script de RLS pour Guardian : transaction annulée, cas demandés, jamais de nom réel.
  const sq = src.sql;
  if (!/^begin;/m.test(sq) || !/rollback;\s*$/.test(sq) || /\bcommit\s*;/i.test(nu(sq))) f.push('script : une transaction annulée');
  for (const c of ['2 insertion pour un autre employe', '3 insertion sur un autre site', '4 vue_le fourni par le client', '5a page avec ?', '5b page avec #', '5c page avec /', '6a meme tranche', '6d deux tranches', '7b lecture du caissier', '7c lecture du manager', '8a update refuse', '8b delete refuse', '8c truncate refuse']) if (!sq.includes(c)) f.push('script : cas absent « ' + c + ' »');
  // Aucun cas ne peut sortir muet : pas de NON TESTE, pas de return dans le bloc des cas, pas de branche "is not null then perform", exception préalable, site choisi complet.
  const sqn = nu(sq);
  if (/NON TESTE/.test(sq) || /\breturn;/.test(sqn.split('do $cas$')[1] || '') || /is not null then perform/.test(sqn)) f.push('script : un cas peut sortir muet');
  if (!/raise exception 'ECHEC PREALABLE : aucun site/.test(sqn) || !/raise exception 'ECHEC PREALABLE : un seul site/.test(sqn)) f.push('script : exception préalable absente');
  if (!/c\.role = 'caissier' and c\.site_id = e\.site_id/.test(sqn) || !/m\.role = 'manager' and coalesce\(m\.est_createur, false\) = false and m\.site_id = e\.site_id/.test(sqn) || !/e\.role = 'gerant' and coalesce\(e\.est_createur, false\) = false\s+and exists/.test(sqn)) f.push('script : le site choisi doit avoir gérant non créateur, caissier et manager non créateur');
  if (/insert into (public\.)?(employees|sites)/i.test(nu(sq)) || !sq.includes("'ESSAI-SUIVI'")) f.push('script : compte ou site créé, ou marqueur absent');
  // Qualification : mesure de Guardian sur Test inscrite (commentaire 7896092104), blob mesure = blob du fichier.
  let q; try { q = JSON.parse(src.qual).migrations['20261221100000']; } catch (e) { q = null; }
  if (!q) f.push('entrée de qualification absente');
  else {
    if (Object.keys(q.mesure || {}).length === 0 || !/7896092104/.test(String(q.valide_par || ''))) f.push('mesure ou valide_par absents : la mesure de Guardian sur Test (7896092104) n\'est pas inscrite');
    if (q.mesure && q.mesure.blob_migration !== blobGit(src.mig)) f.push('la mesure porte un autre blob que le fichier de migration');
    if (q.procedure !== F.ret || q.etat !== 'atomique_ou_procedure_speciale') f.push('procedure ou etat');
    if (!String(q.trace || '').includes(blobGit(src.mig))) f.push('blob périmé dans la qualification (' + blobGit(src.mig) + ')');
  }
  return f;
}
const rep = (s, a, b) => { if (!s.includes(a)) throw new Error('ancre absente : ' + a.slice(0, 50)); return s.split(a).join(b); };
const MUTANTS = [
  ['insertion pour un autre employé', 'mig', s => rep(s, 'with check (employee_id = (select auth.uid()) and site', 'with check (site')],
  ['insertion sur un autre site', 'mig', s => rep(s, 'with check (employee_id = (select auth.uid()) and site = (select current_employee_site_id()))', 'with check (employee_id = (select auth.uid()))')],
  ['insertion avec branche créateur (or)', 'mig', s => rep(s, 'with check (employee_id = (select auth.uid()) and site = (select current_employee_site_id()))', 'with check ((employee_id = (select auth.uid()) and site = (select current_employee_site_id())) or (select je_suis_createur()))')],
  ['vue_le fourni par le client (grant sur toutes les colonnes)', 'mig', s => rep(s, 'grant insert (site, employee_id, page) on', 'grant insert (site, employee_id, page, vue_le) on')],
  ['insertion sur toute la table', 'mig', s => rep(s, 'grant insert (site, employee_id, page) on', 'grant insert on')],
  ['vue_le sans défaut serveur', 'mig', s => rep(s, 'vue_le      timestamptz not null default now(),', 'vue_le      timestamptz not null,')],
  ['page sans ancre ^', 'mig', s => rep(s, "page ~ '^[A-Za-z0-9._-]{1,80}$'", "page ~ '[A-Za-z0-9._-]{1,80}'")],
  ['page admettant ? # /', 'mig', s => rep(s, "'^[A-Za-z0-9._-]{1,80}$'", "'^[A-Za-z0-9._?#/-]{1,80}$'")],
  ['page vide admise', 'mig', s => rep(s, "{1,80}$'", "{0,80}$'")],
  ['page de 200 caractères admise', 'mig', s => rep(s, "{1,80}$'", "{1,200}$'")],
  ['ancienne expression non immuable revient', 'mig', s => rep(s, "extract(epoch from (vue_le at time zone 'UTC'))", 'extract(epoch from vue_le)')],
  ['date_trunc direct sur timestamptz', 'mig', s => rep(s, "extract(epoch from (vue_le at time zone 'UTC'))", "extract(epoch from date_trunc('minute', vue_le))")],
  ['date_part direct sur timestamptz', 'mig', s => rep(s, "extract(epoch from (vue_le at time zone 'UTC'))", "date_part('epoch', vue_le)")],
  ['tranche de 60 secondes', 'mig', s => rep(s, "time zone 'UTC')) / 300", "time zone 'UTC')) / 60")],
  ['tranche de 1 jour', 'mig', s => rep(s, "time zone 'UTC')) / 300", "time zone 'UTC')) / 86400")],
  ['index unique sans employé', 'mig', s => rep(s, '(site, employee_id, page, tranche)', '(site, page, tranche)')],
  ['index unique sans page', 'mig', s => rep(s, '(site, employee_id, page, tranche)', '(site, employee_id, tranche)')],
  ['index unique sans tranche', 'mig', s => rep(s, '(site, employee_id, page, tranche)', '(site, employee_id, page)')],
  ['index (site, vue_le) retiré', 'mig', s => rep(s, 'create index if not exists idx_pages_consultees_site_vue\n  on public.pages_consultees (site, vue_le);', '')],
  ['politique update ajoutée', 'mig', s => rep(s, '-- Volontairement aucune politique update ni delete.', 'create policy maj_x on public.pages_consultees for update to authenticated using (true);')],
  ['politique delete ajoutée', 'mig', s => rep(s, '-- Volontairement aucune politique update ni delete.', 'create policy sup_x on public.pages_consultees for delete to authenticated using (true);')],
  ['lecture du manager', 'mig', s => rep(s, "(select current_employee_role()) = 'gerant'", "(select current_employee_role()) = any (array['manager','gerant'])")],
  ['lecture sans filtre de site', 'mig', s => rep(s, "= 'gerant' and site = (select current_employee_site_id())", "= 'gerant'")],
  ['créateur non autorisé admis', 'mig', s => rep(s, ' and s.acces_createur_autorise = true', '')],
  ['TRUNCATE ouvert (revoke all retiré)', 'mig', s => rep(s, 'revoke all on public.pages_consultees from authenticated;', '')],
  ['anon ouvert (revoke anon retiré)', 'mig', s => rep(s, 'revoke all on public.pages_consultees from anon;', '')],
  ['grant delete ajouté', 'mig', s => rep(s, 'grant select on public.pages_consultees to authenticated;', 'grant select, delete on public.pages_consultees to authenticated;')],
  ['grant à anon', 'mig', s => rep(s, 'grant select on public.pages_consultees to authenticated;', 'grant select on public.pages_consultees to authenticated;\ngrant select on public.pages_consultees to anon;')],
  ['revoke après grant', 'mig', s => rep(rep(s, 'revoke all on public.pages_consultees from authenticated;\n', ''), 'grant insert (site, employee_id, page) on public.pages_consultees to authenticated;', 'grant insert (site, employee_id, page) on public.pages_consultees to authenticated;\nrevoke all on public.pages_consultees from authenticated;')],
  ['fonction SECURITY DEFINER nouvelle', 'mig', s => rep(s, 'commit;', "create function public.suivi_x() returns void language sql security definer as $f$ select 1 $f$;\ncommit;")],
  ['garde multisite retirée', 'mig', s => rep(s, "execute function public.nexus_garde_site_ligne('site')", "execute function public.autre()")],
  ['tâche pg_cron non idempotente (schedule seul)', 'mig', s => rep(s, "  perform cron.unschedule(jobid) from cron.job where jobname = 'nexus_purge_pages_consultees';\n", '')],
  ['purge à 365 jours', 'mig', s => rep(s, "interval '90 days'$cmd$", "interval '365 days'$cmd$")],
  ['migration sans pg_cron qui continue', 'mig', s => rep(s, "raise exception 'SUIVI-PAGES-CONSULTEES : pg_cron absent", "raise notice 'pg_cron absent")],
  ['sans lock_timeout', 'mig', s => rep(s, "set local lock_timeout = '3s';", '')],
  ['retour arrière absent', 'ret', () => ''],
  ['retour sans garde des lignes', 'ret', s => rep(s, "and exists (select 1 from public.pages_consultees)", "and false")],
  ['retour qui garde la tâche', 'ret', s => rep(s, "perform cron.unschedule(jobid) from cron.job where jobname = 'nexus_purge_pages_consultees';", 'null;')],
  ['retour qui supprime les lignes par delete', 'ret', s => rep(s, 'drop table if exists', 'delete from public.pages_consultees;\ndrop table if exists')],
  ['script : cas muet NON TESTE (manager absent)', 'sql', s => rep(s, "  perform pg_temp.note('7c lecture du manager", "  if c.manager is null then insert into res values ('7c', false, 'NON TESTE'); return; end if;\n  perform pg_temp.note('7c lecture du manager")],
  ['script : branche muette is not null then perform', 'sql', s => rep(s, "  if c.autre_gerant is null then", "  if c.autre_gerant is not null then perform 1; end if;\n  if c.autre_gerant is null then")],
  ['script : exception préalable retirée', 'sql', s => rep(s, "ECHEC PREALABLE : aucun site", "NOTE : aucun site")],
  ['script : site sans manager exigé', 'sql', s => rep(s, "and exists (select 1 from employees m where m.role = 'manager' and coalesce(m.est_createur, false) = false and m.site_id = e.site_id)", "")],
  ['script : site sans caissier exigé', 'sql', s => rep(s, "exists (select 1 from employees c where c.role = 'caissier' and c.site_id = e.site_id)", "true")],
  ['script : gérant créateur admis', 'sql', s => rep(s, "e.role = 'gerant' and coalesce(e.est_createur, false) = false\n          and exists", "e.role = 'gerant'\n          and exists")],
  ['script de RLS sans rollback', 'sql', s => s.replace(/rollback;\s*$/, 'commit;\n')],
  ['script sans le cas autre employé', 'sql', s => rep(s, '2 insertion pour un autre employe', '2 x')],
  ['script sans le cas autre site', 'sql', s => rep(s, '3 insertion sur un autre site', '3 x')],
  ['script qui crée un compte', 'sql', s => rep(s, 'begin;', "begin;\ninsert into employees (id) values (gen_random_uuid());")],
  ['mesure vidée', 'qual', s => s.replace(/("20261221100000": \{[\s\S]*?"mesure": )\{[\s\S]*?\n      \}/, '$1{}')],
  ['valide_par sans le commentaire de la mesure', 'qual', s => s.replace('Guardian (mesure Test, commentaire 7896092104, tete 3b91fc6d)', '')],
  ['mesure sur un autre blob', 'qual', s => s.replace(/("blob_migration": ")269fdc94025f745a0222a5abf3c243d02271ec06/, '$1' + '0'.repeat(40))],
  ['blob périmé dans la qualification', 'qual', s => rep(s, blobGit(SRC.mig), '0'.repeat(40))],
];
(() => {
  const base = epreuve(SRC); ok(base.length === 0, 'migration, retour, script et qualification : aucun écart' + (base.length ? ' : ' + base.join(' | ') : ''));
  ok(PAGES.filter(p => p[1]).length === 4 && PAGES.filter(p => !p[1]).length === 8, 'jeux de pages : valides et refusées');
  for (const [nom, cible, mut] of MUTANTS) {
    let tue; try { const s = Object.assign({}, SRC); s[cible] = mut(SRC[cible]); ok(s[cible] !== SRC[cible], 'ancre du mutant « ' + nom + ' » présente'); tue = epreuve(s).length > 0; } catch (e) { tue = !/ancre absente/.test(e.message); if (!tue) ok(false, e.message); }
    ok(tue, 'mutant tué : ' + nom);
  }
  console.log('\n' + n + ' vérifications' + (echecs ? ', ' + echecs + ' échec(s)' : '')); process.exit(echecs ? 1 : 0);
})();
