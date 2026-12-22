'use strict';
// CONTROLE-CATALOGUE-CODE-ABSENT : épreuve STATIQUE de la migration 20261223140000 (suggestions par préfixe fabricant dans controle_catalogue_identifier), sans base.
// Elle lit le SQL et rejoue la règle en JavaScript SUR DES CODES FICTIFS pour fixer le résultat attendu. Ce qu'elle NE prouve PAS : l'exécution de la fonction sur une base,
// la présence de gtin14 et des normaliseurs, les ACL réelles, le plan de requête, la durée : c'est la mesure de Guardian sur Test (migration avant code).
// Le comportement de la page (affichage, geste « Même produit que cet article ? », repli sans la clé) est gardé par test_controle_catalogue_cc3_20261221.js.
// Règle 12.10 : chaque règle a ses mutants. Aucun code réel, aucun nom de produit ni de station : tout est fictif.
//
// Règles gardées :
//   S1  Signature, DEFINER unique, stable, search_path fixé, droit vérifié avant toute lecture de products : inchangés.
//   S2  ACL inchangées : les quatre lignes revoke/grant sont celles de 20261222130000.
//   S3  La règle du préfixe est posée dans la fonction : EAN-13 seulement, code inconnu seulement, site filtré, 7 chiffres au moins, 5 au plus, tri.
//   S4  Colonnes du catalogue seulement (libelle, ean, categorie_import, prefixe_commun) : ni prix, ni stock, ni marge ; aucune écriture.
//   S5  La limite de 50 lignes et la réponse d'avant (six clés par article) sont inchangées.
//   S6  Le retour arrière est le corps de 20261222130000, à l'identique.
//   S7  La qualification porte le blob de la migration, la mesure de Guardian prise sur ce blob, un état et une procédure existante.
//   S8  La règle ne vit nulle part ailleurs (règle 12.4) : ni la page, ni son module, ni son lexique ne calculent un préfixe.
//   S9  Le libellé du cas D est exactement celui demandé, en typographie du dépôt.
//   S10 La règle de référence, rejouée sur les codes fictifs du gérant, donne la bonne suggestion en tête et rien pour les autres cas.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const F = {
  mig: 'supabase/migrations/20261223140000_controle_catalogue_identifier_prefixe.sql', avant: 'supabase/migrations/20261222130000_controle_catalogue_identifier.sql',
  ret: 'supabase/retours/20261223140000_retour_controle_catalogue_identifier_prefixe.sql', qual: 'docs/deploiement/qualification-ordre-migration-code.json',
  page: 'NEXUS-Controle-Catalogue-v1.html', module: 'nexus-controle-catalogue.js', vocab: 'nexus-vocabulaire-controle-catalogue.js',
};
const nu = s => s.replace(/--[^\n]*/g, '');
const blobGit = s => crypto.createHash('sha1').update('blob ' + Buffer.byteLength(s) + '\0').update(s).digest('hex');
const SIG = 'controle_catalogue_identifier(text, text, integer)';
const LIBELLE = 'Code absent du catalogue. C’est peut-être un autre code d’un article existant.';

// ---------- Règle de référence (rejouée ici, sur des codes fictifs, pour fixer le résultat attendu ; la vraie est dans le SQL) ----------
const REF = { MIN: 7, MAX: 5 };
function ean13(corps12) { let s = 0; for (let i = 0; i < 12; i++) s += +corps12[i] * (i % 2 ? 3 : 1); return corps12 + String((10 - s % 10) % 10); }
function suggestionsRef(codeLu, catalogue, site) {
  if (!/^\d{13}$/.test(codeLu)) return [];                       // EAN-13 seulement (ni EAN-8, ni code interne)
  if (catalogue.some(a => a.site === site && a.ean === codeLu)) return [];  // code déjà porté : pas de suggestion
  const vus = {}, out = [];
  catalogue.filter(a => a.site === site && /^\d{13}$/.test(a.ean)).forEach(a => {
    let n = 0; while (n < 13 && a.ean[n] === codeLu[n]) n++;
    if (n >= REF.MIN && !vus[a.libelle + a.ean]) { vus[a.libelle + a.ean] = 1; out.push({ libelle: a.libelle, ean: a.ean, categorie_import: a.categorie, prefixe_commun: n }); }
  });
  out.sort((x, y) => y.prefixe_commun - x.prefixe_commun || (x.libelle < y.libelle ? -1 : x.libelle > y.libelle ? 1 : 0) || (x.ean < y.ean ? -1 : 1));
  return out.slice(0, REF.MAX);
}

