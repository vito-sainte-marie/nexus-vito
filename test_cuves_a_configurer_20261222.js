'use strict';
// MULTISITE lot C : fin du repli silencieux sur des cuves supposées.
//
// Règles gardées (chacune a au moins un mutant plus bas) :
//   R1  Une station sans configuration de cuves (ligne absente, objet vide, tous produits inactifs) est « à configurer » ;
//       une erreur de lecture n'est PAS « à configurer » (erreur: true), et rien n'est inventé dans les deux cas.
//   R2  Une station qui a une cuve SP et une cuve GO n'a aucune carte, aucun mot, aucune lecture de GNR.
//   R3  Les produits des cuves sont ceux que la station déclare : aucune carte pour un produit absent.
//   R4  Ajouter une cuve donne un identifiant neuf et stable ; retirer une cuve qui a des relevés est refusé.
//   R5  Enregistrer : capacité > 0 sinon rien n'est écrit (message sous le champ) ; l'écriture ne cite que cuves_carburants.
//   R6  Une erreur d'écriture n'affiche jamais « enregistré ».
//   R7  Sans droit d'écriture, la section se lit sans champ ni bouton.
//   R8  Les écrans lisent par NexusCuvesConfig : plus aucun appel à l'ancien chargeur, plus aucun filtre « tout si pas de config »,
//       une page de pilotage sans cuve affiche UNE carte dont le bouton mène à Paramètres.
//   R9  Aucune capacité réelle (20000, 10000, 30000) dans les fichiers du lot.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');

const RACINE = __dirname;
const FICHIERS_MODULES = ['nexus-cuves-config.js', 'nexus-vocabulaire-cuves.js', 'nexus-parametres-station-cuves.js'];

function chargerModules(dir) {
  const g = { console: { log() {}, error() {}, warn() {} }, setTimeout: (f) => 0 };
  g.window = g; vm.createContext(g);
  FICHIERS_MODULES.forEach(f => vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), g, { filename: f }));
  return g;
}

const CUVE = (id, cap) => ({ id, label: 'Cuve ' + id, capacite: cap, limite_remplissage: Number.isFinite(cap) ? Math.floor(cap * 0.95) : null });
const UNE_SP_UNE_GO = { go: { actif: true, label: 'Gasoil (GO)', cuves: [CUVE('cuve1', 8000)] }, sp95: { actif: true, label: 'Sans plomb (SP95)', cuves: [CUVE('cuve1', 6000)] } };

function clientFactice(ligne, erreurLecture) {
  const j = { upserts: [], lectures: 0 };
  j.client = {
    from(table) {
      assert.strictEqual(table, 'station_config');
      return {
        select() { return { eq() { return { maybeSingle: async () => { j.lectures++; return erreurLecture ? { data: null, error: new Error('lecture') } : { data: ligne, error: null }; } }; } }; },
        upsert: async (valeur, opts) => { j.upserts.push({ valeur, opts }); return j.erreurEcriture ? { error: new Error('écriture') } : { error: null }; },
      };
    },
  };
  return j;
}
function zoneFactice() {
  const z = { innerHTML: '', handlers: {}, addEventListener(t, f) { z.handlers[t] = f; }, querySelector() { return null; } };
  return z;
}
function boutonFactice() { const b = { style: {}, disabled: false, textContent: '', addEventListener(t, f) { b.surClic = f; } }; return b; }
const clic = (z, attrs) => z.handlers.click({ target: { closest: () => ({ getAttribute: (n) => attrs[n] }) } });

