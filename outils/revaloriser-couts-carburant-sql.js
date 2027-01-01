'use strict';
// LOT D, MODE --sql de outils/revaloriser-couts-carburant.js : GÉNÈRE un SQL qui appelle les TROIS fonctions d'opérateur existantes
// (carburant_poser_tarif_lot, carburant_revaloriser_ligne, carburant_poser_stock_initial) avec les MÊMES arguments que le port de base.
// AUCUNE connexion : ni pg, ni client Supabase, ni réseau, ni exécution de commande. Lecture de deux fichiers (le CSV privé et un INSTANTANÉ JSON de la base,
// même format que portMemoire.lireTables, produit en lecture filtrée par site) et impression d'un texte. Aucune écriture directe dans une table, aucune fonction
// nouvelle, aucune migration, aucun droit nouveau. Guardian lit le SQL, l'essaie sur Test, puis l'exécute en Production sur GO écrit du gérant.
//
//   node outils/revaloriser-couts-carburant.js --sql --fichier <csv hors dépôt> --instantane <json hors dépôt> --site <id> [--essai]
//   node outils/revaloriser-couts-carburant.js --sql --retour <lot> --instantane <json hors dépôt> --site <id> [--essai]
//        (défaut) le SQL sur la sortie standard, le plan en clair sur la sortie d'erreur ;  --essai : le PLAN EN CLAIR seul, SANS SQL.
//
// Planification : exactement celle du script (lireCsv, planifier, mêmes refus, même empreinte du CSV). Les arguments des appels sont ceux que le port en mémoire
// reçoit pour le même plan (appliquer() est rejoué sur le port en mémoire avec un enregistreur). Seul l'identifiant du tarif auquel une ligne se lie est résolu À L'EXÉCUTION
// (un tarif posé par le lot n'a pas d'identifiant avant l'exécution) puis COMPARÉ à ce que le plan attend : écart = arrêt.
const fs = require('fs');
const path = require('path');
const R = require('./revaloriser-couts-carburant.js');

const TAG = '$revalorisation$';
const q = (s) => '\'' + String(s).replace(/'/g, '\'\'') + '\'';
const lit = (v) => (v === null || v === undefined ? 'null' : q(v));
const num = (v) => (v === null || v === undefined ? 'null' : '\'' + String(v) + '\'::numeric');
const copie = (x) => JSON.parse(JSON.stringify(x));
const CONTROLE = /[\u0000-\u001f\u007f]/;
class ErreurSql extends Error {}

// ---------- instantané : normalisation (pg rend les numeric en texte et les dates en date-heure ISO) ----------
const NUMERIQUES = { carburant_reception_visite_lignes: ['cout_achat_par_litre'], carburant_tarifs_achat: ['prix_achat_par_litre', 'prix_vente_par_litre'], carburant_stock_reference_lignes: ['cout_initial_par_litre'] };
const DATES = { carburant_reception_visites: ['date_visite'], carburant_tarifs_achat: ['date_effet'], carburant_stock_references: ['date'], carburant_stock_reference_lignes: ['cout_initial_date'], carburant_cout_revalorisations: ['date_visite', 'date_effet'] };
function normaliserInstantane(brut, site) {
  if (!brut || typeof brut !== 'object' || Array.isArray(brut)) throw new ErreurSql('instantané : un objet { table: [lignes] } est attendu');
  const T = copie(brut), erreurs = [];
  Object.keys(NUMERIQUES).forEach((t) => (T[t] || []).forEach((r) => NUMERIQUES[t].forEach((c) => {
    if (r[c] === null || r[c] === undefined) { r[c] = null; return; }
    const n = Number(r[c]); if (typeof r[c] === 'boolean' || String(r[c]).trim() === '' || !isFinite(n)) erreurs.push(t + '.' + c + ' : valeur non numérique'); else r[c] = n;
  })));
  Object.keys(DATES).forEach((t) => (T[t] || []).forEach((r) => DATES[t].forEach((c) => { if (typeof r[c] === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(r[c])) r[c] = r[c].slice(0, 10); })));
  Object.keys(T).forEach((t) => { if (!Array.isArray(T[t])) erreurs.push(t + ' : un tableau est attendu'); else T[t].forEach((r) => { if (r && r.site !== undefined && r.site !== site) erreurs.push(t + ' : une ligne d\'un autre site (' + r.site + ')'); }); });
  if (erreurs.length) throw new ErreurSql('instantané refusé : ' + Array.from(new Set(erreurs)).join(' ; '));
  return T;
}

