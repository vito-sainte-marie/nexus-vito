// MULTISITE-C1 étape B (19/12/2026) : public.mise_en_route_etat(p_site) est une lecture seule, SECURITY INVOKER,
// filtrée par site, qui rend « inconnu » quand elle ne peut pas conclure (référentiel v1.3, 12.10 : règle, épreuve, mutants).
// Ces épreuves lisent le texte de la migration : la fonction n'est exécutée contre aucune base ici. Son comportement réel
// (RLS par rôle) est mesuré par Guardian sur Test.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const mutantTue = (nom, f) => { let rouge = false; try { f(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };
const sans = (s, x, y) => { assert.ok(s.includes(x), 'ancre absente : ' + x.slice(0, 60)); return s.replace(x, y); };
const FICHIER = 'supabase/migrations/20261219100000_multisite_c1_mise_en_route_etat.sql';
const PROCEDURE = 'docs/deploiement/procedure-mise-en-route-station.md';
const brut = lire(FICHIER);
const sql = s => s.replace(/--[^\n]*/g, '').replace(/\s+/g, ' ').toLowerCase();
const corpsDe = s => { const m = /as \$fn\$(.*)\$fn\$;/.exec(s); assert.ok(m, 'corps $fn$ introuvable'); return m[1]; };
const sansLitteraux = s => s.replace(/'(?:[^']|'')*'/g, "'L'");
const instructions = (corps, cible) => (corps.match(new RegExp(cible + ' := [^;]*;', 'g')) || []);
const litteraux = s => (s.match(/'(?:[^']|'')*'/g) || []).map(x => x.slice(1, -1));
const segments = corps => corps.split('return next;');
const THEMES = ['Identité', 'Équipe', 'Carburants', 'Boutique et stock', 'FDJ', 'Imports', 'Automatismes'];
const ETATS = ['fait', 'partiel', 'a_faire', 'inconnu'], CLASSES = ['bloquant', 'dégradé', 'optionnel'];
const INVERIFIABLES = ['equipe_auth', 'supervision_referentiel', 'import_worker_ocr', 'calendrier_workflows'];

