// Parcours par rôle du banc de fumée — LECTURE SEULE (aucune écriture : on se connecte, on ouvre des pages).
// Réutilise connecter() de outils/recette-navigateur-test.js (aucune logique de connexion dupliquée) et les
// secrets existants de la recette : NEXUS_TEST_<ROLE>_PIN. Les noms sont en clair dans le workflow.
// Règle d'accès éprouvée : nexusRequireGestion (nexus-auth.js) — manager et gérant passent ; un employé est
// renvoyé vers NEXUS-App-v1.html?garde=gestion ; le créateur passe là où l'écran prévoit { createur: true }.
// Le rôle « gérant » (compte « Gérant Test », secret NEXUS_TEST_GERANT_PIN) est rejoué en lecture seule.
// Sans PIN : SAUTÉ, jamais vert. Le PIN n'est jamais imprimé.
'use strict';
const { connecter } = require('../recette-navigateur-test.js');
const { suivre, ligneVisite } = require('./suivi-requetes.js');
const colonnesSites = require('./colonnes-sites.js');

// Page dont la visite par chaque rôle est toujours décrite (lot BANC-GERANT-TEMPO-V1, guardian #409, 7392305972) : Gérant et Manager
// sur la même page dans le même run, pour les comparer. Toute visite qui laisse des requêtes en attente est décrite aussi.
const PAGE_SUIVIE = 'NEXUS-Tempo-v1.html';

const GESTION = ['NEXUS-Paye-v1.html', 'NEXUS-Dates-Courtes-v1.html', 'NEXUS-Journal-v1.html'];
const PAGES_COMMUNES = ['NEXUS-App-v1.html', 'NEXUS-Pointage-v1.html'];
const PAGE_REMPLACEMENT = 'NEXUS-Import-Remplacement-v1.html'; // réservée au gérant et au manager (nexusRequireGestion) ; lecture seule : jamais de clic sur « Remplacer »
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
  { cle: 'GERANT', libelle: 'Gérant Test (gérant)', attendues: [...PAGES_COMMUNES, ...GESTION, 'NEXUS-Import-v1.html'], toujours: [PAGE_REMPLACEMENT], interdites: [] },
  { cle: 'EMPLOYEE_A', libelle: 'Employé Test A (caissier)', attendues: PAGES_COMMUNES, interdites: [...GESTION, 'NEXUS-Cockpit-v2.html', PAGE_REMPLACEMENT] },
  { cle: 'EMPLOYEE_B', libelle: 'Employé Test B (pompiste)', attendues: PAGES_COMMUNES, interdites: [...GESTION, 'NEXUS-Cockpit-v2.html', PAGE_REMPLACEMENT] },
];

const NOMS = { MANAGER: 'Manager Test', CREATEUR: 'Créateur Test', EMPLOYEE_A: 'Employé Test A', EMPLOYEE_B: 'Employé Test B', GERANT: 'Gérant Test' };

// Jugement d'une page modifiée par la PR (guardian #409, 7298169483). Fonction pure : elle juge des observations, ce qui
// permet de l'éprouver sans navigateur (test_banc_fumee_statique_20261130.js).
function evaluerPageModifiee(o) {
  const r = [];
  for (const g of o.globauxManquants || []) r.push({ code: 'PAGE_MODIFIEE_GLOBAL_ABSENT', detail: g + ' absent après chargement' });
  for (const e of [...new Set(o.erreursJs || [])]) if (!(o.erreursTolerees || []).some(t => e.includes(String(t).replace(/^pageerror: /, '').replace(/ @ $/, '')))) r.push({ code: 'PAGE_MODIFIEE_ERREUR_JS', detail: e });
  for (const c of o.contenus || []) {
    if (!(c.taille > 0)) r.push({ code: 'PAGE_MODIFIEE_CONTENU_ABSENT', detail: c.selecteur + (c.taille < 0 || c.taille === undefined ? ' introuvable' : ' vide') + ' — ' + c.justification });
    if (c.absentPresent) r.push({ code: 'PAGE_MODIFIEE_CONTENU_ABSENT', detail: c.absent + ' encore présent (chargement non terminé) — ' + c.justification });
  }
  return r;
}

