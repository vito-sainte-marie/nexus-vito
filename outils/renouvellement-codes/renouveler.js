// Renouvellement des codes des 5 comptes de Test — TEST UNIQUEMENT. Lancé par
// .github/workflows/renouvellement-codes-test.yml (étiquette posée sur la PR #456), jamais en local ni en Production.
// Règles : un seul appel par étape, AUCUNE reprise ; premier refus = arrêt ; aucun code dans un journal, un
// fichier ou un artefact (le code temporaire est masqué par ::add-mask:: AVANT toute autre sortie) ; l'état de
// chaque compte est lu (lister_equipe, lecture seule) avant d'agir, et un compte verrouillé n'est pas touché.
// Ordre : Employé A, Employé B, Gérant Test (reset par le Créateur), Manager (auto-changement), Créateur EN DERNIER.
// Le Gérant Test naît sans code (état code_temporaire_requis) : il n'a donc pas de PIN actuel (NEXUS_TEST_GERANT_PIN
// n'existe qu'après le premier renouvellement). Le code temporaire posé par le Créateur n'est jamais affiché.
'use strict';
const TEST_URL = 'https://udljdqxerrbbbajxubfn.supabase.co';
const NOMS = { MANAGER: 'Manager Test', CREATEUR: 'Créateur Test', EMPLOYEE_A: 'Employé Test A', EMPLOYEE_B: 'Employé Test B', GERANT: 'Gérant Test' };
const ORIGINE_FIXE = 'https://nexus-test-ddf.pages.dev';
const env = process.env;
// Récapitulatif final, compte par compte, imprimé sur TOUTE sortie (réussite ou arrêt) : seul « renouvelé » autorise à recopier.
const etat = { MANAGER: 'inchangé', CREATEUR: 'inchangé', EMPLOYEE_A: 'inchangé', EMPLOYEE_B: 'inchangé', GERANT: 'inchangé' };
const recap = () => { console.log('RÉCAPITULATIF (recopiez dans les secrets définitifs UNIQUEMENT les comptes « renouvelé ») :'); for (const k of Object.keys(NOMS)) console.log('  ' + NOMS[k] + ' : ' + etat[k]); };
const masquer = v => { if (v) console.log('::add-mask::' + v); };
const arret = msg => { console.log('::error::' + msg); recap(); process.exit(1); };

function faible(n) {
  if (/^(\d)\1{5}$/.test(n)) return true;
  const d = n.split('').map(Number);
  return d.every((x, i) => i === 0 || x === d[i - 1] + 1) || d.every((x, i) => i === 0 || x === d[i - 1] - 1);
}

async function appeler(origine, corps, jwt) {
  const h = { 'Content-Type': 'application/json', Origin: origine };
  if (jwt) h.Authorization = 'Bearer ' + jwt;
  let r;
  try { r = await fetch(TEST_URL + '/functions/v1/connexion', { method: 'POST', headers: h, body: JSON.stringify(corps) }); }
  catch (e) { return { statut: 0, json: null }; }
  let json = null; try { json = await r.json(); } catch (_) { /* corps illisible : jamais affiché */ }
  return { statut: r.status, json };
}

