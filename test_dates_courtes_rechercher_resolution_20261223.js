'use strict';
// DATES-COURTES-RECHERCHE : épreuve STATIQUE de la migration 20261223170000 (résolution des rattachements dans dates_courtes_rechercher_produit), sans base.
// Ce qu'elle NE prouve PAS : le résultat sur des données (code rattaché, rattachement annulé, code direct, nom, ambiguïté) ni les ACL réelles : mesures de Guardian sur Test (section « À mesurer sur Test » de la PR).
// Règle 12.10 : règles, mutants. Aucune donnée réelle.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const F = { mig: 'supabase/migrations/20261223170000_dates_courtes_rechercher_resolution.sql', ret: 'supabase/retours/20261223170000_retour_dates_courtes_rechercher_resolution.sql',
  ancienne: 'supabase/migrations/20261123100000_dates_courtes_gtin14.sql', qual: 'docs/deploiement/qualification-ordre-migration-code.json' };
const SRC = Object.fromEntries(Object.entries(F).map(([k, f]) => [k, lire(f)]));
let n = 0, echecs = 0;
const ok = (c, m) => { if (c) { n++; console.log('  ok  ' + m); } else { echecs++; console.error('  ECHEC ' + m); } };
const nu = s => s.replace(/--[^\n]*/g, '');
const blobGit = s => crypto.createHash('sha1').update('blob ' + Buffer.byteLength(s) + '\0').update(s).digest('hex');
const corps = s => { const i = s.indexOf('create or replace function dates_courtes_rechercher_produit'); return s.slice(i, s.indexOf('end $$;', i) + 7); };
const BLOC = /  -- Rattachement :[\s\S]*?\n    end if;\n  end if;\n/;

