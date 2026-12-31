#!/usr/bin/env node
'use strict';
// REPRISE-JAUGEAGES-CARBURANT : OUTIL D'OPÉRATEUR qui GÉNÈRE un SQL de reprise de jaugeages du matin carburant (ajouts de jours manquants, corrections de jours faux).
// Il n'a AUCUNE connexion à une base : il lit un CSV privé, vérifie, puis imprime un SQL (et un plan en clair). Guardian lit ce SQL, l'exécute sur Test, puis sur
// Production seulement sur GO écrit du gérant. Jamais lancé par la CI, jamais par l'application. Aucune migration, aucun droit, aucun moteur touché.
//
//   node outils/reprise-jaugeages-carburant.js --fichier <csv hors dépôt> --site <site_id> --motif <texte> --par <uuid employé> [options]
//        --essai             le PLAN EN CLAIR puis le SQL sur la sortie standard. Rien n'est exécuté (comme le mode par défaut).
//        (défaut)            le SQL seul sur la sortie standard, le plan sur la sortie d'erreur. Rediriger la sortie vers un fichier HORS dépôt.
//        --go-sur-cuve1      OBLIGATOIRE avec le format à cinq colonnes (go_l = total), FORMAT RETENU pour cette reprise (le gérant n'a besoin que du total) : pose le total en cuve 1 et 0 en cuve 2.
//                            Ce n'est PAS la répartition réelle : la mention « total gazole porté en cuve 1, répartition par cuve non connue » est écrite automatiquement dans la note du relevé
//                            (ou le motif de la version) ET dans la provenance. Le format à six colonnes (go_cuve1_l;go_cuve2_l) reste disponible.
//        --fuseau <nom>      fuseau de l'instant posé dans mesure_le (défaut America/Martinique, le repli du code).
//        --heure <HH:MM>     heure locale de l'instant posé dans mesure_le (défaut 00:00 : jaugeage d'ouverture, convention du moteur pour une origine « manager »).
//
// FORMATS DU CSV (séparateur « ; », première ligne = en-têtes, lignes « # » ignorées, virgule ou point décimal, date AAAA-MM-JJ) :
//   date;go_l;sp95_l;action;commentaire                      (avec --go-sur-cuve1)
//   date;go_cuve1_l;go_cuve2_l;sp95_l;action;commentaire     (recommandé : le gazole se jauge en deux cuves)
//   action = ajout (le jour n'a AUCUN relevé) ou correction (le jour a déjà un relevé : une NOUVELLE VERSION est posée, l'ancienne reste).
//   Une cellule vide = « pas de valeur » : en ajout, la colonne reste NULL ; en correction, la valeur actuelle est CONSERVÉE. Un zéro est une valeur.
//   commentaire : en ajout, il va dans la colonne commentaire du relevé ; en correction, il complète le motif de la version.
// Procédure complète : docs/deploiement/procedure-reprise-receptions-carburant.md (partie jaugeages). Exemple fictif : outils/exemple-reprise-jaugeages-fictif.csv.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ENTETES_5 = ['date', 'go_l', 'sp95_l', 'action', 'commentaire'];
const ENTETES_6 = ['date', 'go_cuve1_l', 'go_cuve2_l', 'sp95_l', 'action', 'commentaire'];
const CHAMPS = [['go_cuve1', 'stock_reel_go_cuve1'], ['go_cuve2', 'stock_reel_go_cuve2'], ['sp95', 'stock_reel_sp95']];
const ACTIONS = ['ajout', 'correction'];
const LITRES_MAX = 100000;
const FUSEAU_DEFAUT = 'America/Martinique';
const SITE_FORME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const UUID_FORME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const FUSEAU_FORME = /^[A-Za-z]+(\/[A-Za-z_+-]+){0,2}$/;
const HEURE_FORME = /^([01]\d|2[0-3]):[0-5]\d$/;
const CARACTERES_REFUSES = /[\u0000-\u001f\u007f]/;
const MARQUE_PROVENANCE = 'reprise-jaugeages-carburant';
// Écrite AUTOMATIQUEMENT (note du relevé ou motif de la version, ET provenance) pour chaque jour portant du gazole quand --go-sur-cuve1 est utilisé ; absente sinon.
const MENTION_GO_CUVE1 = 'total gazole porté en cuve 1, répartition par cuve non connue';