// Tous les contrôles sont rejoués sur un jeu de fichiers (le réel, puis chaque mutant) : { nom -> erreur | null }.
async function controles(dir) {
  const g = chargerModules(dir);
  const C = g.NexusCuvesConfig, P = g.NexusParametresCuves, V = g.NexusVocabCuves;
  const res = {};
  const essai = async (nom, f) => { try { await f(); res[nom] = null; } catch (e) { res[nom] = e.message.split('\n')[0]; } };

  await essai('R1 ligne absente, objet vide, produits inactifs : à configurer', async () => {
    for (const ligne of [null, { cuves_carburants: null }, { cuves_carburants: {} },
      { cuves_carburants: { go: { actif: false, cuves: [CUVE('a', 1000)] } } }, { cuves_carburants: { go: { actif: true, cuves: [] } } }]) {
      const r = await C.charger(clientFactice(ligne).client, 's');
      assert.strictEqual(r.aConfigurer, true, JSON.stringify(ligne));
      assert.strictEqual(r.erreur, false);
      assert.ok(!r.config || !Object.keys(r.config).some(k => r.config[k] && r.config[k].actif && r.config[k].cuves.length), 'une cuve a été inventée');
    }
  });
  await essai('R1 erreur de lecture : ni à configurer ni inventé', async () => {
    const r = await C.charger(clientFactice(null, true).client, 's');
    assert.strictEqual(r.erreur, true); assert.strictEqual(r.aConfigurer, false); assert.strictEqual(r.config, null);
  });
  await essai('R1 une configuration réelle est rendue telle quelle', async () => {
    const r = await C.charger(clientFactice({ cuves_carburants: UNE_SP_UNE_GO }).client, 's');
    assert.strictEqual(r.aConfigurer, false); assert.deepStrictEqual(r.config, UNE_SP_UNE_GO);
  });
  await essai('R1 produitsActifs ne rend que les produits qui ont une cuve', () => {
    assert.deepStrictEqual(Array.from(C.produitsActifs(UNE_SP_UNE_GO, ['go', 'sp95', 'gnr'])), ['go', 'sp95']);
    assert.deepStrictEqual(Array.from(C.produitsActifs(null, ['go', 'sp95', 'gnr'])), []);
    assert.deepStrictEqual(Array.from(C.produitsActifs({ go: { actif: false, cuves: [CUVE('a', 1)] } }, ['go'])), []);
  });
  await essai('R2 une cuve SP, une cuve GO : aucun mot GNR', () => {
    const h = P.html({ config: UNE_SP_UNE_GO, declares: null, aConfigurer: false, ro: false, erreurs: [], historique: {} });
    assert.ok(/Gasoil \(GO\)/.test(h) && /Sans plomb \(SP95\)/.test(h), 'les deux cartes manquent');
    assert.ok(!/GNR|non routier|gnr/i.test(h), 'GNR cité : ' + (h.match(/.{20}(GNR|non routier|gnr).{20}/i) || [''])[0]);
  });
  await essai('R3 produits déclarés : aucune carte pour un produit absent', () => {
    const cfg = Object.assign({}, UNE_SP_UNE_GO, { gnr: { actif: true, label: 'Gasoil non routier (GNR)', cuves: [CUVE('cuve1', 3000)] } });
    const h = P.html({ config: cfg, declares: ['go', 'sp95'], aConfigurer: false, ro: false, erreurs: [], historique: {} });
    assert.ok(!/GNR/.test(h), 'carte GNR alors que le produit n’est pas déclaré');
    assert.deepStrictEqual(Array.from(P.produitsAffiches(cfg, ['go'])), ['go']);
  });
  await essai('R3 aucun produit déclaré : message, pas de bouton inventé', () => {
    const h = P.html({ config: {}, declares: [], aConfigurer: true, ro: false, erreurs: [], historique: {} });
    assert.ok(h.indexOf(V.parametres.sansProduit) !== -1); assert.ok(!/data-act=/.test(h), 'bouton sans destination');
  });
  await essai('R3 sans fournisseur de produits : liste fermée proposée, état « à configurer » dit', () => {
    const h = P.html({ config: {}, declares: null, aConfigurer: true, ro: false, erreurs: [], historique: {} });
    assert.ok(h.indexOf(V.aConfigurer.titre) !== -1 && h.indexOf(V.aConfigurer.motif) !== -1, 'état absent');
    assert.strictEqual((h.match(/data-act="ajouter-produit"/g) || []).length, 3);
  });
  await essai('R3 l’état « à configurer » ne cite aucun produit (c’est une station, pas un carburant)', () => {
    assert.ok(!/GNR|SP95|\bGO\b|Gasoil|Sans plomb/.test(JSON.stringify([V.aConfigurer, V.lectureImpossible])), 'produit cité dans l’état');
  });
  await essai('R4 ajouter une cuve : identifiant neuf, jamais un existant', () => {
    const c = { go: { actif: true, cuves: [CUVE('cuve1', 1), CUVE('cuve3', 2)] } };
    P.ajouterCuve(c, 'go'); P.ajouterCuve(c, 'go');
    const ids = c.go.cuves.map(x => x.id);
    assert.strictEqual(new Set(ids).size, ids.length, 'identifiant en double : ' + ids);
    assert.ok(ids.includes('cuve1') && ids.includes('cuve3'), 'une cuve existante a changé d’identifiant');
  });
  await essai('R4 retirer une cuve qui a des relevés : pas de bouton Retirer', () => {
    const h = P.html({ config: UNE_SP_UNE_GO, declares: null, aConfigurer: false, ro: false, erreurs: [], historique: { 'go/cuve1': true } });
    const bloc = h.slice(h.indexOf('data-produit="go"'), h.indexOf('data-produit="sp95"'));
    assert.ok(!/data-act="retirer"/.test(bloc), 'Retirer proposé sur une cuve qui a des relevés');
    assert.ok(bloc.indexOf(V.parametres.cuveAvecReleves) !== -1);
    const bloc2 = h.slice(h.indexOf('data-produit="sp95"'));
    assert.ok(/data-act="retirer"/.test(bloc2), 'Retirer absent sur une cuve sans relevé');
  });
  await essai('R4 retirer une cuve sans relevé', () => {
    const c = { go: { actif: true, cuves: [CUVE('cuve1', 1), CUVE('cuve2', 2)] } };
    P.retirerCuve(c, 'go', 'cuve1'); assert.deepStrictEqual(c.go.cuves.map(x => x.id), ['cuve2']);
  });
  await essai('R5 capacité nulle, négative ou vide : refusée avec message sous le champ', () => {
    for (const cap of [null, 0, -5, 'abc']) { const e = P.valider({ go: { actif: true, cuves: [CUVE('a', cap)] } }); assert.strictEqual(e.length, 1, String(cap)); assert.strictEqual(e[0].champ, 'capacite', String(cap)); }
    assert.strictEqual(P.valider({ go: { actif: false, cuves: [CUVE('a', 0)] } }).length, 0, 'un produit inactif n’est pas contrôlé');
    const h = P.html({ config: UNE_SP_UNE_GO, declares: null, aConfigurer: false, ro: false, erreurs: [{ cle: 'go', id: 'cuve1', champ: 'capacite' }], historique: {} });
    assert.ok(h.indexOf(V.parametres.erreurCapacite) !== -1 && /role="alert"/.test(h));
  });
  await essai('R5 monter + enregistrer : capacité invalide, rien n’est écrit', async () => {
    const j = clientFactice({ cuves_carburants: { go: { actif: true, label: 'Gasoil (GO)', cuves: [CUVE('cuve1', null)] } } });
    const z = zoneFactice(), b = boutonFactice();
    await P.monter({ zone: z, bouton: b, client: j.client, siteId: 's', droitEcriture: true });
    await b.surClic();
    assert.strictEqual(j.upserts.length, 0, 'écriture malgré une capacité vide');
    assert.ok(z.innerHTML.indexOf(V.parametres.erreurCapacite) !== -1);
  });
  await essai('R5 monter + enregistrer : écriture limitée à cuves_carburants', async () => {
    const j = clientFactice({ cuves_carburants: UNE_SP_UNE_GO });
    const z = zoneFactice(), b = boutonFactice(); const note = { style: {} };
    await P.monter({ zone: z, bouton: b, noteOk: note, client: j.client, siteId: 's', droitEcriture: true });
    await b.surClic();
    assert.strictEqual(j.upserts.length, 1);
    assert.deepStrictEqual(Object.keys(j.upserts[0].valeur).sort(), ['cuves_carburants', 'site', 'updated_at']);
    assert.strictEqual(j.upserts[0].opts.onConflict, 'site');
    assert.strictEqual(note.style.display, 'block');
  });
  await essai('R5 un site sans configuration : ajouter un produit puis enregistrer écrit sa première configuration', async () => {
    const j = clientFactice(null);
    const z = zoneFactice(), b = boutonFactice();
    const m = await P.monter({ zone: z, bouton: b, client: j.client, siteId: 's', droitEcriture: true });
    assert.strictEqual(m.etat.aConfigurer, true);
    clic(z, { 'data-act': 'ajouter-produit', 'data-carb': 'sp95' });
    assert.strictEqual(m.etat.config.sp95.cuves.length, 1);
    m.etat.config.sp95.cuves[0].capacite = 5000;
    m.etat.config.sp95.cuves[0].limite_remplissage = 4500;
    await b.surClic();
    assert.strictEqual(j.upserts.length, 1); assert.strictEqual(m.etat.aConfigurer, false);
  });
  await essai('R6 erreur d’écriture : aucune note « enregistré », message d’échec', async () => {
    const j = clientFactice({ cuves_carburants: UNE_SP_UNE_GO }); j.erreurEcriture = true;
    const z = zoneFactice(), b = boutonFactice(); const note = { style: {} };
    await P.monter({ zone: z, bouton: b, noteOk: note, client: j.client, siteId: 's', droitEcriture: true });
    await b.surClic();
    assert.notStrictEqual(note.style.display, 'block'); assert.ok(z.innerHTML.indexOf(V.parametres.erreurEnregistrement) !== -1);
  });
  await essai('R7 sans droit d’écriture : ni champ ni bouton', async () => {
    const j = clientFactice({ cuves_carburants: UNE_SP_UNE_GO });
    const z = zoneFactice(), b = boutonFactice();
    await P.monter({ zone: z, bouton: b, client: j.client, siteId: 's', droitEcriture: false });
    assert.ok(!/<input|data-act=/.test(z.innerHTML), 'champ ou bouton visible'); assert.strictEqual(b.style.display, 'none');
    assert.ok(z.innerHTML.indexOf(V.parametres.lectureSeule) !== -1);
  });
  await essai('R1 lecture impossible : message, pas de formulaire', async () => {
    const z = zoneFactice(), b = boutonFactice();
    await P.monter({ zone: z, bouton: b, client: clientFactice(null, true).client, siteId: 's', droitEcriture: true });
    assert.ok(z.innerHTML.indexOf(V.lectureImpossible.motif) !== -1); assert.ok(!/<input/.test(z.innerHTML)); assert.strictEqual(b.style.display, 'none');
  });
  return res;
}

