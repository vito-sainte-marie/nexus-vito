'use strict';
// LOT D, mode --sql : épreuves du GÉNÉRATEUR de SQL (outils/revaloriser-couts-carburant-sql.js, appelé par --sql du script). Données FICTIVES (Station A fictive), aucun fournisseur, aucun chiffre réel.
// PROUVE : que le SQL appelle les trois fonctions d'opérateur avec les MÊMES arguments que portMemoire pour le même plan (comparaison d'un analyseur du SQL avec un enregistreur du port),
// les gardes en tête et la vérification en fin (texte), les refus, l'idempotence, le retour, l'absence de connexion. NE PROUVE PAS : l'exécution par PostgreSQL (aucune base : Guardian mesure sur Test),
// ni les droits réels des fonctions sous le rôle d'exécution. Règle 12.10 : une règle, un mutant.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Module = require('module');
const R = require('./outils/revaloriser-couts-carburant.js');

const FICHIER = path.join(__dirname, 'outils', 'revaloriser-couts-carburant-sql.js');
const SRC = fs.readFileSync(FICHIER, 'utf8');
function charger(texte) { const m = new Module(FICHIER, module); m.filename = FICHIER; m.paths = Module._nodeModulePaths(path.dirname(FICHIER)); m._compile(texte, FICHIER); Object.defineProperty(m.exports, '__source', { value: texte }); return m.exports; }
const copie = (x) => JSON.parse(JSON.stringify(x));
const SITE = 'station-a-fictive', AUTRE = 'station-b-fictive';
const U = (n) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const EN = 'lot;cible;carburant;date;bon_livraison_reference;cout_5_decimales;vente;source;reference_piece;reference_tarif;date_achat;motif';
const LIGNES_CSV = [
  'LOT-F-1;tarif;go;2026-11-15;;1,50000;1,77000;lettre_fournisseur;;ARRETE-F-01 / LETTRE-F-A;;Tarif du mois de la lettre',
  'LOT-F-1;tarif;gnr;2026-11-01;;1,05000;;correction_tarif;;ARRETE-F-02 / LETTRE-F-B;;Correction du tarif du mois',
  'LOT-F-1;ligne;go;2026-11-30;BL-A-2;1,50000;;facture;FACT-F-1;;;Coût de la facture du fournisseur',
  'LOT-F-1;ligne;gnr;2026-11-30;BL-A-2;1,23456;;facture;FACT-F-1;;;Coût de la facture, différent du tarif',
  'LOT-F-1;ligne;sp95;2026-11-30;BL-A-2;1,61000;;facture;FACT-F-1;;;Coût égal au tarif existant',
  'LOT-F-1;stock_initial;gnr;2026-11-01;;0,90000;;facture;FACT-F-2;;2026-10-20;Stock entier au prix de la dernière facture',
];
const CSV = (l) => [EN].concat(l || LIGNES_CSV).join('\n') + '\n';
function monde() {
  const lg = (n, vis, f, cout, src) => ({ id: U(n), visite_id: U(vis), site: SITE, carburant: f, quantite_bl_l: 1000, cout_achat_par_litre: cout, prix_achat_source_id: src || null, prix_achat_override: false });
  return {
    carburant_reception_visites: [
      { id: U(10), site: SITE, date_visite: '2026-11-30', bon_livraison_reference: 'BL-A-2', statut: 'terminee' },
      { id: U(11), site: SITE, date_visite: '2026-11-30', bon_livraison_reference: 'BL-A-2', statut: 'annulee_doublon' }],
    carburant_reception_visite_lignes: [lg(21, 10, 'go', 1.4), lg(22, 10, 'gnr', 1.02), lg(23, 10, 'sp95', 1.4), lg(24, 11, 'go', 1.4)],
    carburant_tarifs_achat: [
      { id: U(31), site: SITE, carburant: 'sp95', date_effet: '2026-11-01', date_fin: null, prix_achat_par_litre: 1.61, prix_vente_par_litre: 1.8, source_type: 'bareme', source_reference: 'bareme fictif', created_at: '2026-11-01T00:00:00Z' },
      { id: U(32), site: SITE, carburant: 'gnr', date_effet: '2026-11-01', date_fin: null, prix_achat_par_litre: 1, prix_vente_par_litre: 1.2, source_type: 'bareme', source_reference: 'bareme fictif', created_at: '2026-11-01T00:00:00Z' },
      { id: U(33), site: SITE, carburant: 'go', date_effet: '2026-11-01', date_fin: null, prix_achat_par_litre: 1.3, prix_vente_par_litre: 1.7, source_type: 'bareme', source_reference: 'bareme fictif', created_at: '2026-11-01T00:00:00Z' }],
    carburant_stock_references: [{ id: U(41), site: SITE, date: '2026-11-01' }],
    carburant_stock_reference_lignes: [{ id: U(51), site: SITE, reference_id: U(41), carburant: 'gnr', cout_initial_par_litre: null, cout_initial_date: null, cout_initial_reference_piece: null, stock_reel: 5000 }],
    carburant_cout_revalorisations: [], audits_caisse: [], carburant_reception_mesures: [], station_config: [],
  };
}

// ---- enregistreur indépendant du module : ce que portMemoire reçoit pour le même plan ----
async function appelsDuPort(T, site, lignes) {
  const T0 = await R.portMemoire(T).lireTables(site), plan = R.planifier(T0, site, lignes), appels = [];
  const sim = R.portMemoire(T0);
  await sim.transaction(async (tx) => {
    const tx2 = { async appeler(nom, p) { const r = await tx.appeler(nom, copie(p)); appels.push({ nom, p: copie(p), r }); return r; }, lireTables: (s) => tx.lireTables(s) };
    await R.appliquer(tx2, site, plan, () => tx.lireTables(site));
    return false;
  });
  return appels;
}
// ---- analyseur du SQL généré : extrait chaque appel (nom, arguments littéraux) ----
function decouper(args) { const out = []; let cur = '', q = false; for (let i = 0; i < args.length; i++) { const c = args[i]; if (c === '\'') { if (q && args[i + 1] === '\'') { cur += '\'\''; i++; continue; } q = !q; cur += c; } else if (c === ',' && !q) { out.push(cur.trim()); cur = ''; } else cur += c; } out.push(cur.trim()); return out; }
const valeur = (t) => (t === 'null' ? null : t === 'v_tarif' ? '@v_tarif' : t.replace(/^'/, '').replace(/'$/, '').replace(/''/g, '\''));
function appelsDuSql(sql) {
  const corps = sql.replace(/^--.*$/gm, '');
  const out = []; const re = /v_r := public\.(carburant_[a-z_]+)\((.*)\);\n/g; let m;
  while ((m = re.exec(corps))) { const cles = R.PARAMETRES[m[1]], v = decouper(m[2]).map(valeur); assert.strictEqual(v.length, cles.length, 'nombre d\'arguments de ' + m[1]); const p = {}; cles.forEach((k, i) => { p[k] = v[i]; }); out.push({ nom: m[1], p }); }
  return out;
}
const texte = (v) => (v == null ? null : String(v));


