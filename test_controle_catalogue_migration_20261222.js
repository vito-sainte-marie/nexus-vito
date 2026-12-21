'use strict';
// CONTROLE-CATALOGUE, lot 1, CC-1 : épreuve STATIQUE de la migration 20261222120000, de son retour, du contrat et des scripts de Test, sans base.
// Ce que cette épreuve NE prouve PAS : l'application sur une base, les noms réels des contraintes, les ACL, l'EXECUTE des fonctions des politiques, la présence de pg_cron,
// le comportement réel de unique_violation sous RLS, l'ordre des événements d'une même transaction, la durée de pose : tout cela est la mesure de Guardian
// (outils/controle-catalogue-catalogue-avant.sql puis outils/controle-catalogue-rls-test.sql, non joués ici). Règle 12.10 : chaque règle a son épreuve et ses mutants.
// Sites, comptes et produits : fictifs.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const F = { mig: 'supabase/migrations/20261222120000_controle_catalogue_base.sql', ret: 'supabase/retours/20261222120000_retour_controle_catalogue_base.sql', qual: 'docs/deploiement/qualification-ordre-migration-code.json', sql: 'outils/controle-catalogue-rls-test.sql', avant: 'outils/controle-catalogue-catalogue-avant.sql', doc: 'docs/conception/controle-catalogue-cc1-contrat.md' };
const SRC = {}; for (const k of Object.keys(F)) SRC[k] = lire(F[k]);
let n = 0, echecs = 0;
const ok = (c, m) => { if (c) { n++; console.log('  ok  ' + m); } else { echecs++; console.error('  ECHEC ' + m); } };
const nu = s => s.replace(/--[^\n]*/g, '');
const blobGit = s => crypto.createHash('sha1').update('blob ' + Buffer.byteLength(s) + '\0').update(s).digest('hex');
const TABLES = ['catalogue_observations', 'catalogue_anomalies', 'catalogue_anomalie_evenements'];
const RPC = { controle_catalogue_signaler: 'text, uuid, text, text, text, text, text, text, text', controle_catalogue_changer_statut: 'text, uuid, text, text', controle_catalogue_lister: 'text, text, text', controle_catalogue_tournee: 'text, uuid' };
// Clés d'article : valides et refusées (le motif est extrait du SQL).
const CLES = [['gtin14:00012345678905', true], ['code:ESSAI-1', true], ['nom:ESSAI produit', true], ['nom:' + 'a'.repeat(110), true], ['ESSAI-1', false], ['ean:0001', false], ['nom:', false], ['nom:' + 'a'.repeat(111), false], ['gtin14', false]];
// Matrice des droits attendue : niveau × rôle de FICHE (D5 et D6). Le renfort n'est PAS un rôle de fiche : c'est le poste du jour (voir POSTES).
const DROITS = { bureau: { renfort: 0, manager: 1, gerant: 1, caissier: 0, pompiste: 0, vacataire: 0 }, gerant: { renfort: 0, manager: 0, gerant: 1, caissier: 0, pompiste: 0, vacataire: 0 } };
// Niveau signaler : bureau OU poste du jour = renfort ; la fiche seule ne donne rien de plus que le bureau.
const FICHES = ['renfort', 'caissier', 'pompiste', 'vacataire', 'manager', 'gerant'], POSTES = [null, 'renfort', 'pompiste', 'caissiere', 'manager', 'polyvalent'];

