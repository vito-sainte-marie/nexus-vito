// MULTISITE lot A : section Pompes de Paramètres station (nexus-parametres-station-pompes.js + lexique), sur station_pompes et station_config.decenium_lignes du lot P.
// TESTÉ SUR DOM FACTICE, NON VÉRIFIÉ CONTRE UNE BASE : la migration du lot P n'est pas appliquée. Le faux client reproduit les contraintes du lot (unicité de position,
// clé primaire pompe/produit, clé étrangère des relevés, déclencheur de fenêtre) pour exercer les messages de refus. Ce que ce banc ne voit pas : le rendu, la RLS réelle,
// les contraintes réelles.
//
// Règles gardées (chacune a au moins un mutant plus bas) :
//  P1 aucune pompe : dit, sans lignes Decenium ni aperçu, bouton « Ajouter une pompe » ; lecture en échec : message, aucun formulaire
//  P2 rendu : pompes et produits, libellé calculé, chiffres, ligne d'une autre pompe, lignes sans pompe repliées, aperçu « N lignes demandées sur M »
//  P3 ajout d'une pompe : numéro suivant, position libre, rang suivant, chiffres par défaut explicites ; la fenêtre s'allonge d'abord si besoin
//  P4 validations avant écriture : produit manquant, produit en double, aucun pistolet
//  P5 un pistolet qui a des relevés ne se retire pas : le refus de la base est dit, l'état est relu
//  P6 modification d'une ligne : seules les colonnes changées sont écrites ; position en double ou hors fenêtre refusée avant écriture ; libellé de plus de 20 caractères refusé
//  P7 fenêtre : jamais plus courte que la dernière ligne portant une pompe ; l'écriture ne cite que decenium_lignes
//  P8 une erreur n'est jamais un succès ; après un arrêt en cours de route, l'état affiché est celui de la base
//  P9 sans droit d'écriture : aucune commande, clics sans effet
//  P10 les écritures ne touchent que station_pompes (colonnes ouvertes) et station_config.decenium_lignes
//  P11 la page : conteneur, scripts versionnés, montage ; aucune page d'inventaire touchée ; aucun texte en dur dans le module
'use strict';
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm');
const RACINE = __dirname;
const FICHIERS = ['nexus-vocabulaire-pompes.js', 'nexus-parametres-station-pompes.js'];
const flush = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); };

function charger(dir) {
  const g = { console: { log() {}, error() {}, warn() {} }, setTimeout: () => 0, Date, Set };
  g.window = g; vm.createContext(g);
  FICHIERS.forEach((f) => vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), g, { filename: f }));
  return g;
}
const ligne = (pompe, produit, rang, position, chiffres, autre) => ({ pompe, produit, rang_physique: rang, position_decenium: position, ligne_decenium: autre || null, chiffres_decenium: chiffres || 7 });
// Base factice : contraintes du lot P. opts.fenetre, opts.avecReleves ('pompe/produit'), opts.pannes { insert, update, delete, upsert } = n° d'appel qui échoue.
function faux(lignes, opts) {
  opts = opts || {};
  const b = { lignes: lignes.map((l) => Object.assign({}, l)), fenetre: opts.fenetre === undefined ? 8 : opts.fenetre, ecrits: [], appels: { insert: 0, update: 0, delete: 0, upsert: 0 }, lectureKo: false, configKo: false, avecReleves: opts.avecReleves || [] };
  const echoue = (k) => { b.appels[k]++; return opts.pannes && opts.pannes[k] === b.appels[k]; };
  const erreur = (code, message) => ({ error: { code, message: message || code } });
  const pistolet = (q) => b.lignes.filter((l) => String(l.pompe) === String(q.pompe) && l.produit === q.produit)[0];
  b.client = { from(t) {
    if (t === 'station_config') return {
      select: () => ({ eq: () => ({ maybeSingle: async () => (b.lectureKo || b.configKo ? { data: null, error: new Error('lecture') } : { data: { decenium_lignes: b.fenetreLue !== undefined ? b.fenetreLue : b.fenetre }, error: null }) }) }),
      upsert: async (v, o) => { b.ecrits.push({ table: t, op: 'upsert', v, o }); if (echoue('upsert')) return { error: new Error('upsert') }; b.fenetre = v.decenium_lignes; return { error: null }; } };
    assert.strictEqual(t, 'station_pompes', 'table inattendue : ' + t);
    return {
      select: () => ({ eq: async () => (b.lectureKo ? { data: null, error: new Error('lecture') } : { data: b.lignes.map((l) => Object.assign({}, l)), error: null }) }),
      insert: async (rows) => { b.ecrits.push({ table: t, op: 'insert', v: rows }); if (echoue('insert')) return erreur('XX000');
        for (const r of rows) {
          if (b.lignes.some((l) => l.pompe === r.pompe && l.produit === r.produit)) return erreur('23505');
          if (b.lignes.some((l) => l.position_decenium === r.position_decenium)) return erreur('23505');
          if (b.fenetre != null && r.position_decenium > b.fenetre) return erreur('P0001', 'STATION_POMPES_POSITION_HORS_FENETRE');
          b.lignes.push(Object.assign({ ligne_decenium: null }, r)); }
        return { error: null }; },
      update: (v) => { const filtres = {}; const q = { eq(k, x) { filtres[k] = x; return q; }, then(res) { return Promise.resolve(run()).then(res); } };
        const run = () => { b.ecrits.push({ table: t, op: 'update', v, filtres: Object.assign({}, filtres) }); if (echoue('update')) return erreur('XX000');
          const cible = pistolet(filtres); if (!cible) return { error: null };
          if (v.position_decenium !== undefined && b.lignes.some((l) => l !== cible && l.position_decenium === v.position_decenium)) return erreur('23505');
          if (v.position_decenium !== undefined && b.fenetre != null && v.position_decenium > b.fenetre) return erreur('P0001', 'STATION_POMPES_POSITION_HORS_FENETRE');
          if (v.chiffres_decenium !== undefined && b.avecReleves.indexOf(cible.pompe + '/' + cible.produit) !== -1) return erreur('23503');
          Object.assign(cible, v); return { error: null }; };
        return q; },
      delete: () => { const filtres = {}; const q = { eq(k, x) { filtres[k] = x; return q; }, then(res) { return Promise.resolve(run()).then(res); } };
        const run = () => { b.ecrits.push({ table: t, op: 'delete', filtres: Object.assign({}, filtres) }); if (echoue('delete')) return erreur('XX000');
          const cible = pistolet(filtres); if (!cible) return { error: null };
          if (b.avecReleves.indexOf(cible.pompe + '/' + cible.produit) !== -1) return erreur('23503');
          b.lignes.splice(b.lignes.indexOf(cible), 1); return { error: null }; };
        return q; } }; } };
  return b;
}
function zone() { const z = { innerHTML: '', h: {}, champs: {}, addEventListener(t, f) { z.h[t] = f; }, querySelector(sel) { return z.champs[sel.replace('#', '')] || null; } }; return z; }
const clic = async (z, act, attrs) => { z.h.click({ target: { closest: () => ({ getAttribute: (k) => (k === 'data-act' ? act : (attrs && attrs[k] !== undefined ? String(attrs[k]) : null)) }) } }); await flush(); };
const texte = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const BASE = [ligne(1, 'SP', 1, 1), ligne(1, 'GO', 2, 2), ligne(2, 'GO', 1, 3, 6, '1 GNR')];

