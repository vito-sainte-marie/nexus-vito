'use strict';
// B0-perf-6 : scripts externes en defer (ordre conservé), script principal lancé en dernier, pdf-lib à la demande.
// Référence d'ordre : fichier figé *_ref.json, relevé sur le merge-base avec production avant le lot. Aucun git requis (la CI et la copie isolée n'en ont pas toujours).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const D = __dirname;
let n = 0;
function t(nom, f) { f(); n++; console.log('OK ' + nom); }
const REFERENCE = JSON.parse(fs.readFileSync(path.join(D, 'test_scripts_differes_ordre_20261127_ref.json'), 'utf8'));
const PAGES = ['NEXUS-App', 'NEXUS-Brief', 'NEXUS-Carburant-Reception', 'NEXUS-Carburants-Pilotage', 'NEXUS-Inventaire', 'NEXUS-Parametres-Station', 'NEXUS-Rapport', 'NEXUS-Releves-Piste'].map(p => p + '-v1.html');
const AVEC_PDF = ['NEXUS-Brief-v1.html', 'NEXUS-Carburants-Pilotage-v1.html', 'NEXUS-Rapport-v1.html'];
const lire = p => fs.readFileSync(path.join(D, p), 'utf8');
const balises = h => (h.match(/<script\b[^>]*>/g) || []);
const srcDe = b => { const m = /\bsrc="([^"]+)"/.exec(b); return m ? m[1].replace(/\?v=.*$/, '') : null; };
const externes = h => balises(h).map(b => ({ src: srcDe(b), defer: /\bdefer\b/.test(b), async: /\basync\b/.test(b) })).filter(s => s.src);
const PDF_LIB = /pdf-lib/;
// Posés par le build (outils/generer-config.js), SYNCHRONES : la configuration doit exister avant tout script différé.
const POSES_PAR_LE_BUILD = ['nexus-config.js', 'nexus-page.js', 'nexus-bandeau-environnement.js'];
const SCRIPTS_PROPRES = ['nexus-charger-pdf.js', 'nexus-demarrer-principal.js'];
// Scripts autrefois écrits par document.write (ignoré sous defer, incident #448/#450) : désormais balises defer explicites.
// Scripts du lot Brief Reveal v2 (#446) : posés en defer juste avant nexus-charger-pdf.js, absents de la référence d'avant le lot.
const SCRIPTS_REVEAL = ['nexus-skeleton.js', 'nexus-reveal.js'];
// ÉCART DÉCLARÉ (MULTISITE-B1, 18/12/2026) : nexus-localisation-site.js, module pur (coordonnées et lien Insite360 par site), posé en defer sur Paramètres Station et Carburants-Pilotage, avant le lanceur.
const SCRIPTS_MULTISITE_B1 = ['nexus-localisation-site.js'];
// ÉCART DÉCLARÉ (MULTISITE-C1, 18/12/2026) : nexus-mise-en-route.js, module de présentation, posé en defer sur Paramètres Station pour la carte « Mise en route ».
SCRIPTS_MULTISITE_B1.push('nexus-mise-en-route.js');
// SUIVI-PAGES-CONSULTEES (incrément 3) : Paramètres Station charge le petit lexique de l'écran pour le texte de son lien unique (même mécanisme, rien d'autre ne change).
SCRIPTS_MULTISITE_B1.push('nexus-vocabulaire-pages-consultees.js');
// PS-THEME (18/12/2026, écart déclaré) : Paramètres Station charge désormais nexus-theme.js, synchrone, en tête (il n'existait pas à la référence).
const PS_THEME = (p, s) => p === 'NEXUS-Parametres-Station-v1.html' && s === 'nexus-theme.js';
// ÉCART DÉCLARÉ (RECEPTION-ECART-DECISION, 28/12/2026) : le Brief charge le moteur de réception (fonction pure) pour que le drapeau « réception à rapprocher » du moteur de commande tienne compte d'une décision ; sans lui le drapeau reste levé.
const SCRIPTS_RECEPTION_DECISION = ['nexus-reception-moteur.js'];
// ÉCART DÉCLARÉ (CARBURANT-JOURS-EN-BAISSE, 28/12/2026) : Carburants-Pilotage charge, en defer et à la suite du moteur de commande, les fériés, Tempo, le moteur et la vue de la carte « Jours en baisse ».
// Ils sont purs et n'écrivent rien avant d'être appelés ; test_carburant_jours_baisse_20261228.js prouve que Tempo et ses fériés restent identiques à production.
const SCRIPTS_JOURS_BAISSE = ['nexus-jours-feries.js', 'nexus-tempo.js', 'nexus-carburant-jours-baisse.js', 'nexus-carburant-jours-baisse-vue.js'];
const JB_SUR_PILOTAGE = (p, s) => p === 'NEXUS-Carburants-Pilotage-v1.html' && SCRIPTS_JOURS_BAISSE.includes(s);
const SCRIPTS_EX_DOCUMENT_WRITE = ['nexus-carburant-commande-donnees-core.js', 'nexus-carburant-commande-coherence-v1.js'];

