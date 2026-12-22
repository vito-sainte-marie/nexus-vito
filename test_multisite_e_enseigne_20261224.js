// MULTISITE lot E : l'enseigne de la station pilote sa bannière (station_config.enseigne, section Enseigne de Paramètres station).
// TESTÉ SUR DOM FACTICE, NON VÉRIFIÉ CONTRE UNE BASE : la migration 20261223090000 n'est pas appliquée ; les clients Supabase sont des faux.
//
// Règles gardées (chacune a au moins un mutant plus bas) :
//  E1 une seule liste : le CHECK de la migration, ENSEIGNES (bannière) et le lexique de la section portent les mêmes clés, libellés et photos ; les photos existent
//  E2 une seule règle de bannière : plus de liste de sites ; enseigne connue = bandeau ; aucune enseigne, autre site, valeur hors liste = rien ; photo d'une page
//     que l'enseigne ne possède pas = rien ; l'aperçu Test n'existe qu'avec le paramètre, sur le site de Test
//  E3 charger() : lit station_config.enseigne ; une erreur, une ligne absente ou une valeur hors liste donnent AUCUNE enseigne (jamais de repli), sans jamais lever
//  E4 nexus-auth.js lit l'enseigne avant de rendre la main, seulement si le module de bannière est chargé, sans jamais bloquer
//  E5 la migration : colonne nullable sans défaut, CHECK, reprise gardée, aucun GRANT/POLICY/fonction ; retour arrière ; qualification sans mesure
//  E6 la section : état vide dit, aucun bouton tant que rien ne change, écriture limitée à enseigne, « aucune enseigne » écrit null, hors liste jamais écrite,
//     erreur jamais un succès, relecture, lecture en échec sans formulaire, lecture seule, un seul envoi
//  E7 les pages : conteneur, scripts versionnés, montage ; chaque page qui charge le module de bannière et nexus-auth.js les versionne ; les deux pages d'inventaire
//     ne portent aucune logique d'enseigne
'use strict';
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const RACINE = __dirname;
const FICHIERS = ['nexus-banniere-station.js', 'nexus-vocabulaire-enseigne.js', 'nexus-parametres-station-enseigne.js', 'nexus-auth.js', 'nexus-station-config-lecture.js',
  'NEXUS-Parametres-Station-v1.html', 'NEXUS-Inventaire-v1.html', 'NEXUS-Inventaire-Manager-v1.html', 'NEXUS-App-v1.html', 'NEXUS-Cockpit-v2.html',
  'supabase/migrations/20261223090000_multisite_e_enseigne.sql', 'supabase/retours/20261223090000_retour_multisite_e_enseigne.sql', 'docs/deploiement/qualification-ordre-migration-code.json'];
const flush = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); };
const JSONP = (x) => JSON.parse(JSON.stringify(x));

function banniere(dir) {
  const doc = { documentElement: { getAttribute: () => 'sombre' }, head: null, querySelectorAll: () => [], getElementById: () => null };
  const g = { document: doc, window: { location: { search: '' } }, console, URLSearchParams, module: {} }; g.window.document = doc; vm.createContext(g);
  vm.runInContext(fs.readFileSync(path.join(dir, 'nexus-banniere-station.js'), 'utf8') + '\nthis.__N = NexusBanniereStation;', g);
  return g.__N;
}
const clientEnseigne = (reponse) => { const b = { lectures: [] }; b.client = { from(t) { assert.strictEqual(t, 'station_config'); return { select(c) { b.lectures.push(c); return { eq: () => ({ maybeSingle: async () => { if (reponse === 'leve') throw new Error('réseau'); return reponse; } }) }; } }; } }; return b; };

