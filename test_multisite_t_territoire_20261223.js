// MULTISITE lot T : les règles de TVA de rayon valent pour un TERRITOIRE (station_config.territoire), plus pour un site.
// Décision du gérant du 22/12 : deux copies de la règle, JavaScript et SQL, liées au territoire Martinique.
// Règle 12.10 : règle, épreuve, mutants. Aucun taux, aucune règle de rayon n'est modifié par ce lot.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
function ok(c, m) { assert.ok(c, m); n++; }

const SRC_REGLES = lire('nexus-tva-regles-pilote.js');
const SRC_MESURE = lire('nexus-produits-mesure.js');
const SRC_ECRAN = lire('nexus-politique-tarifaire-ecran.js');
const MIGRATION = lire('supabase/migrations/20261223100000_multisite_t_territoire.sql');
const RETOUR = lire('supabase/retours/20261223100000_retour_multisite_t_territoire.sql');

// Charge le module des règles depuis un texte (éventuellement muté) dans un bac isolé.
function chargerRegles(src) {
  const sb = { console }; sb.window = sb; sb.globalThis = sb; vm.createContext(sb);
  vm.runInContext(src, sb, { filename: 'nexus-tva-regles-pilote.js' });
  return sb.NexusTvaReglesPilote;
}
const ligne = (cat, art) => ({ categorie: cat, article: art });
const D = '2026-11-01', F = '2026-11-30';

// L'épreuve. Elle reçoit un module de règles ; elle doit passer sur le vrai fichier et rougir sur chaque mutant.
function epreuveRegles(R) {
  const cartes = ligne('Cartes prépayées', 'Recharge Orange 10');
  // Un site du territoire reçoit les règles, quel que soit son identifiant : territoire en entrée, pas site.
  assert.ok(R.regleDeRayon(cartes, 'martinique'), 'territoire martinique : règle trouvée');
  assert.strictEqual(R.regleDeRayon(cartes, 'martinique').taux_confirme, 8.5);
  assert.strictEqual(R.regleDeRayon(ligne('Cigarettes', 'Marlboro rouge'), ' Martinique ').taux_confirme, 0, 'casse et espaces de bord sans effet');
  // Un site sans territoire, ou d'un autre territoire, ou l'identifiant du pilote donné à la place du territoire : aucune règle.
  [null, undefined, '', '   ', 'guadeloupe', 'site-pilote', 42, {}].forEach(t => assert.strictEqual(R.regleDeRayon(cartes, t), null, 'aucune règle pour ' + JSON.stringify(t)));
  // La règle de rayon elle-même ne change pas (aucun taux touché).
  assert.strictEqual(R.TVA_CONFIRMATIONS_PILOTE.length, 7);
  assert.strictEqual(R.regleDeRayon(ligne('Cartes prépayées', 'Carte Haïti 5'), 'martinique').taux_confirme, 0);
  assert.strictEqual(R.regleDeRayon(ligne('Gaz', 'Gaz bleu'), 'martinique').taux_confirme, 0);
  assert.strictEqual(R.regleDeRayon(ligne('Snacking', 'Chips'), 'martinique'), null, 'hors rayons décidés : rien');
  n += 9;
}
function epreuveLecture(R) {
  const client = (rep) => ({ from: t => { assert.strictEqual(t, 'station_config'); const q = { _f: {}, select(c) { assert.strictEqual(c, 'territoire'); return q; }, eq(c, v) { q._f[c] = v; return q; },
    maybeSingle() { if (rep instanceof Error) return Promise.reject(rep); return Promise.resolve(typeof rep === 'function' ? rep(q._f) : rep); } }; return q; } });
  return (async () => {
    assert.strictEqual(await R.lireTerritoire(client(f => ({ data: { territoire: f.site === 'a' ? ' Martinique' : null }, error: null })), 'a'), 'martinique');
    assert.strictEqual(await R.lireTerritoire(client({ data: { territoire: null }, error: null }), 'a'), null, 'territoire nul : null');
    assert.strictEqual(await R.lireTerritoire(client({ data: null, error: null }), 'a'), null, 'ligne absente : null');
    assert.strictEqual(await R.lireTerritoire(client({ data: { territoire: 'martinique' }, error: { message: 'refus' } }), 'a'), null, 'erreur : null, jamais une règle supposée');
    assert.strictEqual(await R.lireTerritoire(client(new Error('réseau')), 'a'), null, 'exception : null');
    assert.strictEqual(await R.lireTerritoire(null, 'a'), null);
    assert.strictEqual(await R.lireTerritoire(client({ data: { territoire: 'martinique' }, error: null }), ''), null, 'sans site : null');
    n += 7;
  })();
}