class ErreurReprise extends Error { constructor(code, detail) { super(code + (detail ? ' : ' + detail : '')); this.code = code; } }

const empreinte = (texte) => crypto.createHash('sha256').update(texte, 'utf8').digest('hex');
function dateValide(t) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return false;
  const d = new Date(t + 'T12:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === t;
}
// Rend null (cellule vide), un nombre (zéro compris), ou undefined (erreur déjà ajoutée).
function litres(v, colonne, n, erreurs) {
  const t = String(v == null ? '' : v).trim().replace(/[\s\u00a0\u202f]/g, '');
  if (t === '') return null;
  if (/^-/.test(t)) { erreurs.push('ligne ' + n + ' : ' + colonne + ' est négatif (un niveau de cuve n\'est jamais négatif)'); return undefined; }
  if (!/^\d+([.,]\d{1,3})?$/.test(t)) { erreurs.push('ligne ' + n + ' : ' + colonne + ' n\'est pas un nombre de litres (chiffres, virgule ou point, trois décimales au plus)'); return undefined; }
  const x = Number(t.replace(',', '.'));
  if (x > LITRES_MAX) { erreurs.push('ligne ' + n + ' : ' + colonne + ' dépasse ' + LITRES_MAX + ' L (erreur de saisie probable)'); return undefined; }
  return x;
}

// Rend { jours, erreurs, alertes, empreinte, nbLignes, format }. Une seule erreur refuse TOUT le fichier : aucune reprise partielle.
// options.goSurCuve1 : le format à cinq colonnes n'est accepté qu'avec cette déclaration explicite.
function lireCsv(texte, options) {
  const o = options || {};
  const maintenant = o.maintenant || new Date();
  const aujourdhui = maintenant.toISOString().slice(0, 10);
  const erreurs = [], alertes = [], jours = [];
  const brutes = String(texte).replace(/^\uFEFF/, '').split(/\r?\n/).map((l, i) => ({ l, n: i + 1 })).filter((x) => x.l.trim() !== '' && !x.l.trim().startsWith('#'));
  const sortie = { jours, erreurs, alertes, empreinte: empreinte(String(texte)), nbLignes: Math.max(0, brutes.length - 1), format: null };
  if (!brutes.length) { erreurs.push('fichier vide'); return sortie; }
  const entetes = brutes[0].l.split(';').map((c) => c.trim());
  const egal = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  if (egal(entetes, ENTETES_5)) sortie.format = 5; else if (egal(entetes, ENTETES_6)) sortie.format = 6;
  else { erreurs.push('en-têtes attendus : ' + ENTETES_6.join(';') + ' ou ' + ENTETES_5.join(';') + ' (reçus : ' + entetes.join(';') + ')'); return sortie; }
  if (sortie.format === 5 && !o.goSurCuve1) erreurs.push('format à cinq colonnes (go_l = total) : il faut déclarer --go-sur-cuve1 (le total est posé en cuve 1, 0 en cuve 2, ce n\'est pas la répartition réelle) ou passer au format à six colonnes');
  if (brutes.length === 1) { erreurs.push('aucune ligne de données'); return sortie; }
  const vus = {};
  brutes.slice(1).forEach(({ l, n }) => {
    if (CARACTERES_REFUSES.test(l)) { erreurs.push('ligne ' + n + ' : caractère de contrôle refusé'); return; }
    const c = l.split(';').map((x) => x.trim());
    if (c.length !== entetes.length) { erreurs.push('ligne ' + n + ' : ' + c.length + ' colonnes au lieu de ' + entetes.length + ' (CSV mal formé)'); return; }
    const r = {}; entetes.forEach((e, i) => { r[e] = c[i]; });
    const e0 = erreurs.length;
    if (!dateValide(r.date)) erreurs.push('ligne ' + n + ' : date invalide « ' + r.date + ' » (AAAA-MM-JJ, jour du calendrier)');
    else if (r.date > aujourdhui) erreurs.push('ligne ' + n + ' : date dans le futur');
    if (ACTIONS.indexOf(r.action) < 0) erreurs.push('ligne ' + n + ' : action « ' + r.action + ' » inconnue (ajout ou correction)');
    const v = {};
    if (sortie.format === 6) {
      v.go_cuve1 = litres(r.go_cuve1_l, 'go_cuve1_l', n, erreurs); v.go_cuve2 = litres(r.go_cuve2_l, 'go_cuve2_l', n, erreurs);
    } else {
      const go = litres(r.go_l, 'go_l', n, erreurs);
      v.go_cuve1 = go; v.go_cuve2 = (go === null || go === undefined) ? go : 0;
    }
    v.sp95 = litres(r.sp95_l, 'sp95_l', n, erreurs);
    const renseignes = ['go_cuve1', 'go_cuve2', 'sp95'].filter((k) => v[k] !== null && v[k] !== undefined);
    if (erreurs.length === e0 && !renseignes.length) erreurs.push('ligne ' + n + ' : aucune valeur de jaugeage (ligne vide)');
    if (erreurs.length === e0 && r.action === 'ajout' && (v.go_cuve1 == null) !== (v.go_cuve2 == null)) erreurs.push('ligne ' + n + ' : gazole incomplet en ajout (une seule cuve) : le stock de gazole exige les DEUX cuves, sinon le total reste vide dans toute la chaîne');
    if (vus[r.date]) erreurs.push('ligne ' + n + ' : la date ' + r.date + ' est déjà sur la ligne ' + vus[r.date] + ' (deux lignes pour un même jour)'); else if (r.date) vus[r.date] = n;
    if (erreurs.length === e0) {
      if (renseignes.some((k) => v[k] === 0 && !(sortie.format === 5 && k === 'go_cuve2'))) alertes.push('ligne ' + n + ' : une valeur à 0 est posée comme une VRAIE valeur (une cuve à zéro litre). Une cellule vide, elle, ne pose rien.');
      jours.push({ n, date: r.date, action: r.action, commentaire: r.commentaire, valeurs: { go_cuve1: v.go_cuve1, go_cuve2: v.go_cuve2, sp95: v.sp95 } });
    }
  });
  return sortie;
}