async function controlesBanniere(dir) {
  const r = {}; const essai = async (n, f) => { try { await f(); r[n] = null; } catch (e) { r[n] = e.message.split('\n')[0]; } };
  const lire = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
  await essai('E1 une seule liste : CHECK, ENSEIGNES et lexique concordent', async () => {
    const B = banniere(dir); const V = vm.runInNewContext(lire('nexus-vocabulaire-enseigne.js') + '; NexusVocabEnseigne', {});
    const check = (lire('supabase/migrations/20261223090000_multisite_e_enseigne.sql').match(/enseigne in \(([^)]*)\)/) || [])[1] || '';
    const sql = check.split(',').map((x) => x.trim().replace(/'/g, '')).filter(Boolean).sort();
    assert.deepStrictEqual(sql, Object.keys(B.ENSEIGNES).sort(), 'CHECK et ENSEIGNES diffèrent'); assert.deepStrictEqual(Object.keys(V.enseignes).sort(), Object.keys(B.ENSEIGNES).sort(), 'lexique et ENSEIGNES diffèrent');
    Object.keys(B.ENSEIGNES).forEach((k) => { assert.strictEqual(V.enseignes[k].libelle, B.ENSEIGNES[k].libelle, 'libellé ' + k); assert.strictEqual(V.enseignes[k].photo, B.ENSEIGNES[k].photo, 'photo ' + k); });
  });
  await essai('E1 les photos de chaque enseigne existent', async () => {
    const B = banniere(dir);
    Object.keys(B.ENSEIGNES).forEach((k) => { const e = B.ENSEIGNES[k];
      ['', '-nuit'].forEach((n) => [800, 1200, 1600].forEach((w) => assert.ok(fs.existsSync(path.join(RACINE, e.photo + n + '-' + w + '.webp')), e.photo + n + '-' + w)));
      e.pages.forEach((p) => assert.ok(fs.existsSync(path.join(RACINE, p)), p)); });
  });
  await essai('E2 plus de liste de sites dans le module', async () => { assert.ok(!/SITES_BANNIERE_VITO/.test(lire('nexus-banniere-station.js'))); });
  await essai('E2 enseigne connue : bandeau ; aucune, autre site, hors liste : rien', async () => {
    const B = banniere(dir); const o = { sizes: 'x' };
    assert.strictEqual(B.html('s1', o), '', 'bandeau avant lecture');
    B.definirEnseigne('s1', 'vito'); assert.ok(B.html('s1', o).indexOf('am-banniere') !== -1, 'pas de bandeau'); assert.strictEqual(B.html('s2', o), '', 'bandeau pour un autre site'); assert.strictEqual(B.siteAvecBanniere('s2', false), false);
    B.definirEnseigne('s1', null); assert.strictEqual(B.html('s1', o), '', 'bandeau sans enseigne');
    B.definirEnseigne('s1', 'inconnue'); assert.strictEqual(B.html('s1', o), '', 'bandeau pour une valeur hors liste'); assert.strictEqual(B.enseigneDe('s1'), null);
    B.definirEnseigne('s1', ' VITO '); assert.ok(B.html('s1', o).indexOf('am-banniere') !== -1, 'valeur normalisée refusée');
  });
  await essai('E2 le bandeau porte la photo et le texte de SON enseigne', async () => {
    const B = banniere(dir); B.definirEnseigne('s1', 'vito'); const h = B.html('s1', { sizes: 'x' });
    assert.ok(h.indexOf(B.ENSEIGNES.vito.photo + '-nuit-800.webp') !== -1 && new RegExp('alt="[^"]*' + B.ENSEIGNES.vito.libelle + '[^"]*"').test(h), h.slice(0, 160));
  });
  await essai('E2 photo propre à une page : possédée par l’enseigne, sinon rien', async () => {
    const B = banniere(dir); B.definirEnseigne('s1', 'vito');
    const poss = B.ENSEIGNES.vito.pages[0]; assert.ok(B.html('s1', { photos: { jour: poss, nuit: poss } }).indexOf('data-photo-jour="' + poss + '"') !== -1);
    assert.strictEqual(B.html('s1', { photos: { jour: 'assets/autre/page.webp', nuit: 'assets/autre/page-nuit.webp' } }), '', 'photo d’une page que l’enseigne ne possède pas');
  });
  await essai('E2 chaque page à photo propre est servie par l’enseigne', async () => {
    const B = banniere(dir); const ext = { 'NEXUS-Cockpit-v2.html': 'assets/cockpit/cockpit-entete-jour-1200.webp', 'NEXUS-Inventaire-Manager-v1.html': 'assets/controle/controle-banniere-jour-1600.webp', 'NEXUS-Inventaire-v1.html': 'assets/inventaire/inventaire-banniere-sombre.webp' };
    Object.keys(ext).forEach((f) => { assert.ok(lire(f).indexOf(ext[f]) !== -1, f + ' ne cite plus ' + ext[f]); assert.ok(B.ENSEIGNES.vito.pages.indexOf(ext[f]) !== -1, f + ' : photo absente de l’enseigne'); });
  });
  await essai('E2 aperçu Test : seulement le site de Test avec le paramètre', async () => {
    const B = banniere(dir);
    assert.strictEqual(B.html('nexus-station-test', { sizes: 'x' }), ''); assert.strictEqual(B.html('autre-site', { apercu: true, sizes: 'x' }), ''); assert.ok(B.html('nexus-station-test', { apercu: true, sizes: 'x' }).indexOf('am-banniere') !== -1);
  });
  await essai('E3 charger : lit enseigne, la pose pour le site', async () => {
    const B = banniere(dir), c = clientEnseigne({ data: { enseigne: 'vito' }, error: null }); const x = await B.charger(c.client, 's1');
    assert.deepStrictEqual(JSONP(x), { ok: true, enseigne: 'vito' }); assert.deepStrictEqual(c.lectures, ['enseigne']); assert.strictEqual(B.enseigneDe('s1'), 'vito');
  });
  await essai('E3 charger : erreur, exception, ligne absente, hors liste = aucune enseigne, sans lever', async () => {
    for (const rep of [{ data: null, error: new Error('x') }, 'leve', { data: null, error: null }, { data: { enseigne: 'zzz' }, error: null }, { data: { enseigne: null }, error: null }]) {
      const B = banniere(dir); B.definirEnseigne('s1', 'vito'); const x = await B.charger(clientEnseigne(rep).client, 's1');
      assert.strictEqual(x.enseigne, null, 'enseigne gardée : ' + JSON.stringify(rep)); assert.strictEqual(B.enseigneDe('s1'), null); assert.strictEqual(B.html('s1', { sizes: 'x' }), '', 'bandeau malgré tout');
    }
    const B = banniere(dir); assert.strictEqual((await B.charger(clientEnseigne({ data: null, error: new Error('x') }).client, 's1')).ok, false);
  });
  await essai('E3 charger : passe par la lecture partagée quand elle existe', async () => {
    const g = { document: { documentElement: { getAttribute: () => 'sombre' }, head: null, querySelectorAll: () => [], getElementById: () => null }, window: { location: { search: '' } }, console, URLSearchParams, module: {}, appels: [] };
    g.window.document = g.document; g.NexusStationConfig = { colonne: async (c, s, n) => { g.appels.push(n); return { data: { enseigne: 'vito' }, error: null }; } }; vm.createContext(g);
    vm.runInContext(fs.readFileSync(path.join(dir, 'nexus-banniere-station.js'), 'utf8') + '\nthis.__N = NexusBanniereStation;', g);
    await g.__N.charger({ from() { throw new Error('lecture directe'); } }, 's1'); assert.deepStrictEqual(JSONP(g.appels), ['enseigne']);
  });
  await essai('E3 la lecture partagée de l’accueil porte enseigne', async () => { assert.ok(/COLONNES = \[[^\]]*'enseigne'/.test(lire('nexus-station-config-lecture.js'))); });
  return r;
}

function sources(dir) {
  const lire = (f) => fs.readFileSync(path.join(dir, f), 'utf8'); const r = {}; const essai = (n, f) => { try { f(); r[n] = null; } catch (e) { r[n] = e.message.split('\n')[0]; } };
  essai('E4 nexus-auth.js lit l’enseigne, seulement si le module est chargé, avant de rendre la main', () => {
    const a = lire('nexus-auth.js'); const i = a.indexOf('async function nexusRequireAuth'); const j = a.indexOf('\n}\n', i); const f = a.slice(i, j);
    assert.ok(/typeof NexusBanniereStation !== 'undefined' && typeof NexusBanniereStation\.charger === 'function'\) \? Promise\.resolve\(\)\.then\(function \(\) \{ return NexusBanniereStation\.charger\(nexusClient, employee\.site_id\); \}\)\.catch\(function \(\) \{ return null; \}\) : null/.test(f), 'lecture gardée absente');
    assert.ok(/if \(enseigneEnCours\) await enseigneEnCours;[^\n]*\n[^\n]*nexusNoterPageConsultee[^\n]*\n\s*return employee;/.test(f), 'attente avant le retour absente');
    assert.ok(f.indexOf('enseigneEnCours =') < f.indexOf('nexusPriseDePosteManquante(employee)'), 'la lecture ne part pas en parallèle des gardes');
  });
  essai('E5 migration : colonne, CHECK, reprise gardée, rien d’autre', () => {
    const m = lire('supabase/migrations/20261223090000_multisite_e_enseigne.sql').replace(/--.*$/gm, '');
    assert.ok(/add column if not exists enseigne text null;/.test(m), 'colonne'); assert.ok(!/default/i.test(m.replace(/comment on[^;]*;/g, '')), 'défaut'); assert.ok(/check \(enseigne is null or enseigne in \('vito'\)\)/.test(m), 'CHECK');
    assert.ok(/update public\.station_config\s+set enseigne = 'vito'\s+where site = 'vito-sainte-marie'\s+and enseigne is null;/.test(m), 'reprise gardée'); assert.ok(!/insert into/i.test(m), 'ligne créée');
    assert.ok(!/\b(grant|revoke|policy|create function|create or replace function|trigger|drop table|delete from)\b/i.test(m), 'objet de sécurité');
  });
  essai('E5 retour arrière : contrainte puis colonne', () => {
    const m = lire('supabase/retours/20261223090000_retour_multisite_e_enseigne.sql').replace(/--.*$/gm, '');
    assert.ok(/drop constraint if exists station_config_enseigne_check;\s*alter table public\.station_config drop column if exists enseigne;/.test(m));
  });
  essai('E5 qualification : blob exact, objets, procédure, mesure vide', () => {
    const q = JSON.parse(lire('docs/deploiement/qualification-ordre-migration-code.json')).migrations['20261223090000']; assert.ok(q, 'entrée absente');
    const c = fs.readFileSync(path.join(dir, 'supabase/migrations/20261223090000_multisite_e_enseigne.sql')); const blob = crypto.createHash('sha1').update('blob ' + c.length + '\0').update(c).digest('hex');
    assert.ok(q.trace.indexOf(blob) !== -1, 'blob de la migration périmé : ' + blob); assert.deepStrictEqual(q.mesure, {}); assert.strictEqual(q.procedure, 'supabase/retours/20261223090000_retour_multisite_e_enseigne.sql');
    assert.ok(q.objets_crees.indexOf('column station_config.enseigne') !== -1 && /pas avant jeudi/.test(q.prochaine_action), 'objets ou consigne de date');
  });
  essai('E7 la page Paramètres : conteneur, scripts versionnés, montage', () => {
    const h = lire('NEXUS-Parametres-Station-v1.html');
    assert.ok(/id="cardEnseigne"/.test(h)); assert.ok(/nexus-parametres-station-enseigne\.js\?v=\w+/.test(h) && /nexus-vocabulaire-enseigne\.js\?v=\w+/.test(h), 'scripts non versionnés');
    assert.ok(/NexusParametresEnseigne\.monter\(\{[^}]*cardEnseigne[^}]*\}\)/.test(h), 'section non montée'); assert.ok(h.indexOf('nexus-vocabulaire-enseigne.js') < h.indexOf('nexus-parametres-station-enseigne.js'));
    assert.ok(h.indexOf('nexus-banniere-station.js') === -1 || /nexus-banniere-station\.js\?v=/.test(h), 'module de bannière non versionné');
  });
  essai('E7 le module de la section ne porte aucun texte visible en dur', () => {
    const m = lire('nexus-parametres-station-enseigne.js').replace(/\/\/.*$/gm, ''); assert.ok(!/'[A-ZÉÀ][^'<>]*[a-zé] [^'<>]*'|'(Ajouter|Enregistrer|Modifier|Annuler|Aucune)[^']*'/.test(m), 'texte en dur');
  });
  essai('E7 pages à bannière : le module de bannière et nexus-auth.js sont versionnés', () => {
    const pages = fs.readdirSync(dir).filter((f) => /^NEXUS-.*\.html$/.test(f));
    // Les deux pages d'inventaire ne sont PAS modifiées par ce lot (décision de Guardian) : outils/poser-build-id.js épingle de toute façon chaque actif sur la génération.
    pages.filter((f) => !/^NEXUS-Inventaire(-Manager)?-v1\.html$/.test(f)).forEach((f) => { const h = lire(f);
      (h.match(/<script\b[^>]*\bsrc="nexus-banniere-station\.js[^"]*"/g) || []).forEach((t) => assert.ok(/\?v=[\w-]+"$/.test(t), f + ' : module de bannière sans ?v='));
      (h.match(/<script\b[^>]*\bsrc="nexus-auth\.js[^"]*"/g) || []).forEach((t) => assert.ok(/\?v=[\w-]+"$/.test(t), f + ' : nexus-auth.js sans ?v=')); });
  });
  essai('E7 les pages d’inventaire ne portent aucune logique d’enseigne ni aucun ?v= du lot', () => {
    ['NEXUS-Inventaire-v1.html', 'NEXUS-Inventaire-Manager-v1.html'].forEach((f) => assert.ok(!/20261223ens/.test(lire(f)), f + ' : ?v= du lot'));
    ['NEXUS-Inventaire-v1.html', 'NEXUS-Inventaire-Manager-v1.html'].forEach((f) => assert.ok(!/\benseigne\b|definirEnseigne|NexusParametresEnseigne/i.test(lire(f)), f));
  });
  return r;
}

