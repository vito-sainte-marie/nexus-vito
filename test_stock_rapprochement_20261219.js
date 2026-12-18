'use strict';

// Épreuve de forme de `supabase/migrations/20261219120000_stock_rapprochement.sql`
// (STOCK-RAPPROCHEMENT, incrément « base », fiche PR #669, revue de Guardian 7851763589)
// et de son retour arrière `supabase/retours/20261219120000_retour_stock_rapprochement.sql`.
//
// Ce canal n'a accès à aucune base : cette épreuve ne dit ni que la fonction rend
// les bons stocks, ni que le planificateur prend I4. Cela se mesure sur Test avec
// outils/stock-rapprochement-*.sql (marqueur VOLUME-SR). Elle garde ce que la
// forme des fichiers peut garantir :
//
//   R1. Entête : security definer, search_path=public, row_security=off,
//       statement_timeout='8s', même signature et même type de retour.
//   R2. lock_timeout 3s en première instruction.
//   R3. Droits : les trois revokes de 20260904175723 l.91-93 réaffirmés à
//       l'identique, en fin de fichier ; aucun grant, aucun alter.
//   R4. Clés : les 35 clés de 20260831134506 inchangées et dans le même ordre,
//       plus `rapprochement` en dernier, à cinq valeurs exactement (A10).
//   R5. Site : row_security=off, donc chaque table lue est filtrée par p_site
//       dans la requête, products compris (exigence de Guardian). Les blocs sont
//       DÉCOUPÉS du corps et chaque lecture de table y est recherchée ; seules
//       deux tables jointes par clé depuis une ligne déjà filtrée sont exemptées,
//       comme dans le corps d'origine.
//   R6. Ambigu : un produit dont les ventes portent deux noms ou plus ne reçoit
//       aucun stock importé (sn exige cv.nb_noms<=1, imp_* ne lit que sa et sn).
//   R7. Normalisation : produits_norm_nom des deux côtés, sans lower ni upper
//       (A2), nom vide exclu ; branche a (code-barres) inchangée.
//   R8. Le reste du corps est identique octet pour octet à 20260831134506 l.8-85.
//   R9. Index : I4 a exactement l'expression de la requête, il est créé avant le
//       retrait d'I2, et rien d'autre n'est détruit.
//   R10. Retour arrière : corps d'origine exact, I2 recréé exactement comme
//        20261216120000 l.63-65, I4 retiré, revokes, une seule transaction.
//   R11. Fiche de qualification : atomique, procédure = retour, blob du
//        fichier cité dans la trace, et mesure de Guardian (7854139107, 18/12,
//        exactitude de 7853912748) portant le blob du fichier, recalculé ici
//        depuis son contenu (pas de sous-processus git : le clone de la CI est
//        superficiel), la date du commentaire, ses chiffres, et le volume
//        VOLUME-SR restant sur Test jusqu'après la Production.
//   R12. Les fichiers d'origine (fonction, enveloppe, index 653) sont inchangés.
//   R13. Jointure de cv sur products (mesure de Guardian 7853912748) : chaque
//        égalité de la jointure portant une expression sur `pr.` a, dans les
//        migrations, un index d'expression identique (site en tête, prédicat
//        `expression is not null`), qu'aucune migration ne retire. Les
//        expressions sont LUES dans le corps de cv, pas recopiées ici.
//
// Chaque règle est éprouvée par des mutants (référentiel 12.10) : une copie
// altérée, en mémoire, que la vérification DOIT refuser.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const assert = require('assert');

const MIGRATIONS = path.join(__dirname, 'supabase', 'migrations');
const FICHIER = path.join(MIGRATIONS, '20261219120000_stock_rapprochement.sql');
const RETOUR = path.join(__dirname, 'supabase', 'retours', '20261219120000_retour_stock_rapprochement.sql');
const FONCTION = path.join(MIGRATIONS, '20260831134506_stock_rpc_optimisee_sans_vue_lente.sql');
const ENVELOPPE = path.join(MIGRATIONS, '20260904175723_verrouiller_rpc_stock_par_site.sql');
const INDEX_653 = path.join(MIGRATIONS, '20261216120000_stock_etat_index.sql');
const QUALIF = path.join(__dirname, 'docs', 'deploiement', 'qualification-ordre-migration-code.json');

const BLOB_FONCTION = '23a85f9d42680e877e129c327125862424fb5e10';
const BLOB_ENVELOPPE = '13f565aad2c610c02f462c02298fd63693ce01b0';
const BLOB_INDEX_653 = '26e1e5a0f3a1a85b89afde77bbcbf828cb55c470';

function testSync(nom, fn) {
  try { fn(); console.log(`OK : ${nom}`); }
  catch (e) { console.error(`FAIL : ${nom}\n  ${e.stack}`); process.exitCode = 1; }
}

function blobGit(contenu) {
  const corps = Buffer.from(contenu, 'utf8');
  return crypto.createHash('sha1')
    .update(Buffer.concat([Buffer.from(`blob ${corps.length}\0`), corps]))
    .digest('hex');
}

function sansCommentaires(sql) {
  return sql.split('\n').map(l => l.replace(/--.*$/, '')).join('\n');
}

// Minuscules et blancs retirés HORS des littéraux.
function minifier(sql) {
  let sortie = '';
  let dansLitteral = false;
  for (const c of sql) {
    if (c === "'") { dansLitteral = !dansLitteral; sortie += c; continue; }
    if (!dansLitteral && /\s/.test(c)) continue;
    sortie += dansLitteral ? c : c.toLowerCase();
  }
  return sortie;
}

