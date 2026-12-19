'use strict';

// Épreuve minimale de forme de supabase/migrations/20261219130000_stock_rapprochement_articles.sql
// (STOCK-RAPPROCHEMENT-2, incrément « base », corrections de Guardian 7862045907).
// Aucune base : l'épreuve garde la forme du fichier, pas le résultat de la fonction.
// E1 a E15 : jouees sur base par Guardian (outils/stock-rapprochement2-volume-test.sql) ; ici leurs
// mutants M1 a M13 (M8, présélection par ressemblance dans le module de l'écran, n'a pas encore d'objet : l'écran vient après) sont refusés par la forme.
//
//   C1. Un article présent mais inchangé (connue_identique) prend son dernier relevé antérieur
//       ou égal à la fin du jour du lot : borne haute seule, aucune borne basse.
//   C2. La borne de fin de journée se calcule dans le fuseau du site (sites.timezone lu dans la
//       requête, filtré par p_site), jamais en fuseau de session.
//   C3. Insertion et suppression : gérant du site ou créateur avec acces_createur_autorise, même
//       clause que la lecture ; aucune politique de mise à jour.
//   C4. cree_par reçoit default auth.uid().

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const SQL = fs.readFileSync(path.join(__dirname, 'supabase/migrations/20261219130000_stock_rapprochement_articles.sql'), 'utf8');

let ok = 0;
let ko = 0;
function cas(nom, f) {
  try { f(); ok++; } catch (e) { ko++; console.error('ECHEC ' + nom + '\n  ' + String(e.message).split('\n')[0]); }
}

function lateralV(sql) {
  const i = sql.indexOf('select s.id,s.quantite_theorique,s.releve_le,s.importe_le from stock_releves s');
  assert.ok(i > 0, 'lateral v introuvable');
  return sql.slice(i, sql.indexOf(') v on true', i));
}
function politique(sql, nom) {
  const i = sql.indexOf('create policy ' + nom);
  assert.ok(i > 0, 'politique ' + nom + ' introuvable');
  return sql.slice(i, sql.indexOf(';\n', i));
}
const CLAUSE_CREATEUR = /\(select je_suis_createur\(\)\) and exists \(select 1 from sites s where s\.site_id = stock_rapprochement_articles\.site and s\.acces_createur_autorise = true\)/;