// ---------- enregistreur : rejoue appliquer() / les opérations de retour sur le port en mémoire et note chaque appel ----------
async function enregistrer(T, site, jouer) {
  const appels = [];
  const sim = R.portMemoire(T);
  await sim.transaction(async (tx) => {
    const tx2 = {
      async appeler(nom, p) { const r = await tx.appeler(nom, copie(p)); appels.push({ nom, p: copie(p), statut: r.statut, resultat: r }); return r; },
      lireTables: (s) => tx.lireTables(s),
    };
    await jouer(tx2);
    return false;
  });
  return appels;
}

// ---------- gardes et vérifications, une par règle ----------
const fonction = (nom, args) => 'public.' + nom + '(' + R.PARAMETRES[nom].map((k) => args[k]).join(', ') + ')';
const exc = (msg) => 'raise exception ' + q(msg) + ' using errcode = \'P0001\'';
function gardeLigne(site, T, ligneId, libelle) {
  const l = T.carburant_reception_visite_lignes.find((x) => x.id === ligneId && x.site === site), v = T.carburant_reception_visites.find((x) => x.id === l.visite_id && x.site === site);
  return [
    '  select count(*) into v_n from public.carburant_reception_visite_lignes l join public.carburant_reception_visites v on v.id = l.visite_id and v.site = l.site',
    '    where l.id = ' + q(l.id) + '::uuid and l.site = ' + q(site) + ' and l.carburant = ' + q(l.carburant) + ' and v.date_visite = ' + q(v.date_visite) + '::date and v.bon_livraison_reference is not distinct from ' + lit(v.bon_livraison_reference),
    '      and v.statut not in (\'en_cours\', \'annulee_doublon\') and l.cout_achat_par_litre is not distinct from ' + num(l.cout_achat_par_litre) + ' and l.prix_achat_source_id is not distinct from ' + (l.prix_achat_source_id ? q(l.prix_achat_source_id) + '::uuid' : 'null') + ' and l.prix_achat_override is not distinct from ' + (l.prix_achat_override == null ? 'null' : (l.prix_achat_override ? 'true' : 'false')) + ';',
    '  if v_n <> 1 then ' + exc('revalorisation : ' + libelle + ' : la ligne de réception a changé depuis l\'instantané (référence du bon, coût, source, statut ou absente) : rien n\'est écrit') + '; end if;',
  ];
}
function gardeTarif(site, T, carburant, dateEffet, libelle) {
  const memes = T.carburant_tarifs_achat.filter((t) => t.site === site && t.carburant === carburant && t.date_effet === dateEffet).sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : (a.id < b.id ? 1 : -1)));
  const base = 'from public.carburant_tarifs_achat where site = ' + q(site) + ' and carburant = ' + q(carburant) + ' and date_effet = ' + q(dateEffet) + '::date';
  return [
    '  select count(*) into v_n ' + base + ';',
    '  if v_n <> ' + memes.length + ' then ' + exc('revalorisation : ' + libelle + ' : le nombre de tarifs de cette date a changé depuis l\'instantané : rien n\'est écrit') + '; end if;',
    '  if ' + (memes.length ? 'coalesce((select id ' + base + ' order by created_at desc, id desc limit 1) <> ' + q(memes[0].id) + '::uuid, true)' : 'false') + ' then ' + exc('revalorisation : ' + libelle + ' : le tarif courant de cette date n\'est plus celui de l\'instantané : rien n\'est écrit') + '; end if;',
  ];
}
function gardeStock(site, T, stockLigneId, libelle) {
  const l = T.carburant_stock_reference_lignes.find((x) => x.id === stockLigneId && x.site === site), nv = (x) => (x == null || x === '' ? null : x);
  return [
    '  select count(*) into v_n from public.carburant_stock_reference_lignes where id = ' + q(l.id) + '::uuid and site = ' + q(site) + ' and cout_initial_par_litre is not distinct from ' + num(nv(l.cout_initial_par_litre))
      + ' and cout_initial_date is not distinct from ' + (nv(l.cout_initial_date) == null ? 'null' : q(l.cout_initial_date) + '::date') + ' and cout_initial_reference_piece is not distinct from ' + lit(nv(l.cout_initial_reference_piece)) + ';',
    '  if v_n <> 1 then ' + exc('revalorisation : ' + libelle + ' : la ligne du point zéro a changé depuis l\'instantané : rien n\'est écrit') + '; end if;',
  ];
}
const gardeStatut = (statut, libelle) => '  if v_r ->> \'statut\' is distinct from ' + q(statut) + ' then ' + exc('revalorisation : ' + libelle + ' : statut inattendu (attendu ' + statut + ')') + '; end if;';

