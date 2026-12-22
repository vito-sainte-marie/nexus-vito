'use strict';
// MULTISITE lot C (suite) : la limite de remplissage se saisit dans Paramètres station et la commande ne calcule jamais dessus à vide.
//
// Règles gardées (chacune a au moins un mutant plus bas) :
//   L1  Une cuve d'un produit actif a une limite de remplissage : absente, nulle ou non numérique = refusée ;
//       supérieure à la capacité = refusée avec son propre message ; égale à la capacité = acceptée ; produit inactif non contrôlé.
//   L2  Le champ « Limite de remplissage (L) » existe par cuve, le message d'erreur est sous le champ, la lecture seule la montre.
//   L3  Une limite absente empêche l'écriture (rien n'est envoyé), le message le dit.
//   L4  Une cuve déjà enregistrée garde ses limites : enregistrer après avoir changé une capacité ou une limite n'efface rien d'autre.
//   L5  Une cuve ajoutée n'a pas de limite devinée : elle doit être saisie avant d'enregistrer.
//   L6  La commande carburant ne calcule jamais sur une limite vide : réglage incomplet nommé, aucune recommandation, aucune lecture de stock.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');

const RACINE = __dirname;
const FICHIERS = ['nexus-cuves-config.js', 'nexus-vocabulaire-cuves.js', 'nexus-parametres-station-cuves.js', 'nexus-carburant-commande-donnees-core.js'];

function charger(dir) {
  const g = { console: { log() {}, error() {}, warn() {} }, setTimeout: () => 0, Intl };
  g.window = g; vm.createContext(g);
  FICHIERS.forEach(f => vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), g, { filename: f }));
  return g;
}
const json = (o) => JSON.parse(JSON.stringify(o));
const CUVE = (id, cap, lim) => ({ id, label: 'Cuve ' + id, capacite: cap, limite_remplissage: lim });
const CONFIG = () => ({
  go: { actif: true, label: 'Gasoil (GO)', cuves: [CUVE('cuve1', 8000, 7600), CUVE('cuve2', 4000, 3800)] },
  sp95: { actif: true, label: 'Sans plomb (SP95)', cuves: [CUVE('cuve1', 6000, 5700)] },
});

function clientFactice(ligne) {
  const j = { upserts: [], tables: [] };
  j.client = {
    from(table) {
      j.tables.push(table);
      if (table !== 'station_config') throw new Error('lecture inattendue : ' + table);
      return {
        select() { return { eq() { return { maybeSingle: async () => ({ data: ligne, error: null }) }; } }; },
        upsert: async (valeur, opts) => { j.upserts.push({ valeur, opts }); return { error: null }; },
      };
    },
  };
  return j;
}
// Une zone dont querySelector rend les champs saisis (sélecteur -> valeur).
function zoneFactice(champs) {
  const z = { innerHTML: '', handlers: {}, addEventListener(t, f) { z.handlers[t] = f; },
    querySelector(sel) { return champs && Object.prototype.hasOwnProperty.call(champs, sel) ? { value: champs[sel] } : null; } };
  return z;
}
function boutonFactice() { const b = { style: {}, disabled: false, textContent: '', addEventListener(t, f) { b.surClic = f; } }; return b; }
const clic = (z, attrs) => z.handlers.click({ target: { closest: () => ({ getAttribute: (n) => attrs[n] }) } });

