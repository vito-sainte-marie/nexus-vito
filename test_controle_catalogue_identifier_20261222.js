'use strict';
// CONTROLE-CATALOGUE, CC-1 bis : épreuve STATIQUE de la migration 20261222130000 (controle_catalogue_identifier), sans base. Elle lit le SQL.
// Ce qu'elle NE prouve PAS : l'application sur une base, la présence de gtin14 et des normaliseurs, les ACL réelles, le plan de requête, la durée, le résultat sur des
// données réelles : tout cela est la mesure de Guardian (outils/controle-catalogue-identifier-avant.sql puis outils/controle-catalogue-identifier-test.sql, non joués ici).
// Règle 12.10 : chaque règle a son épreuve et ses mutants. Produits, sites et comptes : fictifs.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const F = { mig: 'supabase/migrations/20261222130000_controle_catalogue_identifier.sql', base: 'supabase/migrations/20261222120000_controle_catalogue_base.sql', ret: 'supabase/retours/20261222130000_retour_controle_catalogue_identifier.sql', qual: 'docs/deploiement/qualification-ordre-migration-code.json', sql: 'outils/controle-catalogue-identifier-test.sql', avant: 'outils/controle-catalogue-identifier-avant.sql', doc: 'docs/conception/controle-catalogue-cc1-contrat.md' };
const SRC = {}; for (const k of Object.keys(F)) SRC[k] = lire(F[k]);
let n = 0, echecs = 0;
const ok = (c, m) => { if (c) { n++; console.log('  ok  ' + m); } else { echecs++; console.error('  ECHEC ' + m); } };
const nu = s => s.replace(/--[^\n]*/g, '');
const blobGit = s => crypto.createHash('sha1').update('blob ' + Buffer.byteLength(s) + '\0').update(s).digest('hex');
const SIG = 'controle_catalogue_identifier(text, text, integer)';
const COLONNES = ['libelle', 'ean', 'par_rattachement', 'categorie_import', 'categories_vues', 'categorie_proposee'];

// Règle de proposition (D8 b) rejouée en JavaScript, à partir des catégories vues et de la plus récente, comme la migration la décrit.
function proposee(vues, derniere) {
  const autres = vues.filter(x => x.toLowerCase() !== 'non classé');
  return autres.length === 1 && (derniere === null || derniere.toLowerCase() === 'non classé' || derniere !== autres[0]) ? autres[0] : null;
}
const CAS_PROPOSITION = [[['A', 'Non classé'], 'Non classé', 'A'], [['A', 'B'], 'B', null], [['A'], 'A', null], [['A'], null, 'A'], [['Non classé'], 'Non classé', null], [[], null, null], [['A', 'B', 'Non classé'], 'Non classé', null]];