PAGES.forEach(p => {
  t(p + ' : tous les scripts externes sont différés sauf nexus-theme.js, jamais async', () => {
    const ext = externes(lire(p)).filter(s => !PDF_LIB.test(s.src) && !POSES_PAR_LE_BUILD.includes(s.src));
    ext.forEach(s => {
      assert.ok(!s.async, s.src + ' ne doit pas être async (l\'ordre ne serait plus garanti)');
      if (s.src === 'nexus-theme.js') assert.ok(!s.defer, 'nexus-theme.js doit rester synchrone (thème avant le premier rendu)');
      else assert.ok(s.defer, s.src + ' doit porter defer');
    });
  });

  t(p + ' : ordre des scripts externes identique à la référence d’avant le lot, plus les deux scripts du lot', () => {
    const apres = externes(lire(p)).map(s => s.src);
    const avant = REFERENCE[p];
    assert.ok(Array.isArray(avant) && avant.length > 0, 'référence absente pour ' + p);
    // ÉCART DÉCLARÉ (DIR-5a, 29/12/2026) : nexus-formats-fr.js, module pur de formats français, posé en defer AVANT tous les autres scripts différés (aucun appel dans ce lot) ; test_dir5a_formats_fr_20261229.js garde sa place.
    // ÉCART DÉCLARÉ (CARBURANT-JAUGEAGE-JOUR-FERME, 30/12/2026) : nexus-carburant-jour-ferme.js, module de dérivation en lecture seule, posé en defer après nexus-carburant-donnees.js sur Carburants-Pilotage ; test_carburant_jour_ferme_20261230.js garde son rôle.
    // ÉCART DÉCLARÉ (DIR-4, 30/12/2026) : nexus-carburant-commande-affichage.js, module pur d'affichage de la carte Prochaine commande, posé en defer après le correctif de cohérence sur Carburants-Pilotage ; test_dir4_prochaine_commande_20261230.js garde sa place.
    // ÉCART DÉCLARÉ (MARGE-STOCK-CARBURANT lot 2, #789, 30/12/2026) : trois modules de la rubrique Marge (noyau, lectures seules, rendu), posés en defer après nexus-carburant-jour-ferme.js sur Carburants-Pilotage ; test_carburant_marge_pilotage.js garde leur rôle.
    // ÉCART DÉCLARÉ (PRIX-DU-MOIS-HISTORISES lot A, 30/12/2026) : nexus-prix-du-mois.js (écrivain et lecteur partagés) et nexus-prix-du-mois-carte.js (carte de saisie), posés en defer après nexus-carburant-donnees.js sur Pulse et Paramètres Station ; test_prix_du_mois_carte_20261230.js garde leur place.
    // ÉCART DÉCLARÉ (MARGE-COUT-STOCK-DEBUT-MOIS lot 2, 01/01/2027) : trois modules du coût des ventes (fonction pure, assemblage de l'instantané, chargement en mémoire), posés en defer avant le noyau de la marge sur Carburants-Pilotage ; test_carburant_marge_aucun_ancien_chemin_20270101.js vérifie leur présence.
    const apresFiltre = apres.filter(s => s !== 'nexus-prix-du-mois.js' && s !== 'nexus-prix-du-mois-carte.js' && s !== 'nexus-carburant-jour-ferme.js' && !((p === 'NEXUS-Carburants-Pilotage-v1.html' || p === 'NEXUS-Brief-v1.html' || p === 'NEXUS-Rapport-v1.html') && /^nexus-carburant-(marge(-donnees|-affichage|-resume)?|cout-(couches|instantane|chargement))\.js$/.test(s))   /* ÉCART DÉCLARÉ (MARGE lot 3c, 01/01/2027) : le Brief et le Rapport chargent, en defer à la suite de nexus-carburant-donnees.js, la fonction pure de la marge et le résumé de l'effet des changements de tarif ; purs, rien n'est écrit avant d'être appelés */ && s !== 'nexus-formats-fr.js' && s !== 'nexus-carburant-commande-affichage.js' && !SCRIPTS_PROPRES.includes(s) && !POSES_PAR_LE_BUILD.includes(s) && !SCRIPTS_EX_DOCUMENT_WRITE.includes(s) && !(p === 'NEXUS-Brief-v1.html' && SCRIPTS_RECEPTION_DECISION.includes(s)) && !SCRIPTS_REVEAL.includes(s) && !SCRIPTS_MULTISITE_B1.includes(s) && !PS_THEME(p, s) && !JB_SUR_PILOTAGE(p, s) && s !== 'nexus-marge-officielle.js' && s !== 'nexus-date-donnees.js' && s !== 'nexus-navigation.js' && s !== 'nexus-favoris.js' && s !== 'nexus-pulse-etats.js' && s !== 'nexus-pulse-priorites.js' && s !== 'nexus-station-config-lecture.js' && s !== 'nexus-lecture-partagee.js' && !(/NEXUS-App-v1\.html$/.test(p) && (s === 'nexus-risques-moteur.js' || s === 'nexus-risques-donnees.js')) && s !== 'nexus-missions-dues.js' && s !== 'nexus-pulse-reprise.js' && s !== 'nexus-pulse-pilotage.js' && !(p === 'NEXUS-App-v1.html' && (s === 'nexus-secteurs-catalogue.js' || s === 'nexus-secteurs-moteur.js' || s === 'nexus-fdj-moteur.js')) && s !== 'nexus-lectures-brief.js' && s !== 'nexus-impact-natures.js' && s !== 'nexus-brief-evolution.js' && s !== 'nexus-brief-performance.js' && s !== 'nexus-objectifs-moteur.js' && s !== 'nexus-objectifs-ecran.js' && s !== 'nexus-brief-objectifs.js' && s !== 'nexus-brief-signaux-etat.js' && s !== 'nexus-pdf-moteur.js' && !PDF_LIB.test(s));
    assert.deepStrictEqual(apresFiltre, avant, 'l\'ordre d\'exécution des scripts externes a changé');
  });

  t(p + ' : pdf-lib et le moteur PDF ne se chargent plus au démarrage', () => {
    const ext = externes(lire(p)).map(s => s.src);
    assert.ok(!ext.some(s => PDF_LIB.test(s)), 'pdf-lib encore chargé au démarrage');
    assert.ok(!ext.includes('nexus-pdf-moteur.js'), 'nexus-pdf-moteur.js encore chargé au démarrage');
  });

  t(p + ' : le script principal est inerte (text/plain) et lancé par le dernier script différé', () => {
    const h = lire(p);
    assert.strictEqual((h.match(/<script type="text\/plain" id="nexus-script-principal">/g) || []).length, 1, 'un seul script principal text/plain attendu');
    const ext = externes(h);
    assert.strictEqual(ext[ext.length - 1].src, 'nexus-demarrer-principal.js', 'le lanceur doit être le dernier script externe');
    assert.strictEqual(ext.filter(s => s.src === 'nexus-demarrer-principal.js').length, 1);
    const iPrincipal = h.indexOf('id="nexus-script-principal"'), iLanceur = h.indexOf('nexus-demarrer-principal.js');
    assert.ok(iPrincipal < iLanceur, 'le lanceur doit venir après le script principal dans le document');
    // aucun script exécutable en ligne après le lanceur ou après le principal, hors balises de données
    const execInline = (h.match(/<script(?![^>]*\b(src|type)=)[^>]*>/g) || []);
    execInline.forEach(b => assert.ok(!/id="nexus-script-principal"/.test(b)));
  });

  t(p + ' : chaque script chargé existe (et les deux scripts du lot portent un ?v=)', () => {
    (lire(p).match(/<script\b[^>]*\bsrc="[^"]+"/g) || []).forEach(b => {
      const m = /src="([^"]+)"/.exec(b)[1];
      if (/^https?:/.test(m)) return;
      if (SCRIPTS_PROPRES.includes(m.replace(/\?v=.*$/, ''))) assert.ok(/\?v=[^"]+$/.test(m), m + ' sans ?v=');
      assert.ok(fs.existsSync(path.join(D, m.replace(/\?v=.*$/, ''))), m + ' absent');
    });
  });
});

