'use strict';
// GNR-RELEVES-PISTE (#683), migration 20261220120000 : épreuve STATIQUE et sémantique des contraintes, sans base.
// Les cinq CHECK posés par la migration sont extraits du fichier SQL, traduits en JavaScript par un petit convertisseur (syntaxe réduite : and, or, =,
// <>, ~, any(array[...]), in(...)) et rejoués sur des lignes qui diffèrent. Ce que cette épreuve NE prouve PAS : l'application sur une base réelle,
// les noms de contraintes du catalogue de Test, le corps réel de carburant_index_corriger_valeur sur Test, les ACL, le plan de verrou. Tout cela est la
// mesure de Guardian sur Test. Règle 12.10 : chaque règle a son épreuve et ses mutants.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const F = { mig: 'supabase/migrations/20261220120000_gnr_releves_piste_pompe5.sql', ret: 'supabase/retours/20261220120000_retour_gnr_releves_piste.sql', qual: 'docs/deploiement/qualification-ordre-migration-code.json' };
const SRC = { mig: lire(F.mig), ret: lire(F.ret), qual: lire(F.qual) };
let n = 0, echecs = 0;
const ok = (c, m) => { if (c) { n++; console.log('  ok  ' + m); } else { echecs++; console.error('  ECHEC ' + m); } };
const nu = s => s.replace(/--[^\n]*/g, '');
const blobGit = s => crypto.createHash('sha1').update('blob ' + Buffer.byteLength(s) + '\0').update(s).digest('hex');

// Les contraintes de la migration : { nom: expression SQL }.
function contraintes(sql) {
  const out = {}; const re = /add constraint (\w+)\s+check \(([\s\S]*?)\);\s*(?=\n|$)/g; let m;
  while ((m = re.exec(nu(sql)))) out[m[1]] = m[2].replace(/\s+/g, ' ').trim();
  return out;
}
function enJs(expr) {
  return expr
    .replace(/(\w+) ~ '([^']+)'/g, (_, c, r) => `new RegExp('${r}').test(${c})`)
    .replace(/(\w+) = any \(array\[([^\]]*)\]\)/g, (_, c, l) => `[${l}].includes(${c})`)
    .replace(/(\w+) in \(([^)]*)\)/g, (_, c, l) => `[${l}].includes(${c})`)
    .replace(/<>/g, '!==').replace(/(?<![<>=!])=(?![=>])/g, '===').replace(/\band\b/g, '&&').replace(/\bor\b/g, '||');
}
const accepte = (cs, row) => Object.values(cs).every(e => { const f = new Function('pompe', 'produit', 'valeur_decenium', 'valeur_sept_chiffres', 'return !!(' + enJs(e) + ');'); return f(row.pompe, row.produit, row.valeur_decenium, row.valeur_sept_chiffres); });
const L = (pompe, produit, sept, dec) => ({ pompe, produit, valeur_sept_chiffres: sept, valeur_decenium: dec });
// Lignes qui diffèrent : (ligne, attendu).
const JEUX = [
  ['SP pompe 1, 6 chiffres', L(1, 'SP', '0123456', '123456'), true], ['GO pompe 4, 6 chiffres', L(4, 'GO', '1234567', '234567'), true],
  ['GNR pompe 5, 7 chiffres sans troncature', L(5, 'GNR', '0012345', '0012345'), true], ['GNR pompe 5, 7 chiffres commençant par 9', L(5, 'GNR', '9876543', '9876543'), true],
  ['GNR pompe 5, 6 chiffres (troncature)', L(5, 'GNR', '0012345', '012345'), false], ['GNR pompe 5, 7 chiffres différents de la valeur lue', L(5, 'GNR', '0012345', '0012346'), false],
  ['SP, 7 chiffres', L(1, 'SP', '0123456', '0123456'), false], ['GO, 7 chiffres', L(3, 'GO', '1234567', '1234567'), false],
  ['pompe 5 avec SP', L(5, 'SP', '0123456', '123456'), false], ['pompe 5 avec GO', L(5, 'GO', '0123456', '123456'), false],
  ['pompe 4 avec GNR', L(4, 'GNR', '0012345', '0012345'), false], ['pompe 1 avec GNR', L(1, 'GNR', '0012345', '0012345'), false],
  ['pompe 6', L(6, 'GNR', '0012345', '0012345'), false], ['pompe 0', L(0, 'SP', '0123456', '123456'), false],
  ['produit inconnu', L(2, 'GOX', '0123456', '123456'), false], ['produit en minuscules', L(5, 'gnr', '0012345', '0012345'), false],
  ['décenium avec espace', L(1, 'SP', '0123456', '12345 '), false], ['décenium vide', L(2, 'GO', '0123456', ''), false],
];
const NOMS = ['carburant_index_valeurs_pompe_check', 'carburant_index_valeurs_produit_check', 'carburant_index_valeurs_pompe5_gnr_check', 'carburant_index_valeurs_valeur_decenium_check', 'carburant_index_valeurs_gnr_sans_troncature_check'];

