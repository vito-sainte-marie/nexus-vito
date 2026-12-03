'use strict';
// Garde statique S2-BOUTIQUE (migrations 20261203100000 « station » et 20261203110000 « déclencheurs »).
// Chaque règle est une fonction du texte ; chaque mutant la fait rougir. Les données : supabase/epreuves/produits_s2_boutique_station.sql
// et produits_s2_boutique_declencheurs.sql (Test seulement). Le mutant SQL « taux sur le CA total » est équivalent en base :
// products.marge n'est jamais null, donc CA avec marge = CA ; seule cette garde statique le voit.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const D = __dirname;
const M1 = fs.readFileSync(path.join(D, 'supabase/migrations/20261203100000_produits_s2_boutique_station.sql'), 'utf8');
const M2 = fs.readFileSync(path.join(D, 'supabase/migrations/20261203110000_produits_s2_boutique_declencheurs.sql'), 'utf8');
let n = 0;
function t(nom, f) { f(); n++; console.log('OK ' + nom); }
const sc = s => s.replace(/--[^\n]*/g, '');
const fonction = (s, nom) => { const m = sc(s).match(new RegExp('create or replace function public\\.' + nom + '\\([\\s\\S]*?\\n\\$\\$;')); return m ? m[0] : ''; };

const R1 = {
  'aucune planification pg_cron': s => !/cron\.schedule\s*\(/i.test(sc(s)),
  'le périmètre de données n\'est pas modifié': s => !/(insert\s+into|update|delete\s+from|alter\s+table|drop\s+table)\s+public\.produits_perimetre/i.test(sc(s)),
  'la station est publiée sous la dimension @station avec ses indicateurs': s => {
    const f = fonction(s, 'produits_mesurer_station');
    return /v_dim constant text := '@station'/.test(f)
      && ['marge_estimee_pmp', 'ca_commercial_ht', 'taux_marge', 'couverture_marge', 'lignes_commerciales', 'lignes_a_qualifier',
          'operations_caisse_ca', 'demarques_ca', 'demarques_perte_cout', 'jours_couverts', 'jours_du_mois', 'chevauchements_imports'].every(i => f.includes("'" + i + "'"));
  },
  'le taux se mesure sur le CA des lignes avec marge': s => /v_marge \/ v_ca_marge \* 100/.test(fonction(s, 'produits_mesurer_station')),
  'ACOMPTE et libellé daté sortent du commerce': s => {
    const f = fonction(s, 'produits_nature_ligne');
    return /v_acompte then return 'operation_caisse'/.test(f) && /return 'demarque_perime_casse'/.test(f);
  },
  'une déclaration par le nom exige un nom unique dans l\'import': s => /coalesce\(p_nom_unique, false\) and public\.produits_norm_nom\(n\.article\) = v_nom/.test(fonction(s, 'produits_nature_ligne'))
    && /nb\.c = 1 and l\.nom <> ''/.test(fonction(s, 'produits_mesurer_station')),
  'une ligne négative sans nature est signalée, jamais exclue': s => {
    const f = fonction(s, 'produits_mesurer_station');
    return /r\.nature_ligne is null then\s+v_neg := v_neg \+ 1/.test(f) && /v_n := v_n \+ 1;/.test(f);
  },
  'un mois incomplet est partiel, un chevauchement ne somme rien': s => {
    const f = fonction(s, 'produits_mesurer_station');
    return /if v_couv < v_jours then/.test(f) && /"partiel"/.test(f) && /if v_chev > 0 then/.test(f) && /"non_mesure"/.test(f);
  },
  'une ligne non_mesure ne porte jamais de valeur (jours_couverts, station et référence)': s => {
    const c = sc(s);
    return (c.match(/'valeur', case when v_couv > 0 then v_couv end/g) || []).length >= 2;
  },
  'sans aucune ligne, tout est non_mesure et sans valeur (jamais zéro par défaut)': s => /v_total > 0 and v_calc/.test(fonction(s, 'produits_mesurer_station'))
    && /when p_etat = 'non_mesure' then null/.test(fonction(s, 'produits_ligne_resultat')) && /when p_val is null then 'non_mesure'/.test(fonction(s, 'produits_ligne_resultat')),
  'la demande ne se fait que si l\'état a changé depuis le dernier résultat publié': s => {
    const f = fonction(s, 'produits_demander_si_change');
    return /if v_pub_f = v_f then/.test(f) && /statut = 'obsolete'/.test(f) && /v_act_f = v_f/.test(f);
  },
  'la clé nomme l\'empreinte ET le dernier résultat publié': s => /p_cause \|\| '\|' \|\| v_f \|\| '\|' \|\| coalesce\(v_pub_id::text, 'aucun'\)/.test(fonction(s, 'produits_demander_si_change')),
  'un site sans fiche station ne fait jamais échouer un import': s => /not exists \(select 1 from public\.sites s where s\.site_id = p_site\) then return null/.test(fonction(s, 'produits_demander_si_change')),
  'rien à calculer sans résultat publié ni ligne contenue': s => /v_pub_f is null and not exists/.test(fonction(s, 'produits_demander_si_change')),
  'le trigger d\'import couvre tout mois touché et journalise ses échecs': s => {
    const f = fonction(s, 'produits_trigger_import');
    return !/produits_perimetre/.test(f) && /exception when others then/.test(f) && /demande produits en échec/.test(f) && /produits_demander_si_change\(r\.site, r\.periode, 'import'\)/.test(f);
  },
  'le job publie la station et les références du périmètre': s => {
    const f = fonction(s, 'produits_traiter');
    return /produits_mesurer_station\(v_res->>'site_id', v_res->>'periode'\)/.test(f) && /union all/.test(f) && /produits_perimetre pr/.test(f);
  },
  'le rattrapage ne demande que par produits_demander_si_change et ne planifie rien': s => {
    const c = sc(s);
    const b = c.slice(c.indexOf('do $rattrapage$'));
    return /produits_demander_si_change\(r\.site, r\.periode, 'rattrapage'\)/.test(b) && !/cron\./i.test(b);
  },
  'service_role seulement': s => {
    const c = sc(s);
    return /revoke all on function public\.%s from public, anon, authenticated/.test(c)
      && c.includes("'produits_mesurer_station(text,text)'") && c.includes("'produits_demander_si_change(text,text,text)'")
      && c.includes('grant execute on function public.produits_mesurer_station(text,text) to service_role')
      && !/grant execute[^;]*to\s+(anon|public|authenticated)\b/i.test(c);
  },
  'les fonctions security definer fixent leur search_path': s => {
    const defs = sc(s).split(/create or replace function/i).slice(1).filter(b => /security definer/i.test(b.split(/\$\$/)[0]));
    return defs.length >= 5 && defs.every(b => /set search_path = public, pg_temp/.test(b.split(/\$\$/)[0]));
  }
};
const MUT1 = [
  ['aucune planification pg_cron', s => s + "\nselect cron.schedule('p','* * * * *','select 1');"],
  ['le périmètre de données n\'est pas modifié', s => s + "\ninsert into public.produits_perimetre values ('x','y');"],
  ['la station est publiée sous la dimension @station avec ses indicateurs', s => s.replace("v_dim constant text := '@station'", "v_dim constant text := 'station'")],
  ['la station est publiée sous la dimension @station avec ses indicateurs', s => s.replace("'lignes_a_qualifier'", "'autre'")],
  ['le taux se mesure sur le CA des lignes avec marge', s => s.replace('v_marge / v_ca_marge * 100', 'v_marge / v_ca * 100')],
  ['ACOMPTE et libellé daté sortent du commerce', s => s.replace("if v_acompte then return 'operation_caisse'", "if false then return 'operation_caisse'")],
  ['une déclaration par le nom exige un nom unique dans l\'import', s => s.replace('coalesce(p_nom_unique, false) and ', '')],
  ['une déclaration par le nom exige un nom unique dans l\'import', s => s.replace("nb.c = 1 and l.nom <> ''", "l.nom <> ''")],
  ['une ligne négative sans nature est signalée, jamais exclue', s => s.replace('v_neg := v_neg + 1;', 'null;')],
  ['un mois incomplet est partiel, un chevauchement ne somme rien', s => s.replace('if v_chev > 0 then\n    select jsonb_agg(jsonb_set(jsonb_set', 'if false then\n    select jsonb_agg(jsonb_set(jsonb_set')],
  ['un mois incomplet est partiel, un chevauchement ne somme rien', s => s.replace('(S2.1).\n  if v_couv < v_jours then', '(S2.1).\n  if false then')],
  ['une ligne non_mesure ne porte jamais de valeur (jours_couverts, station et référence)', s => s.replace("'valeur', case when v_couv > 0 then v_couv end", "'valeur', v_couv")],
  ['sans aucune ligne, tout est non_mesure et sans valeur (jamais zéro par défaut)', s => s.replace(/v_total > 0 and v_calc/g, 'v_calc')],
  ['sans aucune ligne, tout est non_mesure et sans valeur (jamais zéro par défaut)', s => s.replace("when p_etat = 'non_mesure' then null", "when false then null")],
  ['la demande ne se fait que si l\'état a changé depuis le dernier résultat publié', s => s.replace('if v_pub_f = v_f then', 'if false then')],
  ['la demande ne se fait que si l\'état a changé depuis le dernier résultat publié', s => s.replace("statut = 'obsolete'", "statut = 'attente'")],
  ['la clé nomme l\'empreinte ET le dernier résultat publié', s => s.replace("coalesce(v_pub_id::text, 'aucun')", "'aucun'")],
  ['un site sans fiche station ne fait jamais échouer un import', s => s.replace('not exists (select 1 from public.sites s where s.site_id = p_site) then return null', 'false then return null')],
  ['rien à calculer sans résultat publié ni ligne contenue', s => s.replace('v_pub_f is null and not exists', 'false and not exists')],
  ['le trigger d\'import couvre tout mois touché et journalise ses échecs', s => s.replace('exception when others then\n      insert into public.resultats_incidents (site_id, tache_id, type, detail)\n      values (r.site, null, \'demande produits en échec\', \'import \'', 'exception when no_data_found then\n      insert into public.resultats_incidents (site_id, tache_id, type, detail)\n      values (r.site, null, \'demande produits en échec\', \'import \'')],
  ['le trigger d\'import couvre tout mois touché et journalise ses échecs', s => s.replace("select distinct n.site as site, to_char(n.periode_debut, 'YYYY-MM') as periode\n      from nouvelles n where", "select distinct n.site as site, to_char(n.periode_debut, 'YYYY-MM') as periode\n      from nouvelles n join public.produits_perimetre pp on pp.site_id = n.site where")],
  ['le job publie la station et les références du périmètre', s => s.replace("public.produits_mesurer_station(v_res->>'site_id', v_res->>'periode')) as s(ligne)", "'[]'::jsonb) as s(ligne)")],
  ['le rattrapage ne demande que par produits_demander_si_change et ne planifie rien', s => s.replace("'rattrapage')", "'autre')")],
  ['service_role seulement', s => s + '\ngrant execute on function public.produits_mesurer_station(text,text) to anon;'],
  ['service_role seulement', s => s.replace('from public, anon, authenticated', 'from public')],
  ['les fonctions security definer fixent leur search_path', s => s.replace(/set search_path = public, pg_temp/, '')]
];

const R2 = {
  'aucune planification pg_cron': s => !/cron\.schedule\s*\(/i.test(sc(s)),
  'un retrait de lignes demande un recalcul du mois': s => /create trigger produits_retrait_demande\s+after delete on public\.products\s+referencing old table as anciennes\s+for each statement/.test(sc(s))
    && /produits_demander_si_change\(r\.site, r\.periode, 'retrait'\)/.test(fonction(s, 'produits_trigger_retrait')),
  'une nature déclarée, annulée ou remplacée demande un recalcul': s => {
    const c = sc(s);
    return /create trigger produits_nature_demande_insert\s+after insert on public\.produits_nature_reference/.test(c)
      && /create trigger produits_nature_demande_update\s+after update on public\.produits_nature_reference\s+referencing old table as anciennes new table as nouvelles/.test(c)
      && /create trigger produits_nature_demande_delete\s+after delete on public\.produits_nature_reference\s+referencing old table as anciennes/.test(c)
      && ['produits_trigger_nature', 'produits_trigger_nature_maj', 'produits_trigger_nature_suppr'].every(n => /produits_demander_si_change\(r\.site, r\.periode, 'nature'\)/.test(fonction(s, n)));
  },
  'une nature modifiée recalcule l\'ancienne cible ET la nouvelle ; une nature supprimée recalcule l\'ancienne': s => {
    const m = fonction(s, 'produits_trigger_nature_maj'), d = fonction(s, 'produits_trigger_nature_suppr');
    return /from nouvelles n/.test(m) && /union\s+select[^;]*from anciennes o/.test(m) && /from anciennes o/.test(d);
  },
  'un mois ne demande que par le début de ses lignes contenues (une ligne à cheval ne change aucun mois)': s => {
    const f = fonction(s, 'produits_mois_de_reference');
    return /to_char\(p\.periode_debut, 'YYYY-MM'\)/.test(f) && !/periode_fin/.test(f);
  },
  'la nature se rattache au code-barres, sinon au nom normalisé': s => {
    const f = fonction(s, 'produits_mois_de_reference');
    return /btrim\(p\.code_barres\) = btrim\(p_code\)/.test(f) && /produits_norm_nom\(p\.article\) = public\.produits_norm_nom\(p_article\)/.test(f);
  },
  'une demande en échec ne fait jamais échouer l\'écriture et est journalisée': s => ['produits_trigger_retrait', 'produits_trigger_nature', 'produits_trigger_nature_maj', 'produits_trigger_nature_suppr'].every(nom => {
    const f = fonction(s, nom);
    return /exception when others then/.test(f) && /insert into public\.resultats_incidents/.test(f) && /demande produits en échec/.test(f);
  }),
  'les déclencheurs ne sont exécutables par personne en direct': s => /revoke all on function public\.%s from public, anon, authenticated/.test(sc(s))
    && !/grant execute[^;]*to\s+(anon|public|authenticated)\b/i.test(sc(s)),
  'les fonctions security definer fixent leur search_path': s => {
    const defs = sc(s).split(/create or replace function/i).slice(1).filter(b => /security definer/i.test(b.split(/\$\$/)[0]));
    return defs.length === 5 && defs.every(b => /set search_path = public, pg_temp/.test(b.split(/\$\$/)[0]));
  },
  'M2 n\'écrit dans aucune table de résultats (seul produits_demander_si_change le fait)': s => !/(insert\s+into|update|delete\s+from)\s+public\.resultats_(taches|lots|lignes|courant|demandes)/i.test(sc(s))
};
const MUT2 = [
  ['aucune planification pg_cron', s => s + "\nselect cron.schedule('p','* * * * *','select 1');"],
  ['un retrait de lignes demande un recalcul du mois', s => s.replace('after delete on public.products', 'after insert on public.products')],
  ['un retrait de lignes demande un recalcul du mois', s => s.replace("'retrait');\n    exception", "'autre');\n    exception")],
  ['une nature déclarée, annulée ou remplacée demande un recalcul', s => s.replace('after update on public.produits_nature_reference', 'after truncate on public.produits_nature_reference')],
  ['une nature déclarée, annulée ou remplacée demande un recalcul', s => s.replace('after insert on public.produits_nature_reference', 'before insert on public.produits_nature_reference')],
  ['la nature se rattache au code-barres, sinon au nom normalisé', s => s.replace('btrim(p.code_barres) = btrim(p_code)', 'false')],
  ['la nature se rattache au code-barres, sinon au nom normalisé', s => s.replace('public.produits_norm_nom(p.article) = public.produits_norm_nom(p_article)', 'false')],
  ['une nature modifiée recalcule l\'ancienne cible ET la nouvelle ; une nature supprimée recalcule l\'ancienne', s => s.replace('    union\n    select m.site, m.periode from anciennes o\n      cross join lateral public.produits_mois_de_reference(o.site, o.code_barres, o.article) m\n', '')],
  ['une nature déclarée, annulée ou remplacée demande un recalcul', s => s.replace('after delete on public.produits_nature_reference', 'after truncate on public.produits_nature_reference')],
  ['un mois ne demande que par le début de ses lignes contenues (une ligne à cheval ne change aucun mois)', s => s.replace("to_char(p.periode_debut, 'YYYY-MM')", "to_char(p.periode_fin, 'YYYY-MM')")],
  ['une demande en échec ne fait jamais échouer l\'écriture et est journalisée', s => s.replace(/exception when others then/g, 'exception when no_data_found then')],
  ['une demande en échec ne fait jamais échouer l\'écriture et est journalisée', s => s.replace(/demande produits en échec/g, 'autre')],
  ['les déclencheurs ne sont exécutables par personne en direct', s => s.replace('from public, anon, authenticated', 'from public')],
  ['les fonctions security definer fixent leur search_path', s => s.replace('set search_path = public, pg_temp', '')],
  ['M2 n\'écrit dans aucune table de résultats (seul produits_demander_si_change le fait)', s => s + "\ninsert into public.resultats_taches (site_id) values ('x');"]
];

for (const [nom, regle] of Object.entries(R1)) t('M1 respecte : ' + nom, () => assert.ok(regle(M1), nom));
for (const [nom, mut] of MUT1) t('M1 mutant rougit : ' + nom, () => {
  const x = mut(M1);
  assert.notStrictEqual(x, M1, 'le mutant ne change rien (ancre périmée)');
  assert.ok(!R1[nom](x), 'la règle ne rougit pas : ' + nom + ' | ' + String(mut).slice(0, 110));
});
t('M1 : toute règle a au moins un mutant', () => {
  const c = new Set(MUT1.map(m => m[0]));
  assert.deepStrictEqual(Object.keys(R1).filter(r => !c.has(r)), []);
});
for (const [nom, regle] of Object.entries(R2)) t('M2 respecte : ' + nom, () => assert.ok(regle(M2), nom));
for (const [nom, mut] of MUT2) t('M2 mutant rougit : ' + nom, () => {
  const x = mut(M2);
  assert.notStrictEqual(x, M2, 'le mutant ne change rien (ancre périmée)');
  assert.ok(!R2[nom](x), 'la règle ne rougit pas : ' + nom + ' | ' + String(mut).slice(0, 110));
});
t('M2 : toute règle a au moins un mutant', () => {
  const c = new Set(MUT2.map(m => m[0]));
  assert.deepStrictEqual(Object.keys(R2).filter(r => !c.has(r)), []);
});
t('les épreuves de données existent', () => {
  const e1 = fs.readFileSync(path.join(D, 'supabase/epreuves/produits_s2_boutique_station.sql'), 'utf8');
  const e2 = fs.readFileSync(path.join(D, 'supabase/epreuves/produits_s2_boutique_declencheurs.sql'), 'utf8');
  for (const k of ['@station', 'nom en double', 'chevauchement', 'ré-import identique', 'service_role|anon', 'refus']) assert.ok(new RegExp(k, 'i').test(e1), 'M1 ' + k);
  for (const k of ['retrait', 'annulation', 'remplacement', 'panne', 'pg_cron', 'cas|retirées']) assert.ok(new RegExp(k, 'i').test(e2), 'M2 ' + k);
});
t('M2 : le rattachement des retours existe', () => {
  for (const f of ['supabase/retours/20261203100000_retour_produits_s2_boutique_station.sql', 'supabase/retours/20261203110000_retour_produits_s2_boutique_declencheurs.sql'])
    assert.ok(fs.existsSync(path.join(D, f)), f);
});
console.log('\n' + n + ' épreuves passées');
