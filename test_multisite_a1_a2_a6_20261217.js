#!/usr/bin/env node
// MULTISITE-TRINITE, lot a1 + a2 + a6 (migration 20261217100000_multisite_a1_a2_a6_gardes_site.sql).
//
// Règles gardées (règle -> épreuve -> mutants) :
//   R1  preuves-missions : les deux politiques larges sont retirées (lecture et dépôt).
//   R2  preuves-missions : un employé lit et dépose dans son seul dossier (auth.uid()).
//   R3  preuves-missions : un manager/gérant lit les dossiers des employés de SON site, pas ceux
//       de l'autre site ; un compte de l'autre site ne lit rien ; un employé simple ne lit pas
//       le dossier d'un collègue.
//   R4  role_changes : chacun lit ses lignes ; le manager lit celles de son site seulement.
//   R5  nexus_stock_reappro_config : lecture du site du compte (plus créateur autorisé), plus
//       de `using (true)` ; le site qui n'a pas donné son accord refuse le créateur.
//   R6  source_planning_applicable et fdj_date_metier : garde de site appelée si un compte est
//       authentifié, jamais sans compte (service_role, outils postgres).
//   R7  est_pompiste_du_jour et est_receptionniste_livraison_du_jour : EXECUTE retiré à public
//       et à anon, rendu à authenticated.
//   R8  forme : transaction, lock_timeout, idempotence.
//
// Sans base : analyse statique du texte de la migration, puis modèle de politiques évalué en JS
// dont les prédicats sont LUS dans le texte (un mutant du texte change le modèle).
// Chaque règle a au moins un mutant qui doit rougir l'épreuve.

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const MIG = path.join(__dirname, 'supabase/migrations/20261217100000_multisite_a1_a2_a6_gardes_site.sql');
const BASE_STORAGE = path.join(__dirname, 'supabase/migrations/20260731172849_remote_schema.sql');
const SOURCE = fs.readFileSync(MIG, 'utf8');
const BASE = fs.readFileSync(BASE_STORAGE, 'utf8');

// Retire les commentaires SQL pour que l'en-tête ne puisse pas satisfaire une épreuve.
function sansCommentaires(sql) {
  return sql.split('\n').map(l => l.replace(/--.*$/, '')).join('\n');
}