function remplacer(texte, avant, apres) {
  assert.strictEqual(texte.split(avant).length - 1, 1, `ancre de mutant absente ou non unique : ${avant}`);
  return texte.replace(avant, apres);
}

// Corps entre `as $$` et `$$;` (une seule fonction par fichier).
function corpsDe(sql) {
  const m = sql.match(/\bas \$\$\n([\s\S]*?)\n\$\$;/);
  if (!m) return null;
  return m[1];
}

// Le corps d'origine : 20260831134506 l.8-85, nom de la fonction changé par 20260904175723 l.88-89.
const lignesFonction = fs.readFileSync(FONCTION, 'utf8').split('\n');
const ORIGINE_TEXTE = lignesFonction.slice(7, 85).join('\n')
  .replace('function public.nexus_stock_lire_etat(p_site text)', 'function public.nexus_stock_lire_etat_donnees(p_site text)');
const ORIGINE_CORPS = corpsDe(ORIGINE_TEXTE + '\n');

const ENTETE_ATTENDU = minifier("create or replace function public.nexus_stock_lire_etat_donnees(p_site text) returns jsonb language sql stable security definer set search_path=public set row_security=off set statement_timeout='8s' as");
const REVOKES = ['public', 'anon', 'authenticated'].map(r => `revokeallonfunctionpublic.nexus_stock_lire_etat_donnees(text)from${r}`);

// Clés de l'objet JSON : littéral suivi d'une virgule, en position de clé.
function cles(corps) {
  const m = corps.match(/jsonb_build_object\(([\s\S]*)\) order by designation\)/);
  if (!m) return null;
  return [...m[1].matchAll(/(?:^|[(,\n]\s*)'([a-z_]+)',/g)].map(x => x[1]);
}

const CAS_RAPPROCHEMENT = "casewhensa.idisnotnullthen'code_barres'whencv.nb_noms>1then'ambigu'whencv.nb_noms=1then'code_barres_ventes'whensn.idisnotnullthen'nom'else'aucun'endrapprochement";
const VALEURS_RAPPROCHEMENT = ['code_barres', 'ambigu', 'code_barres_ventes', 'nom', 'aucun'];

// R5 : découpage en blocs. Latérales d'abord (retirées du texte), puis CTE.
const CTE = new Set(['produits', 'zones_att', 'loc_zone', 'loc', 'comptage', 'base', 'n']);
const EXEMPTES = {
  // jointe par id depuis inventaire_zone_produit p déjà filtrée (corps d'origine l.11)
  inventaire_categories: 'c',
  // jointe par clé depuis inventaire_decenium_snapshot_lignes l déjà filtrée (corps d'origine l.53)
  inventaire_decenium_snapshots: 's',
};
const LECTURES_ATTENDUES = [
  'produits:inventaire_zone_produit p', 'produits:inventaire_categories c',
  'zones_att:inventaire_categories_zones_stock -',
  'loc_zone:inventaire_stock_localise_releves r',
  'm:inventaire_mouvements x',
  'comptage:inventaire_comptages c',
  'sa:stock_releves s', 'cv:products pr', 'cv:stock_releves s2', 'sn:stock_releves s',
  'ss:inventaire_decenium_snapshot_lignes l', 'ss:inventaire_decenium_snapshots s',
].sort();

function blocs(corps) {
  const sortie = [];
  let reste = corps;
  const lat = /left join lateral \(\n((?:(?!left join lateral)[\s\S])*?)\n {1,2}\) (\w+) on true/g;
  let m;
  while ((m = lat.exec(corps))) sortie.push({ nom: m[2], texte: m[1] });
  reste = reste.replace(lat, ' ');
  // CTE : `with produits as (` puis `), nom as (` ; le dernier segment est le select final.
  const morceaux = reste.split(/(?:^with |\n\), )(\w+) as \(/);
  for (let i = 1; i < morceaux.length; i += 2) sortie.push({ nom: morceaux[i], texte: morceaux[i + 1] });
  return sortie;
}

function lectures(bloc) {
  const out = [];
  const re = /(?<!epoch\s)\b(?:from|join)\s+(?!lateral\b)([a-z_][a-z0-9_]*)(?:\s+(?!on\b|where\b|group\b|order\b|left\b|join\b)([a-z_][a-z0-9_]*))?/g;
  let m;
  while ((m = re.exec(bloc.texte))) {
    if (CTE.has(m[1])) continue;
    out.push({ table: m[1], alias: m[2] || null });
  }
  return out;
}

function verifierSite(corps) {
  const ecarts = [];
  const vues = [];
  for (const b of blocs(corps)) {
    for (const { table, alias } of lectures(b)) {
      vues.push(`${b.nom}:${table} ${alias || '-'}`);
      if (EXEMPTES[table] === alias) continue;
      const filtre = alias ? new RegExp(`\\b${alias}\\.site\\s*=\\s*p_site\\b`) : /(?:^|[^.\w])site\s*=\s*p_site\b/;
      if (!filtre.test(b.texte)) ecarts.push(`bloc ${b.nom} : ${table} ${alias || ''} lue sans filtre site=p_site`);
    }
  }
  const attendu = JSON.stringify(LECTURES_ATTENDUES);
  if (JSON.stringify(vues.sort()) !== attendu) ecarts.push(`lectures de tables inattendues : ${vues.join(', ')}`);
  return ecarts;
}

