// DIR-1 : « Le Brief ne modifie pas le diagnostic ». Épreuves du lot de code (fiche docs/conception/dir1-brief-lecture-seule-fiche.md, section 5).
// Un mutant par cas : chaque épreuve est rejouée sur une copie MUTILÉE du source et doit rougir. Aucune base, aucun réseau, aucune horloge réelle :
// les instants, les fuseaux et les clients sont injectés ; rien ne dépend de origin/production ni de l'heure d'exécution.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const DIR = __dirname;
const lire = (f) => fs.readFileSync(path.join(DIR, f), 'utf8');
let nbOk = 0, nbMutants = 0;
const ok = (l) => { nbOk++; console.log('OK : ' + l); };

function muter(src, de, vers) {
  const n = src.split(de).length - 1;
  if (n !== 1) throw new Error('ancre de mutant absente ou non unique (' + n + ') : ' + de.slice(0, 80));
  return src.replace(de, () => vers);
}
function muterPlusieurs(src, paires) { return paires.reduce((s, [de, vers]) => muter(s, de, vers), src); }
function exigerRouge(nom, echecs) { assert.ok(echecs.length > 0, 'MUTANT SURVIVANT : ' + nom); nbMutants++; ok('mutant tué : ' + nom + ' (' + echecs.length + ' rouge)'); }
// suite synchrone ou asynchrone : rend la liste des échecs
async function suite(corps) {
  const echecs = [];
  const t = async (nom, fn) => { try { await fn(); } catch (e) { if (/^ancre de mutant/.test(e.message)) throw e; echecs.push(nom + ' : ' + e.message); } };
  await corps(t);
  return echecs;
}

// ---------- la vraie nexusJourDansFuseau, extraite de nexus-auth.js ----------
function extraireFonction(src, debut) {
  const i = src.indexOf(debut);
  assert.ok(i >= 0, 'fonction absente : ' + debut);
  let j = src.indexOf('{', i), niv = 0, k = j;
  for (; k < src.length; k++) { if (src[k] === '{') niv++; else if (src[k] === '}') { niv--; if (niv === 0) break; } }
  return src.slice(i, k + 1);
}
const nexusJourDansFuseau = new Function(extraireFonction(lire('nexus-auth.js'), 'function nexusJourDansFuseau(') + '; return nexusJourDansFuseau;')();

const SRC_MODULE = lire('nexus-brief-signaux-etat.js');
function chargerModule(src) {
  const ctx = { console: { log() {}, error() {}, warn() {} }, Intl, Date, Math, JSON, Array, Object, Number, String, Promise, Map, Set, RegExp, Error };
  ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.NexusBriefSignauxEtat;
}

// ---------- Station A (fictive) : Martinique, UTC-4 ----------
const FUSEAU = 'America/Martinique';
const MAINT = new Date('2026-12-28T14:42:00Z');             // 28/12 à 10 h 42 heure de la station
const sig = (cle, iso) => ({ cle_signal: cle, derniere_detection_le: iso, niveau: 'surveille' });
const S_AUJ = sig('caisse', '2026-12-28T10:10:00Z');        // 28/12 à 06 h 10
const S_7J = sig('marge', '2026-12-21T10:10:00Z');          // 21/12 : sept jours
const S_VEILLE = sig('fdj', '2026-12-27T10:10:00Z');        // 27/12 : un jour, pas Ancien
const CTX = { maintenant: MAINT, fuseau: FUSEAU, jourDansFuseau: nexusJourDansFuseau };

