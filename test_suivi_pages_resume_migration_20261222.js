'use strict';
// SUIVI-PAGES-CONSULTEES, incrément 3 : épreuve STATIQUE de la migration 20261222100000 (fonction suivi_pages_resume), sans base. Ce qu'elle NE prouve PAS : l'application,
// le résultat sur des données (jours, fuseau, personnes sans ligne), les ACL réelles, l'EXECUTE réel des fonctions des politiques : mesures de Guardian
// (outils/suivi-pages-resume-test.sql, non joué ici). Règle 12.10 : règles, mutants. Sites et comptes : fictifs.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const F = { mig: 'supabase/migrations/20261222100000_suivi_pages_resume.sql', ret: 'supabase/retours/20261222100000_retour_suivi_pages_resume.sql', qual: 'docs/deploiement/qualification-ordre-migration-code.json', sql: 'outils/suivi-pages-resume-test.sql' };
const SRC = Object.fromEntries(Object.entries(F).map(([k, f]) => [k, lire(f)]));
let n = 0, echecs = 0;
const ok = (c, m) => { if (c) { n++; console.log('  ok  ' + m); } else { echecs++; console.error('  ECHEC ' + m); } };
const nu = s => s.replace(/--[^\n]*/g, '');
const blobGit = s => crypto.createHash('sha1').update('blob ' + Buffer.byteLength(s) + '\0').update(s).digest('hex');