function epreuve(src) {
  const f = [], mig = nu(src.mig), ret = nu(src.ret), sqn = nu(src.sql);
  const c = new RegExp('create or replace function public\\.controle_catalogue_identifier\\(p_site text, p_requete text, p_limite integer default 20\\)([\\s\\S]*?)\\n\\$fn\\$;').exec(mig);
  if (!c) { f.push('fonction absente'); return f; }
  const corps = c[1];
  // Un seul DEFINER dans CE fichier, et c'est celle-là ; stable ; search_path fixé.
  const fns = [...mig.matchAll(/create or replace function public\.(\w+)\(/g)].map(m => m[1]);
  if (fns.length !== 1 || fns[0] !== 'controle_catalogue_identifier') f.push('une seule fonction dans le fichier : ' + fns.join(','));
  if ((mig.match(/^security definer$/gm) || []).length !== 1 || !/security definer\s+set search_path = public, pg_temp\s+as \$fn\$/.test(mig) || /security invoker/i.test(mig)) f.push('exactement un SECURITY DEFINER, search_path = public, pg_temp');
  if (!/language plpgsql\s+stable\s+security definer/.test(mig)) f.push('fonction stable');
  // Le DEFINER de la base n'est pas touché : la base du lot reste sans DEFINER.
  if (/^\s*security definer\s*$/im.test(nu(src.base))) f.push('la migration de base ne doit contenir aucun SECURITY DEFINER');
  // Ordre : auth, droit AVANT toute lecture de products, puis validation, puis lecture.
  const iAuth = corps.indexOf('auth.uid() is null'), iDroit = corps.indexOf("catalogue_droit(p_site, 'signaler')"), iLire = corps.indexOf('from products');
  if (iAuth < 0 || iDroit < 0 || iLire < 0 || !(iAuth < iDroit && iDroit < iLire)) f.push('le droit signaler est vérifié avant toute lecture de products');
  if (!/p_site is null or not \(select public\.catalogue_droit\(p_site, 'signaler'\)\)/.test(corps)) f.push('droit : site absent ou droit refusé = droit_refuse');
  if (!/non_authentifie/.test(corps) || !/droit_refuse/.test(corps) || !/valeur_invalide/.test(corps)) f.push('erreurs non_authentifie, droit_refuse, valeur_invalide');
  if (!/char_length\(v_q\) < 2 or char_length\(v_q\) > 80/.test(corps)) f.push('requête de 2 à 80 caractères');
  // Filtre de site dans la requête, une seule table lue.
  if (!/where p\.site = p_site and/.test(corps)) f.push('filtre de site dans la requête');
  const tables = [...corps.matchAll(/\bfrom\s+(\w+)\s+(\w)\b/g)].map(m => m[1]).filter(t => !['c', 'amb', 'dernier', 'vues', 'fin', 'unnest', 'gardes'].includes(t));
  for (const t of tables) if (t !== 'products') f.push('table lue autre que products : ' + t);
  // Limite bornée à 50.
  if (!/v_lim := greatest\(1, least\(coalesce\(p_limite, 20\), 50\)\)/.test(corps) || !/order by d\.libelle limit v_lim/.test(corps)) f.push('limite bornée à 50 et appliquée');
  // Colonnes rendues : exactement les cinq, rien d'autre.
  const seg = /jsonb_build_object\(([\s\S]*?)order by f\.libelle\)/.exec(corps), cles = seg ? [...('(' + seg[1]).matchAll(/(?:^|[(,]\s*|(?<=\())'(\w+)',/g)].map(m => m[1]) : [];
  if (cles.slice().sort().join() !== COLONNES.slice().sort().join()) f.push('colonnes rendues : ' + cles.join(','));
  if (/prix_achat|prix_vente|marge|quantite|\bca\b|\btva\b|stock/i.test(corps)) f.push('colonne de prix, marge, quantité, CA, TVA ou stock lue ou rendue');
  // Lecture seule : aucun insert, update, delete, truncate, perform d'une écriture ; aucun appel hors fonctions de lecture.
  if (/\b(insert\s+into|update\s+\w+\s+set|delete\s+from|truncate|alter\s+table|create\s+table|drop\s+table)\b/i.test(corps)) f.push('écriture dans la fonction');
  // Aucune ressemblance de nom : sous-chaîne seulement.
  if (/similarity|levenshtein|soundex|metaphone|difference\(|pg_trgm|<->|%>|word_similarity|ilike\s+any|~\*/i.test(corps)) f.push('ressemblance de nom');
  if (!/dates_courtes_normaliser_libelle\(p\.article\) like v_motif/.test(corps)) f.push('recherche par sous-chaîne');
  if (!/v_motif := '%' \|\| replace\(replace\(replace\(dates_courtes_normaliser_libelle\(v_q\), '\\', '\\\\'\), '%', '\\%'\), '_', '\\_'\) \|\| '%'/.test(corps)) f.push('sous-chaîne : caractères joker échappés');
  // Ambiguïté et période : une ligne par article, période la plus récente ; ambiguïté réelle dans la même période.
  if (!/group by c\.periode_debut, c\.periode_fin having count\(distinct c\.lib_norm\) > 1/.test(corps) || !/order by x\.periode_fin desc, x\.periode_debut desc, x\.imported_at desc nulls last limit 1/.test(corps)) f.push('ambiguïté dans la même période, sinon la période la plus récente');
  if (!/distinct on \(c\.cle\)/.test(corps)) f.push('une ligne par article');
  if (!/else dates_courtes_normaliser_libelle\(p\.article\) \|\| '\|' \|\| coalesce\(dates_courtes_normaliser_ean\(p\.code_barres\), ''\) end as cle/.test(corps) || /else coalesce\(dates_courtes_normaliser_ean\(p\.code_barres\), dates_courtes_normaliser_libelle/.test(corps)) f.push('recherche par désignation : la clé est l\'article (libellé et code), jamais le code seul (deux articles de même code restent deux lignes)');
  if (!/gtin14\(p\.code_barres\) = v_g/.test(corps) || !/dates_courtes_normaliser_ean\(p\.code_barres\) = v_ean/.test(corps)) f.push('recherche par code (gtin14 et EAN)');
  // Règle de proposition D8 b : texte SQL et rejeu JavaScript.
  if (!/where lower\(x\) <> 'non classé'/.test(corps) || !/cardinality\(f\.autres\) = 1 and \(f\.categorie_import is null or lower\(f\.categorie_import\) = 'non classé' or f\.categorie_import <> f\.autres\[1\]\)/.test(corps)) f.push('règle de proposition D8 b');
  for (const [vues, der, att] of CAS_PROPOSITION) if (proposee(vues, der) !== att) f.push('règle JS de proposition : ' + JSON.stringify(vues) + ' ' + der);
  // Rattachements de Dates courtes : la fonction existante est appelée avant la lecture de products, jamais recopiée, jamais écrite.
  const iRes = corps.indexOf("dates_courtes_resolution(p_site, 'ean', v_forme)");
  if (iRes < 0 || iRes > iLire) f.push('le code lu est résolu par dates_courtes_resolution (existante) avant la lecture de products');
  if (/dates_courtes_correspondances|cle_ancienne|cle_nouvelle|annule_le/.test(corps)) f.push('la table des correspondances n\'est ni lue ni écrite directement : la fonction de résolution existante seule');
  if (!/'par_rattachement', v_ratt/.test(corps) || !/v_ratt := true/.test(corps) || !/v_code := v_ratt or v_g is not null or v_ean is not null/.test(corps)) f.push('par_rattachement rendu ; un code rattaché ne retombe jamais en recherche par nom');
  if (!/v_forme := coalesce\(case when v_g like '000000%' then right\(v_g, 8\) when v_g like '0%' then right\(v_g, 13\) end, v_ean\)/.test(corps)) f.push('forme EAN du code lu, la même que celle des relevés');
  if (!/to_regprocedure\('public\.dates_courtes_resolution\(text, text, text\)'\) is null/.test(mig)) f.push('contrôle final : la fonction de résolution existe');
  // Droits : revoke avant grant, authenticated seul ; transaction ; contrôle final.
  const iRev = ['public', 'anon', 'authenticated'].map(r => mig.indexOf('revoke all on function public.' + SIG + ' from ' + r + ';')), iGrant = mig.indexOf('grant execute on function public.' + SIG + ' to authenticated;');
  if (iRev.some(i => i < 0) || iGrant < 0 || iRev.some(i => i > iGrant)) f.push('revoke de public, anon, authenticated avant grant execute à authenticated');
  if (/to anon|to public\b/i.test(mig.replace(/revoke all[^;]*;/g, ''))) f.push('droit pour anon ou public');
  if (/create policy|alter table|grant select/i.test(mig)) f.push('politique, table ou droit de table touchés : aucune politique de lecture sur products');
  const ctrl = /do \$ctrl\$([\s\S]*?)\$ctrl\$/.exec(mig);
  if (!ctrl || !/\) <> 1/.test(ctrl[1]) || !/p\.prosecdef/.test(ctrl[1]) || !/search_path=%/.test(ctrl[1]) || !/has_function_privilege\('anon'/.test(ctrl[1]) || !/gtin14/.test(ctrl[1])) f.push('contrôle final : exactement un DEFINER, search_path, anon refusé, prérequis');
  if (!/^begin;/m.test(mig) || !/^commit;/m.test(mig) || !/set local lock_timeout = '3s'/.test(mig)) f.push('transaction ou lock_timeout');
  // Retour arrière.
  if (!src.ret) f.push('retour arrière absent');
  else if (!/drop function if exists public\.controle_catalogue_identifier\(text, text, integer\)/.test(ret) || /\bdelete from\b|\btruncate\b|drop table/.test(ret)) f.push('retour : retire la fonction et rien d\'autre');
  // Script de Test.
  const sq = src.sql;
  if (!/^begin;/m.test(sq) || !/rollback;\s*$/.test(sq) || /\bcommit\s*;/i.test(sqn)) f.push('script : une transaction annulée');
  for (const k of ['1a manager', '1c compte sans service : refuse', '1d pompiste du jour : refuse', '1e fiche', '1f site etranger refuse', '1h anon refuse', '2a requete vide', '2b requete d un caractere', '3b une seule autre categorie', '3d deux autres categories', '3f deux articles distincts', '3h article renomme', '3n aucune ressemblance de nom', '3l2 deux articles de meme code', '8a code secondaire', '8d la chaine de deux', '8f un rattachement annule', '8h un rattachement d un autre site', '8j un code non rattache', '8l une chaine trop longue', '8n le code principal', '7b aucune ecriture dans dates_courtes_correspondances', '3p resultat borne a 50', '4b aucun produit d un autre site', '5 colonnes rendues', '6 aucune valeur de prix', '7 aucune ecriture dans products', '9 exactement un SECURITY DEFINER', '10 search_path fixe']) if (!sq.includes(k)) f.push('script : cas absent « ' + k + ' »');
  if (/NON TESTE|NON JOUE/.test(sqn) || /\breturn;/.test(sqn.split('do $cas$')[1] || '') || /is not null then perform/.test(sqn)) f.push('script : un cas peut sortir muet');
  if (!/raise exception 'ECHEC PREALABLE : aucun site/.test(sqn) || !/ECHEC PREALABLE : controle_catalogue_identifier absente/.test(sqn)) f.push('script : exceptions préalables');
  if (/compte_test/i.test(sqn)) f.push('script : aucun filtre compte_test');
  if (!/insert into dates_courtes_correspondances/.test(sqn) || !/'2000000000084', '2000000000053', c\.gerant, now\(\)/.test(sqn) || !/select c\.autre_site, 'ean'/.test(sqn) || !/generate_series\(1, 21\)/.test(sqn)) f.push('script : rattachements de test créés dans la transaction annulée (principal, chaîne de deux, annulé, autre site, chaîne trop longue)');
  if (/(update|delete from)\s+(public\.)?dates_courtes_correspondances/i.test(sqn)) f.push('script : aucune modification des rattachements');
  if (/insert into (public\.)?(employees|sites)\b/i.test(sqn)) f.push('script : compte ou site créé');
  if (!/insert into products \(site, periode_debut, periode_fin, categorie, article, code_barres/.test(sqn) || !sq.includes("'ESSAI-CC1")) f.push('script : lignes de products créées dans la transaction annulée, marquées');
  if (!/pg_temp\.prend\(c\.refuse, c\.site, 'renfort'\)/.test(sqn) || !/pg_temp\.prend\(c\.refuse, c\.site, 'pompiste'\)/.test(sqn)) f.push('script : services du jour créés dans la transaction annulée');
  if (!/dates_courtes_normaliser_libelle/.test(src.avant) || !/public\.gtin14\(text\)/.test(src.avant)) f.push('contrôle « avant » : prérequis');
  // Contrat.
  if (!src.doc.includes('`controle_catalogue_identifier(') || !/categories_vues/.test(src.doc) || !/seul `SECURITY DEFINER`/.test(src.doc) || !/jamais par ressemblance de nom/.test(src.doc)) f.push('contrat : signature, retour, seul DEFINER, règle de proposition');
  // Qualification.
  let q; try { q = JSON.parse(src.qual).migrations['20261222130000']; } catch (e) { q = null; }
  if (!q) f.push('entrée de qualification absente');
  else {
    if (q.procedure !== F.ret || q.etat !== 'atomique_ou_procedure_speciale') f.push('procedure ou etat');
    if (!String(q.trace || '').includes(blobGit(src.mig))) f.push('blob périmé dans la qualification');
    if (Object.keys(q.mesure || {}).length === 0 || !/7925881721/.test(String(q.valide_par || ''))) f.push('mesure ou valide_par absents : la mesure de Guardian sur Test (7925881721) n\'est pas inscrite');
    if (q.mesure && q.mesure.blob_migration !== blobGit(src.mig)) f.push('la mesure porte un autre blob que le fichier de migration');
  }
  return f;
}
const rep = (s, a, b) => { if (!s.includes(a)) throw new Error('ancre absente : ' + a.slice(0, 50)); return s.split(a).join(b); };
const M = 'mig';
const MUTANTS = [
  ['second SECURITY DEFINER dans le fichier', M, s => rep(s, 'commit;', "create or replace function public.x_lire() returns int language sql security definer set search_path = public as $fn$ select 1 $fn$;\ncommit;")],
  ['fonction passée en SECURITY INVOKER', M, s => rep(s, 'security definer\nset search_path', 'security invoker\nset search_path')],
  ['search_path retiré', M, s => rep(s, 'security definer\nset search_path = public, pg_temp\n', 'security definer\n')],
  ['fonction volatile', M, s => rep(s, 'language plpgsql\nstable\nsecurity definer', 'language plpgsql\nvolatile\nsecurity definer')],
  ['droit vérifié après la lecture', M, s => rep(rep(s, "  if p_site is null or not (select public.catalogue_droit(p_site, 'signaler')) then\n    raise exception 'droit_refuse : l''identification d''un produit est reservee au renfort du jour, au manager, au gerant et au createur autorise du site' using errcode = 'P0001';\n  end if;\n", ''), "  return jsonb_build_object('site', p_site, 'articles', v_res);", "  if p_site is null or not (select public.catalogue_droit(p_site, 'signaler')) then raise exception 'droit_refuse : x' using errcode = 'P0001'; end if;\n  return jsonb_build_object('site', p_site, 'articles', v_res);")],
  ['droit sans le site', M, s => rep(s, "if p_site is null or not (select public.catalogue_droit(p_site, 'signaler'))", "if not (select public.catalogue_droit(p_site, 'signaler'))")],
  ['droit bureau au lieu de signaler', M, s => rep(s, "catalogue_droit(p_site, 'signaler')) then\n    raise exception 'droit_refuse : l''identification", "catalogue_droit(p_site, 'bureau')) then\n    raise exception 'droit_refuse : l''identification")],
  ['filtre de site retiré', M, s => rep(s, 'where p.site = p_site and nullif', 'where nullif')],
  ['colonne de prix ajoutée au retour', M, s => rep(s, "'libelle', f.libelle,", "'libelle', f.libelle, 'prix_achat', f.prix_achat,")],
  ['prix lu dans la requête', M, s => rep(s, 'nullif(btrim(p.categorie), \'\') as categorie,', "nullif(btrim(p.categorie), '') as categorie, p.prix_achat,")],
  ['marge lue dans la requête', M, s => rep(s, 'nullif(btrim(p.categorie), \'\') as categorie,', "nullif(btrim(p.categorie), '') as categorie, p.marge,")],
  ['colonne en trop dans le retour', M, s => rep(s, "'libelle', f.libelle,", "'libelle', f.libelle, 'periode', f.categorie_import,")],
  ['colonne retirée du retour', M, s => rep(s, " 'categories_vues', to_jsonb(f.categories_vues),", '')],
  ['limite non bornée', M, s => rep(s, 'least(coalesce(p_limite, 20), 50)', 'coalesce(p_limite, 20)')],
  ['limite à 500', M, s => rep(s, 'least(coalesce(p_limite, 20), 50)', 'least(coalesce(p_limite, 20), 500)')],
  ['limite non appliquée', M, s => rep(s, 'order by d.libelle limit v_lim', 'order by d.libelle')],
  ['écriture dans la fonction', M, s => rep(s, '  return jsonb_build_object', "  update products set categorie = categorie where false;\n  return jsonb_build_object")],
  ['lecture d\'une autre table', M, s => rep(s, 'from products p', 'from products p, stock_releves sr')],
  ['similarité de nom', M, s => rep(s, 'dates_courtes_normaliser_libelle(p.article) like v_motif', 'similarity(dates_courtes_normaliser_libelle(p.article), v_q) > 0.3')],
  ['distance de Levenshtein', M, s => rep(s, 'dates_courtes_normaliser_libelle(p.article) like v_motif', 'levenshtein(dates_courtes_normaliser_libelle(p.article), v_q) < 3')],
  ['jokers non échappés', M, s => rep(s, "replace(replace(replace(dates_courtes_normaliser_libelle(v_q), '\\', '\\\\'), '%', '\\%'), '_', '\\_')", 'dates_courtes_normaliser_libelle(v_q)')],
  ['requête d\'un caractère admise', M, s => rep(s, 'char_length(v_q) < 2', 'char_length(v_q) < 1')],
  ['requête de longueur libre', M, s => rep(s, ' or char_length(v_q) > 80', '')],
  ['ambiguïté sur plusieurs périodes (doublons inventés)', M, s => rep(s, 'group by c.periode_debut, c.periode_fin having count(distinct c.lib_norm) > 1', 'group by c.periode_debut having count(distinct c.lib_norm) > 1')],
  ['recherche par désignation : deux articles de même code fusionnés', M, s => rep(s, "else dates_courtes_normaliser_libelle(p.article) || '|' || coalesce(dates_courtes_normaliser_ean(p.code_barres), '') end as cle", 'else coalesce(dates_courtes_normaliser_ean(p.code_barres), dates_courtes_normaliser_libelle(p.article)) end as cle')],
  ['recherche par désignation : clé sans le libellé', M, s => rep(s, "else dates_courtes_normaliser_libelle(p.article) || '|' || coalesce(dates_courtes_normaliser_ean(p.code_barres), '') end as cle", "else coalesce(dates_courtes_normaliser_ean(p.code_barres), '') end as cle")],
  ['script : cas des deux articles de même code absent', 'sql', s => rep(s, "'3l2 deux articles de meme code", "'3l2 x")],
  ['code secondaire : rattachement non résolu', M, s => rep(s, "v_princ := dates_courtes_resolution(p_site, 'ean', v_forme);", 'v_princ := v_forme;')],
  ['code secondaire : résolution recopiée dans la fonction', M, s => rep(s, "v_princ := dates_courtes_resolution(p_site, 'ean', v_forme);", "select c.cle_nouvelle into v_princ from dates_courtes_correspondances c where c.site = p_site and c.cle_ancienne = v_forme and c.annule_le is null;")],
  ['code secondaire : résolution après la lecture de products', M, s => rep(rep(s, "    v_princ := dates_courtes_resolution(p_site, 'ean', v_forme);\n", '    v_princ := v_forme;\n'), '  return jsonb_build_object', "  v_princ := dates_courtes_resolution(p_site, 'ean', v_forme);\n  return jsonb_build_object")],
  ['code secondaire : par_rattachement toujours faux', M, s => rep(s, "'par_rattachement', v_ratt,", "'par_rattachement', false,")],
  ['code secondaire : clé par_rattachement retirée', M, s => rep(s, "'par_rattachement', v_ratt, ", '')],
  ['code secondaire : écriture dans les correspondances', M, s => rep(s, '  return jsonb_build_object', "  insert into dates_courtes_correspondances (site, type_cle, cle_ancienne, cle_nouvelle) values (p_site, 'ean', v_forme, v_forme);\n  return jsonb_build_object")],
  ['code secondaire : site non passé à la résolution', M, s => rep(s, "dates_courtes_resolution(p_site, 'ean', v_forme)", "dates_courtes_resolution(null, 'ean', v_forme)")],
  ['code rattaché retombé en recherche par nom', M, s => rep(s, 'v_code := v_ratt or v_g is not null', 'v_code := v_g is not null')],
  ['contrôle final sans la fonction de résolution', M, s => rep(s, "or to_regprocedure('public.dates_courtes_resolution(text, text, text)') is null", '')],
  ['script : rattachement annulé absent', 'sql', s => rep(s, "'2000000000084', '2000000000053', c.gerant, now()", "'2000000000084', '2000000000053', c.gerant, null")],
  ['script : rattachement d un autre site absent', 'sql', s => rep(s, "select c.autre_site, 'ean'", "select c.site, 'ean'")],
  ['script : chaîne trop longue absente', 'sql', s => rep(s, 'generate_series(1, 21)', 'generate_series(1, 2)')],
  ['script : cas de la chaîne de deux absent', 'sql', s => rep(s, "'8d la chaine de deux", "'8d x")],
  ['script : aucune écriture dans les correspondances non contrôlée', 'sql', s => rep(s, "'7b aucune ecriture dans dates_courtes_correspondances'", "'7b x'")],
  ['une ligne par période au lieu d\'une par article', M, s => rep(s, 'distinct on (c.cle)', 'distinct on (c.cle, c.periode_fin)')],
  ['proposition dès qu\'il y a une autre catégorie (>= 1 au lieu de = 1)', M, s => rep(s, 'cardinality(f.autres) = 1', 'cardinality(f.autres) >= 1')],
  ['proposition même si la plus récente est la seule catégorie', M, s => rep(s, " and (f.categorie_import is null or lower(f.categorie_import) = 'non classé' or f.categorie_import <> f.autres[1])", '')],
  ['« Non classé » compté comme catégorie proposable', M, s => rep(s, "where lower(x) <> 'non classé'", 'where true')],
  ['revoke anon retiré', M, s => rep(s, 'revoke all on function public.' + SIG + ' from anon;', '')],
  ['grant à anon', M, s => rep(s, 'grant execute on function public.' + SIG + ' to authenticated;', 'grant execute on function public.' + SIG + ' to authenticated;\ngrant execute on function public.' + SIG + ' to anon;')],
  ['grant avant revoke', M, s => rep(rep(s, 'revoke all on function public.' + SIG + ' from authenticated;\n', ''), 'grant execute on function public.' + SIG + ' to authenticated;', 'grant execute on function public.' + SIG + ' to authenticated;\nrevoke all on function public.' + SIG + ' from authenticated;')],
  ['politique de lecture sur products ajoutée', M, s => rep(s, 'commit;', 'create policy lecture_catalogue on public.products for select to authenticated using (true);\ncommit;')],
  ['contrôle final : un seul DEFINER non exigé', M, s => rep(s, ') <> 1\n     or not exists', ') <> 5\n     or not exists')],
  ['contrôle final : prérequis gtin14 retiré', M, s => rep(s, "or to_regprocedure('public.gtin14(text)') is null", '')],
  ['sans lock_timeout', M, s => rep(s, "set local lock_timeout = '3s';", '')],
  ['base : un SECURITY DEFINER dans la migration de base', 'base', s => rep(s, 'security invoker\nset search_path = public, pg_temp\nas $fn$\n  select coalesce(', 'security definer\nset search_path = public, pg_temp\nas $fn$\n  select coalesce(')],
  ['retour absent', 'ret', () => ''],
  ['retour qui supprime la table', 'ret', s => rep(s, 'commit;', 'drop table public.products;\ncommit;')],
  ['script : cas du pompiste du jour absent', 'sql', s => rep(s, "'1d pompiste du jour : refuse'", "'1d x'")],
  ['script : service du renfort du jour non créé', 'sql', s => rep(s, "perform pg_temp.prend(c.refuse, c.site, 'renfort');", '')],
  ['script : cas site étranger absent', 'sql', s => rep(s, "'1f site etranger refuse", "'1f x")],
  ['script : cas de colonnes rendues absent', 'sql', s => rep(s, "'5 colonnes rendues", "'5 x")],
  ['script : cas du résultat borné absent', 'sql', s => rep(s, "'3p resultat borne a 50'", "'3p x'")],
  ['script : cas de la faute de frappe absent', 'sql', s => rep(s, "'3n aucune ressemblance de nom", "'3n x")],
  ['script : cas muet NON JOUE', 'sql', s => rep(s, "  perform pg_temp.ferme(c.refuse);\n  -- Droit", "  insert into res values ('x', false, 'NON JOUE');\n  perform pg_temp.ferme(c.refuse);\n  -- Droit")],
  ['script : filtre compte_test', 'sql', s => rep(s, "and e.actif = true and e.site_id = g.site_id order by (e.role = 'caissier') desc, e.id limit 1) as refuse", "and e.actif = true and e.compte_test = false and e.site_id = g.site_id order by (e.role = 'caissier') desc, e.id limit 1) as refuse")],
  ['script sans rollback', 'sql', s => s.replace(/rollback;\s*$/, 'commit;\n')],
  ['script : lignes de products non annulées (hors transaction)', 'sql', s => rep(s, 'begin;', 'begin;\ncommit;\nbegin;')],
  ['avant : prérequis retirés', 'avant', s => rep(s, 'public.gtin14(text)', 'public.x(text)')],
  ['contrat sans la règle de proposition', 'doc', s => s.split('jamais par ressemblance de nom').join('selon le nom')],
  ['contrat sans la mention du seul DEFINER', 'doc', s => s.split('seul `SECURITY DEFINER`').join('une fonction')],
  ['qualification absente', 'qual', s => rep(s, '"20261222130000": {', '"20261222130001": {')],
  ['blob périmé dans la qualification', 'qual', s => rep(s, blobGit(SRC.mig), '0'.repeat(40))],
  ['mesure vidée', 'qual', s => s.replace(/("20261222130000": \{[\s\S]*?"mesure": )\{[\s\S]*?\n      \}/, '$1{}')],
  ['valide_par sans le commentaire de la mesure', 'qual', s => s.replace(/(Guardian \(mesure Test, commentaire )7925881721/, '$1' + '0'.repeat(10))],
  ['mesure sur un autre blob', 'qual', s => s.replace(/("20261222130000": \{[\s\S]*?"blob_migration": ")[0-9a-f]{40}/, '$1' + '0'.repeat(40))],
];
(() => {
  const base = epreuve(SRC); ok(base.length === 0, 'migration, retour, contrat, scripts et qualification : aucun écart' + (base.length ? ' : ' + base.join(' | ') : ''));
  for (const [nom, cible, mut] of MUTANTS) {
    let tue; try { const s = Object.assign({}, SRC); s[cible] = mut(SRC[cible]); ok(s[cible] !== SRC[cible], 'ancre du mutant « ' + nom + ' » présente'); tue = epreuve(s).length > 0; } catch (e) { tue = !/ancre absente/.test(e.message); if (!tue) ok(false, e.message); }
    ok(tue, 'mutant tué : ' + nom);
  }
  console.log('\n' + n + ' vérifications' + (echecs ? ', ' + echecs + ' échec(s)' : '')); process.exit(echecs ? 1 : 0);
})();
