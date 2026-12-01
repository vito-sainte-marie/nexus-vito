'use strict';
// Garde statique S2.1 Produits (migration 20261201150000_produits_s2_1_couverture.sql).
// Chaque règle est une fonction du texte ; chaque mutant la fait rougir. Les données : supabase/epreuves/produits_s2_1.sql (Test seulement).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const D = __dirname;
const M = fs.readFileSync(path.join(D, 'supabase/migrations/20261201150000_produits_s2_1_couverture.sql'), 'utf8');
let n = 0;
function t(nom, f) { f(); n++; console.log('OK ' + nom); }
const sc = s => s.replace(/--[^\n]*/g, '');

const REGLES = {
  'aucune planification pg_cron': s => !/cron\.schedule\s*\(/i.test(sc(s)),
  'le périmètre de données n\'est pas modifié': s => !/(insert\s+into|update|delete\s+from|alter\s+table|drop\s+table)\s+public\.produits_perimetre/i.test(sc(s)),
  'la couverture ne compte que les imports contenus dans le mois': s => {
    const m = sc(s).match(/function public\.produits_jours_couverts[\s\S]*?\n\$\$;/);
    return !!m && /periode_debut\s*>=/.test(m[0]) && /periode_fin\s*<\s*public/.test(m[0]);
  },
  'un mois incomplet publie ses lignes en partiel': s => {
    const c = sc(s);
    return /v_couv\s*<\s*v_jours/.test(c) && /"partiel"/.test(c) && /e->>'etat'\s*=\s*'mesure'/.test(c);
  },
  'les deux lignes de couverture sont publiées': s => /'jours_couverts'/.test(sc(s)) && /'jours_du_mois'/.test(sc(s)),
  'le lot n\'est clos que si le mois est entièrement couvert': s => {
    const m = sc(s).match(/function public\.produits_traiter[\s\S]*?\n\$\$;/);
    return !!m && /v_close\s*:=[\s\S]*produits_jours_couverts[\s\S]*>=/.test(m[0]);
  },
  'un mois aux imports qui se chevauchent n\'est jamais sommé et laisse un incident': s => {
    const c = sc(s);
    return /produits_chevauchements/.test(c) && /'non_mesure'/.test(c) && /"non_mesure"/.test(c)
      && /chevauchement d''imports/.test(c) && /insert into public\.resultats_incidents/i.test(c);
  },
  'service_role seulement': s => {
    const c = sc(s);
    return /revoke all on function public\.%s from public, anon, authenticated/.test(c)
      && ['produits_jours_couverts(text,text)', 'produits_mesurer(text,text,text)', 'produits_traiter(int)'].every(f => c.includes("'" + f + "'"))
      && ['produits_jours_couverts(text,text)', 'produits_mesurer(text,text,text)', 'produits_traiter(int)'].every(f => c.includes('grant execute on function public.' + f + ' to service_role'))
      && !/grant execute[^;]*to\s+(anon|public|authenticated)\b/i.test(c);
  },
  'les fonctions security definer fixent leur search_path': s => {
    const defs = sc(s).split(/create or replace function/i).slice(1).filter(b => /security definer/i.test(b.split(/\$\$/)[0]));
    return defs.length >= 1 && defs.every(b => /set search_path = public, pg_temp/.test(b.split(/\$\$/)[0]));
  }
};
const MUTANTS = [
  ['aucune planification pg_cron', s => s + "\nselect cron.schedule('p','* * * * *','select 1');"],
  ['le périmètre de données n\'est pas modifié', s => s + "\ninsert into public.produits_perimetre values ('x','y');"],
  ['la couverture ne compte que les imports contenus dans le mois', s => s.replace(/periode_fin\s*</, 'periode_fin <=')],
  ['la couverture ne compte que les imports contenus dans le mois', s => s.replace(/periode_debut\s*>=/, 'periode_debut <')],
  ['un mois incomplet publie ses lignes en partiel', s => s.replace('v_couv < v_jours', 'v_couv < 0')],
  ['un mois incomplet publie ses lignes en partiel', s => s.replace('"partiel"', '"mesure"')],
  ['les deux lignes de couverture sont publiées', s => s.replace("'jours_du_mois'", "'autre'")],
  ['le lot n\'est clos que si le mois est entièrement couvert', s => s.replace(/(v_close\s*:=[\s\S]*?produits_jours_couverts[\s\S]*?)>=/, '$1<')],
  ['un mois aux imports qui se chevauchent n\'est jamais sommé et laisse un incident', s => s.replace(/chevauchement d''imports/g, 'autre incident')],
  ['un mois aux imports qui se chevauchent n\'est jamais sommé et laisse un incident', s => s.replace('"non_mesure"', '"mesure"')],
  ['service_role seulement', s => s + '\ngrant execute on function public.produits_jours_couverts(text,text) to anon;'],
  ['service_role seulement', s => s.replace('from public, anon, authenticated', 'from public')],
  ['les fonctions security definer fixent leur search_path', s => s.replace('set search_path = public, pg_temp', '')]
];
for (const [nom, regle] of Object.entries(REGLES)) t('la migration respecte : ' + nom, () => assert.ok(regle(M), nom));
for (const [nom, mut] of MUTANTS) t('mutant rougit : ' + nom, () => {
  const x = mut(M);
  assert.notStrictEqual(x, M, 'le mutant ne change rien (ancre périmée)');
  assert.ok(!REGLES[nom](x), 'la règle ne rougit pas');
});
t('toute règle a au moins un mutant', () => {
  const c = new Set(MUTANTS.map(m => m[0]));
  assert.deepStrictEqual(Object.keys(REGLES).filter(r => !c.has(r)), []);
});
t('l\'épreuve de données existe avec les périodes réelles', () => {
  const e = fs.readFileSync(path.join(D, 'supabase/epreuves/produits_s2_1.sql'), 'utf8');
  for (const k of ['2026-08-24', '2026-10-05', 'jamais clos', 'partiel', 'service_role|anon']) assert.ok(new RegExp(k, 'i').test(e), k);
});
console.log('\n' + n + ' épreuves passées');
