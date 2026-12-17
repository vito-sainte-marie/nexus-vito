#!/usr/bin/env node
// MULTISITE-TRINITE, lot a3 (migration 20261217120000_multisite_a3_defauts_site.sql).
//
// Règles gardées (règle -> épreuve -> mutants) :
//   R1  liste : la migration porte exactement les 54 colonnes de la liste de référence (Guardian,
//       mesure Production), sans doublon ; les quatre défauts déjà retirés (shifts, mission_catalog)
//       n'y sont pas.
//   R2  défauts : `drop default` seulement si un défaut existe (idempotent) ; une colonne absente
//       fait échouer la migration ; 54 gardes posées ou échec.
//   R3  garde : une ligne sans site est refusée ; avec un compte, un autre site que le sien est
//       refusé, sauf créateur sur un site qui a donné son accord ; sans compte ou service_role, un
//       site non nul suffit ; en UPDATE, une ligne dont le site ne change pas n'est pas rejugée.
//   R4  pose : déclencheur `zz_…` (passe après les autres BEFORE), insert ET update, par ligne,
//       colonne passée en argument, `drop trigger if exists` avant `create trigger`.
//   R5  sécurité : SECURITY DEFINER, search_path fixé, EXECUTE retiré à public, anon, authenticated.
//   R6  écrivains : chaque insert/upsert d'un écran ou module `nexus-*.js` sur ces 54 tables passe
//       le site (dans l'argument, ou dans l'objet construit juste avant l'appel).
//   R7  forme : transaction, lock_timeout, `create or replace`, aucune donnée touchée.
//
// Sans base : analyse statique du texte, puis modèle de la garde évalué en JS dont les prédicats
// sont LUS dans le texte (un mutant du texte change le modèle). Chaque règle a au moins un mutant.

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const MIG = path.join(__dirname, 'supabase/migrations/20261217120000_multisite_a3_defauts_site.sql');
const SOURCE = fs.readFileSync(MIG, 'utf8');

// Liste de référence mesurée en Production (Guardian, commentaire 7812442469) : 54 colonnes.
const REFERENCE = [
  'employees.site_id', 'employee_contraintes.site_id', 'employee_indisponibilites.site_id',
  'pointages.site', 'planning_shifts.site_id', 'planning_regles_effectif.site_id',
  'mission_progress.site_id', 'mission_progress_archive_2026_09.site_id',
  'mission_completions.site_id', 'mission_assignments.site_id',
  'products.site', 'produits_appel.site', 'stock_releves.site', 'marge_exceptions.site',
  'controles_stock.site', 'stock_sante_historique.site',
  'inventaire_ventes_import.site', 'inventaire_corrections.site', 'inventaire_lots.site',
  'inventaire_zones.site', 'inventaire_quarts.site', 'inventaire_audit_log.site',
  'inventaire_seuils.site', 'inventaire_modes_controle.site', 'inventaire_rapprochements.site',
  'inventaire_zone_produit.site', 'inventaire_mouvements.site', 'inventaire_comptages.site',
  'inventaire_plan_items.site', 'inventaire_plans_comptage.site', 'inventaire_regles_produit.site',
  'inventaire_categories.site', 'inventaire_alertes.site',
  'fdj_shift_counts.site', 'fdj_games.site', 'fdj_booklets.site', 'fdj_discrepancies.site',
  'fdj_corrections.site', 'fdj_recall_alerts.site', 'fdj_imported_history.site', 'fdj_reports.site',
  'fdj_locations.site', 'fdj_stock_movements.site', 'fdj_audit_log.site', 'fdj_alertes.site',
  'fdj_stock_references.site', 'fdj_stock_reference_lignes.site', 'fdj_releves_cloture.site',
  'fdj_cash_controls.site', 'fdj_shifts.site',
  'coach_rules.site', 'coach_daily_recommendations.site', 'coach_recommendation_events.site',
  'carburant_releves.site',
];
assert.strictEqual(REFERENCE.length, 54, 'la liste de référence compte 54 colonnes');
const COLONNE = Object.fromEntries(REFERENCE.map(x => x.split('.')));

function sansCommentaires(sql) {
  return sql.split('\n').map(l => l.replace(/--.*$/, '')).join('\n');
}

function listeMigration(sql) {
  const s = sansCommentaires(sql);
  const bloc = s.match(/select \* from \(values([\s\S]*?)\) as l\(table_nom, colonne\)/);
  if (!bloc) return [];
  return [...bloc[1].matchAll(/\('([a-z0-9_]+)',\s*'([a-z_]+)'\)/g)].map(m => `${m[1]}.${m[2]}`);
}