function validerParametres(p) {
  const erreurs = [];
  if (!p.site) erreurs.push('site obligatoire (--site) : aucune reprise sans site vérifié');
  else if (!SITE_FORME.test(p.site)) erreurs.push('site invalide « ' + p.site + ' » (minuscules, chiffres et tirets)');
  if (!p.motif || !String(p.motif).trim()) erreurs.push('motif obligatoire (--motif) : il est écrit dans la version de chaque correction');
  else if (CARACTERES_REFUSES.test(p.motif)) erreurs.push('motif : caractère de contrôle refusé');
  if (!p.par) erreurs.push('identifiant de l\'auteur obligatoire (--par, uuid)');
  else if (!UUID_FORME.test(String(p.par).toLowerCase())) erreurs.push('--par n\'est pas un uuid');
  if (p.parNom != null && CARACTERES_REFUSES.test(p.parNom)) erreurs.push('--par-nom : caractère de contrôle refusé');
  if (p.fuseau != null && !FUSEAU_FORME.test(p.fuseau)) erreurs.push('--fuseau invalide');
  if (p.heure != null && !HEURE_FORME.test(p.heure)) erreurs.push('--heure invalide (HH:MM)');
  return erreurs;
}

// ---------- SQL : helpers ----------
function q(s) { return '\'' + String(s).replace(/'/g, '\'\'') + '\''; }
function lit(v, colonne) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'object' && v.sql) return v.sql;
  if (typeof v === 'object') return q(JSON.stringify(v)) + '::jsonb';
  if (typeof v === 'number') return String(v);
  if (colonne === 'auteur' || colonne === 'saisi_par') return q(v) + '::uuid';
  if (colonne === 'date') return q(v) + '::date';
  return q(v);
}
const nombre = (v) => (v == null ? 'null' : String(v));
const ensembleDates = (reprise) => reprise.map((r) => q(r.date) + '::date').join(', ');
const bloc = (r) => r.date.replace(/-/g, '');
function mentionGo(p, valeurs) { return p.goSurCuve1 && valeurs.go_cuve1 != null ? MENTION_GO_CUVE1 : null; }
function provenance(p, valeurs) { const o = { reprise: MARQUE_PROVENANCE, motif: p.motif, par_nom: p.parNom || null }; const m = valeurs && mentionGo(p, valeurs); if (m) o.repartition_gazole = m; return o; }
const joindre = (...x) => x.filter(Boolean).join(' ; ');
function mesureLe(date, p) { return { sql: '(' + q(date + ' ' + (p.heure || '00:00')) + '::timestamp at time zone ' + q(p.fuseau || FUSEAU_DEFAUT) + ')' }; }