// Règle 1 : lecture seule.
function lectureSeule(src) {
  const s = sql(src), c = sansLitteraux(corpsDe(s));
  assert.ok(/\bstable\b/.test(s) && !/\bvolatile\b/.test(s), 'stable');
  assert.ok(!/\b(insert|update|delete|truncate|alter|create|drop|merge|copy|grant|revoke|perform|execute|notify|lock)\b/.test(c), 'aucune écriture ni DDL dans le corps');
  assert.ok(!/\b(insert into|update public|delete from|truncate|alter table|create table|drop table|drop column)\b/.test(s), 'aucune écriture ni DDL dans la migration');
}
// Règle 2 : INVOKER, search_path explicite.
function invoker(src) {
  const s = sql(src);
  assert.ok(s.includes('security invoker') && !s.includes('security definer'), 'security invoker');
  assert.ok(s.includes('set search_path = public, pg_temp'), 'search_path explicite');
  assert.ok((s.match(/create or replace function/g) || []).length === 1, 'une seule fonction');
}
// Règle 3 : droits.
function droits(src) {
  const s = sql(src), f = 'function public.mise_en_route_etat(text)';
  assert.ok(s.includes('revoke all on ' + f + ' from public;'), 'revoke public');
  assert.ok(s.includes('revoke all on ' + f + ' from anon;'), 'revoke anon');
  assert.ok(s.includes('grant execute on ' + f + ' to authenticated;'), 'grant authenticated');
  assert.ok((s.match(/\bgrant\b/g) || []).length === 1, 'un seul grant');
  assert.ok(!/to (anon|public|service_role)\b/.test(s) && !s.includes('service_role'), 'ni anon, ni public, ni service_role');
}
// Règle 4 : un élément illisible rend inconnu, jamais a_faire.
function illisibleInconnu(src) {
  const c = corpsDe(sql(src));
  const blocs = (c.match(/if v_site_lisible then begin/g) || []).length;
  const pieges = (c.match(/exception when insufficient_privilege or undefined_table or undefined_column then/g) || []).length;
  assert.ok(blocs >= 15 && pieges === blocs + 1, 'chaque lecture est gardée par v_site_lisible et par son exception (' + blocs + '/' + pieges + ')');
  assert.ok((c.match(/\bfrom public\./g) || []).length === blocs + 1, 'aucune lecture hors bloc gardé');
  for (const seg of segments(c)) {
    if (!seg.includes("'a_faire'")) continue;
    const e = instructions(seg, 'etat').join(' ');
    assert.ok(/^etat := case when v_\w+ is null (or v_b )?then 'inconnu'/.test(e), 'a_faire précédé du cas illisible : ' + seg.slice(-200));
    const parGestion = /when [^']*v_gestion[^']*then 'a_faire'/.test(e);
    const parSiteVisible = /when v_b then 'fait' else 'a_faire'/.test(e) && seg.includes('from public.sites s where s.site_id = p_site');
    const parExclusion = /^etat := case when v_n is null then 'inconnu' when not \(v_gestion or v_createur\) then 'inconnu' when v_n > 0 then 'fait' else 'a_faire' end;$/.test(e);
    assert.ok(parGestion || parSiteVisible || parExclusion,'a_faire seulement si l\'absence est concluante : ' + e);
  }
  for (const k of INVERIFIABLES) {
    const m = new RegExp("cle := '" + k + "';[^;]*;[^;]*; etat := 'inconnu'; detail := '[^']*à vérifier par le créateur';").exec(c);
    assert.ok(m, 'inconnu à vérifier par le créateur : ' + k);
  }
  const ov = segments(c).find(x => x.includes("cle := 'objectifs_valider'"));
  assert.ok(ov && !ov.includes("'a_faire'") && ov.includes('à vérifier par le créateur'), 'objectifs_valider jamais a_faire');
}
// Règle 5 : aucune donnée commerciale dans les détails.
function detailsFixes(src) {
  const c = corpsDe(sql(src)), sl = sansLitteraux(c);
  assert.ok(!sl.includes('||') && !/\b(format|concat|to_char|string_agg|array_agg|json_agg|jsonb_agg)\s*\(/.test(sl) && !/::text\b/.test(sl), 'aucune concaténation ni mise en forme');
  assert.ok(!/\b(sum|avg|min|max)\s*\(/.test(sl), 'aucun agrégat de valeur');
  assert.ok(!/\b(montant|prix|tarif|marge|chiffre|ca_\w*|quantite|stock_\w*|valeur)\b/.test(sl.replace(/nexus_stock_reappro_config/g, '')), 'aucune colonne commerciale lue');
  const ds = instructions(sansLitteraux(c), 'detail');
  assert.ok(ds.length === 23, 'vingt-trois détails (' + ds.length + ')');
  for (const d of ds) {
    const forme = d.replace(/when (?:(?! then ).)*? then 'L'/g, "'L'");
    assert.ok(/^detail := (case ('L' )+(else 'L' )?end|'L');$/.test(forme), 'détail littéral : ' + d);
  }
  for (const l of instructions(c, 'detail').flatMap(litteraux)) assert.ok(!/\d/.test(l), 'aucun chiffre dans un détail : ' + l);
}
// Règle 6 : chaque requête porte le filtre du site.
function filtreSite(src) {
  const c = corpsDe(sql(src));
  const reqs = c.match(/from public\.\w+ \w+[^;]*;/g) || [];
  assert.ok(reqs.length >= 15, 'requêtes trouvées (' + reqs.length + ')');
  for (const r of reqs) assert.ok(/ where \w+\.(site|site_id) = p_site\b/.test(r), 'filtre du site absent : ' + r);
}
// Règle 7 : aucun nom réel (site pilote, second site, fuseau).
const B1 = lire('supabase/migrations/20261218100000_station_config_localisation_insite360.sql');
const PILOTE = /where site = '([a-z0-9-]+)'/.exec(B1)[1];
function aucunNomReel(src) {
  const parts = PILOTE.split('-').filter(p => p.length >= 4);
  assert.ok(!src.toLowerCase().includes(PILOTE), 'identifiant du site pilote absent');
  for (const p of parts) assert.ok(!new RegExp('\\b' + p + '\\b', 'i').test(src), 'fragment de nom réel absent');
  assert.ok(!/\b(Europe|America|Africa|Asia|Indian|Pacific|Atlantic|Australia|Antarctica|Etc)\/[A-Z]/.test(src), 'aucun fuseau IANA');
  for (const l of litteraux(sql(src))) assert.ok(!/^[a-z0-9]+(-[a-z0-9]+)+$/.test(l), 'aucun identifiant de site écrit : ' + l);
}
// Hors périmètre : ni auth, ni pg_cron, ni tables de supervision fermées à authenticated.
function horsPerimetre(src) {
  const s = sansLitteraux(sql(src));
  assert.ok(!/\b(auth|cron|vault|storage|net|extensions)\.\w/.test(s), 'aucun schéma hors public');
  assert.ok(!/\b(delegation_versions|supervision_delais|moteur_documentaire_etat)\b/.test(s), 'aucune table fermée à authenticated');
}
// Forme du résultat : sept thèmes, trois classes, quatre états, clés uniques.
function forme(src) {
  const c = corpsDe(sql(src));
  const th = new Set((c.match(/theme := '([^']*)'/g) || []).map(x => x.slice(10, -1)));
  assert.deepStrictEqual([...th].sort(), THEMES.map(t => t.toLowerCase()).sort(), 'sept thèmes');
  const cl = new Set((c.match(/classe := '([^']*)'/g) || []).map(x => x.slice(11, -1)));
  assert.deepStrictEqual([...cl].sort(), CLASSES.slice().sort(), 'trois classes');
  const et = new Set(instructions(c, 'etat').flatMap(litteraux));
  assert.deepStrictEqual([...et].sort(), ETATS.slice().sort(), 'quatre états');
  const cles = (c.match(/cle := '([^']*)'/g) || []).map(x => x.slice(8, -1));
  assert.ok(cles.length === 23 && new Set(cles).size === 23, 'vingt-trois clés uniques');
  assert.ok(segments(c).length === 24, 'une ligne rendue par clé');
}

// Chaque mutant est tué par la règle qu'il vise, et non par une autre.
lectureSeule(brut); ok(true, 'règle 1 : lecture seule (stable, aucune écriture ni DDL dans le corps)');
invoker(brut); ok(true, 'règle 2 : SECURITY INVOKER, search_path explicite, une seule fonction');
droits(brut); ok(true, 'règle 3 : revoke public et anon, grant authenticated seul');
illisibleInconnu(brut); ok(true, 'règle 4 : illisible rend inconnu, a_faire seulement si l\'absence est concluante');
detailsFixes(brut); ok(true, 'règle 5 : détails littéraux, aucune donnée commerciale');
filtreSite(brut); ok(true, 'règle 6 : chaque requête porte le filtre du site');
aucunNomReel(brut); aucunNomReel(lire(PROCEDURE)); ok(true, 'règle 7 : aucun nom réel dans la migration ni dans la procédure');
horsPerimetre(brut); ok(true, 'ni auth, ni pg_cron, ni table fermée à authenticated');
forme(brut); ok(true, 'sept thèmes, trois classes, quatre états, vingt-trois clés');

const q = JSON.parse(lire('docs/deploiement/qualification-ordre-migration-code.json')).migrations['20261219100000'];
ok(q && q.etat === 'additive_compatible_avant_code' && !('mesure' in q) && q.valide_le === null && /MESURE_ABSENTE/.test(q.trace) && q.procedure === PROCEDURE && fs.existsSync(path.join(D, q.procedure)), 'fiche de qualification avant mesure : additive, sans mesure (Guardian la remplit), procédure présente');
const proc = lire(PROCEDURE);
ok((proc.match(/^### \d+\. /gm) || []).length === 12 && proc.includes('le second site') && proc.includes('mise_en_route_etat'), 'procédure : douze gestes, « le second site », contrôle commun');
const ordre = fs.readdirSync(path.join(D, 'supabase/migrations')).filter(f => /^\d{14}_/.test(f)).sort();
ok(ordre[ordre.length - 1] >= '20261219100000', 'la migration est la plus récente ou suivie d\'une plus récente');

mutantTue('une écriture dans le corps', () => lectureSeule(sans(brut, '  return;\nend;', "  insert into public.sites(site_id) values ('x');\n  return;\nend;")));
mutantTue('la fonction devient volatile', () => lectureSeule(sans(brut, '\nstable\n', '\nvolatile\n')));
mutantTue('SECURITY DEFINER', () => invoker(sans(brut, 'security invoker', 'security definer')));
mutantTue('search_path retiré', () => invoker(sans(brut, 'set search_path = public, pg_temp\n', '')));
mutantTue('revoke anon retiré', () => droits(sans(brut, 'revoke all on function public.mise_en_route_etat(text) from anon;', '')));
mutantTue('revoke public retiré', () => droits(sans(brut, 'revoke all on function public.mise_en_route_etat(text) from public;', '')));
mutantTue('grant à anon', () => droits(brut + '\ngrant execute on function public.mise_en_route_etat(text) to anon;'));
mutantTue('grant à service_role', () => droits(brut + '\ngrant execute on function public.mise_en_route_etat(text) to service_role;'));
mutantTue('equipe_auth rendu a_faire', () => illisibleInconnu(sans(brut, "cle := 'equipe_auth'; theme := 'Équipe'; classe := 'bloquant';\n  etat := 'inconnu';", "cle := 'equipe_auth'; theme := 'Équipe'; classe := 'bloquant';\n  etat := 'a_faire';")));
mutantTue('absence non concluante rendue a_faire', () => illisibleInconnu(sans(brut, "when v_gestion then 'a_faire' else 'inconnu' end;\n  detail := case when v_n is null then 'Lecture impossible pour ce compte'\n                 when v_n > 0 then 'Réglages FDJ présents'", "else 'a_faire' end;\n  detail := case when v_n is null then 'Lecture impossible pour ce compte'\n                 when v_n > 0 then 'Réglages FDJ présents'")));
mutantTue('lecture illisible rendue a_faire', () => illisibleInconnu(sans(brut, "etat := case when v_n is null then 'inconnu' when v_n > 0 then 'fait'\n               when v_gestion then 'a_faire' else 'inconnu' end;\n  detail := case when v_n is null then 'Lecture impossible pour ce compte'\n                 when v_n > 0 then 'Règles", "etat := case when v_n is null then 'a_faire' when v_n > 0 then 'fait'\n               when v_gestion then 'a_faire' else 'inconnu' end;\n  detail := case when v_n is null then 'Lecture impossible pour ce compte'\n                 when v_n > 0 then 'Règles")));
mutantTue('exception de lecture retirée', () => illisibleInconnu(sans(brut, "select count(*) into v_n from public.coach_rules r where r.site = p_site;\n    exception when insufficient_privilege or undefined_table or undefined_column then\n      v_n := null;\n", "select count(*) into v_n from public.coach_rules r where r.site = p_site;\n")));
mutantTue('un détail concatène un nombre', () => detailsFixes(sans(brut, "when v_n > 0 then 'Catégories actives présentes'", "when v_n > 0 then 'Catégories : ' || v_n")));
mutantTue('un détail rend une colonne', () => detailsFixes(sans(brut, "when v_m > 0 then 'Cuves configurées'", 'when v_m > 0 then v_m::text')));
mutantTue('un montant est lu', () => detailsFixes(sans(brut, 'select count(*) into v_n from public.import_batches i', 'select sum(i.montant) into v_n from public.import_batches i')));
mutantTue('une requête sans filtre de site', () => filtreSite(sans(brut, 'from public.fdj_site_settings f where f.site = p_site;', 'from public.fdj_site_settings f;')));
mutantTue('un filtre de site remplacé par true', () => filtreSite(sans(brut, 'from public.inventaire_categories k where k.site = p_site and k.actif;', 'from public.inventaire_categories k where true and k.actif;')));
mutantTue('le site pilote écrit en dur', () => aucunNomReel(sans(brut, 'where f.site = p_site;', "where f.site = '" + PILOTE + "';")));
mutantTue('un fuseau réel écrit', () => aucunNomReel(sans(brut, "'Fuseau renseigné'", "'Fuseau Europe/Exemple'")));
mutantTue('un identifiant de site fictif écrit', () => aucunNomReel(sans(brut, "'Fuseau renseigné'", "'site-exemple-02'")));
mutantTue('lecture du schéma auth', () => horsPerimetre(sans(brut, 'from public.import_batches i where i.site = p_site;', 'from public.import_batches i where i.site = p_site and exists (select 1 from auth.users u);')));
mutantTue('lecture d\'une table de supervision', () => horsPerimetre(sans(brut, "cle := 'supervision_referentiel'; theme := 'Équipe'; classe := 'optionnel';\n  etat := 'inconnu';", "select count(*) into v_n from public.delegation_versions d where d.site = p_site;\n  cle := 'supervision_referentiel'; theme := 'Équipe'; classe := 'optionnel';\n  etat := 'inconnu';")));
mutantTue('un huitième thème', () => forme(sans(brut, "theme := 'FDJ'; classe := 'dégradé';\n  etat := case when v_n is null then 'inconnu' when v_n > 0 then 'fait'\n               when v_gestion then 'a_faire' else 'inconnu' end;\n  detail := case when v_n is null then 'Lecture impossible pour ce compte'\n                 when v_n > 0 then 'Règles", "theme := 'Jeux'; classe := 'dégradé';\n  etat := case when v_n is null then 'inconnu' when v_n > 0 then 'fait'\n               when v_gestion then 'a_faire' else 'inconnu' end;\n  detail := case when v_n is null then 'Lecture impossible pour ce compte'\n                 when v_n > 0 then 'Règles")));
mutantTue('un état hors liste', () => forme(sans(brut, "when v_n = 1 then 'partiel'\n               when v_gestion then 'a_faire' else 'inconnu' end;\n  detail := case when v_n is null then 'Lecture impossible pour ce compte'\n                 when v_n >= 2 then 'Fériés", "when v_n = 1 then 'en_cours'\n               when v_gestion then 'a_faire' else 'inconnu' end;\n  detail := case when v_n is null then 'Lecture impossible pour ce compte'\n                 when v_n >= 2 then 'Fériés")));
console.log(n + ' épreuves OK');