function corpsPolitique(sql, nom) {
  const re = new RegExp(`create policy\\s+"?${nom}"?\\s+on\\s+([\\w."]+)([\\s\\S]*?);`, 'i');
  const m = sql.match(re);
  return m ? { table: m[1].replace(/"/g, ''), corps: m[2] } : null;
}

function corpsFonction(sql, nom) {
  const re = new RegExp(`create or replace function public\\.${nom}\\([^)]*\\)[\\s\\S]*?\\$fn\\$([\\s\\S]*?)\\$fn\\$`, 'i');
  const m = sql.match(re);
  return m ? m[1] : null;
}

// ---------------------------------------------------------------------------------------------
// Modèle : lit dans le texte de quoi construire les politiques, puis les évalue.
// ---------------------------------------------------------------------------------------------
function construireModele(sqlBrut) {
  const sql = sansCommentaires(sqlBrut);
  const base = sansCommentaires(BASE);

  // Politiques storage existantes (baseline) sur preuves-missions.
  const storage = [];
  const reBase = /create policy "([^"]+)"\s+on "storage"\."objects"[\s\S]*?for (select|insert)[\s\S]*?(?:using|with check) \(([\s\S]*?)\);\n/g;
  let m;
  while ((m = reBase.exec(base))) {
    const [, nom, cmd, pred] = m;
    if (!/preuves-missions/.test(pred)) continue;
    const dossierPropre = /foldername\(name\)\)\[1\] = \(auth\.uid\(\)\)::text/.test(pred);
    storage.push({ nom, cmd, ev: (u, o) => o.bucket === 'preuves-missions' && (!dossierPropre || o.dossier === u.id) });
  }
  // Retraits de la migration.
  const retires = new Set();
  const reDrop = /drop policy if exists "?([\w]+)"? on storage\.objects/g;
  while ((m = reDrop.exec(sql))) retires.add(m[1]);
  // Nouvelle politique manager, prédicat lu dans le texte.
  const pm = corpsPolitique(sql, 'lecture_preuves_missions_manager_meme_site');
  const politiques = storage.filter(p => !retires.has(p.nom));
  if (pm && /for select/.test(pm.corps)) {
    const c = pm.corps;
    const exigeBucket = /bucket_id = 'preuves-missions'/.test(c);
    const exigeRole = /current_employee_role\(\)\)\s+in\s+\('manager',\s*'gerant'\)/.test(c);
    const exigeSite = /nexus_employe_du_meme_site\(\(storage\.foldername\(name\)\)\[1\]\)/.test(c);
    politiques.push({ nom: 'lecture_preuves_missions_manager_meme_site', cmd: 'select', ev: (u, o, emp) =>
      (!exigeBucket || o.bucket === 'preuves-missions')
      && (!exigeRole || ['manager', 'gerant'].includes(u.role))
      && (!exigeSite || memeSite(sql, u, o.dossier, emp)) });
  }

  // role_changes
  const rc = corpsPolitique(sql, 'select_role_changes');
  const roleChanges = rc ? (u, ligne, emp) => {
    const c = rc.corps;
    const propre = /employee_id = \(select auth\.uid\(\)\)/.test(c) && ligne.employee_id === u.id;
    const roleOk = /current_employee_role\(\)\)\s+in\s+\('manager',\s*'gerant'\)/.test(c) && ['manager', 'gerant'].includes(u.role);
    const siteExige = /nexus_employe_du_meme_site\(employee_id::text\)/.test(c);
    return propre || (roleOk && (!siteExige || memeSite(sql, u, ligne.employee_id, emp)));
  } : null;

  // nexus_stock_reappro_config
  const rp = corpsPolitique(sql, 'reappro_config_select_site');
  const ancienneOuverte = !/drop policy if exists reappro_config_select_authenticated on public\.nexus_stock_reappro_config/.test(sql);
  const reappro = (u, ligne, sites) => {
    if (ancienneOuverte) return true; // using (true) de 20260831114705
    if (!rp) return false;
    const c = rp.corps;
    if (/using\s*\(\s*true\s*\)/.test(c)) return true;
    const site = /site = \(select public\.current_employee_site_id\(\)\)/.test(c) && ligne.site === u.site;
    // Branche créateur lue dans le texte : sans condition d'accord, tout créateur passe ; sans
    // liaison à la ligne, l'accord de n'importe quel site suffit (fuite vers un site sans accord).
    const accord = /acces_createur_autorise = true/.test(c);
    const lie = /s\.site_id = nexus_stock_reappro_config\.site/.test(c);
    const accordLigne = (sites[ligne.site] || {}).acces_createur_autorise === true;
    const accordQuelconque = Object.values(sites).some(x => x.acces_createur_autorise === true);
    const createur = /je_suis_createur\(\)/.test(c) && u.createur
      && (!accord || (lie ? accordLigne : accordQuelconque));
    return site || createur;
  };

  return { politiques, roleChanges, reappro };
}

// L'aide nexus_employe_du_meme_site, évaluée selon son texte.
function memeSite(sql, u, idTexte, emp) {
  const m = sql.match(/create or replace function public\.nexus_employe_du_meme_site\(p_employee text\)[\s\S]*?\$\$([\s\S]*?)\$\$/);
  if (!m) return false;
  const c = m[1];
  if (!/e\.site_id = public\.current_employee_site_id\(\)/.test(c)) return emp.some(e => e.id === idTexte);
  if (/p_employee is not null/.test(c) && idTexte == null) return false;
  if (/current_employee_site_id\(\) is not null/.test(c) && u.site == null) return false;
  return emp.some(e => e.id === idTexte && e.site === u.site);
}

// Jeu fictif : deux sites, sans nom réel.
const EMP = [
  { id: 'e-a1', site: 'SITE_A', role: 'employe' },
  { id: 'e-a2', site: 'SITE_A', role: 'employe' },
  { id: 'm-a', site: 'SITE_A', role: 'manager' },
  { id: 'g-a', site: 'SITE_A', role: 'gerant' },
  { id: 'e-b1', site: 'SITE_B', role: 'employe' },
  { id: 'm-b', site: 'SITE_B', role: 'manager' },
];
const U = Object.fromEntries(EMP.map(e => [e.id, { id: e.id, site: e.site, role: e.role }]));
const objet = dossier => ({ bucket: 'preuves-missions', dossier });

function peut(modele, u, cmd, o) {
  return modele.politiques.some(p => p.cmd === cmd && p.ev(u, o, EMP));
}