// ---------- ce que l'écran manager poserait : mêmes colonnes que NEXUS-Carburants-v1.html (enregistrerReleve) et nexus-carburant-moteur.js (prochaineVersionReleveCarburant) ----------
function construireReprise(jours, p) {
  return jours.map((j) => {
    const base = { site: p.site, date: j.date };
    if (j.action === 'ajout') {
      const snap = {
        stock_reel_go_cuve1: j.valeurs.go_cuve1, stock_reel_go_cuve2: j.valeurs.go_cuve2, stock_reel_sp95: j.valeurs.sp95, stock_reel_gnr: null,
        livraison_go: 0, livraison_sp95: 0, livraison_gnr: 0, mouvement_go: 0, mouvement_sp95: 0, mouvement_gnr: 0,
        motif_mouvement: null, commentaire: joindre(j.commentaire, mentionGo(p, j.valeurs)) || null,
      };
      const ml = mesureLe(j.date, p);
      return { action: 'ajout', date: j.date, n: j.n,
        version: Object.assign({}, base, { version_num: 1, type_version: 'saisie_initiale' }, snap, { motif_correction: null, diff_vs_precedent: { provenance: provenance(p, j.valeurs) }, auteur: p.par, origine: 'manager', mesure_le: ml }),
        releve: Object.assign({}, base, { version_num: 1 }, snap, { saisi_par: p.par, origine: 'manager', mesure_le: ml }) };
    }
    return { action: 'correction', date: j.date, n: j.n, valeurs: j.valeurs, motifCorrection: p.motif + (joindre(j.commentaire, mentionGo(p, j.valeurs)) ? ' : ' + joindre(j.commentaire, mentionGo(p, j.valeurs)) : ''), provenance: provenance(p, j.valeurs) };
  });
}