async function controles(dir) {
  const g = charger(dir);
  const P = g.NexusParametresCuves, V = g.NexusVocabCuves, D = g.NexusCarburantCommandeDonnees;
  const res = {};
  const essai = async (nom, f) => { try { await f(); res[nom] = null; } catch (e) { res[nom] = e.message.split('\n')[0]; } };
  const L = V.parametres;

  await essai('L1 limite absente, nulle, négative ou illisible : refusée', () => {
    for (const lim of [null, undefined, 0, -3, 'abc']) {
      const e = P.valider({ go: { actif: true, cuves: [CUVE('a', 5000, lim)] } });
      assert.strictEqual(e.length, 1, String(lim)); assert.strictEqual(e[0].champ, 'limite', String(lim)); assert.strictEqual(e[0].motif, 'absente', String(lim));
    }
  });
  await essai('L1 limite supérieure à la capacité : refusée, motif propre', () => {
    const e = P.valider({ go: { actif: true, cuves: [CUVE('a', 5000, 5001)] } });
    assert.strictEqual(e.length, 1); assert.strictEqual(e[0].motif, 'superieure');
  });
  await essai('L1 limite égale à la capacité : acceptée ; produit inactif non contrôlé', () => {
    assert.strictEqual(P.valider({ go: { actif: true, cuves: [CUVE('a', 5000, 5000)] } }).length, 0);
    assert.strictEqual(P.valider({ go: { actif: false, cuves: [CUVE('a', 5000, null)] } }).length, 0);
  });
  await essai('L2 champ de limite par cuve, message sous le champ, texte du lexique', () => {
    const base = { config: CONFIG(), declares: null, aConfigurer: false, ro: false, historique: {} };
    const h = P.html(Object.assign({ erreurs: [] }, base));
    assert.ok(h.indexOf('id="limite_go_cuve1"') !== -1 && h.indexOf('id="limite_go_cuve2"') !== -1 && h.indexOf('id="limite_sp95_cuve1"') !== -1, 'champ de limite manquant');
    assert.ok(h.indexOf('value="7600"') !== -1, 'limite enregistrée non montrée');
    assert.ok(h.indexOf(L.limite) !== -1 && h.indexOf(L.limiteAide) !== -1);
    const a = P.html(Object.assign({ erreurs: [{ cle: 'go', id: 'cuve1', champ: 'limite', motif: 'absente' }] }, base));
    assert.ok(a.indexOf(L.erreurLimite) !== -1 && /role="alert"/.test(a));
    const s = P.html(Object.assign({ erreurs: [{ cle: 'go', id: 'cuve1', champ: 'limite', motif: 'superieure' }] }, base));
    assert.ok(s.indexOf(L.erreurLimiteSuperieure) !== -1, 'message propre au dépassement absent');
    assert.ok(a.indexOf(L.erreurCapacite) === -1, 'une erreur de limite ne doit pas afficher l’erreur de capacité');
  });
  await essai('L2 lecture seule : la limite se lit, son absence aussi', () => {
    const c = CONFIG(); c.go.cuves[1].limite_remplissage = null;
    const h = P.html({ config: c, declares: null, aConfigurer: false, ro: true, erreurs: [], historique: {} });
    assert.ok(h.indexOf('7') !== -1 && /7\s?600 L/.test(h.replace(/\u202f|\u00a0/g, ' ')), 'limite non lue');
    assert.ok(h.indexOf(L.limiteAbsente) !== -1, 'limite absente non dite');
    assert.ok(!/<input/.test(h));
  });
  await essai('L3 limite absente : rien n’est écrit, message affiché', async () => {
    const c = CONFIG(); c.sp95.cuves[0].limite_remplissage = null;
    const j = clientFactice({ cuves_carburants: c });
    const z = zoneFactice(), b = boutonFactice();
    await P.monter({ zone: z, bouton: b, client: j.client, siteId: 's', droitEcriture: true });
    await b.surClic();
    assert.strictEqual(j.upserts.length, 0, 'écriture malgré une limite absente');
    assert.ok(z.innerHTML.indexOf(L.erreurLimite) !== -1);
  });
  await essai('L4 changer une capacité garde les limites ; changer une limite l’écrit', async () => {
    const j = clientFactice({ cuves_carburants: CONFIG() });
    const z = zoneFactice({ '#cuve_go_cuve1': '9000', '#limite_sp95_cuve1': '5800' });
    const b = boutonFactice();
    await P.monter({ zone: z, bouton: b, client: j.client, siteId: 's', droitEcriture: true });
    await b.surClic();
    assert.strictEqual(j.upserts.length, 1, 'écriture attendue');
    const ecrit = j.upserts[0].valeur.cuves_carburants;
    const attendu = CONFIG(); attendu.go.cuves[0].capacite = 9000; attendu.sp95.cuves[0].limite_remplissage = 5800;
    assert.deepStrictEqual(json(ecrit), json(attendu));
  });
  await essai('L5 une cuve ajoutée n’a pas de limite devinée et bloque l’enregistrement', async () => {
    const j = clientFactice({ cuves_carburants: CONFIG() });
    const z = zoneFactice(), b = boutonFactice();
    const m = await P.monter({ zone: z, bouton: b, client: j.client, siteId: 's', droitEcriture: true });
    clic(z, { 'data-act': 'ajouter-cuve', 'data-carb': 'sp95' });
    const nouvelle = m.etat.config.sp95.cuves[1];
    assert.ok(nouvelle.limite_remplissage === null, 'limite devinée : ' + nouvelle.limite_remplissage);
    nouvelle.capacite = 3000;
    await b.surClic();
    assert.strictEqual(j.upserts.length, 0, 'écriture avec une cuve sans limite');
    nouvelle.limite_remplissage = 2800;
    await b.surClic();
    assert.strictEqual(j.upserts.length, 1);
  });

  // L6 : la commande.
  const evaluer = async (cuves) => {
    const j = clientFactice({ carburant_commande_config: { cutoff_heure: '11:00', confirmee_le: '2026-01-01T00:00:00Z' }, cuves_carburants: cuves, fuseau_horaire: 'UTC', horaires: null });
    g.NexusCarburantCommandeMoteur = g.NexusCarburantCommandeMoteur || {};
    const r = await D.evaluerCommandeCarburantSite(j.client, 's', { dateISO: '2026-01-05', heureHHMM: '09:00' });
    return { r, j };
  };
  await essai('L6 limite absente : réglage incomplet nommé, aucune recommandation, aucune autre lecture', async () => {
    const c = CONFIG(); c.go.cuves[1].limite_remplissage = null;
    const { r, j } = await evaluer(c);
    assert.strictEqual(r.ok, false); assert.strictEqual(r.etatGlobal, 'non_calculable'); assert.strictEqual(r.reglageIncomplet, true);
    assert.deepStrictEqual(json(r.cuvesSansLimite), [{ produit: 'Gasoil (GO)', cuve: 'Cuve cuve2' }]);
    assert.ok(/Réglage incomplet/.test(r.motif) && r.motif.indexOf('Cuve cuve2') !== -1 && /Paramètres station/.test(r.motif), r.motif);
    assert.ok(!r.commandeRecommandee);
    assert.deepStrictEqual(j.tables, ['station_config'], 'lectures de stock malgré le réglage incomplet');
  });
  await essai('L6 limite nulle ou supérieure à la capacité : même refus', async () => {
    for (const lim of [0, 8001]) {
      const c = CONFIG(); c.go.cuves[0].limite_remplissage = lim;
      const { r } = await evaluer(c);
      assert.strictEqual(r.reglageIncomplet, true, String(lim));
    }
  });
  await essai('L6 produit inactif sans limite : n’empêche rien', () => {
    const c = CONFIG(); c.gnr = { actif: false, label: 'GNR', cuves: [CUVE('cuve1', 3000, null)] };
    assert.deepStrictEqual(json(D.cuvesActivesSansLimite(c, ['go', 'sp95'])), []);
  });
  return res;
}