function epreuve(src) {
  const f = [], mig = nu(src.mig), avant = nu(src.avant), ret = nu(src.ret);
  const corps = (/create or replace function public\.controle_catalogue_identifier\(p_site text, p_requete text, p_limite integer default 20\)([\s\S]*?)\n\$fn\$;/.exec(mig) || [])[1];
  if (!corps) { f.push('S1 fonction absente ou signature changée'); return f; }
  // S1
  const fns = [...mig.matchAll(/create or replace function public\.(\w+)\(/g)].map(m => m[1]);
  if (fns.length !== 1 || fns[0] !== 'controle_catalogue_identifier') f.push('S1 une seule fonction dans le fichier : ' + fns.join(','));
  if ((mig.match(/^security definer$/gm) || []).length !== 1 || !/language plpgsql\s+stable\s+security definer\s+set search_path = public, pg_temp\s+as \$fn\$/.test(mig)) f.push('S1 exactement un SECURITY DEFINER, stable, search_path fixé');
  const iAuth = corps.indexOf('auth.uid() is null'), iDroit = corps.indexOf("catalogue_droit(p_site, 'signaler')"), iLire = corps.indexOf('from products');
  if (iAuth < 0 || iDroit < 0 || iLire < 0 || !(iAuth < iDroit && iDroit < iLire)) f.push('S1 le droit signaler est vérifié avant toute lecture de products');
  // S2
  const acl = s => s.split('\n').filter(l => /^(revoke|grant) /.test(l)).join('\n');
  if (acl(mig) !== acl(avant) || acl(mig).split('\n').length !== 4 || !/grant execute on function public\.controle_catalogue_identifier\(text, text, integer\) to authenticated;/.test(mig)) f.push('S2 ACL : les quatre lignes de revoke/grant doivent être celles de 20261222130000');
  if (!/has_function_privilege\('anon'/.test(mig) || !/exactement un SECURITY DEFINER attendu dans le lot/.test(mig)) f.push('S2 le contrôle final des ACL et du DEFINER unique est conservé');
  // S3
  const bloc = (/(if not v_ratt and v_g like[\s\S]*?)return jsonb_build_object\('site'/.exec(mig) || [])[1] || '';
  const regles = [
    [/not v_ratt and v_g like '0%' and v_g not like '000000%' and jsonb_array_length\(v_res\) = 0/, 'EAN-13 seulement, code inconnu seulement (ni EAN-8, ni code rattaché ou reconnu)'],
    [/v_13 := right\(v_g, 13\)/, 'le préfixe se compare sur les 13 chiffres de l’EAN-13'],
    [/where p\.site = p_site and nullif\(btrim\(p\.article\), ''\) is not null/, 'filtre de site dans la requête des suggestions'],
    [/gtin14\(p\.code_barres\) like '0%' and gtin14\(p\.code_barres\) not like '000000%'/, 'les articles comparés sont des EAN-13'],
    [new RegExp('where l\\.prefixe >= ' + REF.MIN + ' order by'), 'préfixe commun d’au moins ' + REF.MIN + ' chiffres'],
    [new RegExp('limit least\\(' + REF.MAX + ', v_lim\\)'), REF.MAX + ' suggestions au plus (et jamais plus que p_limite)'],
    [/order by l\.prefixe desc, l\.libelle, l\.ean13 limit/, 'tri : préfixe décroissant, puis libellé, puis gencode'],
    [/distinct on \(dates_courtes_normaliser_libelle\(p\.article\), right\(gtin14\(p\.code_barres\), 13\)\)/, 'un article n’est compté qu’une fois'],
    [/order by t\.prefixe desc, t\.libelle, t\.ean13\), '\[\]'::jsonb\)/, 'l’ordre est conservé dans la réponse'],
  ];
  regles.forEach(([re, nom]) => { if (!re.test(bloc)) f.push('S3 ' + nom); });
  // S4
  const cles = [...bloc.matchAll(/jsonb_build_object\(([^;]*?)\)\s*order by t\.prefixe/g)].map(m => [...m[1].matchAll(/'(\w+)'/g)].map(x => x[1]).join(','))[0];
  if (cles !== 'libelle,ean,categorie_import,prefixe_commun') f.push('S4 colonnes des suggestions : ' + cles);
  if (/\b(prix|price|stock|marge|margin|quantit|vente|achat|cout|cost|pa_|pv_|ca_)/i.test(bloc)) f.push('S4 ni prix, ni stock, ni marge, ni quantité dans les suggestions');
  if (/\b(insert|update|delete|truncate|alter|drop|create table)\b/i.test(corps)) f.push('S4 aucune écriture');
  // S5
  if (!/v_lim := greatest\(1, least\(coalesce\(p_limite, 20\), 50\)\)/.test(corps)) f.push('S5 limite bornée à 50');
  if (!/'libelle', f\.libelle, 'ean', f\.ean, 'par_rattachement', v_ratt, 'categorie_import', f\.categorie_import, 'categories_vues', to_jsonb\(f\.categories_vues\),/.test(corps)) f.push('S5 les six clés par article sont inchangées');
  if (!/return jsonb_build_object\('site', p_site, 'articles', v_res, 'suggestions', v_sugg\)/.test(corps)) f.push('S5 réponse : site, articles, suggestions');
  // Le corps d'avant n'a perdu aucune ligne (hors l'ajout) : chaque ligne du corps d'avant est encore là, dans l'ordre.
  const lignes = s => s.split('\n').map(x => x.trim()).filter(Boolean);
  const nouvelles = lignes(corps); let k = 0;
  const anciennes = lignes((/create or replace function public\.controle_catalogue_identifier\(p_site text, p_requete text, p_limite integer default 20\)([\s\S]*?)\n\$fn\$;/.exec(avant) || [])[1] || '');
  anciennes.forEach(l => { const i = nouvelles.indexOf(l, k); if (i < 0) { if (!/^return jsonb_build_object\('site', p_site, 'articles', v_res\);$/.test(l) && !/^v_res\s+jsonb;$/.test(l)) f.push('S5 ligne d’avant perdue : ' + l.slice(0, 60)); } else k = i + 1; });
  // S6
  const apresBegin = s => s.slice(s.indexOf('begin;'));
  if (apresBegin(src.ret) !== apresBegin(src.avant)) f.push('S6 le retour doit être le corps de 20261222130000, à l’identique');
  if (/drop function/i.test(ret)) f.push('S6 le retour ne supprime pas la fonction : il remet son corps');
  // S7
  let q; try { q = JSON.parse(src.qual).migrations['20261223140000']; } catch (e) { q = null; }
  if (!q) f.push('S7 entrée de qualification absente');
  else {
    if (!(q.trace || '').includes(blobGit(src.mig))) f.push('S7 blob de la migration à jour dans la trace (git hash-object) : ' + blobGit(src.mig));
    // Mesure posée par Guardian sur Test (commentaire 7971790575) : elle ne qualifie que le fichier qu'elle a lu.
    if (!q.mesure || q.mesure.par !== 'Guardian') f.push('S7 mesure posée par un autre que Guardian');
    else if (q.mesure.blob_migration !== blobGit(src.mig)) f.push('S7 mesure prise sur un autre fichier que la migration');
    if (!/^Guardian \(mesure Test, commentaire \d+/.test(q.valide_par || '')) f.push('S7 valide_par : pas Guardian');
    if (!['atomique_ou_procedure_speciale', 'additive_compatible_avant_code'].includes(q.etat)) f.push('S7 état de qualification : ' + q.etat);
    if (!q.procedure || !fs.existsSync(path.join(__dirname, q.procedure))) f.push('S7 procédure introuvable : ' + q.procedure);
    if (!/migration avant code/i.test(q.justification || '')) f.push('S7 l’ordre migration avant code est écrit');
  }
  // S8
  [['page', src.page], ['module', src.module], ['vocab', src.vocab]].forEach(([n, s]) => {
    if (/(slice|substr|substring)\(\s*0\s*,\s*\d+\s*\)\s*(===|!==|==)/.test(s) && n !== 'page') f.push('S8 ' + n + ' compare un préfixe : la règle vit dans la fonction SQL');
    if (/prefixe_commun|startsWith\(\s*(a|p|c)\.ean|\.ean\.(slice|substr)/.test(s) && n !== 'module') f.push('S8 ' + n + ' calcule ou lit un préfixe : la règle vit dans la fonction SQL');
  });
  [['page', src.page], ['module', src.module]].forEach(([n, t]) => { if (/(slice|substr|substring)\(\s*0\s*,\s*[5-9]\s*\)/.test(t)) f.push('S8 ' + n + ' découpe un code : la règle vit dans la fonction SQL'); });
  // S9
  const v = (/aucun:\s*'([^']*(?:’[^']*)*)'/.exec(src.vocab) || [])[1];
  if (v !== LIBELLE) f.push('S9 libellé du cas D : ' + v);
  if (/[—–]|  |'\s/.test(LIBELLE) || /'/.test(v || '')) f.push('S9 typographie : ni tiret long, ni double espace, ni apostrophe droite');
  if (/\u00a0/.test(v || '')) f.push('S9 aucune espace insécable dans ce libellé (aucune ponctuation haute)');
  return f;
}

function fixtures() {
  const f = [];
  // Le cas du gérant, en fictif : trois codes du même fabricant fictif (préfixe 9990123), un seul au catalogue.
  const lu = ean13('999012300011'), enCatalogue = ean13('999012300028'), memeFab2 = ean13('999012300035');
  const cat = [{ site: 's1', ean: enCatalogue, libelle: 'Parfum exemple deux', categorie: 'Catégorie exemple 4' }];
  const r = suggestionsRef(lu, cat, 's1');
  if (r.length !== 1 || r[0].ean !== enCatalogue || r[0].prefixe_commun < 7) f.push('S10 le seul article du fabricant au catalogue est la suggestion en tête');
  if (memeFab2 === lu) f.push('S10 jeu de codes mal formé');
  // Plusieurs : préfixe décroissant, puis libellé.
  const plus = cat.concat([
    { site: 's1', ean: ean13('999012300099'), libelle: 'Parfum exemple cinq', categorie: 'Catégorie exemple 5' },
    { site: 's1', ean: ean13('999012300411'), libelle: 'Parfum exemple trois', categorie: 'Catégorie exemple 4' },
    { site: 's1', ean: ean13('999012310001'), libelle: 'Parfum exemple quatre', categorie: 'Catégorie exemple 4' },
    { site: 's1', ean: ean13('999012400035'), libelle: 'Parfum exemple six', categorie: 'Catégorie exemple 4' },
  ]);
  const o = suggestionsRef(lu, plus, 's1').map(x => x.libelle);
  if (o.join('|') !== 'Parfum exemple cinq|Parfum exemple deux|Parfum exemple trois|Parfum exemple quatre') f.push('S10 tri : préfixe décroissant puis libellé (' + o.join('|') + ')');
  // Autre fabricant, autre site, EAN-8, code interne, code déjà au catalogue : aucune suggestion.
  if (suggestionsRef(ean13('888456700011'), plus, 's1').length) f.push('S10 un autre fabricant ne donne aucune suggestion');
  if (suggestionsRef(lu, plus, 's2').length) f.push('S10 un autre site ne donne aucune suggestion');
  if (suggestionsRef('99901236', plus.concat([{ site: 's1', ean: '99901231', libelle: 'Article exemple huit', categorie: 'x' }]), 's1').length) f.push('S10 un EAN-8 ne donne aucune suggestion');
  if (suggestionsRef('INT-0042', plus, 's1').length) f.push('S10 un code interne ne donne aucune suggestion');
  if (suggestionsRef(enCatalogue, plus, 's1').length) f.push('S10 un code déjà au catalogue ne donne aucune suggestion');
  // Six articles du fabricant : cinq suggestions au plus.
  const six = [1, 2, 3, 4, 5, 6].map(i => ({ site: 's1', ean: ean13('999012300' + String(100 + i)), libelle: 'Parfum exemple ' + i, categorie: 'c' }));
  if (suggestionsRef(lu, six, 's1').length !== 5) f.push('S10 cinq suggestions au plus');
  // Six chiffres communs seulement : rien.
  if (suggestionsRef(ean13('999012300011'), [{ site: 's1', ean: ean13('999012900011'), libelle: 'Parfum exemple sept', categorie: 'c' }], 's1').length) f.push('S10 six chiffres communs ne suffisent pas');
  return f;
}

const reel = {}; for (const k of Object.keys(F)) reel[k] = lire(F[k]);
reel.page = lire(F.page);
const ecarts = epreuve(reel).concat(fixtures());
ecarts.forEach(e => console.error('  ECHEC ' + e));
if (ecarts.length) { console.error('\n' + ecarts.length + ' contrôle(s) en échec'); process.exit(1); }
console.log('OK : règles S1 à S10 sur les sources réelles');

// ---------- Mutants : chacun modifie UNE ancre unique d'une copie et doit faire échouer au moins un contrôle ----------
const MUT = [
  ['mig', "where l.prefixe >= 7 order by", "where l.prefixe >= 6 order by", 'longueur minimale 7 → 6'],
  ['mig', "limit least(5, v_lim)", "limit least(6, v_lim)", 'limite de suggestions 5 → 6'],
  ['mig', "limit least(5, v_lim)", "limit v_lim", 'limite de suggestions retirée'],
  ['mig', "where p.site = p_site and nullif(btrim(p.article), '') is not null\n        and gtin14(p.code_barres) like '0%'", "where nullif(btrim(p.article), '') is not null\n        and gtin14(p.code_barres) like '0%'", 'filtre de site retiré des suggestions'],
  ['mig', "order by l.prefixe desc, l.libelle, l.ean13 limit", "order by l.libelle, l.ean13 limit", 'tri par préfixe retiré'],
  ['mig', "order by l.prefixe desc, l.libelle, l.ean13 limit", "order by l.prefixe, l.libelle, l.ean13 limit", 'tri par préfixe croissant'],
  ['mig', "if not v_ratt and v_g like '0%' and v_g not like '000000%' and", "if not v_ratt and v_g like '0%' and", 'EAN-8 accepté'],
  ['mig', "if not v_ratt and v_g like '0%'", "if v_g like '0%'", 'suggestions sur un code rattaché'],
  ['mig', " and jsonb_array_length(v_res) = 0 then", " then", 'suggestions sur un code déjà trouvé'],
  ['mig', "where p.site = p_site and nullif(btrim(p.article), '') is not null\n        and gtin14(p.code_barres) like '0%' and gtin14(p.code_barres) not like '000000%'", "where p.site = p_site and nullif(btrim(p.article), '') is not null", 'articles EAN-8 comparés'],
  ['mig', "'prefixe_commun', t.prefixe)", "'prefixe_commun', t.prefixe, 'prix', 1)", 'colonne de prix dans les suggestions'],
  ['mig', "'categorie_import', t.categorie,", "'categorie_import', t.categorie, 'stock', 1,", 'colonne de stock dans les suggestions'],
  ['mig', "v_lim := greatest(1, least(coalesce(p_limite, 20), 50));", "v_lim := greatest(1, least(coalesce(p_limite, 20), 500));", 'limite de 50 lignes retirée'],
  ['mig', "revoke all on function public.controle_catalogue_identifier(text, text, integer) from anon;\n", "", 'revoke anon retiré'],
  ['mig', "grant execute on function public.controle_catalogue_identifier(text, text, integer) to authenticated;", "grant execute on function public.controle_catalogue_identifier(text, text, integer) to authenticated, anon;", 'grant ouvert à anon'],
  ['mig', "'articles', v_res, 'suggestions', v_sugg)", "'articles', v_res)", 'clé suggestions absente'],
  ['mig', "set search_path = public, pg_temp\nas $fn$", "as $fn$", 'search_path non fixé'],
  ['mig', "distinct on (dates_courtes_normaliser_libelle(p.article), right(gtin14(p.code_barres), 13))", "distinct on (right(gtin14(p.code_barres), 13))", 'article compté plusieurs fois'],
  ['mig', "'categories_vues', to_jsonb(f.categories_vues),", "'categories_vues', to_jsonb(f.categories_vues), 'prix', 1,", 'colonne de prix dans les articles'],
  ['ret', "from products p", "from products pp", 'retour différent du corps d’avant'],
  ['page', "function titreCorrespondances(c){", "function titreCorrespondances(c){ if(c&&c.r&&String(c.r.ean).slice(0, 7)===String(c.r.ean).slice(0, 7)){} ", 'règle de préfixe recopiée dans la page'],
  ['module', "const sugg = Array.isArray(d.suggestions)", "const sugg0 = (d.articles || []).filter(function (a) { return String(a.ean).slice(0, 7) === '9990123'; }); const sugg = Array.isArray(d.suggestions)", 'règle de préfixe recopiée dans le module'],
  ['vocab', "aucun: 'Code absent du catalogue. C’est peut-être un autre code d’un article existant.',", "aucun: 'Code absent du catalogue. C\\'est peut-être un autre code d’un article existant.',", 'apostrophe droite dans le libellé'],
  ['vocab', "Code absent du catalogue. C’est peut-être", "Code absent du catalogue — C’est peut-être", 'tiret long dans le libellé'],
  ['vocab', "Code absent du catalogue. C’est peut-être", "Code absent du catalogue. C’est peut-être", null],
  ['vocab', "d’un article existant.',\n        suggestionsTitre", "d’un article existant. ',\n        suggestionsTitre", 'espace finale dans le libellé'],
  ['vocab', "Code absent du catalogue. C’est", "Code absent du catalogue.\u00a0C’est", 'espace insécable dans le libellé'],
  ['qual', '"blob_migration": "4318d9888442e3b670066f46ad76d91612423bfe"', '"blob_migration": "0000000000000000000000000000000000000000"', 'mesure prise sur un autre fichier'],
  ['qual', '"par": "Guardian",\n        "outil": "application de la migration sur Test sur GO Test du gerant (22/12), lecture du catalogue (corps, controle de fin du lot)', '"par": "cc",\n        "outil": "application de la migration sur Test sur GO Test du gerant (22/12), lecture du catalogue (corps, controle de fin du lot)', 'mesure posée par un autre que Guardian'],
  ['qual', '"valide_par": "Guardian (mesure Test, commentaire 7971790575, tete 3aa1cc69)"', '"valide_par": ""', 'valide_par vidé'],
];
let tues = 0, mal = 0;
for (const [cle, de, vers, nom] of MUT) {
  if (nom === null) continue;
  const n = reel[cle].split(de).length - 1;
  if (n !== 1) { console.error('  MAL POSÉ ' + nom + ' : ancre ' + (n ? 'non unique (' + n + ')' : 'absente')); mal++; continue; }
  const src = Object.assign({}, reel, { [cle]: reel[cle].replace(de, () => vers) });
  const e = epreuve(src);
  if (e.length) tues++; else { console.error('  MUTANT VIVANT : ' + nom); mal++; }
}
if (mal) { console.error('\n' + mal + ' mutant(s) vivant(s) ou mal posé(s)'); process.exit(1); }
console.log('OK : ' + tues + ' mutants, tous détectés');