// ---------- corps commun : gardes, appels, vérification ----------
// elements : [{ appel: {nom, p, statut}, libelle, gardes: [...], avant: [...] (lignes SQL avant l'appel), verif: [...] }]
function assembler(ctx) {
  const { site, lots, elements, enTete, controles, libelleMode } = ctx;
  const S = q(site), L = [];
  enTete.forEach((x) => L.push(x));
  L.push('');
  controles(false).forEach((x) => L.push(x));
  L.push('');
  L.push('begin;');
  L.push('set local lock_timeout = \'3s\';');
  L.push('do ' + TAG);
  L.push('declare v_n int; v_r jsonb; v_tarif uuid;');
  L.push('begin');
  L.push('  -- GARDE 1 : le site existe.');
  L.push('  if not exists (select 1 from public.sites where site_id = ' + S + ') then ' + exc('revalorisation : site inconnu') + '; end if;');
  L.push('  -- GARDE 2 : aucune trace ' + libelleMode.idempotence + ' (idempotence par identifiant de lot).');
  L.push('  select count(*) into v_n from public.carburant_cout_revalorisations where site = ' + S + ' and lot = ' + q(libelleMode.lotControle) + ';');
  L.push('  if v_n <> ' + libelleMode.tracesAttendues + ' then ' + exc('revalorisation : ' + libelleMode.messageIdempotence) + '; end if;');
  L.push('  -- GARDE 3 : chaque cible existe encore, à l\'identique de l\'instantané, sinon ARRÊT.');
  elements.forEach((e) => { L.push('  -- ' + e.libelle); e.gardes.forEach((x) => L.push(x)); });
  L.push('  -- APPELS : les fonctions d\'opérateur existantes, mêmes arguments que le port de base, dans l\'ordre du script.');
  elements.forEach((e) => {
    L.push('  -- ' + e.libelle);
    (e.avant || []).forEach((x) => L.push(x));
    L.push('  v_r := ' + fonction(e.appel.nom, e.args) + ';');
    L.push(gardeStatut(e.appel.statut, e.libelle));
  });
  L.push('  -- VÉRIFICATION : une trace par changement attendu, valeurs posées égales au plan.');
  L.push('  select count(*) into v_n from public.carburant_cout_revalorisations where site = ' + S + ' and lot = ' + q(libelleMode.lotTrace) + ';');
  L.push('  if v_n <> ' + (libelleMode.tracesApres) + ' then ' + exc('revalorisation : nombre de traces après les appels différent du plan (' + libelleMode.tracesApres + ' attendues)') + '; end if;');
  elements.forEach((e) => { (e.verif || []).forEach((x) => L.push(x)); });
  L.push('end ' + TAG + ';');
  L.push('commit;');
  L.push('');
  controles(true).forEach((x) => L.push(x));
  return { sql: L.join('\n') + '\n' };
}
const verifier = (cond, libelle) => '  if not (' + cond + ') then ' + exc('revalorisation : vérification finale : ' + libelle) + '; end if;';

