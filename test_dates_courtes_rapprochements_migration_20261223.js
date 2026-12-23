'use strict';
// DATES-COURTES-RAPPROCHEMENTS, lot M : épreuve STATIQUE de la migration 20261223180000 (table et trois fonctions INVOKER), sans base.
// Ce qu'elle NE prouve PAS : le comportement réel de PostgreSQL (contraintes, RLS, droits, idempotence rejouée sur des données), les ACL réelles : mesures de Guardian sur Test
// (section « À mesurer sur Test » de la PR). Elle lit le texte SQL et rejoue en JavaScript la seule règle du motif, avec les bornes LUES dans le SQL.
// Règle 12.10 : règles, mutants. Aucune donnée réelle.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const F = { mig: 'supabase/migrations/20261223180000_dates_courtes_rapprochements.sql', ret: 'supabase/retours/20261223180000_retour_dates_courtes_rapprochements.sql', qual: 'docs/deploiement/qualification-ordre-migration-code.json' };
const SRC = Object.fromEntries(Object.entries(F).map(([k, f]) => [k, lire(f)]));
let n = 0, echecs = 0;
const ok = (c, m) => { if (c) { n++; console.log('  ok  ' + m); } else { echecs++; console.error('  ECHEC ' + m); } };
const nu = s => s.replace(/--[^\n]*/g, '');
const blobGit = s => crypto.createHash('sha1').update('blob ' + Buffer.byteLength(s) + '\0').update(s).digest('hex');
const fonc = (s, nom) => { const i = s.indexOf('create or replace function public.' + nom); if (i < 0) return ''; return s.slice(i, s.indexOf('end $fn$;', i) + 9); };
const FONCS = ['dates_courtes_proposer_rapprochement', 'dates_courtes_confirmer_rapprochement', 'dates_courtes_refuser_rapprochement'];

// Le motif, rejoué : btrim (espaces de bord) puis longueur, avec les bornes lues dans le SQL (contrainte et fonction).
const btrim = s => s.replace(/^ +| +$/g, '');
function bornes(mig) {
  const c = /motif_refus is not null and char_length\(btrim\(motif_refus\)\) between (\d+) and (\d+)/.exec(mig);
  const f = /char_length\(v_motif\) < (\d+) or char_length\(v_motif\) > (\d+)/.exec(mig);
  return c && f ? { c: [+c[1], +c[2]], f: [+f[1], +f[2]] } : null;
}
function motifAccepte(mig, texte) {
  const b = bornes(mig); if (!b) return null;
  const l = btrim(texte).length;
  return (l >= b.c[0] && l <= b.c[1]) && !(l < b.f[0] || l > b.f[1]);
}