function epreuve(src) {
  const f = [], cs = contraintes(src.mig), mig = nu(src.mig), ret = nu(src.ret);
  for (const nom of NOMS) if (!cs[nom]) f.push('contrainte absente : ' + nom);
  if (Object.keys(cs).length === NOMS.length) for (const [nom, row, att] of JEUX) { let r; try { r = accepte(cs, row); } catch (e) { r = 'erreur ' + e.message; } if (r !== att) f.push('« ' + nom + ' » : ' + r + ' au lieu de ' + att); }
  // Un seul remplacement de fonction, la même signature ; aucun privilège, aucune politique, aucune fonction nouvelle.
  const defs = mig.match(/create or replace function [\w.]+/g) || [];
  if (defs.length !== 1 || defs[0] !== 'create or replace function public.carburant_index_corriger_valeur') f.push('fonctions créées ou remplacées : ' + defs.join(','));
  if ((mig.match(/create function|create trigger|create view|create table/gi) || []).length) f.push('objet nouveau (fonction, déclencheur, vue, table)');
  if ((mig.match(/security definer/gi) || []).length !== 1 || !/set search_path to 'public'/.test(mig)) f.push('security definer : une seule fonction (la fonction remplacée), search_path inchangé');
  if (/\bgrant\b|\brevoke\b|create policy|alter policy|drop policy|row_security|enable row level|disable row level|security invoker/i.test(mig)) f.push('privilège, politique ou row_security touchés');
  if (!/drop constraint if exists carburant_index_valeurs_pompe_check/.test(mig) || !/set local lock_timeout = '3s'/.test(mig) || !/^begin;/m.test(mig) || !/^commit;/m.test(mig)) f.push('transaction, lock_timeout ou drop if exists absents');
  // La fonction remplacée : une seule condition change ; le produit est lu dans la ligne, jamais dans un paramètre ; tout le reste du corps est celui de 20261016230000.
  const cond = /if p_nouvelle_valeur_decenium !~ \(case when \(select (\w+)\.produit from carburant_index_valeurs \1 where \1\.id = p_valeur_id\) = 'GNR' then '([^']+)' else '([^']+)' end\) then/.exec(mig);
  if (!cond) f.push('la condition du contrôle Decenium ne lit pas le produit de la ligne (sous-requête sur p_valeur_id)');
  else {
    if (cond[2] !== '^[0-9]{7}$' || cond[3] !== '^[0-9]{6}$') f.push('sept chiffres pour le GNR, six sinon : ' + cond[2] + ' / ' + cond[3]);
    // Corrections rejouées : (produit de la ligne, valeur Decenium proposée) -> acceptée ?
    for (const [nom, prod, v, att] of [['correction GNR à 7 chiffres', 'GNR', '0012345', true], ['correction GNR à 6 chiffres', 'GNR', '012345', false], ['correction SP à 6 chiffres', 'SP', '123456', true], ['correction SP à 7 chiffres', 'SP', '0123456', false], ['correction GO à 7 chiffres', 'GO', '1234567', false], ['correction GO à 6 chiffres', 'GO', '234567', true], ['ligne introuvable, 6 chiffres', null, '123456', true]]) {
      const accepte = new RegExp(prod === 'GNR' ? cond[2] : cond[3]).test(v); if (accepte !== att) f.push(nom + ' : ' + accepte + ' au lieu de ' + att);
    }
  }
  const o = lire('supabase/migrations/20261016230000_creer_carburant_index_releves_piste.sql'), corps = t => { const a = t.indexOf('create or replace function public.carburant_index_corriger_valeur('); return t.slice(a, t.indexOf('$$;', t.indexOf('as $$', a)) + 3).replace(/ {2}if p_nouvelle_valeur_decenium !~ [^\n]*then\n/, 'CONDITION\n'); };
  if (src.mig.indexOf('create or replace function public.carburant_index_corriger_valeur(') < 0 || corps(src.mig) !== corps(o)) f.push('le corps de la fonction diffère de 20261016230000 ailleurs que dans la condition Decenium');
  // Retour arrière : refuse s'il existe des lignes GNR, ne supprime rien, rétablit 1 à 4, GO et SP, six chiffres, la fonction d'origine.
  if (!src.ret || !/do \$garde\$/.test(ret)) f.push('retour arrière absent ou sans garde');
  else {
    const iGarde = ret.indexOf("raise exception 'RETOUR REFUSE"), iAlter = ret.indexOf('alter table');
    if (iGarde < 0 || iAlter < 0 || iGarde > iAlter || !/produit = 'GNR' or pompe = 5/.test(ret)) f.push('le garde du retour doit refuser avant toute modification, sur produit GNR ou pompe 5');
    if (/\bdelete\b|\btruncate\b|update carburant_index_valeurs\b.*GNR/i.test(ret.replace(/update carburant_index_valeurs\s+set valeur_sept/g, ''))) f.push('le retour supprime ou transforme des données');
    if (!/pompe >= 1 and pompe <= 4/.test(ret) || !/produit = any \(array\['GO','SP'\]\)/.test(ret) || !/valeur_decenium ~ '\^\[0-9\]\{6\}\$'/.test(ret)) f.push('le retour ne rétablit pas pompe 1 à 4, GO et SP, six chiffres');
    if (!/create or replace function public\.carburant_index_corriger_valeur/.test(ret) || /GNR/.test(ret.split('create or replace function')[1] || '')) f.push('le retour ne rétablit pas la fonction d\'origine');
    if (/drop constraint if exists carburant_index_valeurs_pompe5_gnr_check/.test(ret) === false || !/gnr_sans_troncature_check/.test(ret)) f.push('le retour ne retire pas les deux contraintes ajoutées');
  }
  // Qualification : entrée présente, mesure de Guardian sur Test remplie (commentaire 7889583826), blob mesuré = blob du fichier de migration.
  let q; try { q = JSON.parse(src.qual).migrations['20261220120000']; } catch (e) { q = null; }
  if (!q) f.push('entrée de qualification absente');
  else {
    if (Object.keys(q.mesure || {}).length === 0 || !/7889583826/.test(String(q.valide_par || ''))) f.push('mesure ou valide_par absents : la mesure de Guardian sur Test (7889583826) n\'est pas inscrite');
    if (q.mesure && q.mesure.blob_migration !== blobGit(src.mig)) f.push('la mesure porte un autre blob que le fichier de migration (' + blobGit(src.mig) + ')');
    if (q.procedure !== 'supabase/retours/20261220120000_retour_gnr_releves_piste.sql' || q.etat !== 'atomique_ou_procedure_speciale') f.push('procedure ou etat de la qualification');
    if (!String(q.trace || '').includes(blobGit(src.mig))) f.push('blob de la migration périmé dans la qualification (' + blobGit(src.mig) + ')');
  }
  return f;
}