function sqlAjout(r, sql) {
  sql.push('-- ' + r.date + ' : AJOUT (saisie_initiale, version 1). La preuve de version d\'abord, puis la vue courante, comme l\'écran.');
  const cv = Object.keys(r.version), cr = Object.keys(r.releve);
  sql.push('insert into public.carburant_releve_versions (' + cv.join(', ') + ') values (' + cv.map((k) => lit(r.version[k], k)).join(', ') + ');');
  sql.push('insert into public.carburant_releves (' + cr.join(', ') + ') values (' + cr.map((k) => lit(r.releve[k], k)).join(', ') + ');');
  sql.push('');
}
// La correction est un bloc plpgsql : elle lit le relevé COURANT, calcule le diff, refuse si rien ne change, pose la NOUVELLE version, puis met la vue courante à jour.
// L'ancienne version n'est jamais touchée : ce SQL n'a ni UPDATE ni DELETE sur carburant_releve_versions.
function sqlCorrection(r, p, S, sql) {
  const v = r.valeurs, d = q(r.date) + '::date', B = bloc(r), ml = mesureLe(r.date, p).sql;
  sql.push('-- ' + r.date + ' : CORRECTION (correction_manager, version n+1). La version courante reste en base, intacte, avec son numéro.');
  sql.push('do $corr_' + B + '$');
  sql.push('declare p public.carburant_releves%rowtype; v_diff jsonb := \'{}\'::jsonb; v_nb int; v_conserve int;');
  sql.push('  n_go_cuve1 numeric; n_go_cuve2 numeric; n_sp95 numeric;');
  sql.push('begin');
  sql.push('  select * into p from public.carburant_releves where site = ' + S + ' and date = ' + d + ' for update;');
  sql.push('  if not found then raise exception \'reprise_jaugeages : aucun relevé le ' + r.date + ' : utiliser l\'\'action ajout\' using errcode = \'P0001\'; end if;');
  sql.push('  select count(*) into v_nb from public.carburant_releve_versions where site = ' + S + ' and date = ' + d + ';');
  sql.push('  if v_nb <> p.version_num then raise exception \'reprise_jaugeages : le relevé du ' + r.date + ' est en version %, mais % versions sont tracées : chaîne incohérente, rien n\'\'est écrit\', p.version_num, v_nb using errcode = \'P0001\'; end if;');
  CHAMPS.forEach(([cle, col]) => {
    sql.push('  n_' + cle + ' := coalesce(' + nombre(v[cle]) + '::numeric, p.' + col + ');');
    sql.push('  if n_' + cle + ' is distinct from p.' + col + ' then v_diff := v_diff || jsonb_build_object(\'' + col + '\', jsonb_build_object(\'avant\', p.' + col + ', \'apres\', n_' + cle + ')); end if;');
  });
  sql.push('  if v_diff = \'{}\'::jsonb then raise exception \'reprise_jaugeages : le relevé du ' + r.date + ' a déjà ces valeurs (aucune valeur modifiée, rien à enregistrer)\' using errcode = \'P0001\'; end if;');
  sql.push('  v_diff := v_diff || jsonb_build_object(\'provenance\', ' + q(JSON.stringify(r.provenance)) + '::jsonb);');
  sql.push('  insert into public.carburant_releve_versions (site, date, version_num, type_version, stock_reel_go_cuve1, stock_reel_go_cuve2, stock_reel_sp95, stock_reel_gnr, livraison_go, livraison_sp95, livraison_gnr, mouvement_go, mouvement_sp95, mouvement_gnr, motif_mouvement, commentaire, motif_correction, diff_vs_precedent, auteur, origine, mesure_le)');
  sql.push('    values (' + S + ', ' + d + ', p.version_num + 1, \'correction_manager\', n_go_cuve1, n_go_cuve2, n_sp95, p.stock_reel_gnr, p.livraison_go, p.livraison_sp95, p.livraison_gnr, p.mouvement_go, p.mouvement_sp95, p.mouvement_gnr, p.motif_mouvement, p.commentaire, ' + q(r.motifCorrection) + ', v_diff, ' + q(p.par) + '::uuid, \'manager\', coalesce(p.mesure_le, ' + ml + '));');
  sql.push('  update public.carburant_releves set stock_reel_go_cuve1 = n_go_cuve1, stock_reel_go_cuve2 = n_go_cuve2, stock_reel_sp95 = n_sp95, version_num = p.version_num + 1, saisi_par = ' + q(p.par) + '::uuid, origine = \'manager\', mesure_le = coalesce(p.mesure_le, ' + ml + ') where site = ' + S + ' and date = ' + d + ';');
  sql.push('  select count(*) into v_conserve from public.carburant_releve_versions where site = ' + S + ' and date = ' + d + ' and version_num = p.version_num and stock_reel_go_cuve1 is not distinct from p.stock_reel_go_cuve1 and stock_reel_go_cuve2 is not distinct from p.stock_reel_go_cuve2 and stock_reel_sp95 is not distinct from p.stock_reel_sp95;');
  sql.push('  if v_conserve <> 1 then raise exception \'reprise_jaugeages : la version d\'\'origine du ' + r.date + ' n\'\'est plus lisible à l\'\'identique : rien n\'\'est validé\' using errcode = \'P0001\'; end if;');
  sql.push('end $corr_' + B + '$;');
  sql.push('');
}