// ---------------------------------------------------------------------------------------------
// Épreuves (une fonction par règle, rejouable sur un texte muté)
// ---------------------------------------------------------------------------------------------
const REGLES = {
  R1_politiques_larges_retirees(sql) {
    const s = sansCommentaires(sql);
    assert.ok(/drop policy if exists "select_preuves_missions" on storage\.objects;/.test(s), 'select_preuves_missions non retirée');
    assert.ok(/drop policy if exists "upload_preuves_missions" on storage\.objects;/.test(s), 'upload_preuves_missions non retirée');
    assert.ok(!/create policy "?(select|upload)_preuves_missions"?/.test(s), 'politique large recréée');
  },
  R2_employe_son_seul_dossier(sql) {
    const mo = construireModele(sql);
    const e = U['e-a1'];
    assert.ok(peut(mo, e, 'select', objet('e-a1')), 'employé : lecture de son dossier refusée');
    assert.ok(peut(mo, e, 'insert', objet('e-a1')), 'employé : dépôt dans son dossier refusé');
    assert.ok(!peut(mo, e, 'insert', objet('e-a2')), 'employé : dépôt dans le dossier d\'un collègue');
    assert.ok(!peut(mo, e, 'insert', objet('e-b1')), 'employé : dépôt dans un dossier de l\'autre site');
    assert.ok(!peut(mo, e, 'select', objet('e-a2')), 'employé : lecture du dossier d\'un collègue');
    assert.ok(!peut(mo, e, 'select', objet('e-b1')), 'employé : lecture d\'un dossier de l\'autre site');
  },
  R3_manager_son_site_seulement(sql) {
    const mo = construireModele(sql);
    for (const id of ['m-a', 'g-a']) {
      assert.ok(peut(mo, U[id], 'select', objet('e-a1')), `${id} : lecture d'un dossier de son site refusée`);
      assert.ok(!peut(mo, U[id], 'select', objet('e-b1')), `${id} : lecture d'un dossier de l'autre site`);
      assert.ok(!peut(mo, U[id], 'insert', objet('e-a1')), `${id} : dépôt dans le dossier d'un employé`);
    }
    // Compte de l'autre site : ne lit rien du site A.
    for (const id of ['m-b', 'e-b1']) {
      for (const d of ['e-a1', 'e-a2', 'm-a', 'g-a']) {
        assert.ok(!peut(mo, U[id], 'select', objet(d)), `${id} lit ${d} (autre site)`);
      }
    }
    // Un employé simple ne lit pas le dossier d'un collègue du même site.
    assert.ok(!peut(mo, U['e-a2'], 'select', objet('e-a1')), 'employé simple lit le dossier d\'un collègue');
    // Dossier qui n'est pas un employé : personne ne le lit.
    assert.ok(!peut(mo, U['m-a'], 'select', objet('inconnu')), 'manager : dossier inconnu lisible');
    // Un compte sans site ne lit rien d'autrui.
    assert.ok(!peut(mo, { id: 'x', site: null, role: 'manager' }, 'select', objet('e-a1')), 'compte sans site lit un dossier');
    // Un objet d'un autre bucket n'est pas ouvert par la politique manager.
    assert.ok(!peut(mo, U['m-a'], 'select', { bucket: 'autre', dossier: 'e-a1' }), 'politique manager hors bucket');
  },
  R4_role_changes_par_site(sql) {
    const mo = construireModele(sql);
    assert.ok(mo.roleChanges, 'politique select_role_changes absente');
    const s = sansCommentaires(sql);
    assert.ok(/create policy select_role_changes on public\.role_changes\s+for select to authenticated/.test(s), 'select_role_changes doit viser authenticated');
    assert.ok(mo.roleChanges(U['e-a1'], { employee_id: 'e-a1' }, EMP), 'employé : ses propres lignes invisibles');
    assert.ok(!mo.roleChanges(U['e-a1'], { employee_id: 'e-a2' }, EMP), 'employé : lignes d\'un collègue visibles');
    assert.ok(mo.roleChanges(U['m-a'], { employee_id: 'e-a1' }, EMP), 'manager : lignes de son site invisibles');
    assert.ok(mo.roleChanges(U['m-a'], { employee_id: 'm-a' }, EMP), 'manager : ses propres lignes invisibles');
    assert.ok(!mo.roleChanges(U['m-a'], { employee_id: 'e-b1' }, EMP), 'manager : lignes de l\'autre site visibles');
    assert.ok(!mo.roleChanges(U['m-b'], { employee_id: 'e-a1' }, EMP), 'manager B : lignes du site A visibles');
  },
  R5_reappro_par_site(sql) {
    const mo = construireModele(sql);
    const sites = { SITE_A: { acces_createur_autorise: false }, SITE_B: { acces_createur_autorise: true } };
    assert.ok(mo.reappro(U['e-a1'], { site: 'SITE_A' }, sites), 'reappro : son site illisible');
    assert.ok(!mo.reappro(U['e-a1'], { site: 'SITE_B' }, sites), 'reappro : autre site lisible');
    assert.ok(!mo.reappro(U['m-b'], { site: 'SITE_A' }, sites), 'reappro : manager B lit le site A');
    const createur = { id: 'c', site: 'SITE_A', role: 'gerant', createur: true };
    assert.ok(mo.reappro(createur, { site: 'SITE_B' }, sites), 'reappro : créateur, site autorisé illisible');
    assert.ok(!mo.reappro({ ...createur, site: 'SITE_X' }, { site: 'SITE_A' }, sites), 'reappro : créateur, site non autorisé lisible');
    // Le site n'a pas donné son accord : le créateur est refusé, même si un autre site l'a donné.
    const createurAilleurs = { id: 'c2', site: 'SITE_B', role: 'gerant', createur: true };
    assert.ok(!mo.reappro(createurAilleurs, { site: 'SITE_A' }, sites), 'reappro : site sans accord, créateur lit quand même');
    const s = sansCommentaires(sql);
    assert.ok(!/nexus_stock_reappro_config[\s\S]{0,80}using\s*\(\s*true\s*\)/.test(s), 'reappro : using (true) réintroduit');
  },
  R6_garde_conditionnelle(sql) {
    const s = sansCommentaires(sql);
    for (const f of ['source_planning_applicable', 'fdj_date_metier']) {
      const c = corpsFonction(s, f);
      assert.ok(c, `${f} : corps introuvable`);
      const garde = c.match(/if auth\.uid\(\) is not null then\s+perform public\.nexus_site_autorise\(p_site\);\s+end if;/);
      assert.ok(garde, `${f} : garde conditionnelle absente`);
      // La garde précède tout calcul (premier énoncé exécutable).
      assert.ok(c.indexOf(garde[0]) < c.indexOf('return'), `${f} : garde après le return`);
      // Pas d'appel inconditionnel en dehors du if.
      const horsIf = c.replace(garde[0], '');
      assert.ok(!/nexus_site_autorise/.test(horsIf), `${f} : garde inconditionnelle`);
      // Modèle d'exécution : sans compte, pas de garde ; avec compte, garde appelée.
      const appelee = uid => /if auth\.uid\(\) is not null then/.test(c) ? uid !== null : true;
      assert.strictEqual(appelee(null), false, `${f} : garde appelée sans compte (service_role cassé)`);
      assert.strictEqual(appelee('u'), true, `${f} : garde non appelée avec compte`);
      assert.ok(new RegExp(`revoke all on function public\\.${f}\\([^)]*\\) from anon;`).test(s), `${f} : anon non retiré`);
      assert.ok(new RegExp(`grant execute on function public\\.${f}\\([^)]*\\) to authenticated;`).test(s), `${f} : authenticated non accordé`);
      assert.ok(new RegExp(`grant execute on function public\\.${f}\\([^)]*\\) to service_role;`).test(s), `${f} : service_role non accordé`);
    }
    // Même résultat qu'avant (corps métier inchangé).
    assert.ok(/coalesce\(\s*\(\s*select p\.source\s+from public\.planning_source_periodes p\s+where p\.site = p_site\s+and p\.date_effet <= p_date\s+order by p\.date_effet desc\s+limit 1\s*\),\s*'nexus'\s*\)/.test(s), 'source_planning_applicable : corps métier modifié');
    assert.ok(/p_instant at time zone coalesce\([\s\S]*?sc\.fuseau_horaire[\s\S]*?s\.timezone[\s\S]*?'UTC'\s*\)\)::date/.test(s), 'fdj_date_metier : corps métier modifié');
  },
  R7_predicats_role_du_jour_sans_anon(sql) {
    const s = sansCommentaires(sql);
    for (const sig of ['est_pompiste_du_jour\\(text\\)', 'est_receptionniste_livraison_du_jour\\(text, date\\)']) {
      assert.ok(new RegExp(`revoke execute on function public\\.${sig} from public;`).test(s), `${sig} : public non retiré`);
      assert.ok(new RegExp(`revoke execute on function public\\.${sig} from anon;`).test(s), `${sig} : anon non retiré`);
      assert.ok(new RegExp(`grant execute on function public\\.${sig} to authenticated;`).test(s), `${sig} : authenticated non accordé`);
      assert.ok(!new RegExp(`grant execute on function public\\.${sig} to (anon|public)`).test(s), `${sig} : anon réaccordé`);
    }
    // L'aide de site n'est pas ouverte à anon.
    assert.ok(/revoke all on function public\.nexus_employe_du_meme_site\(text\) from anon;/.test(s), 'aide : anon non retiré');
    assert.ok(/security definer/.test(s.match(/function public\.nexus_employe_du_meme_site[\s\S]*?\$\$/)[0]), 'aide : pas security definer');
  },
  R8_forme(sql) {
    const s = sansCommentaires(sql);
    assert.ok(/^\s*begin;\s*\nset local lock_timeout = '\d+s';/m.test(s), 'begin + lock_timeout absent');
    assert.ok(/commit;\s*$/.test(s.trim() + '\n'), 'commit final absent');
    const creates = (s.match(/create policy\s+"?(\w+)"?\s+on\s+([\w.]+)/g) || []);
    for (const c of creates) {
      const [, nom, table] = c.match(/create policy\s+"?(\w+)"?\s+on\s+([\w.]+)/);
      assert.ok(new RegExp(`drop policy if exists "?${nom}"? on ${table.replace('.', '\\.')}`).test(s), `${nom} : pas de drop if exists avant create (non idempotent)`);
    }
    assert.ok(!/create function/.test(s), 'create function sans or replace');
    // Aucune donnée touchée.
    assert.ok(!/\b(insert into|update public\.|delete from)\b/i.test(s), 'la migration touche des données');
  },
};