async function parcourir(browser, base, role, env, erreursTolerees, opts = {}) {
  const modifiees = [...new Set([...((role.cle === 'MANAGER' || role.cle === 'GERANT') ? (opts.pagesModifiees || []) : []), ...(role.toujours || [])])].filter(p => !role.attendues.includes(p));
  const contenu = opts.contenuAttendu || {};
  const nom = env['NEXUS_TEST_' + role.cle + '_NOM'] || NOMS[role.cle];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const erreurs = [];
  let courante = '(parcours)';
  const parPage = {};
  page.on('pageerror', e => { const m = String(e.message).split('\n')[0].slice(0, 160); erreurs.push(m); (parPage[courante] = parPage[courante] || []).push(m); });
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
  // Banc strict sur `sites` : colonne inconnue sur /rest/v1/sites = écart 42703, attribué à la page émettrice (ou à la page en cours).
  colonnesSites.brancher(page, ecarts, r => { try { return new URL(r.frame().url()).pathname.split('/').pop() || courante; } catch (_) { return courante; } });
  const infos = [], detailPages = [];
  // Diagnostic seul : observe chaque visite, ne change ni l'attente, ni le délai, ni les pages (voir suivi-requetes.js).
  const suiviReq = suivre(page);
  const visiter = async (p, o) => {
    suiviReq.commencer(p); let abandonnee = true;
    try { const rep = await page.goto(new URL(p, base).href, o); abandonnee = false; return rep; }
    finally { suiviReq.terminer(abandonnee); }
  };
  try {
    await connecter(page, base, nom, env['NEXUS_TEST_' + role.cle + '_PIN']);
    for (const p of role.attendues) {
      await visiter(p, { waitUntil: 'networkidle' });
      if (GARDE.test(page.url()) || /NEXUS-Login/i.test(page.url())) ecarts.push({ page: p, code: 'ROLE_ACCES_REFUSE', detail: role.libelle + ' renvoyé vers ' + new URL(page.url()).pathname + new URL(page.url()).search });
    }
    // Pages modifiées par la PR (règle générale du banc, guardian #409 7298169483) : chargement, erreurs JS, globaux Nexus*, contenu attendu.
    for (const p of modifiees) {
      courante = p; const ec0 = ecarts.length;
      await visiter(p, { waitUntil: 'networkidle' });
      if (GARDE.test(page.url()) || /NEXUS-Login/i.test(page.url())) { ecarts.push({ page: p, code: 'ROLE_ACCES_REFUSE', detail: role.libelle + ' renvoyé vers ' + new URL(page.url()).pathname + new URL(page.url()).search }); detailPages.push(p + ' : renvoyée'); courante = '(parcours)'; continue; }
      const att = opts.globaux ? opts.globaux(p) : [];
      const manquants = att.length ? await page.evaluate(n => n.filter(g => typeof window[g] === 'undefined'), att).catch(() => att) : [];
      const contenus = [];
      for (const c of (contenu[p] || [])) {
        const n = await page.evaluate(sel => { const e = document.querySelector(sel); return e ? e.querySelectorAll('*').length + (e.textContent || '').trim().length : -1; }, c.selecteur).catch(() => -1);
        const absent = c.absent ? await page.evaluate(sel => !!document.querySelector(sel), c.absent).catch(() => false) : false;
        contenus.push({ selecteur: c.selecteur, absent: c.absent, justification: c.justification, taille: n, absentPresent: absent });
      }
      for (const c of evaluerPageModifiee({ globauxManquants: manquants, erreursJs: parPage[p] || [], erreursTolerees, contenus })) ecarts.push({ page: p, code: c.code, detail: role.libelle + ' : ' + c.detail });
      detailPages.push(p + ' : ' + (ecarts.length > ec0 ? 'ROUGE (' + (ecarts.length - ec0) + ')' : 'OK (' + att.length + ' globaux, ' + (contenu[p] || []).length + ' contenus)'));
      courante = '(parcours)';
    }
    const communes = new Set([...PAGES_COMMUNES, 'NEXUS-Login-v1.html']);
    const nomsBase = traces.filter(t => communes.has(t.frame) || !t.frame).map(t => t.nom);
    for (const p of role.interdites) {
      const rep = await visiter(p, { waitUntil: 'networkidle' });
      const html = rep ? await rep.text().catch(() => '') : '';
      const titreCible = ((html.match(/<title>([^<]*)<\/title>/i) || [])[1] || '').trim();
      const u = new URL(page.url());
      const obs = await page.evaluate(() => ({ titre: document.title.trim(), bannierePresente: !!document.getElementById('nexus-message-garde')})).catch(() => ({}));
      const r = evaluerRenvoi({ urlFinale: page.url(), cheminFinal: u.pathname, cible: p, titreCible, titre: obs.titre, bannierePresente: obs.bannierePresente, nomsBase, nomsPage: traces.filter(t => t.frame === p).map(t => t.nom) });
      if (r.etat === 'PRISE_DE_POSTE_REQUISE') infos.push(role.libelle + ' / ' + p + ' : prise de poste requise (renvoi par nexusRequireAuth) — ni vert ni rouge pour les droits');
      for (const c of r.codes) ecarts.push({ page: p, code: c, detail: role.libelle + ' (URL finale ' + u.pathname + u.search + ')' + (c === 'ROLE_REQUETE_AVANT_RENVOI' ? ' ; requêtes propres : ' + r.propres.join(', ') : '') });
    }
    for (const e of [...new Set(erreurs)]) if (!erreursTolerees.some(t => e.includes(String(t).replace(/^pageerror: /, '').replace(/ @ $/, '')))) ecarts.push({ page: '(parcours)', code: 'ROLE_ERREUR_JS', detail: role.libelle + ' : ' + e });
  } catch (e) {
    const fin = (await page.locator('body').innerText().catch(() => '') || '').split('\n').map(l => l.trim()).filter(Boolean).slice(9, 30).join(' / ').slice(0, 500);
    // Une requête vers la fonction connexion qui n'obtient aucune réponse (ECHEC, typiquement CORS : origine hors ORIGINES_AUTORISEES)
    // n'est pas un identifiant inconnu ni un PIN périmé : on la classe à part pour ne pas chercher au mauvais endroit.
    const sansReponse = reseau.some(l => /^ECHEC .*\/functions\/v1\/connexion/.test(l));
    ecarts.push({ page: '(connexion)', code: sansReponse ? 'ROLE_CONNEXION_RESEAU' : 'ROLE_CONNEXION', detail: role.libelle + ' : ' + String(e.message).split('\n').map(l => l.trim()).filter(Boolean).join(' ').slice(0, 330) + ' | Suite de l\'écran : ' + fin + ' | Réseau en échec : ' + ([...new Set(reseau)].slice(0, 8).join(' ; ') || 'aucun') });
  } finally { await ctx.close(); }
  const diagnostic = [];
  for (const v of suiviReq.visites) if (v.resume && (v.page === PAGE_SUIVIE || v.resume.enAttente > 0 || v.resume.abandonnee)) diagnostic.push(...ligneVisite(role.libelle, v.resume));
  return { ecarts, infos, detailPages, diagnostic, nbModifiees: modifiees.length };
}

