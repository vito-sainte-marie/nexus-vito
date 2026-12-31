'use strict';
// LOT D : épreuve STATIQUE de la migration 20261230200000 (table de trace immuable, trois déclencheurs de non-contournement, trois fonctions d'opérateur), sans base.
// Ce qu'elle NE prouve PAS : le comportement réel de PostgreSQL (contraintes, RLS, ACL, déclencheurs sous de vrais rôles, idempotence rejouée sur des données) : mesures de Guardian sur Test.
// Elle lit le texte SQL. Règle 12.10 : une règle, un mutant. Aucune donnée réelle.
const fs = require('fs'), path = require('path');
const A = require('./outils/analyser-sql-plpgsql.js');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
const F = { mig: 'supabase/migrations/20261230200000_carburant_cout_revalorisations.sql', ret: 'supabase/retours/20261230200000_retour_carburant_cout_revalorisations.sql' };
const SRC = { mig: lire(F.mig), ret: lire(F.ret) };
let n = 0, echecs = 0;
const ok = (c, m) => { if (c) { n++; console.log('  ok  ' + m); } else { echecs++; console.error('  ECHEC ' + m); } };
const nu = (s) => s.replace(/--[^\n]*/g, '');
const fonc = (s, nom) => { const i = s.indexOf('create or replace function public.' + nom + '('); if (i < 0) return ''; return s.slice(i, s.indexOf('end $fn$;', i) + 9); };
const OPERATEUR = { carburant_revaloriser_ligne: 'text, uuid, numeric, uuid, text, text, text, text, text, text', carburant_poser_tarif_lot: 'text, text, date, numeric, numeric, text, text, text, text, text, text', carburant_poser_stock_initial: 'text, uuid, numeric, date, text, text, text, text, text' };
const DECLENCHEUR = ['carburant_cout_revalorisation_ligne', 'carburant_cout_revalorisation_stock', 'carburant_cout_revalorisation_tarif'];

