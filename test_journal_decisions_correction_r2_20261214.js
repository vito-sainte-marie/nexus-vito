// Correction de l'historique R2 de journal_decisions (Guardian #409, 7715509320 ; request-20).
// Épreuves statiques sur la migration de la table de traces, le script de correction, le script
// inverse, le jeu d'essai fictif et le mode d'emploi. Chaque garde est ensuite retirée (mutant) :
// l'épreuve doit rougir, sinon elle ne garde rien.
// Aucune base n'est contactée : l'essai réel est joué par Guardian sur NEXUS Test.
const fs = require('fs');
const path = require('path');

const racine = __dirname;
const F = {
  mig: 'supabase/migrations/20261214180000_journal_decisions_corrections.sql',
  cor: 'supabase/repairs/20261214_journal_decisions_correction_r2.sql',
  ann: 'supabase/repairs/20261214_journal_decisions_correction_r2_annulation.sql',
  jeu: 'supabase/recette-jeux/20261214_jeu_essai_correction_r2.sql',
  doc: 'docs/conception/cockpit/essai-correction-historique-r2.md',
};
const ORIGINAL = {};
for (const [k, rel] of Object.entries(F)) ORIGINAL[k] = fs.readFileSync(path.join(racine, rel), 'utf8');

// Code seul : sans les commentaires de ligne SQL.
const code = s => s.split('\n').filter(l => !/^\s*--/.test(l)).join('\n');
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const FICTIF = /^00000000-e55a-4000-8000-0000000000a[1-5]$/i;
const echapper = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function ok(cond, msg) { if (!cond) throw new Error(msg); }

// Identifiants réels : lus dans le défaut du script de correction, seul fichier autorisé à les porter.
function idsReels(cor) {
  const m = code(cor).match(/^\\set ids '\{([^}]*)\}'$/m);
  return m ? m[1].split(',').map(x => x.trim()) : [];
}