// ---------------------------------------------------------------------------------------------
// Mutants : chacun doit faire rougir au moins la règle visée.
// ---------------------------------------------------------------------------------------------
const MUTANTS = [
  ['R1', 'drop select_preuves_missions retiré', s => s.replace('drop policy if exists "select_preuves_missions" on storage.objects;', '')],
  ['R1', 'drop upload_preuves_missions retiré', s => s.replace('drop policy if exists "upload_preuves_missions" on storage.objects;', '')],
  ['R2', 'drop upload large retiré : dépôt chez un collègue', s => s.replace('drop policy if exists "upload_preuves_missions" on storage.objects;', '')],
  ['R3', 'drop select large retiré : manager B lit le site A', s => s.replace('drop policy if exists "select_preuves_missions" on storage.objects;', '')],
  ['R3', 'contrôle de site du dossier retiré', s => s.replace("and public.nexus_employe_du_meme_site((storage.foldername(name))[1])", '')],
  ['R3', 'contrôle de rôle retiré', s => s.replace("and (select public.current_employee_role()) in ('manager', 'gerant')\n    and public.nexus_employe_du_meme_site((storage.foldername(name))[1])", "and public.nexus_employe_du_meme_site((storage.foldername(name))[1])")],
  ['R3', 'aide sans comparaison de site', s => s.replace('and e.site_id = public.current_employee_site_id()', '')],
  ['R4', 'role_changes sans filtre de site', s => s.replace('and public.nexus_employe_du_meme_site(employee_id::text)', '')],
  ['R4', 'role_changes sans ses propres lignes', s => s.replace('employee_id = (select auth.uid())\n    or', '')],
  ['R4', 'role_changes rendue à public', s => s.replace('on public.role_changes\n  for select to authenticated', 'on public.role_changes\n  for select to public')],
  ['R5', 'ancienne politique using (true) conservée', s => s.replace('drop policy if exists reappro_config_select_authenticated on public.nexus_stock_reappro_config;', '')],
  ['R5', 'reappro sans site', s => s.replace('site = (select public.current_employee_site_id())', 'true')],
  ['R5', 'reappro créateur sans accès autorisé', s => s.replace('and s.acces_createur_autorise = true', '')],
  ['R5', 'reappro créateur : accord du site neutralisé', s => s.replace('s.acces_createur_autorise = true', 's.acces_createur_autorise = s.acces_createur_autorise')],
  ['R5', 'reappro créateur : accord d\'un autre site suffit', s => s.replace('where s.site_id = nexus_stock_reappro_config.site', 'where true')],
  ['R6', 'garde inconditionnelle (source)', s => s.replace(/(source_planning_applicable[\s\S]*?)if auth\.uid\(\) is not null then\n    perform public\.nexus_site_autorise\(p_site\);\n  end if;/, '$1perform public.nexus_site_autorise(p_site);')],
  ['R6', 'garde retirée (fdj)', s => s.replace(/(fdj_date_metier[\s\S]*?)if auth\.uid\(\) is not null then\n    perform public\.nexus_site_autorise\(p_site\);\n  end if;/, '$1')],
  ['R6', 'anon gardé sur fdj_date_metier', s => s.replace('revoke all on function public.fdj_date_metier(text, timestamptz) from anon;', '')],
  ['R6', 'corps métier source modifié', s => s.replace("'nexus'\n  );", "'externe'\n  );")],
  ['R7', 'revoke anon retiré (pompiste)', s => s.replace('revoke execute on function public.est_pompiste_du_jour(text) from anon;', '')],
  ['R7', 'revoke public retiré (réceptionniste)', s => s.replace('revoke execute on function public.est_receptionniste_livraison_du_jour(text, date) from public;', '')],
  ['R7', 'anon réaccordé', s => s.replace('grant execute on function public.est_pompiste_du_jour(text) to service_role;', 'grant execute on function public.est_pompiste_du_jour(text) to anon;')],
  ['R8', 'lock_timeout retiré', s => s.replace("set local lock_timeout = '5s';", '')],
  ['R8', 'drop if exists manager retiré (non idempotent)', s => s.replace('drop policy if exists "lecture_preuves_missions_manager_meme_site" on storage.objects;', '')],
  ['R8', 'commit retiré', s => s.replace(/commit;\s*$/, '')],
];

