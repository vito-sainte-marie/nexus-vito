'use strict';
// TEST DE RÔLES de la lecture de la marge carburant : SCRIPT DE LECTURE SEULE, à exécuter par Guardian sur la base de TEST (jamais la Production).
// Procédure et résultat attendu : docs/conception/marge-carburant-test-de-roles-procedure.md
//
// Ce script ne contient AUCUNE valeur réelle : l'adresse de la base, la clé publique et les comptes viennent de variables d'environnement.
// Il n'écrit rien : uniquement des SELECT, avec la SESSION de chaque compte (jamais une clé de service).
//
//   NEXUS_TEST_URL, NEXUS_TEST_ANON_KEY          adresse et clé publique du projet de TEST
//   NEXUS_TEST_SITE_A, NEXUS_TEST_SITE_B         identifiants de deux sites de Test (A : le site des comptes gérant, manager, employé ; B : un autre site)
//   NEXUS_TEST_<ROLE>_EMAIL / _PASSWORD          ROLE parmi GERANT, MANAGER, EMPLOYE, AUTRESITE (un compte de B, gérant ou manager)
//   usage : node docs/conception/marge-carburant-test-de-roles-lecture.js
//
// Sortie : un tableau « table, rôle, lignes lues du site A, lignes lues du site B, attendu, verdict ». Code de sortie 0 si tout est conforme, 1 sinon.
const TABLES = [
  // [table, colonne de site, lisible par gérant et manager ?, lisible par l'employé ?]
  ['carburant_cout_revalorisations', 'site', true, false],   // trace du lot D : politique lecture_manager_gerant_meme_site
  ['carburant_tarifs_achat', 'site', true, null],            // null : attendu à fixer par Guardian d'après les politiques déployées (non relues ici)
  ['carburant_reception_visites', 'site', true, null],
  ['carburant_stock_references', 'site', true, null],
  ['station_config', 'site', true, null],
  ['audits_caisse', 'site', true, null],
];
const ROLES = ['GERANT', 'MANAGER', 'EMPLOYE', 'AUTRESITE', 'ANONYME'];

async function compter(client, table, colSite, site) {
  const r = await client.from(table).select('*', { count: 'exact', head: true }).eq(colSite, site);
  return r.error ? { erreur: r.error.message } : { n: r.count };
}

async function main() {
  const { createClient } = require('@supabase/supabase-js');
  const env = process.env;
  for (const k of ['NEXUS_TEST_URL', 'NEXUS_TEST_ANON_KEY', 'NEXUS_TEST_SITE_A', 'NEXUS_TEST_SITE_B']) if (!env[k]) { console.error('variable manquante : ' + k); return 2; }
  if (/prod/i.test(env.NEXUS_TEST_URL)) { console.error('refus : l\'adresse ressemble à la Production'); return 2; }
  let echec = 0;
  const lignes = [];
  for (const role of ROLES) {
    const client = createClient(env.NEXUS_TEST_URL, env.NEXUS_TEST_ANON_KEY, { auth: { persistSession: false } });
    if (role !== 'ANONYME') {
      const e = env['NEXUS_TEST_' + role + '_EMAIL'], p = env['NEXUS_TEST_' + role + '_PASSWORD'];
      if (!e || !p) { lignes.push([role, 'compte absent (variables non fournies)', '', '', '', 'NON TESTÉ']); echec++; continue; }
      const s = await client.auth.signInWithPassword({ email: e, password: p });
      if (s.error) { lignes.push([role, 'connexion refusée : ' + s.error.message, '', '', '', 'NON TESTÉ']); echec++; continue; }
    }
    for (const [table, col, manager, employe] of TABLES) {
      const a = await compter(client, table, col, env.NEXUS_TEST_SITE_A), b = await compter(client, table, col, env.NEXUS_TEST_SITE_B);
      // attendu sur la table de la trace : gérant et manager du site A voient au moins une ligne de A et AUCUNE de B ; employé, autre site (pour A) et anonyme : aucune ligne de A, aucune de B
      let attendu = 'à juger', verdict = 'à juger';
      if (table === 'carburant_cout_revalorisations') {
        const autorise = role === 'GERANT' || role === 'MANAGER';
        attendu = autorise ? 'A : au moins 1 ; B : 0' : (role === 'AUTRESITE' ? 'A : 0 ; B : au moins 0 (son propre site)' : 'A : 0 ; B : 0 (ou erreur de droit)');
        const nA = a.n || 0, nB = b.n || 0;
        verdict = autorise ? (nA >= 1 && nB === 0 ? 'conforme' : 'NON CONFORME')
          : role === 'AUTRESITE' ? (nA === 0 ? 'conforme' : 'NON CONFORME')
          : (nA === 0 && nB === 0 ? 'conforme' : 'NON CONFORME');
        if (verdict === 'NON CONFORME') echec++;
      }
      lignes.push([table, role, a.erreur ? 'erreur : ' + a.erreur : String(a.n), b.erreur ? 'erreur : ' + b.erreur : String(b.n), attendu, verdict]);
    }
  }
  console.log(['table/rôle', 'rôle/détail', 'lignes site A', 'lignes site B', 'attendu', 'verdict'].join('\t'));
  lignes.forEach((l) => console.log(l.join('\t')));
  return echec ? 1 : 0;
}
if (require.main === module) main().then((c) => process.exit(c), (e) => { console.error(e.message); process.exit(2); });
module.exports = { TABLES, ROLES };