function controlesAvant(reprise, p) {
  const S = q(p.site), L = [];
  L.push('-- CONTRÔLES AVANT (lecture seule). Un ajout exige zéro ligne aux deux premières requêtes ; une correction exige une ligne et sa chaîne de versions complète.');
  L.push('select r.date, r.version_num, r.origine, r.stock_reel_go_cuve1, r.stock_reel_go_cuve2, r.stock_reel_sp95, r.mesure_le, r.controle_statut from public.carburant_releves r where r.site = ' + S + ' and r.date in (' + ensembleDates(reprise) + ') order by r.date;');
  L.push('select v.date, v.version_num, v.type_version, v.origine, v.auteur, v.cree_le from public.carburant_releve_versions v where v.site = ' + S + ' and v.date in (' + ensembleDates(reprise) + ') order by v.date, v.version_num;');
  L.push('-- Contrôles (écarts) DÉJÀ posés aux dates du fichier et au jour qui les suit : l\'outil n\'en écrit aucun et n\'en recalcule aucun (voir la procédure).');
  L.push('select c.date, c.carburant, c.version_num, c.qualite, c.ecart, c.reference_date, c.cree_le from public.carburant_controles c where c.site = ' + S + ' and (c.date in (' + ensembleDates(reprise) + ') or (c.date - 1) in (' + ensembleDates(reprise) + ')) order by c.date, c.carburant, c.version_num;');
  return L;
}

function genererSql(reprise, p, meta) {
  const S = q(p.site), N = reprise.length, aj = reprise.filter((r) => r.action === 'ajout'), co = reprise.filter((r) => r.action === 'correction');
  const sql = [];
  sql.push('-- REPRISE-JAUGEAGES-CARBURANT : SQL GÉNÉRÉ. Ne pas modifier à la main : regénérer avec l\'outil. Rien n\'a été exécuté par l\'outil.');
  sql.push('-- site : ' + p.site + ' ; jours : ' + N + ' (ajouts ' + aj.length + ', corrections ' + co.length + ') ; empreinte sha256 du CSV : ' + meta.empreinte);
  sql.push('-- auteur (uuid) : ' + p.par + (p.parNom ? ' ; nom affiché : ' + p.parNom.replace(/[\r\n]/g, ' ') : '') + ' ; motif : ' + String(p.motif).replace(/[\r\n]/g, ' '));
  sql.push('-- Tables : carburant_releves (vue courante) et carburant_releve_versions (preuve append-only). Origine « manager », comme l\'écran manager.');
  sql.push('-- Aucune ligne de carburant_controles n\'est écrite ici : voir la procédure, partie « effet sur les écarts déjà calculés ».');
  sql.push('-- Rôle : connexion directe propriétaire de la base (contourne le RLS). Ces tables n\'ont aucune garde de rôle ; la garde de site (zz_nexus_site_garde) accepte une écriture sans compte avec un site non nul.');
  sql.push('');
  controlesAvant(reprise, p).forEach((x) => sql.push(x));
  sql.push('');
  sql.push('begin;');
  sql.push('set local lock_timeout = \'3s\';');
  sql.push('');
  sql.push('-- GARDE : le site existe, l\'auteur existe, et chaque ajout vise un jour SANS relevé ni version.');
  sql.push('do $garde$');
  sql.push('declare v_n int;');
  sql.push('begin');
  sql.push('  if not exists (select 1 from public.sites where site_id = ' + S + ') then raise exception \'reprise_jaugeages : site inconnu\' using errcode = \'P0001\'; end if;');
  sql.push('  if not exists (select 1 from public.employees where id = ' + q(p.par) + '::uuid) then raise exception \'reprise_jaugeages : employé inconnu\' using errcode = \'P0001\'; end if;');
  if (aj.length) {
    sql.push('  select count(*) into v_n from public.carburant_releves where site = ' + S + ' and date in (' + ensembleDates(aj) + ');');
    sql.push('  if v_n <> 0 then raise exception \'reprise_jaugeages : % jour(s) ont déjà un relevé : utiliser l\'\'action correction\', v_n using errcode = \'P0001\'; end if;');
    sql.push('  select count(*) into v_n from public.carburant_releve_versions where site = ' + S + ' and date in (' + ensembleDates(aj) + ');');
    sql.push('  if v_n <> 0 then raise exception \'reprise_jaugeages : % version(s) existent déjà pour ces jours\', v_n using errcode = \'P0001\'; end if;');
  }
  sql.push('end $garde$;');
  sql.push('');
  aj.forEach((r) => sqlAjout(r, sql));
  co.forEach((r) => sqlCorrection(r, p, S, sql));
  sql.push('-- VÉRIFICATION DANS LA TRANSACTION : chaque jour du fichier a son relevé et une chaîne de versions complète (1..version_num) égale à la vue courante, sinon exception (rien n\'est validé).');
  sql.push('do $verif$');
  sql.push('declare v_n int; v_r int;');
  sql.push('begin');
  sql.push('  select count(*) into v_n from public.carburant_releves where site = ' + S + ' and date in (' + ensembleDates(reprise) + ');');
  sql.push('  if v_n <> ' + N + ' then raise exception \'reprise_jaugeages : % relevés au lieu de ' + N + '\', v_n using errcode = \'P0001\'; end if;');
  sql.push('  select count(*) into v_r from public.carburant_releves r where r.site = ' + S + ' and r.date in (' + ensembleDates(reprise) + ') and (select count(*) from public.carburant_releve_versions v where v.site = r.site and v.date = r.date) = r.version_num and exists (select 1 from public.carburant_releve_versions v where v.site = r.site and v.date = r.date and v.version_num = r.version_num and v.stock_reel_go_cuve1 is not distinct from r.stock_reel_go_cuve1 and v.stock_reel_go_cuve2 is not distinct from r.stock_reel_go_cuve2 and v.stock_reel_sp95 is not distinct from r.stock_reel_sp95);');
  sql.push('  if v_r <> ' + N + ' then raise exception \'reprise_jaugeages : % jours sur ' + N + ' ont une chaîne de versions complète et égale à la vue courante\', v_r using errcode = \'P0001\'; end if;');
  sql.push('end $verif$;');
  sql.push('');
  sql.push('commit;');
  sql.push('');
  sql.push('-- CONTRÔLES APRÈS (lecture seule). Attendu : ' + aj.length + ' jour(s) en version 1 saisie_initiale, ' + co.length + ' jour(s) avec une version de plus (correction_manager) ET leur ancienne version toujours présente.');
  sql.push('select r.date, r.version_num, r.origine, r.stock_reel_go_cuve1, r.stock_reel_go_cuve2, r.stock_reel_sp95, r.mesure_le, r.controle_statut from public.carburant_releves r where r.site = ' + S + ' and r.date in (' + ensembleDates(reprise) + ') order by r.date;');
  sql.push('select v.date, v.version_num, v.type_version, v.origine, v.auteur, v.motif_correction, v.diff_vs_precedent, v.stock_reel_go_cuve1, v.stock_reel_go_cuve2, v.stock_reel_sp95 from public.carburant_releve_versions v where v.site = ' + S + ' and v.date in (' + ensembleDates(reprise) + ') order by v.date, v.version_num;');
  sql.push('select c.date, c.carburant, c.version_num, c.qualite, c.ecart, c.reference_date, c.cree_le from public.carburant_controles c where c.site = ' + S + ' and (c.date in (' + ensembleDates(reprise) + ') or (c.date - 1) in (' + ensembleDates(reprise) + ')) order by c.date, c.carburant, c.version_num;');
  sql.push('-- Ces contrôles sont IDENTIQUES à ceux d\'avant : aucun n\'a été recalculé (voir la procédure).');
  return sql.join('\n') + '\n';
}