function epreuve(src) {
  const f = [], mig = nu(src.mig), ret = nu(src.ret);
  // Droits : aucun DEFINER, trois fonctions INVOKER, search_path fixé, signatures exactes.
  if (/security\s+definer/i.test(mig)) f.push('un SECURITY DEFINER dans la migration');
  const sig = { dates_courtes_proposer_rapprochement: 'p_cle_releve text, p_ean_propose text, p_libelle text, p_prefixe integer', dates_courtes_confirmer_rapprochement: 'p_id uuid', dates_courtes_refuser_rapprochement: 'p_id uuid, p_motif text' };
  for (const nom of FONCS) {
    const c = fonc(mig, nom);
    if (!c.includes('(' + sig[nom] + ')')) f.push('signature ' + nom);
    if (!/returns jsonb\s*language plpgsql volatile security invoker set search_path = public, pg_temp as \$fn\$/.test(c)) f.push('invoker, volatile, search_path : ' + nom);
  }
  // Grants exacts : revoke all puis execute à authenticated seul, pour les trois fonctions ; aucun grant à anon ou public.
  const gf = [...mig.matchAll(/grant ([^;]*?) on function public\.(\w+)\(([^)]*)\) to (\w+);/g)].map(m => m[2] + ':' + m[1] + '>' + m[4]).sort();
  if (gf.join('|') !== FONCS.map(x => x + ':execute>authenticated').sort().join('|')) f.push('grants de fonctions : ' + gf.join('|'));
  for (const sigf of ['dates_courtes_proposer_rapprochement(text, text, text, integer)', 'dates_courtes_confirmer_rapprochement(uuid)', 'dates_courtes_refuser_rapprochement(uuid, text)']) {
    const iR = mig.indexOf('revoke all on function public.' + sigf + ' from public, anon, authenticated, service_role;'), iG = mig.indexOf('grant execute on function public.' + sigf + ' to authenticated;');
    if (iR < 0 || iG < 0 || iR > iG) f.push('revoke avant grant : ' + sigf);
  }
  // Table : grants exacts, aucun delete, aucun truncate, update limité à cinq colonnes.
  const gt = [...mig.matchAll(/grant ([^;]*?) on public\.dates_courtes_rapprochements to ([^;]*);/g)].map(m => m[1].replace(/\s+/g, ' ') + '>' + m[2]);
  if (gt.join('|') !== 'select, insert>authenticated, service_role|update (statut, traite_par, traite_le, motif_refus, correspondance_id)>authenticated, service_role') f.push('grants de table : ' + gt.join('|'));
  if (!/revoke all on public\.dates_courtes_rapprochements from anon, public, authenticated, service_role;/.test(mig)) f.push('revoke all de la table');
  if (/grant[^;]*\b(delete|truncate|all)\b[^;]*dates_courtes_rapprochements/i.test(mig) || /\bfor delete\b/i.test(mig)) f.push('delete, truncate ou all accordé');
  // RLS forcée, politique restrictive de compte actif, lecture réservée à la gestion, insertion signaler, décision gestion d'une ligne propose.
  if (!/alter table public\.dates_courtes_rapprochements enable row level security;\s*alter table public\.dates_courtes_rapprochements force row level security;/.test(mig)) f.push('RLS activée et forcée');
  if (!/create policy compte_actif_obligatoire on public\.dates_courtes_rapprochements as restrictive to authenticated\s*using \(exists \(select 1 from public\.employees e where e\.id = \(select auth\.uid\(\)\) and e\.actif\)\)/.test(mig)) f.push('politique restrictive de compte actif');
  if (!/create policy lecture_gestion_meme_site[\s\S]*?for select to authenticated\s*using \(site = \(select current_employee_site_id\(\)\) and \(select dates_courtes_gestion\(\)\)\);/.test(mig)) f.push('lecture réservée à la gestion');
  if (!/create policy insertion_signaler_meme_site[\s\S]*?propose_par = \(select auth\.uid\(\)\) and \(select catalogue_droit\(site, 'signaler'\)\)\s*and statut = 'propose'/.test(mig)) f.push('insertion : auteur, droit signaler, état propose');
  if (!/create policy decision_gestion_meme_site[\s\S]*?using \(site = \(select current_employee_site_id\(\)\) and \(select dates_courtes_gestion\(\)\) and statut = 'propose'\)\s*with check \([^;]*statut in \('confirme', 'refuse'\) and traite_par = \(select auth\.uid\(\)\)\);/.test(mig)) f.push('décision : gestion, ligne propose vers confirme ou refuse');
  if ((mig.match(/create policy /g) || []).length !== 4) f.push('nombre de politiques');
  // Contraintes : clé étrangère sans cascade, unicités, cohérence des états, motif obligatoire.
  if (/on delete cascade|on update cascade/i.test(mig)) f.push('cascade interdite');
  if (!/foreign key \(releve_id, site\) references public\.dates_courtes_releves \(id, site\)/.test(mig)) f.push('clé étrangère du relevé');
  if (!/create unique index if not exists dates_courtes_rapprochements_idem_uq on public\.dates_courtes_rapprochements \(site, cle_idempotence\)/.test(mig) || !/create unique index if not exists dates_courtes_rapprochements_releve_uq on public\.dates_courtes_rapprochements \(site, releve_id\)/.test(mig)) f.push('unicités');
  if (!/statut = 'refuse' and traite_par is not null and traite_le is not null and correspondance_id is null\s*and motif_refus is not null and char_length/.test(mig)) f.push('refus : motif non nul obligatoire');
  if (!/statut = 'confirme' and traite_par is not null and traite_le is not null and motif_refus is null and correspondance_id is not null/.test(mig) || !/statut = 'propose' and traite_par is null and traite_le is null and motif_refus is null and correspondance_id is null/.test(mig)) f.push('cohérence des états');
  // Motif : 2 refusé, 3 accepté, 500 accepté, 501 refusé, espaces de bord ignorés ; mêmes bornes dans la contrainte et la fonction.
  const b = bornes(src.mig);
  if (!b || b.c.join() !== '3,500' || b.f.join() !== '3,500') f.push('bornes du motif 3 à 500 dans la contrainte et la fonction : ' + JSON.stringify(b));
  else {
    const cas = [['aa', false], ['aaa', true], ['  aaa  ', true], ['  aa  ', false], ['a'.repeat(500), true], ['a'.repeat(501), false], ['   ', false], ['', false], [' ' + 'a'.repeat(500) + ' ', true]];
    for (const [t, att] of cas) if (motifAccepte(src.mig, t) !== att) f.push('motif « ' + t.slice(0, 6) + '… » (' + t.length + ') attendu ' + att);
  }
  if (!/v_motif text := btrim\(coalesce\(p_motif, ''\)\)/.test(mig) || !/'motif_requis : /.test(mig)) f.push('motif : btrim et erreur motif_requis');
  // Droit d'entrée : proposer = signaler ; confirmer et refuser = gestion ; appelant authentifié.
  const P = fonc(mig, FONCS[0]), C = fonc(mig, FONCS[1]), R = fonc(mig, FONCS[2]);
  if (!/not catalogue_droit\(v_site, 'signaler'\)/.test(P) || !/r\.saisi_par = auth\.uid\(\)/.test(P) || !/annule_le is not null then raise exception 'releve_annule/.test(P)) f.push('proposer : droit signaler, relevé de l appelant, relevé annulé refusé');
  for (const [nom, c] of [['confirmer', C], ['refuser', R]]) if (!/if not dates_courtes_gestion\(\) then\s*raise exception 'droit_refuse/.test(c)) f.push(nom + ' : droit de gestion');
  for (const [nom, c] of [['proposer', P], ['confirmer', C], ['refuser', R]]) if (!/auth\.uid\(\) is null then raise exception 'non_authentifie/.test(c)) f.push(nom + ' : non authentifié');
  // Idempotence : proposer rejoue par violation d'unicité, clé relevé + ':r' ; confirmer et refuser rendent deja_*.
  if (!/exception when unique_violation then\s*return jsonb_build_object\('statut', 'deja_enregistre'\)/.test(P) || !/v_cle \|\| ':r'/.test(P)) f.push('proposer idempotent : clé + :r et deja_enregistre');
  if (!/'deja_confirme'/.test(C) || !/'deja_refuse'/.test(C) || !/'deja_confirme'/.test(R) || !/'deja_refuse'/.test(R)) f.push('confirmer et refuser idempotents');
  if (/returning/i.test(P)) f.push('proposer ne doit pas lire la table (RETURNING)');
  // Confirmer appelle la fonction EXISTANTE, après le contrôle du relevé annulé.
  const iAnn = C.indexOf("'releve_annule"), iApp = C.indexOf("dates_courtes_poser_correspondance('ean', v_l.ean_releve, v_l.ean_propose)");
  if (iApp < 0 || iAnn < 0 || iAnn > iApp) f.push('confirmer : appelle dates_courtes_poser_correspondance après le contrôle du relevé annulé');
  if (!/'deja_rattache_autrement/.test(C)) f.push('confirmer : rattachement existant vers un autre article');
  if (/create or replace function public\.dates_courtes_poser_correspondance|alter function/i.test(mig)) f.push('fonction existante modifiée');
  // Écritures : seulement la table neuve ; refus ne crée aucune correspondance.
  if (/\b(insert into|update|delete from)\s+(public\.)?(dates_courtes_(releves|corrections|retraits|demarques|correspondances|tournees)|products|catalogue_)/i.test(mig)) f.push('écriture ailleurs que dans la table neuve');
  if (/poser_correspondance/.test(R) || /poser_correspondance/.test(P)) f.push('seul confirmer pose un rattachement');
  // Contrôle de fin et transaction.
  if (!/^begin;/m.test(mig) || !/^commit;/m.test(mig) || !/set local lock_timeout = '3s'/.test(mig)) f.push('transaction et lock_timeout');
  if (!/has_function_privilege\('anon', 'public\.dates_courtes_proposer_rapprochement/.test(mig) || !/p\.prosecdef\)/.test(mig) || !/c\.relforcerowsecurity/.test(mig) || !/has_table_privilege\('authenticated', 'public\.dates_courtes_rapprochements', 'delete'\)/.test(mig)) f.push('contrôle de fin');
  // Retour : refuse si la table n'est pas vide, supprime les fonctions et la table, rien d'autre.
  if (!/exists \(select 1 from public\.dates_courtes_rapprochements\)/.test(ret) || !/retour_refuse/.test(ret) || (ret.match(/drop function if exists/g) || []).length !== 3 || (ret.match(/drop table if exists public\.dates_courtes_rapprochements;/g) || []).length !== 1) f.push('retour : refus si non vide, trois fonctions, la table');
  if (/delete from|truncate|drop table(?! if exists public\.dates_courtes_rapprochements;)/i.test(ret)) f.push('retour : rien d autre supprimé');
  // Qualification : état, mesure de Guardian, blob à jour.
  let q; try { q = JSON.parse(src.qual).migrations['20261223180000']; } catch (e) { q = null; }
  if (!q) f.push('entrée de qualification absente');
  else {
    if (q.etat !== 'additive_compatible_avant_code') f.push('etat additif attendu');
    // Mesure de Guardian (Test puis Production, commentaires 8003140143 et 8003506563) : elle doit être de lui, sur le blob de CE fichier.
    if (!q.mesure || q.mesure.par !== 'Guardian' || q.mesure.source !== 'catalogue' || q.mesure.blob_migration !== blobGit(src.mig) || !/^Guardian \(mesure Test et Production, commentaire 8003506563/.test(q.valide_par || '') || q.valide_le !== '2026-12-23') f.push('mesure de Guardian absente, hors périmètre ou non signée par lui');
    if (!String(q.trace || '').includes(blobGit(src.mig))) f.push('blob périmé dans la qualification');
    if (JSON.stringify(q.objets_crees.slice().sort()) !== JSON.stringify(['fonction dates_courtes_confirmer_rapprochement(uuid)', 'fonction dates_courtes_proposer_rapprochement(text, text, text, integer)', 'fonction dates_courtes_refuser_rapprochement(uuid, text)', 'table dates_courtes_rapprochements'])) f.push('objets créés');
  }
  return f;
}
const rep = (s, a, b) => { if (!s.includes(a)) throw new Error('ancre absente : ' + a.slice(0, 50)); return s.split(a).join(b); };
const base = epreuve(SRC);
ok(base.length === 0, 'la migration réelle passe toute l\'épreuve' + (base.length ? ' : ' + base.join(' ; ') : ''));

const M = (a, b) => ({ ...SRC, mig: rep(SRC.mig, a, b) });
const mutants = {
  'un DEFINER (proposer)': M('create or replace function public.dates_courtes_proposer_rapprochement(p_cle_releve text, p_ean_propose text, p_libelle text, p_prefixe integer)\nreturns jsonb\nlanguage plpgsql volatile security invoker', 'create or replace function public.dates_courtes_proposer_rapprochement(p_cle_releve text, p_ean_propose text, p_libelle text, p_prefixe integer)\nreturns jsonb\nlanguage plpgsql volatile security definer'),
  'un DEFINER (refuser)': M('returns jsonb\nlanguage plpgsql volatile security invoker set search_path = public, pg_temp as $fn$\ndeclare v_site text; v_motif', 'returns jsonb\nlanguage plpgsql volatile security definer set search_path = public, pg_temp as $fn$\ndeclare v_site text; v_motif'),
  'search_path retiré (confirmer)': M('create or replace function public.dates_courtes_confirmer_rapprochement(p_id uuid)\nreturns jsonb\nlanguage plpgsql volatile security invoker set search_path = public, pg_temp', 'create or replace function public.dates_courtes_confirmer_rapprochement(p_id uuid)\nreturns jsonb\nlanguage plpgsql volatile security invoker'),
  'grant à anon': M('grant execute on function public.dates_courtes_refuser_rapprochement(uuid, text) to authenticated;', 'grant execute on function public.dates_courtes_refuser_rapprochement(uuid, text) to authenticated, anon;'),
  'grant à public': M('grant execute on function public.dates_courtes_confirmer_rapprochement(uuid) to authenticated;', 'grant execute on function public.dates_courtes_confirmer_rapprochement(uuid) to authenticated;\ngrant execute on function public.dates_courtes_confirmer_rapprochement(uuid) to public;'),
  'delete accordé': M('grant select, insert on public.dates_courtes_rapprochements to authenticated, service_role;', 'grant select, insert, delete on public.dates_courtes_rapprochements to authenticated, service_role;'),
  'update sur toute la table': M('grant update (statut, traite_par, traite_le, motif_refus, correspondance_id) on', 'grant update on'),
  'update de six colonnes': M('motif_refus, correspondance_id) on public', 'motif_refus, correspondance_id, ean_propose) on public'),
  'RLS non forcée': M('alter table public.dates_courtes_rapprochements force row level security;', ''),
  'politique restrictive retirée': M('as restrictive to authenticated', 'to authenticated'),
  'lecture ouverte à l employé': M('using (site = (select current_employee_site_id()) and (select dates_courtes_gestion()));\n-- Insertion', 'using (site = (select current_employee_site_id()));\n-- Insertion'),
  'insertion sans droit signaler': M(" and (select catalogue_droit(site, 'signaler'))\n    and statut = 'propose'", "\n    and statut = 'propose'"),
  'insertion au nom d un autre': M('propose_par = (select auth.uid()) and (select catalogue_droit', 'true and (select catalogue_droit'),
  'décision sans ancien état': M("(select dates_courtes_gestion()) and statut = 'propose')\n  with check", '(select dates_courtes_gestion()))\n  with check'),
  'cascade': M('references public.dates_courtes_releves (id, site)', 'references public.dates_courtes_releves (id, site) on delete cascade'),
  'unicité du relevé retirée': M('create unique index if not exists dates_courtes_rapprochements_releve_uq on public.dates_courtes_rapprochements (site, releve_id);', ''),
  'motif nul admis au refus': M('and motif_refus is not null and char_length(btrim(motif_refus))', 'and char_length(btrim(motif_refus))'),
  'motif minimum 2 (contrainte)': M('between 3 and 500))', 'between 2 and 500))'),
  'motif minimum 2 (fonction)': M('char_length(v_motif) < 3', 'char_length(v_motif) < 2'),
  'motif maximum 501': M('char_length(v_motif) > 500', 'char_length(v_motif) > 501'),
  'espaces de bord comptés': M("v_motif text := btrim(coalesce(p_motif, ''))", "v_motif text := coalesce(p_motif, '')"),
  'refuser sans droit de gestion': M("raise exception 'droit_refuse : le refus est reserve", "raise notice 'droit_refuse : le refus est reserve"),
  'proposer le relevé d un autre': M('and r.saisi_par = auth.uid()', ''),
  'proposer sur relevé annulé': M("if v_rel.annule_le is not null then raise exception 'releve_annule : le releve est annule' using errcode = 'P0001'; end if;", ''),
  'proposer sans idempotence': M("exception when unique_violation then\n    return jsonb_build_object('statut', 'deja_enregistre');", "exception when unique_violation then\n    raise;"),
  'clé sans :r': M("v_cle || ':r'", 'v_cle'),
  'proposer avec RETURNING': M('values (v_id, v_site, v_rel.id, v_rel.ean, v_prop, v_lib, p_prefixe::smallint, v_cle || \':r\');', 'values (v_id, v_site, v_rel.id, v_rel.ean, v_prop, v_lib, p_prefixe::smallint, v_cle || \':r\') returning id into v_id;'),
  'confirmer n appelle pas la fonction existante': M("v_r := dates_courtes_poser_correspondance('ean', v_l.ean_releve, v_l.ean_propose);", "v_r := jsonb_build_object('id', gen_random_uuid());"),
  'confirmer accepte un relevé annulé': M("if v_annule is not null then raise exception 'releve_annule : le releve est annule' using errcode = 'P0001'; end if;", ''),
  'confirmer non idempotent': M("if v_l.statut = 'confirme' then return jsonb_build_object('statut', 'deja_confirme', 'id', v_l.id, 'correspondance_id', v_l.correspondance_id); end if;\n  if v_l.statut = 'refuse' then return jsonb_build_object('statut', 'deja_refuse', 'id', v_l.id); end if;\n  select r.annule_le", 'select r.annule_le'),
  'rattachement existant ailleurs ignoré': M("raise exception 'deja_rattache_autrement : ce code est deja rattache a un autre article, refuser la proposition' using errcode = 'P0001';", 'null;'),
  'refuser pose un rattachement': M("update dates_courtes_rapprochements set statut = 'refuse'", "perform dates_courtes_poser_correspondance('ean', v_l.ean_releve, v_l.ean_propose);\n  update dates_courtes_rapprochements set statut = 'refuse'"),
  'écriture dans les relevés': M("update dates_courtes_rapprochements set statut = 'refuse'", "update dates_courtes_releves set annule_le = now() where id = v_l.releve_id;\n  update dates_courtes_rapprochements set statut = 'refuse'"),
  'contrôle de fin sans DEFINER retiré': M('and p.proname in (\'dates_courtes_proposer_rapprochement\', \'dates_courtes_confirmer_rapprochement\', \'dates_courtes_refuser_rapprochement\') and p.prosecdef)', 'and false)'),
  'contrôle de fin sans anon': M("or has_function_privilege('anon', 'public.dates_courtes_proposer_rapprochement(text, text, text, integer)', 'execute')", ''),
  'sans lock_timeout': M("set local lock_timeout = '3s';\n\ndo $prerequis$", 'do $prerequis$'),
  'retour qui ne refuse pas': { ...SRC, ret: SRC.ret.replace('retour_refuse', 'retour_ignore') },
  'retour qui vide les données': { ...SRC, ret: SRC.ret.replace('drop table if exists', 'delete from public.dates_courtes_rapprochements;\ndrop table if exists') },
  'mesure signée par un autre que Guardian': { ...SRC, qual: SRC.qual.replace(/("20261223180000"[\s\S]*?"par": )"Guardian"/, '$1"CC"') },
  'mesure vidée': { ...SRC, qual: SRC.qual.replace(/("20261223180000"[\s\S]*?"valide_par": )"[^"]*"/, '$1""') },
  'blob mesuré périmé': { ...SRC, qual: SRC.qual.replace(/("20261223180000"[\s\S]*?"blob_migration": )"[0-9a-f]{40}"/, '$1"' + '0'.repeat(40) + '"') },
  'qualification non additive': { ...SRC, qual: SRC.qual.replace(/("20261223180000": \{\s*"etat": )"additive_compatible_avant_code"/, '$1"etat_inconnu"') },
  'blob périmé': { ...SRC, qual: SRC.qual.replace(blobGit(SRC.mig), '0'.repeat(40)) },
};
for (const [nom, src] of Object.entries(mutants)) { let r; try { r = epreuve(src); } catch (e) { r = ['exception : ' + e.message]; } ok(r.length > 0 && !r.some(x => x.startsWith('exception')), 'mutant tué : ' + nom); }
console.log(`\n${n} vérifications, ${echecs} échec(s).`);
process.exit(echecs ? 1 : 0);