(async () => {
  // 1. Le vrai fichier passe.
  const R = chargerRegles(SRC_REGLES);
  epreuveRegles(R); await epreuveLecture(R);

  // 2. Mutants : chacun doit rougir l'épreuve (règle 12.10).
  const MUTANTS = [
    ['règle liée au site pilote au lieu du territoire', s => s.replace("function reglesDuTerritoire(territoire) { return territoireNormalise(territoire) === TERRITOIRE_REGLES; }", "function reglesDuTerritoire(territoire) { return territoire === 'site-pilote'; }")],
    ['règle applicable à tout site (garde retirée)', s => s.replace("if (!reglesDuTerritoire(territoire)) return null;", "")],
    ['territoire nul accepté (repli silencieux vers les règles)', s => s.replace("=== TERRITOIRE_REGLES; }", "=== TERRITOIRE_REGLES || territoire == null; }")],
    ['comparaison sans normalisation (casse et espaces)', s => s.replace("return territoireNormalise(territoire) === TERRITOIRE_REGLES;", "return territoire === TERRITOIRE_REGLES;")],
    ['erreur de lecture traitée comme territoire connu', s => s.replace("return r && !r.error && r.data ? territoireNormalise(r.data.territoire) : null;", "return r && r.data ? territoireNormalise(r.data.territoire) : null;")],
    ['exception de lecture propagée', s => s.replace("} catch (e) { return null; }", "} catch (e) { throw e; }")],
    ['taux de la règle de rayon modifié', s => s.replace("taux_confirme: 8.5", "taux_confirme: 5.5")],
  ];
  for (const [nom, mut] of MUTANTS) {
    const src = mut(SRC_REGLES);
    assert.notStrictEqual(src, SRC_REGLES, 'le mutant « ' + nom + ' » modifie bien le source');
    let rouge = false;
    try { const M = chargerRegles(src); epreuveRegles(M); await epreuveLecture(M); } catch (e) { rouge = true; }
    assert.ok(rouge, 'le mutant « ' + nom + ' » doit rougir l\'épreuve'); n++;
  }

  // 3. Câblage : les deux consommateurs lisent le territoire, plus l'identifiant du site.
  ok(/TR\.regleDeRayon\(r, territoire\)/.test(SRC_MESURE) && !/regleDeRayon\(r, site\)/.test(SRC_MESURE), 'mesure : règle de rayon liée au territoire');
  ok(/const territoire = a\.territoire \|\| null/.test(SRC_MESURE), 'mesure : territoire reçu en argument');
  ok(/TR\.reglesDuTerritoire\(S\.territoire\)/.test(SRC_ECRAN) && !/S\.site === /.test(SRC_ECRAN), 'Scanner : contexte lié au territoire');
  ok(!/SITE_PILOTE/.test(SRC_REGLES + SRC_MESURE + SRC_ECRAN), 'plus aucune constante de site pilote dans les règles de TVA');
  ok(!/vito-/.test(SRC_REGLES), 'aucun identifiant de site dans le fichier des règles');
  const PRODUITS = lire('NEXUS-Produits-v1.html'), ACHATS = lire('nexus-achats-import.js');
  ok(/lireTerritoire\(nexusClient, SITE_ACTUEL\)/.test(PRODUITS) && /territoire: TERRITOIRE_ACTUEL/.test(PRODUITS) && /territoire: await TERRITOIRE_PROMESSE/.test(PRODUITS), 'page Produits : territoire lu et passé à la mesure et au Scanner');
  ok(/territoire: donnees\.territoire \|\| null/.test(ACHATS) && /donnees\.territoire = await territoire/.test(ACHATS), 'Achats : territoire lu et passé à la mesure');

  // 4. Cache : tout fichier modifié est rechargé par toutes les pages qui l'incluent.
  const pages = fs.readdirSync(__dirname).filter(f => /^NEXUS-.*\.html$/.test(f));
  ['nexus-tva-regles-pilote.js', 'nexus-produits-mesure.js', 'nexus-politique-tarifaire-ecran.js', 'nexus-achats-import.js'].forEach(js => {
    const re = new RegExp('<script[^>]*src="' + js.replace(/\./g, '\\.') + '(\\?v=([^"]*))?"');
    const versions = pages.map(p => [p, (lire(p).match(re) || [])]).filter(x => x[1].length);
    ok(versions.length >= 1, js + ' : au moins une page le charge');
    // Format de l'arbre source (date-heure) ou de l'arbre construit par outils/build.sh (empreinte de 12 caractères) : la CI mesure l'arbre construit.
    versions.forEach(([p, m]) => ok(/^(\d{8}-\d{4}|[0-9a-f]{12})$/.test(m[2] || ''), p + ' : ' + js + ' versionné (' + m[2] + ')'));
    ok(new Set(versions.map(x => x[1][2])).size === 1, js + ' : la même version sur toutes les pages qui le chargent');
  });

  // 5. SQL : même règle que le JavaScript, liée au territoire, signature et sécurité inchangées.
  const corps = MIGRATION.slice(MIGRATION.indexOf('create or replace function public.produits_confirmation_tva'));
  ok(/security definer/.test(corps) && /set search_path = public, pg_temp/.test(corps) && /\bstable\b/.test(corps), 'SQL : SECURITY DEFINER, stable, search_path fixe conservés');
  ok(/produits_confirmation_tva\(p_site text, p_article text, p_code text, p_categorie text,\s+out taux numeric, out confirme_le date\)/.test(corps), 'SQL : signature inchangée');
  ok(/from public\.station_config c where c\.site = p_site/.test(corps) && /v_territoire is distinct from '([a-z]+)'/.test(corps), 'SQL : territoire lu sur la ligne de configuration du site');
  ok(corps.match(/v_territoire is distinct from '([a-z]+)'/)[1] === R.TERRITOIRE_REGLES, 'SQL et JavaScript : même territoire');
  ok(!/p_site\s*<>|p_site\s*=\s*'/.test(corps), 'SQL : plus de comparaison à un identifiant de site');
  // Même jeu de règles : rayons, taux et date de confirmation identiques aux données JavaScript.
  const datesJs = [...new Set(R.TVA_CONFIRMATIONS_PILOTE.map(r => r.confirme_le))];
  ok(datesJs.length === 1 && corps.indexOf("date '" + datesJs[0] + "'") > 0, 'SQL : même date de confirmation que le JavaScript');
  R.TVA_CONFIRMATIONS_PILOTE.forEach(r => { ok(corps.indexOf(r.rayon) > 0, 'SQL : rayon « ' + r.rayon + ' » présent'); ok(corps.indexOf('taux := ' + r.taux_confirme + ';') > 0, 'SQL : taux ' + r.taux_confirme + ' présent'); });
  // Colonne : liste fermée, nullable, reprise bornée, idempotence.
  ok(/add column if not exists territoire text null/.test(MIGRATION), 'colonne nullable, add column if not exists');
  ok(/check \(territoire is null or territoire in \('martinique'\)\)/.test(MIGRATION), 'liste fermée portée par un CHECK');
  ok(/update public\.station_config set territoire = 'martinique' where territoire is null/.test(MIGRATION), 'reprise limitée aux lignes encore nulles');
  ok(/if not exists \(select 1 from pg_constraint/.test(MIGRATION), 'contrainte posée seulement si absente');
  ok(!/\bgrant\b|\brevoke\b|create policy|create trigger|drop /i.test(MIGRATION.replace(/--.*$/gm, '')), 'aucun droit, aucune politique, aucun déclencheur, aucun drop dans la migration');
  // Retour arrière : restaure l'ancienne fonction puis retire contrainte et colonne.
  ok(/create or replace function public\.produits_confirmation_tva/.test(RETOUR) && /drop constraint if exists station_config_territoire_check/.test(RETOUR) && /drop column if exists territoire/.test(RETOUR), 'retour : fonction restaurée, contrainte et colonne retirées');
  ok(RETOUR.indexOf('create or replace function') < RETOUR.indexOf('drop column'), 'retour : la fonction est restaurée avant que la colonne disparaisse');
  // Prose : aucun tiret long ni espace insécable dans les fichiers du lot.
  [MIGRATION, RETOUR, lire('test_multisite_t_territoire_20261223.js')].forEach(t => ok(!/[\u2013\u2014\u00a0\u202f]/.test(t), 'ni tiret long ni espace insécable'));

  // 6. Mutants du SQL : la comparaison au site pilote ou la suppression de la garde rougissent les assertions SQL.
  const mutantsSql = [
    ['retour au site pilote', c => c.replace(/if v_territoire is distinct from 'martinique' then return; end if;/, "if p_site <> 'x' then return; end if;")],
    ['garde supprimée', c => c.replace(/if v_territoire is distinct from 'martinique' then return; end if;/, '')],
    ['territoire sans filtre de site', c => c.replace('where c.site = p_site;', ';')],
  ];
  const assertionsSql = c => { assert.ok(/from public\.station_config c where c\.site = p_site/.test(c) && /v_territoire is distinct from '([a-z]+)'/.test(c)); assert.ok(!/p_site\s*<>|p_site\s*=\s*'/.test(c)); };
  assertionsSql(corps);
  mutantsSql.forEach(([nom, m]) => { const c = m(corps); assert.notStrictEqual(c, corps, nom); assert.throws(() => assertionsSql(c), undefined, 'le mutant SQL « ' + nom + ' » doit rougir'); n++; });

  console.log('test_multisite_t_territoire_20261223 : ' + n + ' vérifications OK');
})().catch(e => { console.error(e); process.exit(1); });