// Retourne { lignes, ecarts }. `base` est une URL d'aperçu Test (la connexion exige la base Test) ;
// sans elle, ou sans PIN, le rôle est SAUTÉ.
async function jouer(browser, base, env, erreursTolerees = [], opts = {}) {
  const lignes = [], ecarts = [];
  const sonde = base ? await sonderOrigine(base) : null;
  for (const role of ROLES) {
    if (sonde && sonde.etat === 'ORIGINE_NON_AUTORISEE') { lignes.push('parcours ' + role.libelle + ' : SAUTÉ — NON EXÉCUTÉ : origine non autorisée (OPTIONS sur connexion = 403 pour l\'origine de l\'aperçu) ; ce contrôle n\'est pas vert, il n\'a pas eu lieu'); continue; }
    if (!base) { lignes.push('parcours ' + role.libelle + ' : SAUTÉ — pas d\'aperçu Test (--base) ; ce contrôle n\'est pas vert, il n\'a pas eu lieu'); continue; }
    if (!env['NEXUS_TEST_' + role.cle + '_PIN']) { lignes.push('parcours ' + role.libelle + ' : SAUTÉ — secret NEXUS_TEST_' + role.cle + '_PIN absent ; ce contrôle n\'est pas vert, il n\'a pas eu lieu'); continue; }
    const { ecarts: e, infos, detailPages, diagnostic, nbModifiees } = await parcourir(browser, base, role, env, erreursTolerees, opts);
    for (const d of detailPages) lignes.push('  page modifiée ' + d);
    ecarts.push(...e);
    for (const i of infos) lignes.push('info ' + i);
    for (const d of diagnostic) lignes.push(d);
    lignes.push('parcours ' + role.libelle + ' : ' + (e.length ? e.length + ' écart(s)' : 'OK (' + (role.attendues.length + nbModifiees) + ' pages attendues dont ' + nbModifiees + ' modifiées par la PR, ' + role.interdites.length + ' interdites)'));
  }
  return { lignes, ecarts };
}
module.exports = { jouer, ROLES, evaluerRenvoi, evaluerSonde, evaluerPageModifiee };