function epreuve(src) {
  const f = [], mig = nu(src.mig), ret = nu(src.ret), c = nu(corps(src.mig));
  if (!/create or replace function dates_courtes_rechercher_produit\(p_requete text, p_limite integer default 20\)\s*returns table \(libelle text, ean text, rayon text\)/.test(mig)) f.push('signature identique');
  if (!/language plpgsql stable security definer set search_path = public, pg_temp as \$\$/.test(mig)) f.push('definer, stable, search_path inchangés');
  if (/drop function|create table|alter table|create (unique )?index|create policy|create trigger|create view|row_security/i.test(mig)) f.push('structure, politique ou row_security touchés');
  if (/\b(insert into|update \w|delete from|truncate)\b/i.test(mig.replace(/raise exception[^;]*;/g, ''))) f.push('écriture');
  // La résolution : appelée avec le site du compte, le type ean, la forme EAN ; placée APRÈS le calcul de v_g et v_ean et AVANT la recherche par code.
  const iEan = c.indexOf('v_ean := dates_courtes_normaliser_ean(v_q);'), iRes = c.indexOf("dates_courtes_resolution(v_site, 'ean', v_forme)"), iRech = c.indexOf('if v_g is not null or v_ean is not null then');
  if (iEan < 0 || iRes < iEan || iRech < iRes) f.push('résolution avant la recherche par code, après le calcul des formes');
  if (!/v_forme := coalesce\(case when v_g like '000000%' then right\(v_g, 8\) when v_g like '0%' then right\(v_g, 13\) end, v_ean\);/.test(c)) f.push('forme EAN comme controle_catalogue_identifier');
  if (!/if v_princ is distinct from v_forme and \(gtin14\(v_princ\) is not null or dates_courtes_normaliser_ean\(v_princ\) is not null\) then\s*v_g := gtin14\(v_princ\);\s*v_ean := dates_courtes_normaliser_ean\(v_princ\);/.test(c)) f.push('le code principal remplace v_g et v_ean seulement s il differe et est exploitable');
  if (!/declare v_site text; v_q text; v_g text; v_ean text; v_lim integer; v_forme text; v_princ text;/.test(c)) f.push('variables');
  // La recherche par code continue de lire v_g et v_ean (donc le principal) : ean rendu = code du principal, libellé = article principal.
  if (!/where p\.site = v_site and nullif\(btrim\(p\.article\), ''\) is not null\s*and \(\(v_g is not null and gtin14\(p\.code_barres\) = v_g\)\s*or \(v_ean is not null and dates_courtes_normaliser_ean\(p\.code_barres\) = v_ean\)\)/.test(c)) f.push('la recherche par code lit v_g et v_ean');
  // Rien d'autre ne change : le corps, privé du bloc et des deux variables, est celui de 20261123100000, à l'identique (commentaires compris).
  const retombe = corps(src.mig).replace(BLOC, '').replace('v_lim integer; v_forme text; v_princ text;', 'v_lim integer;');
  if (retombe !== corps(src.ancienne)) f.push('le corps change autre chose que le bloc de résolution et ses deux variables');
  if (corps(src.ret) !== corps(src.ancienne) || /drop table|delete from|truncate|drop function/i.test(ret)) f.push('retour : corps ancien à l\'identique, rien de destructif');
  if (!/revoke all on function dates_courtes_rechercher_produit\(text, integer\) from public, anon, authenticated, service_role;\s*grant execute on function dates_courtes_rechercher_produit\(text, integer\) to authenticated;/.test(mig)) f.push('revoke puis grant execute à authenticated seul');
  const grants = [...mig.matchAll(/grant ([^;]*?) on function dates_courtes_rechercher_produit\(text, integer\) to (\w+);/g)].map(m => m[1] + '>' + m[2]);
  if (grants.join('|') !== 'execute>authenticated') f.push('grants : ' + grants.join('|'));
  if (!/^begin;/m.test(mig) || !/^commit;/m.test(mig) || !/set local lock_timeout = '3s'/.test(mig) || !/has_function_privilege\('anon'/.test(mig) || !/p\.prosecdef and p\.provolatile = 's'/.test(mig)) f.push('transaction, lock_timeout, contrôle de fin');
  if (!/^begin;/m.test(ret) || !/^commit;/m.test(ret) || !/grant execute on function dates_courtes_rechercher_produit\(text, integer\) to authenticated;/.test(ret)) f.push('retour : droits et transaction');
  let q; try { q = JSON.parse(src.qual).migrations['20261223170000']; } catch (e) { q = null; }
  if (!q) f.push('entrée de qualification absente');
  else {
    if (q.etat !== 'atomique_ou_procedure_speciale' || q.procedure !== F.ret) f.push('etat ou procedure');
    // Mesure de Guardian (Test puis Production, commentaire 7997887702) inscrite : elle doit être de lui, sur le blob de CE fichier.
    if (!q.mesure || q.mesure.par !== 'Guardian' || q.mesure.source !== 'catalogue' || q.mesure.blob_migration !== blobGit(src.mig) || !/^Guardian \(mesure Test et Production, commentaire 7997887702/.test(q.valide_par || '') || q.valide_le !== '2026-12-23') f.push('mesure de Guardian absente, hors périmètre ou non signée par lui');
    if (!String(q.trace || '').includes(blobGit(src.mig))) f.push('blob périmé dans la qualification');
  }
  return f;
}
const rep = (s, a, b) => { if (!s.includes(a)) throw new Error('ancre absente : ' + a.slice(0, 50)); return s.split(a).join(b); };
const base = epreuve(SRC);
ok(base.length === 0, 'la migration réelle passe toute l\'épreuve' + (base.length ? ' : ' + base.join(' ; ') : ''));

const dansBloc = (a, b) => ({ ...SRC, mig: rep(SRC.mig, a, b) });
const mutants = {
  'sans résolution (bloc retiré)': { ...SRC, mig: SRC.mig.replace(BLOC, '') },
  'résolution sur le type libelle': dansBloc("dates_courtes_resolution(v_site, 'ean', v_forme)", "dates_courtes_resolution(v_site, 'libelle', v_forme)"),
  'résolution sur un autre site': dansBloc("dates_courtes_resolution(v_site, 'ean', v_forme)", "dates_courtes_resolution(p_requete, 'ean', v_forme)"),
  'résolution du code brut au lieu de la forme': dansBloc("dates_courtes_resolution(v_site, 'ean', v_forme)", "dates_courtes_resolution(v_site, 'ean', v_q)"),
  'principal ignoré (v_g non remplacé)': dansBloc('      v_g := gtin14(v_princ);\n', ''),
  'principal ignoré (v_ean non remplacé)': dansBloc('      v_ean := dates_courtes_normaliser_ean(v_princ);\n', ''),
  'résolution après la recherche par code': { ...SRC, mig: (() => { const m = SRC.mig, b = m.match(BLOC)[0]; return m.replace(b, '').replace('  if v_g is not null or v_ean is not null then', '  if v_g is not null or v_ean is not null then\n' + b); })() },
  'forme sans le zéro de tête': dansBloc("when v_g like '0%' then right(v_g, 13) end", 'end'),
  'principal inexploitable accepté': dansBloc(' and (gtin14(v_princ) is not null or dates_courtes_normaliser_ean(v_princ) is not null)', ''),
  'DEFINER perdu': dansBloc('stable security definer', 'stable security invoker'),
  'search_path changé': dansBloc('set search_path = public, pg_temp as $$', 'set search_path = public as $$'),
  'limite changée': dansBloc('least(coalesce(p_limite, 20), 20)', 'least(coalesce(p_limite, 20), 50)'),
  'recherche par nom modifiée': dansBloc("like '%' || replace(", "like replace("),
  'compte inactif accepté': dansBloc("raise exception 'compte_inactif", "raise notice 'compte_inactif"),
  'droit d\'entrée retiré': dansBloc('if not (dates_courtes_operer() or dates_courtes_caissier_autorise()) then', 'if false then'),
  'grant à anon': { ...SRC, mig: SRC.mig.replace('to authenticated;\n\ndo $controle$', 'to authenticated;\ngrant execute on function dates_courtes_rechercher_produit(text, integer) to anon;\n\ndo $controle$') },
  'écriture ajoutée': dansBloc('  v_forme := coalesce(', "  insert into dates_courtes_correspondances select 1;\n  v_forme := coalesce("),
  'retour qui garde la résolution': { ...SRC, ret: SRC.ret.replace("  v_ean := dates_courtes_normaliser_ean(v_q);\n", "  v_ean := dates_courtes_normaliser_ean(v_q);\n  v_princ := dates_courtes_resolution(v_site, 'ean', v_ean);\n") },
  'mesure signée par un autre que Guardian': { ...SRC, qual: SRC.qual.replace(/("20261223170000"[\s\S]*?"par": )"Guardian"/, '$1"CC"') },
  'mesure vidée': { ...SRC, qual: SRC.qual.replace(/("20261223170000"[\s\S]*?"valide_par": )"[^"]*"/, '$1""') },
  'blob mesuré périmé': { ...SRC, qual: SRC.qual.replace(/("20261223170000"[\s\S]*?"blob_migration": )"[0-9a-f]{40}"/, '$1"' + '0'.repeat(40) + '"') },
  'blob périmé': { ...SRC, qual: SRC.qual.replace(blobGit(SRC.mig), '0'.repeat(40)) },
};
for (const [nom, src] of Object.entries(mutants)) { let r; try { r = epreuve(src); } catch (e) { r = ['exception']; } ok(r.length > 0, 'mutant tué : ' + nom); }
// Un corps qui ne diffère QUE par un espace en trop est aussi refusé (identité stricte).
ok(epreuve({ ...SRC, mig: SRC.mig.replace('  v_q := btrim(coalesce(p_requete, \'\'));', '  v_q := btrim(coalesce(p_requete, \'\'));  ') }).length > 0, 'mutant tué : espace ajouté hors du bloc');
console.log(`\n${n} vérifications, ${echecs} échec(s).`);
process.exit(echecs ? 1 : 0);
