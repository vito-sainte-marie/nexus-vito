// MULTISITE lot A : section Territoire de Paramètres station (nexus-parametres-station-territoire.js + lexique), sur la colonne station_config.territoire du lot T.
// TESTÉ SUR DOM FACTICE, NON VÉRIFIÉ CONTRE UNE BASE : la migration du lot T n'est pas appliquée ; le client Supabase est un faux qui refuse comme le ferait la contrainte
// (liste fermée). Ce que ce banc ne voit pas : le rendu, la RLS réelle de station_config, la colonne réelle.
//
// Règles gardées (chacune a au moins un mutant plus bas) :
//  R1 territoire non choisi : dit, sans bouton d'écriture ; territoire choisi sans changement : aucun bouton d'écriture
//  R2 premier choix : un geste ; changer un territoire déjà choisi : deux temps (confirmer / garder), rien n'est écrit avant la confirmation
//  R3 l'écriture ne cite que territoire (et updated_at, site) ; une valeur hors liste n'est jamais écrite
//  R4 une erreur d'écriture n'est jamais un succès ; une écriture que la base n'a pas retenue (relecture différente) non plus
//  R5 une lecture en échec ou une valeur hors liste n'est pas « non choisi » : message, aucun formulaire
//  R6 sans droit d'écriture : ni puce ni bouton, les clics sont sans effet
//  R7 une seule écriture à la fois (double clic)
//  R8 la page : conteneur, scripts versionnés, montage ; aucune page d'inventaire touchée ; lexique : tout le texte
'use strict';
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm');
const RACINE = __dirname;
const FICHIERS = ['nexus-vocabulaire-territoire.js', 'nexus-parametres-station-territoire.js'];
const flush = async () => { for (let i = 0; i < 12; i++) await new Promise((r) => setImmediate(r)); };

function charger(dir) {
  const g = { console: { log() {}, error() {}, warn() {} }, setTimeout: () => 0, Date };
  g.window = g; vm.createContext(g);
  FICHIERS.forEach((f) => vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), g, { filename: f }));
  return g;
}
const LISTE_DEUX = { martinique: 'Martinique', territoire_b: 'Territoire B' };   // liste fictive à deux valeurs pour tester le changement
function faux(territoire, opts) {
  opts = opts || {};
  const b = { territoire, upserts: [], lectures: 0, erreurEcriture: false, ignoreEcriture: false, erreurLecture: false };
  b.client = { from(t) { assert.strictEqual(t, 'station_config');
    return { select(c) { assert.strictEqual(c, 'territoire'); return { eq() { return { maybeSingle: async () => { b.lectures++; return b.erreurLecture ? { data: null, error: new Error('lecture') } : { data: { territoire: b.territoire }, error: null }; } }; } }; },
      upsert: async (v, o) => { b.upserts.push({ v, o }); if (b.erreurEcriture) return { error: new Error('écriture') };
        if (!b.ignoreEcriture) { if (!Object.keys(opts.liste || { martinique: 1 }).includes(v.territoire)) return { error: new Error('check') }; b.territoire = v.territoire; } return { error: null }; } }; } };
  return b;
}
function zone() { const z = { innerHTML: '', h: {}, addEventListener(t, f) { z.h[t] = f; } }; return z; }
const clic = async (z, act, valeur) => { z.h.click({ target: { closest: () => ({ getAttribute: (k) => (k === 'data-act' ? act : k === 'data-valeur' ? valeur : null) }) } }); await flush(); };