async function controlesSection(dir) {
  const g = { console: { log() {}, error() {}, warn() {} }, setTimeout: () => 0, Date, document: { documentElement: { getAttribute: () => 'sombre' } } }; g.window = g; vm.createContext(g);
  ['nexus-vocabulaire-enseigne.js', 'nexus-parametres-station-enseigne.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), g, { filename: f }));
  const P = g.NexusParametresEnseigne, V = g.NexusVocabEnseigne; const r = {}; const essai = async (n, f) => { try { await f(); r[n] = null; } catch (e) { r[n] = e.message.split('\n')[0]; } };
  const faux = (enseigne, opts) => { opts = opts || {}; const b = { enseigne, ecrits: [], lectureKo: false, erreurEcriture: false, ignore: false };
    b.client = { from(t) { assert.strictEqual(t, 'station_config'); return {
      select(c) { assert.strictEqual(c, 'enseigne'); return { eq: () => ({ maybeSingle: async () => (b.lectureKo ? { data: null, error: new Error('lecture') } : { data: b.enseigne === undefined ? null : { enseigne: b.enseigne }, error: null }) }) }; },
      upsert: async (v, o) => { b.ecrits.push({ v: JSONP(v), o }); if (b.erreurEcriture) return { error: new Error('écriture') }; if (!b.ignore) { if (v.enseigne !== null && ['vito'].indexOf(v.enseigne) === -1) return { error: new Error('check') }; b.enseigne = v.enseigne; } return { error: null }; } }; } };
    return b; };
  const zone = () => { const z = { innerHTML: '', h: {}, addEventListener(t, f) { z.h[t] = f; } }; return z; };
  const clic = async (z, act, valeur) => { z.h.click({ target: { closest: () => ({ getAttribute: (k) => (k === 'data-act' ? act : k === 'data-valeur' ? valeur : null) }) } }); await flush(); };
  const texte = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const monter = async (b, ro) => { const z = zone(); const m = await P.monter({ zone: z, client: b.client, siteId: 's', droitEcriture: !ro }); return { z, m }; };
  const bouton = (h) => /data-act="enregistrer"/.test(h);
  await essai('E6 aucune enseigne : dit, aucune écriture proposée, pas d’aperçu', async () => {
    const b = faux(null), { z } = await monter(b); assert.ok(z.innerHTML.indexOf(V.videDit) !== -1, 'état vide absent'); assert.ok(!bouton(z.innerHTML)); assert.ok(z.innerHTML.indexOf('<img') === -1, 'aperçu sans enseigne');
    assert.ok(/role-chip actif[^>]*>Aucune enseigne/.test(z.innerHTML));
  });
  await essai('E6 ligne absente = aucune enseigne (pas une erreur)', async () => { const b = faux(undefined), { z } = await monter(b); assert.ok(z.innerHTML.indexOf(V.videDit) !== -1); });
  await essai('E6 enseigne choisie : aperçu de sa vraie photo, aucun bouton tant que rien ne change', async () => {
    const b = faux('vito'), { z } = await monter(b); assert.ok(!bouton(z.innerHTML)); assert.ok(z.innerHTML.indexOf('src="' + V.enseignes.vito.photo + '-nuit-800.webp"') !== -1, 'aperçu'); assert.ok(z.innerHTML.indexOf(V.videDit) === -1);
  });
  await essai('E6 choisir est local, enregistrer écrit enseigne seule, état relu', async () => {
    const b = faux(null), { z, m } = await monter(b); await clic(z, 'choisir', 'vito'); assert.strictEqual(b.ecrits.length, 0, 'écrit avant Enregistrer'); assert.ok(bouton(z.innerHTML));
    await clic(z, 'enregistrer'); assert.strictEqual(b.ecrits.length, 1); assert.deepStrictEqual(Object.keys(b.ecrits[0].v).sort(), ['enseigne', 'site', 'updated_at']); assert.strictEqual(b.ecrits[0].o.onConflict, 'site');
    assert.strictEqual(m.etat.lu, 'vito'); assert.ok(z.innerHTML.indexOf(V.enregistre) !== -1); assert.ok(!bouton(z.innerHTML));
  });
  await essai('E6 « Aucune enseigne » écrit null', async () => {
    const b = faux('vito'), { z } = await monter(b); await clic(z, 'choisir', ''); await clic(z, 'enregistrer'); assert.strictEqual(b.ecrits[0].v.enseigne, null); assert.strictEqual(b.enseigne, null); assert.ok(z.innerHTML.indexOf(V.videDit) !== -1);
  });
  await essai('E6 une valeur hors liste n’est jamais choisissable ni écrite', async () => {
    const b = faux(null), { z } = await monter(b); await clic(z, 'choisir', 'zzz'); assert.ok(!bouton(z.innerHTML)); await clic(z, 'enregistrer'); assert.strictEqual(b.ecrits.length, 0);
    assert.strictEqual((await P.ecrire(b.client, 's', 'zzz', ['vito'])).ok, false); assert.strictEqual(b.ecrits.length, 0);
  });
  await essai('E6 erreur d’écriture : jamais un succès, « Réessayer » proposé', async () => {
    const b = faux(null), { z } = await monter(b); b.erreurEcriture = true; await clic(z, 'choisir', 'vito'); await clic(z, 'enregistrer');
    const t = texte(z.innerHTML); assert.ok(t.indexOf(V.erreurEcriture) !== -1 && t.indexOf(V.enregistre) === -1 && t.indexOf(V.reessayer) !== -1, t.slice(0, 200));
  });
  await essai('E6 écriture non retenue par la base : pas de succès', async () => {
    const b = faux(null), { z, m } = await monter(b); b.ignore = true; await clic(z, 'choisir', 'vito'); await clic(z, 'enregistrer');
    assert.ok(z.innerHTML.indexOf(V.enregistre) === -1 && z.innerHTML.indexOf(V.erreurEcriture) !== -1); assert.strictEqual(m.etat.lu, '');
  });
  await essai('E6 lecture en échec : message, aucun formulaire, pas « aucune enseigne »', async () => {
    const b = faux('vito'); b.lectureKo = true; const { z } = await monter(b); assert.ok(z.innerHTML.indexOf(V.illisible) !== -1 && !/data-act/.test(z.innerHTML) && z.innerHTML.indexOf(V.videDit) === -1);
  });
  await essai('E6 valeur lue hors liste : illisible, jamais devinée', async () => { const b = faux('atlantide'), { z } = await monter(b); assert.ok(z.innerHTML.indexOf(V.illisible) !== -1 && !/data-act/.test(z.innerHTML)); });
  await essai('E6 lecture seule : ni puce ni bouton, clics sans effet', async () => {
    const b = faux('vito'), { z } = await monter(b, true); assert.ok(!/data-act/.test(z.innerHTML) && z.innerHTML.indexOf(V.lectureSeule) !== -1);
    await clic(z, 'choisir', ''); await clic(z, 'enregistrer'); assert.strictEqual(b.ecrits.length, 0);
  });
  await essai('E6 double envoi : une seule écriture', async () => {
    const b = faux(null), { z, m } = await monter(b); await clic(z, 'choisir', 'vito'); const p1 = m.sauver(), p2 = m.sauver(); await Promise.all([p1, p2]); assert.strictEqual(b.ecrits.length, 1);
  });
  await essai('E6 la lecture partagée est invalidée après un enregistrement', async () => {
    const b = faux(null); g.NexusStationConfig = { invalider: (s) => { g.__inv = s; } }; g.__inv = null; const { z } = await monter(b); await clic(z, 'choisir', 'vito'); await clic(z, 'enregistrer'); delete g.NexusStationConfig; assert.strictEqual(g.__inv, 's');
  });
  return r;
}

async function controlesAuth(dir) {
  const r = {}; const essai = async (n, f) => { try { await f(); r[n] = null; } catch (e) { r[n] = e.message.split('\n')[0]; } };
  const a = fs.readFileSync(path.join(dir, 'nexus-auth.js'), 'utf8'); const i = a.indexOf('async function nexusRequireAuth'); const f = a.slice(i, a.indexOf('\n}\n', i));
  const debut = (f.match(/  const enseigneEnCours = [^\n]*;\n/) || [])[0], fin = (f.match(/  if \(enseigneEnCours\) await enseigneEnCours;\n/) || [])[0];
  // Les deux instructions EXACTES de nexusRequireAuth, exécutées dans une fonction qui rend l'employé comme le fait la vraie.
  const lancer = (banniere) => { const g = { nexusClient: {}, NexusBanniereStation: banniere, Promise }; if (banniere === undefined) delete g.NexusBanniereStation; vm.createContext(g);
    return vm.runInContext('(async function (employee) {\n' + debut + '  await Promise.resolve();\n' + fin + '  return employee;\n})', g)({ id: 'e1', site_id: 's1' }); };
  await essai('E4 l’employé est rendu même si la lecture lève ou rejette', async () => {
    assert.ok(debut && fin, 'instructions introuvables');
    for (const b of [{ charger() { throw new Error('boum'); } }, { charger: async () => { throw new Error('rejet'); } }, { charger: async () => ({ ok: false, enseigne: null }) }, { charger: async () => ({ ok: true, enseigne: 'vito' }) }, undefined, {}]) {
      const e = await lancer(b); assert.strictEqual(e.id, 'e1', 'employé non rendu');
    }
  });
  await essai('E4 la page attend la lecture avant de recevoir l’employé', async () => {
    let fini = false; const b = { charger: () => new Promise((res) => setTimeout(() => { fini = true; res({}); }, 5)) };
    const g = { nexusClient: {}, NexusBanniereStation: b, Promise, setTimeout }; vm.createContext(g);
    await vm.runInContext('(async function (employee) {\n' + debut + fin + '  return employee;\n})', g)({ id: 'e1', site_id: 's1' }); assert.strictEqual(fini, true, 'employé rendu avant la fin de la lecture');
  });
  return r;
}

function copie() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'enseigne-'));
  FICHIERS.forEach((f) => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.copyFileSync(path.join(RACINE, f), path.join(d, f)); });
  fs.readdirSync(RACINE).filter((f) => /^NEXUS-.*\.html$/.test(f)).forEach((f) => { if (!fs.existsSync(path.join(d, f))) fs.copyFileSync(path.join(RACINE, f), path.join(d, f)); });
  return d;
}
const B = 'nexus-banniere-station.js', S = 'nexus-parametres-station-enseigne.js', AU = 'nexus-auth.js', MIG = 'supabase/migrations/20261223090000_multisite_e_enseigne.sql', PAGE = 'NEXUS-Parametres-Station-v1.html';
const MUTANTS = [
  [B, "etat.site === siteId ? etat.enseigne : null", "true ? (etat.enseigne || 'vito') : null", 'bandeau pour un autre site ou sans enseigne'],
  [B, "return enseigneDe(siteId) || (siteId === SITE_APERCU_BANNIERE && apercu === true ? 'vito' : null);", "return enseigneDe(siteId) || (siteId === SITE_APERCU_BANNIERE ? 'vito' : null);", 'aperçu Test sans le paramètre'],
  [B, "return enseigneDe(siteId) || (siteId === SITE_APERCU_BANNIERE && apercu === true ? 'vito' : null);", "return enseigneDe(siteId) || (apercu === true ? 'vito' : null);", 'aperçu ouvert à tout site'],
  [B, "typeof v === 'string' && Object.prototype.hasOwnProperty.call(ENSEIGNES, v.trim().toLowerCase()) ? v.trim().toLowerCase() : null", "typeof v === 'string' && v.trim() ? 'vito' : null", 'valeur hors liste acceptée'],
  [B, "if (ENSEIGNES[ens].pages.indexOf(o.photos.jour) === -1) return '';", "", 'photo d’une page non possédée'],
  [B, "if (!r || r.error) { definirEnseigne(siteId, null); return { ok: false, enseigne: null }; }", "if (!r || r.error) { return { ok: false, enseigne: null }; }", 'lecture en échec : enseigne précédente gardée'],
  [B, "catch (e) { definirEnseigne(siteId, null); return { ok: false, enseigne: null }; }", "catch (e) { throw e; }", 'charger lève'],
  [B, "client.from('station_config').select('enseigne').eq('site', siteId).maybeSingle());", "client.from('station_config').select('enseigne, horaires').eq('site', siteId).maybeSingle());", 'lecture d’une autre colonne'],
  [B, "NexusStationConfig.colonne(client, siteId, 'enseigne')", "NexusStationConfig.colonne(client, siteId, 'horaires')", 'lecture partagée d’une autre colonne'],
  [B, "alt: 'La station ViTO de Sainte-Marie : auvent, totem et végétation tropicale',", "alt: 'Autre texte',", 'texte du bandeau de l’enseigne altéré'],
  [B, "photo: 'assets/accueil/accueil-station-vito',", "photo: 'assets/accueil/accueil-station-autre',", 'photo de l’enseigne altérée'],
  [B, "vito: {\n      libelle: 'ViTO',", "vito: {\n      libelle: 'Autre',", 'libellé de l’enseigne altéré'],
  [B, "const ENSEIGNES = {\n    vito: {", "const ENSEIGNES = {\n    vitoo: {", 'clé de l’enseigne altérée'],
  [B, "'assets/pompiste/releve-index-1200.webp'\n      ]", "'assets/pompiste/releve-index-1200.webp',\n        'assets/inconnue.webp'\n      ]", 'photo de page inexistante déclarée'],
  [AU, ".catch(function () { return null; }) : null;", "  : null;", 'lecture qui rejette : l’employé n’est plus rendu'],
  [AU, "  if (enseigneEnCours) await enseigneEnCours;\n", "", 'enseigne non attendue avant le rendu'],
  [AU, "(typeof NexusBanniereStation !== 'undefined' && typeof NexusBanniereStation.charger === 'function') ? Promise.resolve()", "true ? Promise.resolve()", 'lecture sans garde de présence du module'],
  [AU, "  const enseigneEnCours = (typeof", "  await nexusPriseDePosteManquante(employee);\n  const enseigneEnCours = (typeof", 'lecture lancée après les gardes'],
  ['nexus-station-config-lecture.js', ", 'enseigne'];", "];", 'enseigne absente de la lecture partagée'],
  [MIG, "add column if not exists enseigne text null;", "add column if not exists enseigne text null default 'vito';", 'défaut sur la colonne'],
  [MIG, "enseigne in ('vito')", "enseigne in ('vito', 'autre')", 'CHECK plus large que ENSEIGNES'],
  [MIG, "   and enseigne is null;", "   ;", 'reprise sans garde'],
  [MIG, "alter table public.station_config add column if not exists enseigne text null;", "alter table public.station_config add column if not exists enseigne text null;\ngrant update on public.station_config to anon;", 'GRANT dans la migration'],
  [MIG, "comment on column", "insert into public.station_config (site, enseigne) values ('autre-site', 'vito');\ncomment on column", 'ligne créée par la migration'],
  ['supabase/retours/20261223090000_retour_multisite_e_enseigne.sql', "alter table public.station_config drop column if exists enseigne;", "", 'retour arrière sans la colonne'],
  ['docs/deploiement/qualification-ordre-migration-code.json', "\"mesure\": {}\n    }\n  },\n  \"prochaine_action\"", "\"mesure\": {\"x\": 1}\n    }\n  },\n  \"prochaine_action\"", 'mesure inventée dans la qualification'],
  [S, "if (etat.choix !== etat.lu) {", "if (true) {", 'bouton d’écriture sans changement'],
  [S, "if (etat.lu === '' ) h += '<div class=\"note\" role=\"status\">'", "if (false) h += '<div class=\"note\" role=\"status\">'", 'état vide non dit'],
  [S, "enseigne: choix === '' ? null : choix,", "enseigne: choix === '' ? '' : choix,", '« aucune enseigne » écrit une chaîne vide'],
  [S, "enseigne: choix === '' ? null : choix, updated_at", "enseigne: choix === '' ? null : choix, horaires: null, updated_at", 'écriture d’une autre colonne'],
  [S, "if (choix !== '' && permises.indexOf(choix) === -1) return { ok: false };", "", 'valeur hors liste écrite'],
  [S, "if (v === '' || permises.indexOf(v) !== -1) { etat.choix = v;", "if (true) { etat.choix = v;", 'valeur hors liste choisissable'],
  [S, "if (r && r.error) { console.error('enseigne non enregistrée :', r.error); return { ok: false }; }", "", 'erreur d’écriture ignorée (et relecture aveugle)'],
  [S, "if (!rel.ok || rel.lu !== etat.choix) {", "if (false) {", 'écriture non retenue présentée comme un succès'],
  [S, "return v === null ? { ok: false } : { ok: true, lu: v };", "return { ok: true, lu: v === null ? '' : v };", 'valeur hors liste lue = aucune enseigne'],
  [S, "if (!r || r.error) return { ok: false };", "if (!r || r.error) return { ok: true, lu: '' };", 'lecture en échec = aucune enseigne'],
  [S, "ro: !o.droitEcriture,", "ro: false,", 'droit d’écriture ignoré'],
  [S, "if (etat.enCours || etat.ro || etat.choix === etat.lu || etat.choix === null) return;", "if (etat.ro || etat.choix === etat.lu || etat.choix === null) return;", 'double envoi'],
  [S, "if (global.NexusStationConfig && global.NexusStationConfig.invalider) global.NexusStationConfig.invalider(o.siteId);", "", 'lecture partagée non invalidée'],
  [S, "const src = E[actif].photo + (etat.nuit ? '-nuit' : '') + '-800.webp';", "const src = 'assets/accueil/inventee' + (etat.nuit ? '-nuit' : '') + '-800.webp';", 'aperçu d’une photo inventée'],
  ['nexus-vocabulaire-enseigne.js', "enseignes: { vito: { libelle: 'ViTO', photo: 'assets/accueil/accueil-station-vito' } },", "enseignes: { vito: { libelle: 'ViTO', photo: 'assets/accueil/accueil-station-vito' }, autre: { libelle: 'Autre', photo: 'x' } },", 'lexique plus large que le CHECK'],
  [S, "return h + '<div class=\"note\" role=\"alert\" style=\"color:var(--amber)\">' + esc(L.illisible) + '</div>';", "return h;", 'lecture impossible sans message'],
  [S, "return s !== null && permises.indexOf(s) !== -1 ? s : null;", "return s !== null ? s : null;", 'normalisation sans liste fermée'],
  [S, "const L = V(), E = liste(etat), permises = Object.keys(E);", "const L = V(), E = liste(etat), permises = Object.keys(E); const texteEnDur = 'Aucune enseigne choisie ici';", 'texte en dur dans le module'],
  [PAGE, "NexusParametresEnseigne.monter({", "NexusParametresEnseigneX.monter({", 'section non montée'],
  [PAGE, "nexus-parametres-station-enseigne.js?v=", "nexus-parametres-station-enseigne.js?x=", 'script non versionné'],
  ['NEXUS-Inventaire-v1.html', "<head>", "<head><!-- enseigne -->", 'logique d’enseigne dans une page d’inventaire'],
  ['NEXUS-Inventaire-Manager-v1.html', "<head>", "<head><!-- 20261223ens -->", '?v= du lot sur une page d’inventaire'],
  ['NEXUS-App-v1.html', /(<script\b[^>]*\bsrc=")nexus-auth\.js\?v=[^"]*"/, '$1nexus-auth.js"', 'nexus-auth.js sans ?v= sur une page'],
  ['NEXUS-Cockpit-v2.html', /(<script\b[^>]*\bsrc=")nexus-banniere-station\.js\?v=[^"]*"/, '$1nexus-banniere-station.js"', 'module de bannière sans ?v= sur une page'],
];
async function tout(dir) { return Object.assign({}, await controlesBanniere(dir), sources(dir), await controlesAuth(dir), await controlesSection(dir)); }
(async () => {
  const ok = await tout(RACINE); const ko = Object.keys(ok).filter((k) => ok[k]);
  ko.forEach((k) => console.error('ECHEC', k, '—', ok[k])); assert.strictEqual(ko.length, 0, 'contrôles en échec');
  console.log('OK — ' + Object.keys(ok).length + ' contrôles sur le dépôt réel');
  let vus = 0;
  for (const [f, de, vers, nom] of MUTANTS) {
    const d = copie(); try {
      const p = path.join(d, f); let s = fs.readFileSync(p, 'utf8');
      if (de instanceof RegExp) { assert.ok(de.test(s), 'ancre absente : ' + nom); s = s.replace(de, vers); }
      else { assert.strictEqual(s.split(de).length - 1, 1, 'ancre non unique ou absente : ' + nom); s = s.replace(de, () => vers); }
      fs.writeFileSync(p, s);
      let rouge; try { const r = await tout(d); rouge = Object.keys(r).filter((k) => r[k]); } catch (e) { rouge = ['plantage']; }
      assert.ok(rouge.length > 0, 'MUTANT VIVANT : ' + nom); vus++;
    } finally { fs.rmSync(d, { recursive: true, force: true }); }
  }
  console.log('OK — ' + vus + ' mutants, tous détectés\n\nTesté sur DOM factice, non vérifié contre une base.');
})().catch((e) => { console.error(e.stack || e.message); process.exit(1); });