function controlesCommuns(site, lots, elements, apres) {
  const S = q(site), ls = lots.map(q).join(', ');
  const ids = (nom) => elements.filter((e) => e.appel.nom === nom);
  const L = ['-- CONTRÔLES ' + (apres ? 'APRÈS' : 'AVANT') + ' (lecture seule, à rejouer).'];
  L.push('-- 1 : traces du lot. ' + (apres ? 'Attendu : une ligne par changement du plan.' : 'Attendu : AUCUNE ligne (ou, pour un retour, les traces du lot à défaire).'));
  L.push('select cible_type, carburant, date_effet, date_visite, ligne_id, cout_avant, cout_apres, lot, auteur_libelle from public.carburant_cout_revalorisations where site = ' + S + ' and lot in (' + ls + ') order by cree_le, id;');
  const lig = ids('carburant_revaloriser_ligne').map((e) => q(e.appel.p.ligne_id) + '::uuid');
  if (lig.length) { L.push('-- 2 : les lignes de réception visées (coût, source, surcharge).'); L.push('select l.id, v.date_visite, v.bon_livraison_reference, l.carburant, l.cout_achat_par_litre, l.prix_achat_source_id, l.prix_achat_override from public.carburant_reception_visite_lignes l join public.carburant_reception_visites v on v.id = l.visite_id where l.site = ' + S + ' and l.id in (' + lig.join(', ') + ') order by v.date_visite, l.carburant;'); }
  const tar = ids('carburant_poser_tarif_lot');
  if (tar.length) { L.push('-- 3 : les tarifs des couples (carburant, date d\'effet) visés.'); L.push('select carburant, date_effet, prix_achat_par_litre, prix_vente_par_litre, source_type, source_reference, created_at from public.carburant_tarifs_achat where site = ' + S + ' and (' + tar.map((e) => '(carburant = ' + q(e.appel.p.carburant) + ' and date_effet = ' + q(e.appel.p.date_effet) + '::date)').join(' or ') + ') order by carburant, date_effet, created_at;'); }
  const sto = ids('carburant_poser_stock_initial').map((e) => q(e.appel.p.stock_ligne_id) + '::uuid');
  if (sto.length) { L.push('-- 4 : les lignes du point zéro visées.'); L.push('select id, carburant, cout_initial_par_litre, cout_initial_date, cout_initial_reference_piece from public.carburant_stock_reference_lignes where site = ' + S + ' and id in (' + sto.join(', ') + ') order by carburant;'); }
  return L;
}