// ============ A. Le moteur du bandeau ============
async function suiteModule(N) {
  return suite(async (t) => {
    // --- formats, dans le fuseau du site ---
    await t('1 date et heure dans le fuseau du site : 28/12 à 06 h 10', () => assert.strictEqual(N.formaterDateHeure('2026-12-28T10:10:00Z', FUSEAU), '28/12 à 06 h 10'));
    await t('1b même instant, deux fuseaux, deux textes', () => {
      assert.strictEqual(N.formaterDateHeure('2026-12-29T02:30:00Z', 'America/Martinique'), '28/12 à 22 h 30');
      assert.strictEqual(N.formaterDateHeure('2026-12-29T02:30:00Z', 'Europe/Paris'), '29/12 à 03 h 30');
    });
    await t('1c fuseau absent ou inconnu : null, jamais une date devinée', () => {
      assert.strictEqual(N.formaterDateHeure('2026-12-28T10:10:00Z', null), null);
      assert.strictEqual(N.formaterDateHeure('2026-12-28T10:10:00Z', 'Mars/Olympus'), null);
    });
    // --- Ancien, par signal, dans le fuseau du site ---
    await t('2 deux jours de station d\'écart : Ancien', () => assert.strictEqual(N.estAncien(sig('a', '2026-12-26T10:10:00Z'), CTX), true));
    await t('2b un jour : pas Ancien', () => assert.strictEqual(N.estAncien(S_VEILLE, CTX), false));
    await t('2c aujourd\'hui : pas Ancien', () => assert.strictEqual(N.estAncien(S_AUJ, CTX), false));
    await t('2d sept jours : Ancien', () => assert.strictEqual(N.estAncien(S_7J, CTX), true));
    await t('2e minuit : 26/12 à 22 h locale (27/12 en UTC) et maintenant 28/12 à 10 h : deux jours de station, donc Ancien (en UTC : un jour)', () => {
      assert.strictEqual(N.estAncien(sig('a', '2026-12-27T02:00:00Z'), { ...CTX, maintenant: new Date('2026-12-28T14:00:00Z') }), true);
    });
    await t('2f fuseau absent : aucun verdict', () => assert.strictEqual(N.estAncien(S_7J, { ...CTX, fuseau: null }), null));
    await t('2g date absente : aucun verdict', () => assert.strictEqual(N.estAncien({ cle_signal: 'x' }, CTX), null));
    // --- bandeau ---
    const base = { ...CTX, lectureOk: true, peutMettreAJour: true };
    await t('3 lecture en échec : état illisible, jamais « aucun signal »', () => {
      const b = N.decrireBandeau({ ...base, lectureOk: false, signaux: [], affiches: [] });
      assert.strictEqual(b.type, 'illisible'); assert.strictEqual(b.bouton, 'reessayer');
      assert.strictEqual(b.texte, "Les signaux enregistrés n'ont pas pu être lus. Le Brief n'en affiche aucun plutôt que d'en recalculer.");
    });
    await t('3b aucun signal, manager : texte et bouton', () => {
      const b = N.decrireBandeau({ ...base, signaux: [], affiches: [] });
      assert.strictEqual(b.type, 'aucun'); assert.strictEqual(b.bouton, 'maj'); assert.strictEqual(b.texte, "Aucun signal enregistré pour cette station pour l'instant.");
    });
    await t('3c aucun signal, employé : pas de bouton, phrase qui dit qui peut', () => {
      const b = N.decrireBandeau({ ...base, peutMettreAJour: false, signaux: [], affiches: [] });
      assert.strictEqual(b.bouton, null); assert.strictEqual(b.note, 'Seul un manager ou le gérant peut mettre à jour les signaux.');
    });
    await t('4 signaux présents, aucun ancien : date et heure de la dernière observation, jamais « à jour »', () => {
      const b = N.decrireBandeau({ ...base, signaux: [S_AUJ, S_VEILLE], affiches: [S_AUJ, S_VEILLE] });
      assert.strictEqual(b.texte, 'Dernière observation enregistrée le 28/12 à 06 h 10. Ouvrir le Brief ne modifie pas les signaux.');
      assert.ok(!/à jour/i.test(b.texte), b.texte); assert.strictEqual(b.bouton, null); assert.deepStrictEqual(b.anciens, []);
    });
    await t('5 cas clé : un signal d\'aujourd\'hui et un de sept jours : la carte de sept jours est Ancien, l\'autre non, le bandeau ne dit pas « à jour »', () => {
      const b = N.decrireBandeau({ ...base, signaux: [S_AUJ, S_7J], affiches: [S_AUJ, S_7J] });
      assert.deepStrictEqual(b.anciens, ['marge']);
      assert.ok(/^Dernière observation enregistrée le 28\/12 à 06 h 10\./.test(b.texte), b.texte); assert.ok(!/à jour/i.test(b.texte), b.texte);
      assert.ok(/Au moins un signal est ancien : voir sa carte\./.test(b.texte)); assert.strictEqual(b.bouton, 'maj');
    });
    await t('5b employé devant un signal ancien : pas de bouton, phrase', () => {
      const b = N.decrireBandeau({ ...base, peutMettreAJour: false, signaux: [S_AUJ, S_7J], affiches: [S_AUJ, S_7J] });
      assert.strictEqual(b.bouton, null); assert.strictEqual(b.note, 'Seul un manager ou le gérant peut mettre à jour les signaux.');
    });
    await t('5c un signal ancien non affiché en carte ne fait pas dire « voir sa carte »', () => {
      const b = N.decrireBandeau({ ...base, signaux: [S_AUJ, S_7J], affiches: [S_AUJ] });
      assert.deepStrictEqual(b.anciens, []); assert.ok(!/ancien/.test(b.texte));
    });
    await t('5d fuseau illisible : le bandeau ne conclut pas (date non lisible, aucune carte marquée)', () => {
      const b = N.decrireBandeau({ ...base, fuseau: null, signaux: [S_AUJ, S_7J], affiches: [S_AUJ, S_7J] });
      assert.deepStrictEqual(b.anciens, []); assert.strictEqual(b.texte.startsWith('Dernière observation enregistrée : date non lisible.'), true);
    });
    // --- carte ---
    await t('6 carte Ancien : date d\'observation, pastille, phrase « Pas observé depuis le 21/12. »', () => {
      const c = N.decrireCarte(S_7J, CTX);
      assert.strictEqual(c.ancien, true); assert.strictEqual(c.derniere, 'Dernière observation enregistrée le 21/12 à 06 h 10'); assert.strictEqual(c.phrase, 'Pas observé depuis le 21/12.');
      const h = N.rendreMarqueCarteHtml(c); assert.ok(h.includes('signaux-ancien') && h.includes('Pas observé depuis le 21/12.'));
    });
    await t('6b carte récente : sa date, aucune pastille', () => {
      const c = N.decrireCarte(S_AUJ, CTX); assert.strictEqual(c.ancien, false); assert.strictEqual(c.phrase, null);
      assert.ok(!N.rendreMarqueCarteHtml(c).includes('signaux-ancien'));
    });
    // --- rendu ---
    await t('7 rendu en cours : bouton désactivé, aria-busy, « Mise à jour en cours… »', () => {
      const e = N.decrireBandeau({ ...base, signaux: [S_7J], affiches: [S_7J] });
      const h = N.rendreBandeauHtml(e, { type: 'encours' }, base);
      assert.ok(/<button[^>]*disabled aria-busy="true"[^>]*>Mise à jour en cours…<\/button>/.test(h), h);
    });
    await t('7b rendu succès : texte de la phase, aucun bouton', () => {
      const e = N.decrireBandeau({ ...base, signaux: [S_7J], affiches: [S_7J] });
      const h = N.rendreBandeauHtml(e, { type: 'succes', texte: 'Signaux mis à jour le 28/12 à 10 h 42.' }, base);
      assert.ok(h.includes('Signaux mis à jour le 28/12 à 10 h 42.') && !h.includes('<button'), h);
    });
    await t('7c rendu échec de l\'appel : texte, dernière observation connue, bouton', () => {
      const e = N.decrireBandeau({ ...base, signaux: [S_7J], affiches: [S_7J] });
      const h = N.rendreBandeauHtml(e, { type: 'echec_appel', texte: "La mise à jour n'a pas abouti.", avant: new Date('2026-12-24T10:10:00Z') }, base);
      assert.ok(h.includes("La mise à jour n&#39;a pas abouti.".replace('&#39;', "'")) && h.includes('La dernière observation enregistrée date du 24/12 à 06 h 10.') && h.includes('data-signaux-action="maj"'), h);
    });
    await t('7d rendu échec de relecture : texte 9b et Réessayer', () => {
      const e = N.decrireBandeau({ ...base, signaux: [S_7J], affiches: [S_7J] });
      const h = N.rendreBandeauHtml(e, { type: 'echec_relecture', texte: N.TEXTES.echecRelecture }, base);
      assert.ok(h.includes("La mise à jour n'a pas pu être confirmée : les signaux enregistrés n'ont pas été relus. Réessayez.") && h.includes('data-signaux-action="reessayer"'), h);
    });
    await t('7e rendu manager : bouton « Mettre à jour les signaux » ; employé : aucun bouton', () => {
      const e = N.decrireBandeau({ ...base, signaux: [S_7J], affiches: [S_7J] });
      assert.ok(N.rendreBandeauHtml(e, null, base).includes('>Mettre à jour les signaux</button>'));
      const e2 = N.decrireBandeau({ ...base, peutMettreAJour: false, signaux: [S_7J], affiches: [S_7J] });
      assert.ok(!N.rendreBandeauHtml(e2, null, { ...base, peutMettreAJour: false }).includes('<button'));
    });
    // --- mise à jour manuelle : cas 7c (i à v) de la fiche ---
    const fabrique = (opts) => {
      const compte = { appel: 0, relire: 0 };
      const maj = N.creerMiseAJour({
        appel: async () => { compte.appel++; if (opts.appelErreur) throw new Error('rpc'); if (opts.appelPromesse) await opts.appelPromesse; },
        relire: async () => { compte.relire++; if (opts.relireErreur) throw new Error('lecture'); return opts.relu; },
        signauxAvant: () => opts.avant || [S_7J],
        maintenant: () => new Date('2026-12-28T14:42:00Z'),
        fuseau: FUSEAU,
      });
      return { maj, compte };
    };
    await t('8 (i) appel réussi, relecture réussie et postérieure au clic : succès, heure de la relecture', async () => {
      const { maj } = fabrique({ relu: [sig('caisse', '2026-12-28T14:47:30Z'), S_7J] });
      const r = await maj.declencher();
      assert.strictEqual(r.issue, 'succes'); assert.strictEqual(r.texte, 'Signaux mis à jour le 28/12 à 10 h 47.'); assert.strictEqual(r.signaux.length, 2);
    });
    await t('8b (ii) appel réussi mais relecture VIDE : pas d\'annonce de succès', async () => {
      const { maj } = fabrique({ relu: [] });
      const r = await maj.declencher(); assert.strictEqual(r.issue, 'echec_relecture'); assert.ok(!/mis à jour/.test(r.texte), r.texte);
    });
    await t('8c (iii) appel réussi mais relecture EN ERREUR : pas d\'annonce de succès', async () => {
      const { maj } = fabrique({ relireErreur: true });
      const r = await maj.declencher(); assert.strictEqual(r.issue, 'echec_relecture'); assert.ok(!/mis à jour/.test(r.texte), r.texte);
    });
    await t('8d (iv) relecture sans observation postérieure au début du clic : échec', async () => {
      const { maj } = fabrique({ relu: [sig('caisse', '2026-12-28T10:10:00Z')], avant: [] });
      const r = await maj.declencher(); assert.strictEqual(r.issue, 'echec_relecture'); assert.strictEqual(r.raison, 'pas_posterieure');
    });
    await t('8e (iv) relecture dont la dernière observation est celle qui était déjà affichée : échec', async () => {
      const dejaLa = sig('caisse', '2026-12-28T14:42:10Z');
      const { maj } = fabrique({ relu: [dejaLa], avant: [dejaLa] });
      const r = await maj.declencher(); assert.strictEqual(r.issue, 'echec_relecture');
    });
    await t('8f (v) appel en erreur : échec de l\'appel, la relecture n\'est pas tentée', async () => {
      const { maj, compte } = fabrique({ appelErreur: true, relu: [S_AUJ] });
      const r = await maj.declencher();
      assert.strictEqual(r.issue, 'echec_appel'); assert.strictEqual(compte.relire, 0); assert.strictEqual(r.texte, "La mise à jour n'a pas abouti.");
    });
    await t('9 double clic : UN seul appel, la même promesse', async () => {
      let liberer; const attente = new Promise(res => { liberer = res; });
      const { maj, compte } = fabrique({ relu: [sig('caisse', '2026-12-28T14:42:30Z')], appelPromesse: attente });
      const p1 = maj.declencher(), p2 = maj.declencher();
      assert.strictEqual(p1, p2); assert.strictEqual(maj.enCours(), true);
      liberer(); await p1;
      assert.strictEqual(compte.appel, 1, 'deux clics rapprochés : un seul appel');
      assert.strictEqual(maj.enCours(), false);
    });
    await t('9b après la fin, un nouveau clic est permis (Réessayer)', async () => {
      const { maj, compte } = fabrique({ appelErreur: true });
      await maj.declencher(); await maj.declencher(); assert.strictEqual(compte.appel, 2);
    });
  });
}