(async () => {
  const origine = ORIGINE_FIXE; // en dur : aucune saisie
  // Preuve fail-closed : l'origine sert bien Test et jamais Production.
  const cfg = await (await fetch(origine + '/nexus-config.js')).text().catch(() => '');
  if (!cfg.includes('environnement: "test"') || !cfg.includes(TEST_URL) || (cfg.match(/[a-z0-9]+\.supabase\.co/g) || []).some(h => h !== 'udljdqxerrbbbajxubfn.supabase.co')) arret('REFUS : ' + origine + ' ne prouve pas Test exclusivement (environnement, projet Supabase).');
  console.log('Preuve OK : environnement=test, projet Supabase Test.');

  const nouveaux = {}, actuels = {};
  for (const k of Object.keys(NOMS)) {
    nouveaux[k] = env['NOUVEAU_' + k] || ''; actuels[k] = env['PIN_' + k] || '';
    masquer(nouveaux[k]); masquer(actuels[k]);
  }
  // Chaque compte est indépendant : NOUVEAU_<k> absent = « inchangé, ignoré » (aucun appel, aucun échec).
  // NOUVEAU_<k> présent mais invalide (ni 6 chiffres, faible, identique à l'actuel) = arrêt avant tout appel.
  const ignores = new Set(Object.keys(NOMS).filter(k => !nouveaux[k]));
  for (const k of ignores) etat[k] = 'inchangé, ignoré (secret NEXUS_TEST_' + k + '_PIN_NOUVEAU absent)';
  for (const k of Object.keys(NOMS)) {
    if (ignores.has(k)) continue;
    const n = nouveaux[k];
    if (!/^\d{6}$/.test(n)) arret('Secret NEXUS_TEST_' + k + '_PIN_NOUVEAU différent de 6 chiffres. Rien n\'a été appelé.');
    if (faible(n)) arret('Secret NEXUS_TEST_' + k + '_PIN_NOUVEAU trop faible (chiffres identiques ou suite). Rien n\'a été appelé.');
    if (n === actuels[k]) arret('Secret NEXUS_TEST_' + k + '_PIN_NOUVEAU identique au code actuel. Rien n\'a été appelé.');
  }
  const presents = Object.keys(NOMS).filter(k => !ignores.has(k));
  if (presents.length === 0) { console.log('Aucun NOUVEAU présent : rien à renouveler, aucun appel.'); recap(); return; }
  if (new Set(presents.map(k => nouveaux[k])).size !== presents.length) console.log('::warning::Deux comptes reçoivent le même nouveau code ; préférez cinq codes distincts.');

  // 1. Session du Créateur (auteur des réinitialisations). Un refus arrête tout.
  const cr = await appeler(origine, { prenom: NOMS.CREATEUR, code: actuels.CREATEUR });
  if (cr.statut !== 200 || !cr.json?.session?.access_token) arret('Connexion du Créateur refusée (HTTP ' + cr.statut + '). Arrêt, aucun compte modifié.');
  const jwtCreateur = cr.json.session.access_token; masquer(jwtCreateur);

  // 2. État en lecture seule : les employés et le Gérant Test doivent être listés, et ni verrouillés ni à déverrouiller.
  const eq = await appeler(origine, { action: 'lister_equipe' }, jwtCreateur);
  if (eq.statut !== 200 || !Array.isArray(eq.json?.equipe)) arret('Lecture de l\'équipe refusée (HTTP ' + eq.statut + '). Arrêt, aucun compte modifié.');
  const equipe = Object.fromEntries(eq.json.equipe.map(l => [l.nom, l]));
  for (const k of ['MANAGER', 'CREATEUR', 'EMPLOYEE_A', 'EMPLOYEE_B', 'GERANT']) {
    const l = equipe[NOMS[k]];
    if (ignores.has(k)) continue;
    if (!l) { if (k.startsWith('EMPLOYEE') || k === 'GERANT') arret(NOMS[k] + ' absent de la liste que le Créateur peut agir (site ou accès créateur). Arrêt, aucun compte modifié.'); continue; }
    if (l.etat === 'verrouille' || l.a_deverrouiller) arret(NOMS[k] + ' est verrouillé. Rien n\'est fait, déverrouillez-le d\'abord. Aucun compte modifié.');
    console.log(NOMS[k] + ' : état lu = ' + l.etat + '.');
  }

  // 3. Employés A et B et Gérant Test : réinitialisation par le Créateur, puis choix du code par l'employé.
  for (const k of ['EMPLOYEE_A', 'EMPLOYEE_B', 'GERANT']) {
    if (ignores.has(k)) continue;
    const cible = equipe[NOMS[k]].user_id;
    const rz = await appeler(origine, { action: 'reinitialiser_code', cible }, jwtCreateur);
    if (rz.statut !== 200 || typeof rz.json?.code_temporaire !== 'string') arret('Réinitialisation de ' + NOMS[k] + ' refusée (HTTP ' + rz.statut + '). Arrêt, aucun retry.');
    const tmp = rz.json.code_temporaire; masquer(tmp);
    const ch = await appeler(origine, { action: 'changer_code', prenom: NOMS[k], code_actuel: tmp, nouveau_code: nouveaux[k] });
    if (ch.statut !== 200 || !ch.json?.ok) { etat[k] = 'inchangé côté secret, mais EN CODE TEMPORAIRE (ne rien recopier ; relancer le workflow)'; }
    if (ch.statut !== 200 || !ch.json?.ok) arret('Changement de code de ' + NOMS[k] + ' refusé (HTTP ' + ch.statut + '). Le compte est resté en code temporaire (code non conservé) : relancer le workflow le remet d\'aplomb. Arrêt, aucun retry.');
    etat[k] = 'renouvelé'; console.log(NOMS[k] + ' : code renouvelé.');
  }

  // 4. Manager puis Créateur (en dernier) : auto-changement avec le code actuel.
  for (const k of ['MANAGER', 'CREATEUR']) {
    if (ignores.has(k)) continue;
    let jwt = jwtCreateur;
    if (k === 'MANAGER') {
      const m = await appeler(origine, { prenom: NOMS.MANAGER, code: actuels.MANAGER });
      if (m.statut !== 200 || !m.json?.session?.access_token) arret('Connexion du Manager refusée (HTTP ' + m.statut + '). Les employés sont déjà renouvelés ; arrêt, aucun retry.');
      jwt = m.json.session.access_token; masquer(jwt);
    }
    const ch = await appeler(origine, { action: 'changer_code', code_actuel: actuels[k], nouveau_code: nouveaux[k] }, jwt);
    if (ch.statut !== 200 || !ch.json?.ok) arret('Changement de code de ' + NOMS[k] + ' refusé (HTTP ' + ch.statut + '). Arrêt, aucun retry.');
    etat[k] = 'renouvelé'; console.log(NOMS[k] + ' : code renouvelé.');
  }
  const nb = presents.length;
  console.log('TERMINÉ : ' + nb + ' renouvelé' + (nb > 1 ? 's' : '') + ', ' + ignores.size + ' ignoré' + (ignores.size > 1 ? 's' : '') + '.'); recap();
})().catch(() => arret('Erreur inattendue (détail volontairement non affiché). Arrêt.'));