function copie() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cuves-limite-'));
  FICHIERS.forEach(f => fs.copyFileSync(path.join(RACINE, f), path.join(dir, f)));
  return dir;
}

const MUTANTS = [
  ['nexus-parametres-station-cuves.js', "if (!Number.isFinite(l) || l <= 0) erreurs.push", "if (false) erreurs.push", 'limite absente acceptée'],
  ['nexus-parametres-station-cuves.js', "if (!Number.isFinite(l) || l <= 0) erreurs.push", "if (!Number.isFinite(l) || l < 0) erreurs.push", 'limite zéro acceptée'],
  ['nexus-parametres-station-cuves.js', "else if (l > n) erreurs.push", "else if (l > n * 2) erreurs.push", 'limite au-delà de la capacité acceptée'],
  ['nexus-parametres-station-cuves.js', "else if (l > n) erreurs.push", "else if (l >= n) erreurs.push", 'limite égale à la capacité refusée'],
  ['nexus-parametres-station-cuves.js', "motif: 'superieure' });", "motif: 'absente' });", 'dépassement annoncé comme absence'],
  ['nexus-parametres-station-cuves.js', "errLim.motif === 'superieure' ? L.erreurLimiteSuperieure : L.erreurLimite", "L.erreurLimite", 'même message pour le dépassement'],
  ['nexus-parametres-station-cuves.js', "if (lim) { const m = parseInt(lim.value, 10); c.limite_remplissage = Number.isFinite(m) ? m : null; }", "if (lim) { const m = parseInt(lim.value, 10); }", 'saisie de la limite ignorée'],
  ['nexus-parametres-station-cuves.js', "if (lim) { const m = parseInt(lim.value, 10); c.limite_remplissage = Number.isFinite(m) ? m : null; }", "c.limite_remplissage = c.capacite;", 'limite recopiée de la capacité'],
  ['nexus-parametres-station-cuves.js', "capacite: null, limite_remplissage: null });", "capacite: null, limite_remplissage: 1 });", 'limite devinée sur une cuve ajoutée'],
  ['nexus-parametres-station-cuves.js', "cuves_carburants: config, updated_at", "cuves_carburants: JSON.parse(JSON.stringify(config, function (k, v) { return k === 'limite_remplissage' ? undefined : v; })), updated_at", 'limites effacées à l’enregistrement'],
  ['nexus-parametres-station-cuves.js', "lim === '' ? esc(L.limiteAbsente)", "lim === '' ? ''", 'limite absente non dite en lecture'],
  ['nexus-parametres-station-cuves.js', "'<div class=\"note\">' + esc(L.limiteAide) + '</div>'", "''", 'aide de la limite retirée'],
  ['nexus-carburant-commande-donnees-core.js', "if (cuvesSansLimite.length) {", "if (false) {", 'commande calculée malgré une limite absente'],
  ['nexus-carburant-commande-donnees-core.js', "Number.isFinite(limite) && limite > 0 && (", "Number.isFinite(limite) && limite >= 0 && (", 'limite nulle acceptée par la commande'],
  ['nexus-carburant-commande-donnees-core.js', "limite <= capacite)", "limite <= capacite * 2)", 'limite supérieure à la capacité acceptée par la commande'],
  ['nexus-carburant-commande-donnees-core.js', "reglageIncomplet: true, cuvesSansLimite,", "reglageIncomplet: false, cuvesSansLimite,", 'réglage incomplet non signalé'],
  ['nexus-carburant-commande-donnees-core.js', "motif: 'Réglage incomplet : limite de remplissage à renseigner dans Paramètres station, section Cuves (' + cuvesSansLimite.map(c => `${c.produit} ${c.cuve}`).join(', ') + ')',", "motif: 'Réglage incomplet',", 'cuves non nommées dans le motif'],
  ['nexus-carburant-commande-donnees-core.js', "(carburantsActifs || []).forEach(carburant => {\n      const p = cuves && cuves[carburant];", "Object.keys(cuves || {}).forEach(carburant => {\n      const p = cuves && cuves[carburant];", 'produits inactifs contrôlés'],
];