// Contrôles sur le texte des pages et scripts (R8, R9).
function controlesSource(dir) {
  const lire = f => fs.readFileSync(path.join(dir, f), 'utf8');
  const res = {};
  const essai = (nom, f) => { try { f(); res[nom] = null; } catch (e) { res[nom] = e.message.split('\n')[0]; } };
  const consommateurs = ['nexus-brief-donnees.js', 'NEXUS-Rapport-v1.html', 'NEXUS-Carburants-Pilotage-v1.html', 'NEXUS-Parametres-Station-v1.html'];
  essai('R8 plus aucun appel à l’ancien chargeur à repli', () => {
    consommateurs.forEach(f => assert.ok(!/chargerCuvesConfig\s*\(/.test(lire(f)), f + ' appelle encore chargerCuvesConfig'));
    consommateurs.forEach(f => assert.ok(!/CUVES_PAR_DEFAUT/.test(lire(f)), f + ' cite CUVES_PAR_DEFAUT'));
  });
  essai('R8 plus de filtre « tout produit si pas de configuration »', () => {
    ['nexus-brief-donnees.js', 'NEXUS-Rapport-v1.html', 'NEXUS-Carburants-Pilotage-v1.html'].forEach(f =>
      assert.ok(!/!\w+\.config\s*\|\|\s*!\w+\.config\[|!CUVES_CONFIG\s*\|\|/.test(lire(f)), f + ' garde un filtre qui accepte tout sans configuration'));
  });
  essai('R8 le pilotage rend une carte « à configurer » avant toute jauge', () => {
    const h = lire('NEXUS-Carburants-Pilotage-v1.html');
    assert.ok(/function afficherCuvesAConfigurer/.test(h));
    const i = h.indexOf('if (CONTROLE_CTX.aConfigurer || CONTROLE_CTX.cuvesIllisibles) { afficherCuvesAConfigurer(CONTROLE_CTX); return; }');
    assert.ok(i > 0, 'garde de démarrage absente');
    assert.ok(i < h.indexOf('renderSituation(CONTROLE_CTX);', i - 400), 'la garde vient après le rendu des jauges');
    assert.ok(i < h.indexOf('chargerEtRendreCommandeCarburant();', i), 'la commande part avant la garde');
    assert.ok(/href="NEXUS-Parametres-Station-v1\.html#cardCuvesCarburants"/.test(h), 'bouton sans destination');
    assert.ok(/aConfigurer \|\| cuvesIllisibles\) return/.test(h), 'le chargeur du contrôle calcule sur des cuves absentes');
  });
  essai('R8 la carte rendue par le pilotage : un état, un bouton vers Paramètres, rien d’autre', () => {
    const h = lire('NEXUS-Carburants-Pilotage-v1.html');
    const i = h.indexOf('function afficherCuvesAConfigurer'), j = h.indexOf('function renderSituation', i);
    assert.ok(i > 0 && j > i);
    const cacher = [];
    const zone = { innerHTML: '' };
    const doc = { querySelectorAll: (sel) => (/section\.sec/.test(sel) && /\.topacts/.test(sel) ? [{ id: 'sec-ventes', style: { set display(v) { cacher.push(v); } } }, { id: 'sec-situation', style: { set display(v) { cacher.push('situation masquée'); } } }] : []),
      getElementById: (id) => id === 'situationZone' ? zone : { style: {}, textContent: '' } };
    const g = vm.createContext({ document: doc, NexusVocabCuves: chargerModules(dir).NexusVocabCuves, echapperTexte: v => String(v) });
    vm.runInContext(h.slice(i, j) + '\nthis.f = afficherCuvesAConfigurer;', g);
    g.f({ aConfigurer: true });
    assert.ok(/Cuves à configurer/.test(zone.innerHTML) && /Non disponible/.test(zone.innerHTML), 'état absent');
    assert.strictEqual((zone.innerHTML.match(/<a /g) || []).length, 1, 'un seul bouton attendu');
    assert.ok(/href="NEXUS-Parametres-Station-v1\.html#cardCuvesCarburants"/.test(zone.innerHTML));
    assert.ok(!/GNR|%|autonomie : \d/i.test(zone.innerHTML.replace(/ni autonomie/, '')), 'chiffre ou produit inventé');
    assert.deepStrictEqual(cacher, ['none'], 'les autres sections ne sont pas toutes masquées, ou la section de la carte l’est');
    g.f({ cuvesIllisibles: true });
    assert.ok(/Cuves non lues/.test(zone.innerHTML) && !/<a /.test(zone.innerHTML), 'lecture impossible : pas de bouton');
  });
  essai('R8 la destination du bouton existe dans Paramètres', () => assert.ok(/id="cardCuvesCarburants"/.test(lire('NEXUS-Parametres-Station-v1.html'))));
  essai('R8 les pages chargent le module et versionnent', () => {
    ['NEXUS-Carburants-Pilotage-v1.html', 'NEXUS-Rapport-v1.html', 'NEXUS-Parametres-Station-v1.html', 'NEXUS-App-v1.html', 'NEXUS-Brief-v1.html'].forEach(f =>
      assert.ok(/nexus-cuves-config\.js\?v=\w+/.test(lire(f)), f + ' ne charge pas nexus-cuves-config.js versionné'));
    ['NEXUS-App-v1.html', 'NEXUS-Brief-v1.html'].forEach(f => assert.ok(!/nexus-brief-donnees\.js\?v=20261214p5/.test(lire(f)) && /nexus-brief-donnees\.js\?v=\w/.test(lire(f)), f + ' : ?v= de nexus-brief-donnees.js non bumpé'));
    ['NEXUS-Carburants-Pilotage-v1.html', 'NEXUS-Parametres-Station-v1.html'].forEach(f => assert.ok(/nexus-vocabulaire-cuves\.js\?v=\w+/.test(lire(f)), f + ' ne charge pas le lexique'));
    assert.ok(/nexus-parametres-station-cuves\.js\?v=\w+/.test(lire('NEXUS-Parametres-Station-v1.html')));
  });
  essai('R8 aucune page d’inventaire n’est touchée par le lot', () => {
    ['NEXUS-Inventaire-v1.html', 'NEXUS-Inventaire-Manager-v1.html'].forEach(f => assert.ok(!/nexus-cuves-config|nexus-vocabulaire-cuves/.test(lire(f)), f));
  });
  essai('R9 aucune capacité réelle dans les fichiers du lot', () => {
    FICHIERS_MODULES.concat(['nexus-brief-donnees.js']).forEach(f => assert.ok(!/\b(20000|10000|30000)\b/.test(lire(f)), f + ' contient une capacité réelle'));
  });
  essai('R1 la page ne montre plus de cuve « par défaut » (aucune valeur chiffrée dans Paramètres pour les cuves)', () => {
    const h = lire('NEXUS-Parametres-Station-v1.html');
    assert.ok(/NexusParametresCuves\.monter\(/.test(h)); assert.ok(!/renderCuvesCarburants|lireConfigCuvesFormulaire/.test(h), 'ancien rendu en ligne encore présent');
  });
  return res;
}

function copieDuLot() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cuves-lot-c-'));
  ['nexus-cuves-config.js', 'nexus-vocabulaire-cuves.js', 'nexus-parametres-station-cuves.js', 'nexus-brief-donnees.js', 'NEXUS-Rapport-v1.html', 'NEXUS-Carburants-Pilotage-v1.html',
    'NEXUS-Parametres-Station-v1.html', 'NEXUS-App-v1.html', 'NEXUS-Brief-v1.html', 'NEXUS-Inventaire-v1.html', 'NEXUS-Inventaire-Manager-v1.html'].forEach(f => fs.copyFileSync(path.join(RACINE, f), path.join(dir, f)));
  return dir;
}

// Chaque mutant remplace UNE ancre unique et doit rougir au moins un contrôle.
const MUTANTS = [
  ['nexus-cuves-config.js', "return !!p && p.actif !== false && Array.isArray(p.cuves) && p.cuves.length > 0;\n    });\n  }\n\n  // Les produits", "return !!p;\n    });\n  }\n\n  // Les produits", 'une configuration vide de cuves compte comme configurée'],
  ['nexus-cuves-config.js', "return { config: null, aConfigurer: false, erreur: true };", "return { config: null, aConfigurer: true, erreur: true };", 'une erreur de lecture devient « à configurer »'],
  ['nexus-cuves-config.js', "const config = brut && typeof brut === 'object' && !Array.isArray(brut) ? brut : null;", "const config = brut && typeof brut === 'object' && !Array.isArray(brut) ? brut : { go: { actif: true, cuves: [{ id: 'cuve1', label: 'Cuve 1', capacite: 1000 }] } };", 'repli sur une cuve supposée'],
  ['nexus-cuves-config.js', "return !!p && p.actif !== false && Array.isArray(p.cuves) && p.cuves.length > 0;\n    });\n  }\n\n  async", "return !!p && Array.isArray(p.cuves) && p.cuves.length > 0;\n    });\n  }\n\n  async", 'un produit inactif compte dans produitsActifs'],
  ['nexus-parametres-station-cuves.js', "const cles = ordre || Object.keys(config || {});", "const cles = ordre || Object.keys(config || {});", null],
  ['nexus-parametres-station-cuves.js', "return ORDRE.filter(function (c) { return !!(config && config[c]); });", "return ORDRE.slice();", 'carte pour un produit absent'],
  ['nexus-parametres-station-cuves.js', "if (Array.isArray(declares)) return ORDRE.filter(function (c) { return declares.indexOf(c) !== -1; });", "if (Array.isArray(declares)) return ORDRE.slice();", 'les produits déclarés sont ignorés'],
  ['nexus-parametres-station-cuves.js', "let n = cuves.length + 1;", "let n = 1;", null],
  ['nexus-parametres-station-cuves.js', "while (pris['cuve' + n]) n++;\n    return 'cuve' + n;", "return 'cuve' + n;", 'identifiant de cuve en double'],
  ['nexus-parametres-station-cuves.js', "(bloquee ? '<div class=\"note\">'", "(false ? '<div class=\"note\">'", 'Retirer proposé sur une cuve qui a des relevés'],
  ['nexus-parametres-station-cuves.js', "|| !Number.isFinite(n) || n <= 0) {", "|| !Number.isFinite(n) || n < 0) {", 'capacité zéro acceptée'],
  ['nexus-parametres-station-cuves.js', "if (!p || p.actif === false) return;\n      (p.cuves || [])", "if (!p) return;\n      (p.cuves || [])", 'un produit inactif est contrôlé'],
  ['nexus-parametres-station-cuves.js', "if (etat.erreurs.length) { rendre(); return; }", "if (etat.erreurs.length) { rendre(); }", 'écriture malgré une capacité invalide'],
  ['nexus-parametres-station-cuves.js', "{ site: siteId, cuves_carburants: config, updated_at: new Date().toISOString() }", "{ site: siteId, cuves_carburants: config, horaires: null, updated_at: new Date().toISOString() }", 'l’écriture cite une autre colonne'],
  ['nexus-parametres-station-cuves.js', "if (!res.ok) { etat.erreurEnregistrement = true; rendre(); return; }", "if (!res.ok) { etat.erreurEnregistrement = true; rendre(); }", 'note « enregistré » malgré l’échec'],
  ['nexus-parametres-station-cuves.js', "const etat = { config: {}, declares: o.produitsDeclares || null, aConfigurer: false, ro: !o.droitEcriture,", "const etat = { config: {}, declares: o.produitsDeclares || null, aConfigurer: false, ro: false,", 'sans droit d’écriture, la section reste modifiable'],
  ['nexus-parametres-station-cuves.js', "if (!cles.length) {\n      // Aucun produit connu.", "if (!cles.length && false) {\n      // Aucun produit connu.", 'état sans produit non traité'],
  ['nexus-parametres-station-cuves.js', "if (etat.aConfigurer) h +=", "if (false) h +=", 'état « Cuves à configurer » jamais dit'],
  ['nexus-parametres-station-cuves.js', "if (r.erreur) { zone.innerHTML =", "if (false) { zone.innerHTML =", 'lecture impossible traitée comme un site à configurer'],
  ['nexus-vocabulaire-cuves.js', "motif: 'Aucune cuve n’est enregistrée pour cette station.'", "motif: 'Cuves GNR à configurer.'", 'le motif cite un produit'],
  ['NEXUS-Carburants-Pilotage-v1.html', "if (CONTROLE_CTX.aConfigurer || CONTROLE_CTX.cuvesIllisibles) { afficherCuvesAConfigurer(CONTROLE_CTX); return; }", "", 'pilotage : plus de carte à configurer'],
  ['NEXUS-Carburants-Pilotage-v1.html', "if (aConfigurer || cuvesIllisibles) return {", "if (false) return {", 'pilotage : calcul sur des cuves absentes'],
  ['NEXUS-Carburants-Pilotage-v1.html', 'href="NEXUS-Parametres-Station-v1.html#cardCuvesCarburants"', 'href="#"', 'pilotage : bouton sans destination'],
  ['NEXUS-Carburants-Pilotage-v1.html', "${ctx.cuvesIllisibles ? '' : `<p>${echapperTexte(V.aConfigurer.detail)}</p>", "${`<p>${echapperTexte(V.aConfigurer.detail)}</p>", 'pilotage : bouton proposé quand la lecture a échoué'],
  ['NEXUS-Carburants-Pilotage-v1.html', "document.querySelectorAll('section.sec, .quick-nav, #rattrapageZone, .topacts')", "document.querySelectorAll('.zzz')", 'pilotage : les autres sections restent affichées'],
  ['NEXUS-Carburants-Pilotage-v1.html', "const cles = NexusCuvesConfig.produitsActifs(CUVES_CONFIG, M.CLES_CARBURANT);\n    const receptionDisponible", "const cles = M.CLES_CARBURANT.filter(cle => !CUVES_CONFIG || !CUVES_CONFIG[cle] || CUVES_CONFIG[cle].actif);\n    const receptionDisponible", 'pilotage : filtre qui accepte tout'],
  ['NEXUS-Rapport-v1.html', "NexusCuvesConfig.charger(nexusClient, SITE_ID)", "NexusCarburantDonnees.chargerCuvesConfig(nexusClient, SITE_ID)", 'rapport : retour à l’ancien chargeur'],
  ['nexus-brief-donnees.js', "const cles = C.produitsActifs(cfg.config, M.CLES_CARBURANT);", "const cles = M.CLES_CARBURANT.filter(cle => !cfg.config || !cfg.config[cle] || cfg.config[cle].actif);", 'brief : filtre qui accepte tout'],
  ['nexus-brief-donnees.js', "const C = global.NexusCuvesConfig;", "const C = global.NexusCuvesConfig; const CAPACITE_SUPPOSEE = 20000;", 'capacité réelle dans le lot'],
  ['NEXUS-Parametres-Station-v1.html', "NexusParametresCuves.monter({", "renderCuvesCarburants({", 'paramètres : section non montée'],
  ['NEXUS-App-v1.html', /nexus-brief-donnees\.js\?v=[\w-]+/, 'nexus-brief-donnees.js?v=20261214p5', 'App : ?v= non bumpé'],
  ['NEXUS-Inventaire-v1.html', "<head>", "<head><script defer src=\"nexus-cuves-config.js?v=1\"></script>", 'page d’inventaire touchée'],
];

(async () => {
  let n = 0;
  const reel = Object.assign({}, await controles(RACINE), controlesSource(RACINE));
  const noms = Object.keys(reel);
  const rouges = noms.filter(k => reel[k] !== null);
  rouges.forEach(k => console.error('ECHEC', k, '—', reel[k]));
  assert.strictEqual(rouges.length, 0, rouges.length + ' contrôle(s) en échec sur le dépôt réel');
  n += noms.length; console.log('OK — ' + noms.length + ' contrôles sur le dépôt réel');

  let mutantsVus = 0;
  for (const [fichier, de, vers, nom] of MUTANTS) {
    if (nom === null) continue;   // ancre de repérage, pas un mutant
    const dir = copieDuLot();
    try {
      const f = path.join(dir, fichier);
      const src = fs.readFileSync(f, 'utf8');
      const occ = de instanceof RegExp ? (src.match(new RegExp(de.source, 'g')) || []).length : src.split(de).length - 1;
      assert.strictEqual(occ, 1, 'ancre non unique ou absente pour « ' + nom + ' » (' + fichier + ')');
      fs.writeFileSync(f, src.replace(de, vers));
      let rouge;
      try { const r = Object.assign({}, await controles(dir), controlesSource(dir)); rouge = Object.keys(r).filter(k => r[k] !== null); } catch (e) { rouge = ['plantage : ' + e.message.split('\n')[0]]; }
      assert.ok(rouge.length > 0, 'MUTANT VIVANT : « ' + nom + ' » n’a rougi aucun contrôle');
      mutantsVus++;
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }
  console.log('OK — ' + mutantsVus + ' mutants, tous détectés');
  console.log('\n' + (n + mutantsVus) + ' vérifications passées — lot C (cuves à configurer).');
})().catch(e => { console.error(e.stack || e.message); process.exit(1); });