// ---- forme COMPACTE : évaluation du modèle d'appel sur les lignes de données (sans PostgreSQL) ----
function jeuCompact(sql) {
  const m = /v_p jsonb := '((?:[^']|'')*)'::jsonb;/.exec(sql); assert.ok(m, 'liste v_p');
  const rows = JSON.parse(m[1].replace(/''/g, '\''));
  const modeles = {}; const re = /v_r := public\.(carburant_[a-z_]+)\((.*)\);\n/g; let x;
  while ((x = re.exec(sql))) modeles[x[1]] = decouper(x[2]);
  return { rows, modeles };
}
const NOMS = { t: 'carburant_poser_tarif_lot', l: 'carburant_revaloriser_ligne', s: 'carburant_poser_stock_initial' };
function appelsDuCompact(sql) {
  const { rows, modeles } = jeuCompact(sql);
  return rows.map((row) => {
    const nom = NOMS[row[0]], jeton = modeles[nom]; assert.ok(jeton, 'modèle de ' + nom);
    const v = jeton.map((tk) => {
      let mm;
      if (tk === 'null') return null; if (tk === 'v_tarif') return '@v_tarif';
      if ((mm = /^\(?e->>(\d+)\)?(::[a-z]+)?$/.exec(tk))) { const c = row[Number(mm[1])]; return c === null || c === undefined ? null : String(c); }
      if (/^'/.test(tk)) return valeur(tk);
      throw new Error('argument inconnu : ' + tk);
    });
    const p = {}; R.PARAMETRES[nom].forEach((k, i) => { p[k] = v[i]; });
    return { nom, p, statut: row[1] };
  });
}
// ---- plan fictif de 69 appels : 6 tarifs, 60 lignes (20 bons), 3 points zéro, dont 5 lignes déjà à la valeur visée ----
function plan69() {
  const T = { carburant_reception_visites: [], carburant_reception_visite_lignes: [], carburant_tarifs_achat: [], carburant_stock_references: [{ id: U(900), site: SITE, date: '2026-11-01' }], carburant_stock_reference_lignes: [], carburant_cout_revalorisations: [], audits_caisse: [], carburant_reception_mesures: [], station_config: [] };
  const FU = ['go', 'sp95', 'gnr'], L = [];
  FU.forEach((f, i) => { T.carburant_tarifs_achat.push({ id: U(800 + i), site: SITE, carburant: f, date_effet: '2026-11-01', date_fin: null, prix_achat_par_litre: 1.3, prix_vente_par_litre: 1.7, source_type: 'bareme', source_reference: 'bareme fictif', created_at: '2026-11-01T00:00:00Z' });
    T.carburant_stock_reference_lignes.push({ id: U(700 + i), site: SITE, reference_id: U(900), carburant: f, cout_initial_par_litre: null, cout_initial_date: null, cout_initial_reference_piece: null, stock_reel: 4000 });
    L.push('LOT-F-69;tarif;' + f + ';2026-11-15;;1,50000;1,77000;lettre_fournisseur;;ARRETE-F-01 / LETTRE-F-A;;Tarif du mois de la lettre du fournisseur');
    L.push('LOT-F-69;tarif;' + f + ';2026-11-01;;1,31000;;correction_tarif;;ARRETE-F-02 / LETTRE-F-B;;Correction du tarif du mois du fournisseur');
    L.push('LOT-F-69;stock_initial;' + f + ';2026-11-01;;0,90000;;facture;FACT-F-STOCK;;2026-10-20;Stock entier au prix de la derniere facture');
  });
  let k = 0;
  for (let b = 1; b <= 20; b++) {
    const bon = 'BL-N-' + String(b).padStart(2, '0'), date = '2026-11-' + String(b).padStart(2, '0');
    T.carburant_reception_visites.push({ id: U(100 + b), site: SITE, date_visite: date, bon_livraison_reference: bon, statut: 'terminee' });
    FU.forEach((f, i) => {
      k++; const egal = k <= 5, cout = f === 'go' ? 1.5 : 1.55 + (k % 7) / 1000;
      T.carburant_reception_visite_lignes.push({ id: U(200 + k), visite_id: U(100 + b), site: SITE, carburant: f, quantite_bl_l: 1000, cout_achat_par_litre: egal ? Number(cout.toFixed(5)) : 1.4, prix_achat_source_id: null, prix_achat_override: egal });
      L.push('LOT-F-69;ligne;' + f + ';' + date + ';' + bon + ';' + cout.toFixed(5).replace('.', ',') + ';;facture;FACT-F-' + String(b).padStart(3, '0') + ';;;Cout de la facture du fournisseur');
    });
  }
  return { T, csv: CSV(L) };
}

function epreuves(M) {
  const E = [], ep = (nom, f) => E.push([nom, f]);
  const gen = (o) => M.genererLot(Object.assign({ texteCsv: CSV(), instantaneBrut: monde(), site: SITE }, o || {}));
  const refus = async (o, re) => { let err = null; try { await gen(o); } catch (e) { err = e; } assert.ok(err && re.test(err.message), 'refus attendu ' + re + ' : ' + (err && err.message)); };

  ep('S1 SQL identique aux appels de portMemoire sur le MÊME plan : mêmes fonctions, mêmes arguments, même ordre (tarif_id lié résolu à l\'exécution mais attendu comme le port)', async () => {
    const T = monde(), csv = R.lireCsv(CSV()).lignes, port = await appelsDuPort(T, SITE, csv), r = await gen(), sql = appelsDuSql(r.sql);
    assert.strictEqual(sql.length, port.length); assert.strictEqual(port.length, 6);
    port.forEach((a, i) => {
      assert.strictEqual(sql[i].nom, a.nom, 'fonction ' + i);
      R.PARAMETRES[a.nom].forEach((k) => {
        if (a.nom === 'carburant_revaloriser_ligne' && k === 'tarif_id') { assert.strictEqual(sql[i].p[k], '@v_tarif'); return; }
        assert.strictEqual(sql[i].p[k], texte(a.p[k]), a.nom + '.' + k + ' (appel ' + i + ')');
      });
    });
    const statutsSql = r.sql.split('\n').filter((l) => l.startsWith('  if v_r ->> \'statut\' is distinct from ')).map((l) => l.match(/distinct from '([a-z_]+)'/)[1]);
    assert.deepStrictEqual(statutsSql, port.map((a) => a.r.statut));
    // tarif_id attendu : aucun (coût sans tarif), tarif de l'instantané (U31), ou tarif posé par le lot.
    const att = (n) => r.sql.split('\n').filter((l) => l.startsWith('  if v_tarif is distinct from '))[n];
    const lies = port.filter((a) => a.nom === 'carburant_revaloriser_ligne').map((a) => a.p.tarif_id);
    assert.deepStrictEqual(lies.map((x) => (x == null ? 'aucun' : x.startsWith('tarif-lot-') ? 'lot' : x)), ['lot', 'aucun', U(31)]);
    assert.ok(/distinct from \(select id from public\.carburant_tarifs_achat where site = 'station-a-fictive' and carburant = 'go' and date_effet = '2026-11-15'::date order by created_at desc, id desc limit 1\) then/.test(att(0)));
    assert.ok(/distinct from null then/.test(att(1)) && new RegExp('distinct from \'' + U(31) + '\'::uuid then').test(att(2)));
  });
  ep('S2 forme : UN bloc begin ... commit, aucune écriture directe, seuls appels = les trois fonctions, gardes en tête dans l\'ordre, vérification en fin', async () => {
    const { sql } = await gen(), c = sql.replace(/^--.*$/gm, '');
    assert.strictEqual((c.match(/^begin;/gm) || []).length, 1); assert.strictEqual((c.match(/^commit;/gm) || []).length, 1);
    assert.ok(c.indexOf('begin;') < c.indexOf('do $revalorisation$') && c.indexOf('end $revalorisation$;') < c.indexOf('commit;'));
    assert.ok(!/\b(insert\s+into|delete\s+from|truncate)\b/i.test(c) && !/\bupdate\s+public\./i.test(c));
    assert.deepStrictEqual(Array.from(new Set(appelsDuSql(sql).map((a) => a.nom))).sort(), ['carburant_poser_stock_initial', 'carburant_poser_tarif_lot', 'carburant_revaloriser_ligne']);
    const d0 = c.indexOf('do $revalorisation$'), i1 = c.indexOf('public.sites'), i2 = c.indexOf('from public.carburant_cout_revalorisations where site', d0), i3 = c.indexOf('v_r := '), i4 = c.lastIndexOf('from public.carburant_cout_revalorisations where site');
    assert.ok(d0 < i1 && i1 > 0 && i1 < i2 && i2 < i3 && i3 < i4, 'site, lot absent, appels, vérification');
    assert.ok(/select count\(\*\) into v_n from public\.carburant_cout_revalorisations where site = 'station-a-fictive' and lot = 'LOT-F-1';\n  if v_n <> 0 then raise exception/.test(c));
    assert.ok(/if v_n <> 6 then raise exception 'revalorisation : nombre de traces après les appels/.test(c));
    assert.ok(/if not exists \(select 1 from public\.sites where site_id = 'station-a-fictive'\) then raise exception 'revalorisation : site inconnu'/.test(c));
    assert.ok(/set local lock_timeout/.test(c) && /^-- CONTRÔLES AVANT/m.test(sql) && /^-- CONTRÔLES APRÈS/m.test(sql));
  });
  ep('S3 gardes par cible : ligne (bon, date, coût, source, surcharge, statut), tarif (nombre et courant), point zéro ; valeurs de l\'instantané', async () => {
    const { sql } = await gen();
    assert.ok(new RegExp('l\\.id = \'' + U(21) + '\'::uuid and l\\.site = \'station-a-fictive\' and l\\.carburant = \'go\' and v\\.date_visite = \'2026-11-30\'::date and v\\.bon_livraison_reference is not distinct from \'BL-A-2\'').test(sql));
    assert.ok(/v\.statut not in \('en_cours', 'annulee_doublon'\) and l\.cout_achat_par_litre is not distinct from '1\.4'::numeric and l\.prix_achat_source_id is not distinct from null and l\.prix_achat_override is not distinct from false;/.test(sql));
    assert.ok(/if v_n <> 1 then raise exception 'revalorisation : ligne CSV 4 : carburant_revaloriser_ligne[^']*la ligne de réception a changé depuis l''instantané/.test(sql));
    assert.ok(/date_effet = '2026-11-15'::date;\n  if v_n <> 0 then raise exception/.test(sql) && new RegExp('\\(select id from public\\.carburant_tarifs_achat where site = \'station-a-fictive\' and carburant = \'gnr\' and date_effet = \'2026-11-01\'::date order by created_at desc, id desc limit 1\\) <> \'' + U(32) + '\'::uuid').test(sql));
    assert.ok(new RegExp('from public\\.carburant_stock_reference_lignes where id = \'' + U(51) + '\'::uuid and site = \'station-a-fictive\' and cout_initial_par_litre is not distinct from null and cout_initial_date is not distinct from null and cout_initial_reference_piece is not distinct from null;').test(sql));
    assert.ok(/if v_n <> 1 then raise exception 'revalorisation : ligne CSV 7 : carburant_poser_stock_initial[^']*la ligne du point zéro a changé depuis l''instantané/.test(sql));
    const mod = monde(); mod.carburant_reception_visite_lignes[0].cout_achat_par_litre = 1.45;
    const r2 = await gen({ instantaneBrut: mod }); assert.ok(/l\.cout_achat_par_litre is not distinct from '1\.45'::numeric/.test(r2.sql) && r2.sql !== sql);
  });
  ep('S4 vérification en fin : traces attendues = changements du plan ; coûts, tarifs et point zéro posés égaux au plan', async () => {
    const { sql } = await gen();
    assert.ok(/prix_achat_par_litre from public\.carburant_tarifs_achat where site = 'station-a-fictive' and carburant = 'go' and date_effet = '2026-11-15'::date order by created_at desc, id desc limit 1\) is not distinct from '1\.5'::numeric/.test(sql));
    assert.ok(/cout_achat_par_litre is not distinct from '1\.23456'::numeric and prix_achat_source_id is not distinct from null\)/.test(sql));
    assert.ok(new RegExp('id = \'' + U(51) + '\'::uuid and site = \'station-a-fictive\' and cout_initial_par_litre is not distinct from \'0\\.9\'::numeric and cout_initial_date is not distinct from \'2026-10-20\'::date\\)').test(sql));
    assert.strictEqual((sql.match(/vérification finale : /g) || []).length, 6);
  });
  ep('S5 un appel « egal » n\'écrit pas de trace : le statut attendu est celui du plan et le compte de traces l\'exclut', async () => {
    const T = monde(); T.carburant_reception_visite_lignes[1].cout_achat_par_litre = 1.23456; T.carburant_reception_visite_lignes[1].prix_achat_override = true;
    const r = await gen({ instantaneBrut: T }); assert.strictEqual(r.attendues, 5);
    assert.ok(/if v_r ->> 'statut' is distinct from 'egal' then raise exception/.test(r.sql) && /if v_n <> 5 then raise exception 'revalorisation : nombre de traces/.test(r.sql));
  });
  ep('S6 refus comme aujourd\'hui : clé sans ligne (mêmes messages que planifier), bon modifié depuis l\'instantané, CSV invalide, aucune ligne, site obligatoire', async () => {
    const T = monde(), csv = R.lireCsv(CSV()).lignes, T0 = await R.portMemoire(T).lireTables(SITE);
    const ref = R.planifier(R.portMemoire(T).etat ? T0 : T0, SITE, csv).erreurs; assert.deepStrictEqual(ref, []);
    const mod = monde(); mod.carburant_reception_visites[0].bon_livraison_reference = 'BL-A-9';
    const attendu = R.planifier(await R.portMemoire(mod).lireTables(SITE), SITE, csv).erreurs; assert.ok(attendu.length === 3);
    await refus({ instantaneBrut: mod }, /désigne 0 ligne\(s\) retenue\(s\)/);
    try { await gen({ instantaneBrut: mod }); } catch (e) { assert.strictEqual(e.message, attendu.join('\n')); }
    await refus({ texteCsv: CSV(['LOT-F-1;ligne;go;2026-11-30;BL-A-2;1,5;;facture;;;;motif']) }, /reference_piece/);
    await refus({ texteCsv: EN + '\n' }, /aucune ligne de données/);
    await refus({ texteCsv: CSV(LIGNES_CSV.slice(0, 1).concat(LIGNES_CSV[0].replace('LOT-F-1', 'LOT-F-2'))) }, /un seul lot par fichier/);
    await refus({ site: '' }, /--site obligatoire/); await refus({ site: undefined }, /--site obligatoire/);
  });
  ep('S7 idempotence : une trace du lot dans l\'instantané refuse la génération ; le SQL porte la garde « aucune trace du lot » pour le cas où elle apparaît ensuite', async () => {
    const T = monde(); T.carburant_cout_revalorisations.push({ id: 'tr1', site: SITE, lot: 'LOT-F-1', cible_type: 'ligne_reception', ligne_id: U(21) });
    await refus({ instantaneBrut: T }, /a déjà 1 trace\(s\).*idempotence/);
    const T2 = monde(); T2.carburant_cout_revalorisations.push({ id: 'tr2', site: AUTRE, lot: 'LOT-F-1', cible_type: 'ligne_reception', ligne_id: U(25) });
    await refus({ instantaneBrut: T2 }, /une ligne d'un autre site/);
    T2.carburant_cout_revalorisations = [];
    assert.ok((await gen({ instantaneBrut: T2 })).sql.indexOf('if v_n <> 0 then raise exception \'revalorisation : le lot a déjà des traces') > 0);
  });
  ep('S8 empreintes et en-tête : empreinte du CSV identique à celle du script, empreinte de l\'instantané, auteur du script, rôle d\'exécution nommé', async () => {
    const r = await gen(), brut = JSON.stringify(monde());
    assert.ok(r.sql.indexOf('empreinte sha256 du CSV : ' + R.empreinte(CSV())) > 0);
    const r2 = await gen({ texteInstantane: brut, instantaneBrut: JSON.parse(brut) }); assert.ok(r2.sql.indexOf('empreinte sha256 de l\'instantané : ' + R.empreinte(brut)) > 0);
    assert.ok(r.sql.indexOf('auteur enregistré : ' + R.AUTEUR) > 0 && /Rôle d'exécution : celui de Guardian/.test(r.sql));
    appelsDuSql(r.sql).forEach((a) => { if (a.p.auteur !== undefined) assert.strictEqual(a.p.auteur, R.AUTEUR); });
  });
  ep('S9 contrôles avant et après joints : traces du lot, lignes visées, tarifs visés, points zéro visés (lecture seule)', async () => {
    const { sql } = await gen(), avant = sql.slice(0, sql.indexOf('begin;')), apres = sql.slice(sql.indexOf('commit;'));
    [avant, apres].forEach((b) => { assert.strictEqual((b.match(/^select /gm) || []).length, 4); assert.ok(!/\b(insert|update|delete)\b/i.test(b.replace(/^--.*$/gm, ''))); assert.ok(b.indexOf('from public.carburant_cout_revalorisations where site = \'station-a-fictive\' and lot in (\'LOT-F-1\')') > 0); });
  });
  ep('S10 instantané : numeric en texte et dates en date-heure ISO sont normalisés (même SQL) ; une ligne d\'un autre site ou une valeur non numérique est refusée', async () => {
    const T = monde(), s = copie(T);
    s.carburant_reception_visite_lignes.forEach((l) => { if (l.cout_achat_par_litre != null) l.cout_achat_par_litre = String(l.cout_achat_par_litre) + '00000'; });
    s.carburant_reception_visites.forEach((v) => { v.date_visite += 'T00:00:00.000Z'; });
    s.carburant_tarifs_achat.forEach((t) => { t.prix_achat_par_litre = String(t.prix_achat_par_litre); t.date_effet += 'T00:00:00.000Z'; });
    const sansEmpreinte = (t) => t.replace(/empreinte sha256 de l'instantané : [0-9a-f]+/, '');
    assert.strictEqual(sansEmpreinte((await gen({ instantaneBrut: s })).sql), sansEmpreinte((await gen({ instantaneBrut: T })).sql));
    const x = monde(); x.carburant_tarifs_achat.push({ id: U(99), site: AUTRE, carburant: 'go', date_effet: '2026-11-01' });
    await refus({ instantaneBrut: x }, /une ligne d'un autre site/);
    const y = monde(); y.carburant_reception_visite_lignes[0].cout_achat_par_litre = 'abc'; await refus({ instantaneBrut: y }, /non numérique/);
    await refus({ instantaneBrut: [] }, /un objet/);
  });
  // ----- retour -----
  const apresLot = async () => { const T = monde(), csv = R.lireCsv(CSV()).lignes, plan = R.planifier(await R.portMemoire(T).lireTables(SITE), SITE, csv); const p = R.portMemoire(T); await p.transaction(async (tx) => { await R.appliquer(tx, SITE, plan, () => tx.lireTables(SITE)); return true; }); return p.etat(); };
  ep('S11 retour : les appels du SQL sont ceux de operationsDeRetour ; garde des traces du lot, lot de retour absent, RESTE nommé pour un tarif neuf ; même bloc begin ... commit', async () => {
    const T1 = await apresLot(), r = await M.genererRetourLot({ lot: 'LOT-F-1', site: SITE, instantaneBrut: T1 });
    const op = R.operationsDeRetour(T1, SITE, 'LOT-F-1'), sql = appelsDuSql(r.sql);
    assert.strictEqual(sql.length, op.ops.length);
    op.ops.forEach((o, i) => { assert.strictEqual(sql[i].nom, o.nom); R.PARAMETRES[o.nom].forEach((k) => assert.strictEqual(sql[i].p[k], texte(o.p[k]), o.nom + '.' + k)); });
    assert.ok(op.restent.length === 1 && r.sql.indexOf('-- RESTE (non défait par ce SQL) : tarif neuf du 2026-11-15 (go)') > 0);
    assert.ok(/GARDE 2 bis : les traces du lot à défaire sont toujours 6/.test(r.sql) && /and lot = 'LOT-F-1';\n  if v_n <> 6 then raise exception 'revalorisation retour : les traces du lot ont changé/.test(r.sql) && /and lot = 'retour-LOT-F-1';\n  if v_n <> 0 then raise exception/.test(r.sql));
    assert.strictEqual((r.sql.match(/^begin;/gm) || []).length, 1); assert.strictEqual((r.sql.match(/^commit;/gm) || []).length, 1);
    assert.ok(/source: ?'retour'|'retour'/.test(r.sql) && r.sql.indexOf('\'Opérateur : Guardian\'') > 0);
  });
  ep('S12 retour : refus sans trace, lot de retour déjà présent, aucune opération possible ; instantané inchangé', async () => {
    const T1 = await apresLot();
    await assert.rejects(M.genererRetourLot({ lot: 'LOT-INCONNU', site: SITE, instantaneBrut: T1 }), /aucune trace pour le lot/);
    await assert.rejects(M.genererRetourLot({ lot: 'LOT-F-1', site: '', instantaneBrut: T1 }), /--site et --retour obligatoires/);
    const T2 = copie(T1); T2.carburant_cout_revalorisations.push({ id: 'r1', site: SITE, lot: 'retour-LOT-F-1', cible_type: 'ligne_reception' });
    await assert.rejects(M.genererRetourLot({ lot: 'LOT-F-1', site: SITE, instantaneBrut: T2 }), /retour-LOT-F-1.*déjà/);
    const T3 = monde(); T3.carburant_cout_revalorisations.push({ id: 'n1', site: SITE, lot: 'LOT-T', cible_type: 'tarif_achat', carburant: 'go', date_effet: '2026-11-15', source_avant_id: null });
    await assert.rejects(M.genererRetourLot({ lot: 'LOT-T', site: SITE, instantaneBrut: T3 }), /aucune opération de retour possible/);
  });
  // ----- aucune connexion, ligne de commande -----
  // (les épreuves de la forme compacte sont plus bas, après la définition des utilitaires de fichiers)
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'reval-sql-'));
  const ecrire = (nom, contenu) => { const f = path.join(tmp, nom); fs.writeFileSync(f, contenu); return f; };
  const lancer = async (args, env) => { const out = [], err = []; const io = { log: (s) => out.push(s), err: (s) => err.push(s) }; const code = args.indexOf('--sql') >= 0 && !env ? await M.mainSql(R.lireArgs(args), io) : await R.main(args, env || {}, io); return { code, out: out.join('\n'), err: err.join('\n') }; };
  ep('S13 AUCUNE connexion : main --sql réussit sans NEXUS_REVALORISATION_DATABASE_URL ; aucun module réseau, pg ni commande n\'est chargé ; le source du générateur n\'en mentionne aucun', async () => {
    const csv = ecrire('lot.csv', CSV()), snap = ecrire('snap.json', JSON.stringify(monde())), charges = [], orig = Module._load;
    Module._load = function (req) { charges.push(req); return orig.apply(this, arguments); };
    let r; try { r = await lancer(['--sql', '--fichier', csv, '--instantane', snap, '--site', SITE]); } finally { Module._load = orig; }
    assert.strictEqual(r.code, 0, r.err); assert.ok(/^begin;/m.test(r.out) && /PLAN DU LOT/.test(r.err));
    assert.deepStrictEqual(charges.filter((x) => /^(pg|net|http|https|tls|dns|child_process|dgram|cluster|worker_threads|@supabase)/.test(x)), []);
    const sansCommentaires = M.__source.replace(/\/\/.*$/gm, ''); assert.ok(!/require\('(pg|net|http|https|tls|dns|child_process|dgram|@supabase[^']*)'\)|fetch\(|XMLHttpRequest|createClient|adaptateurPg|writeFileSync|appendFileSync|createWriteStream|exec\(|spawn\(/.test(sansCommentaires));
  });
  ep('S14 modes : --essai = plan en clair SANS SQL ; défaut = SQL sur la sortie, plan sur l\'erreur ; --ecrire, --empreinte et --lignes refusés ; fichier dans le dépôt refusé ; --essai sans --sql refusé', async () => {
    const csv = ecrire('lot2.csv', CSV()), snap = ecrire('snap2.json', JSON.stringify(monde())), base = ['--sql', '--fichier', csv, '--instantane', snap, '--site', SITE];
    const e = await lancer(base.concat(['--essai'])); assert.strictEqual(e.code, 0); assert.ok(/PLAN DU LOT/.test(e.out) && !/begin;|v_r :=|\$revalorisation\$/.test(e.out));
    const d = await lancer(base); assert.ok(!/PLAN DU LOT/.test(d.out) && /PLAN DU LOT/.test(d.err) && /begin;/.test(d.out));
    for (const x of [['--ecrire'], ['--empreinte', 'abc'], ['--lignes', '3']]) assert.strictEqual((await lancer(base.concat(x))).code, 2);
    assert.strictEqual((await lancer(['--sql', '--fichier', path.join(__dirname, 'package.json'), '--instantane', snap, '--site', SITE])).code, 2);
    assert.strictEqual((await lancer(['--sql', '--fichier', csv, '--instantane', path.join(__dirname, 'package.json'), '--site', SITE])).code, 2);
    assert.strictEqual((await lancer(['--sql', '--fichier', csv, '--site', SITE])).code, 2);
    assert.strictEqual((await lancer(['--essai', '--fichier', csv, '--site', SITE], { NEXUS_REVALORISATION_DATABASE_URL: 'x' })).code, 2);
    const viaMain = await R.main(base, {}, { log() {}, err() {} }); assert.strictEqual(viaMain, 0, 'main aiguille --sql vers le générateur sans URL de base');
    const s = await lancer(['--sql', '--fichier', csv, '--instantane', snap]); assert.strictEqual(s.code, 1); assert.ok(/--site obligatoire/.test(s.err) && s.out === '');
    const rr = await lancer(['--sql', '--retour', 'LOT-F-1', '--instantane', snap, '--site', SITE]); assert.strictEqual(rr.code, 1); assert.ok(/aucune trace pour le lot/.test(rr.err));
    assert.ok(!/[\u2014\u2013]/.test(e.out + d.out));
  });

  // ----- forme compacte -----
  const genC = (o) => gen(Object.assign({ compact: true }, o || {}));
  const memeJournal = (a, b, clesIgnorees) => { assert.strictEqual(a.length, b.length); a.forEach((x, i) => { assert.strictEqual(x.nom, b[i].nom); R.PARAMETRES[x.nom].forEach((k) => assert.strictEqual(x.p[k], b[i].p[k], x.nom + '.' + k + ' appel ' + i)); }); };
  ep('C1 compact et verbeux : MÊME journal d\'appels (fonctions, arguments, ordre) que portMemoire ; mêmes statuts attendus ; plan de 69 appels compris', async () => {
    const T = monde(), csv = R.lireCsv(CSV()).lignes, port = await appelsDuPort(T, SITE, csv), c = await genC(), v = await gen();
    const jc = appelsDuCompact(c.sql), jv = appelsDuSql(v.sql);
    memeJournal(jc, jv); assert.deepStrictEqual(jc.map((x) => x.statut), port.map((a) => a.r.statut));
    port.forEach((a, i) => R.PARAMETRES[a.nom].forEach((k) => { if (a.nom === 'carburant_revaloriser_ligne' && k === 'tarif_id') return; assert.strictEqual(jc[i].p[k], texte(a.p[k]), a.nom + '.' + k); }));
    const g = plan69(), port69 = await appelsDuPort(g.T, SITE, R.lireCsv(g.csv).lignes), c69 = await genC({ texteCsv: g.csv, instantaneBrut: g.T }), v69 = await gen({ texteCsv: g.csv, instantaneBrut: g.T });
    assert.strictEqual(port69.length, 69); memeJournal(appelsDuCompact(c69.sql), appelsDuSql(v69.sql));
    assert.deepStrictEqual(appelsDuCompact(c69.sql).map((x) => x.statut), port69.map((a) => a.r.statut)); assert.strictEqual(port69.filter((a) => a.r.statut === 'egal').length, 5);
    assert.strictEqual(c69.attendues, 64);
  });
  ep('C2 taille : le compact de 69 appels fait moins de 30 Ko (et bien moins que le verbeux)', async () => {
    const g = plan69(), c = await genC({ texteCsv: g.csv, instantaneBrut: g.T }), v = await gen({ texteCsv: g.csv, instantaneBrut: g.T });
    const ko = Buffer.byteLength(c.sql, 'utf8') / 1024; assert.ok(ko < 30, 'compact : ' + ko.toFixed(1) + ' Ko');
    assert.ok(Buffer.byteLength(v.sql, 'utf8') / 1024 > 100, 'le verbeux reste la forme de lecture');
  });
  ep('C3 gardes du compact : site, lot sans trace, tarif (nombre, courant), ligne (bon, date, coût, source, surcharge, statut), point zéro, statut de chaque appel, tarif applicable', async () => {
    const { sql } = await genC(), c = sql;
    const A = (re, m) => assert.ok(re.test(c), m);
    A(/if not exists \(select 1 from public\.sites where site_id = 'station-a-fictive'\) then raise exception 'rev: site inconnu'/, 'site');
    A(/and lot = 'LOT-F-1';\n  if v_n <> 0 then raise exception 'rev: lot deja trace/, 'lot sans trace');
    A(/if v_n <> \(e->>11\)::int then raise exception 'rev: tarif csv % : nombre change'/, 'tarif nombre');
    A(/if \(e->>11\)::int > 0 and \(select id from public\.carburant_tarifs_achat where site = 'station-a-fictive' and carburant = e->>3 and date_effet = \(e->>4\)::date order by created_at desc, id desc limit 1\) is distinct from \(e->>12\)::uuid then raise exception 'rev: tarif csv % : courant change'/, 'tarif courant');
    A(/l\.id = \(e->>3\)::uuid and l\.site = 'station-a-fictive' and l\.carburant = e->>10 and v\.date_visite = \(e->>11\)::date and v\.bon_livraison_reference is not distinct from e->>12/, 'ligne : bon et date');
    A(/v\.statut not in \('en_cours', 'annulee_doublon'\) and l\.cout_achat_par_litre is not distinct from \(e->>13\)::numeric and l\.prix_achat_source_id is not distinct from \(e->>14\)::uuid and l\.prix_achat_override is not distinct from \(e->>15\)::boolean;/, 'ligne : statut, coût, source, surcharge');
    A(/if v_n <> 1 then raise exception 'rev: ligne csv % a change'/, 'ligne : une seule');
    A(/where id = \(e->>3\)::uuid and site = 'station-a-fictive' and cout_initial_par_litre is not distinct from \(e->>9\)::numeric and cout_initial_date is not distinct from \(e->>10\)::date and cout_initial_reference_piece is not distinct from e->>11;\n      if v_n <> 1 then raise exception 'rev: point zero csv % a change'/, 'point zéro');
    A(/if v_r ->> 'statut' is distinct from e->>1 then raise exception 'rev: csv % statut/, 'statut de chaque appel');
    A(/if v_tarif is distinct from v_att then raise exception 'rev: tarif applicable csv % change'/, 'tarif applicable');
    A(/abs\(t\.prix_achat_par_litre - \(e->>4\)::numeric\) < 0\.000000001/, 'règle de lien au tarif');
    assert.strictEqual((c.match(/^begin;/gm) || []).length, 1); assert.strictEqual((c.match(/^commit;/gm) || []).length, 1);
    const corps = c.replace(/^--.*$/gm, ''); assert.ok(!/\b(insert\s+into|delete\s+from|truncate)\b/i.test(corps) && !/\bupdate\s+public\./i.test(corps));
  });
  ep('C4 vérification finale du compact : nombre de traces, coût des tarifs, coût et source des lignes, point zéro', async () => {
    const { sql } = await genC();
    assert.ok(/and lot = 'LOT-F-1';\n  if v_n <> 6 then raise exception 'rev: traces % au lieu de 6'/.test(sql));
    assert.ok(/order by created_at desc, id desc limit 1\) is distinct from \(e->>5\)::numeric then raise exception 'rev: verif tarif csv %'/.test(sql));
    assert.ok(/cout_achat_par_litre is not distinct from \(e->>4\)::numeric and prix_achat_source_id is not distinct from v_att\) then raise exception 'rev: verif ligne csv %'/.test(sql));
    assert.ok(/cout_initial_par_litre is not distinct from \(e->>4\)::numeric and cout_initial_date is not distinct from \(e->>5\)::date\) then raise exception 'rev: verif point zero csv %'/.test(sql));
    const eg = monde(); eg.carburant_reception_visite_lignes[1].cout_achat_par_litre = 1.23456; eg.carburant_reception_visite_lignes[1].prix_achat_override = true;
    assert.ok(/if v_n <> 5 then raise exception 'rev: traces % au lieu de 5'/.test((await genC({ instantaneBrut: eg })).sql));
  });
  ep('C5 messages courts et sans caractère pénible dans les exceptions du compact : ASCII, aucune apostrophe doublée, moins de 60 caractères', async () => {
    const { sql } = await genC(), msgs = sql.match(/raise exception '([^']*)'/g) || [];
    assert.strictEqual(msgs.length, 12);
    msgs.forEach((m) => { const t = m.slice(17, -1); assert.ok(/^[\x20-\x7e]+$/.test(t) && t.length < 60, 'message : ' + t); });
  });
  ep('C6 compact, retour : même journal que operationsDeRetour, garde des traces du lot, lot de retour absent, tarif lié non résolu', async () => {
    const T1 = await apresLot(), c = await M.genererRetourLot({ lot: 'LOT-F-1', site: SITE, instantaneBrut: T1, compact: true }), v = await M.genererRetourLot({ lot: 'LOT-F-1', site: SITE, instantaneBrut: T1 });
    memeJournal(appelsDuCompact(c.sql), appelsDuSql(v.sql));
    const op = R.operationsDeRetour(T1, SITE, 'LOT-F-1'); const jc = appelsDuCompact(c.sql);
    op.ops.forEach((o, i) => R.PARAMETRES[o.nom].forEach((k) => assert.strictEqual(jc[i].p[k], texte(o.p[k]), o.nom + '.' + k)));
    assert.ok(/if v_n <> 6 then raise exception 'rev: traces du lot a retirer % au lieu de 6'/.test(c.sql) && /and lot = 'retour-LOT-F-1';\n  if v_n <> 0 then raise exception 'rev: lot deja trace/.test(c.sql));
    assert.ok(/carburant_revaloriser_ligne\('station-a-fictive', \(e->>3\)::uuid, \(e->>4\)::numeric, \(e->>5\)::uuid, 'retour-LOT-F-1'/.test(c.sql) && !/v_tarif is distinct/.test(c.sql));
    assert.ok(c.sql.indexOf('-- RESTE (non défait par ce SQL) : tarif neuf du 2026-11-15 (go)') > 0);
  });
  ep('C7 ligne de commande : --compact donne la forme compacte (défaut = verbeuse), --essai reste sans SQL, --compact sans --sql refusé', async () => {
    const csv = ecrire('lotc.csv', CSV()), snap = ecrire('snapc.json', JSON.stringify(monde())), base = ['--sql', '--fichier', csv, '--instantane', snap, '--site', SITE];
    const c = await lancer(base.concat(['--compact'])); assert.strictEqual(c.code, 0, c.err); assert.ok(/v_p jsonb :=/.test(c.out) && !/v_r := public\.carburant_poser_tarif_lot\('station-a-fictive', 'go'/.test(c.out));
    const d = await lancer(base); assert.ok(!/v_p jsonb/.test(d.out) && /carburant_poser_tarif_lot\('station-a-fictive', 'go'/.test(d.out));
    const e = await lancer(base.concat(['--compact', '--essai'])); assert.ok(!/begin;|v_p jsonb/.test(e.out));
    assert.strictEqual((await R.main(['--compact', '--fichier', csv, '--site', SITE], { NEXUS_REVALORISATION_DATABASE_URL: 'x' }, { log() {}, err() {} })), 2);
  });
  ep('S16 --essai : une ligne au statut attendu « egal » n\'affiche pas « coût vide -> » : « coût inchangé : X (déjà à la valeur visée) »', async () => {
    const T = monde(); T.carburant_reception_visite_lignes[1].cout_achat_par_litre = 1.23456; T.carburant_reception_visite_lignes[1].prix_achat_override = true;
    const r = await gen({ instantaneBrut: T });
    assert.ok(/statut attendu egal, coût inchangé : 1\.23456 \(déjà à la valeur visée\)/.test(r.plan) && !/coût vide -> 1\.23456/.test(r.plan));
    assert.ok(/statut attendu applique, coût 1\.4 -> 1\.5/.test(r.plan));
  });

  ep('S15 le mode par défaut du script est inchangé : sans --sql, l\'URL de base reste exigée (code 2) et --instantane est refusé', async () => {
    const csv = ecrire('lot3.csv', CSV());
    const a = await lancer(['--fichier', csv, '--site', SITE]); assert.strictEqual(a.code, 2); assert.ok(/NEXUS_REVALORISATION_DATABASE_URL absente/.test(a.err));
    const b = await lancer(['--fichier', csv, '--site', SITE, '--instantane', csv], { NEXUS_REVALORISATION_DATABASE_URL: 'x' }); assert.strictEqual(b.code, 2);
  });
  E.nettoyer = () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* tmp */ } };
  return E;
}

const MUTANTS = [
  ['garde du site absente', "  L.push('  if not exists (select 1 from public.sites where site_id = ' + S + ') then '", "  L.push('  if false and not exists (select 1 from public.sites where site_id = ' + S + ') then '", 'S2'],
  ['idempotence non gardée', "if v_n <> ' + libelleMode.tracesAttendues + ' then '", "if false then '", 'S2'],
  ['ligne : coût de l instantané non comparé', "and l.cout_achat_par_litre is not distinct from ' + num(l.cout_achat_par_litre) + '", "and true and ' + num(l.cout_achat_par_litre) + ' is null and", 'S3'],
  ['ligne : référence du bon non comparée', "::date and v.bon_livraison_reference is not distinct from ' + lit(v.bon_livraison_reference)", "::date and true'", 'S3'],
  ['ligne : statut de visite non contrôlé', "'      and v.statut not in (\\'en_cours\\', \\'annulee_doublon\\') and l.cout_achat_par_litre", "'      and l.cout_achat_par_litre", 'S3'],
  ['tarif : nombre de tarifs non contrôlé', "if v_n <> ' + memes.length + ' then '", "if false then '", 'S3'],
  ['point zéro non gardé', "if v_n <> 1 then ' + exc('revalorisation : ' + libelle + ' : la ligne du point zéro", "if false then ' + exc('revalorisation : ' + libelle + ' : la ligne du point zéro", 'S3'],
  ['statut attendu non contrôlé', "L.push(gardeStatut(e.appel.statut, e.libelle));", "L.push('');", 'S1'],
  ['vérification du nombre de traces absente', "if v_n <> ' + (libelleMode.tracesApres) + ' then '", "if false then '", 'S2'],
  ['vérification des coûts posés absente', "elements.forEach((e) => { (e.verif || []).forEach((x) => L.push(x)); });", "", 'S4'],
  ['trace attendue comptée pour un « egal »', "const attendues = x.elements.filter((e) => e.appel.statut === 'applique').length;", "const attendues = x.elements.length;", 'S5'],
  ['tarif lié non comparé au plan', "if v_tarif is distinct from ' + attendu + ' then '", "if false then '", 'S1'],
  ['arguments dans un autre ordre', "R.PARAMETRES[nom].map((k) => args[k]).join(', ')", "R.PARAMETRES[nom].slice().reverse().map((k) => args[k]).join(', ')", 'S1'],
  ['lot multiple accepté', "if (lots.length !== 1) throw", "if (false) throw", 'S6'],
  ['plan refusé ignoré', "if (plan.erreurs.length) throw new ErreurSql(plan.erreurs.join('\\n'));", "", 'S6'],
  ['trace déjà présente ignorée', "if (dejaTraces) throw", "if (false) throw", 'S7'],
  ['instantané : autre site accepté', "r.site !== site) erreurs.push", "false) erreurs.push", 'S10'],
  ['instantané : numeric en texte non normalisé', "else r[c] = n;", "else r[c] = r[c];", 'S10'],
  ['retour : traces du lot non gardées', "if v_n <> ' + tracesDuLot + ' then '", "if false then '", 'S11'],
  ['retour : lot de retour déjà présent ignoré', "if (dejaRetour) throw", "if (false) throw", 'S12'],
  ['retour : RESTE non écrit', "r.restent.map((x) => '-- RESTE (non défait par ce SQL) : ' + x)", "[]", 'S11'],
  ['essai imprime le SQL', "if (a.essai) { sortie.log(r.plan); sortie.log('-- ESSAI : plan en clair seul, aucun SQL généré.'); }", "if (a.essai) { sortie.log(r.plan); sortie.log(r.sql); }", 'S14'],
  ['--ecrire accepté', "if (a.ecrire || a.empreinte || a.lignes) {", "if (false) {", 'S14'],
  ['instantané dans le dépôt accepté', "if (!hors(a.instantane)) {", "if (false) {", 'S14'],

  // ----- mutants de la forme compacte : un par garde, vérification, taille et journal -----
  ['c : site non gardé', "if not exists (select 1 from public.sites where site_id = ' + S + ') then raise exception \\'rev: site inconnu", "if false and not exists (select 1 from public.sites where site_id = ' + S + ') then raise exception \\'rev: site inconnu", 'C3'],
  ['c : lot déjà tracé non gardé', "if v_n <> 0 then raise exception \\'rev: lot deja trace", "if false then raise exception \\'rev: lot deja trace", 'C3'],
  ['c : nombre de tarifs non gardé', "if v_n <> (e->>11)::int then", "if false then", 'C3'],
  ['c : tarif courant non gardé', "if (e->>11)::int > 0 and (select id", "if false and (select id", 'C3'],
  ['c : bon de la ligne non gardé', "and v.bon_livraison_reference is not distinct from e->>12", "and true", 'C3'],
  ['c : coût de la ligne non gardé', "and l.cout_achat_par_litre is not distinct from (e->>13)::numeric", "and true", 'C3'],
  ['c : source de la ligne non gardée', "and l.prix_achat_source_id is not distinct from (e->>14)::uuid", "and true", 'C3'],
  ['c : surcharge de la ligne non gardée', "and l.prix_achat_override is not distinct from (e->>15)::boolean", "and true", 'C3'],
  ['c : statut de visite non gardé', "'          and v.statut not in (\\'en_cours\\', \\'annulee_doublon\\') and l.cout", "'          and l.cout", 'C3'],
  ['c : une seule ligne non exigée', "if v_n <> 1 then raise exception \\'rev: ligne csv", "if false then raise exception \\'rev: ligne csv", 'C3'],
  ['c : point zéro non gardé', "if v_n <> 1 then raise exception \\'rev: point zero csv % a change", "if false then raise exception \\'rev: point zero csv % a change", 'C3'],
  ['c : statut de chaque appel non contrôlé', "if v_r ->> \\'statut\\' is distinct from e->>1 then", "if false then", 'C3'],
  ['c : tarif applicable non comparé au plan', "if v_tarif is distinct from v_att then", "if false then", 'C3'],
  ['c : nombre de traces final non vérifié', "if v_n <> ' + tracesApres + ' then raise exception \\'rev: traces", "if false then raise exception \\'rev: traces", 'C4'],
  ['c : coût des tarifs non vérifié', "is distinct from (e->>5)::numeric then raise exception \\'rev: verif tarif", "is distinct from (e->>5)::numeric and false then raise exception \\'rev: verif tarif", 'C4'],
  ['c : coût de la ligne non vérifié', "cout_achat_par_litre is not distinct from (e->>4)::numeric and prix_achat_source_id", "true and prix_achat_source_id", 'C4'],
  ['c : source de la ligne non vérifiée', "and prix_achat_source_id is not distinct from v_att)", "and true)", 'C4'],
  ['c : point zéro non vérifié', "cout_initial_par_litre is not distinct from (e->>4)::numeric and cout_initial_date is not distinct from (e->>5)::date) then", "true) then", 'C4'],
  ['c : message long', "raise exception \\'rev: site inconnu\\'", "raise exception \\'rev: le site demandé est inconnu de la base de données NEXUS (aucun enregistrement)\\'", 'C5'],
  ['c : arguments du tarif dans un autre ordre', "'e->>7', LOT, AUT, 'e->>8', 'e->>9', 'e->>10'", "LOT, 'e->>7', AUT, 'e->>8', 'e->>9', 'e->>10'", 'C1'],
  ['c : retour résolu comme un plan', "resolution ? 'v_tarif' : '(e->>5)::uuid'", "'v_tarif'", 'C6'],
  ['c : garde des traces du lot à retirer absente', "if (garde2bis) L.push(garde2bis);", "", 'C6'],
  ['c : liste indentée (taille)', "q(JSON.stringify(rows))", "q(JSON.stringify(rows, null, '      '))", 'C2'],
  ['c : --compact ignoré', "texteInstantane, site: a.site, compact: !!a.compact });", "texteInstantane, site: a.site, compact: false });", 'C7'],
  ['essai : libellé egal supprimé', "(e.appel.statut === 'egal' ? ', coût inchangé : '", "(false ? ', coût inchangé : '", 'S16'],
  ['connexion chargée', "const R = require('./revaloriser-couts-carburant.js');", "const R = require('./revaloriser-couts-carburant.js'); try { require('net'); } catch (e) { /* aucun */ }", 'S13'],
];

async function jouer(M) {
  const E = epreuves(M), echecs = [];
  for (const [nom, f] of E) { try { await f(); } catch (e) { echecs.push(nom.split(' ')[0] + ' ' + nom.slice(3, 70) + ' : ' + String(e.message).split('\n')[0].slice(0, 200)); } }
  E.nettoyer(); return { n: E.length, echecs };
}
(async () => {
  const a = await jouer(charger(SRC));
  assert.deepStrictEqual(a.echecs, [], a.echecs.join('\n'));
  console.log('OK ' + a.n + ' épreuves (SQL identique au port en mémoire, gardes, vérification, refus, idempotence, retour, aucune connexion)');
  const surv = [];
  for (const [nom, de, vers, attendu] of MUTANTS) {
    if (SRC.split(de).length !== 2) { surv.push(nom + ' : ancre absente ou non unique (' + (SRC.split(de).length - 1) + ')'); continue; }
    let r; try { r = await jouer(charger(SRC.replace(de, () => vers))); } catch (e) { r = { echecs: ['crash ' + e.message] }; }
    if (!r.echecs.length) surv.push(nom + ' : SURVIT'); else if (!r.echecs.some((x) => x.startsWith(attendu + ' '))) surv.push(nom + ' : tué par ' + r.echecs.map((x) => x.split(' ')[0]).join(',') + ' et non ' + attendu);
  }
  assert.deepStrictEqual(surv, [], surv.join('\n'));
  console.log('OK ' + MUTANTS.length + ' mutants tués');
})().catch((e) => { console.error(e.message); process.exit(1); });