async function controles(dir) {
  const g = charger(dir), P = g.NexusParametresTerritoire, V = g.NexusVocabTerritoire;
  const r = {}; const essai = async (n, f) => { try { await f(); r[n] = null; } catch (e) { r[n] = e.message.split('\n')[0]; } };
  const boutonsEcriture = (h) => /data-act="(enregistrer|verifier|confirmer)"/.test(h);

  await essai('R1 non choisi : état dit, aucun bouton d’écriture', async () => {
    const b = faux(null), z = zone(); await P.monter({ zone: z, client: b.client, siteId: 's', droitEcriture: true });
    assert.ok(z.innerHTML.indexOf(V.nonChoisi.motif) !== -1 && z.innerHTML.indexOf(V.nonChoisi.badge) !== -1, 'état absent');
    assert.ok(!boutonsEcriture(z.innerHTML), 'bouton d’écriture sans choix');
  });
  await essai('R1 choisi, inchangé : aucun bouton d’écriture, valeur montrée', async () => {
    const b = faux('martinique'), z = zone(); await P.monter({ zone: z, client: b.client, siteId: 's', droitEcriture: true });
    assert.ok(/role-chip actif[^>]*>Martinique/.test(z.innerHTML)); assert.ok(!boutonsEcriture(z.innerHTML)); assert.ok(z.innerHTML.indexOf(V.nonChoisi.motif) === -1, 'dit « non choisi » alors que la valeur existe');
  });
  await essai('R2 premier choix : un geste, un écrit, état relu', async () => {
    const b = faux(null), z = zone(); const m = await P.monter({ zone: z, client: b.client, siteId: 's', droitEcriture: true });
    await clic(z, 'choisir', 'martinique'); assert.ok(/data-act="enregistrer"/.test(z.innerHTML), 'bouton Enregistrer absent'); assert.ok(!/data-act="verifier"/.test(z.innerHTML));
    await clic(z, 'enregistrer');
    assert.strictEqual(b.upserts.length, 1); assert.strictEqual(m.etat.lu, 'martinique'); assert.ok(z.innerHTML.indexOf(V.enregistre) !== -1); assert.ok(!boutonsEcriture(z.innerHTML));
  });
  await essai('R2 changer un territoire choisi : deux temps, rien d’écrit avant la confirmation', async () => {
    const b = faux('martinique', { liste: LISTE_DEUX }), z = zone(); await P.monter({ zone: z, client: b.client, siteId: 's', droitEcriture: true, valeurs: LISTE_DEUX });
    await clic(z, 'choisir', 'territoire_b');
    assert.ok(/data-act="verifier"/.test(z.innerHTML) && !/data-act="enregistrer"/.test(z.innerHTML) && !/data-act="confirmer"/.test(z.innerHTML), 'le changement ne passe pas par la vérification');
    await clic(z, 'verifier');
    assert.strictEqual(b.upserts.length, 0, 'écrit avant la confirmation');
    assert.ok(z.innerHTML.indexOf(V.changement.corps('Martinique', 'Territoire B')) !== -1 && /data-act="confirmer"/.test(z.innerHTML) && /data-act="garder"/.test(z.innerHTML), 'écran de confirmation incomplet');
    await clic(z, 'garder'); assert.strictEqual(b.upserts.length, 0, 'écrit en gardant l’actuel'); assert.ok(/role-chip actif[^>]*>Martinique/.test(z.innerHTML));
    await clic(z, 'choisir', 'territoire_b'); await clic(z, 'verifier'); await clic(z, 'confirmer');
    assert.strictEqual(b.upserts.length, 1); assert.strictEqual(b.territoire, 'territoire_b');
  });
  await essai('R2 « confirmer » sans passer par la vérification n’écrit rien', async () => {
    const b = faux('martinique', { liste: LISTE_DEUX }), z = zone(); await P.monter({ zone: z, client: b.client, siteId: 's', droitEcriture: true, valeurs: LISTE_DEUX });
    await clic(z, 'choisir', 'territoire_b'); await clic(z, 'confirmer'); await clic(z, 'enregistrer'); assert.strictEqual(b.upserts.length, 0, 'écrit sans confirmation');
  });
  await essai('R3 l’écriture ne cite que territoire (site, updated_at), onConflict site', async () => {
    const b = faux(null), z = zone(); await P.monter({ zone: z, client: b.client, siteId: 's', droitEcriture: true });
    await clic(z, 'choisir', 'martinique'); await clic(z, 'enregistrer');
    assert.deepStrictEqual(Object.keys(b.upserts[0].v).sort(), ['site', 'territoire', 'updated_at']); assert.strictEqual(b.upserts[0].o.onConflict, 'site');
  });
  await essai('R3 une valeur hors liste n’est jamais écrite', async () => {
    const b = faux(null), z = zone(); await P.monter({ zone: z, client: b.client, siteId: 's', droitEcriture: true });
    await clic(z, 'choisir', 'mars'); assert.ok(!boutonsEcriture(z.innerHTML), 'bouton pour une valeur hors liste');
    const w = await P.ecrire(b.client, 's', 'mars', ['martinique']); assert.strictEqual(w.ok, false); assert.strictEqual(b.upserts.length, 0);
  });
  await essai('R4 erreur d’écriture : jamais un succès, l’état lu reste', async () => {
    const b = faux(null), z = zone(); b.erreurEcriture = true; const m = await P.monter({ zone: z, client: b.client, siteId: 's', droitEcriture: true });
    await clic(z, 'choisir', 'martinique'); await clic(z, 'enregistrer');
    assert.ok(z.innerHTML.indexOf(V.erreurEcriture) !== -1); assert.ok(z.innerHTML.indexOf(V.enregistre) === -1, 'succès affiché malgré l’erreur'); assert.strictEqual(m.etat.lu, null);
  });
  await essai('R4 écriture non retenue par la base (relecture différente) : pas de succès', async () => {
    const b = faux(null), z = zone(); b.ignoreEcriture = true; const m = await P.monter({ zone: z, client: b.client, siteId: 's', droitEcriture: true });
    await clic(z, 'choisir', 'martinique'); await clic(z, 'enregistrer');
    assert.ok(z.innerHTML.indexOf(V.enregistre) === -1, 'succès affiché alors que la base n’a rien retenu'); assert.ok(z.innerHTML.indexOf(V.erreurEcriture) !== -1); assert.strictEqual(m.etat.lu, null);
  });
  await essai('R5 lecture en échec : message, aucun formulaire, pas « non choisi »', async () => {
    const b = faux(null), z = zone(); b.erreurLecture = true; await P.monter({ zone: z, client: b.client, siteId: 's', droitEcriture: true });
    assert.ok(z.innerHTML.indexOf(V.illisible) !== -1); assert.ok(!/role-chip|data-act/.test(z.innerHTML)); assert.ok(z.innerHTML.indexOf(V.nonChoisi.motif) === -1);
  });
  await essai('R5 valeur lue hors liste : illisible, jamais devinée', async () => {
    const b = faux('atlantide'), z = zone(); await P.monter({ zone: z, client: b.client, siteId: 's', droitEcriture: true });
    assert.ok(z.innerHTML.indexOf(V.illisible) !== -1); assert.ok(!/data-act/.test(z.innerHTML));
  });
  await essai('R6 sans droit d’écriture : ni puce ni bouton, clics sans effet', async () => {
    const b = faux(null), z = zone(); await P.monter({ zone: z, client: b.client, siteId: 's', droitEcriture: false });
    assert.ok(!/data-act|role-chip/.test(z.innerHTML), 'commande visible'); assert.ok(z.innerHTML.indexOf(V.lectureSeule) !== -1);
    await clic(z, 'choisir', 'martinique'); await clic(z, 'enregistrer'); assert.strictEqual(b.upserts.length, 0);
  });
  await essai('R7 double clic : une seule écriture', async () => {
    const b = faux(null), z = zone(); const m = await P.monter({ zone: z, client: b.client, siteId: 's', droitEcriture: true });
    await clic(z, 'choisir', 'martinique');
    const p1 = m.sauver(), p2 = m.sauver(); await Promise.all([p1, p2]); assert.strictEqual(b.upserts.length, 1, 'écritures : ' + b.upserts.length);
  });
  await essai('R1 la liste du lexique est celle de la contrainte du lot T', async () => {
    assert.deepStrictEqual(Object.keys(V.valeurs), ['martinique']);
  });
  return r;
}
function sources(dir) {
  const lire = (f) => fs.readFileSync(path.join(dir, f), 'utf8'); const r = {}; const essai = (n, f) => { try { f(); r[n] = null; } catch (e) { r[n] = e.message.split('\n')[0]; } };
  essai('R8 la page : conteneur, scripts versionnés, montage', () => {
    const h = lire('NEXUS-Parametres-Station-v1.html');
    assert.ok(/id="cardTerritoire"/.test(h)); assert.ok(/nexus-parametres-station-territoire\.js\?v=\w+/.test(h) && /nexus-vocabulaire-territoire\.js\?v=\w+/.test(h), 'scripts non versionnés');
    assert.ok(/NexusParametresTerritoire\.monter\(\{[^}]*cardTerritoire[^}]*\}\)/.test(h), 'section non montée');
    assert.ok(h.indexOf('nexus-vocabulaire-territoire.js') < h.indexOf('nexus-parametres-station-territoire.js'), 'lexique après le module');
  });
  essai('R8 le module ne porte aucun texte visible en dur (tout vient du lexique)', () => {
    const m = lire('nexus-parametres-station-territoire.js').replace(/\/\/.*$/gm, '');
    assert.ok(!/Martinique|Enregistrer|territoire\s+n’a|Garder|Confirmer/.test(m), 'texte en dur dans le module');
  });
  essai('R8 aucune page d’inventaire touchée', () => {
    ['NEXUS-Inventaire-v1.html', 'NEXUS-Inventaire-Manager-v1.html'].forEach((f) => assert.ok(!/territoire/i.test(lire(f)), f));
  });
  return r;
}
function copie() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'territoire-')); FICHIERS.concat(['NEXUS-Parametres-Station-v1.html', 'NEXUS-Inventaire-v1.html', 'NEXUS-Inventaire-Manager-v1.html']).forEach((f) => fs.copyFileSync(path.join(RACINE, f), path.join(d, f))); return d;
}
const MUTANTS = [
  ['nexus-parametres-station-territoire.js', "if (etat.choix && etat.choix !== etat.lu) {", "if (true) {", 'bouton d’écriture même sans changement'],
  ['nexus-parametres-station-territoire.js', "if (!etat.lu) h += '<div class=\"note\" role=\"status\">", "if (false) h += '<div class=\"note\" role=\"status\">", 'état « non choisi » jamais dit'],
  ['nexus-parametres-station-territoire.js', "const suivi = etat.lu ? 'verifier' : 'enregistrer';", "const suivi = 'enregistrer';", 'changement sans confirmation'],
  ['nexus-parametres-station-territoire.js', "else if (act === 'enregistrer') { if (!etat.lu) sauver(); }", "else if (act === 'enregistrer') { sauver(); }", 'enregistrer accepté pour un changement'],
  ['nexus-parametres-station-territoire.js', "else if (act === 'confirmer') { if (etat.confirmation) sauver(); }", "else if (act === 'confirmer') { sauver(); }", 'confirmer sans écran de confirmation'],
  ['nexus-parametres-station-territoire.js', "else if (act === 'garder') { etat.choix = etat.lu; etat.confirmation = false;", "else if (act === 'garder') { sauver(); etat.confirmation = false;", '« Garder » écrit'],
  ['nexus-parametres-station-territoire.js', "{ site: siteId, territoire: valeur, updated_at: new Date().toISOString() }", "{ site: siteId, territoire: valeur, horaires: null, updated_at: new Date().toISOString() }", 'l’écriture cite une autre colonne'],
  ['nexus-parametres-station-territoire.js', "if (permises.indexOf(valeur) === -1) return { ok: false };", "", 'valeur hors liste écrite'],
  ['nexus-parametres-station-territoire.js', "if (permises.indexOf(v) !== -1) { etat.choix = v;", "if (true) { etat.choix = v;", 'valeur hors liste choisissable'],
  ['nexus-parametres-station-territoire.js', "if (!rel.ok || rel.lu !== etat.choix) {", "if (false) {", 'écriture non retenue présentée comme un succès'],

  ['nexus-parametres-station-territoire.js', "if (!w.ok) { etat.enCours = false; etat.erreur = true; rendre(); return; }", "if (!w.ok) { etat.enCours = false; etat.reussi = true; rendre(); return; }", 'succès après une erreur'],
  ['nexus-parametres-station-territoire.js', "if (!r || r.error) return { ok: false };", "if (!r || r.error) return { ok: true, lu: null };", 'lecture en échec = non choisi'],
  ['nexus-parametres-station-territoire.js', "if (brut !== null && brut !== undefined && normaliser(brut, permises) === null) return { ok: false };", "", 'valeur hors liste lue acceptée'],
  ['nexus-parametres-station-territoire.js', "const etat = { lu: null, choix: null, confirmation: false, reussi: false, ro: !o.droitEcriture,", "const etat = { lu: null, choix: null, confirmation: false, reussi: false, ro: false,", 'droit d’écriture ignoré'],
  ['nexus-parametres-station-territoire.js', "if (etat.enCours || etat.ro || !etat.choix) return;", "if (etat.ro || !etat.choix) return;", 'double écriture'],
  ['nexus-vocabulaire-territoire.js', "valeurs: { martinique: 'Martinique' },", "valeurs: { martinique: 'Martinique', guadeloupe: 'Guadeloupe' },", 'liste du lexique plus large que la contrainte'],
  ['nexus-parametres-station-territoire.js', "return h + '<div class=\"note\" role=\"alert\" style=\"color:var(--amber)\">' + esc(L.illisible) + '</div>';", "return h;", 'lecture impossible sans message'],
  ['NEXUS-Parametres-Station-v1.html', "NexusParametresTerritoire.monter({", "NexusParametresTerritoireX.monter({", 'section non montée'],
  ['NEXUS-Parametres-Station-v1.html', "nexus-parametres-station-territoire.js?v=", "nexus-parametres-station-territoire.js?x=", 'script non versionné'],
  ['NEXUS-Inventaire-v1.html', "<head>", "<head><!-- territoire -->", 'page d’inventaire touchée'],
  ['nexus-parametres-station-territoire.js', "return l[v] || '';", "return l[v] || 'Martinique';", 'texte en dur dans le module'],
];
MUTANTS.push(['nexus-parametres-station-territoire.js', [["if (r && r.error) { console.error('Enregistrement territoire:', r.error); return { ok: false }; }", ''], ["if (!rel.ok || rel.lu !== etat.choix) {", 'if (false) {']], null, 'erreur d’écriture ignorée (et relecture aveugle)']);
(async () => {
  const ok = Object.assign({}, await controles(RACINE), sources(RACINE)); const ko = Object.keys(ok).filter((k) => ok[k]);
  ko.forEach((k) => console.error('ECHEC', k, '—', ok[k])); assert.strictEqual(ko.length, 0, 'contrôles en échec');
  console.log('OK — ' + Object.keys(ok).length + ' contrôles sur le dépôt réel');
  let vus = 0;
  for (const [f, de, vers, nom] of MUTANTS) {
    const d = copie(); try {
      const p = path.join(d, f); let s = fs.readFileSync(p, 'utf8');
      for (const [a, b] of (Array.isArray(de) ? de : [[de, vers]])) { assert.strictEqual(s.split(a).length - 1, 1, 'ancre non unique ou absente : ' + nom); s = s.replace(a, b); }
      fs.writeFileSync(p, s);
      let rouge; try { const r = Object.assign({}, await controles(d), sources(d)); rouge = Object.keys(r).filter((k) => r[k]); } catch (e) { rouge = ['plantage']; }
      assert.ok(rouge.length > 0, 'MUTANT VIVANT : ' + nom); vus++;
    } finally { fs.rmSync(d, { recursive: true, force: true }); }
  }
  console.log('OK — ' + vus + ' mutants, tous détectés\n\nTesté sur DOM factice, non vérifié contre une base.');
})().catch((e) => { console.error(e.stack || e.message); process.exit(1); });