// R8 : le corps neuf, privé des parties changées, égale le corps d'origine privé des siennes.
function neutraliserNeuf(corps) {
  let c = corps;
  const imp = / {3}coalesce\(sa\.quantite_theorique,sn\.quantite_theorique\) imp_stock,[^\n]*\n {3}case when sa\.id is not null[^\n]*rapprochement,\n/;
  if (!imp.test(c)) return null;
  c = c.replace(imp, '@@IMP\n');
  const lat = /\n left join lateral \(\n(?:(?!left join lateral)[\s\S])*?\n \) sa on true\n left join lateral \(\n(?:(?!left join lateral)[\s\S])*?\n \) cv on true\n left join lateral \(\n(?:(?!left join lateral)[\s\S])*?\n \) sn on true\n/;
  if (!lat.test(c)) return null;
  c = c.replace(lat, '\n@@SI\n');
  if (c.split(",'calcule_le',now(),\n 'rapprochement',rapprochement\n").length !== 2) return null;
  return c.replace(",'calcule_le',now(),\n 'rapprochement',rapprochement\n", ",'calcule_le',now()\n");
}
function neutraliserOrigine(corps) {
  return corps
    .replace('   si.quantite_theorique imp_stock,si.releve_le imp_le,si.id imp_id,\n', '@@IMP\n')
    .replace(/\n left join lateral \(\n(?:(?!left join lateral)[\s\S])*?\n \) si on true\n/, '\n@@SI\n');
}
const ORIGINE_NEUTRE = neutraliserOrigine(ORIGINE_CORPS);