function corpsGarde(sql) {
  const s = sansCommentaires(sql);
  const m = s.match(/create or replace function public\.nexus_garde_site_ligne\(\)([\s\S]*?)\$\$([\s\S]*?)\$\$;/);
  return m ? { entete: m[1], corps: m[2] } : null;
}

// ---------------------------------------------------------------------------------------------
// Modèle de la garde : les prédicats sont lus dans le corps de la fonction.
// ---------------------------------------------------------------------------------------------
function construireGarde(sql) {
  const g = corpsGarde(sql);
  if (!g) return null;
  const c = g.corps;
  const f = {
    videNul: /v_site := nullif\(btrim\(to_jsonb\(NEW\) ->> v_colonne\), ''\);/.test(c),
    lu: /to_jsonb\(NEW\) ->> v_colonne/.test(c),
    refusNul: /if v_site is null then\s*raise exception/.test(c),
    updateInchange: /if TG_OP = 'UPDATE' then\s*v_ancien := to_jsonb\(OLD\) ->> v_colonne;\s*if v_ancien is not distinct from v_site then\s*return NEW;/.test(c),
    sansCompte: /if auth\.uid\(\) is null or auth\.role\(\) = 'service_role' then\s*return NEW;/.test(c),
    sansCompteUid: /if auth\.uid\(\) is null/.test(c),
    sansCompteRole: /auth\.role\(\) = 'service_role'/.test(c),
    memeSite: /if v_compte is not null and v_compte = v_site then\s*return NEW;/.test(c),
    compteLu: /v_compte := public\.current_employee_site_id\(\);/.test(c),
    createur: /if public\.je_suis_createur\(\)\s*and exists/.test(c),
    accord: /s\.acces_createur_autorise = true/.test(c),
    lie: /where s\.site_id = v_site/.test(c),
    refusFinal: /raise exception 'Écriture refusée sur % : le site « % » n''est pas celui de votre compte\.'[\s\S]*?using errcode = '42501';\s*end;\s*$/.test(c),
  };
  // Évalue une écriture. ctx : { op, nouveau, ancien, uid, role, compte, createur, sites }.
  return function juger(ctx) {
    let site = f.lu ? ctx.nouveau : undefined;
    if (f.videNul && typeof site === 'string' && site.trim() === '') site = null;
    if (f.refusNul && (site === null || site === undefined)) return 'refus-23502';
    if (f.updateInchange && ctx.op === 'UPDATE' && ctx.ancien === site) return 'ok';
    const sansCompte = (f.sansCompteUid && ctx.uid === null) || (f.sansCompteRole && ctx.role === 'service_role');
    if (f.sansCompte && sansCompte) return 'ok';
    const compte = f.compteLu ? ctx.compte : null;
    if (f.memeSite && compte !== null && compte === site) return 'ok';
    if (f.createur && ctx.createur) {
      const accordDe = s => (ctx.sites[s] || {}).acces_createur_autorise === true;
      const accordOk = f.accord
        ? (f.lie ? accordDe(site) : Object.keys(ctx.sites).some(accordDe))
        : Object.keys(ctx.sites).length > 0;
      if (accordOk) return 'ok';
    }
    return f.refusFinal ? 'refus-42501' : 'ok';
  };
}

// ---------------------------------------------------------------------------------------------
// Écrivains du code (R6) : écrans et modules nexus-*.js, hors épreuves.
// ---------------------------------------------------------------------------------------------
function lirePages() {
  const pages = {};
  for (const f of fs.readdirSync(__dirname)) {
    if (!/\.(html|js)$/.test(f) || f.startsWith('test_')) continue;
    if (!/^NEXUS-|^nexus-/.test(f)) continue;
    pages[f] = fs.readFileSync(path.join(__dirname, f), 'utf8');
  }
  return pages;
}

// Écrivains dont l'objet vient d'ailleurs que de l'appel (file hors ligne). Chacun nomme la preuve
// que la ligne mise en file porte le site.
const DEPUIS_FILE = {
  'NEXUS-Inventaire-v1.html|inventaire_comptages': /site: employeeCourant\.site_id/,
  'NEXUS-Inventaire-v1.html|inventaire_mouvements': /site: employeeCourant\.site_id/,
  'NEXUS-Pointage-v1.html|pointages': /site: siteId/,
};