// ---------- plan en clair ----------
const fmtL = (x) => (x == null ? 'vide' : String(x).replace('.', ',') + ' L');
function planEnClair(reprise, p, meta) {
  const L = [];
  L.push('PLAN DE REPRISE DE JAUGEAGES (rien n\'est exécuté ; l\'outil n\'a aucune connexion)');
  L.push('site : ' + p.site + ' ; auteur : ' + (p.parNom || p.par) + ' ; motif : ' + p.motif);
  L.push('CSV : empreinte sha256 ' + meta.empreinte + ' ; ' + meta.nbLignes + ' lignes de données ; jours : ' + reprise.length);
  L.push('mesure_le posé : ' + (p.heure || '00:00') + ' heure locale, fuseau ' + (p.fuseau || FUSEAU_DEFAUT) + ' ; origine « manager » ; livraisons et mouvements à 0 en ajout ; GNR vide.');
  reprise.forEach((r) => {
    const v = r.action === 'ajout' ? { go_cuve1: r.releve.stock_reel_go_cuve1, go_cuve2: r.releve.stock_reel_go_cuve2, sp95: r.releve.stock_reel_sp95 } : r.valeurs;
    L.push('- ' + r.date + ' ; ' + r.action.toUpperCase() + ' ; GO cuve 1 ' + fmtL(v.go_cuve1) + ', cuve 2 ' + fmtL(v.go_cuve2) + ' ; SP95 ' + fmtL(v.sp95) + (r.action === 'correction' ? ' (une valeur « vide » CONSERVE la valeur actuelle)' : ''));
  });
  L.push('ajout : version 1 (saisie_initiale) puis relevé ; correction : version n+1 (correction_manager, motif, auteur, diff avant/après), l\'ancienne version reste intacte.');
  L.push('refus à l\'exécution : un ajout sur un jour qui a déjà un relevé, une correction sur un jour sans relevé, une correction qui ne change aucune valeur, une chaîne de versions incohérente, un site ou un auteur inconnu.');
  L.push('NON fait : aucun écart (carburant_controles) n\'est écrit ni recalculé ; la procédure dit comment les recalculer.');
  return L.join('\n');
}