function verifier(sql) {
  const e = [];
  const v = lateralV(sql);
  if (/s\.releve_le\s*>=?/.test(v)) e.push('C1 borne basse presente');
  if (!/s\.releve_le<\(\(d\.date_releve\+1\)::timestamp at time zone coalesce\(st\.timezone,'UTC'\)\)/.test(v)) e.push('C1/C2 borne haute dans le fuseau du site absente');
  if (/::timestamptz/.test(v)) e.push('C2 fuseau de session');
  if (!/left join sites st on st\.site_id=p_site/.test(sql)) e.push('C2 sites non lu par p_site');
  for (const n of ['insert_gerant_stock_rapprochement_articles', 'delete_gerant_stock_rapprochement_articles']) {
    const p = politique(sql, n);
    if (!CLAUSE_CREATEUR.test(p)) e.push('C3 clause createur absente de ' + n);
    if (!/current_employee_role\(\)\) = 'gerant'/.test(p)) e.push('C3 role gerant absent de ' + n);
  }
  if (/create policy [a-z_]* on public\.stock_rapprochement_articles for update/.test(sql)) e.push('C3 politique de mise a jour');
  if (!/cree_par\s+uuid default auth\.uid\(\)/.test(sql)) e.push('C4 cree_par sans defaut');
  // C5 : EXECUTE de produits_norm_nom(text) pour authenticated seulement (constat de Guardian 7869134082)
  const grants = [...sql.replace(/--[^\n]*/g, "").matchAll(/grant\s+execute\s+on\s+function\s+public\.produits_norm_nom\(text\)\s+to\s+([^;]+);/gi)].map(m => m[1].trim().toLowerCase());
  if (!grants.includes("authenticated")) e.push("C5 EXECUTE de produits_norm_nom absent pour authenticated");
  if (grants.some(g => /\b(anon|public)\b/.test(g))) e.push("C5 EXECUTE de produits_norm_nom accorde a anon ou public");
  // S1/S2 et regles de la fiche (E1 a E15 sont jouees sur base par outils/stock-rapprochement2-volume-test.sql)
  const nu = sql.replace(/--[^\n]*/g, "");
  if (!/where b\.site=p_site and b\.intention='stock_theorique' and b\.statut='published'\s+order by b\.date_releve desc,b\.publie_le desc\s+limit 1/.test(nu)) e.push("K1 dernier_export : site, intention, statut ou tri (date_releve puis publie_le) alteres");
  if (!/r\.statut in \('nouvelle','connue_modifiee','connue_identique'\)/.test(nu)) e.push("K2 lignes valides : statuts alteres (rejetee jamais presente)");
  if (!/join import_row_results r on r\.batch_id=d\.id/.test(nu)) e.push("K3 presence lue ailleurs que dans le contenu exact du dernier lot");
  if (!/left join articles_exportes e on e\.nom=produits_norm_nom\(a\.article\)/.test(nu) || !/where e\.nom is not null and s\.site=p_site/.test(nu)) e.push("K3 valeur lue sans condition de presence dans le dernier lot");
  if (!/coalesce\(sa\.quantite_theorique,case when sl\.nb_presents>0 then sl\.somme end,sn\.quantite_theorique\)/.test(nu)) e.push("K4 priorite : sa, puis la liste, puis sn");
  if (!/coalesce\(sl\.nb_liens,0\)=0 and s\.site=p_site/.test(nu)) e.push("K5 repli nom possible pour un produit lie");
  if (!/case when coalesce\(nb_liens,0\)>0 then jsonb_build_object\(/.test(nu)) e.push("K6 cles nouvelles emises sans lien");
  const ordre = ["'code_barres'", "'ambigu'", "'code_barres_ventes'", "'liste_articles'", "'liste_absente'", "'nom'", "'aucun'"].map(x => nu.indexOf((x === "'aucun'" ? "else " : "then ") + x));
  if (ordre.some((x, i) => x < 0 || (i && x <= ordre[i - 1]))) e.push("K7 ordre des etats de rapprochement");
  if (!/create unique index if not exists ux_stock_rapprochement_articles_site_article\s+on public\.stock_rapprochement_articles \(site, public\.produits_norm_nom\(article\)\)/.test(nu)) e.push("K8 unicite (site, nom normalise) absente");
  if (/\b(ilike|similarity|word_similarity|levenshtein|soundex|pg_trgm)\b|\blike\s+'%|%>|<%|difference\(/i.test(nu)) e.push("S3 ressemblance de nom");
  if (/facteur/i.test(nu)) e.push("S4 facteur de conditionnement");
  return e;
}

cas('la migration respecte C1 a C4', () => { assert.deepStrictEqual(verifier(SQL), []); });

const MUTANTS = [
  ["C5 grant de produits_norm_nom retire", s => s.replace("grant execute on function public.produits_norm_nom(text) to authenticated;", "")],
  ["C5 grant de produits_norm_nom a anon", s => s.replace("to authenticated;\n\ncreate or replace function public.nexus_stock", "to authenticated, anon;\n\ncreate or replace function public.nexus_stock").replace(/(grant execute on function public\.produits_norm_nom\(text\) to authenticated)(;)/, "$1, anon$2")],
  ["C5 grant de produits_norm_nom a public", s => s.replace(/(grant execute on function public\.produits_norm_nom\(text\) to authenticated)(;)/, "$1, public$2")],
  ["M1 somme d'un ancien relevé d'un article absent", s => s.replace("where e.nom is not null and s.site=p_site", "where s.site=p_site")],
  ["M2 dernier export d'un autre site", s => s.replace("where b.site=p_site and b.intention", "where b.intention")],
  ["M3 liste prioritaire sur le code-barres", s => s.replace("coalesce(sa.quantite_theorique,case when sl.nb_presents>0 then sl.somme end,sn.quantite_theorique)", "coalesce(case when sl.nb_presents>0 then sl.somme end,sa.quantite_theorique,sn.quantite_theorique)")],
  ["M4 multiplication par le facteur", s => s.replace("sum(v.quantite_theorique) somme", "sum(v.quantite_theorique*p.facteur_conditionnement) somme")],
  ["M5 repli nom quand la liste est absente", s => s.replace("and coalesce(sl.nb_liens,0)=0 and s.site=p_site", "and s.site=p_site")],
  ["M6 cles nouvelles toujours emises", s => s.replace("case when coalesce(nb_liens,0)>0 then jsonb_build_object(", "case when true then jsonb_build_object(")],
  ["M7 ilike dans la fonction", s => s.replace("produits_norm_nom(s.article)=e.nom", "s.article ilike e.nom")],
  ["M9 unicite retiree", s => s.replace("create unique index if not exists ux_stock_rapprochement_articles_site_article", "create index if not exists ux_stock_rapprochement_articles_site_article")],
  ["M10 presence lue dans stock_releves a l'horodatage du lot (H)", s => s.replace("join import_row_results r on r.batch_id=d.id", "join stock_releves r on r.importe_le=d.id")],
  ["M11 presence lue sur le jour de relevé (J)", s => s.replace("join import_row_results r on r.batch_id=d.id", "join stock_releves r on r.releve_le::date=d.date_releve")],
  ["M12 tri du dernier lot sur publie_le seul", s => s.replace("order by b.date_releve desc,b.publie_le desc", "order by b.publie_le desc")],
  ["M13 rejetee compte comme presente", s => s.replace("r.statut in ('nouvelle','connue_modifiee','connue_identique')", "r.statut in ('nouvelle','connue_modifiee','connue_identique','rejetee')")],
  ["ordre des etats : liste_absente avant liste_articles", s => s.replace("when sl.nb_presents>0 then 'liste_articles' when sl.nb_liens>0 then 'liste_absente'", "when sl.nb_liens>0 then 'liste_absente' when sl.nb_presents>0 then 'liste_articles'")],
  ['M-C1 borne basse rajoutee (jour du lot seul)', s => s.replace("and s.releve_le<((d.date_releve+1)", "and s.releve_le>=d.date_releve::timestamp and s.releve_le<((d.date_releve+1)")],
  ['M-C2 fuseau de session', s => s.replace("((d.date_releve+1)::timestamp at time zone coalesce(st.timezone,'UTC'))", '(d.date_releve+1)::timestamptz')],
  ['M-C2 sites lu sans filtre de site', s => s.replace('left join sites st on st.site_id=p_site', 'left join sites st on true')],
  ['M-C3 insertion sans createur', s => s.replace(/(insert_gerant_stock_rapprochement_articles[\s\S]*?with check \(\(\(select current_employee_role\(\)\) = 'gerant' and site = \(select current_employee_site_id\(\)\)\))\n\s+or [^\n]+\);/, '$1);')],
  ['M-C3 suppression sans createur', s => s.replace(/(delete_gerant_stock_rapprochement_articles[\s\S]*?using \(\(\(select current_employee_role\(\)\) = 'gerant' and site = \(select current_employee_site_id\(\)\)\))\n\s+or [^\n]+\);/, '$1);')],
  ['M-C3 manager ecrivain', s => s.replace(/(insert_gerant_stock_rapprochement_articles[\s\S]*?)= 'gerant'/, "$1= 'manager'")],
  ['M-C3 politique de mise a jour ajoutee', s => s + "\ncreate policy maj on public.stock_rapprochement_articles for update to authenticated using (true);\n"],
  ['M-C4 cree_par sans defaut', s => s.replace('cree_par    uuid default auth.uid(),', 'cree_par    uuid,')],
];
MUTANTS.forEach(([nom, muter]) => {
  cas('mutant refuse : ' + nom, () => {
    const m = muter(SQL);
    assert.notStrictEqual(m, SQL, 'le mutant ne change rien : ancre perdue');
    assert.ok(verifier(m).length > 0, 'le mutant passe');
  });
});

console.log(ok + '/' + (ok + ko) + ' controles passent.');
process.exit(ko ? 1 : 0);