// ---------- mode application d'un lot ----------
async function preparerLot(options) {
  const { texteCsv, instantaneBrut, site } = options;
  if (!site) throw new ErreurSql('--site obligatoire');
  const csv = R.lireCsv(texteCsv);
  if (csv.erreurs.length) throw new ErreurSql(csv.erreurs.join('\n'));
  if (!csv.lignes.length) throw new ErreurSql('aucune ligne de données');
  const T0 = await R.portMemoire(normaliserInstantane(instantaneBrut, site)).lireTables(site);
  const plan = R.planifier(T0, site, csv.lignes);
  if (plan.erreurs.length) throw new ErreurSql(plan.erreurs.join('\n'));
  const lots = Array.from(new Set(csv.lignes.map((l) => l.lot)));
  if (lots.length !== 1) throw new ErreurSql('un seul lot par fichier avec --sql (' + lots.length + ' lots trouvés : ' + lots.join(', ') + ')');
  lots.forEach((l) => { if (CONTROLE.test(l) || l.indexOf(TAG) >= 0) throw new ErreurSql('lot : caractère refusé'); });
  const dejaTraces = T0.carburant_cout_revalorisations.filter((t) => t.site === site && lots.indexOf(t.lot) >= 0).length;
  if (dejaTraces) throw new ErreurSql('le lot a déjà ' + dejaTraces + ' trace(s) dans l\'instantané : rien à générer (idempotence)');
  let appels;
  try { appels = await enregistrer(T0, site, (tx) => R.appliquer(tx, site, plan, () => tx.lireTables(site))); } catch (e) { throw new ErreurSql('simulation refusée : ' + e.message); }
  appels.forEach((a) => { if (R.STATUTS_OK_EXPORT.indexOf(a.statut) < 0) throw new ErreurSql('simulation refusée : statut_inattendu ' + a.statut); });
  // Association de chaque appel à son opération du plan, dans le même ordre que appliquer() : tarifs, lignes, stocks.
  const ordre = plan.operations.filter((o) => o.type === 'tarif').concat(plan.operations.filter((o) => o.type === 'ligne'), plan.operations.filter((o) => o.type === 'stock_initial'));
  if (ordre.length !== appels.length) throw new ErreurSql('incohérence : ' + appels.length + ' appels pour ' + ordre.length + ' opérations');
  const crees = {};   // identifiant de tarif posé par le port -> { carburant, date_effet }
  const elements = appels.map((a, i) => {
    const op = ordre[i], n = op.csv.n, p = a.p, args = {};
    R.PARAMETRES[a.nom].forEach((k) => { args[k] = p[k] === undefined || p[k] === null ? 'null' : q(p[k]); });
    if (a.resultat && a.resultat.tarif_id) crees[a.resultat.tarif_id] = { carburant: a.resultat.carburant, date_effet: a.resultat.date_effet };
    const e = { appel: a, args, libelle: 'ligne CSV ' + n + ' : ' + a.nom + ' (' + op.csv.cible + ', ' + op.csv.carburant + ', ' + op.csv.date + ')', gardes: [], avant: [], verif: [] };
    if (a.nom === 'carburant_poser_tarif_lot') {
      e.gardes = gardeTarif(site, T0, p.carburant, p.date_effet, e.libelle);
      e.verif.push(verifier('(select prix_achat_par_litre from public.carburant_tarifs_achat where site = ' + q(site) + ' and carburant = ' + q(p.carburant) + ' and date_effet = ' + q(p.date_effet) + '::date order by created_at desc, id desc limit 1) is not distinct from ' + num(p.prix_achat), 'tarif du ' + p.date_effet + ' (' + p.carburant + ') différent du plan'));
    } else if (a.nom === 'carburant_revaloriser_ligne') {
      e.gardes = gardeLigne(site, T0, p.ligne_id, e.libelle);
      const v = T0.carburant_reception_visites.find((x) => x.id === T0.carburant_reception_visite_lignes.find((l) => l.id === p.ligne_id).visite_id), lig = T0.carburant_reception_visite_lignes.find((l) => l.id === p.ligne_id);
      let attendu;
      if (p.tarif_id == null) attendu = 'null';
      else if (T0.carburant_tarifs_achat.some((t) => t.id === p.tarif_id)) attendu = q(p.tarif_id) + '::uuid';
      else if (crees[p.tarif_id]) attendu = '(select id from public.carburant_tarifs_achat where site = ' + q(site) + ' and carburant = ' + q(crees[p.tarif_id].carburant) + ' and date_effet = ' + q(crees[p.tarif_id].date_effet) + '::date order by created_at desc, id desc limit 1)';
      else throw new ErreurSql('incohérence : tarif lié inconnu pour la ligne CSV ' + n);
      e.avant = [
        '  select case when abs(t.prix_achat_par_litre - ' + num(p.cout) + ') < 0.000000001 then t.id end into v_tarif from (select id, prix_achat_par_litre from public.carburant_tarifs_achat where site = ' + q(site) + ' and carburant = ' + q(lig.carburant) + ' and date_effet <= ' + q(v.date_visite) + '::date order by date_effet desc, created_at desc, id desc limit 1) t;',
        '  if v_tarif is distinct from ' + attendu + ' then ' + exc('revalorisation : ' + e.libelle + ' : le tarif applicable à cette ligne n\'est pas celui du plan : rien n\'est écrit') + '; end if;',
      ];
      e.args.tarif_id = 'v_tarif';
      e.verif.push(verifier('exists (select 1 from public.carburant_reception_visite_lignes where id = ' + q(p.ligne_id) + '::uuid and site = ' + q(site) + ' and cout_achat_par_litre is not distinct from ' + num(p.cout) + ' and prix_achat_source_id is not distinct from ' + attendu + ')', 'coût de la ligne de la ligne CSV ' + n + ' différent du plan'));
    } else {
      e.gardes = gardeStock(site, T0, p.stock_ligne_id, e.libelle);
      e.verif.push(verifier('exists (select 1 from public.carburant_stock_reference_lignes where id = ' + q(p.stock_ligne_id) + '::uuid and site = ' + q(site) + ' and cout_initial_par_litre is not distinct from ' + num(p.cout) + ' and cout_initial_date is not distinct from ' + (p.date_achat ? q(p.date_achat) + '::date' : 'null') + ')', 'valeur initiale du point zéro de la ligne CSV ' + n + ' différente du plan'));
    }
    return e;
  });
  return { site, lots, csv, plan, elements, T0, appels, empreinte: R.empreinte(texteCsv), empreinteInstantane: R.empreinte(options.texteInstantane || JSON.stringify(instantaneBrut)) };
}
async function genererLot(options) {
  const x = await preparerLot(options);
  const attendues = x.elements.filter((e) => e.appel.statut === 'applique').length;
  const enTete = [
    '-- REVALORISATION DES COÛTS CARBURANT (lot D), MODE --sql : SQL GÉNÉRÉ. Rien n\'a été exécuté par l\'outil (aucune connexion).',
    '-- site : ' + x.site + ' ; lot(s) : ' + x.lots.join(', ') + ' ; lignes du CSV : ' + x.csv.lignes.length + ' ; appels : ' + x.elements.length + ' ; traces attendues : ' + attendues,
    '-- empreinte sha256 du CSV : ' + x.empreinte + ' ; empreinte sha256 de l\'instantané : ' + x.empreinteInstantane,
    '-- auteur enregistré : ' + R.AUTEUR + ' (valeur du script ; la trace garde aussi l\'auteur réel de la session).',
    '-- Rôle d\'exécution : celui de Guardian (execute_sql, propriétaire des fonctions). Les trois fonctions sont SECURITY INVOKER sans EXECUTE pour les rôles de l\'application : voir la fiche, section « Mode --sql ».',
    '-- Aucune écriture directe dans une table : les seuls écrivains sont les trois fonctions d\'opérateur et les déclencheurs de trace.',
  ];
  const { sql } = assembler({ site: x.site, lots: x.lots, elements: x.elements, enTete, controles: (apres) => controlesCommuns(x.site, x.lots, x.elements, apres),
    libelleMode: { idempotence: 'du lot déjà présente', lotControle: x.lots[0], messageIdempotence: 'le lot a déjà des traces : arrêt (idempotence par identifiant de lot)', tracesAttendues: 0, lotTrace: x.lots[0], tracesApres: attendues } });
  return { sql, plan: planLot(x, attendues), attendues, x };
}
function planLot(x, attendues) {
  const L = ['PLAN DU LOT (rien n\'est exécuté ; aucune connexion). site : ' + x.site + ' ; lot : ' + x.lots.join(', ') + ' ; CSV : ' + x.csv.lignes.length + ' ligne(s), empreinte ' + x.empreinte + ' ; instantané : ' + x.empreinteInstantane];
  x.elements.forEach((e) => { const p = e.appel.p; L.push('  ' + e.libelle + ' : statut attendu ' + e.appel.statut + (e.appel.nom === 'carburant_revaloriser_ligne' ? ', coût ' + (e.appel.resultat.cout_avant == null ? 'vide' : e.appel.resultat.cout_avant) + ' -> ' + p.cout : ', valeur posée ' + (p.prix_achat != null ? p.prix_achat : p.cout))); });
  L.push(attendues + ' trace(s) attendue(s) ; ' + x.elements.length + ' appel(s) ; un seul bloc begin ... commit ; gardes en tête (site, lot absent, cibles identiques à l\'instantané) ; vérification en fin.');
  return L.join('\n');
}

