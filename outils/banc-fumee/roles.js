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

// Critère de renvoi d'une page interdite (guardian, #409, 7295816744). Fonction pure : elle juge des observations,
// ce qui permet de l'éprouver sans navigateur (test_banc_fumee_statique_20261130.js, dont le mutant « garde retirée sur Paye »).
// Le renvoi est reconnu si l'URL finale porte garde=gestion, OU si l'on est sur l'Accueil avec #nexus-message-garde
// (l'Accueil retire le paramètre par history.replaceState). Dans les deux cas : la page interdite ne doit plus être celle
// affichée (chemin, titre) et aucune requête Supabase qui lui est propre ne doit être partie avant le renvoi.
// Prise de poste : c'est nexusRequireAuth, pas un garde de rôle, qui renvoie. État « prise de poste requise » : ni vert ni rouge.
function evaluerRenvoi(o) {
  const codes = [];
  const chemin = String(o.cheminFinal || '').replace(/\.html$/i, ''), cible = String(o.cible || '').replace(/\.html$/i, '');
  if (/NEXUS-Prise-De-Poste/i.test(chemin)) return { etat: 'PRISE_DE_POSTE_REQUISE', codes };
  const renvoye = GARDE.test(String(o.urlFinale || '')) || (/NEXUS-App-v1$/i.test(chemin) && !!o.bannierePresente);
  if (!renvoye) codes.push('ROLE_ACCES_OUVERT');
  if (chemin.endsWith('/' + cible) || (o.titreCible && o.titre === o.titreCible) || o.contenuGestionPresent) codes.push('ROLE_CONTENU_GESTION_AFFICHE');
  const base = new Set(o.nomsBase || []);
  const propres = [...new Set(o.nomsPage || [])].filter(n => !base.has(n));
  if (propres.length) codes.push('ROLE_REQUETE_AVANT_RENVOI');
  return { etat: codes.length ? 'ROUGE' : 'RENVOYE', codes, propres };
}

