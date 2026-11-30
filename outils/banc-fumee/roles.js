// Parcours par rôle du banc de fumée — LECTURE SEULE (aucune écriture : on se connecte, on ouvre des pages).
// Réutilise connecter() de outils/recette-navigateur-test.js (aucune logique de connexion dupliquée) et les
// secrets existants de la recette : NEXUS_TEST_<ROLE>_PIN. Les noms sont en clair dans le workflow.
// Règle d'accès éprouvée : nexusRequireGestion (nexus-auth.js) — manager et gérant passent ; un employé est
// renvoyé vers NEXUS-App-v1.html?garde=gestion ; le créateur passe là où l'écran prévoit { createur: true }.
// Test n'a pas de compte gérant distinct : le rôle « gérant » n'est pas rejoué (on n'en crée pas).
// Sans PIN : SAUTÉ, jamais vert. Le PIN n'est jamais imprimé.
'use strict';
const { connecter } = require('../recette-navigateur-test.js');

const GESTION = ['NEXUS-Paye-v1.html', 'NEXUS-Dates-Courtes-v1.html', 'NEXUS-Journal-v1.html'];
const PAGES_COMMUNES = ['NEXUS-App-v1.html', 'NEXUS-Pointage-v1.html'];
const GARDE = /garde=gestion/;

const ROLES = [
  { cle: 'MANAGER', libelle: 'Manager Test (manager)', attendues: [...PAGES_COMMUNES, ...GESTION, 'NEXUS-Cockpit-v2.html'], interdites: [] },
  { cle: 'CREATEUR', libelle: 'Créateur Test (créateur)', attendues: [...PAGES_COMMUNES, 'NEXUS-Cockpit-v2.html'], interdites: [] },
  { cle: 'EMPLOYEE_A', libelle: 'Employé Test A (caissier)', attendues: PAGES_COMMUNES, interdites: [...GESTION, 'NEXUS-Cockpit-v2.html'] },
  { cle: 'EMPLOYEE_B', libelle: 'Employé Test B (pompiste)', attendues: PAGES_COMMUNES, interdites: [...GESTION, 'NEXUS-Cockpit-v2.html'] },
];

const NOMS = { MANAGER: 'Manager Test', CREATEUR: 'Créateur Test', EMPLOYEE_A: 'Employé Test A', EMPLOYEE_B: 'Employé Test B' };

async function parcourir(browser, base, role, env, erreursTolerees) {
  const nom = env['NEXUS_TEST_' + role.cle + '_NOM'] || NOMS[role.cle];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const erreurs = [];
  page.on('pageerror', e => erreurs.push(String(e.message).split('\n')[0].slice(0, 160)));
  const ecarts = [];
  // Diagnostic de connexion : réponses en échec (hôte + chemin + statut, jamais la requête ni la réponse).
  const reseau = [];
  page.on('response', r => { if (r.status() >= 400) { const u = new URL(r.url()); reseau.push(r.status() + ' ' + u.host + u.pathname); } });
  page.on('requestfailed', r => { const u = new URL(r.url()); reseau.push('ECHEC ' + u.host + u.pathname); });
  try {
    await connecter(page, base, nom, env['NEXUS_TEST_' + role.cle + '_PIN']);
    for (const p of role.attendues) {
      await page.goto(new URL(p, base).href, { waitUntil: 'networkidle' });
      if (GARDE.test(page.url()) || /NEXUS-Login/i.test(page.url())) ecarts.push({ page: p, code: 'ROLE_ACCES_REFUSE', detail: role.libelle + ' renvoyé vers ' + new URL(page.url()).pathname + new URL(page.url()).search });
    }
    for (const p of role.interdites) {
      await page.goto(new URL(p, base).href, { waitUntil: 'networkidle' });
      if (!GARDE.test(page.url())) ecarts.push({ page: p, code: 'ROLE_ACCES_OUVERT', detail: role.libelle + ' n\'est pas renvoyé par la garde (URL ' + new URL(page.url()).pathname + ')' });
    }
    for (const e of [...new Set(erreurs)]) if (!erreursTolerees.some(t => e.includes(t))) ecarts.push({ page: '(parcours)', code: 'ROLE_ERREUR_JS', detail: role.libelle + ' : ' + e });
  } catch (e) {
    const fin = (await page.locator('body').innerText().catch(() => '') || '').split('\n').map(l => l.trim()).filter(Boolean).slice(9, 30).join(' / ').slice(0, 500);
    // Une requête vers la fonction connexion qui n'obtient aucune réponse (ECHEC, typiquement CORS : origine hors ORIGINES_AUTORISEES)
    // n'est pas un identifiant inconnu ni un PIN périmé : on la classe à part pour ne pas chercher au mauvais endroit.
    const sansReponse = reseau.some(l => /^ECHEC .*\/functions\/v1\/connexion/.test(l));
    ecarts.push({ page: '(connexion)', code: sansReponse ? 'ROLE_CONNEXION_RESEAU' : 'ROLE_CONNEXION', detail: role.libelle + ' : ' + String(e.message).split('\n').map(l => l.trim()).filter(Boolean).join(' ').slice(0, 330) + ' | Suite de l\'écran : ' + fin + ' | Réseau en échec : ' + ([...new Set(reseau)].slice(0, 8).join(' ; ') || 'aucun') });
  } finally { await ctx.close(); }
  return ecarts;
}

// Retourne { lignes, ecarts }. `base` est une URL d'aperçu Test (la connexion exige la base Test) ;
// sans elle, ou sans PIN, le rôle est SAUTÉ.
async function jouer(browser, base, env, erreursTolerees = []) {
  const lignes = [], ecarts = [];
  for (const role of ROLES) {
    if (!base) { lignes.push('parcours ' + role.libelle + ' : SAUTÉ — pas d\'aperçu Test (--base) ; ce contrôle n\'est pas vert, il n\'a pas eu lieu'); continue; }
    if (!env['NEXUS_TEST_' + role.cle + '_PIN']) { lignes.push('parcours ' + role.libelle + ' : SAUTÉ — secret NEXUS_TEST_' + role.cle + '_PIN absent ; ce contrôle n\'est pas vert, il n\'a pas eu lieu'); continue; }
    const e = await parcourir(browser, base, role, env, erreursTolerees);
    ecarts.push(...e);
    lignes.push('parcours ' + role.libelle + ' : ' + (e.length ? e.length + ' écart(s)' : 'OK (' + role.attendues.length + ' pages attendues, ' + role.interdites.length + ' interdites)'));
  }
  return { lignes, ecarts };
}
module.exports = { jouer, ROLES };