// ---------- mode retour d'un lot ----------
async function genererRetourLot(options) {
  const { lot, site, instantaneBrut } = options;
  if (!site || !lot) throw new ErreurSql('--site et --retour obligatoires');
  if (CONTROLE.test(lot) || lot.indexOf(TAG) >= 0) throw new ErreurSql('lot : caractère refusé');
  const T0 = await R.portMemoire(normaliserInstantane(instantaneBrut, site)).lireTables(site);
  const r = R.operationsDeRetour(T0, site, lot);
  if (!r.ops.length && !r.restent.length) throw new ErreurSql('aucune trace pour le lot « ' + lot + ' » sur ce site');
  if (!r.ops.length) throw new ErreurSql('aucune opération de retour possible : ' + r.restent.join(' ; '));
  const dejaRetour = T0.carburant_cout_revalorisations.filter((t) => t.site === site && t.lot === r.lotRetour).length;
  if (dejaRetour) throw new ErreurSql('le lot de retour « ' + r.lotRetour + ' » a déjà ' + dejaRetour + ' trace(s) dans l\'instantané : rien à générer (idempotence)');
  const tracesDuLot = T0.carburant_cout_revalorisations.filter((t) => t.site === site && t.lot === lot).length;
  let appels;
  try { appels = await enregistrer(T0, site, async (tx) => { for (const o of r.ops) { const x = await tx.appeler(o.nom, o.p); if (R.STATUTS_OK_EXPORT.indexOf(x.statut) < 0) throw new ErreurSql('statut_inattendu ' + x.statut); } }); } catch (e) { throw new ErreurSql('simulation refusée : ' + e.message); }
  const elements = appels.map((a, i) => {
    const p = a.p, args = {}; R.PARAMETRES[a.nom].forEach((k) => { args[k] = p[k] === undefined || p[k] === null ? 'null' : q(p[k]); });
    const e = { appel: a, args, libelle: 'retour ' + (i + 1) + ' : ' + a.nom, gardes: [], avant: [], verif: [] };
    if (a.nom === 'carburant_revaloriser_ligne') {
      e.gardes = gardeLigne(site, T0, p.ligne_id, e.libelle);
      e.verif.push(verifier('exists (select 1 from public.carburant_reception_visite_lignes where id = ' + q(p.ligne_id) + '::uuid and site = ' + q(site) + ' and cout_achat_par_litre is not distinct from ' + num(p.cout) + ' and prix_achat_source_id is not distinct from ' + (p.tarif_id ? q(p.tarif_id) + '::uuid' : 'null') + ')', 'ligne rétablie différente de la trace (' + p.ligne_id + ')'));
    } else if (a.nom === 'carburant_poser_tarif_lot') {
      e.gardes = gardeTarif(site, T0, p.carburant, p.date_effet, e.libelle);
      e.verif.push(verifier('(select prix_achat_par_litre from public.carburant_tarifs_achat where site = ' + q(site) + ' and carburant = ' + q(p.carburant) + ' and date_effet = ' + q(p.date_effet) + '::date order by created_at desc, id desc limit 1) is not distinct from ' + num(p.prix_achat), 'tarif rétabli différent de la trace'));
    } else {
      e.gardes = gardeStock(site, T0, p.stock_ligne_id, e.libelle);
      e.verif.push(verifier('exists (select 1 from public.carburant_stock_reference_lignes where id = ' + q(p.stock_ligne_id) + '::uuid and site = ' + q(site) + ' and cout_initial_par_litre is not distinct from ' + num(p.cout) + ')', 'point zéro rétabli différent de la trace'));
    }
    return e;
  });
  const attendues = elements.filter((e) => e.appel.statut === 'applique').length;
  const emp = R.empreinte(JSON.stringify(T0.carburant_cout_revalorisations.filter((t) => t.site === site && t.lot === lot).map((t) => t.id).sort()));
  const empI = R.empreinte(options.texteInstantane || JSON.stringify(instantaneBrut));
  const enTete = [
    '-- REVALORISATION DES COÛTS CARBURANT (lot D), MODE --sql --retour : SQL GÉNÉRÉ. Rien n\'a été exécuté par l\'outil (aucune connexion).',
    '-- site : ' + site + ' ; lot à défaire : ' + lot + ' ; lot de retour : ' + r.lotRetour + ' ; traces du lot : ' + tracesDuLot + ' ; appels : ' + elements.length + ' ; traces attendues : ' + attendues,
    '-- empreinte sha256 des traces du lot : ' + emp + ' ; empreinte sha256 de l\'instantané : ' + empI,
    '-- Rien n\'est supprimé : le retour rejoue la trace à l\'envers par les mêmes fonctions (lot « ' + r.lotRetour + ' », source retour).',
  ].concat(r.restent.map((x) => '-- RESTE (non défait par ce SQL) : ' + x));
  // Garde : les traces du lot existent toujours, en même nombre qu'à l'instantané (lot à défaire), et le lot de retour est absent.
  const ctrl = (apres) => controlesCommuns(site, [lot, r.lotRetour], elements, apres);
  const { sql } = assembler({ site, lots: [lot, r.lotRetour], elements, enTete, controles: ctrl,
    libelleMode: { idempotence: 'de retour déjà présente', lotControle: r.lotRetour, messageIdempotence: 'le lot de retour a déjà des traces : arrêt (idempotence)', tracesAttendues: 0, lotTrace: r.lotRetour, tracesApres: attendues } });
  const garde2 = '  -- GARDE 2 bis : les traces du lot à défaire sont toujours ' + tracesDuLot + ' (aucun autre geste depuis l\'instantané).\n  select count(*) into v_n from public.carburant_cout_revalorisations where site = ' + q(site) + ' and lot = ' + q(lot) + ';\n  if v_n <> ' + tracesDuLot + ' then ' + exc('revalorisation retour : les traces du lot ont changé depuis l\'instantané : rien n\'est écrit') + '; end if;\n';
  const sql2 = sql.replace('  -- GARDE 3 :', garde2 + '  -- GARDE 3 :');
  const plan = ['PLAN DE RETOUR (rien n\'est exécuté ; aucune connexion). site : ' + site + ' ; lot à défaire : ' + lot + ' ; lot de retour : ' + r.lotRetour + ' ; instantané : ' + empI]
    .concat(elements.map((e) => '  ' + e.libelle + ' : statut attendu ' + e.appel.statut)).concat(r.restent.map((x) => 'RESTE : ' + x)).concat([attendues + ' trace(s) attendue(s) ; un seul bloc begin ... commit.']).join('\n');
  return { sql: sql2, plan, attendues };
}