function epreuve(src) {
  const f = [], mig = nu(src.mig), ret = nu(src.ret);
  if (!/create or replace function public\.suivi_pages_resume\(p_site text, p_jours integer\)\s*returns jsonb/.test(mig)) f.push('signature');
  if (/security\s+definer/i.test(mig)) f.push('SECURITY DEFINER interdit : la RLS de l\'appelant doit s\'appliquer');
  if (!/security invoker/.test(mig) || !/\bstable\b/.test(mig)) f.push('security invoker et stable attendus');
  if (!/set search_path = public, pg_temp/.test(mig)) f.push('search_path fixé');
  if (/row_security/.test(mig)) f.push('row_security ne doit pas être touché');
  // Période : 7, 30 ou 90, rien d'autre.
  if (!/p_jours not in \(7, 30, 90\)/.test(mig)) f.push('période limitée à 7, 30, 90');
  // Accès : gérant du site demandé OU créateur autorisé sur ce site. Jamais le manager ni un autre site.
  const acc = /if p_site is null or not \(([\s\S]*?)\) then\s*raise exception 'droit_refuse/.exec(mig);
  if (!acc) f.push('refus explicite absent');
  else {
    if (!/current_employee_role\(\)\) = 'gerant' and p_site = \(select current_employee_site_id\(\)\)/.test(acc[1])) f.push('gérant du site demandé attendu');
    if (!/je_suis_createur\(\)\) and exists \(select 1 from sites s where s\.site_id = p_site and s\.acces_createur_autorise = true\)/.test(acc[1])) f.push('créateur autorisé sur ce site attendu');
    if (/manager|caissier|pompiste|renfort/.test(acc[1])) f.push('un autre rôle que gérant et créateur est admis');
  }
  if (!/auth\.uid\(\) is null/.test(mig)) f.push('connexion exigée');
  // Fuseau : sites.timezone, échec visible, aucun repli en dur.
  if (!/select s\.timezone into v_tz from sites s where s\.site_id = p_site/.test(mig) || !/raise exception 'fuseau_absent/.test(mig)) f.push('fuseau lu de sites.timezone avec échec visible');
  if (/(America|Europe|Africa|Asia|Indian|Pacific)\/\w+|coalesce\(\s*nullif\(\s*\(?select s\.timezone/i.test(mig)) f.push('fuseau en dur ou repli silencieux');
  // Période calculée dans le fuseau, une fois ; jours distincts dans le fuseau ; bornes passées à la page.
  for (const [re, m] of [[/v_au := \(now\(\) at time zone v_tz\)::date/, 'aujourd\'hui dans le fuseau'], [/v_du := v_au - \(p_jours - 1\)/, 'début = aujourd\'hui moins (jours - 1)'],
    [/v_borne_du := v_du::timestamp at time zone v_tz/, 'borne de début'], [/v_borne_au := \(v_au \+ 1\)::timestamp at time zone v_tz/, 'borne de fin exclusive'],
    [/count\(distinct \(pc\.vue_le at time zone v_tz\)::date\)/, 'jours distincts dans le fuseau'], [/count\(distinct pc\.page\)/, 'pages distinctes'], [/max\(pc\.vue_le\)/, 'dernière ouverture'],
    [/pc\.vue_le >= v_borne_du and pc\.vue_le < v_borne_au/, 'filtre de période, fin exclue'], [/pc\.site = p_site/, 'filtre de site'], [/'borne_du', v_borne_du, 'borne_au', v_borne_au/, 'bornes rendues à la page'],
    [/'couverte', \(v_depuis is not null and v_depuis <= v_borne_du\)/, 'couverte rendue (la page ne compare rien)']]) if (!re.test(mig)) f.push(m);
  // Personnes : comptes actifs du site hors comptes de test ; ordre alphabétique, jamais par activité.
  if (!/e\.site_id = p_site and e\.actif = true and e\.compte_test = false/.test(mig)) f.push('personnes : actifs du site, hors comptes de test');
  if (!/order by lower\(p\.nom\), p\.id/.test(mig)) f.push('ordre alphabétique');
  if (/order by[^)]*\b(jours|pages|derniere)\b/.test(mig.replace(/jsonb_build_object\([^)]*\)/g, ''))) f.push('tri par activité interdit');
  if (!/from pers p left join ag a on a\.employee_id = p\.id/.test(mig)) f.push('personnes sans ligne rendues (jointure gauche)');
  // Aucune écriture, aucune structure, aucune colonne générée, aucun index (piège de la volatilité).
  if (/\b(insert|update|delete|truncate)\b\s+(into|from|\w)/i.test(mig.replace(/raise exception[^;]*;/g, '')) && /\binsert into|\bupdate \w|\bdelete from|\btruncate\b/i.test(mig)) f.push('écriture');
  if (/create table|alter table|create (unique )?index|generated always|create policy|create view|create trigger|create extension/i.test(mig)) f.push('structure, colonne générée, index, politique, vue ou déclencheur interdits');
  // Droits : revoke public, anon, authenticated avant le grant ; grant execute à authenticated seul.
  const iRev = ['public', 'anon', 'authenticated'].map(r => mig.indexOf('revoke all on function public.suivi_pages_resume(text, integer) from ' + r + ';')), iG = mig.indexOf('grant execute');
  if (iRev.some(i => i < 0) || iG < 0 || iRev.some(i => i > iG)) f.push('revoke de public, anon et authenticated avant grant');
  const grants = [...mig.matchAll(/grant ([^;]*?) on function public\.suivi_pages_resume\(text, integer\) to (\w+);/g)].map(m => m[1] + '>' + m[2]);
  if (grants.join('|') !== 'execute>authenticated') f.push('grants : ' + grants.join('|'));
  if (/to anon|to public|grant all|grant execute[^;]*to authenticated, anon/i.test(mig.replace(/revoke[^;]*;/g, ''))) f.push('droit pour anon ou public');
  if (!/^begin;/m.test(mig) || !/^commit;/m.test(mig) || !/set local lock_timeout = '3s'/.test(mig)) f.push('transaction ou lock_timeout');
  if (!/has_function_privilege\('anon'/.test(mig) || !/not p\.prosecdef and p\.provolatile = 's'/.test(mig)) f.push('contrôle de fin de migration');
  // Retour arrière.
  if (!src.ret || !/drop function if exists public\.suivi_pages_resume\(text, integer\)/.test(ret)) f.push('retour : suppression de la fonction'); else if (/drop table|delete from|truncate/i.test(ret)) f.push('retour : ne doit toucher aucune donnée');
  // Script de Guardian : transaction annulée, cas et EXECUTE des fonctions de la politique, échec bruyant.
  const sq = src.sql, sqn = nu(sq);
  if (!/^begin;/m.test(sq) || !/rollback;\s*$/.test(sq) || /\bcommit\s*;/i.test(sqn)) f.push('script : une transaction annulée');
  for (const c of ['1 manager refuse', '2 caissier refuse', '3 gerant sur un autre site refuse', '4 gerant d un autre site refuse', '5 periode de 5 jours refusee', '7a 7 jours : 2 jours distincts', '7c dernière ouverture', '8 30 jours', '9 une personne sans ligne', '6d aucun compte de test', '6e ordre alphabétique', "'acl '", 'invoker, stable, search_path fixé']) if (!sq.includes(c)) f.push('script : cas absent « ' + c + ' »');
  for (const fn of ['public.current_employee_role()', 'public.current_employee_site_id()', 'public.je_suis_createur()']) if (!sq.includes(fn)) f.push('script : EXECUTE non contrôlé pour ' + fn);
  if (/NON TESTE/.test(sq) || !/ECHEC PREALABLE : aucun site/.test(sq) || /\breturn;/.test(sqn.split('do $cas$')[1] || '')) f.push('script : un cas peut sortir muet');
  if (/insert into (public\.)?(employees|sites)/i.test(sqn)) f.push('script : compte ou site créé');
  // Préalable : le caissier et le manager ne servent qu'au refus (seul le rôle compte, donc aucun filtre compte_test) ;
  // la personne observée est active et non test ; l'autre gérant est pris même inactif.
  const bloc = (sq.split('create temp table cpt as')[1] || '').split('do $prealable$')[0], lignes = bloc.split('\n');
  const avecCaissier = lignes.filter(l => /'caissier'/.test(l));
  if (avecCaissier.length < 2) f.push('script : le caissier n\'est pas choisi dans les deux sous-requêtes du préalable');
  if (avecCaissier.some(l => /compte_test/.test(l))) f.push('script : le préalable filtre compte_test pour le caissier (sur Test, tous les caissiers sont des comptes de test)');
  const lObs = lignes.filter(l => /as observe/.test(l)).join(' ');
  if (!/e\.actif and not e\.compte_test/.test(lObs)) f.push('script : la personne observée doit être active et non test');
  if (!lignes.some(l => /\bo\.actif and not o\.compte_test/.test(l))) f.push('script : le choix du site n\'exige pas une personne active non test');
  const lAutre = lignes.filter(l => /as autre_gerant/.test(l)).join(' ');
  if (!lAutre || /e\.actif/.test(lAutre)) f.push('script : l\'autre gérant doit être pris même inactif');
  if (/c\.caissier, 'ESSAI/.test(sq) || !/c\.observe, 'ESSAI/.test(sq)) f.push('script : les lignes de l\'essai doivent viser la personne observée, pas le caissier');
  if (!/= c\.observe;/.test(sq)) f.push('script : la personne observée n\'est pas retrouvée dans la liste');
  // Qualification.
  let q; try { q = JSON.parse(src.qual).migrations['20261222100000']; } catch (e) { q = null; }
  if (!q) f.push('entrée de qualification absente');
  else {
    if (Object.keys(q.mesure || {}).length === 0 || !/7909821197/.test(String(q.valide_par || ''))) f.push('mesure ou valide_par absents : la mesure de Guardian sur Test (7909821197) n\'est pas inscrite');
    if (q.mesure && q.mesure.blob_migration !== blobGit(src.mig)) f.push('la mesure porte un autre blob que le fichier de migration');
    if (q.procedure !== F.ret || q.etat !== 'atomique_ou_procedure_speciale') f.push('procedure ou etat');
    if (!String(q.trace || '').includes(blobGit(src.mig))) f.push('blob périmé dans la qualification');
  }
  return f;
}
const rep = (s, a, b) => { if (!s.includes(a)) throw new Error('ancre absente : ' + a.slice(0, 50)); return s.split(a).join(b); };
const MUTANTS = [
  ['SECURITY DEFINER', 'mig', s => rep(s, 'security invoker', 'security definer')],
  ['non stable (volatile)', 'mig', s => rep(s, '\nstable\n', '\nvolatile\n')],
  ['search_path retiré', 'mig', s => rep(s, 'set search_path = public, pg_temp', '')],
  ['row_security désactivé', 'mig', s => rep(s, 'set search_path = public, pg_temp', 'set search_path = public, pg_temp\nset row_security = off')],
  ['période libre', 'mig', s => rep(s, 'p_jours not in (7, 30, 90)', 'p_jours < 1')],
  ['manager admis', 'mig', s => rep(s, "(select current_employee_role()) = 'gerant' and p_site", "(select current_employee_role()) = any (array['manager','gerant']) and p_site")],
  ['gérant sans filtre de site', 'mig', s => rep(s, "(select current_employee_role()) = 'gerant' and p_site = (select current_employee_site_id())", "(select current_employee_role()) = 'gerant'")],
  ['créateur non autorisé admis', 'mig', s => rep(s, ' and s.acces_createur_autorise = true', '')],
  ['refus explicite retiré', 'mig', s => rep(s, "if p_site is null or not (", 'if false and (')],
  ['connexion non exigée', 'mig', s => rep(s, 'if auth.uid() is null then', 'if false then')],
  ['fuseau en dur (repli)', 'mig', s => rep(s, "select s.timezone into v_tz from sites s where s.site_id = p_site;", "select coalesce(s.timezone, 'America/Martinique') into v_tz from sites s where s.site_id = p_site;")],
  ['fuseau absent sans échec', 'mig', s => rep(s, "raise exception 'fuseau_absent", "raise notice 'fuseau_absent")],
  ['période en UTC (sans fuseau)', 'mig', s => rep(s, 'count(distinct (pc.vue_le at time zone v_tz)::date)', 'count(distinct pc.vue_le::date)')],
  ['fin de période incluse', 'mig', s => rep(s, 'pc.vue_le < v_borne_au', 'pc.vue_le <= v_borne_au')],
  ['début décalé d\'un jour', 'mig', s => rep(s, 'v_au - (p_jours - 1)', 'v_au - p_jours')],
  ['pages non distinctes', 'mig', s => rep(s, 'count(distinct pc.page)', 'count(pc.page)')],
  ['sans filtre de site dans les lignes', 'mig', s => rep(s, 'where pc.site = p_site and', 'where')],
  ['comptes de test inclus', 'mig', s => rep(s, ' and e.compte_test = false', '')],
  ['comptes inactifs inclus', 'mig', s => rep(s, 'e.actif = true and ', '')],
  ['tri par activité', 'mig', s => rep(s, 'order by lower(p.nom), p.id', 'order by coalesce(a.jours, 0) desc, p.id')],
  ['personnes sans ligne perdues (jointure interne)', 'mig', s => rep(s, 'from pers p left join ag a', 'from pers p join ag a')],
  ['« couverte » retirée (la page comparerait)', 'mig', s => rep(s, "'couverte', (v_depuis is not null and v_depuis <= v_borne_du),", '')],
  ['bornes non rendues', 'mig', s => rep(s, "'borne_du', v_borne_du, 'borne_au', v_borne_au,", '')],
  ['colonne générée ajoutée', 'mig', s => rep(s, 'commit;', 'alter table public.pages_consultees add column jour date generated always as ((vue_le at time zone \'UTC\')::date) stored;\ncommit;')],
  ['index sur expression ajouté', 'mig', s => rep(s, 'commit;', 'create index x on public.pages_consultees (((vue_le at time zone \'UTC\')::date));\ncommit;')],
  ['écriture dans la fonction', 'mig', s => rep(s, 'select min(pc.vue_le) into v_depuis', 'delete from pages_consultees where false; select min(pc.vue_le) into v_depuis')],
  ['revoke anon retiré', 'mig', s => rep(s, 'revoke all on function public.suivi_pages_resume(text, integer) from anon;', '')],
  ['revoke authenticated retiré', 'mig', s => rep(s, 'revoke all on function public.suivi_pages_resume(text, integer) from authenticated;', '')],
  ['grant à anon', 'mig', s => rep(s, 'grant execute on function public.suivi_pages_resume(text, integer) to authenticated;', 'grant execute on function public.suivi_pages_resume(text, integer) to authenticated;\ngrant execute on function public.suivi_pages_resume(text, integer) to anon;')],
  ['grant avant revoke', 'mig', s => rep(rep(s, 'revoke all on function public.suivi_pages_resume(text, integer) from authenticated;\n', ''), 'comment on function', 'revoke all on function public.suivi_pages_resume(text, integer) from authenticated;\ncomment on function')],
  ['sans lock_timeout', 'mig', s => rep(s, "set local lock_timeout = '3s';", '')],
  ['retour absent', 'ret', () => ''],
  ['retour qui supprime des données', 'ret', s => rep(s, 'drop function if exists', 'delete from public.pages_consultees;\ndrop function if exists')],
  ['script sans rollback', 'sql', s => s.replace(/rollback;\s*$/, 'commit;\n')],
  ['script sans le cas manager', 'sql', s => rep(s, '1 manager refuse', '1 x')],
  ['script sans EXECUTE des fonctions de politique', 'sql', s => rep(s, "'public.je_suis_createur()'", "'public.autre()'")],
  ['script : caissier filtré compte_test (sous-requête)', 'sql', s => rep(s, "e.role = 'caissier' and e.actif and e.site_id", "e.role = 'caissier' and e.actif and not e.compte_test and e.site_id")],
  ['script : caissier filtré compte_test (choix du site)', 'sql', s => rep(s, "c.role = 'caissier' and c.actif and c.site_id", "c.role = 'caissier' and c.actif and not c.compte_test and c.site_id")],
  ['script : observé sans filtre compte_test', 'sql', s => rep(s, "e.actif and not e.compte_test and e.site_id = g.site_id", "e.actif and e.site_id = g.site_id")],
  ['script : site sans exigence d\'un compte non test', 'sql', s => rep(s, "o.actif and not o.compte_test", "o.actif")],
  ['script : autre gérant exigé actif', 'sql', s => rep(s, "e.role = 'gerant' and coalesce(e.est_createur, false) = false and e.site_id <> g.site_id", "e.role = 'gerant' and e.actif and coalesce(e.est_createur, false) = false and e.site_id <> g.site_id")],
  ['script : essai écrit sur le caissier', 'sql', s => s.split("c.observe, 'ESSAI").join("c.caissier, 'ESSAI")],
  ['script : personne observée non retrouvée', 'sql', s => s.split("= c.observe;").join("= c.caissier;")],
  ['script avec cas muet', 'sql', s => rep(s, "ECHEC PREALABLE : aucun site", 'NOTE : aucun site')],
  ['script qui crée un compte', 'sql', s => rep(s, 'begin;', "begin;\ninsert into employees (id) values (gen_random_uuid());")],
  ['mesure vidée', 'qual', s => s.replace(/("20261222100000": \{[\s\S]*?"mesure": )\{[\s\S]*?\n      \}/, '$1{}')],
  ['valide_par sans le commentaire de la mesure', 'qual', s => s.replace('Guardian (mesure Test, commentaire 7909821197, tete 96cc7d10)', '')],
  ['mesure sur un autre blob', 'qual', s => s.replace(/("blob_migration": ")22bab3f299e5b439415c7068a294598b167c2e5f/, '$1' + '0'.repeat(40))],
  ['blob périmé', 'qual', s => rep(s, blobGit(SRC.mig), '0'.repeat(40))],
];
(() => {
  const base = epreuve(SRC); ok(base.length === 0, 'fonction, retour, script et qualification : aucun écart' + (base.length ? ' : ' + base.join(' | ') : ''));
  for (const [nom, cible, mut] of MUTANTS) { let tue; try { const s = Object.assign({}, SRC); s[cible] = mut(SRC[cible]); ok(s[cible] !== SRC[cible], 'ancre du mutant « ' + nom + ' » présente'); tue = epreuve(s).length > 0; } catch (e) { tue = !/ancre absente/.test(e.message); if (!tue) ok(false, e.message); } ok(tue, 'mutant tué : ' + nom); }
  console.log('\n' + n + ' vérifications' + (echecs ? ', ' + echecs + ' échec(s)' : '')); process.exit(echecs ? 1 : 0);
})();