function rouge(regle, sql) {
  const f = Object.entries(REGLES).find(([k]) => k.startsWith(regle + '_'))[1];
  try { f(sql); return false; } catch (e) { return true; }
}

// 1. Le texte réel passe toutes les règles.
for (const [nom, f] of Object.entries(REGLES)) {
  f(SOURCE);
  console.log(`  ✓ ${nom}`);
}

// 2. Chaque règle a au moins un mutant, et chaque mutant la rougit.
for (const r of Object.keys(REGLES).map(k => k.split('_')[0])) {
  assert.ok(MUTANTS.some(([rr]) => rr === r), `${r} : aucun mutant`);
}
for (const [r, nom, mut] of MUTANTS) {
  const muté = mut(SOURCE);
  assert.notStrictEqual(muté, SOURCE, `mutant sans effet : ${nom}`);
  assert.ok(rouge(r, muté), `mutant survivant (${r}) : ${nom}`);
  console.log(`  ✓ mutant tué (${r}) : ${nom}`);
}

// 3. Préalable a1 : chaque écrivain du bucket dépose sous l'identifiant de l'employé connecté.
const ECRIVAINS = ['NEXUS-Pointage-v1.html', 'NEXUS-Produits-v1.html', 'NEXUS-Carburant-Reception-v1.html', 'NEXUS-Missions-v1.html'];
const pages = fs.readdirSync(__dirname).filter(f => /\.(html|js)$/.test(f) && !f.startsWith('test_'));
const appelants = pages.filter(f => /from\(\s*['"]preuves-missions['"]\s*\)/.test(fs.readFileSync(path.join(__dirname, f), 'utf8')));
assert.deepStrictEqual(appelants.sort(), [...ECRIVAINS].sort(), `appelants du bucket inattendus : ${appelants.join(', ')}`);
for (const f of ECRIVAINS) {
  const src = fs.readFileSync(path.join(__dirname, f), 'utf8');
  assert.ok(!/from\(\s*['"]preuves-missions['"]\s*\)\s*\.(list|getPublicUrl|download)\(/.test(src), `${f} : list/getPublicUrl/download sur preuves-missions`);
}
console.log('  ✓ préalable a1 : quatre écrivains, aucun list/getPublicUrl/download');

console.log('\ntest_multisite_a1_a2_a6_20261217 : OK');