(async () => {
  const E0 = await suiteModule(chargerModule(SRC_MODULE));
  assert.deepStrictEqual(E0, [], 'moteur du bandeau :\n' + E0.join('\n'));
  ok('moteur du bandeau : toutes les épreuves passent (format fuseau, Ancien par carte, bandeau, succès après relecture, verrou)');

  const MUTANTS_MODULE = [
    ['Ancien à partir d\'un seul jour (2b)', [['return (b - a) > 1;', 'return (b - a) >= 1;']]],
    ['Ancien à partir de trois jours (2)', [['return (b - a) > 1;', 'return (b - a) > 2;']]],
    ['jour compté en UTC et non dans le fuseau du site (2e)', [['const a = numeroDeJour(c.jourDansFuseau(obs, c.fuseau));', 'const a = numeroDeJour(obs.toISOString().slice(0, 10));']]],
    ['date formatée en UTC (1, 1b)', [['timeZone: fuseau,', "timeZone: 'UTC',"]]],
    ['M10 : Ancien jugé d\'après le signal le plus récent, pas par carte (5)', [['filter(s => estAncien(s, e) === true)', 'filter(s => estAncien({ derniere_detection_le: derniereObservation(signaux) }, e) === true)']]],
    ['M10b : Ancien jugé sur tous les signaux lus et non sur les cartes (5c)', [['(e.affiches || []).filter(', '(e.signaux || []).filter(']]],
    ['M15 : « à jour » écrit dans le bandeau (4)', [["' Ouvrir le Brief ne modifie pas les signaux.'", "' Signaux à jour.'"]]],
    ['bandeau daté du plus ancien et non du plus récent (4)', [['if (d && (!max || d.getTime() > max.getTime())) max = d;', 'if (d && (!max || d.getTime() < max.getTime())) max = d;']]],
    ['lecture en échec rendue comme « aucun signal » (3)', [["if (!e.lectureOk) return { type: 'illisible'", "if (false) return { type: 'illisible'"]]],
    ['bouton montré à l\'employé devant un signal ancien (5b)', [["bouton: e.peutMettreAJour ? 'maj' : null, anciens,", "bouton: 'maj', anciens,"]]],
    ['bouton montré à l\'employé quand il n\'y a aucun signal (3c)', [["bouton: e.peutMettreAJour ? 'maj' : null, anciens: [] }", "bouton: 'maj', anciens: [] }"]]],
    ['fuseau illisible : le bandeau devine une date (5d)', [["const base = quand ? `Dernière observation enregistrée le ${quand}.` : TEXTES.sansDate;", "const base = quand ? `Dernière observation enregistrée le ${quand}.` : 'Dernière observation enregistrée le 01/01 à 00 h 00.';"]]],
    ['M11 : succès annoncé dès que l\'appel réussit, sans relecture (8b, 8c, 8d, 8e)', [["      let lus;\n      try { lus = await o.relire(); }", "      return { issue: 'succes', texte: 'Signaux mis à jour.', signaux: [] };\n      let lus;\n      try { lus = await o.relire(); }"]]],
    ['M12 : relecture vide acceptée comme succès (8b)', [["if (!Array.isArray(lus) || !lus.length) return { issue: 'echec_relecture', texte: TEXTES.echecRelecture, raison: 'vide', avant };", ''], ['const posterieure = apres && ', 'const posterieure = !apres || ']]],
    ['M13 : relecture en erreur acceptée comme succès (8c)', [["catch (e) { return { issue: 'echec_relecture', texte: TEXTES.echecRelecture, raison: 'erreur', avant }; }", "catch (e) { return { issue: 'succes', texte: 'Signaux mis à jour.', signaux: [], avant }; }"]]],
    ['relecture antérieure au clic acceptée (8d)', [['apres.getTime() >= debut.getTime() - marge && ', '']]],
    ['relecture identique à l\'affichage acceptée (8e)', [[' && (!avant || apres.getTime() > avant.getTime())', '']]],
    ['appel en erreur : la relecture est tentée quand même (8f)', [["catch (e) { return { issue: 'echec_appel', texte: TEXTES.echecAppel, avant }; }", 'catch (e) { }']]],
    ['M5 : verrou anti double clic retiré (9)', [['if (vol) return vol;', '']]],
    ['M14 : heure de l\'appareil dans le message de succès (8)', [['formaterDateHeure(apres, o.fuseau)', 'formaterDateHeure(debut, o.fuseau)']]],
    ['bouton « en cours » non désactivé (7)', [[' disabled aria-busy="true"', '']]],
    ['phrase de l\'employé retirée (3c)', [["note: e.peutMettreAJour ? null : TEXTES.employe, bouton: e.peutMettreAJour ? 'maj' : null, anciens: [] }", "note: null, bouton: e.peutMettreAJour ? 'maj' : null, anciens: [] }"]]],
  ];
  for (const [nom, paires] of MUTANTS_MODULE) {
    exigerRouge('moteur du bandeau : ' + nom, await suiteModule(chargerModule(muterPlusieurs(SRC_MODULE, paires))));
  }

  // ============ B. La page Brief ne lit que ; l'écriture n'est qu'un geste ============
  const PAGE_BRIEF = lire('NEXUS-Brief-v1.html');
  const sansCommentaires = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');
  function corpsFonction(src, nom) {
    const i = src.indexOf('async function ' + nom + '(');
    if (i < 0) return '';
    let j = src.indexOf('{', i), niv = 0, k = j;
    for (; k < src.length; k++) { if (src[k] === '{') niv++; else if (src[k] === '}') { niv--; if (niv === 0) break; } }
    return src.slice(j, k + 1);
  }
  async function suitePage(page) {
    const p = sansCommentaires(page);
    return suite(async (t) => {
      await t('10 le Brief n\'appelle plus la qualification à l\'ouverture : un seul appel, dans le geste « Mettre à jour les signaux »', () => {
        const appels = p.split('qualifierEtEnregistrerRisquesPilote(').length - 1;
        assert.strictEqual(appels, 1, appels + ' appels');
        assert.ok(corpsFonction(p, 'lancerMiseAJourSignaux').includes('qualifierEtEnregistrerRisquesPilote('), 'l\'appel n\'est pas dans le gestionnaire du geste');
      });
      await t('10b plus de re-livraison « requalification »', () => assert.ok(!/requalification/.test(p)));
      await t('10c la mise à jour n\'est lancée que par le clic du bouton', () => {
        const appels = p.split('lancerMiseAJourSignaux(').length - 1; // définition + un appel dans brancherBandeauSignaux
        assert.strictEqual(appels, 2, appels + ' occurrences');
        assert.ok(corpsFonction(p, 'brancherBandeauSignaux').includes('lancerMiseAJourSignaux()') || /function brancherBandeauSignaux[\s\S]*?addEventListener\('click'[\s\S]*?lancerMiseAJourSignaux\(\)/.test(p));
      });
      await t('10d le bouton est réservé au manager et au gérant (rôle réel)', () => {
        assert.ok(/function peutMettreAJourSignaux\(\)\s*\{\s*return ROLE_REEL_COURANT === 'manager' \|\| ROLE_REEL_COURANT === 'gerant';/.test(p));
        assert.ok(/async function lancerMiseAJourSignaux\(\)\s*\{\s*if \(!peutMettreAJourSignaux\(\)/.test(p));
      });
      await t('10e lecture avec signalerErreur : une panne n\'est plus « aucun signal »', () => assert.ok(/signauxPersistesPromise = NexusRisquesDonnees\.chargerSignauxSite\(nexusClient, SITE_ACTUEL, \{ statut: 'surveille', signalerErreur: true \}\)\s*\.catch\(e => \{[^}]*lectureSignauxOk = false/.test(p) && /signauxLus = \{ ok: lectureSignauxOk,/.test(p)));
      await t('10f les trois lectures à journaux passent { ecrire: false } dans le Brief', () => {
        assert.ok(/chargerCandidatsFdj\(nexusClient, SITE_ACTUEL, \{ ecrire: false \}\)/.test(p));
        assert.ok(/chargerCarburantsBriefAvecFallback\(nexusClient, SITE_ACTUEL, undefined, FUSEAU_STATION, \{ ecrire: false \}\)/.test(p));
        assert.ok(/chargerCandidatCommandeCarburant\(nexusClient, SITE_ACTUEL, FUSEAU_STATION, \{ ecrire: false \}\)/.test(p));
      });
      await t('10g aucune écriture directe ajoutée à l\'ouverture : pas d\'insert/update/upsert/rpc d\'écriture de signaux hors du geste', () => {
        assert.ok(!/risque_enregistrer_observations/.test(p.replace(corpsFonction(p, 'lancerMiseAJourSignaux'), '')));
      });
    });
  }
  const E1 = await suitePage(PAGE_BRIEF);
  assert.deepStrictEqual(E1, [], 'page Brief :\n' + E1.join('\n'));
  ok('page Brief : aucune qualification à l\'ouverture, geste seul, rôle, lecture avec erreur, ecrire:false');
  const MUTANTS_PAGE = [
    ['M1 : qualification remise à l\'ouverture (10)', [["    const signauxLus = { ok: lectureSignauxOk, signaux: signauxPersistes };\n", "    const signauxLus = { ok: lectureSignauxOk, signaux: signauxPersistes };\n    NexusRisquesDonnees.qualifierEtEnregistrerRisquesPilote(nexusClient, SITE_ACTUEL, paramsQualification);\n"]]],
    ['M2 : re-livraison « requalification » remise (10b)', [['    brief.signauxLus = signauxLus;\n', '    brief.signauxLus = signauxLus; brief.requalification = Promise.resolve(null);\n']]],
    ['M3 : l\'écriture part dans le chargeur de signaux (10, 10g)', [["    let lectureSignauxOk = true;\n", "    let lectureSignauxOk = true; NexusRisquesDonnees.qualifierEtEnregistrerRisquesPilote(nexusClient, SITE_ACTUEL, {});\n"]]],
    ['M4 : écriture sans geste, lancée au rendu (10c)', [['    brancherBandeauSignaux();\n    chargerEvolution();', '    brancherBandeauSignaux(); lancerMiseAJourSignaux();\n    chargerEvolution();']]],
    ['une panne de lecture n\'est plus signalée : redevient « aucun signal » (10e)', [['lectureSignauxOk = false; return [];', 'return [];']]],
    ['bouton ouvert à tous les rôles (10d)', [["return ROLE_REEL_COURANT === 'manager' || ROLE_REEL_COURANT === 'gerant';", 'return true;']]],
    ['lecture sans signalerErreur : une panne redevient « aucun signal » (10e)', [["{ statut: 'surveille', signalerErreur: true })\n      .catch(e => {", "{ statut: 'surveille' })\n      .catch(e => {"]]],
    ['M6 : journal FDJ remis à l\'ouverture du Brief (10f)', [['chargerCandidatsFdj(nexusClient, SITE_ACTUEL, { ecrire: false })', 'chargerCandidatsFdj(nexusClient, SITE_ACTUEL)']]],
    ['M6b : journal de fraîcheur Carburants remis à l\'ouverture du Brief (10f)', [['FUSEAU_STATION, { ecrire: false }).then(carb => chargerEffetTarifMarge(carb)),\n      NexusRisquesDonnees.chargerAgregationCaisseTousQuarts', 'FUSEAU_STATION).then(carb => chargerEffetTarifMarge(carb)),\n      NexusRisquesDonnees.chargerAgregationCaisseTousQuarts']]],
    ['M7 : journal de recommandation carburant remis à l\'ouverture du Brief (10f)', [['chargerCandidatCommandeCarburant(nexusClient, SITE_ACTUEL, FUSEAU_STATION, { ecrire: false })', 'chargerCandidatCommandeCarburant(nexusClient, SITE_ACTUEL, FUSEAU_STATION)']]],
  ];
  for (const [nom, paires] of MUTANTS_PAGE) exigerRouge('page Brief : ' + nom, await suitePage(muterPlusieurs(PAGE_BRIEF, paires)));

  // ============ C. Pulse ne journalise pas ; Carburants Pilotage garde l'écriture ============
  const PAGE_APP = lire('NEXUS-App-v1.html'), DON_APP = lire('nexus-app-donnees.js'), PAGE_PIL = lire('NEXUS-Carburants-Pilotage-v1.html');
  const suitePulse = (app, don, pil) => suite(async (t) => {
    await t('11 Pulse : le résumé FDJ est lu avec { ecrire: false }', () => assert.ok(/chargerCandidatsFdj\(nexusClient, SITE_HOME, \{ ecrire: false \}\)/.test(app)));
    await t('11b Pulse : la lecture Carburants (nexus-app-donnees) passe { ecrire: false }', () => assert.ok(/chargerCarburantsBriefAvecFallback\(client, siteId, aujourdhui, timezone, \{ ecrire: false \}\)/.test(don)));
    await t('11c Carburants Pilotage garde l\'écriture : aucune option ecrire dans la page', () => {
      assert.ok(/evaluerCommandeCarburantSite\(nexusClient, SITE_ID\)/.test(pil)); assert.ok(!/ecrire\s*:\s*false/.test(pil));
    });
  });
  const E2 = await suitePulse(PAGE_APP, DON_APP, PAGE_PIL);
  assert.deepStrictEqual(E2, [], 'Pulse :\n' + E2.join('\n'));
  ok('Pulse : FDJ et Carburants sans journal ; Carburants Pilotage inchangé');
  exigerRouge('Pulse : M6 journal FDJ remis (11)', await suitePulse(muter(PAGE_APP, 'SITE_HOME, { ecrire: false }).catch(', 'SITE_HOME).catch('), DON_APP, PAGE_PIL));
  exigerRouge('Pulse : M6 journal de fraîcheur Carburants remis (11b)', await suitePulse(PAGE_APP, muter(DON_APP, 'timezone, { ecrire: false })', 'timezone)'), PAGE_PIL));
  exigerRouge('Pilotage : M8 ecrire:false posé aussi sur Pilotage (11c)', await suitePulse(PAGE_APP, DON_APP, muter(PAGE_PIL, 'evaluerCommandeCarburantSite(nexusClient, SITE_ID)', 'evaluerCommandeCarburantSite(nexusClient, SITE_ID, { ecrire: false })')));

  // ============ D. Banc : zéro écriture émise par les lectures du Brief et de Pulse (deux ouvertures de suite) ============
  const SRC_BD = lire('nexus-brief-donnees.js'), SRC_CORE = lire('nexus-carburant-commande-donnees-core.js');
  const jours = (f) => Array.from({ length: 14 }, (_, i) => ({ date: new Date(Date.UTC(2026, 11, 14 - i)).toISOString().slice(0, 10), ca_grattage: 1000, nb_ecarts_non_nuls: f(i), nb_quarts_controles: 2 }));
  const TABLES_FDJ = { fdj_games: [{ id: 'g1', nom: 'Jeu' }], view_fdj_daily_summary: jours(i => (i < 7 ? 1 : 0)), view_fdj_game_daily: [], fdj_locations: [{ id: 'l1', type: 'carnet' }], fdj_stock_movements: [] };
  const ECRIT = ['insert', 'update', 'upsert', 'delete'];
  // client Proxy : toute lecture rend des lignes ; toute ÉCRITURE est consignée (table.méthode) ; une rpc est une écriture.
  function clientEnregistreur(tables, ecritures) {
    const mk = (t, rows) => { const p = new Proxy(function () {}, { get: (_, k) => { if (k === 'then') return res => res({ data: rows, error: null }); if (ECRIT.includes(k)) ecritures.push(t + '.' + k); return () => p; }, apply: () => p }); return p; };
    return { from: t => mk(t, tables[t] || []), rpc: async (nom) => { ecritures.push('rpc:' + nom); return { data: null, error: null }; } };
  }
  function bac(srcBD, srcCore) {
    const ctx = { console: { log() {}, error() {}, warn() {} }, Date, Math, JSON, Intl, Array, Object, Number, String, Promise, Map, Set, RegExp, Error, setImmediate, setTimeout };
    ctx.window = ctx; ctx.globalThis = ctx; ctx.global = ctx; vm.createContext(ctx);
    ctx.nexusAujourdhuiStation = async () => '2026-12-14';
    ctx.nexusDecalerJour = (j, k) => { const [a, m, d] = j.split('-').map(Number); return new Date(Date.UTC(a, m - 1, d + k)).toISOString().slice(0, 10); };
    ['nexus-site-requis.js', 'nexus-boussole-moteur.js', 'nexus-ecarts-moteur.js', 'nexus-fdj-moteur.js', 'nexus-carburant-moteur.js', 'nexus-periodes.js', 'nexus-conseiller.js'].forEach(f => vm.runInContext(lire(f), ctx, { filename: f }));
    vm.runInContext(srcBD, ctx, { filename: 'nexus-brief-donnees.js' });
    return ctx;
  }
  const attendre = () => new Promise(r => setImmediate(r)).then(() => new Promise(r => setImmediate(r)));
  async function ouvertureFdj(srcBD, options) {
    const ecr = []; const ctx = bac(srcBD);
    for (let i = 0; i < 2; i++) { await ctx.NexusBriefDonnees.chargerCandidatsFdj(clientEnregistreur(TABLES_FDJ, ecr), 'site-test', options); await attendre(); }
    return ecr;
  }
  async function ouvertureCarburants(srcBD, options) {
    const ecr = []; const ctx = bac(srcBD);
    const OK3 = { go: { statut: 'Sous contrôle' }, sp95: { statut: 'Sous contrôle' }, gnr: { statut: 'Sous contrôle' } };
    ctx.NexusCarburantDonnees = {
      chargerControleJour: async (c, s, date) => (date === '2026-08-27' ? { aucunReleve: true, parCarburant: null } : { aucunReleve: false, parCarburant: OK3 }),
      chargerVentesPeriode: async () => ({ ventes: { go: 100, sp95: 100, gnr: 100 }, nbQuartsAvecLitrage: 2, nbQuartsTotal: 2 }),
      chargerCuvesConfig: async () => ({ config: null }), chargerPrixCarburantsCourant: async () => null, chargerLivraisonsCouteesCarburant: async () => [],
      chargerHistoriqueReleves: async () => [{ date: '2026-08-26', parCarburant: OK3 }],
    };
    for (let i = 0; i < 2; i++) { await ctx.NexusBriefDonnees.chargerCarburantsBriefAvecFallback(clientEnregistreur({}, ecr), 'site-test', '2026-08-27', 'America/Martinique', options); await attendre(); }
    return ecr;
  }
  // Recommandation carburant : harnais de test_carburant_commande_journal_recommandation_v2259.js (client réel simulé, journal en mémoire)
  async function ouvertureCommande(srcCore, options) {
    const ctx = { console: { log() {}, error() {}, warn() {} }, setImmediate, Promise, Date, Math, JSON, Intl, Array, Object, Number, String, Map, Set, RegExp, Error };
    ctx.window = ctx; vm.createContext(ctx);
    vm.runInContext(lire('nexus-carburant-moteur.js'), ctx);
    const CONFIG = { cutoff_heure: '11:00', jours_livraison_iso: [1, 2, 3, 4, 5], maximum_camion_litres: 36000, minimum_camion_litres: 10000, stock_securite_jours_normal: 2, stock_securite_jours_fin_mois: 1, compartiments_disponibles_litres: [2000, 5000, 7000] };
    const CUVES = {
      sp95: { actif: true, label: 'SP95', cuves: [{ id: 'unique', capacite: 30276, limite_remplissage: 28761 }] },
      go: { actif: true, label: 'GO', cuves: [{ id: 'cuve1', capacite: 20020, limite_remplissage: 19019 }, { id: 'cuve2', capacite: 10036, limite_remplissage: 9534 }] },
      gnr: { actif: true, label: 'GNR', cuves: [{ id: 'unique', capacite: 30000, limite_remplissage: 28500 }] },
    };
    const HORAIRES = { quart1: { normal: '06:00', fin_normal: '14:00' }, quart2: { normal: '14:00', fin_normal: '22:00' } };
    const HIST = []; for (let i = 1; i <= 14; i++) HIST.push({ date: `2026-08-${String(i).padStart(2, '0')}`, litrage_sp95: 6000, litrage_gazole: 3500, litrage_gnr: null });
    ctx.NexusCarburantDonnees = { chargerControleJour: async () => ({ aucunReleve: false, parCarburant: { go: { dernierReel: 8000, ventesDepuis: 0, statut: 'Sous contrôle' }, sp95: { dernierReel: 25000, ventesDepuis: 0, statut: 'Sous contrôle' }, gnr: { dernierReel: null, ventesDepuis: null, statut: 'Données insuffisantes' } }, dernierReleve: { mesure_le: '2026-08-27T06:00:00.000Z' } }) };
    vm.runInContext(lire('nexus-carburant-commande-moteur.js'), ctx);
    vm.runInContext(srcCore, ctx);
    const journal = {};
    const client = () => ({
      from(table) {
        const vide = (data) => { const c = { select() { return c; }, eq() { return c; }, in() { return c; }, order() { return c; }, gte() { return c; }, lt() { return c; }, limit() { return c; }, then(res) { return Promise.resolve({ data, error: null }).then(res); } }; return c; };
        if (table === 'station_config') { const data = { carburant_commande_config: CONFIG, cuves_carburants: CUVES, fuseau_horaire: 'UTC', horaires: HORAIRES }; const c = { select() { return c; }, eq() { return c; }, async maybeSingle() { return { data, error: null }; } }; return c; }
        if (table === 'inventaire_calendrier_site' || table === 'carburant_commandes') return vide([]);
        if (table === 'audits_caisse') { let plage = false; const c = { select() { return c; }, eq() { return c; }, gte() { plage = true; return c; }, lt() { plage = true; return c; }, then(res) { return Promise.resolve({ data: plage ? HIST : [], error: null }).then(res); } }; return c; }
        if (table === 'carburant_recommandation_journal') {
          let mode = null, payload = null, cle = {};
          const c = {
            select() { if (mode === null) mode = 'select'; return c; },
            eq(col, val) { if (mode === 'select' || mode === null) cle[col] = val; else if (mode === 'update' && col === 'id') c._k = Object.keys(journal).find(k => journal[k].id === val); return c; },
            async maybeSingle() {
              if (mode === 'insert') { const k = payload.site_id + '|' + payload.carburant; journal[k] = { ...payload, id: 'id-' + k }; return { data: journal[k], error: null }; }
              if (mode === 'update') { journal[c._k] = { ...journal[c._k], ...payload }; return { data: journal[c._k], error: null }; }
              return { data: journal[cle.site_id + '|' + cle.carburant] || null, error: null };
            },
            insert(l) { mode = 'insert'; payload = l; return c; }, update(p) { mode = 'update'; payload = p; return c; },
          };
          return c;
        }
        throw new Error('Table non mockée : ' + table);
      },
    });
    for (let i = 0; i < 2; i++) {
      await ctx.NexusCarburantCommandeDonnees.evaluerCommandeCarburantSite(client(), 'site-test', { dateISO: '2026-08-27', heureHHMM: '09:00', ...(options || {}) });
      await attendre();
    }
    return Object.keys(journal);
  }
  // Témoins : sans l'option, les trois lectures écrivent (le banc voit donc bien les écritures)
  const temoinFdj = await ouvertureFdj(SRC_BD, undefined);
  assert.ok(temoinFdj.some(e => /journal_fraicheur_secteurs\.(insert|update)/.test(e)), 'témoin FDJ : ' + JSON.stringify(temoinFdj));
  ok('témoin : sans l\'option, le résumé FDJ écrit son journal de fraîcheur (le banc voit les écritures)');
  const temoinCarb = await ouvertureCarburants(SRC_BD, undefined);
  assert.ok(temoinCarb.some(e => /journal_fraicheur_secteurs\.(insert|update)/.test(e)), 'témoin carburants : ' + JSON.stringify(temoinCarb));
  ok('témoin : sans l\'option, la lecture Carburants écrit son journal de fraîcheur');
  const temoinCmd = await ouvertureCommande(SRC_CORE, undefined);
  assert.ok(temoinCmd.length >= 2, 'témoin recommandation : ' + JSON.stringify(temoinCmd));
  ok('témoin : sans l\'option, l\'évaluation de commande journalise ses recommandations (GO et SP95)');

  // Banc : avec { ecrire: false }, ZÉRO écriture, deux ouvertures successives
  const suiteBanc = (srcBD, srcCore) => suite(async (t) => {
    await t('12 FDJ : 0 écriture sur deux ouvertures', async () => assert.deepStrictEqual(await ouvertureFdj(srcBD, { ecrire: false }), []));
    await t('12b Carburants (fraîcheur) : 0 écriture sur deux ouvertures', async () => assert.deepStrictEqual(await ouvertureCarburants(srcBD, { ecrire: false }), []));
    await t('12c recommandation carburant : 0 écriture sur deux ouvertures', async () => assert.deepStrictEqual(await ouvertureCommande(srcCore, { ecrire: false }), []));
    await t('12d chargerCandidatCommandeCarburant transmet { ecrire: false } à l\'évaluation, et rien quand on ne le demande pas', async () => {
      const recu = []; const ctx = bac(srcBD);
      ctx.NexusCarburantCommandeDonnees = { evaluerCommandeCarburantSite: async (c, s, o) => { recu.push(o); return {}; } };
      ctx.NexusCarburantCommandeMoteur = { calculerCandidatCommande: () => null };
      await ctx.NexusBriefDonnees.chargerCandidatCommandeCarburant({}, 'site-test', 'UTC', { ecrire: false });
      await ctx.NexusBriefDonnees.chargerCandidatCommandeCarburant({}, 'site-test', 'UTC');
      assert.strictEqual(JSON.stringify(recu[0]), '{"ecrire":false}'); assert.strictEqual(recu[1], undefined);
    });
  });
  const E3 = await suiteBanc(SRC_BD, SRC_CORE);
  assert.deepStrictEqual(E3, [], 'banc des écritures :\n' + E3.join('\n'));
  ok('banc : 0 écriture à l\'ouverture (FDJ, fraîcheur Carburants, recommandation), deux ouvertures successives, sans changement');
  const MUTANTS_BANC = [
    ['M6 : journal de fraîcheur Carburants écrit malgré ecrire:false (12b)', SRC_BD, SRC_CORE, [['      if (!ecrireJournal) return;\n      enregistrerFraicheurSecteur(', '      enregistrerFraicheurSecteur(']], 'bd'],
    ['M6 : journal FDJ écrit malgré ecrire:false (12)', SRC_BD, SRC_CORE, [['    if (ecrireJournal) enregistrerFraicheurSecteur(client, siteId, \'fdj\'', '    enregistrerFraicheurSecteur(client, siteId, \'fdj\'']], 'bd'],
    ['M7 : journal de recommandation écrit malgré ecrire:false (12c)', SRC_BD, SRC_CORE, [['      if (!journaliser) return;\n', '']], 'core'],
    ['la lecture de commande ne transmet plus l\'option (12d)', SRC_BD, SRC_CORE, [["(options && options.ecrire === false) ? { ecrire: false } : undefined", 'undefined']], 'bd'],
  ];
  for (const [nom, bd, core, paires, cible] of MUTANTS_BANC) {
    const bdM = cible === 'bd' ? muterPlusieurs(bd, paires) : bd, coreM = cible === 'core' ? muterPlusieurs(core, paires) : core;
    exigerRouge('banc : ' + nom, await suiteBanc(bdM, coreM));
  }

  console.log(`\n${nbOk} épreuves OK, ${nbMutants} mutants tués.`);
})().catch(e => { console.error(e); process.exit(1); });