async function controles(dir) {
  const g = charger(dir), P = g.NexusParametresPompes, V = g.NexusVocabPompes;
  const r = {}; const essai = async (n, f) => { try { await f(); r[n] = null; } catch (e) { r[n] = e.message.split('\n')[0]; } };
  const monter = async (b, ro) => { const z = zone(); const m = await P.monter({ zone: z, client: b.client, siteId: 's', droitEcriture: !ro }); return { z, m }; };

  await essai('P1 aucune pompe : état dit, ajout proposé, ni Decenium ni aperçu', async () => {
    const b = faux([]), { z } = await monter(b);
    assert.ok(z.innerHTML.indexOf(V.pompes.vide) !== -1, 'état vide absent'); assert.ok(/data-act="ajouter-pompe"/.test(z.innerHTML));
    assert.ok(z.innerHTML.indexOf(V.apercu.question) === -1 && z.innerHTML.indexOf(V.decenium.question) === -1, 'cartes Decenium/aperçu sans pompe');
  });
  await essai('P1 lecture en échec : message, aucun formulaire, pas « aucune pompe »', async () => {
    const b = faux(BASE); b.lectureKo = true; const { z } = await monter(b);
    assert.ok(z.innerHTML.indexOf(V.illisible) !== -1); assert.ok(!/data-act/.test(z.innerHTML)); assert.ok(z.innerHTML.indexOf(V.pompes.vide) === -1);
  });
  await essai('P1 fenêtre illisible alors que les pompes se lisent : message, aucun formulaire', async () => {
    const b = faux(BASE); b.configKo = true; const { z } = await monter(b);
    assert.ok(z.innerHTML.indexOf(V.illisible) !== -1); assert.ok(!/data-act/.test(z.innerHTML));
  });
  await essai('P2 rendu : pompes, produits, libellés, chiffres, autre ligne, lignes sans pompe, aperçu', async () => {
    const b = faux(BASE), { z } = await monter(b), t = texte(z.innerHTML);
    assert.ok(t.indexOf('Pompe 1') !== -1 && t.indexOf('SP · GO') !== -1 && t.indexOf('Pompe 2') !== -1 && t.indexOf('GO') !== -1, 'pompes');
    assert.ok(t.indexOf('3 1 GNR') !== -1, 'libellé d’une autre pompe'); assert.ok(t.indexOf(V.decenium.autreLigne) !== -1);
    assert.ok(t.indexOf('6 chiffres') !== -1 && t.indexOf('7 chiffres') !== -1, 'chiffres'); assert.ok(t.indexOf('1 SP ' + V.apercu.valeurs) !== -1 && t.indexOf('1 GO ' + V.apercu.valeurs) !== -1 && t.indexOf('1 GNR ' + V.apercu.valeurs) !== -1, 'libellé calculé ou lu d’une autre pompe dans l’aperçu');
    assert.ok(t.indexOf(V.decenium.sansPompe(4, 8)) !== -1, 'plage sans pompe'); assert.ok(t.indexOf(V.apercu.question) !== -1 && t.indexOf(V.apercu.total(3, 8)) !== -1, 'aperçu');
  });
  await essai('P2 plages sans pompe : trous au milieu et en fin', async () => {
    const pl = P.plagesSansPompe(P.normaliser([ligne(1, 'SP', 1, 1), ligne(1, 'GO', 2, 4)]), 6);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(pl)), [[2, 3], [5, 6]]);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(P.plagesSansPompe(P.normaliser([ligne(1, 'SP', 1, 1)]), null))), []);
  });
  await essai('P3 ajout d’une pompe : numéro suivant, position libre, rang, chiffres explicites', async () => {
    const b = faux(BASE, { fenetre: 8 }), { z } = await monter(b);
    await clic(z, 'ajouter-pompe'); await clic(z, 'produit', { 'data-i': 0, 'data-v': 'SP' }); await clic(z, 'ajouter-pistolet'); await clic(z, 'produit', { 'data-i': 1, 'data-v': 'GNR' }); await clic(z, 'enregistrer-pompe');
    const ins = b.ecrits.filter((e) => e.op === 'insert')[0]; assert.ok(ins, 'pas d’insertion');
    assert.deepStrictEqual(JSON.parse(JSON.stringify(ins.v.map((x) => [x.pompe, x.produit, x.rang_physique, x.position_decenium, x.chiffres_decenium]))), [[3, 'SP', 1, 4, 7], [3, 'GNR', 2, 5, 7]]);
    assert.ok(ins.v.every((x) => x.site === 's')); assert.ok(texte(z.innerHTML).indexOf(V.ecriture.enregistre) !== -1);
  });
  await essai('P3 pistolet ajouté à une pompe existante : rang suivant, position libre', async () => {
    const b = faux(BASE, { fenetre: 8 }), { z } = await monter(b);
    await clic(z, 'modifier-pompe', { 'data-n': 2 }); await clic(z, 'ajouter-pistolet'); await clic(z, 'produit', { 'data-i': 1, 'data-v': 'SP' }); await clic(z, 'enregistrer-pompe');
    const ins = b.ecrits.filter((e) => e.op === 'insert')[0]; assert.ok(ins, 'pas d’insertion');
    assert.deepStrictEqual(JSON.parse(JSON.stringify(ins.v.map((x) => [x.pompe, x.produit, x.rang_physique, x.position_decenium]))), [[2, 'SP', 2, 4]]);
  });
  await essai('P3 la fenêtre s’allonge d’abord quand la nouvelle ligne n’y tient pas', async () => {
    const b = faux(BASE, { fenetre: 3 }), { z } = await monter(b);
    await clic(z, 'ajouter-pompe'); await clic(z, 'produit', { 'data-i': 0, 'data-v': 'SP' }); await clic(z, 'enregistrer-pompe');
    const ops = b.ecrits.map((e) => e.op); assert.deepStrictEqual(ops, ['upsert', 'insert'], 'ordre des écritures : ' + ops); assert.strictEqual(b.fenetre, 4);
    assert.ok(texte(z.innerHTML).indexOf(V.ecriture.enregistre) !== -1);
  });
  await essai('P4 produit manquant, produit en double, aucun pistolet : aucune écriture', async () => {
    const b = faux(BASE), { z } = await monter(b);
    await clic(z, 'ajouter-pompe'); await clic(z, 'enregistrer-pompe'); assert.ok(z.innerHTML.indexOf(V.edition.produitManquant) !== -1, 'produit manquant non dit');
    await clic(z, 'produit', { 'data-i': 0, 'data-v': 'SP' }); await clic(z, 'ajouter-pistolet'); await clic(z, 'produit', { 'data-i': 1, 'data-v': 'SP' }); await clic(z, 'enregistrer-pompe');
    assert.ok(z.innerHTML.indexOf(V.edition.doublon) !== -1, 'doublon non dit');
    await clic(z, 'retirer-pistolet', { 'data-i': 1 }); await clic(z, 'retirer-pistolet', { 'data-i': 0 }); // une pompe garde au moins un pistolet : le retrait du dernier n'est pas proposé
    assert.strictEqual(b.ecrits.length, 0, 'écriture malgré une validation en échec');
  });
  await essai('P4 pompe sans pistolet (retrait forcé) : refusée avant écriture', async () => {
    const b = faux(BASE), { z } = await monter(b);
    await clic(z, 'modifier-pompe', { 'data-n': 2 }); assert.ok(!/data-act="retirer-pistolet"/.test(z.innerHTML), 'retrait proposé pour le dernier pistolet'); await clic(z, 'retirer-pistolet', { 'data-i': 0 }); await clic(z, 'enregistrer-pompe');
    assert.ok(z.innerHTML.indexOf(V.edition.aucunPistolet) !== -1); assert.strictEqual(b.ecrits.length, 0);
  });
  await essai('P5 pistolet avec relevés : refus de la base dit, état relu', async () => {
    const b = faux(BASE, { avecReleves: ['1/GO'] }), { z } = await monter(b);
    await clic(z, 'modifier-pompe', { 'data-n': 1 }); await clic(z, 'retirer-pistolet', { 'data-i': 1 }); await clic(z, 'enregistrer-pompe');
    const t = texte(z.innerHTML); assert.ok(t.indexOf(V.edition.avecReleves) !== -1, 'refus non dit'); assert.ok(t.indexOf(V.ecriture.enregistre) === -1, 'succès affiché');
    assert.ok(b.lignes.some((l) => l.pompe === 1 && l.produit === 'GO'), 'ligne disparue'); assert.ok(/SP · GO/.test(t), 'l’état affiché n’est pas celui de la base');
  });
  await essai('P5 retrait d’un pistolet sans relevés : supprimé', async () => {
    const b = faux(BASE), { z } = await monter(b);
    await clic(z, 'modifier-pompe', { 'data-n': 1 }); await clic(z, 'retirer-pistolet', { 'data-i': 1 }); await clic(z, 'enregistrer-pompe');
    assert.ok(!b.lignes.some((l) => l.pompe === 1 && l.produit === 'GO')); assert.strictEqual(b.ecrits.filter((e) => e.op === 'delete').length, 1);
  });
  await essai('P6 modification d’une ligne : seules les colonnes changées sont écrites', async () => {
    const b = faux(BASE), { z } = await monter(b);
    await clic(z, 'modifier-ligne', { 'data-p': 1, 'data-pr': 'SP' }); z.champs.pomLignePos = { value: '1' }; z.champs.pomLigneAutre = { value: '' };
    await clic(z, 'chiffres', { 'data-v': 6 }); await clic(z, 'enregistrer-ligne');
    const up = b.ecrits.filter((e) => e.op === 'update'); assert.strictEqual(up.length, 1); assert.deepStrictEqual(Object.keys(up[0].v), ['chiffres_decenium']); assert.strictEqual(up[0].v.chiffres_decenium, 6);
    assert.deepStrictEqual(up[0].filtres, { site: 's', pompe: 1, produit: 'SP' });
  });
  await essai('P6 position en double ou hors fenêtre : refusée avant écriture', async () => {
    const b = faux(BASE, { fenetre: 8 }), { z } = await monter(b);
    await clic(z, 'modifier-ligne', { 'data-p': 1, 'data-pr': 'SP' }); z.champs.pomLignePos = { value: '2' }; z.champs.pomLigneAutre = { value: '' }; await clic(z, 'enregistrer-ligne');
    assert.ok(z.innerHTML.indexOf(V.decenium.positionDouble) !== -1, 'double non dit');
    z.champs.pomLignePos = { value: '9' }; await clic(z, 'enregistrer-ligne'); assert.ok(z.innerHTML.indexOf(V.decenium.positionHorsFenetre) !== -1, 'hors fenêtre non dit');
    z.champs.pomLignePos = { value: 'x' }; await clic(z, 'enregistrer-ligne'); assert.ok(z.innerHTML.indexOf(V.decenium.positionInvalide) !== -1);
    assert.strictEqual(b.ecrits.length, 0, 'écrit malgré le refus');
  });
  await essai('P6 refus de la base hors fenêtre (fenêtre changée entre-temps) : dit, pas de succès', async () => {
    const b = faux(BASE, { fenetre: 3 }); b.fenetreLue = 8; const { z } = await monter(b);
    await clic(z, 'modifier-ligne', { 'data-p': 1, 'data-pr': 'SP' }); z.champs.pomLignePos = { value: '6' }; z.champs.pomLigneAutre = { value: '' }; await clic(z, 'enregistrer-ligne');
    const t = texte(z.innerHTML); assert.ok(t.indexOf(V.decenium.positionHorsFenetre) !== -1, 'refus non dit'); assert.ok(t.indexOf(V.ecriture.enregistre) === -1);
  });
  await essai('P6 refus de la base doublon de position : dit', async () => {
    const b = faux(BASE, { fenetre: 8 }), { z } = await monter(b); b.lignes.push(ligne(9, 'GO', 1, 5)); // ligne apparue depuis la lecture
    await clic(z, 'modifier-ligne', { 'data-p': 1, 'data-pr': 'SP' }); z.champs.pomLignePos = { value: '5' }; z.champs.pomLigneAutre = { value: '' }; await clic(z, 'enregistrer-ligne');
    assert.ok(texte(z.innerHTML).indexOf(V.decenium.positionDouble) !== -1); assert.ok(texte(z.innerHTML).indexOf(V.ecriture.enregistre) === -1);
  });
  await essai('P6 libellé de plus de 20 caractères refusé ; libellé égal au calculé n’est pas écrit', async () => {
    const b = faux(BASE), { z } = await monter(b);
    await clic(z, 'modifier-ligne', { 'data-p': 1, 'data-pr': 'SP' }); z.champs.pomLignePos = { value: '1' }; z.champs.pomLigneAutre = { value: 'x'.repeat(21) }; await clic(z, 'enregistrer-ligne');
    assert.ok(z.innerHTML.indexOf(V.decenium.autreLigneInvalide) !== -1); assert.strictEqual(b.ecrits.length, 0);
    z.champs.pomLigneAutre = { value: '1 SP' }; await clic(z, 'enregistrer-ligne'); assert.strictEqual(b.ecrits.length, 0, 'libellé calculé écrit comme une autre ligne');
  });
  await essai('P6 libellé d’une autre pompe écrit tel quel', async () => {
    const b = faux(BASE), { z } = await monter(b);
    await clic(z, 'modifier-ligne', { 'data-p': 1, 'data-pr': 'SP' }); z.champs.pomLignePos = { value: '1' }; z.champs.pomLigneAutre = { value: '2 GO' }; await clic(z, 'enregistrer-ligne');
    assert.deepStrictEqual(JSON.parse(JSON.stringify(b.ecrits.filter((e) => e.op === 'update')[0].v)), { ligne_decenium: '2 GO' });
  });
  await essai('P6 chiffres déjà utilisés par des relevés : refus de la base dit', async () => {
    const b = faux(BASE, { avecReleves: ['1/SP'] }), { z } = await monter(b);
    await clic(z, 'modifier-ligne', { 'data-p': 1, 'data-pr': 'SP' }); z.champs.pomLignePos = { value: '1' }; z.champs.pomLigneAutre = { value: '' }; await clic(z, 'chiffres', { 'data-v': 6 }); await clic(z, 'enregistrer-ligne');
    assert.ok(texte(z.innerHTML).indexOf(V.decenium.chiffresVerrou) !== -1); assert.ok(texte(z.innerHTML).indexOf(V.ecriture.enregistre) === -1);
  });
  await essai('P7 fenêtre plus courte que la dernière ligne portant une pompe : refusée', async () => {
    const b = faux(BASE, { fenetre: 8 }), { z } = await monter(b);
    await clic(z, 'modifier-fenetre'); z.champs.pomFenetre = { value: '2' }; await clic(z, 'enregistrer-fenetre');
    assert.ok(z.innerHTML.indexOf(V.decenium.fenetreTrop) !== -1); assert.strictEqual(b.ecrits.length, 0);
    z.champs.pomFenetre = { value: '0' }; await clic(z, 'enregistrer-fenetre'); assert.ok(z.innerHTML.indexOf(V.decenium.fenetreInvalide) !== -1); assert.strictEqual(b.ecrits.length, 0);
  });
  await essai('P7 l’écriture de la fenêtre ne cite que decenium_lignes', async () => {
    const b = faux(BASE, { fenetre: 8 }), { z } = await monter(b);
    await clic(z, 'modifier-fenetre'); z.champs.pomFenetre = { value: '10' }; await clic(z, 'enregistrer-fenetre');
    const w = b.ecrits[0]; assert.strictEqual(w.table, 'station_config'); assert.deepStrictEqual(Object.keys(w.v).sort(), ['decenium_lignes', 'site', 'updated_at']); assert.strictEqual(w.o.onConflict, 'site'); assert.strictEqual(b.fenetre, 10);
    assert.ok(texte(z.innerHTML).indexOf(V.decenium.compte(10)) !== -1, 'l’affichage n’a pas suivi la base');
  });
  await essai('P8 erreur d’écriture : jamais un succès', async () => {
    const b = faux(BASE, { pannes: { update: 1 } }), { z } = await monter(b);
    await clic(z, 'modifier-ligne', { 'data-p': 1, 'data-pr': 'SP' }); z.champs.pomLignePos = { value: '1' }; z.champs.pomLigneAutre = { value: '' }; await clic(z, 'chiffres', { 'data-v': 6 }); await clic(z, 'enregistrer-ligne');
    const t = texte(z.innerHTML); assert.ok(t.indexOf(V.ecriture.echec) !== -1); assert.ok(t.indexOf(V.ecriture.enregistre) === -1);
  });
  await essai('P8 arrêt en cours de route : l’état affiché est celui de la base, l’arrêt est dit', async () => {
    const b = faux(BASE, { pannes: { insert: 1 }, fenetre: 3 }), { z } = await monter(b);
    await clic(z, 'ajouter-pompe'); await clic(z, 'produit', { 'data-i': 0, 'data-v': 'SP' }); await clic(z, 'enregistrer-pompe');
    const t = texte(z.innerHTML); assert.ok(t.indexOf(V.ecriture.echec) !== -1 && t.indexOf(V.ecriture.partiel) !== -1, 'arrêt partiel non dit'); assert.ok(t.indexOf(V.ecriture.enregistre) === -1);
    assert.ok(t.indexOf(V.decenium.compte(4)) !== -1, 'la fenêtre affichée n’est pas celle de la base (4)'); assert.ok(!b.lignes.some((l) => l.pompe === 3));
  });
  await essai('P8 enregistrement en cours : commandes désactivées', async () => {
    const h = P.html({ lignes: P.normaliser(BASE), fenetre: 8, ro: false, enCours: true, edition: { type: 'pompe', pompe: 3, pistolets: [{ produit: 'SP' }], erreur: null } });
    assert.ok(/data-act="enregistrer-pompe" disabled/.test(h) && texte(h).indexOf(V.ecriture.enCours) !== -1);
  });
  await essai('P8 double envoi : une seule série d’écritures', async () => {
    const b = faux(BASE, { fenetre: 8 }), { z, m } = await monter(b);
    await clic(z, 'ajouter-pompe'); await clic(z, 'produit', { 'data-i': 0, 'data-v': 'SP' });
    const p1 = m.enregistrerPompe(), p2 = m.enregistrerPompe(); await Promise.all([p1, p2]); await flush();
    assert.strictEqual(b.ecrits.filter((e) => e.op === 'insert').length, 1, 'insertions : ' + b.ecrits.filter((e) => e.op === 'insert').length);
  });
  await essai('P9 sans droit d’écriture : aucune commande, clics sans effet', async () => {
    const b = faux(BASE), { z } = await monter(b, true);
    assert.ok(!/data-act/.test(z.innerHTML), 'commande visible'); assert.ok(z.innerHTML.indexOf(V.lectureSeule) !== -1);
    await clic(z, 'ajouter-pompe'); await clic(z, 'enregistrer-pompe'); await clic(z, 'enregistrer-fenetre'); assert.strictEqual(b.ecrits.length, 0); assert.ok(!/data-act/.test(z.innerHTML));
  });
  await essai('P10 écritures limitées à station_pompes (colonnes ouvertes) et station_config.decenium_lignes', async () => {
    const b = faux(BASE, { fenetre: 3 }), { z } = await monter(b);
    await clic(z, 'ajouter-pompe'); await clic(z, 'produit', { 'data-i': 0, 'data-v': 'SP' }); await clic(z, 'enregistrer-pompe');
    await clic(z, 'modifier-ligne', { 'data-p': 1, 'data-pr': 'SP' }); z.champs.pomLignePos = { value: '1' }; z.champs.pomLigneAutre = { value: '2 GO' }; await clic(z, 'chiffres', { 'data-v': 6 }); await clic(z, 'enregistrer-ligne');
    await clic(z, 'modifier-pompe', { 'data-n': 3 }); await clic(z, 'retirer-pistolet', { 'data-i': 0 }); // un seul pistolet : non retirable
    const OUVERTES = ['rang_physique', 'position_decenium', 'ligne_decenium', 'chiffres_decenium'];
    b.ecrits.forEach((e) => { assert.ok(e.table === 'station_pompes' || e.table === 'station_config', 'table ' + e.table);
      if (e.table === 'station_config') assert.deepStrictEqual(Object.keys(e.v).sort(), ['decenium_lignes', 'site', 'updated_at']);
      if (e.op === 'update') Object.keys(e.v).forEach((k) => assert.ok(OUVERTES.indexOf(k) !== -1, 'colonne non ouverte : ' + k));
      if (e.op === 'insert') e.v.forEach((x) => assert.deepStrictEqual(Object.keys(x).sort(), ['chiffres_decenium', 'pompe', 'position_decenium', 'produit', 'rang_physique', 'site'])); });
  });
  await essai('P2 produits du lexique = produits de la contrainte', async () => { assert.deepStrictEqual(Object.keys(V.produits).sort(), ['GNR', 'GO', 'SP']); });
  return r;
}
function sources(dir) {
  const lire = (f) => fs.readFileSync(path.join(dir, f), 'utf8'); const r = {}; const essai = (n, f) => { try { f(); r[n] = null; } catch (e) { r[n] = e.message.split('\n')[0]; } };
  essai('P11 la page : conteneur, scripts versionnés, montage', () => {
    const h = lire('NEXUS-Parametres-Station-v1.html');
    assert.ok(/id="zonePompes"/.test(h)); assert.ok(/nexus-parametres-station-pompes\.js\?v=\w+/.test(h) && /nexus-vocabulaire-pompes\.js\?v=\w+/.test(h), 'scripts non versionnés');
    assert.ok(/NexusParametresPompes\.monter\(\{[^}]*zonePompes[^}]*\}\)/.test(h), 'section non montée'); assert.ok(h.indexOf('nexus-vocabulaire-pompes.js') < h.indexOf('nexus-parametres-station-pompes.js'), 'lexique après le module');
  });
  essai('P11 le module ne porte aucun texte visible en dur', () => {
    const m = lire('nexus-parametres-station-pompes.js').replace(/\/\/.*$/gm, '');
    assert.ok(!/'[A-ZÉÀ][^'<>]*[a-zé] [^'<>]*'|'(Ajouter|Enregistrer|Modifier|Annuler|Chargement|Retirer)[^']*'/.test(m), 'texte en dur dans le module');
  });
  essai('P11 aucune page d’inventaire touchée', () => { ['NEXUS-Inventaire-v1.html', 'NEXUS-Inventaire-Manager-v1.html'].forEach((f) => assert.ok(!/NexusParametresPompes|station_pompes/.test(lire(f)), f)); });
  return r;
}
function copie() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pompes-')); FICHIERS.concat(['NEXUS-Parametres-Station-v1.html', 'NEXUS-Inventaire-v1.html', 'NEXUS-Inventaire-Manager-v1.html']).forEach((f) => fs.copyFileSync(path.join(RACINE, f), path.join(d, f))); return d;
}
const M = 'nexus-parametres-station-pompes.js', LEX = 'nexus-vocabulaire-pompes.js', PAGE = 'NEXUS-Parametres-Station-v1.html';
const MUTANTS = [
  [M, "etat.lignes.length) h += carte(htmlDecenium(etat)) + carte(htmlApercu(etat));", "etat.lignes.length >= 0) h += carte(htmlDecenium(etat)) + carte(htmlApercu(etat));", 'cartes Decenium et aperçu sans pompe'],
  [M, "if (!r.ok) { etat.illisible = true; etat.edition = null; return false; }", "if (!r.ok) { etat.lignes = []; etat.edition = null; return false; }", 'lecture en échec = aucune pompe'],
  [M, "if (!p || p.error || !Array.isArray(p.data) || (c && c.error)) return { ok: false };", "if (!p || p.error || !Array.isArray(p.data)) return { ok: false };", 'échec de la lecture de la fenêtre ignoré'],
  [M, "const autre = l.ligne && l.ligne !== l.pompe + ' ' + l.produit;", "const autre = false;", 'ligne d’une autre pompe non signalée'],
  [M, "plagesSansPompe(etat.lignes, etat.fenetre).forEach(", "[].forEach(", 'lignes sans pompe non repliées'],
  [M, "etat.fenetre != null ? A.total(lignes.length, etat.fenetre) : A.totalSimple(lignes.length)", "A.totalSimple(lignes.length)", 'aperçu sans « sur M »'],
  [M, "const n = etat.lignes.reduce(function (m, l) { return Math.max(m, l.pompe); }, 0) + 1;", "const n = etat.lignes.length + 1;", 'numéro de pompe déduit du nombre de lignes'],
  [M, "const CHIFFRES_PAR_DEFAUT = 7;", "const CHIFFRES_PAR_DEFAUT = 6;", 'chiffres par défaut changés'],
  [M, "let n = 1; while (pris[n]) n++; return n;", "let n = 1; return n;", 'position libre non cherchée'],
  [M, "let rang = existants.reduce(function (m, l) { return Math.max(m, l.rang); }, 0);", "let rang = 0;", 'rang physique non suivant'],
  [M, "if (etat.fenetre != null && maxPos > etat.fenetre) {", "if (false) {", 'fenêtre non allongée avant l’insertion'],
  [M, "if (produits.some(function (p) { return !p || L.ordreProduits.indexOf(p) === -1; })) { ed.erreur = L.edition.produitManquant; rendre(); return; }", "", 'produit manquant écrit'],
  [M, "if (new Set(produits).size !== produits.length) { ed.erreur = L.edition.doublon; rendre(); return; }", "", 'produit en double écrit'],
  [M, "if (!produits.length) { ed.erreur = L.edition.aucunPistolet; rendre(); return; }", "", 'pompe sans pistolet écrite'],
  [M, "(ed.pistolets.length > 1 ? btn('retirer-pistolet'", "(true ? btn('retirer-pistolet'", 'dernier pistolet retirable'],
  [M, "if (code === '23503') return contexte === 'ligne' ? L.decenium.chiffresVerrou : L.edition.avecReleves;", "", 'refus des relevés non dit'],
  [M, "if (/POSITION_HORS_FENETRE/.test(msg)) return L.decenium.positionHorsFenetre;", "", 'refus de fenêtre non dit'],
  [M, "if (code === '23505') return contexte === 'ligne' ? L.decenium.positionDouble : L.ecriture.echec;", "", 'refus de doublon non dit'],
  [M, "if (pos !== cible.position) valeurs.position_decenium = pos;", "valeurs.position_decenium = pos;", 'colonne inchangée écrite (position)'],
  [M, "if (ed.chiffres !== cible.chiffres) valeurs.chiffres_decenium = ed.chiffres;", "valeurs.chiffres_decenium = ed.chiffres; valeurs.rang_physique = 1;", 'colonne non ouverte écrite'],
  [M, "if (autre === cible.pompe + ' ' + cible.produit) autre = '';", "", 'libellé calculé écrit comme une autre ligne'],
  [M, "if (autre.length > 20) { ed.erreur = D.autreLigneInvalide; rendre(); return; }", "", 'libellé trop long écrit'],
  [M, "if (etat.lignes.some(function (l) { return l.position === pos && !(l.pompe === cible.pompe && l.produit === cible.produit); })) { ed.erreur = D.positionDouble; rendre(); return; }", "", 'position en double écrite'],
  [M, "if (etat.fenetre != null && pos > etat.fenetre) { ed.erreur = D.positionHorsFenetre; rendre(); return; }", "", 'position hors fenêtre écrite'],
  [M, "if (pos === null || pos < 1) { ed.erreur = D.positionInvalide; rendre(); return; }", "", 'position invalide écrite'],
  [M, "if (n < maxPos) { ed.erreur = D.fenetreTrop; rendre(); return; }", "", 'fenêtre plus courte que les lignes'],
  [M, "if (n === null || n < 1) { ed.erreur = D.fenetreInvalide; rendre(); return; }", "", 'fenêtre invalide écrite'],
  [M, "{ site: site, decenium_lignes: n, updated_at: new Date().toISOString() }", "{ site: site, decenium_lignes: n, horaires: null, updated_at: new Date().toISOString() }", 'la fenêtre écrit une autre colonne'],
  [M, "else { etat.edition = null; etat.message = L.ecriture.enregistre; etat.messageOk = true; }", "else { etat.edition = null; etat.message = L.ecriture.enregistre; etat.messageOk = true; } if (echec) { etat.message = L.ecriture.enregistre; etat.messageOk = true; }", 'succès affiché après une erreur'],
  [M, "await recharger();\n      etat.enCours = false;", "etat.enCours = false;", 'état non relu après une écriture'],
  [M, "+ (ecrit ? ' ' + L.ecriture.partiel : '')", "", 'arrêt partiel non dit'],
  [M, "const etat = { lignes: [], fenetre: null, ro: !o.droitEcriture,", "const etat = { lignes: [], fenetre: null, ro: false,", 'droit d’écriture ignoré'],
  [M, "if (!b || etat.ro || etat.illisible || etat.enCours) return;", "if (!b || etat.illisible || etat.enCours) return;", 'clic accepté sans droit'],
  [M, "const ed = etat.edition; if (!ed || etat.enCours || etat.ro) return;\n      const produits", "const ed = etat.edition; if (!ed || etat.ro) return;\n      const produits", 'double écriture d’une pompe'],
  [LEX, "produits: { SP: 'Sans plomb 95', GO: 'Gasoil', GNR: 'Gasoil non routier' },", "produits: { SP: 'Sans plomb 95', GO: 'Gasoil', GNR: 'Gasoil non routier', E85: 'E85' },", 'produit hors contrainte dans le lexique'],
  [PAGE, "NexusParametresPompes.monter({", "NexusParametresPompesX.monter({", 'section non montée'],
  [PAGE, "nexus-parametres-station-pompes.js?v=", "nexus-parametres-station-pompes.js?x=", 'script non versionné'],
  ['NEXUS-Inventaire-v1.html', "<head>", "<head><!-- station_pompes -->", 'page d’inventaire touchée'],
  [M, "return l.ligne || (l.pompe + ' ' + l.produit);", "return l.ligne || (l.pompe + ' ' + l.produit + ' Sans pompe');", 'libellé calculé altéré'],
  [M, "const libelleLigne = function (l) { return l.ligne ||", "const libelleLigne = function (l) { return l.ligne || (l.pompe < 0 ? 'Ligne sans pompe' : null) ||", 'texte en dur dans le module'],
];
(async () => {
  const ok = Object.assign({}, await controles(RACINE), sources(RACINE)); const ko = Object.keys(ok).filter((k) => ok[k]);
  ko.forEach((k) => console.error('ECHEC', k, '—', ok[k])); assert.strictEqual(ko.length, 0, 'contrôles en échec');
  console.log('OK — ' + Object.keys(ok).length + ' contrôles sur le dépôt réel');
  let vus = 0;
  for (const [f, de, vers, nom] of MUTANTS) {
    const d = copie(); try {
      const p = path.join(d, f), s = fs.readFileSync(p, 'utf8'); assert.strictEqual(s.split(de).length - 1, 1, 'ancre non unique ou absente : ' + nom);
      fs.writeFileSync(p, s.replace(de, () => vers));
      let rouge; try { const r = Object.assign({}, await controles(d), sources(d)); rouge = Object.keys(r).filter((k) => r[k]); } catch (e) { rouge = ['plantage']; }
      assert.ok(rouge.length > 0, 'MUTANT VIVANT : ' + nom); vus++;
    } finally { fs.rmSync(d, { recursive: true, force: true }); }
  }
  console.log('OK — ' + vus + ' mutants, tous détectés\n\nTesté sur DOM factice, non vérifié contre une base.');
})().catch((e) => { console.error(e.stack || e.message); process.exit(1); });