function epreuve(src) {
  const f = [], mig = nu(src.mig), ret = nu(src.ret), sqn = nu(src.sql);
  // Tables : trois, créées une fois, aucune colonne de quantité.
  for (const t of TABLES) if (!new RegExp('create table if not exists public\\.' + t + ' \\(').test(mig)) f.push('table absente : ' + t);
  for (const t of TABLES) {
    const m = new RegExp('create table if not exists public\\.' + t + ' \\(([\\s\\S]*?)\\n\\);').exec(mig);
    if (m && /\b\w*(quant|qte|stock|nombre|compt|montant|prix)\w*\s+(int|integer|numeric|bigint|smallint|real|double|decimal)/i.test(m[1])) f.push('colonne de quantité dans ' + t);
    if (m && /\b(quantite|qte|quantity|stock)\w*\s/i.test(m[1])) f.push('colonne de quantité nommée dans ' + t);
  }
  // Pas de colonne générée, pas de now() sur les événements, pas d'upsert.
  if (/generated always/i.test(mig)) f.push('colonne générée (piège 42P17)');
  if (/on conflict/i.test(mig)) f.push('on conflict : sans politique select pour le rôle, l\'upsert échoue sous RLS ; insert simple et unique_violation attendus');
  if (!/cree_le\s+timestamptz not null default clock_timestamp\(\)/.test(mig)) f.push('événements : cree_le doit valoir clock_timestamp() (ordre dans une même transaction)');
  // Types, cas, statuts : contraintes nommées, ouvertes à l'ajout.
  if (!/constraint catalogue_anomalies_type_chk check \(type in \('B', 'C', 'D', 'E'\)\)/.test(mig)) f.push('types d\'anomalie du lot 1 : B, C, D, E (contrainte nommée catalogue_anomalies_type_chk)');
  if (!/constraint catalogue_evenements_statut_chk check \(statut in \('detecte', 'proposition_a_examiner', 'correction_approuvee', 'correction_declaree_appliquee'\)\)/.test(mig)) f.push('statuts du lot 1 (contrainte nommée catalogue_evenements_statut_chk)');
  if (!/constraint catalogue_observations_cas_chk check \(cas in \('A', 'B', 'C', 'D', 'E'\)\)/.test(mig)) f.push('cas A à E des observations');
  if (/'F'|'G'|verifiee_par_import|doublon/i.test(mig)) f.push('F, G, « vérifiée par import » ou doublon codés au lot 1');
  // Clé d'article : motif dans les tables et dans la RPC, rejoué en JavaScript.
  const motifs = [...mig.matchAll(/\^\(gtin14\|code\|nom\):\.\{1,110\}\$/g)].length;
  if (motifs < 3) f.push('motif de clé d\'article : attendu dans les deux tables et la RPC, ' + motifs);
  const mk = /cle_article ~ '(\^[^']+)'/.exec(mig);
  if (!mk) f.push('CHECK de clé absent'); else for (const [c, att] of CLES) { if (new RegExp(mk[1]).test(c) !== att) f.push('clé « ' + c.slice(0, 20) + ' » : ' + !att + ' au lieu de ' + att); }
  // Index uniques de dédoublonnage.
  const idx = [...mig.matchAll(/create unique index if not exists (\w+) on public\.(\w+) \(([^)]*)\)/g)].map(m => m[2] + ':' + m[3].replace(/\s+/g, ' ').trim());
  for (const att of ['catalogue_observations:site, tournee_id, cle_article', 'catalogue_anomalies:site, type, cle_article', 'catalogue_anomalie_evenements:anomalie_id, statut']) if (!idx.includes(att)) f.push('index unique absent : ' + att);
  if (!/constraint catalogue_evenements_anomalie_fk foreign key \(anomalie_id, site\) references public\.catalogue_anomalies \(id, site\) on delete cascade/.test(mig)) f.push('événement : clé étrangère composite (anomalie, site)');
  // Catégorie proposée : cas B ou C seulement, distincte de celle de l'import.
  if (!/categorie_proposee is null or \(char_length\(categorie_proposee\) between 1 and 80 and type in \('B', 'C'\) and categorie_proposee is distinct from categorie_import\)/.test(mig)) f.push('catégorie proposée : B ou C seulement et distincte de la catégorie de l\'import');
  // Fonction de droit : matrice exécutée sur les tableaux extraits du SQL.
  const droit = /create or replace function public\.catalogue_droit\(p_site text, p_niveau text\)([\s\S]*?)\$fn\$;/.exec(mig);
  if (!droit) f.push('catalogue_droit absente');
  else {
    const body = droit[1];
    const sg = /when p_niveau = 'signaler' then \(select current_employee_role\(\)\) = any \(array\[([^\]]*)\]\)\s+or \(select dates_courtes_poste_du_jour\(\)\) is not distinct from '(\w+)'/.exec(body);
    if (!sg) f.push('droit signaler : bureau OU poste du jour (dates_courtes_poste_du_jour() is not distinct from) absent');
    else {
      const rolesSig = sg[1].split(',').map(x => x.trim().replace(/'/g, ''));
      for (const fi of FICHES) for (const po of POSTES) {
        const obtenu = rolesSig.includes(fi) || po === sg[2], attendu = fi === 'manager' || fi === 'gerant' || po === 'renfort';
        if (obtenu !== attendu) f.push('signaler : fiche ' + fi + ', poste du jour ' + po + ' : ' + obtenu + ' au lieu de ' + attendu);
      }
    }
    if (/current_employee_role\(\)\)\s*=\s*'renfort'|array\[[^\]]*'renfort'/.test(body)) f.push('droit : le rôle de fiche renfort ne donne aucun droit');
    if (/from shifts|join shifts|public\.shifts/i.test(body)) f.push('droit : le poste du jour se lit par dates_courtes_poste_du_jour(), jamais recopié');
    for (const [niv, att] of Object.entries(DROITS)) {
      const m = new RegExp("when '" + niv + "'\\s+then array\\[([^\\]]*)\\]").exec(body);
      if (!m) { f.push('niveau absent : ' + niv); continue; }
      const roles = m[1].split(',').map(x => x.trim().replace(/'/g, ''));
      for (const [r, v] of Object.entries(att)) if (roles.includes(r) !== !!v) f.push('niveau ' + niv + ', rôle ' + r + ' : ' + roles.includes(r) + ' au lieu de ' + !!v);
    }
    if (!/else array\[\]::text\[\]/.test(body)) f.push('niveau inconnu : aucun rôle');
    if (!/p_site is null then false/.test(body) || !/p_site is distinct from \(select current_employee_site_id\(\)\) then false/.test(body)) f.push('droit : site absent ou autre site doit être faux (is distinct from)');
    if (!/je_suis_createur\(\)\) and exists \(select 1 from sites s where s\.site_id = p_site and s\.acces_createur_autorise = true\) then true/.test(body)) f.push('droit : créateur seulement sur un site qui l\'autorise');
    if (body.indexOf('p_site is distinct from (select current_employee_site_id()) then false') > body.indexOf("when p_niveau = 'signaler'") || body.indexOf('p_site is distinct from') < 0) f.push('droit : le site est comparé AVANT le poste du jour');
    if (!/security invoker/.test(body) || !/set search_path = public, pg_temp/.test(body) || /security definer/.test(body)) f.push('catalogue_droit : SECURITY INVOKER et search_path fixé');
  }
  // Fonctions : toutes INVOKER, search_path fixé, aucune SECURITY DEFINER, six fonctions.
  const fns = [...mig.matchAll(/create or replace function public\.(\w+)\(/g)].map(m => m[1]);
  if (fns.length !== 6) f.push('six fonctions attendues, ' + fns.length);
  if (/security definer|row_security/i.test(mig.replace(/'[^']*SECURITY DEFINER[^']*'/g, ''))) f.push('SECURITY DEFINER ou row_security');
  if ((mig.match(/security invoker/g) || []).length !== 6) f.push('security invoker attendu sur chacune des six fonctions');
  if ((mig.match(/set search_path = public, pg_temp/g) || []).length !== 6) f.push('search_path fixé attendu sur chacune des six fonctions');
  // Droits : revoke avant grant ; anon et public fermés ; EXECUTE ciblé.
  const iGrant = mig.search(/\bgrant select on/);
  for (const t of TABLES) for (const r of ['public', 'anon', 'authenticated']) { const i = mig.indexOf('revoke all on public.' + t + ' from ' + r + ';'); if (i < 0 || i > iGrant) f.push('revoke all ' + t + ' from ' + r + ' avant tout grant'); }
  for (const t of TABLES) if (!new RegExp('grant select on public\\.' + t + ' to authenticated;').test(mig)) f.push('grant select absent : ' + t);
  const gi = [...mig.matchAll(/grant insert \(([^)]*)\) on public\.(\w+) to (\w+);/g)].map(m => m[2] + ':' + m[1].replace(/\s+/g, ' ') + '>' + m[3]).sort().join('|');
  const att = ['catalogue_anomalie_evenements:site, anomalie_id, statut, employee_id, note>authenticated', 'catalogue_anomalies:site, type, cle_article, code_lu, designation, categorie_import, categorie_proposee, motif, cree_par>authenticated', 'catalogue_observations:site, tournee_id, employee_id, cle_article, code_lu, designation, categorie_import, cas>authenticated'].sort().join('|');
  if (gi !== att) f.push('grants d\'insertion par colonnes : ' + gi);
  if (/grant (all|update|delete|truncate|references|trigger)|to anon|to public\b/i.test(mig.replace(/revoke all[^;]*;/g, '').replace(/grant execute on function[^;]*;/g, ''))) f.push('grant interdit ou droit pour anon ou public');
  for (const [fn, sig] of Object.entries(RPC)) {
    for (const r of ['public', 'anon', 'authenticated']) if (!mig.includes('revoke all on function public.' + fn + '(' + sig + ') from ' + r + ';')) f.push('revoke ' + fn + ' from ' + r);
    if (!mig.includes('grant execute on function public.' + fn + '(' + sig + ') to authenticated;')) f.push('grant execute ' + fn);
  }
  if (!mig.includes('grant execute on function public.catalogue_droit(text, text) to authenticated;')) f.push('grant execute catalogue_droit (les politiques l\'appellent)');
  if (/grant execute on function public\.catalogue_evenement_ordre/.test(mig)) f.push('le déclencheur d\'ordre n\'a pas à être exécutable');
  // Politiques : lecture et insertion seulement, aucune update, delete ni all.
  const pol = [...mig.matchAll(/create policy (\w+) on public\.(\w+) for (\w+) to (\w+)/g)].map(m => m[2] + ':' + m[3]).sort().join();
  if (pol !== TABLES.flatMap(t => [t + ':insert', t + ':select']).sort().join()) f.push('politiques : ' + pol);
  if (/for (update|delete|all)\b/i.test(mig)) f.push('politique update, delete ou all');
  for (const t of TABLES) if (!new RegExp('alter table public\\.' + t + ' enable row level security').test(mig)) f.push('RLS non activée : ' + t);
  const pEv = /create policy insert_catalogue_evenements[\s\S]*?;\n/.exec(mig);
  if (!pEv || !/employee_id = \(select auth\.uid\(\)\)/.test(pEv[0]) || !/statut = 'detecte' and \(select public\.catalogue_droit\(site, 'signaler'\)\)/.test(pEv[0])
      || !/statut = 'proposition_a_examiner' and \(select public\.catalogue_droit\(site, 'signaler'\)\)/.test(pEv[0]) || !/statut in \('correction_approuvee', 'correction_declaree_appliquee'\) and \(select public\.catalogue_droit\(site, 'gerant'\)\)/.test(pEv[0])) f.push('politique des événements : approuvée et déclarée appliquée exigent le niveau gérant, signé par soi');
  const pObs = /create policy insert_catalogue_observations[\s\S]*?;\n/.exec(mig);
  if (!pObs || !/employee_id = \(select auth\.uid\(\)\)/.test(pObs[0]) || !/catalogue_droit\(site, 'signaler'\)/.test(pObs[0])) f.push('insertion des observations : pour soi, niveau signaler');
  const pSelObs = /create policy select_catalogue_observations[\s\S]*?;\n/.exec(mig);
  if (!pSelObs || !/catalogue_droit\(site, 'bureau'\)/.test(pSelObs[0]) || !/employee_id = \(select auth\.uid\(\)\) and \(select public\.catalogue_droit\(site, 'signaler'\)\)/.test(pSelObs[0])) f.push('lecture des observations : bureau, ou les siennes pour le renfort');
  const pAno = /create policy insert_catalogue_anomalies[\s\S]*?;\n/.exec(mig);
  if (!pAno || !/cree_par = \(select auth\.uid\(\)\)/.test(pAno[0])) f.push('insertion des anomalies : signée par soi');
  // Garde multisite et déclencheur d'ordre.
  for (const t of TABLES) if (!new RegExp('create trigger zz_nexus_site_garde before insert on public\\.' + t + '\\s+for each row execute function public\\.nexus_garde_site_ligne\\(\'site\'\\)').test(mig)) f.push('garde multisite absente : ' + t);
  const ordre = /create or replace function public\.catalogue_evenement_ordre\(\)([\s\S]*?)\$fn\$;/.exec(mig);
  if (!ordre || !/new\.statut = 'correction_declaree_appliquee'[\s\S]*?e\.statut = 'correction_approuvee'/.test(ordre[1]) || !/new\.statut = 'proposition_a_examiner'[\s\S]*?e\.statut = 'detecte'/.test(ordre[1]) || !/errcode = 'P0001'/.test(ordre[1])) f.push('déclencheur d\'ordre : déclarée appliquée après approuvée, proposition après détecté');
  if (!/create trigger catalogue_evenement_ordre\s+before insert on public\.catalogue_anomalie_evenements/.test(mig)) f.push('déclencheur d\'ordre non posé');
  // RPC : droits, validations, dédoublonnage, écriture limitée.
  const corps = nom => { const m = new RegExp('create or replace function public\\.' + nom + '\\(([\\s\\S]*?)\\n\\$fn\\$;').exec(mig); return m ? m[1] : ''; };
  const sig = corps('controle_catalogue_signaler'), chs = corps('controle_catalogue_changer_statut'), lis = corps('controle_catalogue_lister'), tou = corps('controle_catalogue_tournee');
  if (!sig || !chs || !lis || !tou) f.push('une RPC manque');
  for (const [nom, c] of [['signaler', sig], ['changer_statut', chs], ['lister', lis], ['tournee', tou]]) {
    if (!/auth\.uid\(\) is null then\s+raise exception 'non_authentifie/.test(c)) f.push(nom + ' : non_authentifie');
    if (!/droit_refuse/.test(c)) f.push(nom + ' : droit_refuse');
  }
  if (!/catalogue_droit\(p_site, 'signaler'\)/.test(sig) || !/catalogue_droit\(p_site, 'bureau'\)/.test(lis) || !/catalogue_droit\(p_site, 'signaler'\)/.test(tou)) f.push('niveaux de droit des RPC de signalement, de liste et de tournée');
  if (!/catalogue_droit\(p_site, case when p_statut = 'proposition_a_examiner' then 'bureau' else 'gerant' end\)/.test(chs)) f.push('changer_statut : approuver et déclarer appliquée = niveau gérant, contrôlé côté serveur');
  if (!/p_statut not in \('proposition_a_examiner', 'correction_approuvee', 'correction_declaree_appliquee'\)/.test(chs)) f.push('changer_statut : detecte ne se pose pas depuis le client');
  if (!/valeur_invalide/.test(sig) || !/p_cas not in \('A', 'B', 'C', 'D', 'E'\)/.test(sig) || !/p_cas not in \('B', 'C'\)/.test(sig) || !/p_categorie_proposee is not distinct from p_categorie_import/.test(sig)) f.push('signaler : validations (cas, proposition B ou C, différente de l\'import)');
  if ((sig.match(/exception when unique_violation then/g) || []).length !== 2) f.push('signaler : deux blocs unique_violation (observation, anomalie)');
  if (sig.indexOf('insert into catalogue_observations') < 0 || sig.indexOf('insert into catalogue_observations') > sig.indexOf('insert into catalogue_anomalies ')) f.push('signaler : l\'observation précède l\'anomalie');
  if (!/if p_cas <> 'A' then/.test(sig) || !/if v_obs_neuve then\s+begin\s+insert into catalogue_anomalies/.test(sig)) f.push('signaler : le cas A n\'ouvre pas d\'anomalie ; l\'anomalie n\'est tentée qu\'à la première observation de la tournée');
  if (!/values \(p_site, v_ano, 'detecte'\)/.test(sig) || !/p_categorie_proposee is not null then\s+insert into catalogue_anomalie_evenements \(site, anomalie_id, statut\) values \(p_site, v_ano, 'proposition_a_examiner'\)/.test(sig)) f.push('signaler : événements detecte puis proposition');
  if (!/'deja_dans_tournee', not v_obs_neuve/.test(sig) || !/'deja_signalee', \(v_ano is not null and not v_ano_neuve\)/.test(sig)) f.push('signaler : retour deja_dans_tournee et deja_signalee');
  if (!/'deja', v_deja/.test(chs) || !/unique_violation/.test(chs) || !/introuvable/.test(chs)) f.push('changer_statut : idempotence et introuvable');
  if (!/order by e\.cree_le desc, e\.id desc limit 1/.test(lis) || !/limit 500/.test(lis) || !/'tronque'/.test(lis)) f.push('lister : statut courant = dernier événement, 500 au plus');
  // Aucune écriture hors des trois tables, aucune autre table nommée.
  const cibles = [...mig.matchAll(/\b(insert into|update|delete from)\s+(?:only\s+)?(public\.)?(\w+)/gi)].map(m => m[3]);
  for (const c of cibles) if (!TABLES.includes(c)) f.push('écriture dans une table étrangère au contrôle catalogue : ' + c);
  if (/\bupdate\s+(public\.)?\w+\s+set\b/i.test(mig)) f.push('update : le lot est en ajout seul');
  if (/products|controles_stock|dates_courtes|inventaire_alertes|nexus_risk_signals|stock_releves|stock_rapprochement/i.test(mig.replace(/dates_courtes_poste_du_jour\(\)/g, ''))) f.push('table étrangère nommée dans le code SQL (products, controles_stock, Dates courtes, alertes, risques, stock)');
  if (/\b(decenium)\b.*\b(update|insert)\b/i.test(mig)) f.push('écriture vers Decenium');
  // Vocabulaire : jamais « corrigé dans Decenium » ; catégories distinctes.
  if (/corrig(é|e|ee|ée)s?\s+dans\s+decenium|corrected in decenium|decenium a ete corrige|decenium a été corrigé/i.test(src.mig + src.doc)) f.push('libellé « corrigé dans Decenium »');
  if (!/categorie_import/.test(mig) || !/categorie_proposee/.test(mig)) f.push('catégorie de l\'import et catégorie proposée : deux colonnes');
  // Purge pg_cron : idempotente, 90 jours sur les deux tables, échoue sans pg_cron.
  const iUn = mig.indexOf('cron.unschedule'), iSc = mig.indexOf('cron.schedule');
  if (iUn < 0 || iSc < 0 || iUn > iSc || !/jobname = 'nexus_purge_controle_catalogue'/.test(mig) || !/cron\.schedule\('nexus_purge_controle_catalogue'/.test(mig)) f.push('tâche pg_cron non idempotente (unschedule puis schedule, même nom)');
  if (!/delete from public\.catalogue_observations where vu_le < now\(\) - interval '90 days'/.test(mig) || !/delete from public\.catalogue_anomalies a where a\.cree_le < now\(\) - interval '90 days' and not exists \(select 1 from public\.catalogue_anomalie_evenements e where e\.anomalie_id = a\.id and e\.cree_le >= now\(\) - interval '90 days'\)/.test(mig)) f.push('purge à 90 jours des observations et des anomalies sans événement récent');
  if (!/pg_cron absent/.test(mig) || !/not exists \(select 1 from pg_extension where extname = 'pg_cron'\)/.test(mig)) f.push('sans pg_cron la migration doit échouer');
  // Contrôle final : anon, authenticated, politiques, droits de table, purge.
  const ctrl = /do \$ctrl\$([\s\S]*?)\$ctrl\$/.exec(mig);
  if (!ctrl || !/has_function_privilege\('anon'/.test(ctrl[1]) || !/not has_function_privilege\('authenticated'/.test(ctrl[1]) || !/cmd in \('UPDATE', 'DELETE', 'ALL'\)/.test(ctrl[1]) || !/has_table_privilege\('anon'/.test(ctrl[1]) || !/nexus_purge_controle_catalogue/.test(ctrl[1]) || !/prosecdef/.test(ctrl[1])) f.push('contrôle de fin de migration incomplet');
  if (!/to_regprocedure\('public\.dates_courtes_poste_du_jour\(\)'\) is null then\s+raise exception/.test(mig) || !/has_function_privilege\('authenticated', 'public\.dates_courtes_poste_du_jour\(\)', 'execute'\)/.test(mig)) f.push('contrôle final : dates_courtes_poste_du_jour() présente et exécutable');
  if (!/^begin;/m.test(mig) || !/^commit;/m.test(mig) || !/set local lock_timeout = '3s'/.test(mig)) f.push('transaction ou lock_timeout');
  // Retour arrière.
  if (!src.ret) f.push('retour arrière absent');
  else {
    const g = ret.indexOf('RETOUR REFUSE'), u = ret.indexOf('cron.unschedule'), d = ret.indexOf('drop table if exists public.catalogue_anomalie_evenements'), d2 = ret.indexOf('drop table if exists public.catalogue_anomalies'), d3 = ret.indexOf('drop table if exists public.catalogue_observations');
    if (g < 0 || u < 0 || d < 0 || d2 < 0 || d3 < 0 || !(g < u && u < d && d < d2)) f.push('retour : garde, tâche, puis événements avant anomalies');
    if (!/nexus\.confirmer_perte_controle_catalogue/.test(ret) || !/exists \(select 1 from public\.catalogue_observations\)/.test(ret) || !/exists \(select 1 from public\.catalogue_anomalies\)/.test(ret) || !/exists \(select 1 from public\.catalogue_anomalie_evenements\)/.test(ret)) f.push('retour : refus si l\'une des tables a des lignes, confirmation explicite');
    for (const [fn, sg] of Object.entries(RPC)) if (!ret.includes('drop function if exists public.' + fn + '(' + sg + ');')) f.push('retour : ' + fn + ' non retirée');
    if (!/drop function if exists public\.catalogue_droit\(text, text\)/.test(ret) || !/drop function if exists public\.catalogue_evenement_ordre\(\)/.test(ret)) f.push('retour : fonctions de droit et d\'ordre');
    if (/\bdelete from\b|\btruncate\b/.test(ret)) f.push('retour : suppression de lignes par delete ou truncate');
  }
  // Script d'épreuves de Test : transaction annulée, cas demandés, aucun cas muet, comptes non filtrés par compte_test.
  const sq = src.sql;
  if (!/^begin;/m.test(sq) || !/rollback;\s*$/.test(sq) || /\bcommit\s*;/i.test(sqn)) f.push('script : une transaction annulée');
  for (const c of ['2b deja dans la tournee', '2c une seule observation par produit et tournee', '2d une seule anomalie par produit et type', '3a meme produit, autre tournee', '4c A : aucune anomalie en table', '7a ', '7d anon refuse', '8a manager : approuver refuse', '8b manager : declarer appliquee refuse', '8f gerant : approuver accepte', '8g gerant : declarer appliquee accepte', '9a manager : insertion directe', '9b gerant : declaration directe sans approbation', '9g observation directe : colonne de quantite inexistante', '9h update refuse', '9i delete refuse', '9k truncate refuse', '0b fiche', '0c ', '0d pompiste du jour', '0e caissiere du jour', '0f fiche', '0i renfort du jour : site etranger', '11b refuse : zero anomalie', '11e gerant d un autre site', '11g anon', '13 aucune ecriture dans', '14 aucune colonne de quantite', 'aucune fonction SECURITY DEFINER', 'tache de purge a 90 jours']) if (!sq.includes(c)) f.push('script : cas absent « ' + c + ' »');
  if (/NON TESTE/.test(sq) || /\breturn;/.test(sqn.split('do $cas$')[1] || '') || /is not null then perform/.test(sqn)) f.push('script : un cas peut sortir muet');
  if (!/raise exception 'ECHEC PREALABLE : aucun site/.test(sqn) || !/raise exception 'ECHEC PREALABLE : un seul site/.test(sqn)) f.push('script : exception préalable absente');
  if (/compte_test/i.test(sqn)) f.push('script : aucun filtre compte_test (les caissiers de Test sont des comptes de test)');
  if (!/e\.role = 'gerant' and coalesce\(e\.est_createur, false\) = false and e\.actif = true/.test(sqn) || !/m\.role = 'manager' and coalesce\(m\.est_createur, false\) = false and m\.actif = true/.test(sqn) || !/c\.role in \('caissier', 'pompiste', 'vacataire'\) and c\.actif = true and c\.site_id = e\.site_id/.test(sqn)) f.push('script : site choisi (gérant actif non créateur, manager actif non créateur, compte à rôle refusé)');
  if (/insert into (public\.)?(employees|sites)\b/i.test(sqn) || !sq.includes('nom:ESSAI-CC1')) f.push('script : compte ou site créé, ou marqueur absent');
  if (/insert into res values \('0c/.test(sqn)) f.push('script : le cas 0c ne sort jamais en ECART faute de compte');
  if (/where false/i.test(sqn)) f.push('script : aucune condition neutralisée');
  if (!/execute \(preexistante\) /.test(sqn) || !/dette preexistante/.test(sqn) || !/'public\.dates_courtes_poste_du_jour\(\)'\]\) f;/.test(sqn) || !/not has_function_privilege\('anon', f, 'execute'\), f\n\s+from unnest\(array\['public\.catalogue_droit/.test(sqn)) f.push('script : anon refusé sur les fonctions du lot et du poste du jour ; les trois préexistantes limitées à authenticated avec la dette nommée');
  if (!/insert into public\.shifts \(employee_id, site, site_id, role, statut, heure_debut\)/.test(sqn) || !/pg_temp\.prend\(c\.refuse, c\.site, 'renfort'\)/.test(sqn) || !/pg_temp\.prend\(c\.refuse, c\.site, 'pompiste'\)/.test(sqn) || !/pg_temp\.ferme\(c\.renfort\)/.test(sqn)) f.push('script : services du jour créés dans la transaction annulée (renfort du jour accepté, pompiste du jour et fiche renfort sans service refusés)');
  if (/nonjoue\('0c fiche renfort sans service : refuse', 'aucun compte de fiche renfort/.test(sq) === false) f.push('script : l\'absence de compte de fiche renfort sort en NON JOUE avec sa raison (jamais un ECART : un cas impossible à jouer n\'est pas un écart)');
  if (!/nonjoue\(/.test(sq) || !/'NON JOUE'/.test(sq)) f.push('script : un cas non joué doit se dire NON JOUE');
  if (!/avant/.test(sqn) || !/relname in \('products', 'controles_stock', 'inventaire_alertes', 'nexus_risk_signals'\) or c\.relname like 'dates\\_courtes\\_%'/.test(sqn)) f.push('script : instantané des tables à ne jamais écrire');
  if (!/outils\/controle-catalogue-rls-test\.sql|non jou/i.test(src.avant + sq) || !/select proname, prosecdef/.test(src.avant) || !/dates_courtes_poste_du_jour/.test(src.avant) || !/ABSENTE/.test(src.avant)) f.push('contrôle de catalogue « avant » absent ou incomplet');
  // Contrat : signatures, erreurs, droits.
  for (const [fn] of Object.entries(RPC)) if (!src.doc.includes('`' + fn + '(')) f.push('contrat : ' + fn);
  for (const p of ['p_site', 'p_tournee', 'p_cas', 'p_cle_article', 'p_code_lu', 'p_designation', 'p_categorie_import', 'p_categorie_proposee', 'p_motif', 'p_anomalie', 'p_statut', 'p_note']) if (!src.doc.includes(p)) f.push('contrat : paramètre ' + p);
  if (!/dates_courtes_poste_du_jour/.test(src.doc) || !/renfort du jour/.test(src.doc) || !/jamais par ressemblance de nom/.test(src.doc)) f.push('contrat : droit signaler = poste du jour ; source de la catégorie proposée');
  for (const e of ['non_authentifie', 'droit_refuse', 'valeur_invalide', 'introuvable', 'transition_refusee', 'deja_dans_tournee', 'deja_signalee']) if (!src.doc.includes(e)) f.push('contrat : ' + e);
  // Qualification : entrée présente, blob de trace = blob du fichier ; la mesure de Guardian est inscrite dans ses termes.
  let q; try { q = JSON.parse(src.qual).migrations['20261222120000']; } catch (e) { q = null; }
  if (!q) f.push('entrée de qualification absente');
  else {
    if (q.procedure !== F.ret || q.etat !== 'atomique_ou_procedure_speciale') f.push('procedure ou etat');
    if (!String(q.trace || '').includes(blobGit(src.mig))) f.push('blob périmé dans la qualification (' + blobGit(src.mig) + ')');
    if (Object.keys(q.mesure || {}).length === 0 || !/7924723480/.test(String(q.valide_par || ''))) f.push('mesure ou valide_par absents : la mesure de Guardian sur Test (7924723480) n\'est pas inscrite');
    if (q.mesure && q.mesure.blob_migration !== blobGit(src.mig)) f.push('la mesure porte un autre blob que le fichier de migration');
  }
  return f;
}
const rep = (s, a, b) => { if (!s.includes(a)) throw new Error('ancre absente : ' + a.slice(0, 50)); return s.split(a).join(b); };
const M = 'mig';
const MUTANTS = [
  ['colonne de quantité ajoutée', M, s => rep(s, "  cas              text not null constraint catalogue_observations_cas_chk", "  quantite         integer,\n  cas              text not null constraint catalogue_observations_cas_chk")],
  ['colonne générée', M, s => rep(s, "  vu_le            timestamptz not null default now()", "  vu_le            timestamptz not null default now(),\n  tranche bigint generated always as (extract(epoch from vu_le)::bigint) stored")],
  ['on conflict do nothing', M, s => rep(s, "returning id into v_obs;", "on conflict do nothing returning id into v_obs;")],
  ['événements : now() au lieu de clock_timestamp()', M, s => rep(s, "cree_le     timestamptz not null default clock_timestamp()", "cree_le     timestamptz not null default now()")],
  ['type F codé au lot 1', M, s => rep(s, "check (type in ('B', 'C', 'D', 'E'))", "check (type in ('B', 'C', 'D', 'E', 'F'))")],
  ['type D retiré', M, s => rep(s, "check (type in ('B', 'C', 'D', 'E'))", "check (type in ('B', 'C', 'E'))")],
  ['statut « vérifiée par import » codé', M, s => rep(s, "'proposition_a_examiner', 'correction_approuvee', 'correction_declaree_appliquee'))", "'proposition_a_examiner', 'correction_approuvee', 'correction_declaree_appliquee', 'verifiee_par_import'))")],
  ['statut proposition retiré', M, s => rep(s, "'detecte', 'proposition_a_examiner', 'correction_approuvee', 'correction_declaree_appliquee'))", "'detecte', 'correction_approuvee', 'correction_declaree_appliquee'))")],
  ['cas inconnu admis (F) dans les observations', M, s => rep(s, "cas in ('A', 'B', 'C', 'D', 'E')", "cas in ('A', 'B', 'C', 'D', 'E', 'F')")],
  ['clé d\'article sans ancre dans la table', M, s => rep(s, "constraint catalogue_observations_cle_chk check (cle_article ~ '^(gtin14|code|nom):.{1,110}$')", "constraint catalogue_observations_cle_chk check (cle_article ~ '(gtin14|code|nom):.{1,110}')")],
  ['clé d\'article libre dans la RPC', M, s => rep(s, "p_cle_article !~ '^(gtin14|code|nom):.{1,110}$'", "p_cle_article !~ '.*'")],
  ['clé d\'article de 300 caractères', M, s => s.split('{1,110}$').join('{1,300}$')],
  ['dédoublonnage des observations sans tournée', M, s => rep(s, 'on public.catalogue_observations (site, tournee_id, cle_article)', 'on public.catalogue_observations (site, cle_article)')],
  ['dédoublonnage des observations sans clé', M, s => rep(s, 'on public.catalogue_observations (site, tournee_id, cle_article)', 'on public.catalogue_observations (site, tournee_id)')],
  ['anomalie unique sans type', M, s => rep(s, 'on public.catalogue_anomalies (site, type, cle_article)', 'on public.catalogue_anomalies (site, cle_article)')],
  ['anomalie unique sans site', M, s => rep(s, 'on public.catalogue_anomalies (site, type, cle_article)', 'on public.catalogue_anomalies (type, cle_article)')],
  ['statut posable plusieurs fois', M, s => rep(s, 'on public.catalogue_anomalie_evenements (anomalie_id, statut)', 'on public.catalogue_anomalie_evenements (anomalie_id, cree_le)')],
  ['événement sans clé étrangère composite', M, s => rep(s, 'foreign key (anomalie_id, site) references public.catalogue_anomalies (id, site)', 'foreign key (anomalie_id) references public.catalogue_anomalies (id)')],
  ['proposition admise pour un cas D', M, s => rep(s, "and type in ('B', 'C') and categorie_proposee", "and categorie_proposee")],
  ['proposition égale à la catégorie de l\'import admise', M, s => rep(s, " and categorie_proposee is distinct from categorie_import)", ")")],
  ['manager au niveau gérant', M, s => rep(s, "when 'gerant'   then array['gerant']", "when 'gerant'   then array['manager', 'gerant']")],
  ['signaler : fiche renfort donne le droit', M, s => rep(s, "then (select current_employee_role()) = any (array['manager', 'gerant'])", "then (select current_employee_role()) = any (array['renfort', 'manager', 'gerant'])")],
  ['signaler : fiche caissier donne le droit', M, s => rep(s, "then (select current_employee_role()) = any (array['manager', 'gerant'])", "then (select current_employee_role()) = any (array['caissier', 'manager', 'gerant'])")],
  ['signaler : fiche pompiste donne le droit', M, s => rep(s, "then (select current_employee_role()) = any (array['manager', 'gerant'])", "then (select current_employee_role()) = any (array['pompiste', 'manager', 'gerant'])")],
  ['signaler : poste du jour retiré (fiche seule)', M, s => rep(s, "\n                                      or (select dates_courtes_poste_du_jour()) is not distinct from 'renfort'", '')],
  ['signaler : poste du jour recopié au lieu d\'être appelé', M, s => rep(s, '(select dates_courtes_poste_du_jour())', "(select sh.role from shifts sh where sh.employee_id = auth.uid() and sh.statut = 'en_cours' limit 1)")],
  ['signaler : = au lieu de is not distinct from', M, s => rep(s, "(select dates_courtes_poste_du_jour()) is not distinct from 'renfort'", "(select dates_courtes_poste_du_jour()) = 'renfort'")],
  ['signaler : caissière du jour admise', M, s => rep(s, "is not distinct from 'renfort'\n      else", "is not distinct from 'caissiere'\n      else")],
  ['signaler : pompiste du jour admis', M, s => rep(s, "is not distinct from 'renfort'\n      else", "is not distinct from 'pompiste'\n      else")],
  ['signaler : site non comparé avant le poste du jour', M, s => rep(s, "      when p_site is distinct from (select current_employee_site_id()) then false\n", '')],
  ['contrôle final sans dates_courtes_poste_du_jour', M, s => rep(s, "if to_regprocedure('public.dates_courtes_poste_du_jour()') is null then", "if false then")],
  ['script : service du jour non créé (renfort)', 'sql', s => rep(s, "perform pg_temp.prend(c.refuse, c.site, 'renfort');", '')],
  ['script : pompiste du jour absent', 'sql', s => rep(s, "'0d pompiste du jour : signaler refuse'", "'0d x'")],
  ['script : cas fiche renfort sans raison', 'sql', s => rep(s, "nonjoue('0c fiche renfort sans service : refuse', 'aucun compte de fiche renfort", "nonjoue('0c fiche renfort sans service : refuse', 'x aucun compte de fiche renfort")],
  ['script : cas fiche renfort rendu en ECART', 'sql', s => rep(s, "perform pg_temp.nonjoue('0c fiche renfort sans service : refuse',", "insert into res values ('0c', false, 'ECART'); perform pg_temp.nonjoue('0c fiche renfort sans service : refuse',")],
  ['script : anon exigé refusé sur une fonction préexistante', 'sql', s => rep(s, "'public.current_employee_role()', 'public.current_employee_site_id()', 'public.je_suis_createur()']) f;\ninsert", "'public.current_employee_role()', 'public.current_employee_site_id()', 'public.je_suis_createur()']) f where false;\ninsert")],
  ['script : anon accepté sur une fonction du lot', 'sql', s => rep(s, "'public.controle_catalogue_tournee(text, uuid)', 'public.dates_courtes_poste_du_jour()']) f;", "'public.controle_catalogue_tournee(text, uuid)', 'public.dates_courtes_poste_du_jour()']) f where false;")],
  ['avant : état absente retiré', 'avant', s => rep(s, 'ABSENTE', 'X')],
  ['contrat sans le poste du jour', 'doc', s => s.split('renfort du jour').join('renfort')],
  ['vacataire au niveau bureau', M, s => rep(s, "when 'bureau'   then array['manager', 'gerant']", "when 'bureau'   then array['manager', 'gerant', 'vacataire']")],
  ['renfort au niveau bureau', M, s => rep(s, "when 'bureau'   then array['manager', 'gerant']", "when 'bureau'   then array['renfort', 'manager', 'gerant']")],
  ['niveau inconnu admis', M, s => rep(s, "else array[]::text[] end", "else array['gerant'] end")],
  ['autre site admis (= au lieu de is distinct from)', M, s => rep(s, "when p_site is distinct from (select current_employee_site_id()) then false", "when false then false")],
  ['créateur non autorisé admis', M, s => rep(s, " and s.acces_createur_autorise = true) then true", ") then true")],
  ['fonction SECURITY DEFINER', M, s => rep(s, "create or replace function public.catalogue_droit(p_site text, p_niveau text)\nreturns boolean\nlanguage sql\nstable\nsecurity invoker", "create or replace function public.catalogue_droit(p_site text, p_niveau text)\nreturns boolean\nlanguage sql\nstable\nsecurity definer")],
  ['search_path non fixé sur une RPC', M, s => rep(s, "volatile\nsecurity invoker\nset search_path = public, pg_temp\nas $fn$\ndeclare\n  v_deja", "volatile\nsecurity invoker\nas $fn$\ndeclare\n  v_deja")],
  ['revoke anon retiré sur une RPC', M, s => rep(s, 'revoke all on function public.controle_catalogue_lister(text, text, text) from anon;', '')],
  ['grant execute de la fonction de droit retiré', M, s => rep(s, 'grant execute on function public.catalogue_droit(text, text) to authenticated;', '')],
  ['revoke all de table retiré (TRUNCATE ouvert)', M, s => rep(s, 'revoke all on public.catalogue_anomalies from authenticated;', '')],
  ['anon ouvert sur une table', M, s => rep(s, 'revoke all on public.catalogue_observations from anon;', '')],
  ['grant delete ajouté', M, s => rep(s, 'grant select on public.catalogue_anomalies to authenticated;', 'grant select, delete on public.catalogue_anomalies to authenticated;')],
  ['grant update ajouté', M, s => rep(s, 'grant select on public.catalogue_anomalies to authenticated;', 'grant select, update on public.catalogue_anomalies to authenticated;')],
  ['vu_le fourni par le client', M, s => rep(s, 'cle_article, code_lu, designation, categorie_import, cas) on public.catalogue_observations', 'cle_article, code_lu, designation, categorie_import, cas, vu_le) on public.catalogue_observations')],
  ['insertion des anomalies sur toute la table', M, s => rep(s, 'grant insert (site, type, cle_article, code_lu, designation, categorie_import, categorie_proposee, motif, cree_par) on', 'grant insert on')],
  ['politique update ajoutée', M, s => rep(s, "alter table public.catalogue_observations enable row level security;", "alter table public.catalogue_observations enable row level security;\ncreate policy maj_x on public.catalogue_observations for update to authenticated using (true);")],
  ['politique delete ajoutée', M, s => rep(s, "alter table public.catalogue_anomalies enable row level security;", "alter table public.catalogue_anomalies enable row level security;\ncreate policy sup_x on public.catalogue_anomalies for delete to authenticated using (true);")],
  ['RLS retirée sur les événements', M, s => rep(s, 'alter table public.catalogue_anomalie_evenements enable row level security;', '')],
  ['D6 : approuvée au niveau bureau dans la politique', M, s => rep(s, "statut in ('correction_approuvee', 'correction_declaree_appliquee') and (select public.catalogue_droit(site, 'gerant'))", "statut in ('correction_approuvee', 'correction_declaree_appliquee') and (select public.catalogue_droit(site, 'bureau'))")],
  ['D6 : déclarée appliquée retirée de la politique', M, s => rep(s, "statut in ('correction_approuvee', 'correction_declaree_appliquee') and", "statut in ('correction_approuvee') and")],
  ['événement signé par un autre employé', M, s => rep(s, "with check (employee_id = (select auth.uid())\n    and ((statut = 'detecte'", "with check (true\n    and ((statut = 'detecte'")],
  ['D6 : RPC, approuver au niveau bureau', M, s => rep(s, "case when p_statut = 'proposition_a_examiner' then 'bureau' else 'gerant' end", "'bureau'")],
  ['RPC : detecte posable par le client', M, s => rep(s, "p_statut not in ('proposition_a_examiner', 'correction_approuvee', 'correction_declaree_appliquee')", "p_statut not in ('detecte', 'proposition_a_examiner', 'correction_approuvee', 'correction_declaree_appliquee')")],
  ['déclencheur d\'ordre : déclarée sans approbation', M, s => rep(s, "e.anomalie_id = new.anomalie_id and e.statut = 'correction_approuvee') then", "e.anomalie_id = new.anomalie_id and e.statut = 'detecte') then")],
  ['déclencheur d\'ordre non posé', M, s => rep(s, 'create trigger catalogue_evenement_ordre', 'create trigger catalogue_evenement_ordre_x')],
  ['garde multisite retirée (observations)', M, s => rep(s, "create trigger zz_nexus_site_garde before insert on public.catalogue_observations\n  for each row execute function public.nexus_garde_site_ligne('site');", '')],
  ['signaler : cas A ouvre une anomalie', M, s => rep(s, "if p_cas <> 'A' then", "if true then")],
  ['signaler : anomalie tentée à chaque scan', M, s => rep(s, "    if v_obs_neuve then\n      begin\n        insert into catalogue_anomalies", "    if true then\n      begin\n        insert into catalogue_anomalies")],
  ['signaler : unique_violation non traité', M, s => rep(s, "exception when unique_violation then\n    v_obs_neuve := false;", "exception when no_data_found then\n    v_obs_neuve := false;")],
  ['signaler : proposition admise hors B et C', M, s => rep(s, " or p_cas not in ('B', 'C') or p_categorie_proposee is not distinct", " or p_categorie_proposee is not distinct")],
  ['signaler : cas F admis', M, s => rep(s, "p_cas not in ('A', 'B', 'C', 'D', 'E')", "p_cas not in ('A', 'B', 'C', 'D', 'E', 'F')")],
  ['signaler : droit signaler retiré', M, s => rep(s, "if p_site is null or not (select public.catalogue_droit(p_site, 'signaler')) then\n    raise exception 'droit_refuse : le controle catalogue est reserve au renfort, au manager, au gerant et au createur autorise du site' using errcode = 'P0001';\n  end if;\n  if p_tournee is null or p_cas", "if p_tournee is null or p_cas")],
  ['lister : ouvert au renfort', M, s => rep(s, "catalogue_droit(p_site, 'bureau')) then\n    raise exception 'droit_refuse : la liste", "catalogue_droit(p_site, 'signaler')) then\n    raise exception 'droit_refuse : la liste")],
  ['lister : plus de 500 anomalies', M, s => rep(s, 'limit 500', 'limit 5000')],
  ['écriture dans products', M, s => rep(s, "insert into catalogue_anomalie_evenements (site, anomalie_id, statut) values (p_site, v_ano, 'detecte');", "insert into catalogue_anomalie_evenements (site, anomalie_id, statut) values (p_site, v_ano, 'detecte');\n      update products set categorie = p_categorie_proposee where false;")],
  ['écriture dans controles_stock', M, s => rep(s, "insert into catalogue_anomalie_evenements (site, anomalie_id, statut) values (p_site, v_ano, 'detecte');", "insert into catalogue_anomalie_evenements (site, anomalie_id, statut) values (p_site, v_ano, 'detecte');\n      insert into controles_stock (site) values (p_site);")],
  ['écriture dans une table Dates courtes', M, s => rep(s, "insert into catalogue_anomalie_evenements (site, anomalie_id, statut) values (p_site, v_ano, 'detecte');", "insert into catalogue_anomalie_evenements (site, anomalie_id, statut) values (p_site, v_ano, 'detecte');\n      insert into public.dates_courtes_lignes (site) values (p_site);")],
  ['réutilisation de nexus_risk_signals', M, s => rep(s, "insert into catalogue_anomalie_evenements (site, anomalie_id, statut) values (p_site, v_ano, 'detecte');", "insert into catalogue_anomalie_evenements (site, anomalie_id, statut) values (p_site, v_ano, 'detecte');\n      insert into nexus_risk_signals (site) values (p_site);")],
  ['libellé « corrigé dans Decenium »', M, s => rep(s, "'CONTROLE-CATALOGUE : pose un statut", "'CONTROLE-CATALOGUE : corrigé dans Decenium, pose un statut")],
  ['une seule colonne de catégorie', M, s => s.split('categorie_proposee').join('categorie_import')],
  ['purge à 365 jours (observations)', M, s => rep(s, "delete from public.catalogue_observations where vu_le < now() - interval '90 days'", "delete from public.catalogue_observations where vu_le < now() - interval '365 days'")],
  ['purge des anomalies encore actives', M, s => rep(s, " and not exists (select 1 from public.catalogue_anomalie_evenements e where e.anomalie_id = a.id and e.cree_le >= now() - interval '90 days')", '')],
  ['tâche pg_cron non idempotente', M, s => rep(s, "  perform cron.unschedule(jobid) from cron.job where jobname = 'nexus_purge_controle_catalogue';\n", '')],
  ['migration sans pg_cron qui continue', M, s => rep(s, "raise exception 'CONTROLE-CATALOGUE : pg_cron absent", "raise notice 'pg_cron absent")],
  ['contrôle final sans test d\'anon', M, s => rep(s, "has_function_privilege('anon', 'public.catalogue_droit(text, text)', 'execute')\n     or", "false\n     or")],
  ['sans lock_timeout', M, s => rep(s, "set local lock_timeout = '3s';", '')],
  ['retour arrière absent', 'ret', () => ''],
  ['retour sans garde des lignes', 'ret', s => rep(s, "(to_regclass('public.catalogue_anomalies') is not null and exists (select 1 from public.catalogue_anomalies))", 'false')],
  ['retour qui garde la tâche', 'ret', s => rep(s, "perform cron.unschedule(jobid) from cron.job where jobname = 'nexus_purge_controle_catalogue';", 'null;')],
  ['retour qui oublie une RPC', 'ret', s => rep(s, 'drop function if exists public.controle_catalogue_tournee(text, uuid);', '')],
  ['retour qui supprime les lignes par delete', 'ret', s => rep(s, 'drop table if exists public.catalogue_anomalie_evenements;', 'delete from public.catalogue_anomalie_evenements;\ndrop table if exists public.catalogue_anomalie_evenements;')],
  ['retour : anomalies avant événements', 'ret', s => rep(rep(s, 'drop table if exists public.catalogue_anomalie_evenements;\n', ''), 'drop table if exists public.catalogue_observations;', 'drop table if exists public.catalogue_observations;\ndrop table if exists public.catalogue_anomalie_evenements;')],
  ['script : filtre compte_test sur le caissier', 'sql', s => rep(s, "e.role in ('caissier', 'pompiste', 'vacataire') and e.actif = true and e.site_id = g.site_id order by (e.role = 'caissier') desc, e.id limit 1) as refuse", "e.role in ('caissier', 'pompiste', 'vacataire') and e.actif = true and e.compte_test = false and e.site_id = g.site_id order by (e.role = 'caissier') desc, e.id limit 1) as refuse")],
  ['script : cas muet NON TESTE', 'sql', s => rep(s, "  perform pg_temp.note('8a manager", "  if c.manager is null then insert into res values ('8a', false, 'NON TESTE'); return; end if;\n  perform pg_temp.note('8a manager")],
  ['script : exception préalable retirée', 'sql', s => rep(s, "ECHEC PREALABLE : aucun site", "NOTE : aucun site")],
  ['script : gérant inactif admis', 'sql', s => rep(s, "e.role = 'gerant' and coalesce(e.est_createur, false) = false and e.actif = true", "e.role = 'gerant' and coalesce(e.est_createur, false) = false")],
  ['script : plus de compte au rôle refusé exigé', 'sql', s => rep(s, "          and exists (select 1 from employees c where c.role in ('caissier', 'pompiste', 'vacataire') and c.actif = true and c.site_id = e.site_id)\n", '')],
  ['script sans rollback', 'sql', s => s.replace(/rollback;\s*$/, 'commit;\n')],
  ['script sans le cas du manager qui approuve', 'sql', s => rep(s, "'8a manager : approuver refuse'", "'8a x'")],
  ['script sans le cas d\'écriture directe de D6', 'sql', s => rep(s, "9a manager : insertion directe", "9a x")],
  ['script sans l\'instantané des tables étrangères', 'sql', s => rep(s, "c.relname in ('products', 'controles_stock', 'inventaire_alertes', 'nexus_risk_signals') or c.relname like 'dates\\_courtes\\_%'", "c.relname in ('products')")],
  ['script qui crée un compte', 'sql', s => rep(s, 'begin;', "begin;\ninsert into employees (id) values (gen_random_uuid());")],
  ['contrat sans une signature', 'doc', s => rep(s, '`controle_catalogue_lister(', '`controle_x(')],
  ['contrat sans le code transition_refusee', 'doc', s => s.split('transition_refusee').join('x')],
  ['contrat qui dit « corrigé dans Decenium »', 'doc', s => rep(s, 'la déclaration du gérant', 'corrigé dans Decenium')],
  ['qualification absente', 'qual', s => rep(s, '"20261222120000": {', '"20261222120001": {')],
  ['blob périmé dans la qualification', 'qual', s => rep(s, blobGit(SRC.mig), '0'.repeat(40))],
  ['mesure vidée', 'qual', s => s.replace(/("20261222120000": \{[\s\S]*?"mesure": )\{[\s\S]*?\n      \}/, '$1{}')],
  ['valide_par sans le commentaire de la mesure', 'qual', s => s.replace(/(Guardian \(mesure Test, commentaire )7924723480/, '$1' + '0'.repeat(10))],
  ['mesure sur un autre blob', 'qual', s => s.replace(/("20261222120000": \{[\s\S]*?"blob_migration": ")[0-9a-f]{40}/, '$1' + '0'.repeat(40))],
];
(() => {
  const base = epreuve(SRC); ok(base.length === 0, 'migration, retour, contrat, scripts et qualification : aucun écart' + (base.length ? ' : ' + base.join(' | ') : ''));
  ok(CLES.filter(c => c[1]).length === 4 && CLES.filter(c => !c[1]).length === 5, 'jeux de clés : valides et refusées');
  for (const [nom, cible, mut] of MUTANTS) {
    let tue; try { const s = Object.assign({}, SRC); s[cible] = mut(SRC[cible]); ok(s[cible] !== SRC[cible], 'ancre du mutant « ' + nom + ' » présente'); tue = epreuve(s).length > 0; } catch (e) { tue = !/ancre absente/.test(e.message); if (!tue) ok(false, e.message); }
    ok(tue, 'mutant tué : ' + nom);
  }
  console.log('\n' + n + ' vérifications' + (echecs ? ', ' + echecs + ' échec(s)' : '')); process.exit(echecs ? 1 : 0);
})();
