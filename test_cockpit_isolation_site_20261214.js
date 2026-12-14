// Cockpit : isolation multisite (Guardian 7705857924). Chaque lecture ou écriture (.from, .rpc) de NEXUS-Cockpit-v2.html et des modules qu'il charge
// porte un filtre de site (site, site_id, p_site) ou figure dans la liste blanche commentée ci-dessous. Toute fonction SECURITY DEFINER appelée contrôle le site.
// Une lecture sans filtre fait rougir le test (mutants).
'use strict';
const fs = require('fs'), path = require('path');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }

const FICHIERS = ['NEXUS-Cockpit-v2.html', 'nexus-dates-courtes-donnees.js', 'nexus-conseiller-donnees.js', 'nexus-risques-donnees.js', 'nexus-station.js', 'nexus-ecarts-donnees.js', 'nexus-stock-moteur.js', 'nexus-reappro-stock-v1.js'];
// Filtre de site : .eq/.match/.in/.filter sur site ou site_id, argument p_site d'une RPC, ou site / site_id dans la charge utile d'une écriture.
const FILTRE = /\.(eq|match|in|filter)\(\s*['"](site|site_id)['"]|p_site|\bsite(_id)?\s*[:,}]/;

// Chaîne d'appels à partir de .from('x') / .rpc('x') : .select(...).eq(...)... jusqu'à la fin de la chaîne.
function appels(src) {
  // Nom littéral, ou constante (`.rpc(RPC, …)` avec `const RPC='…'` dans le même fichier).
  src = src.replace(/\.(from|rpc)\(\s*([A-Z][A-Z_]*)\s*([,)])/g, (t, k, c, fin) => { const d = src.match(new RegExp('const\\s+' + c + "\\s*=\\s*'([A-Za-z0-9_]+)'")); return d ? '.' + k + "('" + d[1] + "'" + fin : t; });
  const out = []; const re = /\.(from|rpc)\(\s*(['"])([A-Za-z0-9_]+)\2/g; let m;
  while ((m = re.exec(src))) {
    let i = m.index; const debut = i; let fin = i;
    while (i < src.length && src[i] === '.') {
      let j = i + 1; while (/[A-Za-z0-9_]/.test(src[j])) j++;
      let k = j; while (/\s/.test(src[k])) k++;
      if (src[k] !== '(') break;
      let d = 0, q = null, p = k;
      for (; p < src.length; p++) { const c = src[p]; if (q) { if (c === '\\') p++; else if (c === q) q = null; continue; } if (c === "'" || c === '"' || c === '`') { q = c; continue; } if (c === '(') d++; else if (c === ')') { d--; if (!d) { p++; break; } } }
      fin = p; i = p; while (/\s/.test(src[i])) i++;
    }
    out.push({ type: m[1], nom: m[3], texte: src.slice(debut, fin).replace(/\s+/g, ' '), ligne: src.slice(0, debut).split('\n').length });
  }
  return out;
}

// Liste blanche : appels sans filtre de site, chacun avec sa raison (vérifiée plus bas quand elle l'est par un test).
const LISTE_BLANCHE = [
  { fichier: 'NEXUS-Cockpit-v2.html', nom: 'journal_decisions', marque: "insert(row)", raison: "écriture : la ligne `row` porte `site: SITE_ACTUEL` (vérifié ci-dessous) ; RLS d'insertion par site" },
  { fichier: 'NEXUS-Cockpit-v2.html', nom: 'import_cadence_etat', marque: "rpc('import_cadence_etat')", raison: "RPC SECURITY DEFINER sans argument : elle lit le site de l'employé (current_employee_site_id) et réserve la lecture aux managers (vérifié ci-dessous)" },
  { fichier: 'NEXUS-Cockpit-v2.html', nom: 'rappels', marque: ".update({ fait: true", raison: "mise à jour par `id` sous RLS (écriture manager ou gérant du site)" },
  { fichier: 'NEXUS-Cockpit-v2.html', nom: 'audits_caisse', marque: ".update({ commentaire", raison: "mise à jour par `id` sous RLS (justification d'un écart de caisse du site)" },
  { fichier: 'nexus-dates-courtes-donnees.js', nom: 'dates_courtes_prevention_pertes', marque: "rpc('dates_courtes_prevention_pertes')", raison: "RPC SECURITY DEFINER sans argument : elle dérive le site du compte (auth.uid puis employees) et refuse hors gestion (vérifié plus bas, RPC_SITE_DU_COMPTE)" },
  { fichier: 'nexus-risques-donnees.js', nom: 'risque_traiter', marque: "rpc('risque_traiter'", raison: "RPC SECURITY DEFINER par `id` de signal : refuse un signal d'un autre site (vérifié ci-dessous)" },
  { fichier: 'nexus-risques-donnees.js', nom: 'fdj_cash_controls', marque: ".in('shift_id'", raison: "lecture par `shift_id` issus de fdj_shifts déjà filtrés par site ; RLS `site = current_employee_site_id()` sur fdj_cash_controls" },
  { fichier: 'nexus-station.js', nom: 'v_planning_officiel', marque: ".eq('employee_id'", raison: "vue `security_invoker` (droits de l'appelant), filtrée par l'employé authentifié et le jour" },
];

function analyser(sources) {
  const sans = [], blanchesVues = new Set();
  Object.keys(sources).forEach((f) => appels(sources[f]).forEach((a) => {
    if (FILTRE.test(a.texte)) return;
    const idx = LISTE_BLANCHE.findIndex((b) => b.fichier === f && b.nom === a.nom && a.texte.includes(b.marque));
    if (idx >= 0) blanchesVues.add(idx); else sans.push(f + ':' + a.ligne + ' ' + a.type + ' ' + a.nom);
  }));
  return { sans, blanchesInutiles: LISTE_BLANCHE.map((b, i) => (blanchesVues.has(i) ? null : b.nom)).filter(Boolean) };
}

// Fonctions SECURITY DEFINER appelées : leur dernière définition contrôle le site.
// Lot 2d : RPC SECURITY DEFINER sans argument de site, qui dérive le site du COMPTE par `auth.uid()` puis `employees` et refuse hors gestion ; vérifiée par son corps plus bas.
const RPC_SITE_DU_COMPTE = ['dates_courtes_prevention_pertes'];
function definerControle(sqlParNom) {
  const fautes = [];
  Object.keys(sqlParNom).forEach((nom) => { const sql = sqlParNom[nom]; if (!/security definer/i.test(sql)) return; if (RPC_SITE_DU_COMPTE.includes(nom)) return; if (!/current_employee_site_id\(\)|nexus_site_autorise\(/.test(sql)) fautes.push(nom); });
  return fautes;
}
function derniereDefinition(nom) {
  const dir = path.join(__dirname, 'supabase/migrations');
  const fichiers = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().reverse();
  for (const f of fichiers) {
    const t = fs.readFileSync(path.join(dir, f), 'utf8'); const i = t.search(new RegExp('function\\s+(?:public\\.)?' + nom + '\\s*\\(', 'i'));
    if (i < 0) continue;
    const fin = t.indexOf('$$;', t.indexOf('$$', i) + 2); return { fichier: f, sql: t.slice(i, fin > 0 ? fin : undefined) };
  }
  return null;
}

console.log('Cockpit : isolation multisite des lectures et écritures');
const SRC = {}; FICHIERS.forEach((f) => { SRC[f] = lire(f); });
const tous = Object.keys(SRC).reduce((s, f) => s + appels(SRC[f]).length, 0);
ok(tous >= 45, tous + ' appels .from( / .rpc( recensés dans ' + FICHIERS.length + ' fichiers');
const A = analyser(SRC);
ok(A.sans.length === 0, 'chaque appel porte un filtre de site ou figure dans la liste blanche (sans filtre : ' + A.sans.join(' ; ') + ')');
ok(A.blanchesInutiles.length === 0, 'la liste blanche ne contient que des appels qui existent encore (inutiles : ' + A.blanchesInutiles.join(', ') + ')');
const j = (SRC['NEXUS-Cockpit-v2.html'].match(/async function enregistrerJournalDecision[\s\S]*?const \{ error \} = await nexusClient\.from\('journal_decisions'\)\.insert\(row\)/) || [''])[0];
ok(/site: SITE_ACTUEL/.test(j), 'journal_decisions : la ligne écrite porte site: SITE_ACTUEL');
ok(/\.from\('rappels'\)\.insert\(\{[^}]*site: SITE_ACTUEL/.test(SRC['NEXUS-Cockpit-v2.html']), 'rappels : l\'insertion porte site: SITE_ACTUEL');
// RPC SECURITY DEFINER réellement appelées par la page et ses modules.
const RPC_APPELEES = [...new Set(Object.keys(SRC).flatMap((f) => appels(SRC[f]).filter((a) => a.type === 'rpc').map((a) => a.nom)))];
const SQL = {}; RPC_APPELEES.forEach((nom) => { const d = derniereDefinition(nom); if (d) SQL[nom] = d.sql; });
ok(Object.keys(SQL).length >= 5, Object.keys(SQL).length + ' RPC appelées retrouvées dans les migrations : ' + Object.keys(SQL).join(', '));
['import_cadence_etat', 'risque_traiter', 'risque_enregistrer_observations', 'nexus_stock_lire_etat'].forEach((nom) => ok(SQL[nom] && /security definer/i.test(SQL[nom]), nom + ' est SECURITY DEFINER et appelée par Cockpit ou ses modules'));
RPC_SITE_DU_COMPTE.forEach((nom) => ok(SQL[nom] && /auth\.uid\(\)/.test(SQL[nom]) && /from employees e where e\.id = auth\.uid\(\)/.test(SQL[nom]) && /dates_courtes_gestion\(\)/.test(SQL[nom]) && !/\bp_site\b/.test(SQL[nom].split('begin')[0]), nom + ' : site dérivé du compte (auth.uid puis employees), réservée à la gestion, sans argument de site : aucun site ne peut être forcé par l\'appelant'));
ok(definerControle(SQL).length === 0, 'toute RPC SECURITY DEFINER appelée contrôle le site (current_employee_site_id ou nexus_site_autorise) : manquent ' + definerControle(SQL).join(', '));
ok(/role[^;]*'manager'[^;]*'gerant'|'manager', 'gerant'/.test(SQL.import_cadence_etat || ''), 'import_cadence_etat est réservée aux managers et gérants');
ok(!/security definer/i.test(SQL.stock_releves_derniers || 'security definer') && /p_site/.test(SQL.stock_releves_derniers || ''), 'stock_releves_derniers : SECURITY INVOKER, filtrée par p_site');

// Mutants : une lecture sans filtre doit rougir.
const mut = (f, a, b) => { const s = Object.assign({}, SRC); if (!s[f].includes(a)) throw new Error('motif absent : ' + a); s[f] = s[f].replace(a, b); return s; };
const rouge = (s) => analyser(s).sans.length > 0 || analyser(s).blanchesInutiles.length > 0;
ok(rouge(mut('NEXUS-Cockpit-v2.html', "await nexusClient.from('sites').select('nom_entreprise, logo_url').eq('site_id', SITE_ACTUEL)", "await nexusClient.from('sites').select('nom_entreprise, logo_url')")), 'mutant « lecture de sites sans filtre » : détecté');
ok(rouge(mut('nexus-conseiller-donnees.js', ".from('journal_decisions').select('*').eq('site', siteId)", ".from('journal_decisions').select('*')")), 'mutant « journal_decisions sans filtre de site » : détecté');
ok(rouge(mut('nexus-conseiller-donnees.js', "client.rpc('stock_releves_derniers', { p_site: siteId })", "client.rpc('stock_releves_derniers', {})")), 'mutant « RPC sans p_site » : détecté');
ok(rouge(mut('nexus-risques-donnees.js', ".from('nexus_risk_signals').select('*').eq('site_id', siteId).neq('statut', 'resolu')", ".from('nexus_risk_signals').select('*').neq('statut', 'resolu')")), 'mutant « signaux de risque sans filtre » : détecté');
ok(rouge(mut('nexus-ecarts-donnees.js', "client.from('audits_caisse').select('*').eq('site', siteId)", "client.from('audits_caisse').select('*')")), 'mutant « audits de caisse sans filtre » : détecté');
{ const s = Object.assign({}, SRC); s['NEXUS-Cockpit-v2.html'] += "\n<script>nexusClient.from('products').select('*');</script>"; ok(rouge(s), 'mutant « nouvelle lecture sans filtre ajoutée dans la page » : détecté'); }
ok(rouge(mut('NEXUS-Cockpit-v2.html', ".update({ fait: true, fait_le: new Date().toISOString() }).eq('id', id)", ".update({ fait_x: true, fait_le: new Date().toISOString() }).eq('id', id)")), 'mutant « écriture modifiée hors liste blanche » : détecté');
ok(definerControle({ x: 'create function public.x() security definer as $$ begin return 1; end $$' }).length === 1, 'mutant « SECURITY DEFINER sans contrôle de site » : détecté');
console.log('\n' + n + ' épreuves');