function ecrivains(pages) {
  const out = [];
  const re = /\.from\(\s*['"`]([a-z0-9_]+)['"`]\s*\)\s*\.(insert|upsert)\s*\(/g;
  for (const [f, t] of Object.entries(pages)) {
    let m;
    re.lastIndex = 0;
    while ((m = re.exec(t))) {
      const table = m[1];
      if (!COLONNE[table]) continue;
      let i = m.index + m[0].length, d = 1, arg = '';
      while (i < t.length && d > 0) { const ch = t[i]; if (ch === '(') d++; else if (ch === ')') d--; if (d > 0) arg += ch; i++; }
      out.push({ f, table, debut: m.index, arg, ligne: t.slice(0, m.index).split('\n').length });
    }
  }
  return out;
}

// Texte de l'instruction qui commence à `debut` : jusqu'au `;` ou à la fin de ligne hors parenthèses,
// crochets et accolades (les chaînes ne sont pas analysées : suffisant pour ces déclarations).
function instruction(t, debut) {
  let d = 0, i = debut;
  for (; i < t.length; i++) {
    const c = t[i];
    if ('([{'.includes(c)) d++;
    else if (')]}'.includes(c)) d--;
    else if (d <= 0 && (c === ';' || (c === '\n' && d === 0 && i > debut && /[^,({\[=>]\s*$/.test(t.slice(debut, i))))) break;
  }
  return t.slice(debut, i);
}

// Le site est-il porté ? Dans l'argument, ou dans l'objet construit avant l'appel (même fonction,
// au plus 80 lignes plus haut) sous le nom passé en argument.
function portePasLeSite(pages, e) {
  const col = new RegExp(`\\b${COLONNE[e.table]}\\b`);
  if (col.test(e.arg)) return null;
  const t = pages[e.f];
  const avant = t.slice(0, e.debut).split('\n');
  const fenetre = avant.slice(-80).join('\n');
  const noms = [...e.arg.matchAll(/(?:\.\.\.)?\b([A-Za-z_]\w*)\b/g)].map(x => x[1])
    .filter(n => !['onConflict', 'ignoreDuplicates', 'idempotency_key', 'idempotencyKey', 'entree', 'item'].includes(n));
  // Un objet dérivé d'un autre (`const b = a.map(l => ({ ...l, x }))`) hérite du site de `a` :
  // un seul saut, et seulement par `.map(` ou `...`.
  const porte = (nom, sauts) => {
    const decl = new RegExp(`(?:const|let|var)\\s+${nom}\\s*=|\\b${nom}\\.push\\(`, 'g');
    let dernier = -1, x;
    while ((x = decl.exec(fenetre))) dernier = x.index;
    if (dernier < 0) return false;
    if (col.test(instruction(fenetre, dernier))) return true;
    if (sauts === 0) return false;
    const ligneDecl = fenetre.slice(dernier).split('\n')[0];
    const sources = [...ligneDecl.matchAll(/=\s*([A-Za-z_]\w*)\.map\(|\.\.\.([A-Za-z_]\w*)/g)].map(y => y[1] || y[2]);
    return sources.some(s => s !== nom && porte(s, sauts - 1));
  };
  for (const nom of noms) {
    if (porte(nom, 1)) return null;
  }
  const cle = `${e.f}|${e.table}`;
  if (DEPUIS_FILE[cle] && DEPUIS_FILE[cle].test(t)) return null;
  return `${e.f}:${e.ligne} ${e.table} (${e.arg.replace(/\s+/g, ' ').slice(0, 60)})`;
}

// ---------------------------------------------------------------------------------------------
// Règles
// ---------------------------------------------------------------------------------------------
const SITES = { SITE_A: { acces_createur_autorise: false }, SITE_B: { acces_createur_autorise: true } };

const REGLES = {
  R1_liste(sql) {
    const l = listeMigration(sql);
    assert.strictEqual(new Set(l).size, l.length, 'doublon dans la liste de la migration');
    const manquantes = REFERENCE.filter(x => !l.includes(x));
    const enTrop = l.filter(x => !REFERENCE.includes(x));
    assert.deepStrictEqual(manquantes, [], `colonnes de la référence absentes : ${manquantes.join(', ')}`);
    assert.deepStrictEqual(enTrop, [], `colonnes hors référence : ${enTrop.join(', ')}`);
    assert.ok(!l.some(x => /^(shifts|mission_catalog)\./.test(x)), 'défauts déjà retirés repris');
  },
  R2_defauts(sql) {
    const s = sansCommentaires(sql);
    assert.ok(/if v_defaut is not null then\s*execute format\('alter table public\.%I alter column %I drop default', v_ligne\.table_nom, v_ligne\.colonne\);/.test(s), 'drop default non conditionnel ou absent');
    assert.ok(/if not found then\s*raise exception 'MULTISITE a3 : colonne/.test(s), 'colonne absente tolérée');
    assert.ok(/where a\.attrelid = to_regclass\(format\('public\.%I', v_ligne\.table_nom\)\)\s*and a\.attname = v_ligne\.colonne\s*and not a\.attisdropped;/.test(s), 'lecture du défaut mal ciblée');
    assert.ok(/if v_gardes <> 54 then\s*raise exception/.test(s), 'compte de gardes non vérifié');
  },
  R3_garde(sql) {
    const juger = construireGarde(sql);
    assert.ok(juger, 'fonction de garde absente');
    const C = (o) => Object.assign({ op: 'INSERT', ancien: null, uid: 'u1', role: 'authenticated', compte: 'SITE_A', createur: false, sites: SITES }, o);
    // Ligne sans site.
    assert.strictEqual(juger(C({ nouveau: null })), 'refus-23502', 'ligne sans site acceptée (compte)');
    assert.strictEqual(juger(C({ nouveau: null, uid: null, role: 'service_role' })), 'refus-23502', 'ligne sans site acceptée (service_role)');
    assert.strictEqual(juger(C({ nouveau: '  ' })), 'refus-23502', 'site vide accepté');
    // Son site.
    assert.strictEqual(juger(C({ nouveau: 'SITE_A' })), 'ok', 'écriture sur son site refusée');
    // Un autre site.
    assert.strictEqual(juger(C({ nouveau: 'SITE_B' })), 'refus-42501', 'écriture sur un autre site acceptée');
    assert.strictEqual(juger(C({ nouveau: 'SITE_B', compte: null })), 'refus-42501', 'compte sans site accepté');
    // Créateur : accord du site visé, et de lui seul.
    assert.strictEqual(juger(C({ nouveau: 'SITE_B', createur: true })), 'ok', 'créateur refusé sur un site qui a donné son accord');
    assert.strictEqual(juger(C({ compte: 'SITE_B', nouveau: 'SITE_A', createur: true })), 'refus-42501', 'créateur accepté sur un site sans accord');
    assert.strictEqual(juger(C({ nouveau: 'SITE_C', createur: true })), 'refus-42501', 'accord d\'un autre site suffit au créateur');
    // Sans compte.
    assert.strictEqual(juger(C({ nouveau: 'SITE_B', uid: null, role: 'service_role', compte: null })), 'ok', 'service_role refusé avec un site');
    assert.strictEqual(juger(C({ nouveau: 'SITE_B', uid: null, role: 'postgres', compte: null })), 'ok', 'postgres (tâche planifiée) refusé avec un site');
    // UPDATE.
    assert.strictEqual(juger(C({ op: 'UPDATE', ancien: 'SITE_B', nouveau: 'SITE_B' })), 'ok', 'mise à jour sans changement de site rejugée');
    assert.strictEqual(juger(C({ op: 'UPDATE', ancien: 'SITE_A', nouveau: 'SITE_B' })), 'refus-42501', 'déplacement vers un autre site accepté');
    assert.strictEqual(juger(C({ op: 'UPDATE', ancien: 'SITE_A', nouveau: null })), 'refus-23502', 'site effacé en mise à jour accepté');
    assert.strictEqual(juger(C({ op: 'UPDATE', ancien: null, nouveau: null })), 'refus-23502', 'ligne historique sans site laissée sans site');
  },
  R4_pose(sql) {
    const s = sansCommentaires(sql);
    assert.ok(/execute format\('drop trigger if exists zz_nexus_site_garde on public\.%I', v_ligne\.table_nom\);\s*execute format\(\s*'create trigger zz_nexus_site_garde before insert or update on public\.%I '\s*'for each row execute function public\.nexus_garde_site_ligne\(%L\)',\s*v_ligne\.table_nom, v_ligne\.colonne\);/.test(s), 'pose du déclencheur non conforme (nom zz_, insert et update, par ligne, colonne en argument, drop if exists)');
    // Le nom passe après les déclencheurs BEFORE connus (ordre alphabétique).
    const nom = (s.match(/create trigger (\w+) before/) || [])[1] || '';
    for (const autre of ['shifts_site_unique', 'nexus_shifts_avant_insertion', 'trg_fdj', 'set_updated_at', 'tg_', 'trigger_']) {
      assert.ok(nom > autre, `« ${nom} » passerait avant « ${autre} »`);
    }
  },
  R5_securite(sql) {
    const g = corpsGarde(sql);
    assert.ok(g, 'fonction de garde absente');
    assert.ok(/security definer/.test(g.entete), 'garde sans security definer');
    assert.ok(/set search_path = public, pg_temp/.test(g.entete), 'garde sans search_path fixé');
    assert.ok(/revoke execute on function public\.nexus_garde_site_ligne\(\) from public, anon, authenticated;/.test(sansCommentaires(sql)), 'EXECUTE non retiré');
  },
  R6_ecrivains(sql, pages) {
    const tous = ecrivains(pages);
    assert.ok(tous.length > 60, `recensement trop court (${tous.length}) : le motif ne lit plus le code`);
    const sansSite = tous.map(e => portePasLeSite(pages, e)).filter(Boolean);
    assert.deepStrictEqual(sansSite, [], `écrivains sans site :\n    ${sansSite.join('\n    ')}`);
  },
  R7_forme(sql) {
    const s = sansCommentaires(sql);
    assert.ok(/^\s*begin;\s*\n\s*set local lock_timeout = '\d+s';/m.test(s), 'begin + lock_timeout absent');
    assert.ok(/commit;\s*$/.test(s.trim() + '\n'), 'commit final absent');
    assert.ok(!/create function/.test(s), 'create function sans or replace');
    assert.ok(!/\b(insert into|update public\.|delete from|truncate)\b/i.test(s), 'la migration touche des données');
    assert.ok(!/alter column \S+ set default/i.test(s), 'un défaut est reposé');
  },
};

const PAGES = lirePages();

// ---------------------------------------------------------------------------------------------
// Mutants : sur la migration (s) ou sur les pages (p). Chacun doit rougir la règle visée.
// ---------------------------------------------------------------------------------------------
const remplacerPage = (f, a, b) => p => Object.assign({}, p, { [f]: p[f].replace(a, b) });
const MUTANTS = [
  ['R1', 'une colonne retirée de la liste', { s: s => s.replace("      ('fdj_recall_alerts', 'site'),\n", '') }],
  ['R1', 'une colonne hors référence ajoutée', { s: s => s.replace("      ('carburant_releves', 'site')\n", "      ('carburant_releves', 'site'),\n      ('shifts', 'site')\n") }],
  ['R1', 'mauvaise colonne pour employees', { s: s => s.replace("('employees', 'site_id')", "('employees', 'site')") }],
  ['R1', 'doublon', { s: s => s.replace("      ('pointages', 'site'),\n", "      ('pointages', 'site'),\n      ('pointages', 'site'),\n") }],
  ['R2', 'drop default inconditionnel', { s: s => s.replace('if v_defaut is not null then\n      execute', 'if true then\n      execute') }],
  ['R2', 'colonne absente tolérée', { s: s => s.replace("if not found then\n      raise exception 'MULTISITE a3 : colonne", "if false then\n      raise exception 'MULTISITE a3 : colonne") }],
  ['R2', 'compte de gardes non vérifié', { s: s => s.replace('if v_gardes <> 54 then', 'if false then') }],
  ['R3', 'ligne sans site acceptée', { s: s => s.replace('if v_site is null then\n    raise exception', 'if false then\n    raise exception') }],
  ['R3', 'site vide accepté', { s: s => s.replace("v_site := nullif(btrim(to_jsonb(NEW) ->> v_colonne), '');", 'v_site := to_jsonb(NEW) ->> v_colonne;') }],
  ['R3', 'comparaison au site du compte retirée', { s: s => s.replace('if v_compte is not null and v_compte = v_site then', 'if true then') }],
  ['R3', 'créateur sans accord du site', { s: s => s.replace('and s.acces_createur_autorise = true', '') }],
  ['R3', 'accord d\'un autre site suffit', { s: s => s.replace('where s.site_id = v_site and', 'where') }],
  ['R3', 'créateur retiré', { s: s => s.replace('if public.je_suis_createur()\n     and exists', 'if false\n     and exists') }],
  ['R3', 'service_role rejugé sur le site du compte', { s: s => s.replace("if auth.uid() is null or auth.role() = 'service_role' then\n    return NEW;", "if false then\n    return NEW;") }],
  ['R3', 'UPDATE inchangé rejugé', { s: s => s.replace('if v_ancien is not distinct from v_site then', 'if false then') }],
  ['R3', 'UPDATE : toute mise à jour passe', { s: s => s.replace('if v_ancien is not distinct from v_site then', 'if true then') }],
  ['R3', 'refus final retiré', { s: s => s.replace(/raise exception 'Écriture refusée sur % : le site « % » n''est pas celui de votre compte\.', TG_TABLE_NAME, v_site\n    using errcode = '42501';\n/, 'return NEW;\n') }],
  ['R4', 'nom sans zz_ (passe avant les autres)', { s: s => s.replace(/zz_nexus_site_garde/g, 'nexus_site_garde') }],
  ['R4', 'insert seulement', { s: s => s.replace('before insert or update on', 'before insert on') }],
  ['R4', 'drop trigger if exists retiré (non idempotent)', { s: s => s.replace("execute format('drop trigger if exists zz_nexus_site_garde on public.%I', v_ligne.table_nom);", '') }],
  ['R4', 'par instruction au lieu de par ligne', { s: s => s.replace("'for each row execute", "'for each statement execute") }],
  ['R5', 'security invoker', { s: s => s.replace('language plpgsql\nsecurity definer\nset search_path = public, pg_temp\nas $$\ndeclare\n  v_colonne', 'language plpgsql\nsecurity invoker\nset search_path = public, pg_temp\nas $$\ndeclare\n  v_colonne') }],
  ['R5', 'search_path non fixé', { s: s => s.replace('security definer\nset search_path = public, pg_temp\nas $$\ndeclare\n  v_colonne', 'security definer\nas $$\ndeclare\n  v_colonne') }],
  ['R5', 'EXECUTE gardé par authenticated', { s: s => s.replace('from public, anon, authenticated;', 'from public, anon;') }],
  ['R6', 'Assignations sans site_id (le défaut d\'origine)', { p: remplacerPage('NEXUS-Assignations-v1.html', '      site_id: employeeCourant.site_id,\n', '') }],
  ['R6', 'Missions : complétion sans site_id', { p: remplacerPage('NEXUS-Missions-v1.html', /site_id: SITE_ACTUEL/g, 'x_id: SITE_ACTUEL') }],
  ['R6', 'nouvel écrivain sans site', { p: p => Object.assign({}, p, { 'NEXUS-Mutant-v1.html': "nexusClient.from('pointages').insert({ employee_id: e.id });" }) }],
  ['R6', 'FDJ : lignes de référence dérivées sans site (saut .map)', { p: remplacerPage('NEXUS-FDJ-Manager-v1.html', 'site: siteId, game_id: j.id,', 'game_id: j.id,') }],
  ['R6', 'file hors ligne Inventaire sans site', { p: remplacerPage('NEXUS-Inventaire-v1.html', /site: employeeCourant\.site_id/g, 'lieu: employeeCourant.site_id') }],
  ['R7', 'lock_timeout retiré', { s: s => s.replace("set local lock_timeout = '5s';", '') }],
  ['R7', 'commit retiré', { s: s => s.replace(/commit;\s*$/, '') }],
  ['R7', 'défaut reposé', { s: s => s.replace("execute format('alter table public.%I alter column %I drop default'", "execute format('alter table public.%I alter column %I set default ''x'''") }],
];

function rouge(regle, sql, pages) {
  const f = Object.entries(REGLES).find(([k]) => k.startsWith(regle + '_'))[1];
  try { f(sql, pages); return false; } catch (e) { return true; }
}

// 1. Le texte réel passe toutes les règles.
for (const [nom, f] of Object.entries(REGLES)) {
  f(SOURCE, PAGES);
  console.log(`  ✓ ${nom}`);
}

// 2. Chaque règle a au moins un mutant, et chaque mutant la rougit.
for (const r of Object.keys(REGLES).map(k => k.split('_')[0])) {
  assert.ok(MUTANTS.some(([rr]) => rr === r), `${r} : aucun mutant`);
}
for (const [r, nom, m] of MUTANTS) {
  const sql = m.s ? m.s(SOURCE) : SOURCE;
  const pages = m.p ? m.p(PAGES) : PAGES;
  assert.ok(sql !== SOURCE || JSON.stringify(pages) !== JSON.stringify(PAGES), `mutant sans effet : ${nom}`);
  assert.ok(rouge(r, sql, pages), `mutant survivant (${r}) : ${nom}`);
  console.log(`  ✓ mutant tué (${r}) : ${nom}`);
}

console.log('\ntest_multisite_a3_defauts_site_20261217 : OK');