const rep = (s, a, b) => { if (!s.includes(a)) throw new Error('ancre absente : ' + a.slice(0, 50)); return s.split(a).join(b); };
const MUTANTS = [
  ['pompe plafonnée à 4', 'mig', s => rep(s, 'pompe >= 1 and pompe <= 5', 'pompe >= 1 and pompe <= 4')],
  ['GNR hors liste', 'mig', s => rep(s, "array['GO','SP','GNR']", "array['GO','SP']")],
  ['6 chiffres pour le GNR', 'mig', s => rep(s, "produit = 'GNR' and valeur_decenium ~ '^[0-9]{7}$'", "produit = 'GNR' and valeur_decenium ~ '^[0-9]{6}$'")],
  ['7 chiffres admis pour SP et GO', 'mig', s => rep(s, "produit in ('GO','SP') and valeur_decenium ~ '^[0-9]{6}$'", "produit in ('GO','SP') and valeur_decenium ~ '^[0-9]{6,7}$'")],
  ['pompe 5 avec SP (cohérence retirée)', 'mig', s => rep(s, "check ((pompe = 5) = (produit = 'GNR'))", "check (pompe is not null)")],
  ['GNR admis sur une autre pompe (cohérence à sens unique)', 'mig', s => rep(s, "check ((pompe = 5) = (produit = 'GNR'))", "check (pompe <> 5 or produit = 'GNR')")],
  ['GNR tronqué admis', 'mig', s => rep(s, "check (produit <> 'GNR' or valeur_decenium = valeur_sept_chiffres)", "check (true)")],
  ['6 chiffres pour tout (condition fixe)', 'mig', s => rep(s, "(case when (select v0.produit from carburant_index_valeurs v0 where v0.id = p_valeur_id) = 'GNR' then '^[0-9]{7}$' else '^[0-9]{6}$' end)", "'^[0-9]{6}$'")],
  ['condition lue sur un paramètre du client', 'mig', s => rep(s, "(select v0.produit from carburant_index_valeurs v0 where v0.id = p_valeur_id) = 'GNR'", "p_confirmation_exceptionnelle")],
  ['GNR à 6 chiffres, SP à 7 (branches permutées)', 'mig', s => rep(s, "then '^[0-9]{7}$' else '^[0-9]{6}$' end", "then '^[0-9]{6}$' else '^[0-9]{7}$' end")],
  ['corps de la fonction modifié ailleurs', 'mig', s => rep(s, "raise exception 'MOTIF_REQUIS' using errcode = 'P0001';", "raise exception 'MOTIF_REQUIS' using errcode = 'P0002';")],
  ['search_path de la fonction changé', 'mig', s => rep(s, " set search_path to 'public'\nas $$", " set search_path to 'public', 'pg_temp'\nas $$")],
  ['grant ajouté', 'mig', s => s.replace(/commit;\s*$/, "grant execute on function public.carburant_index_corriger_valeur(uuid,text,text,boolean,text,boolean) to anon;\ncommit;\n")],
  ['politique ajoutée', 'mig', s => s.replace(/commit;\s*$/, "create policy x on public.carburant_index_valeurs for select using (true);\ncommit;\n")],
  ['fonction security definer nouvelle', 'mig', s => s.replace(/commit;\s*$/, "create or replace function public.gnr_nouvelle() returns void language sql security definer as $f$ select 1 $f$;\ncommit;\n")],
  ['row_security désactivé', 'mig', s => rep(s, "set search_path to 'public'\nas", "set search_path to 'public'\n set row_security = off\nas")],
  ['transaction sans lock_timeout', 'mig', s => rep(s, "set local lock_timeout = '3s';", "")],
  ['retour arrière absent', 'ret', () => ''],
  ['retour sans garde', 'ret', s => rep(s, "if exists (select 1 from public.carburant_index_valeurs where produit = 'GNR' or pompe = 5) then", "if false then")],
  ['retour qui supprime les lignes GNR', 'ret', s => rep(s, "do $garde$", "delete from public.carburant_index_valeurs where produit = 'GNR';\ndo $garde$")],
  ['retour qui garde la pompe 5', 'ret', s => rep(s, "pompe >= 1 and pompe <= 4", "pompe >= 1 and pompe <= 5")],
  ['retour qui garde le GNR dans la fonction', 'ret', s => rep(s, "if p_nouvelle_valeur_decenium !~ '^[0-9]{6}$' then", "if v_produit = 'GNR' or p_nouvelle_valeur_decenium !~ '^[0-9]{6}$' then")],
  ['mesure vidée', 'qual', s => s.replace(/("20261220120000": \{[\s\S]*?"mesure": )\{[\s\S]*?\n      \}/, '$1{}')],
  ['valide_par sans le commentaire de la mesure', 'qual', s => s.replace('Guardian (mesure Test, commentaire 7889583826, tete 8eec8064)', '')],
  ['mesure sur un autre blob', 'qual', s => s.replace(/("blob_migration": ")ced70748600b58aefb17a81f6ea44cc3ff4fa485/, '$1' + '0'.repeat(40))],
  ['blob périmé dans la qualification', 'qual', s => rep(s, blobGit(SRC.mig), '0'.repeat(40))],
];
(() => {
  const base = epreuve(SRC); ok(base.length === 0, 'migration, retour et qualification : aucun écart' + (base.length ? ' : ' + base.join(' | ') : ''));
  ok(JEUX.filter(j => j[2]).length === 4 && JEUX.filter(j => !j[2]).length >= 12, 'jeux : lignes valides et refusées');
  for (const [nom, cible, mut] of MUTANTS) {
    let tue; try { const s = Object.assign({}, SRC); s[cible] = mut(SRC[cible]); ok(s[cible] !== SRC[cible], 'ancre du mutant « ' + nom + ' » présente'); tue = epreuve(s).length > 0; } catch (e) { tue = !/ancre absente/.test(e.message); if (!tue) ok(false, e.message); }
    ok(tue, 'mutant tué : ' + nom);
  }
  console.log('\n' + n + ' vérifications' + (echecs ? ', ' + echecs + ' échec(s)' : '')); process.exit(echecs ? 1 : 0);
})();