function epreuve(src) {
  const f = [], mig = nu(src.mig), ret = nu(src.ret);
  // Aucun privilège nouveau : le seul GRANT est SELECT sur la trace pour authenticated.
  const grants = [...mig.matchAll(/\bgrant\b([^;]*);/gi)].map((m) => m[1].replace(/\s+/g, ' ').trim());
  if (grants.join('|') !== 'select on table public.carburant_cout_revalorisations to authenticated') f.push('grants : ' + grants.join('|'));
  // La table : tout retiré par rôle (anon, authenticated, public, service_role), RLS activée, une seule politique (lecture manager et gérant du site), aucune écriture.
  for (const r of ['public', 'anon', 'authenticated', 'service_role']) if (!new RegExp('revoke all on table public\\.carburant_cout_revalorisations from ' + r + ';').test(mig)) f.push('revoke all de la table pour ' + r);
  if (!/alter table public\.carburant_cout_revalorisations enable row level security;/.test(mig)) f.push('RLS non activée');
  const pol = [...mig.matchAll(/create policy (\w+) on public\.carburant_cout_revalorisations\s+for (\w+)/g)].map((m) => m[1] + ':' + m[2]);
  if (pol.join('|') !== 'lecture_manager_gerant_meme_site:select') f.push('politiques : ' + pol.join('|'));
  if (!/using \(site = \(select current_employee_site_id\(\)\) and \(select current_employee_role\(\)\) = any \(array\['manager', 'gerant'\]\)\);/.test(mig)) f.push('lecture : site du compte, manager ou gérant');
  // Immuabilité : update et delete par ligne, truncate par instruction, pour tous les rôles.
  if (!/before update or delete on public\.carburant_cout_revalorisations\s+for each row execute function public\.carburant_cout_revalorisations_immuable\(\);/.test(mig)) f.push('déclencheur update/delete');
  if (!/before truncate on public\.carburant_cout_revalorisations\s+for each statement execute function public\.carburant_cout_revalorisations_immuable\(\);/.test(mig)) f.push('déclencheur truncate');
  if (!/raise exception 'carburant_cout_revalorisations est immuable/.test(mig)) f.push('l\'immuabilité ne lève rien');
  // Leçons du dépôt : aucune cascade, aucun upsert, aucune colonne générée, aucun excluded.
  if (/on delete cascade|on update cascade|on delete set null/i.test(mig)) f.push('cascade interdite (elle déclencherait l\'immuabilité)');
  if (/on conflict|excluded\./i.test(mig)) f.push('upsert ou excluded interdit');
  if (/generated (always|by default) as/i.test(mig)) f.push('colonne générée interdite');
  // CHECK : seulement des comparaisons, btrim et coalesce (EXECUTE public natif) ; jamais une fonction du projet.
  const checks = [...mig.matchAll(/check \(([\s\S]*?)\)(?:,\n|\n\);|;)/g)].map((m) => m[1]).join('\n');
  const appels = [...new Set([...checks.matchAll(/\b([a-z_][a-z0-9_]*)\(/g)].map((m) => m[1]).filter((x) => !['btrim', 'coalesce', 'in', 'check', 'int'].includes(x)))];
  if (appels.length) f.push('fonction dans un CHECK : ' + appels.join(','));
  // Exactement une cible, cohérente avec le type ; une facture exige sa référence de pièce ; deux références distinctes.
  if (!/\(\(ligne_id is not null\)::int \+ \(stock_reference_ligne_id is not null\)::int \+ \(tarif_id is not null\)::int\) = 1/.test(mig)) f.push('exactement une cible');
  if (!/check \(source <> 'facture' or btrim\(coalesce\(reference_piece, ''\)\) <> ''\)/.test(mig)) f.push('facture sans reference_piece acceptée');
  if (!/reference_piece\s+text,\s*reference_tarif\s+text,/.test(mig)) f.push('deux références distinctes (reference_piece, reference_tarif)');
  // Idempotence par index unique.
  if (!/create unique index if not exists carburant_cout_revalorisations_lot_cible_uq\s+on public\.carburant_cout_revalorisations \(lot, cible_type, \(coalesce\(ligne_id, stock_reference_ligne_id, tarif_id\)\)\) where lot is not null;/.test(mig)) f.push('index unique d\'idempotence');
  // Trois déclencheurs de non-contournement : DEFINER, search_path figé, déclencheur correctement posé.
  for (const nom of DECLENCHEUR) {
    const c = fonc(mig, nom);
    if (!/returns trigger\s+language plpgsql\s+security definer\s+set search_path = public, pg_temp\s+as \$fn\$/.test(c)) f.push('definer + search_path : ' + nom);
    if (/\bauth\.uid\(\)/.test(c) === false) f.push('auteur réel non enregistré : ' + nom);
    if (nom !== 'carburant_cout_revalorisation_tarif' && /\bif\b[^;]*current_setting/i.test(c)) f.push('une variable de session décide de la trace : ' + nom);
  }
  if (!/after update of cout_achat_par_litre, prix_achat_source_id, prix_achat_override on public\.carburant_reception_visite_lignes\s+for each row\s+when \(old\.cout_achat_par_litre is distinct from new\.cout_achat_par_litre\s+or old\.prix_achat_source_id is distinct from new\.prix_achat_source_id\s+or old\.prix_achat_override is distinct from new\.prix_achat_override\)/.test(mig)) f.push('déclencheur de ligne : trois colonnes, égalité sans trace');
  if (!/after update of cout_initial_par_litre, cout_initial_date, cout_initial_reference_piece on public\.carburant_stock_reference_lignes/.test(mig) || !/after insert on public\.carburant_stock_reference_lignes\s+for each row when \(new\.cout_initial_par_litre is not null\)/.test(mig)) f.push('déclencheur du point zéro : mise à jour et insertion');
  if (!/create trigger carburant_cout_revalorisation_tarif after insert on public\.carburant_tarifs_achat/.test(mig)) f.push('déclencheur de tarif');
  if (!/'non précisé \(modification directe\)'/.test(mig) || !/'non précisé \(' \|\| session_user \|\| '\)'/.test(mig)) f.push('modification directe : motif et auteur « non précisé »');
  // Trois fonctions d'opérateur : INVOKER, volatile, search_path fixé, signatures exactes ; validations de la fiche.
  for (const nom of Object.keys(OPERATEUR)) {
    const c = fonc(mig, nom);
    if (!c.includes('(\n  p_site text')) f.push('signature ' + nom);
    if (!/returns jsonb\s+language plpgsql\s+volatile\s+security invoker\s+set search_path = public, pg_temp\s+as \$fn\$/.test(c)) f.push('invoker, volatile, search_path : ' + nom);
    if (/security definer/i.test(c)) f.push('definer interdit : ' + nom);
    if (!/lot_auteur_motif_obligatoires/.test(c)) f.push('lot, auteur et motif obligatoires : ' + nom);
    if (!/'deja_fait'/.test(c)) f.push('rejouer : deja_fait : ' + nom);
    const reset = (c.match(/perform set_config\('nexus\.revalorisation_lot', '', true\);/g) || []).length;
    if (reset !== 1) f.push('étiquette retirée après l\'écriture : ' + nom);
    if ((c.match(/perform set_config\([^,]+, [^,]+, true\)/g) || []).length < 8) f.push('variables locales à la transaction (true) : ' + nom);
    if (/set_config\([^)]*false\)/.test(c)) f.push('variable de session globale : ' + nom);
  }
  const lig = fonc(mig, 'carburant_revaloriser_ligne');
  if (!/v_statut in \('en_cours', 'annulee_doublon'\)/.test(lig)) f.push('statuts de visite exclus');
  if (!/p_source = 'facture' and btrim\(coalesce\(p_reference_piece, ''\)\) = '' then raise exception 'reference_piece_obligatoire'/.test(lig)) f.push('facture sans reference_piece refusée');
  if (!/l\.id = p_ligne_id and l\.site = p_site for update of l/.test(lig) || !/tarif_hors_site_ou_carburant/.test(lig)) f.push('filtre par site et verrou de ligne, tarif du même site et carburant');
  if (!/'egal'/.test(lig)) f.push('égalité sans écriture');
  if (!/prix_achat_override = \(p_tarif_id is null and p_cout is not null\)/.test(lig)) f.push('facture différente du tarif : override');
  const tar = fonc(mig, 'carburant_poser_tarif_lot');
  if (!/tarif_existant_declarer_une_correction/.test(tar) || !/aucun_tarif_a_corriger/.test(tar)) f.push('tarif : nouveau contre correction');
  if (!/v_vente := v_prec\.prix_vente_par_litre/.test(tar) || !/prix_de_vente_existant_different/.test(tar)) f.push('correction : prix de vente recopié, jamais modifié');
  if (!/v_type text := coalesce\(p_source_type, 'facture_fournisseur'\)/.test(tar)) f.push('part achat typée facture_fournisseur');
  if (!/order by created_at desc, id desc limit 1/.test(tar)) f.push('la plus récente gagne');
  if (!/insert into public\.carburant_tarifs_achat/.test(tar) || /update public\.carburant_tarifs_achat/.test(tar) || /delete from public\.carburant_tarifs_achat/.test(tar)) f.push('tarif : insertion seulement');
  const sto = fonc(mig, 'carburant_poser_stock_initial');
  if (!/ligne_point_zero_introuvable_pour_ce_site/.test(sto)) f.push('stock initial : site');
  if (!/p_source not in \('facture', 'retour'\)/.test(sto) || !/p_source = 'facture' and btrim\(coalesce\(p_reference_piece, ''\)\) = '' then raise exception 'reference_piece_obligatoire'/.test(sto)) f.push('stock initial : source facture et référence de la facture obligatoire (décision du gérant 30/12 19:58)');
  if (/litres_confirmes|part_estimee|estim/i.test(nu(src.mig))) f.push('plus de part confirmée ni estimée du stock initial');
  // Droits d'exécution : revoke nommés pour les sept fonctions, jamais un grant.
  const sigs = [['carburant_cout_revalorisations_immuable', ''], ['carburant_cout_revalorisation_ligne', ''], ['carburant_cout_revalorisation_stock', ''], ['carburant_cout_revalorisation_tarif', '']].concat(Object.entries(OPERATEUR));
  for (const [nom, sg] of sigs) if (!new RegExp('revoke all on function public\\.' + nom + '\\(' + sg + '\\) from public, anon, authenticated, service_role;').test(mig)) f.push('revoke d\'exécution : ' + nom);
  // Colonnes du point zéro : trois colonnes nulles, une contrainte de cohérence, aucune donnée écrite.
  for (const c of ['cout_initial_par_litre numeric', 'cout_initial_date date', 'cout_initial_reference_piece text']) if (!mig.includes('add column if not exists ' + c)) f.push('colonne ' + c);
  if (!/cout_initial_par_litre >= 0 and cout_initial_date is not null and btrim\(coalesce\(cout_initial_reference_piece, ''\)\) <> ''/.test(mig)) f.push('valeur initiale : coût, date et facture ensemble');
  if (/\binsert into public\.carburant_stock_reference_lignes|\bupdate public\.carburant_stock_reference_lignes\s+set/.test(mig.replace(/create or replace function[\s\S]*?end \$fn\$;/g, ''))) f.push('la migration écrit des données du point zéro');
  // Retour arrière : refuse tant que la trace ou une valeur initiale existe, ne supprime aucun tarif.
  if (!/exists \(select 1 from public\.carburant_cout_revalorisations\)/.test(ret) || !/cout_initial_par_litre is not null/.test(ret)) f.push('retour : garde trace et valeur initiale');
  if (/delete from public\.carburant_tarifs_achat|drop table[^;]*carburant_tarifs_achat/.test(ret)) f.push('retour : un tarif supprimé');
  // Blocs PL/pgSQL équilibrés (la CI n'a pas de base : l'analyseur du dépôt tokenise vraiment, il ne compte pas des mots-clés).
  for (const [nom, t] of [['migration', src.mig], ['retour', src.ret]]) { try { A.analyserFichier(t); } catch (e) { f.push('blocs PL/pgSQL déséquilibrés (' + nom + ') : ' + String(e.message).split('\n')[0].slice(0, 120)); } }
  return f;
}

