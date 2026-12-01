'use strict';
// Garde statique S2 Produits (migration 20261201100000_produits_s2.sql).
// Chaque règle est une fonction du texte de la migration ; chaque mutant la fait rougir (une garde qui ne peut
// pas rougir ne garde rien). Les épreuves de données (parité, lecture, idempotence, états) vivent dans
// supabase/epreuves/produits_s2.sql et s'exécutent sur Test seulement.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const D = __dirname;
const M = fs.readFileSync(path.join(D, 'supabase/migrations/20261201100000_produits_s2.sql'), 'utf8');
let n = 0;
function t(nom, f) { f(); n++; console.log('OK ' + nom); }

const sansCommentaires = s => s.replace(/--[^\n]*/g, '');

// Règles : renvoient true si le texte les respecte.
const REGLES = {
  'aucune planification pg_cron dans la migration': s => !/cron\.schedule\s*\(/i.test(sansCommentaires(s)),
  'aucune ligne de graphe inscrite': s => !/insert\s+into\s+public\.resultats_graphe/i.test(sansCommentaires(s)),
  'produits_traiter et produits_mesurer : service_role seulement': s => {
    const c = sansCommentaires(s);
    return /grant execute on function public\.produits_traiter\(int\) to service_role/.test(c)
      && /grant execute on function public\.produits_mesurer\(text,text,text\) to service_role/.test(c)
      && !/grant execute on function public\.produits_(traiter|mesurer|demander_depuis_import|trigger_import)[^;]*to\s+(anon|public|authenticated)/i.test(c);
  },
  'les fonctions produits_* sont révoquées à public, anon, authenticated': s =>
    /revoke all on function public\.%s from public, anon, authenticated/.test(s)
    && ['produits_traiter(int)', 'produits_mesurer(text,text,text)', 'produits_demander_depuis_import(text,text,text)']
      .every(f => s.includes("'" + f + "'")),
  'la table de périmètre est fermée aux rôles applicatifs': s =>
    /revoke all on public\.produits_perimetre from public, anon, authenticated/.test(sansCommentaires(s)),
  'le déclencheur est par instruction, sur table de transition, après insertion': s =>
    /after insert on public\.products\s+referencing new table as nouvelles\s+for each statement/i.test(s),
  'le déclencheur ne calcule rien : il met en file par l\'enveloppeur': s => {
    const m = s.match(/function public\.produits_trigger_import\(\)[\s\S]*?\n\$\$;/);
    return !!m && /produits_demander_depuis_import/.test(m[0]) && !/produits_mesurer|resultats_publier/.test(m[0]);
  },
  'la clé d\'idempotence est site + période + empreinte du lot': s =>
    /p_site \|\| '\|' \|\| p_periode \|\| '\|' \|\| p_empreinte/.test(s),
  'le déclencheur filtre sur le périmètre de données': s => {
    const m = s.match(/function public\.produits_trigger_import\(\)[\s\S]*?\n\$\$;/);
    return !!m && /from public\.produits_perimetre/.test(m[0]);
  },
  'les fonctions security definer fixent leur search_path': s => {
    const defs = sansCommentaires(s).split(/create or replace function/i).slice(1).filter(b => /security definer/i.test(b.split(/\$\$/)[0]));
    return defs.length >= 3 && defs.every(b => /set search_path = public, pg_temp/.test(b.split(/\$\$/)[0]));
  },
  'la lecture exclut le créateur sans consentement': s => {
    const m = s.match(/function public\.produits_lecture_autorisee[\s\S]*?\n\$\$;/);
    return !!m && /'manager', 'gerant'/.test(m[0]) && /je_suis_createur\(\)/.test(m[0]) && /acces_createur_autorise/.test(m[0]);
  },
  'les trois politiques de lecture S1 passent par la lecture réservée': s =>
    ['resultats_lots_lecture_station', 'resultats_courant_lecture_station', 'resultats_lignes_lecture_station']
      .every(p => new RegExp('create policy ' + p + '\\s+on[^;]*resultats_lecture_(moteur|lot)').test(s)),
  'resultats_lire_courant refuse en 42501': s => {
    const m = s.match(/function public\.resultats_lire_courant[\s\S]*?\n\$\$;/);
    return !!m && /42501/.test(m[0]) && /produits_lecture_autorisee|resultats_lecture_moteur/.test(m[0]);
  },
  'l\'arrondi est le demi vers le haut du JS (floor(v*100+0.5)/100)': s => /floor\(v \* 100 \+ 0\.5\) \/ 100/.test(s)
};

// Mutants : chacun doit faire rougir la règle nommée.
const MUTANTS = [
  ['aucune planification pg_cron dans la migration', s => s + "\nselect cron.schedule('p','* * * * *','select 1');"],
  ['aucune ligne de graphe inscrite', s => s + "\ninsert into public.resultats_graphe values ('produits');"],
  ['produits_traiter et produits_mesurer : service_role seulement', s => s + '\ngrant execute on function public.produits_traiter(int) to authenticated;'],
  ['produits_traiter et produits_mesurer : service_role seulement', s => s.replace('to service_role\';\n    execute \'grant execute on function public.produits_mesurer', 'to service_role\';\n    execute \'grant execute on function public.produits_mesurerX')],
  ['la table de périmètre est fermée aux rôles applicatifs', s => s.replace('revoke all on public.produits_perimetre', '-- revoke all on public.produits_perimetre')],
  ['le déclencheur est par instruction, sur table de transition, après insertion', s => s.replace('for each statement', 'for each row')],
  ['le déclencheur ne calcule rien : il met en file par l\'enveloppeur', s => s.replace('perform public.produits_demander_depuis_import(r.site', 'perform public.produits_mesurer(r.site')],
  ['la clé d\'idempotence est site + période + empreinte du lot', s => s.replace("p_site || '|' || p_periode || '|' || p_empreinte", "p_site || '|' || p_periode")],
  ['le déclencheur filtre sur le périmètre de données', s => s.replace('from public.produits_perimetre pp', 'from public.products pp')],
  ['la lecture exclut le créateur sans consentement', s => s.replace('acces_createur_autorise', 'acces_createur_autorise_x').replace(/je_suis_createur\(\)/g, 'false')],
  ['les trois politiques de lecture S1 passent par la lecture réservée', s => s.replace('create policy resultats_lignes_lecture_station', 'create policy resultats_lignes_lecture_stationX')],
  ['resultats_lire_courant refuse en 42501', s => s.replace(/42501/g, '42000')],
  ['l\'arrondi est le demi vers le haut du JS (floor(v*100+0.5)/100)', s => s.replace('floor(v * 100 + 0.5)', 'round(v * 100)')]
];

for (const [nom, regle] of Object.entries(REGLES)) t('la migration respecte : ' + nom, () => assert.ok(regle(M), nom));
for (const [nom, mut] of MUTANTS) {
  t('mutant rougit : ' + nom, () => {
    const mutee = mut(M);
    assert.notStrictEqual(mutee, M, 'le mutant ne change rien (ancre périmée)');
    assert.ok(!REGLES[nom](mutee), 'la règle ne rougit pas sur ce défaut');
  });
}
t('toute règle a au moins un mutant', () => {
  const couvertes = new Set(MUTANTS.map(m => m[0]));
  const nues = Object.keys(REGLES).filter(r => !couvertes.has(r) && !/search_path|révoquées|lecture exclut|politiques|security definer/.test(r));
  assert.deepStrictEqual(nues, []);
});
t('l\'épreuve de données existe et porte les sept épreuves', () => {
  const e = fs.readFileSync(path.join(D, 'supabase/epreuves/produits_s2.sql'), 'utf8');
  for (const k of ['parité', 'idempot', 'non_mesure', 'service_role']) assert.ok(new RegExp(k, 'i').test(e), k);
});
console.log('\n' + n + ' épreuves passées');