// Sonde d'origine (guardian #409, 7296039854) : avant les parcours, un OPTIONS sur la fonction connexion avec l'origine
// de l'aperçu. 403 = origine hors ORIGINES_AUTORISEES : ce n'est pas un défaut de code, les parcours ne sont pas exécutés
// (VERT PARTIEL, jamais vert seul, jamais rouge pour des droits). Pure : elle juge un statut observé.
function evaluerSonde(statut) {
  if (statut === 403) return { etat: 'ORIGINE_NON_AUTORISEE' };
  if (statut >= 200 && statut < 300) return { etat: 'ORIGINE_AUTORISEE' };
  return { etat: 'SONDE_INCONCLUSIVE' }; // réponse inattendue ou aucune : on joue les parcours, l'échec éventuel sera classé ROLE_CONNEXION_RESEAU
}
async function sonderOrigine(base) {
  try {
    const cfg = await (await fetch(new URL('nexus-config.js', base).href)).text();
    const m = cfg.match(/https:\/\/[a-z0-9]+\.supabase\.co/);
    if (!m) return { etat: 'SONDE_INCONCLUSIVE' };
    const r = await fetch(m[0] + '/functions/v1/connexion', { method: 'OPTIONS', headers: { Origin: new URL(base).origin, 'Access-Control-Request-Method': 'POST' } });
    return evaluerSonde(r.status);
  } catch (_) { return { etat: 'SONDE_INCONCLUSIVE' }; }
}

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
  // Requêtes Supabase (noms de table ou de fonction seulement, jamais d'en-tête ni de corps), classées par page émettrice.
  const traces = [];
  page.on('request', r => {
    try {
      const u = new URL(r.url()); if (!/supabase\.co$/.test(u.host)) return;
      const m = u.pathname.match(/^\/(?:rest\/v1\/(?:rpc\/)?)([^/?]+)/); if (!m) return;
      let f = ''; try { f = new URL(r.frame().url()).pathname.split('/').pop(); } catch (_) {}
      traces.push({ frame: f, nom: m[1] });
    } catch (_) {}
  });
  const infos = [];
  try {
    await connecter(page, base, nom, env['NEXUS_TEST_' + role.cle + '_PIN']);
    for (const p of role.attendues) {
      await page.goto(new URL(p, base).href, { waitUntil: 'networkidle' });
      if (GARDE.test(page.url()) || /NEXUS-Login/i.test(page.url())) ecarts.push({ page: p, code: 'ROLE_ACCES_REFUSE', detail: role.libelle + ' renvoyé vers ' + new URL(page.url()).pathname + new URL(page.url()).search });
    }
    const communes = new Set([...PAGES_COMMUNES, 'NEXUS-Login-v1.html']);
    const nomsBase = traces.filter(t => communes.has(t.frame) || !t.frame).map(t => t.nom);
    for (const p of role.interdites) {
      const rep = await page.goto(new URL(p, base).href, { waitUntil: 'networkidle' });
      const html = rep ? await rep.text().catch(() => '') : '';
      const titreCible = ((html.match(/<title>([^<]*)<\/title>/i) || [])[1] || '').trim();
      const u = new URL(page.url());
      const obs = await page.evaluate(() => ({ titre: document.title.trim(), bannierePresente: !!document.getElementById('nexus-message-garde')})).catch(() => ({}));
      const r = evaluerRenvoi({ urlFinale: page.url(), cheminFinal: u.pathname, cible: p, titreCible, titre: obs.titre, bannierePresente: obs.bannierePresente, nomsBase, nomsPage: traces.filter(t => t.frame === p).map(t => t.nom) });
      if (r.etat === 'PRISE_DE_POSTE_REQUISE') infos.push(role.libelle + ' / ' + p + ' : prise de poste requise (renvoi par nexusRequireAuth) — ni vert ni rouge pour les droits');
      for (const c of r.codes) ecarts.push({ page: p, code: c, detail: role.libelle + ' (URL finale ' + u.pathname + u.search + ')' + (c === 'ROLE_REQUETE_AVANT_RENVOI' ? ' ; requêtes propres : ' + r.propres.join(', ') : '') });
    }
    for (const e of [...new Set(erreurs)]) if (!erreursTolerees.some(t => e.includes(t))) ecarts.push({ page: '(parcours)', code: 'ROLE_ERREUR_JS', detail: role.libelle + ' : ' + e });
  } catch (e) {
    const fin = (await page.locator('body').innerText().catch(() => '') || '').split('\n').map(l => l.trim()).filter(Boolean).slice(9, 30).join(' / ').slice(0, 500);
    // Une requête vers la fonction connexion qui n'obtient aucune réponse (ECHEC, typiquement CORS : origine hors ORIGINES_AUTORISEES)
    // n'est pas un identifiant inconnu ni un PIN périmé : on la classe à part pour ne pas chercher au mauvais endroit.
    const sansReponse = reseau.some(l => /^ECHEC .*\/functions\/v1\/connexion/.test(l));
    ecarts.push({ page: '(connexion)', code: sansReponse ? 'ROLE_CONNEXION_RESEAU' : 'ROLE_CONNEXION', detail: role.libelle + ' : ' + String(e.message).split('\n').map(l => l.trim()).filter(Boolean).join(' ').slice(0, 330) + ' | Suite de l\'écran : ' + fin + ' | Réseau en échec : ' + ([...new Set(reseau)].slice(0, 8).join(' ; ') || 'aucun') });
  } finally { await ctx.close(); }
  return { ecarts, infos };
}

// Retourne { lignes, ecarts }. `base` est une URL d'aperçu Test (la connexion exige la base Test) ;
// sans elle, ou sans PIN, le rôle est SAUTÉ.
async function jouer(browser, base, env, erreursTolerees = []) {
  const lignes = [], ecarts = [];
  const sonde = base ? await sonderOrigine(base) : null;
  for (const role of ROLES) {
    if (sonde && sonde.etat === 'ORIGINE_NON_AUTORISEE') { lignes.push('parcours ' + role.libelle + ' : SAUTÉ — NON EXÉCUTÉ : origine non autorisée (OPTIONS sur connexion = 403 pour l\'origine de l\'aperçu) ; ce contrôle n\'est pas vert, il n\'a pas eu lieu'); continue; }
    if (!base) { lignes.push('parcours ' + role.libelle + ' : SAUTÉ — pas d\'aperçu Test (--base) ; ce contrôle n\'est pas vert, il n\'a pas eu lieu'); continue; }
    if (!env['NEXUS_TEST_' + role.cle + '_PIN']) { lignes.push('parcours ' + role.libelle + ' : SAUTÉ — secret NEXUS_TEST_' + role.cle + '_PIN absent ; ce contrôle n\'est pas vert, il n\'a pas eu lieu'); continue; }
    const { ecarts: e, infos } = await parcourir(browser, base, role, env, erreursTolerees);
    ecarts.push(...e);
    for (const i of infos) lignes.push('info ' + i);
    lignes.push('parcours ' + role.libelle + ' : ' + (e.length ? e.length + ' écart(s)' : 'OK (' + role.attendues.length + ' pages attendues, ' + role.interdites.length + ' interdites)'));
  }
  return { lignes, ecarts };
}
module.exports = { jouer, ROLES, evaluerRenvoi, evaluerSonde };