// ---------- ligne de commande ----------
const OPTIONS = { '--fichier': 'fichier', '--site': 'site', '--motif': 'motif', '--par': 'par', '--par-nom': 'parNom', '--fuseau': 'fuseau', '--heure': 'heure' };
function lireArgs(argv) {
  const a = { essai: false, goSurCuve1: false };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--essai') a.essai = true; else if (k === '--go-sur-cuve1') a.goSurCuve1 = true;
    else if (OPTIONS[k]) { if (i + 1 >= argv.length) throw new ErreurReprise('argument', k + ' attend une valeur'); a[OPTIONS[k]] = argv[++i]; }
    else throw new ErreurReprise('argument', 'option inconnue ' + k);
  }
  return a;
}
function main(argv, io) {
  const sortie = io || { out: (s) => process.stdout.write(s + '\n'), err: (s) => process.stderr.write(s + '\n') };
  let a; try { a = lireArgs(argv); } catch (e) { sortie.err(e.message); return 2; }
  if (!a.fichier) { sortie.err('usage : --fichier <csv hors dépôt> --site <id> --motif <texte> --par <uuid> [--par-nom <nom>] [--essai] [--go-sur-cuve1] [--fuseau <nom>] [--heure HH:MM]'); return 2; }
  const racine = path.resolve(path.join(__dirname, '..'));
  const chemin = path.resolve(a.fichier);
  if (chemin.startsWith(racine + path.sep) && !path.basename(chemin).startsWith('exemple-')) { sortie.err('le fichier CSV doit rester HORS du dépôt'); return 2; }
  const params = { site: a.site, motif: a.motif, par: a.par, parNom: a.parNom, fuseau: a.fuseau, heure: a.heure, goSurCuve1: a.goSurCuve1 };
  const erreursP = validerParametres(params);
  let texte; try { texte = fs.readFileSync(chemin, 'utf8'); } catch (e) { erreursP.push('fichier illisible'); }
  const lu = texte != null ? lireCsv(texte, { maintenant: io && io.maintenant, goSurCuve1: a.goSurCuve1 }) : { jours: [], erreurs: [] };
  const erreurs = erreursP.concat(lu.erreurs);
  if (erreurs.length) { erreurs.forEach((e) => sortie.err('REFUS : ' + e)); sortie.err('Rien n\'est généré.'); return 1; }
  const reprise = construireReprise(lu.jours, params), meta = { empreinte: lu.empreinte, nbLignes: lu.nbLignes };
  const plan = planEnClair(reprise, params, meta);
  (lu.alertes || []).forEach((x) => sortie.err('ALERTE : ' + x));
  const sql = genererSql(reprise, params, meta);
  if (a.essai) { sortie.out(plan); sortie.out(''); sortie.out('-- ESSAI : rien n\'a été exécuté. SQL qui serait remis à Guardian :'); sortie.out(sql); }
  else { sortie.err(plan); sortie.out(sql); }
  return 0;
}

module.exports = { MENTION_GO_CUVE1, ENTETES_5, ENTETES_6, ErreurReprise, LITRES_MAX, MARQUE_PROVENANCE, empreinte, lireCsv, validerParametres, construireReprise, genererSql, planEnClair, controlesAvant, main };
if (require.main === module) process.exit(main(process.argv.slice(2)));