const e0 = epreuve(SRC);
ok(e0.length === 0, 'la migration respecte toutes les règles du lot D' + (e0.length ? ' : ' + e0.join(' | ') : ''));
const MUT = [
  ['service_role garde l\'exécution d\'une fonction', 'revoke all on function public.carburant_revaloriser_ligne(text, uuid, numeric, uuid, text, text, text, text, text, text) from public, anon, authenticated, service_role;', 'revoke all on function public.carburant_revaloriser_ligne(text, uuid, numeric, uuid, text, text, text, text, text, text) from public, anon, authenticated;'],
  ['un grant d\'insertion à authenticated', 'grant select on table public.carburant_cout_revalorisations to authenticated;', 'grant select, insert on table public.carburant_cout_revalorisations to authenticated;'],
  ['truncate non refusé', 'before truncate on public.carburant_cout_revalorisations', 'before insert on public.carburant_cout_revalorisations'],
  ['update et delete non refusés', 'before update or delete on public.carburant_cout_revalorisations', 'before insert on public.carburant_cout_revalorisations'],
  ['cascade vers la trace', 'ligne_id                  uuid references public.carburant_reception_visite_lignes(id),', 'ligne_id                  uuid references public.carburant_reception_visite_lignes(id) on delete cascade,'],
  ['déclencheur de ligne sans la colonne source', 'or old.prix_achat_source_id is distinct from new.prix_achat_source_id\n     or old.prix_achat_override', 'or old.prix_achat_override'],
  ['déclencheur de ligne qui trace aussi l\'égalité', 'when (old.cout_achat_par_litre is distinct from new.cout_achat_par_litre', 'when (true or old.cout_achat_par_litre is distinct from new.cout_achat_par_litre'],
  ['déclencheur de non-contournement en INVOKER', 'create or replace function public.carburant_cout_revalorisation_ligne()\nreturns trigger\nlanguage plpgsql\nsecurity definer', 'create or replace function public.carburant_cout_revalorisation_ligne()\nreturns trigger\nlanguage plpgsql\nsecurity invoker'],
  ['une variable de session décide de la trace de ligne', '  select date_visite into v_date from public.carburant_reception_visites where id = new.visite_id;\n  insert into public.carburant_cout_revalorisations (\n    site, cible_type, ligne_id,', '  select date_visite into v_date from public.carburant_reception_visites where id = new.visite_id;\n  if current_setting(\'nexus.revalorisation_lot\', true) is null then return null; end if;\n  insert into public.carburant_cout_revalorisations (\n    site, cible_type, ligne_id,'],
  ['facture sans référence de pièce acceptée', "check (source <> 'facture' or btrim(coalesce(reference_piece, '')) <> '')", "check (true)"],
  ['une seule référence', 'reference_piece           text,\n  reference_tarif           text,', 'reference_piece           text,'],
  ['visite annulée en doublon acceptée', "v_statut in ('en_cours', 'annulee_doublon')", "v_statut in ('en_cours')"],
  ['ligne d\'un autre site acceptée', 'l.id = p_ligne_id and l.site = p_site for update of l', 'l.id = p_ligne_id for update of l'],
  ['prix de vente d\'une correction modifiable', "elsif v_prec.prix_vente_par_litre is not null and v_prec.prix_vente_par_litre is distinct from v_vente then raise exception 'prix_de_vente_existant_different' using errcode = 'P0001'; end if;", 'end if;'],
  ['prix de vente d\'une correction perdu', 'if v_vente is null then v_vente := v_prec.prix_vente_par_litre;', 'if v_vente is null then v_vente := null;'],
  ['tarif existant écrasé par une mise à jour', "  insert into public.carburant_tarifs_achat (site, carburant, date_effet, prix_achat_par_litre, prix_vente_par_litre, source_type, source_reference)\n  values (p_site, p_carburant, p_date_effet, p_prix_achat, v_vente, v_type, case when p_source = 'retour' then coalesce(nullif(btrim(p_reference_tarif), ''), v_prec.source_reference) else p_reference_tarif end)\n  returning id into v_id;", "  update public.carburant_tarifs_achat set prix_achat_par_litre = p_prix_achat where id = v_prec.id;\n  insert into public.carburant_tarifs_achat (site, carburant, date_effet, prix_achat_par_litre, prix_vente_par_litre, source_type, source_reference)\n  values (p_site, p_carburant, p_date_effet, p_prix_achat, v_vente, v_type, case when p_source = 'retour' then coalesce(nullif(btrim(p_reference_tarif), ''), v_prec.source_reference) else p_reference_tarif end)\n  returning id into v_id;"],
  ['étiquette de lot jamais retirée', "  perform set_config('nexus.revalorisation_lot', '', true);\n  perform set_config('nexus.revalorisation_auteur', '', true);\n  perform set_config('nexus.revalorisation_source', '', true);\n  perform set_config('nexus.revalorisation_motif', '', true);\n  return jsonb_build_object('statut', 'applique', 'tarif_id'", "  return jsonb_build_object('statut', 'applique', 'tarif_id'"],
  ['variable de session globale', "perform set_config('nexus.revalorisation_lot', p_lot, true);\n  perform set_config('nexus.revalorisation_auteur', p_auteur, true);\n  perform set_config('nexus.revalorisation_source', p_source, true);\n  perform set_config('nexus.revalorisation_motif', p_motif, true);\n  insert into public.carburant_tarifs_achat", "perform set_config('nexus.revalorisation_lot', p_lot, false);\n  perform set_config('nexus.revalorisation_auteur', p_auteur, true);\n  perform set_config('nexus.revalorisation_source', p_source, true);\n  perform set_config('nexus.revalorisation_motif', p_motif, true);\n  insert into public.carburant_tarifs_achat"],
  ['index d\'idempotence retiré', 'create unique index if not exists carburant_cout_revalorisations_lot_cible_uq', 'create index if not exists carburant_cout_revalorisations_lot_cible_uq'],
  ['une fonction du projet dans un CHECK', "constraint carburant_cout_revalorisations_facture_avec_piece check (source <> 'facture' or btrim(coalesce(reference_piece, '')) <> '')", "constraint carburant_cout_revalorisations_facture_avec_piece check (source <> 'facture' or current_employee_role() <> '')"],
  ['upsert', "  returning id into v_id;", "  on conflict do nothing returning id into v_id;"],
  ['politique d\'écriture ouverte', "-- Aucune politique INSERT, UPDATE ni DELETE : aucune ecriture depuis l'application.", "create policy ecriture_trace on public.carburant_cout_revalorisations for insert to authenticated with check (true);"],
  ['lecture sans filtre de site', "using (site = (select current_employee_site_id()) and (select current_employee_role()) = any (array['manager', 'gerant']));", "using ((select current_employee_role()) = any (array['manager', 'gerant']));"],
  ['un end if oublié dans une fonction', "then raise exception 'cout_invalide' using errcode = 'P0001'; end if;", "then raise exception 'cout_invalide' using errcode = 'P0001';"],
  ['retour sans garde sur la trace', "exists (select 1 from public.carburant_cout_revalorisations)", "false"],
  ['valeur initiale sans référence de facture', "and cout_initial_date is not null and btrim(coalesce(cout_initial_reference_piece, '')) <> ''))", "and cout_initial_date is not null))"],
  ['dépôt du stock initial sans facture exigée', "then raise exception 'reference_piece_obligatoire' using errcode = 'P0001'; end if;\n  select * into v_l", "then null; end if;\n  select * into v_l"],
  ['source stock_initial rétablie', "p_source not in ('facture', 'retour')", "p_source not in ('stock_initial', 'retour')"],
];
const surv = [];
MUT.forEach(([nom, a, b]) => {
  const cible = SRC.mig.includes(a) ? 'mig' : (SRC.ret.includes(a) ? 'ret' : null);
  if (!cible) { echecs++; console.error('  ECHEC mutant « ' + nom + ' » : motif introuvable'); return; }
  if (SRC[cible].split(a).length - 1 !== 1) { echecs++; console.error('  ECHEC mutant « ' + nom + ' » : motif non unique'); return; }
  const mut = Object.assign({}, SRC); mut[cible] = SRC[cible].replace(a, b);
  if (epreuve(mut).length === 0) surv.push(nom);
});
ok(surv.length === 0, MUT.length + ' mutants tués' + (surv.length ? ' ; survivants : ' + surv.join(' | ') : ''));
if (echecs) { console.error(echecs + ' échec(s)'); process.exit(1); }
console.log('OK ' + n + ' vérifications, ' + MUT.length + ' mutants');