function verifier(sql) {
  const ecarts = [];
  const code = sansCommentaires(sql);
  const instructions = [];
  // Découpe en instructions hors du corps $$ ... $$.
  const parts = code.split(/(\$\$[\s\S]*?\$\$)/);
  let courant = '';
  parts.forEach((p, i) => {
    if (i % 2 === 1) { courant += p; return; }
    const morceaux = p.split(';');
    courant += morceaux[0];
    for (const m of morceaux.slice(1)) { instructions.push(courant); courant = m; }
  });
  if (courant.trim()) instructions.push(courant);
  const mins = instructions.map(minifier).filter(Boolean);

  // R2
  if (mins[0] !== "setlocallock_timeout='3s'") ecarts.push(`R2 première instruction : ${mins[0]}`);
  // R1
  const fct = mins.filter(i => i.startsWith('createorreplacefunction'));
  if (fct.length !== 1) ecarts.push(`R1 ${fct.length} fonction(s) au lieu de 1`);
  else if (!fct[0].startsWith(ENTETE_ATTENDU + '$$')) ecarts.push('R1 entête de fonction modifiée');
  // R3
  const fin = mins.slice(-3);
  if (JSON.stringify(fin) !== JSON.stringify(REVOKES)) ecarts.push('R3 les trois revokes ne terminent pas le fichier à l\'identique');
  if (mins.filter(i => i.startsWith('revoke')).length !== 3) ecarts.push('R3 nombre de revokes');
  const horsCorps = parts.filter((_, i) => i % 2 === 0).join(' ').toLowerCase();
  const interdit = horsCorps.match(/\b(grant|alter|truncate|insert|update|delete|policy|trigger|concurrently|security\s+invoker)\b/);
  if (interdit) ecarts.push(`R3 mot interdit hors du corps : ${interdit[1]}`);
  // R9
  const I4 = 'createindexifnotexistsidx_stock_releves_site_article_norm_nomonpublic.stock_releves(site,(public.produits_norm_nom(article)))';
  const DROP_I2 = 'dropindexifexistspublic.idx_stock_releves_site_article_norm';
  const iI4 = mins.indexOf(I4);
  const iDrop = mins.indexOf(DROP_I2);
  if (iI4 < 0) ecarts.push('R9 I4 absent ou modifié');
  if (iDrop < 0) ecarts.push('R9 retrait d\'I2 absent ou modifié');
  if (iI4 >= 0 && iDrop >= 0 && iI4 > iDrop) ecarts.push('R9 I2 retiré avant la création d\'I4');
  if (mins.filter(i => i.startsWith('drop')).length !== 1) ecarts.push('R9 nombre de drop');
  if (mins.filter(i => i.startsWith('createindex')).length !== 2) ecarts.push('R9 nombre d\'index créés (I4 et I5)');
  if (mins.length !== 8) ecarts.push(`${mins.length} instruction(s) au lieu de 8`);

  const corps = corpsDe(sql);
  if (!corps) { ecarts.push('corps introuvable'); return ecarts; }
  const cm = minifier(sansCommentaires(corps));
  // R9 suite : l'expression d'I4 est celle de la requête (alias retiré).
  const exprI4 = I4.match(/\(site,\((.*)\)\)$/)[1].replace(/^public\./, '');
  const exprSn = (cm.match(/andproduits_norm_nom\(s\.article\)=casewhen/) ? 'produits_norm_nom(s.article)' : '').replace(/\bs\./, '');
  const exprS2 = (cm.match(/andproduits_norm_nom\(s2\.article\)=produits_norm_nom\(pr\.article\)/) ? 'produits_norm_nom(s2.article)' : '').replace(/\bs2\./, '');
  if (exprI4 !== exprSn || exprI4 !== exprS2) ecarts.push(`R9 expression d'I4 (${exprI4}) ≠ requête (sn ${exprSn}, exists ${exprS2})`);
  // R4
  const k = cles(corps);
  const k0 = cles(ORIGINE_CORPS);
  if (!k || k.length !== 36 || JSON.stringify(k.slice(0, 35)) !== JSON.stringify(k0) || k[35] !== 'rapprochement') {
    ecarts.push(`R4 clés : ${k && k.length} au lieu de 35 + rapprochement`);
  }
  if (!cm.includes(CAS_RAPPROCHEMENT)) ecarts.push('R4 expression de rapprochement modifiée');
  const valeurs = (cm.match(/casewhensa\.idisnotnull[\s\S]*?endrapprochement/) || [''])[0].match(/'([a-z_]+)'/g) || [];
  if (JSON.stringify(valeurs.map(v => v.slice(1, -1))) !== JSON.stringify(VALEURS_RAPPROCHEMENT)) ecarts.push('R4 valeurs de rapprochement');
  // R5
  verifierSite(sansCommentaires(corps)).forEach(e => ecarts.push('R5 ' + e));
  // R6
  const bl = Object.fromEntries(blocs(sansCommentaires(corps)).map(b => [b.nom, minifier(b.texte)]));
  if (!bl.sn || !bl.sn.startsWith('selects.quantite_theorique,s.releve_le,s.idfromstock_relevesswheresa.idisnullandcv.nb_noms<=1and')) ecarts.push('R6 sn n\'exige plus sa absent et cv.nb_noms<=1');
  if (!cm.includes("coalesce(sa.quantite_theorique,sn.quantite_theorique)imp_stock,coalesce(sa.releve_le,sn.releve_le)imp_le,coalesce(sa.id,sn.id)imp_id,")) ecarts.push('R6 imp_* ne lit plus seulement sa et sn');
  if (!bl.cv || !bl.cv.startsWith('selectcount(*)::intnb_noms,min(x.nom)nomfrom(selectdistinctproduits_norm_nom(pr.article)nomfromproductsprwheresa.idisnull')) ecarts.push('R6 cv ne compte plus les noms distincts');
  if (!bl.sn || !bl.sn.includes("produits_norm_nom(s.article)=casewhencv.nb_noms=1thencv.nomelsenullif(produits_norm_nom(p.designation),'')end")) ecarts.push('R6 sn ne choisit plus le nom des ventes, à défaut la désignation non vide');
  // R7
  if (/\b(lower|upper|initcap)\(/.test(cm)) ecarts.push('R7 lower/upper présent dans le corps (A2)');
  if (!bl.cv || !bl.cv.includes("andproduits_norm_nom(pr.article)<>''")) ecarts.push('R7 nom vide des ventes non exclu');
  if (!bl.cv || !bl.cv.includes('andexists(select1fromstock_relevess2wheres2.site=p_siteands2.quantite_theoriqueisnotnullandproduits_norm_nom(s2.article)=produits_norm_nom(pr.article))')) ecarts.push('R7 exists du relevé modifié');
  if (!bl.cv || !bl.cv.includes("andnullif(btrim(pr.code_barres),'')=nullif(btrim(p.code_barres),'')")) ecarts.push('R7 égalité de code-barres des ventes modifiée');
  if (!bl.sa || bl.sa !== "selects.quantite_theorique,s.releve_le,s.idfromstock_relevesswheres.site=p_siteands.quantite_theoriqueisnotnullandp.code_barresisnotnullandnullif(btrim(s.code_barres),'')=p.code_barresorderbys.releve_ledesc,s.importe_ledesclimit1") ecarts.push('R7 branche a (sa) modifiée');
  if (!bl.sn || !bl.sn.endsWith('orderbys.releve_ledesc,s.importe_ledesclimit1')) ecarts.push('R7 ordre de sn modifié');
  // R8
  const neutre = neutraliserNeuf(corps);
  if (neutre === null) ecarts.push('R8 parties changées introuvables');
  else if (neutre !== ORIGINE_NEUTRE) ecarts.push('R8 le reste du corps diffère de 20260831134506');
  // R13
  verifierIndexProducts(bl.cv, mins).forEach(e => ecarts.push('R13 ' + e));
  return ecarts;
}

// R13 : égalités de la jointure de cv sur products. Clause where de premier
// niveau (avant l'exists), termes `a=b` dont le membre gauche lit `pr.`.
function jointuresProducts(cvMin) {
  if (!cvMin) return null;
  const m = cvMin.match(/fromproductsprwhere(.*?)andexists\(/);
  if (!m) return null;
  const termes = m[1].split(/and(?![^(]*\))/).filter(t => /^[^<>!]*[^<>!]=[^<>!]/.test(t) && t.split('=')[0].includes('pr.'));
  return termes.map(t => t.split('=')[0]);
}

// Instructions minifiées des migrations, celle du lot remplacée par `minsLot`.
const AUTRES_MIGRATIONS = fs.readdirSync(MIGRATIONS).filter(f => f.endsWith('.sql') && path.join(MIGRATIONS, f) !== FICHIER).sort()
  .map(f => ({ f, mins: sansCommentaires(fs.readFileSync(path.join(MIGRATIONS, f), 'utf8')).split(';').map(minifier).filter(Boolean) }));

function verifierIndexProducts(cvMin, minsLot) {
  const ecarts = [];
  const gauches = jointuresProducts(cvMin);
  if (!gauches) return ['jointure de cv sur products introuvable'];
  if (!gauches.includes('pr.site')) ecarts.push('jointure sans pr.site');
  const expressions = gauches.filter(g => g !== 'pr.site');
  if (expressions.length === 0) ecarts.push('aucune expression de jointure lue : épreuve vide');
  const toutes = AUTRES_MIGRATIONS.flatMap(x => x.mins).concat(minsLot);
  for (const g of expressions) {
    const e = g.replace(/\bpr\./g, '');
    const re = new RegExp('^createindex(?:ifnotexists)?([a-z0-9_]+)on(?:public\\.)?products\\(site,\\(' + e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\)\\)where' + e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + 'isnotnull$');
    const idx = toutes.map(i => i.match(re)).filter(Boolean).map(m => m[1]);
    if (idx.length === 0) { ecarts.push(`aucun index products (site,(${e})) where ${e} is not null`); continue; }
    for (const nom of idx) {
      if (toutes.some(i => new RegExp('^dropindex(?:ifexists)?(?:public\\.)?' + nom + '(?:cascade)?$').test(i))) ecarts.push(`index ${nom} retiré par une migration`);
    }
  }
  return ecarts;
}

// R10 : retour arrière.
const LIGNES_653 = fs.readFileSync(INDEX_653, 'utf8').split('\n');
const I2_653 = minifier(LIGNES_653.slice(62, 65).join('\n').replace(/;\s*$/, ''));
function verifierRetour(sql) {
  const ecarts = [];
  const corps = corpsDe(sql);
  if (corps !== ORIGINE_CORPS) ecarts.push('corps différent de 20260831134506 l.8-85');
  const fonction = sql.match(/create or replace function[\s\S]*?\n\$\$;/);
  if (!fonction || fonction[0] !== ORIGINE_TEXTE) ecarts.push('fonction (entête compris) différente de 20260831134506 l.8-85 renommée');
  const reste = sansCommentaires(sql.replace(fonction ? fonction[0] : '', '@@F'));
  const mins = reste.split(';').map(minifier).filter(Boolean);
  const attendu = ['begin', "setlocallock_timeout='3s'", '@@f' + I2_653.slice(0, 0) + I2_653,
    'dropindexifexistspublic.idx_stock_releves_site_article_norm_nom', 'dropindexifexistspublic.idx_products_site_code_barres_norm', ...REVOKES, 'commit'];
  if (JSON.stringify(mins) !== JSON.stringify(attendu)) ecarts.push(`instructions du retour : ${mins.join(' | ')}`);
  if (!I2_653.startsWith('createindexifnotexistsidx_stock_releves_site_article_normonpublic.stock_releves(site,(lower(btrim(article))))where')) ecarts.push('extraction d\'I2 dans 20261216120000 l.63-65');
  if (/\bgrant\b/i.test(sansCommentaires(sql))) ecarts.push('grant dans le retour');
  return ecarts;
}

// R11 : fiche de qualification.
// Chiffres du commentaire 7854139107 (et 7853912748 pour l'exactitude),
// recopiés de la fiche pour qu'aucune réécriture ne les fasse dériver.
const CHIFFRES_MESURE = ['324 / 22 / 22 ms', 'plafond de 100 ms', '123 produits sur 123',
  'code_barres 18, code_barres_ventes 18, ambigu 18, nom 35, aucun 34', 'ambigu avec un import rendu : 0',
  'aucun avec un import rendu : 0', 'aucune fuite entre sites', '(A2)', '8df54a50f204b3605a65223067f62b3a',
  'idx_products_site_code_barres_norm present', 'seul I5', 'lock_timeout de 3 s', 'VOLUME-SR',
  'RESTE sur Test (A et B)', 'apres la Production', 'Production non appliquee'];
function verifierMesure(fiche, blob) {
  const ecarts = [];
  const m = fiche.mesure;
  if (!m) return ['mesure absente'];
  if (m.blob_migration !== blob) ecarts.push('blob de la mesure différent du blob du fichier');
  if (m.blob_provenance !== 'git hash-object supabase/migrations/20261219120000_stock_rapprochement.sql') ecarts.push('provenance du blob');
  if (m.source !== 'catalogue' || m.par !== 'Guardian' || m.lecture_seule !== false) ecarts.push('source, auteur ou lecture_seule');
  if (m.le !== '2026-12-18T21:42:00Z') ecarts.push('date différente du commentaire 7854139107');
  if (!/^PostgreSQL 17\.6\b/.test(m.moteur || '')) ecarts.push('moteur');
  if (!/7854139107/.test(fiche.valide_par || '') || !/7853912748/.test(fiche.valide_par || '')) ecarts.push('valide_par ne cite pas 7854139107 et 7853912748');
  if (fiche.valide_le !== '2026-12-18') ecarts.push('valide_le');
  if (!/7854139107/.test(m.outil || '') || !/begin\/commit/.test(m.outil || '')) ecarts.push('outil');
  if (!/db5f4aa1/.test(m.identite_constatee || '') || !/Production non appliquee/.test(m.identite_constatee || '')) ecarts.push('identité constatée');
  if (!String(blob).startsWith('db5f4aa1')) ecarts.push('le fichier a changé depuis la mesure');
  for (const t of CHIFFRES_MESURE) if (!String(m.verdict || '').includes(t)) ecarts.push(`verdict sans « ${t} »`);
  if (!/4 503 \/ 4 721 \/ 4 283 ms/.test(fiche.trace || '') || !/7 467 lignes/.test(fiche.trace || '')) ecarts.push('trace sans la mesure avant I5');
  if (!/VOLUME-SR/.test(fiche.prochaine_action || '') || !/apres la Production/.test(fiche.prochaine_action || '')) ecarts.push('prochaine_action sans le volume restant');
  return ecarts;
}
function verifierFiche(fiche, blob) {
  const ecarts = [];
  if (!fiche) return ['fiche absente'];
  if (fiche.etat !== 'atomique_ou_procedure_speciale') ecarts.push(`état ${fiche.etat}`);
  if (fiche.procedure !== 'supabase/retours/20261219120000_retour_stock_rapprochement.sql') ecarts.push('procédure');
  if (!fs.existsSync(path.join(__dirname, String(fiche.procedure || '')))) ecarts.push('procédure introuvable');
  if (!String(fiche.trace || '').includes(blob)) ecarts.push('trace sans le blob du fichier');
  ecarts.push(...verifierMesure(fiche, blob));
  const oc = fiche.objets_crees || [];
  if (!oc.includes('function nexus_stock_lire_etat_donnees') || !oc.includes('index idx_stock_releves_site_article_norm_nom') || !oc.includes('index idx_products_site_code_barres_norm')) ecarts.push('objets_crees');
  if (!/A7/.test(fiche.justification || '') || !/gerant/.test(fiche.justification || '')) ecarts.push('A7 réservé au gérant non dit');
  return ecarts;
}

const sql = fs.readFileSync(FICHIER, 'utf8');
const retour = fs.readFileSync(RETOUR, 'utf8');
const FICHE = JSON.parse(fs.readFileSync(QUALIF, 'utf8')).migrations['20261219120000'];

testSync('garde des outils : corps d\'origine extrait, 35 clés, découpage en blocs', () => {
  assert.ok(ORIGINE_CORPS && ORIGINE_CORPS.startsWith('with produits as ('), 'corps d\'origine extrait');
  assert.strictEqual(cles(ORIGINE_CORPS).length, 35);
  assert.notStrictEqual(ORIGINE_NEUTRE, ORIGINE_CORPS, 'neutralisation de l\'origine sans effet');
  assert.ok(ORIGINE_NEUTRE.includes('@@IMP') && ORIGINE_NEUTRE.includes('@@SI'));
  assert.deepStrictEqual(blocs(corpsDe(sql)).map(b => b.nom).sort(), ['base', 'comptage', 'cv', 'loc', 'loc_zone', 'm', 'n', 'produits', 'sa', 'sn', 'ss', 'zones_att']);
  assert.strictEqual(blobGit(''), 'e69de29bb2d1d6434b8b29ae775ad8c2e48c5391');
});

testSync('R1 à R9 : la migration est conforme', () => {
  assert.deepStrictEqual(verifier(sql), []);
});
testSync('R10 : le retour arrière rétablit exactement l\'état d\'avant', () => {
  assert.deepStrictEqual(verifierRetour(retour), []);
});
testSync('R11 : fiche atomique, blob cité, mesure de Guardian 7854139107 au blob du fichier', () => {
  assert.deepStrictEqual(verifierFiche(FICHE, blobGit(sql)), []);
});
testSync('R13 : garde de l\'outil, deux égalités lues dans cv (site et code-barres)', () => {
  const bl = Object.fromEntries(blocs(sansCommentaires(corpsDe(sql))).map(b => [b.nom, minifier(b.texte)]));
  assert.deepStrictEqual(jointuresProducts(bl.cv), ['pr.site', "nullif(btrim(pr.code_barres),'')"]);
});
testSync('R12 : fonction d\'origine, enveloppe et migration 653 inchangées', () => {
  assert.strictEqual(blobGit(fs.readFileSync(FONCTION, 'utf8')), BLOB_FONCTION);
  assert.strictEqual(blobGit(fs.readFileSync(ENVELOPPE, 'utf8')), BLOB_ENVELOPPE);
  assert.strictEqual(blobGit(fs.readFileSync(INDEX_653, 'utf8')), BLOB_INDEX_653);
});

const A_SA = "where s.site=p_site and s.quantite_theorique is not null\n     and p.code_barres is not null";
const MUTANTS = [
  // R1
  ['R1 security invoker', s => remplacer(s, 'security definer\n', 'security invoker\n')],
  ['R1 row_security retiré', s => remplacer(s, 'set row_security=off\n', '')],
  ['R1 search_path élargi', s => remplacer(s, 'set search_path=public\n', 'set search_path=public,pg_temp\n')],
  ['R1 statement_timeout allongé', s => remplacer(s, "set statement_timeout='8s'", "set statement_timeout='30s'")],
  // R2
  ['R2 lock_timeout retiré', s => remplacer(s, "set local lock_timeout = '3s';", '')],
  ['R2 lock_timeout allongé', s => remplacer(s, "lock_timeout = '3s'", "lock_timeout = '30s'")],
  // R3
  ['R3 grant ajouté', s => s + '\ngrant execute on function public.nexus_stock_lire_etat_donnees(text) to authenticated;\n'],
  ['R3 revoke anon retiré', s => remplacer(s, 'revoke all on function public.nexus_stock_lire_etat_donnees(text) from anon;\n', '')],
  ['R3 revoke authenticated changé', s => remplacer(s, 'from authenticated;', 'from service_role;')],
  // R4
  ['R4 clé existante renommée', s => remplacer(s, "'stock_theorique_source',theo_source", "'stock_theorique_origine',theo_source")],
  ['R4 clé rapprochement retirée', s => remplacer(s, ",'calcule_le',now(),\n 'rapprochement',rapprochement\n", ",'calcule_le',now()\n")],
  ['R4 valeur ambigu renommée', s => remplacer(s, "then 'ambigu'", "then 'ambigue'")],
  ['R4 sixième valeur', s => remplacer(s, "else 'aucun' end rapprochement", "when ss.snapshot_id is not null then 'snapshot' else 'aucun' end rapprochement")],
  // R5 (bloquants)
  ['R5 ventes d\'un autre site (pr.site retiré)', s => remplacer(s, 'where sa.id is null and pr.site=p_site\n', 'where sa.id is null\n')],
  ['R5 relevé de l\'exists d\'un autre site (s2.site retiré)', s => remplacer(s, 'where s2.site=p_site and ', 'where ')],
  ['R5 sa sans site', s => remplacer(s, A_SA, "where s.quantite_theorique is not null\n     and p.code_barres is not null")],
  ['R5 sn sans site', s => remplacer(s, 'cv.nb_noms<=1 and s.site=p_site and', 'cv.nb_noms<=1 and')],
  ['R5 site d\'une autre table (pr.site=s2.site)', s => remplacer(s, 'pr.site=p_site', 'pr.site=pr.site')],
  ['R5 table nouvelle lue', s => remplacer(s, ' from produits p\n', ' from produits p\n left join sites st on true\n')],
  // R6
  ['R6 ambigu reçoit un stock (nb_noms<=1 retiré)', s => remplacer(s, 'where sa.id is null and cv.nb_noms<=1 and', 'where sa.id is null and')],
  ['R6 ambigu prend min(nom)', s => remplacer(s, 'case when cv.nb_noms=1 then cv.nom else', 'case when cv.nb_noms>=1 then cv.nom else')],
  ['R6 noms non distincts', s => remplacer(s, 'select distinct produits_norm_nom(pr.article) nom', 'select produits_norm_nom(pr.article) nom')],
  ['R6 imp_stock lit le snapshot', s => remplacer(s, 'coalesce(sa.quantite_theorique,sn.quantite_theorique) imp_stock', 'coalesce(sa.quantite_theorique,sn.quantite_theorique,ss.quantite_stock) imp_stock')],
  // R7
  ['R7 lower ajouté (A2)', s => remplacer(s, 'and produits_norm_nom(s.article)=case', 'and lower(produits_norm_nom(s.article))=case')],
  ['R7 nom vide des ventes accepté', s => remplacer(s, "and produits_norm_nom(pr.article)<>''\n", '')],
  ['R7 exists retiré', s => remplacer(s, "and exists (\n         select 1 from stock_releves s2\n         where s2.site=p_site and s2.quantite_theorique is not null\n           and produits_norm_nom(s2.article)=produits_norm_nom(pr.article)\n       )\n", '')],
  ['R7 désignation vide acceptée', s => remplacer(s, "else nullif(produits_norm_nom(p.designation),'') end", 'else produits_norm_nom(p.designation) end')],
  ['R7 branche a sans btrim', s => remplacer(s, "nullif(btrim(s.code_barres),'')=p.code_barres", "nullif(s.code_barres,'')=p.code_barres")],
  ['R7 ordre de sn inversé', s => remplacer(s, "end\n   order by s.releve_le desc,s.importe_le desc limit 1", "end\n   order by s.releve_le asc,s.importe_le desc limit 1")],
  // R8
  ['R8 seuil de fiabilité changé', s => remplacer(s, "abs(extract(epoch from reel_le-theo_le))<=900,false)", "abs(extract(epoch from reel_le-theo_le))<=1800,false)")],
  ['R8 comptage sans recomptage_manager', s => remplacer(s, ",'recomptage_manager')", ')')],
  // R9
  ['R9 I4 avec lower', s => remplacer(s, '(site, (public.produits_norm_nom(article)))', '(site, (lower(public.produits_norm_nom(article))))')],
  ['R9 I4 partiel', s => remplacer(s, '(site, (public.produits_norm_nom(article)));', "(site, (public.produits_norm_nom(article))) where nullif(btrim(code_barres), '') is null;")],
  ['R9 I2 retiré avant I4', s => {
    const drop = 'drop index if exists public.idx_stock_releves_site_article_norm;\n';
    return remplacer(remplacer(s, drop, ''), '-- I4 avant le retrait', drop + '-- I4 avant le retrait');
  }],
  ['R9 I1 détruit aussi', s => s + '\ndrop index if exists public.idx_stock_releves_site_code_barres_norm;\n'],
  ['R9 concurrently', s => remplacer(s, 'create index if not exists idx_stock_releves_site_article_norm_nom', 'create index concurrently if not exists idx_stock_releves_site_article_norm_nom')],
  // R13
  ['R13 I5 retiré', s => remplacer(s, "create index if not exists idx_products_site_code_barres_norm\n  on public.products (site, (nullif(btrim(code_barres), '')))\n  where nullif(btrim(code_barres), '') is not null;\n", '')],
  ['R13 expression de I5 sans btrim (différente du lateral)', s => remplacer(s, "(site, (nullif(btrim(code_barres), '')))", "(site, (nullif(code_barres, '')))")],
  ['R13 expression de I5 en lower (différente du lateral)', s => remplacer(s, "(site, (nullif(btrim(code_barres), '')))", "(site, (lower(nullif(btrim(code_barres), ''))))")],
  ['R13 I5 sans site en tête', s => remplacer(s, "(site, (nullif(btrim(code_barres), '')))", "((nullif(btrim(code_barres), '')))")],
  ['R13 I5 sans prédicat partiel', s => remplacer(s, "\n  where nullif(btrim(code_barres), '') is not null;", ';')],
  ['R13 I5 sur une autre table', s => remplacer(s, 'on public.products (site,', 'on public.stock_releves (site,')],
  ['R13 lateral changé sans index (trim au lieu de btrim)', s => remplacer(s, "and nullif(btrim(pr.code_barres),'')=nullif(btrim(p.code_barres),'')", "and nullif(trim(pr.code_barres),'')=nullif(btrim(p.code_barres),'')")],
  ['R13 I5 créé puis retiré', s => s + '\ndrop index if exists public.idx_products_site_code_barres_norm;\n'],
];

MUTANTS.forEach(([nom, muter]) => {
  testSync(`mutant refusé : ${nom}`, () => {
    const mutant = muter(sql);
    assert.notStrictEqual(mutant, sql, 'le mutant ne change rien');
    const ecarts = verifier(mutant);
    assert.ok(ecarts.length > 0, 'la vérification accepte le mutant');
    // Un mutant R13 doit être refusé PAR R13, pas seulement par une règle voisine.
    if (nom.startsWith('R13')) assert.ok(ecarts.some(e => e.startsWith('R13')), `refusé hors R13 : ${ecarts.join(' ; ')}`);
  });
});

const MUTANTS_RETOUR = [
  ['corps d\'origine altéré', s => remplacer(s, "abs(extract(epoch from reel_le-theo_le))<=900,false)", "abs(extract(epoch from reel_le-theo_le))<=901,false)")],
  ['I2 recréé sans lower', s => remplacer(s, '(site, (lower(btrim(article))))', '(site, (btrim(article)))')],
  ['I2 recréé sans prédicat', s => remplacer(s, "(site, (lower(btrim(article))))\n  where nullif(btrim(code_barres), '') is null;", '(site, (lower(btrim(article))));')],
  ['I4 laissé en place', s => remplacer(s, 'drop index if exists public.idx_stock_releves_site_article_norm_nom;\n', '')],
  ['I5 laissé en place', s => remplacer(s, 'drop index if exists public.idx_products_site_code_barres_norm;\n', '')],
  ['revoke anon oublié', s => remplacer(s, 'revoke all on function public.nexus_stock_lire_etat_donnees(text) from anon;\n', '')],
  ['commit retiré', s => remplacer(s, '\ncommit;', '\n')],
  ['grant ajouté', s => remplacer(s, '\ncommit;', '\ngrant execute on function public.nexus_stock_lire_etat_donnees(text) to anon;\ncommit;')],
  ['security definer perdu', s => remplacer(s, 'security definer\n', 'security invoker\n')],
];
MUTANTS_RETOUR.forEach(([nom, muter]) => {
  testSync(`mutant refusé (retour) : ${nom}`, () => {
    const mutant = muter(retour);
    assert.notStrictEqual(mutant, retour);
    assert.ok(verifierRetour(mutant).length > 0, 'la vérification accepte le mutant');
  });
});

const MUTANTS_FICHE = [
  ['mesure retirée', f => { delete f.mesure; }],
  ['mesure réduite à une source', f => { f.mesure = { source: 'catalogue' }; }],
  ['blob de la mesure faux', f => { f.mesure.blob_migration = 'ff98d64d' + f.mesure.blob_migration.slice(8); }],
  ['mesure datée autrement que le commentaire', f => { f.mesure.le = '2026-12-18T21:31:10Z'; }],
  ['valide_par ne cite plus 7854139107', f => { f.valide_par = f.valide_par.replace('7854139107', '7853912748'); }],
  ['valide_par ne cite plus 7853912748', f => { f.valide_par = f.valide_par.replace('7853912748', 'Guardian'); }],
  ['moteur changé', f => { f.mesure.moteur = 'PostgreSQL 15.8 (Test)'; }],
  ['temps altéré', f => { f.mesure.verdict = f.mesure.verdict.replace('324 / 22 / 22 ms', '324 / 22 / 220 ms'); }],
  ['exactitude altérée', f => { f.mesure.verdict = f.mesure.verdict.replace('123 produits sur 123', '122 produits sur 123'); }],
  ['classe ambigu recomptée', f => { f.mesure.verdict = f.mesure.verdict.replace('ambigu 18', 'ambigu 17'); }],
  ['fuite entre sites effacée', f => { f.mesure.verdict = f.mesure.verdict.replace('aucune fuite entre sites', 'fuite non mesuree'); }],
  ['md5 du corps altéré', f => { f.mesure.verdict = f.mesure.verdict.replace('8df54a50', '8df54a51'); }],
  ['I5 absent de la mesure', f => { f.mesure.verdict = f.mesure.verdict.replace('idx_products_site_code_barres_norm present', 'index present'); }],
  ['volume restant effacé du verdict', f => { f.mesure.verdict = f.mesure.verdict.replace('RESTE sur Test (A et B)', 'retire de Test'); }],
  ['prochaine_action sans le volume', f => { f.prochaine_action = 'GO Production du gerant.'; }],
  ['mesure avant I5 effacée de la trace', f => { f.trace = f.trace.replace('4 503 / 4 721 / 4 283 ms', 'plusieurs secondes'); }],
  ['Production dite appliquée', f => { f.mesure.verdict = f.mesure.verdict.replace('Production non appliquee', 'Production appliquee'); }],
  ['état additif', f => { f.etat = 'additive_compatible_avant_code'; }],
  ['procédure inexistante', f => { f.procedure = 'supabase/retours/absent.sql'; }],
  ['blob effacé de la trace', f => { f.trace = f.trace.replace(/[0-9a-f]{40}/, '0'.repeat(40)); }],
  ['I5 absent d\'objets_crees', f => { f.objets_crees = f.objets_crees.filter(o => o !== 'index idx_products_site_code_barres_norm'); }],
  ['A7 effacé', f => { f.justification = f.justification.replace('A7', 'A?'); }],
];
MUTANTS_FICHE.forEach(([nom, muter]) => {
  testSync(`mutant refusé (fiche) : ${nom}`, () => {
    const f = JSON.parse(JSON.stringify(FICHE));
    muter(f);
    assert.ok(verifierFiche(f, blobGit(sql)).length > 0);
  });
});
testSync('mutant refusé (fiche) : fichier modifié après inscription du blob', () => {
  assert.ok(verifierFiche(FICHE, blobGit(sql + '\n')).length > 0);
});