// ---------- ligne de commande (appelée par le main du script quand --sql est passé) ----------
const racine = path.resolve(path.join(__dirname, '..'));
function hors(chemin) { return !path.resolve(chemin).startsWith(racine + path.sep); }
async function mainSql(a, io) {
  const sortie = io || { log: (s) => console.log(s), err: (s) => console.error(s) };
  if (a.ecrire || a.empreinte || a.lignes) { sortie.err('--sql n\'écrit rien et n\'a pas de --ecrire, --empreinte ni --lignes'); return 2; }
  if (!a.instantane) { sortie.err('--instantane <json> obligatoire avec --sql'); return 2; }
  if (!hors(a.instantane)) { sortie.err('l\'instantané JSON doit rester HORS du dépôt'); return 2; }
  if (a.fichier && !hors(a.fichier)) { sortie.err('le fichier CSV doit rester HORS du dépôt'); return 2; }
  let texteInstantane, instantaneBrut, texteCsv;
  try { texteInstantane = fs.readFileSync(path.resolve(a.instantane), 'utf8'); instantaneBrut = JSON.parse(texteInstantane); } catch (e) { sortie.err('REFUS : instantané illisible ou JSON invalide'); return 1; }
  try { if (a.fichier) texteCsv = fs.readFileSync(path.resolve(a.fichier), 'utf8'); } catch (e) { sortie.err('REFUS : fichier CSV illisible'); return 1; }
  try {
    const r = a.retour ? await genererRetourLot({ lot: a.retour, site: a.site, instantaneBrut, texteInstantane })
      : await genererLot({ texteCsv, instantaneBrut, texteInstantane, site: a.site });
    if (a.essai) { sortie.log(r.plan); sortie.log('-- ESSAI : plan en clair seul, aucun SQL généré.'); } else { sortie.err(r.plan); sortie.log(r.sql); }
    return 0;
  } catch (e) {
    if (!(e instanceof ErreurSql) && !(e instanceof R.ErreurRevalorisation)) throw e;
    String(e.message).split('\n').forEach((m) => sortie.err('REFUS : ' + m)); sortie.err('Rien n\'est généré.'); return 1;
  }
}
module.exports = { ErreurSql, normaliserInstantane, preparerLot, genererLot, genererRetourLot, mainSql };