(async () => {
  let n = 0;
  const reel = await controles(RACINE);
  const noms = Object.keys(reel), rouges = noms.filter(k => reel[k] !== null);
  rouges.forEach(k => console.error('ECHEC', k, '—', reel[k]));
  assert.strictEqual(rouges.length, 0, rouges.length + ' contrôle(s) en échec sur le dépôt réel');
  n += noms.length; console.log('OK — ' + noms.length + ' contrôles sur le dépôt réel');
  let vus = 0;
  for (const [fichier, de, vers, nom] of MUTANTS) {
    if (nom === null) continue;
    const dir = copie();
    try {
      const f = path.join(dir, fichier);
      const src = fs.readFileSync(f, 'utf8');
      const occ = src.split(de).length - 1;
      assert.strictEqual(occ, 1, 'ancre non unique ou absente pour « ' + nom + ' » (' + fichier + ') : ' + occ);
      fs.writeFileSync(f, src.replace(de, () => vers));
      let rouge;
      try { const r = await controles(dir); rouge = Object.keys(r).filter(k => r[k] !== null); } catch (e) { rouge = ['plantage : ' + e.message.split('\n')[0]]; }
      assert.ok(rouge.length > 0, 'MUTANT VIVANT : « ' + nom + ' » n’a rougi aucun contrôle');
      vus++;
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }
  console.log('OK — ' + vus + ' mutants, tous détectés');
  console.log('\n' + (n + vus) + ' vérifications passées — lot C (limite de remplissage).');
})().catch(e => { console.error(e.message); process.exit(1); });