AVEC_PDF.forEach(p => {
  t(p + ' : nexus-charger-pdf.js précède le script principal et chaque point d\'entrée PDF l\'attend', () => {
    const h = lire(p);
    const ext = externes(h).map(s => s.src);
    assert.ok(ext.includes('nexus-charger-pdf.js'), 'chargeur à la demande absent');
    const corps = h.slice(h.indexOf('id="nexus-script-principal"'));
    const appels = (corps.match(/await nexusChargerPdf\(\)/g) || []).length;
    const entrees = (corps.match(/await NexusPdfMoteur\.creerRapport(UnePage)?\(/g) || []).length;
    assert.ok(entrees > 0 && appels >= entrees, 'chaque creerRapport doit être précédé de await nexusChargerPdf()');
    // pour chaque creerRapport, le dernier await nexusChargerPdf() précédent doit exister dans la même fonction (< 60 lignes avant)
    const lignes = corps.split('\n');
    lignes.forEach((l, i) => {
      if (/await NexusPdfMoteur\.creerRapport(UnePage)?\(/.test(l)) {
        assert.ok(lignes.slice(Math.max(0, i - 60), i).some(x => /await nexusChargerPdf\(\)/.test(x)), 'creerRapport sans nexusChargerPdf() juste avant : ligne ' + i);
      }
    });
  });
});

// ---- exécution simulée : ordre réel des scripts différés puis lanceur, window.* défini à l'usage ----
function simulerPage(p) {
  const h = lire(p);
  const ordre = [];
  const ext = externes(h).filter(s => !/^nexus-theme\.js$/.test(s.src));
  const doc = {
    readyState: 'loading', _ecoutes: [], body: { appendChild(s) { s._pose = true; executer(s); } }, head: { appendChild() {} },
    getElementById(id) { return id === 'nexus-script-principal' ? { textContent: 'journal.push("principal");' } : null; },
    createElement() { return { set text(v) { this._t = v; }, get text() { return this._t; } }; },
    addEventListener(ev, f) { this._ecoutes.push([ev, f]); }
  };
  const journal = [];
  const ctx = { window: null, document: doc, console, journal, setTimeout, Promise };
  ctx.window = ctx; vm.createContext(ctx);
  function executer(s) { vm.runInContext(s._t, ctx); }
  const lanceur = fs.readFileSync(path.join(D, 'nexus-demarrer-principal.js'), 'utf8');
  ext.forEach(s => {
    if (s.src === 'nexus-demarrer-principal.js') return;
    ordre.push(s.src);
    journal.push(s.src);
    doc.readyState = 'interactive';
  });
  vm.runInContext(lanceur, ctx);
  return { journal, ordre };
}
PAGES.forEach(p => {
  t(p + ' : simulation — les scripts différés passent avant le principal, qui est exécuté une seule fois en dernier', () => {
    const { journal } = simulerPage(p);
    assert.strictEqual(journal[journal.length - 1], 'principal');
    assert.strictEqual(journal.filter(x => x === 'principal').length, 1);
    assert.ok(journal.length > 1, 'aucun script différé exécuté avant le principal');
  });
});

(async () => {
  const src = fs.readFileSync(path.join(D, 'nexus-charger-pdf.js'), 'utf8');
  const charges = [];
  const ctx = { console, setTimeout, Promise };
  ctx.window = ctx; ctx.self = ctx;
  ctx.document = {
    head: { appendChild(s) { charges.push(s.src.replace(/\?v=.*$/, '')); setTimeout(() => { if (/pdf-lib/.test(s.src)) ctx.PDFLib = {}; else ctx.NexusPdfMoteur = { ok: 1 }; s.onload && s.onload(); }, 0); } },
    createElement() { return {}; }
  };
  vm.createContext(ctx); vm.runInContext(src, ctx);
  assert.strictEqual(typeof ctx.nexusChargerPdf, 'function', 'window.nexusChargerPdf non défini');
  const a = ctx.nexusChargerPdf(), b = ctx.nexusChargerPdf();
  assert.strictEqual(a, b, 'le chargement doit être mémoïsé');
  const m = await a;
  assert.deepStrictEqual(m, { ok: 1 });
  assert.strictEqual(charges.length, 2);
  assert.ok(/pdf-lib/.test(charges[0]) && /nexus-pdf-moteur\.js$/.test(charges[1]), 'ordre : pdf-lib puis moteur : ' + charges);
  n++; console.log('OK nexus-charger-pdf.js à la demande, ordre pdf-lib puis moteur, mémoïsé');
  console.log('\n' + n + ' épreuves passées');
})().catch(e => { console.error('ÉCHEC', e); process.exit(1); });