// Valeurs du jeu d'essai : ventes T1 et T2 par article, montant actuel par décision.
function jeuValeurs(jeu) {
  const ventes = {};
  for (const m of code(jeu).matchAll(/\('(ESSAI R2 [A-Z])', date '(\d{4}-\d{2}-\d{2})', date '\d{4}-\d{2}-\d{2}',\s*(\d+(?:\.\d+)?)::numeric\)/g)) {
    const v = ventes[m[1]] || (ventes[m[1]] = { t1: 0, t2: 0 });
    if (m[2] === '2026-01-01') v.t1 += Number(m[3]); else if (m[2] === '2026-04-01') v.t2 += Number(m[3]);
  }
  const decisions = [];
  for (const m of code(jeu).matchAll(/\('([0-9a-f-]{36})', 'nexus-station-test', '[^']*', 'R2-BAISSE', '[^']*', '[^']*', (\d+(?:\.\d+)?), '(ESSAI R2 [A-Z])'/g)) {
    decisions.push({ id: m[1], impact: Number(m[2]), article: m[3] });
  }
  return { ventes, decisions };
}

// ---------------------------------------------------------------------------------------------
// Les épreuves. Chacune lit l'ensemble S des textes ; les mutants les rejouent sur S modifié.
// ---------------------------------------------------------------------------------------------
const EPREUVES = [
  // --- Migration : table de traces sans écriture applicative ---
  ['migration : RLS activée sur la table de traces', S => {
    ok(/^alter table public\.journal_decisions_corrections enable row level security;$/m.test(code(S.mig)), 'enable row level security absent');
  }],
  ['migration : aucune politique INSERT, UPDATE, DELETE ni ALL ; une seule politique, en lecture', S => {
    const c = code(S.mig);
    const pols = c.match(/create policy[\s\S]*?;/gi) || [];
    ok(pols.length === 1, pols.length + ' politiques au lieu de 1');
    ok(/\bfor select to authenticated\b/i.test(pols[0]), 'la politique n\'est pas « for select to authenticated »');
    ok(!/\bfor\s+(insert|update|delete|all)\b/i.test(c), 'politique d\'écriture présente');
    ok(!/with check/i.test(pols[0]), 'with check sur une politique de lecture');
  }],
  ['migration : lecture limitée au manager et au gérant du site', S => {
    const p = (code(S.mig).match(/create policy[\s\S]*?;/i) || [''])[0];
    ok(/site = \(select current_employee_site_id\(\)\)/.test(p), 'filtre de site absent');
    ok(/\(select current_employee_role\(\)\) = any \(array\['manager', 'gerant'\]\)/.test(p), 'filtre de rôle absent ou élargi');
  }],
  ['migration : revoke explicites pour public, anon et authenticated', S => {
    const c = code(S.mig);
    for (const r of ['public', 'anon', 'authenticated']) {
      ok(new RegExp('^revoke all on table public\\.journal_decisions_corrections from ' + r + ';$', 'm').test(c), 'revoke from ' + r + ' absent');
    }
  }],
  ['migration : un seul grant, SELECT à authenticated, rien à anon', S => {
    const g = code(S.mig).match(/^\s*grant [^;]*;/gim) || [];
    ok(g.length === 1, g.length + ' grants au lieu de 1');
    ok(/^grant select on table public\.journal_decisions_corrections to authenticated;$/.test(g[0].trim()), 'grant inattendu : ' + g[0]);
    const iRev = code(S.mig).indexOf('from authenticated;');
    ok(iRev >= 0 && code(S.mig).indexOf(g[0].trim()) > iRev, 'le grant doit suivre les revoke');
  }],
  ['migration : schéma de la trace (colonnes demandées, annulation par marquage, une trace active)', S => {
    const c = code(S.mig);
    for (const col of ['site', 'decision_id', 'champ', 'valeur_avant', 'valeur_apres', 'formule',
      'periode_precedente_debut', 'periode_precedente_fin', 'periode_actuelle_debut', 'periode_actuelle_fin',
      'ca_precedent', 'ca_actuel', 'motif', 'auteur', 'cree_le', 'annule_le', 'annule_motif', 'annule_par']) {
      ok(new RegExp('^\\s+' + col + '\\s', 'm').test(c), 'colonne ' + col + ' absente');
    }
    ok(/references public\.journal_decisions\(id\)(?! on delete)/.test(c), 'clé étrangère vers journal_decisions absente (ou en cascade)');
    ok(/create unique index if not exists journal_decisions_corrections_une_active\s+on public\.journal_decisions_corrections \(decision_id, champ\)\s+where annule_le is null;/.test(c),
      'index unique partiel des traces actives absent');
  }],
  ['migration : aucune donnée touchée', S => {
    const c = code(S.mig);
    ok(!/\b(insert into|update public\.|delete from|truncate)\b/i.test(c), 'écriture de données dans la migration');
  }],

  // --- Scripts : psql, transaction, emplacement ---
  ['scripts : ON_ERROR_STOP posé en tête de chacun des trois scripts', S => {
    for (const k of ['cor', 'ann', 'jeu']) {
      const premiere = code(S[k]).split('\n').find(l => l.trim() !== '');
      ok(premiere === '\\set ON_ERROR_STOP on', F[k] + ' : première instruction « ' + premiere + ' »');
    }
  }],
  ['scripts : une transaction unique, begin puis commit (rollback en essai à blanc)', S => {
    for (const k of ['cor', 'ann', 'jeu']) {
      const c = code(S[k]);
      ok((c.match(/^begin;$/gm) || []).length === 1, F[k] + ' : begin; absent ou multiple');
      ok((c.match(/^commit;$/gm) || []).length === 1, F[k] + ' : commit; absent ou multiple');
      ok(c.indexOf('begin;') < c.indexOf('do $$'), F[k] + ' : le bloc précède begin');
    }
    for (const k of ['cor', 'ann']) {
      ok(/^\\if :a_blanc\n\\echo [^\n]*\nrollback;\n\\else\ncommit;\n\\endif\s*$/m.test(code(S[k])), F[k] + ' : fin « a_blanc → rollback, sinon commit » absente');
    }
  }],
  ['scripts : les données ne passent pas par les migrations', S => {
    ok(F.cor.startsWith('supabase/repairs/') && F.ann.startsWith('supabase/repairs/') && F.jeu.startsWith('supabase/recette-jeux/'), 'emplacement');
    const migs = fs.readdirSync(path.join(racine, 'supabase/migrations'));
    ok(!migs.some(f => /correction_r2|jeu_essai_correction/.test(f)), 'un script de données est dans supabase/migrations');
    for (const k of ['cor', 'ann']) ok(!/\bcreate (table|policy|index)|\balter table|\bgrant\b|\brevoke\b/i.test(code(S[k])), F[k] + ' : DDL dans un script de données');
  }],

  // --- Correction ---
  ['correction : impact_eur actuel = CA T1 - CA T2 à 0,01 près, sinon refus', S => {
    ok(/if abs\(r\.impact_eur - \(v_ca1 - v_ca2\)\) > 0\.01 then\s+raise exception/.test(code(S.cor)), 'contrôle à 0,01 absent');
  }],
  ['correction : CA relus dans products par site, catégorie, article et période exacte', S => {
    const c = code(S.cor);
    for (const [t, d, f] of [['1', '2026-01-01', '2026-03-31'], ['2', '2026-04-01', '2026-06-30']]) {
      ok(c.includes("c_t" + t + "_debut   constant date := date '" + d + "'") && c.includes("c_t" + t + "_fin     constant date := date '" + f + "'"), 'bornes T' + t);
      ok(new RegExp('select count\\(\\*\\), sum\\(p\\.ca\\) into v_n' + t + ', v_ca' + t + '\\s+from public\\.products p\\s+where p\\.site = v_site and p\\.categorie = r\\.categorie and p\\.article = r\\.article\\s+and p\\.periode_debut = c_t' + t + '_debut and p\\.periode_fin = c_t' + t + '_fin;').test(c), 'lecture CA T' + t);
    }
    ok(/if v_n1 = 0 or v_n2 = 0 then\s+raise exception/.test(c), 'refus sans ventes absent');
    ok(/if v_d1 <> 90 or v_d2 <> 91 then\s+raise exception/.test(c), 'durées 90 et 91 non vérifiées');
  }],
  ['correction : formule 4a-0 baisseCAMemeDuree, baisse positive exigée', S => {
    const c = code(S.cor);
    ok(/v_nouvelle := round\(v_ca1 \* v_d2 \/ v_d1 - v_ca2, 2\);/.test(c), 'formule absente ou altérée');
    ok(/c_formule\s+constant text := 'baisseCAMemeDuree \(4a-0\)/.test(c), 'libellé de formule');
    ok(/if v_nouvelle <= 0 then\s+[\s\S]{0,200}?raise exception/.test(c), 'refus d\'une baisse non positive absent');
  }],
  ['correction : trace écrite AVANT la mise à jour, update gardé par la valeur lue', S => {
    const c = code(S.cor);
    const iIns = c.indexOf('insert into public.journal_decisions_corrections');
    const iUpd = c.search(/update public\.journal_decisions\s+set/);
    ok(iIns > 0 && iUpd > 0 && iIns < iUpd, 'la trace doit précéder la mise à jour');
    ok(/update public\.journal_decisions\s+set impact_eur = v_nouvelle\s+where id = r\.id and impact_eur = r\.impact_eur;/.test(c), 'garde « impact_eur = valeur lue » absente');
    ok((c.match(/update public\.journal_decisions\b(?!_)/g) || []).length === 1, 'une seule mise à jour de journal_decisions attendue');
  }],
  ['correction : exactement 1 ligne par update, 4 au total', S => {
    const c = code(S.cor);
    ok(/c_nb_attendu constant int\s+:= 4;/.test(c), 'c_nb_attendu = 4 absent');
    ok(/and impact_eur = r\.impact_eur;\s+get diagnostics v_nb = row_count;\s+if v_nb <> 1 then\s+raise exception/.test(c), 'contrôle row_count = 1 absent');
    ok(/if v_total <> c_nb_attendu then\s+raise exception/.test(c), 'contrôle du total absent');
    ok(/if coalesce\(cardinality\(v_ids\), 0\) <> c_nb_attendu\s+or \(select count\(distinct x\) from unnest\(v_ids\) x\) <> c_nb_attendu then/.test(c), 'contrôle des 4 identifiants distincts absent');
  }],
  ['correction : empreintes des lignes, du reste du site et du total, comparées après', S => {
    const c = code(S.cor);
    ok((c.match(/md5\(string_agg\(\(to_jsonb\(j\) - 'impact_eur'\)::text, '\|' order by j\.id\)\)/g) || []).length === 2, 'empreinte des lignes hors impact_eur');
    ok((c.match(/md5\(coalesce\(string_agg\(to_jsonb\(j\)::text, '\|' order by j\.id\), ''\)\)\s+into v_nb_reste_a\w+, v_emp_reste_a\w+\s+from public\.journal_decisions j where j\.site = v_site and j\.id <> all \(v_ids\);/g) || []).length === 2, 'empreinte du reste du site');
    ok(/if v_emp_lignes_apres is distinct from v_emp_lignes_avant then\s+raise exception/.test(c), 'comparaison des lignes');
    ok(/if v_emp_reste_apres is distinct from v_emp_reste_avant or v_nb_reste_apres <> v_nb_reste_avant then\s+raise exception/.test(c), 'comparaison du reste');
    ok(/if v_nb_table_apres <> v_nb_table_avant then\s+raise exception/.test(c), 'comparaison du total');
  }],
  ['correction : refus d\'une seconde correction active, R2-BAISSE seule, un seul site', S => {
    const c = code(S.cor);
    ok(/if exists \(select 1 from public\.journal_decisions_corrections\s+where decision_id = any \(v_ids\) and champ = 'impact_eur' and annule_le is null\) then\s+raise exception/.test(c), 'refus de double correction absent');
    ok(/rule_id is distinct from 'R2-BAISSE'\) then\s+raise exception/.test(c), 'contrôle R2-BAISSE absent');
    ok(/if v_nb_sites <> 1 then\s+raise exception/.test(c), 'contrôle du site unique absent');
    ok(/perform 1 from public\.journal_decisions where id = any \(v_ids\) for update;/.test(c), 'verrou absent');
  }],
  ['correction et annulation : ni periode_reference_* ni ca_reference', S => {
    for (const k of ['cor', 'ann']) ok(!/periode_reference|ca_reference/.test(code(S[k])), F[k] + ' touche periode_reference_* ou ca_reference');
  }],

  // --- Annulation ---
  ['annulation : rétablit valeur_avant seulement là où la valeur corrigée est encore en place', S => {
    const c = code(S.ann);
    ok(/update public\.journal_decisions\s+set impact_eur = t\.valeur_avant\s+where id = t\.decision_id and impact_eur = t\.valeur_apres;\s+get diagnostics v_nb = row_count;\s+if v_nb <> 1 then\s+raise exception/.test(c), 'rétablissement non gardé');
    ok(/if v_total <> c_nb_attendu then\s+raise exception/.test(c), 'total non contrôlé');
    ok(/where j\.id = any \(v_ids\) and j\.impact_eur = d\.valeur_avant;\s+if v_nb <> c_nb_attendu then\s+raise exception/.test(c), 'retour exact non vérifié');
  }],
  ['annulation : marque la trace (pas de suppression), une seule fois', S => {
    const c = code(S.ann);
    ok(!/delete from/i.test(c), 'suppression dans le script inverse');
    ok(/update public\.journal_decisions_corrections\s+set annule_le = now\(\), annule_motif = v_motif, annule_par = v_auteur\s+where id = t\.id and annule_le is null;\s+get diagnostics v_nb = row_count;\s+if v_nb <> 1 then\s+raise exception/.test(c), 'marquage non gardé');
    ok(/and annule_le is null\) then\s+raise exception 'Refus : une trace active subsiste'/.test(c), 'trace active résiduelle non contrôlée');
  }],
  ['annulation : mêmes empreintes que la correction', S => {
    const c = code(S.ann);
    ok((c.match(/md5\(string_agg\(\(to_jsonb\(j\) - 'impact_eur'\)::text, '\|' order by j\.id\)\)/g) || []).length === 2, 'empreinte des lignes');
    ok(/if v_emp_lignes_apres is distinct from v_emp_lignes_avant then\s+raise exception/.test(c), 'comparaison des lignes');
    ok(/if v_emp_reste_apres is distinct from v_emp_reste_avant or v_nb_reste_apres <> v_nb_reste_avant then\s+raise exception/.test(c), 'comparaison du reste');
    ok(/if v_nb_table_apres <> v_nb_table_avant then\s+raise exception/.test(c), 'comparaison du total');
  }],
  ['annulation : identifiants obligatoires, aucun défaut', S => {
    const c = code(S.ann);
    ok(/^\\if :\{\?ids\}\n\\else\n\\set ids ''\n\\endif$/m.test(c), 'défaut vide absent');
    ok(/if v_ids_texte = '' then\s+raise exception/.test(c), 'refus de liste vide absent');
  }],

  // --- Identifiants ---
  ['identifiants réels : 4 distincts, dans le seul script de correction', S => {
    const reels = idsReels(S.cor);
    ok(reels.length === 4 && new Set(reels).size === 4, reels.length + ' identifiants réels par défaut');
    ok(reels.every(x => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x) && !FICTIF.test(x)), 'défaut mal formé ou fictif');
    for (const k of ['mig', 'ann', 'jeu', 'doc']) {
      for (const x of reels) ok(!S[k].includes(x), F[k] + ' porte un identifiant réel');
    }
    for (const x of reels) ok(!fs.readFileSync(__filename, 'utf8').includes(x), 'ce test porte un identifiant réel');
  }],
  ['jeu d\'essai et mode d\'emploi : uniquement des identifiants fictifs', S => {
    for (const k of ['jeu', 'doc']) {
      const ids = S[k].match(UUID) || [];
      ok(ids.length > 0, F[k] + ' : aucun identifiant');
      const autres = ids.filter(x => !FICTIF.test(x));
      ok(autres.length === 0, F[k] + ' : identifiant non fictif ' + autres[0]);
    }
    ok(!(S.ann.match(UUID) || []).length, F.ann + ' : identifiant en dur');
  }],

  // --- Jeu d'essai ---
  ['jeu d\'essai : site de Test seul, vérifié, sans suppression dans products', S => {
    const c = code(S.jeu);
    ok(/if not exists \(select 1 from public\.sites where site_id = 'nexus-station-test'\) then\s+raise exception/.test(c), 'garde de site absente');
    const sites = c.match(/'(vito-[a-z-]+|nexus-[a-z-]+)'/g) || [];
    ok(sites.every(s => s === "'nexus-station-test'"), 'site hors Test : ' + sites.find(s => s !== "'nexus-station-test'"));
    ok(!/delete from|truncate/i.test(c), 'suppression dans le jeu d\'essai (déclencheur produits_trigger_retrait)');
    ok(/where not exists \(\s+select 1 from public\.products p/.test(c), 'insertion products non idempotente');
  }],
  ['jeu d\'essai : 4 décisions conformes et 1 piège, recalculés depuis les ventes', S => {
    const { ventes, decisions } = jeuValeurs(S.jeu);
    ok(decisions.length === 5, decisions.length + ' décisions au lieu de 5');
    let conformes = 0, pieges = 0;
    for (const d of decisions) {
      const v = ventes[d.article];
      ok(v && v.t1 > 0 && v.t2 > 0, d.article + ' sans ventes T1/T2');
      if (Math.abs(d.impact - (v.t1 - v.t2)) <= 0.01) conformes++; else pieges++;
    }
    ok(conformes === 4 && pieges === 1, conformes + ' conformes, ' + pieges + ' piège');
    ok(/if v_ok <> 4 or v_piege <> 1 then\s+raise exception/.test(code(S.jeu)), 'auto-contrôle du jeu absent');
  }],
  ['mode d\'emploi : montants attendus = formule appliquée au jeu, piège nommé', S => {
    const { ventes, decisions } = jeuValeurs(S.jeu);
    const attendus = new Set();
    for (const d of decisions) {
      const v = ventes[d.article];
      if (Math.abs(d.impact - (v.t1 - v.t2)) > 0.01) {
        ok(new RegExp(echapper(d.id) + '[^|]*\\(ESSAI R2 [A-Z], piège\\)[^\\n]*\\| refus \\|').test(S.doc), 'ligne du piège absente du mode d\'emploi');
        continue;
      }
      const a = (Math.round((v.t1 * 91 / 90 - v.t2) * 100) / 100).toFixed(2);
      attendus.add(a);
      ok(new RegExp(echapper(d.id) + '[^\\n]*\\| ' + echapper(a) + ' \\|').test(S.doc), 'valeur attendue ' + a + ' absente pour ' + d.id);
    }
    const decimaux = S.doc.match(/\b\d+\.\d{2}\b/g) || [];
    const hors = decimaux.filter(x => !attendus.has(x));
    ok(hors.length === 0, 'montant du mode d\'emploi sans origine dans le jeu : ' + hors[0]);
    for (const etape of ['Migration sur Test', 'Preuve des droits', 'Jeu d\'essai', 'Essai du refus', 'Correction', 'Second passage refusé', 'Annulation']) {
      ok(S.doc.includes('**' + etape), 'étape « ' + etape + ' » absente');
    }
    ok(/has_table_privilege/.test(S.doc) && /pg_policies/.test(S.doc) && /RESULTAT \(annule\)/.test(S.doc), 'preuve des droits incomplète');
  }],

  // --- Dépôt public ---
  ['aucun montant dans la migration ni dans les scripts de correction', S => {
    const PERMIS = new Set(['0', '1', '2', '3', '4', '5', '90', '91', '0.01']);
    for (const k of ['mig', 'cor', 'ann']) {
      const nettoye = S[k]
        .replace(UUID, ' ')
        .replace(/\d{4}-\d{2}-\d{2}/g, ' ')
        .replace(/(?<!\d)\d{8,14}(?!\d)/g, ' ') // horodatages de migration, numéro de commentaire Guardian
        .replace(/request-\d+|#\d+/g, ' ')      // références du rail et des issues
        .replace(/\b0,01\b/g, ' ')
        .replace(/\b\d{1,2}\/\d{1,2}(\/\d{4})?\b/g, ' ');
      const nombres = nettoye.match(/(?<![\w.])\d+(?:[.,]\d+)?(?![\w.])/g) || [];
      const hors = nombres.filter(x => !PERMIS.has(x));
      ok(hors.length === 0, F[k] + ' : nombre suspect ' + hors[0]);
    }
  }],
  ['aucun nom d\'article : les scripts ne citent aucun article, le jeu seulement « ESSAI R2 »', S => {
    for (const k of ['mig', 'cor', 'ann']) ok(!/article\s*=\s*'/.test(code(S[k])), F[k] + ' cite un article');
    const libelles = [...code(S.jeu).matchAll(/'(ESSAI R2[^']*|[A-Z][A-Z0-9 ]{3,})'/g)].map(m => m[1]);
    const hors = libelles.filter(l => !/^ESSAI R2( [A-Z])?$/.test(l) && !/^R2-BAISSE$|^LIVE-R2-/.test(l) && !/^À SURVEILLER$/.test(l));
    ok(hors.length === 0, 'libellé inattendu dans le jeu : ' + hors[0]);
  }],
  ['aucun libellé ?v= figé dans les fichiers du lot', S => {
    for (const k of Object.keys(F)) ok(!/\?v=/.test(S[k]), F[k] + ' contient ?v=');
  }],
];

function jouer(S) {
  const rouges = [];
  for (const [nom, fn] of EPREUVES) {
    try { fn(S); } catch (e) { rouges.push(nom + ' : ' + e.message); }
  }
  return rouges;
}

let echecs = 0;
console.log('Épreuves sur les fichiers du lot');
for (const [nom, fn] of EPREUVES) {
  try { fn(ORIGINAL); console.log('  ok   ' + nom); }
  catch (e) { echecs++; console.log('  FAIL ' + nom + '\n       ' + e.message); }
}

// ---------------------------------------------------------------------------------------------
// Mutants : chaque garde retirée doit faire rougir au moins une épreuve.
// ---------------------------------------------------------------------------------------------
const reels = idsReels(ORIGINAL.cor);
const blocUpdate = ORIGINAL.cor.match(/    update public\.journal_decisions\n[\s\S]*?v_total := v_total \+ v_nb;\n/);
const blocInsert = ORIGINAL.cor.match(/    insert into public\.journal_decisions_corrections\n[\s\S]*?c_motif, v_auteur\);\n/);
const MUTANTS = [
  ['RLS retirée', 'mig', 'alter table public.journal_decisions_corrections enable row level security;\n', ''],
  ['politique ouverte à toutes les commandes', 'mig', 'for select to authenticated', 'for all to authenticated'],
  ['politique d\'insertion ajoutée', 'mig', '-- Pas de politique INSERT', "create policy ecriture on public.journal_decisions_corrections for insert to authenticated with check (true);\n-- Pas de politique INSERT"],
  ['filtre de rôle retiré', 'mig', "\n    and (select current_employee_role()) = any (array['manager', 'gerant'])", ''],
  ['filtre de site retiré', 'mig', 'site = (select current_employee_site_id())\n    and ', ''],
  ['revoke from public retiré', 'mig', 'revoke all on table public.journal_decisions_corrections from public;\n', ''],
  ['revoke from anon retiré', 'mig', 'revoke all on table public.journal_decisions_corrections from anon;\n', ''],
  ['revoke from authenticated retiré', 'mig', 'revoke all on table public.journal_decisions_corrections from authenticated;\n', ''],
  ['grant élargi à insert', 'mig', 'grant select on table', 'grant select, insert on table'],
  ['grant à anon ajouté', 'mig', 'grant select on table public.journal_decisions_corrections to authenticated;', 'grant select on table public.journal_decisions_corrections to authenticated;\ngrant select on table public.journal_decisions_corrections to anon;'],
  ['index des traces actives retiré', 'mig', 'create unique index if not exists journal_decisions_corrections_une_active', 'create index if not exists journal_decisions_corrections_une_active'],
  ['clé étrangère en cascade', 'mig', 'references public.journal_decisions(id)', 'references public.journal_decisions(id) on delete cascade'],
  ['migration qui corrige elle-même', 'mig', '-- Pas de politique INSERT', 'update public.journal_decisions set impact_eur = impact_eur;\n-- Pas de politique INSERT'],
  ['ON_ERROR_STOP retiré (correction)', 'cor', '\\set ON_ERROR_STOP on\n', ''],
  ['ON_ERROR_STOP retiré (annulation)', 'ann', '\\set ON_ERROR_STOP on\n', ''],
  ['ON_ERROR_STOP retiré (jeu d\'essai)', 'jeu', '\\set ON_ERROR_STOP on\n', ''],
  ['begin retiré (correction)', 'cor', '\nbegin;\n', '\n'],
  ['begin retiré (annulation)', 'ann', '\nbegin;\n', '\n'],
  ['rollback à blanc remplacé par commit', 'cor', '\nrollback;\n', '\ncommit;\n'],
  ['garde « impact_eur = valeur lue » retirée', 'cor', ' and impact_eur = r.impact_eur;', ';'],
  ['contrôle row_count = 1 neutralisé', 'cor', 'if v_nb <> 1 then', 'if false then'],
  ['contrôle du total de 4 neutralisé', 'cor', 'if v_total <> c_nb_attendu then', 'if false then'],
  ['nombre attendu porté à 5', 'cor', 'c_nb_attendu constant int  := 4;', 'c_nb_attendu constant int  := 5;'],
  ['contrôle à 0,01 retiré', 'cor', 'abs(r.impact_eur - (v_ca1 - v_ca2)) > 0.01', 'false'],
  ['tolérance élargie', 'cor', '(v_ca1 - v_ca2)) > 0.01', '(v_ca1 - v_ca2)) > 1'],
  ['refus sans ventes retiré', 'cor', 'if v_n1 = 0 or v_n2 = 0 then', 'if false then'],
  ['période T2 décalée', 'cor', "date '2026-06-30'", "date '2026-07-01'"],
  ['lecture CA sans filtre de site', 'cor', 'where p.site = v_site and p.categorie = r.categorie and p.article = r.article\n       and p.periode_debut = c_t1_debut', 'where p.categorie = r.categorie and p.article = r.article\n       and p.periode_debut = c_t1_debut'],
  ['formule inversée', 'cor', 'round(v_ca1 * v_d2 / v_d1 - v_ca2, 2)', 'round(v_ca1 * v_d1 / v_d2 - v_ca2, 2)'],
  ['formule renommée', 'cor', "'baisseCAMemeDuree (4a-0)", "'ecart brut"],
  ['baisse non positive acceptée', 'cor', 'if v_nouvelle <= 0 then', 'if false then'],
  ['empreinte des lignes non comparée', 'cor', 'if v_emp_lignes_apres is distinct from v_emp_lignes_avant then', 'if false then'],
  ['empreinte du reste non comparée', 'cor', 'if v_emp_reste_apres is distinct from v_emp_reste_avant or v_nb_reste_apres <> v_nb_reste_avant then', 'if false then'],
  ['total de la table non comparé', 'cor', 'if v_nb_table_apres <> v_nb_table_avant then', 'if false then'],
  ['empreinte des lignes incluant impact_eur', 'cor', "(to_jsonb(j) - 'impact_eur')::text", 'to_jsonb(j)::text'],
  ['double correction acceptée', 'cor', "and champ = 'impact_eur' and annule_le is null) then\n    raise exception", "and champ = 'impact_eur' and annule_le is null and false) then\n    raise exception"],
  ['contrôle R2-BAISSE retiré', 'cor', "rule_id is distinct from 'R2-BAISSE') then", "false) then"],
  ['contrôle du site unique retiré', 'cor', 'if v_nb_sites <> 1 then', 'if false then'],
  ['verrou retiré', 'cor', 'perform 1 from public.journal_decisions where id = any (v_ids) for update;\n', ''],
  ['ca_reference remplie', 'cor', 'set impact_eur = v_nouvelle\n', 'set impact_eur = v_nouvelle, ca_reference = v_ca1\n'],
  ['periode_reference remplie', 'ann', 'set impact_eur = t.valeur_avant\n', 'set impact_eur = t.valeur_avant, periode_reference_debut = null\n'],
  ['trace écrite après la mise à jour', 'cor', blocInsert && blocUpdate ? blocInsert[0] + '\n' + blocUpdate[0] : '#', blocInsert && blocUpdate ? blocUpdate[0] + blocInsert[0] + '\n' : '#'],
  ['trois identifiants réels par défaut', 'cor', reels.length ? ',' + reels[3] + '}' : '#', '}'],
  ['annulation : garde de la valeur corrigée retirée', 'ann', ' and impact_eur = t.valeur_apres;', ';'],
  ['annulation : row_count neutralisé', 'ann', 'if v_nb <> 1 then\n      raise exception \'Refus : ligne %', 'if false then\n      raise exception \'Refus : ligne %'],
  ['annulation : total neutralisé', 'ann', 'if v_total <> c_nb_attendu then', 'if false then'],
  ['annulation : suppression au lieu du marquage', 'ann', 'update public.journal_decisions_corrections\n       set annule_le = now(), annule_motif = v_motif, annule_par = v_auteur\n     where id = t.id and annule_le is null;', 'delete from public.journal_decisions_corrections where id = t.id;'],
  ['annulation : marquage répétable', 'ann', 'where id = t.id and annule_le is null;', 'where id = t.id;'],
  ['annulation : empreintes non comparées', 'ann', 'if v_emp_lignes_apres is distinct from v_emp_lignes_avant then', 'if false then'],
  ['annulation : retour exact non vérifié', 'ann', 'where j.id = any (v_ids) and j.impact_eur = d.valeur_avant;\n  if v_nb <> c_nb_attendu then', 'where j.id = any (v_ids) and j.impact_eur = d.valeur_avant;\n  if false then'],
  ['annulation : identifiants réels par défaut', 'ann', "\\set ids ''", "\\set ids '{" + reels.join(',') + "}'"],
  ['annulation : liste vide acceptée', 'ann', "if v_ids_texte = '' then", 'if false then'],
  ['jeu : identifiant réel', 'jeu', "('00000000-e55a-4000-8000-0000000000a1', 'nexus-station-test'", "('" + (reels[0] || 'x') + "', 'nexus-station-test'"],
  ['jeu : site réel', 'jeu', "'nexus-station-test', 'LIVE-R2-ESSAI R2|ESSAI R2 A'", "'vito-sainte-marie', 'LIVE-R2-ESSAI R2|ESSAI R2 A'"],
  ['jeu : garde de site retirée', 'jeu', "if not exists (select 1 from public.sites where site_id = 'nexus-station-test') then", 'if false then'],
  ['jeu : suppression dans products', 'jeu', '\ndo $$\ndeclare v_ok', "\ndelete from public.products where categorie = 'ESSAI R2';\ndo $$\ndeclare v_ok"],
  ['jeu : piège devenu conforme', 'jeu', "'Essai correction R2 (piège)', 250,", "'Essai correction R2 (piège)', 200,"],
  ['jeu : auto-contrôle retiré', 'jeu', 'if v_ok <> 4 or v_piege <> 1 then', 'if false then'],
  ['jeu : article réel', 'jeu', "'ESSAI R2 A', 'ESSAI R2', '2026-07-25', '09:00'", "'ESSAI R2 A', 'COCA COLA', '2026-07-25', '09:00'"],
  ['mode d\'emploi : valeur attendue fausse', 'doc', '| 111.11 |', '| 111.12 |'],
  ['mode d\'emploi : montant sans origine', 'doc', '## 6. Passage', 'Montant observé : 1234.56.\n\n## 6. Passage'],
  ['mode d\'emploi : identifiant réel', 'doc', '`00000000-e55a-4000-8000-0000000000a1` (ESSAI R2 A)', '`' + (reels[0] || 'x') + '` (ESSAI R2 A)'],
  ['mode d\'emploi : preuve des droits retirée', 'doc', 'has_table_privilege', 'has_privilege'],
  ['montant en commentaire de la correction', 'cor', '\\set ON_ERROR_STOP on\n', '\\set ON_ERROR_STOP on\n-- montant relevé : 1234.56\n'],
  ['montant en commentaire de la migration', 'mig', '-- Pas de politique INSERT', '-- impact relevé 987\n-- Pas de politique INSERT'],
  ['libellé ?v= figé', 'doc', '## 6. Passage', '<script src="x.js?v=12"></script>\n\n## 6. Passage'],
];

console.log('Mutants (chacun doit faire rougir au moins une épreuve)');
for (const [nom, k, de, vers] of MUTANTS) {
  const n = ORIGINAL[k].split(de).length - 1;
  if (n < 1) { echecs++; console.log('  FAIL mutant « ' + nom + ' » : motif introuvable dans ' + F[k]); continue; }
  const S = Object.assign({}, ORIGINAL, { [k]: ORIGINAL[k].split(de).join(vers) });
  const rouges = jouer(S);
  if (rouges.length === 0) { echecs++; console.log('  FAIL mutant « ' + nom + ' » survit'); }
  else console.log('  ok   mutant « ' + nom + ' » → ' + rouges[0].slice(0, 90));
}

console.log(echecs ? '\n' + echecs + ' échec(s)' : '\nToutes les épreuves et tous les mutants sont conformes.');
process.exit(echecs ? 1 : 0);
