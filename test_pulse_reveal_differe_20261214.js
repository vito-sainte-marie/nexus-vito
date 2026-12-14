// Lot 6 (décision du gérant du 14/12/2026, option A de la fiche) : Pulse, squelette à la forme finale, Tempo en premier,
// « Opérations en cours à la station » lu après la synthèse et les priorités. Présentation seulement : aucun calcul changé.
'use strict';
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }

const APP = lire('NEXUS-App-v1.html');

function verifierStructure(src) {
  const res = [];
  const tete = src.slice(0, src.indexOf('</head>'));
  const iCss = src.indexOf('nexus-skeleton.css'), iSk = src.indexOf('nexus-skeleton.js'), iRv = src.indexOf('nexus-reveal.js'), iDem = src.indexOf('nexus-demarrer-principal.js');
  res.push(['composants du Brief (CH-1) chargés avant le démarrage : nexus-mouvement.css, nexus-skeleton.css, nexus-skeleton.js, nexus-reveal.js',
    /nexus-mouvement\.css/.test(tete) && iCss > 0 && iCss < src.indexOf('</head>') && iSk > 0 && iRv > iSk && iDem > iRv]);
  const carte = src.slice(src.indexOf('<div class="entreprise-card'), src.indexOf('<aside class="pulse-pilotage"'));
  res.push(['la carte est une section de squelette posée dès le premier rendu (data-state="wait", aria-busy, nom pour les lecteurs d\'écran)',
    /<div class="entreprise-card nsk-sec" id="entrepriseCard" data-racine data-state="wait" aria-busy="true" aria-label="[^"]+">/.test(carte)]);
  res.push(['synthèse : fantôme de paragraphe ; axes : six fantômes ; priorités : trois fantômes',
    /id="entrepriseSynthese"/.test(carte) && /class="entreprise-synthese nsk" data-k="para" id="entrepriseSynthese"/.test(carte)
    && (carte.match(/class="entreprise-axe nsk" data-k="block" aria-hidden="true"/g) || []).length === 6
    && (carte.match(/<li><span class="priorites-ligne nsk" data-k="block" aria-hidden="true">/g) || []).length === 3]);
  res.push(['les fantômes des axes ne sont ni des boutons ni des liens (aucune cible cliquable ajoutée)', !/<button[^>]*nsk/.test(carte) && !/<a [^>]*class="[^"]*nsk/.test(carte)]);
  res.push(['opérations en cours : section de squelette, masquée tant que rien n\'est lu', /<div class="reprise-bloc nsk-sec" id="entrepriseReprise" data-state="wait" aria-busy="true" aria-label="Opérations en cours à la station" hidden>/.test(carte)]);
  res.push(['aucune animation, transition ni image-clé écrite à la main dans la carte (tout vient de nexus-mouvement.css et nexus-skeleton.css)', !/animation|transition|@keyframes|requestAnimationFrame/.test(carte)]);
  return res;
}
function verifierChargement(src) {
  const res = [];
  const i = src.indexOf('async function initPosteManager'), corps = src.slice(i, src.indexOf('// Pointage du manager (24/07/2026'));
  const iTempo = corps.indexOf('const lectureTempo = NexusConseillerDonnees.chargerConstatTempo('), iFuseau = corps.indexOf('NexusStation.fuseauDeLaStation(SITE_HOME)');
  res.push(['Tempo (la lecture la plus longue) part en premier, avant même le fuseau de la station', iTempo > 0 && iFuseau > 0 && iTempo < iFuseau]);
  const iAll = corps.indexOf('await Promise.all(['), tout = corps.slice(iAll, corps.indexOf(']);', iAll));
  res.push(['le premier lot contient Tempo et aucune reprise', /\blectureTempo,/.test(tout) && !/Reprise/.test(tout) && !/chargerConstatTempo/.test(tout)]);
  const iRend = corps.indexOf('renderOutilsGrid({'), iFin = corps.indexOf('finPremierLot();'), iDiff = corps.indexOf('chargerRepriseDifferee();');
  res.push(['le premier écran est révélé après son rendu, puis seulement les opérations en cours sont lues', iRend > 0 && iFin > iRend && iDiff > iFin]);
  res.push(['échec du premier lot : l\'état erreur du composant est posé (jamais un squelette éternel)', /echecPremierLot\(e\);\s*throw e;/.test(corps)]);
  res.push(['les jalons du rapport ?diag=perf portent le nombre de requêtes parties avant la synthèse', /marque\('nexus:pulse-synthese'\)/.test(corps) && /joindre\('requetesAvantSynthese'/.test(corps)]);
  const diff = src.slice(src.indexOf('function chargerRepriseDifferee'), src.indexOf('function renderReprise'));
  res.push(['le bloc des opérations en cours n\'est jamais montré avant qu\'on sache s\'il y a quelque chose à dire', /bloc\.hidden = true;/.test(diff) && !/bloc\.hidden = false/.test(diff)]);
  const iSig = corps.indexOf("NexusRisquesDonnees.chargerSignauxSite(nexusClient, SITE_HOME"), iFinLot = corps.indexOf('finPremierLot();');
  res.push(['les signaux de risque sont lus APRÈS le premier écran (second lot), jamais dans le premier', iSig > iFinLot && iFinLot > 0 && !/chargerSignauxSite/.test(tout)]);
  res.push(['premier rendu avec la maîtrise de la Marge en attente, puis une seule mise à jour avec les signaux (axe ouvert conservé)', /renderEntrepriseAujourdhui\(\{ \.\.\.argsEntreprise, signauxEnAttente: true \}\)/.test(corps) && /signauxEnAttente: false, garderAxe: true/.test(corps)]);
  res.push(['l\'axe en attente est un fantôme non cliquable (seuls les boutons reçoivent le clic)', src.includes("a.classe === 'attente' ? '<span class=\"entreprise-axe nsk\"") && src.includes("querySelectorAll('button.entreprise-axe')")]);
  const rEntreprise = src.slice(src.indexOf('function renderEntrepriseAujourdhui'), src.indexOf('// Carte Tempo — lot G8'));
  res.push(['le rendu de la synthèse ne reçoit ni ne rend plus aucune reprise', !/repris/i.test(rEntreprise) || !/construireReprise|renderReprise\(/.test(rEntreprise)]);
  return res;
}
function groupe(res) { res.forEach(([m, c]) => ok(c, m)); }

console.log('Pulse : squelette, Tempo en premier, opérations en cours différées (14/12/2026)');
groupe(verifierStructure(APP));
groupe(verifierChargement(APP));

// ---- comportement de la lecture différée, avec les vrais modules de calcul ----
function essai(options) {
  const o = Object.assign({ fdj: [], inv: [], tour: [], jour: '2026-12-14', panne: null }, options || {});
  const g = {}; new Function('window', 'globalThis', lire('nexus-pulse-reprise.js')).call(g, g, g);
  const appels = [];
  const ul = { innerHTML: '' }, bloc = {};
  const doc = { getElementById: (id) => (id === 'entrepriseReprise' ? bloc : id === 'entrepriseRepriseListe' ? ul : null) };
  const etatsUl = []; const visibilites = [];
  Object.defineProperty(bloc, 'hidden', { get() { return this._h; }, set(v) { this._h = v; visibilites.push(v); }, configurable: true }); bloc._h = true;
  const sk = { charge: (el, f) => { etatsUl.push(ul.innerHTML); return Promise.resolve().then(f); } };
  const charge = (nom, val) => async (c, site, jour) => { appels.push([nom, site, jour]); if (o.panne === nom || (nom !== 'tour' && jour == null)) return null; return val; };
  const NexusAppDonnees = { chargerRepriseFdj: charge('fdj', o.fdj), chargerRepriseInventaire: charge('inv', o.inv), chargerRepriseTournees: charge('tour', o.tour) };
  const src = APP.slice(APP.indexOf('function chargerRepriseDifferee'), APP.indexOf('function renderEntrepriseAujourdhui'));
  const echapTexte = (t) => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const f = new Function('document', 'window', 'NexusAppDonnees', 'NexusPulseReprise', 'nexusAujourdhuiStation', 'nexusClient', 'SITE_HOME', 'FUSEAU_STATION', 'echapTexte', 'iconeModuleParLien', 'console', src + '\nreturn chargerRepriseDifferee;')(
    doc, { NexusSkeleton: sk }, NexusAppDonnees, g.NexusPulseReprise, async () => o.jour, {}, 'S1', 'America/Martinique', echapTexte, () => '', { error(...a) { throw new Error(a.map(String).join(' ')); } });
  return { f, appels, ul, bloc, etatsUl, visibilites };
}
(async () => {
  let e = essai();
  await e.f();
  ok(e.bloc.hidden === true && e.etatsUl[0] === '', 'pendant la lecture, le bloc reste caché (aucune place prise)');
  ok(e.appels.length === 3 && e.appels.every((a) => a[1] === 'S1') && e.appels.filter((a) => a[0] !== 'tour').every((a) => a[2] === '2026-12-14'), 'les trois mêmes lectures partent, pour la même station et le même jour');
  ok(e.bloc.hidden === true && e.ul.innerHTML === '' && e.visibilites.every((v) => v === true), 'rien à reprendre : le bloc n\'est jamais rendu visible (aucun décalage de mise en page)');

  e = essai({ fdj: [{ id: 'f1', date: '2026-12-12', quart: 'quart1', statut: 'brouillon', ouvert_le: '2026-12-12T10:00:00.000Z', created_at: '2026-12-12T09:00:00.000Z' }] });
  await e.f();
  ok(e.bloc.hidden === false && /priorites-ligne/.test(e.ul.innerHTML) && !/nsk/.test(e.ul.innerHTML), 'une opération en cours (FDJ de la veille) : le bloc s\'affiche avec sa ligne, le squelette a disparu');

  e = essai({ panne: 'fdj', inv: [{ id: 'i1', date: '2026-12-10', quart: 'Q1', statut: 'ouvert' }] });
  await e.f();
  ok(/indisponible/.test(e.ul.innerHTML) && e.bloc.hidden === false, 'une lecture en échec (null) est dite indisponible, jamais « rien à reprendre »');

  e = essai({ jour: null });
  await e.f();
  ok(e.appels.filter((a) => a[0] !== 'tour').every((a) => a[2] === null) && e.bloc.hidden === false && /indisponible/.test(e.ul.innerHTML), 'jour de la station indéterminé : les lectures partent sans jour et le bloc le dit (indisponible), comme avant');

  // ---- la maîtrise de la Marge attend les signaux : jamais « non mesuré » pendant l'attente ----
  {
    const g2 = {}; g2.window = g2;
    ['nexus-boussole-moteur.js', 'nexus-carburant-moteur.js', 'nexus-risques-moteur.js', 'nexus-secteurs-catalogue.js', 'nexus-secteurs-moteur.js', 'nexus-pulse-etats.js'].forEach((f) => new Function('window', 'globalThis', lire(f)).call(g2, g2, g2));
    const ids = ['commerce', 'marge'];
    const F = { evolutionReelle: -0.049, margeReelle: 0.249, cibleMarge: null, dateFinPaire: '2026-11-30', margeOfficielle: { etat: 'ok', mois: '2026-11', fin: '2026-11-30' } };
    const sec = g2.NexusSecteursMoteur.construireSecteurs(ids.map((id) => ({ id, label: id, icone: '•', cible: null })), { jourStation: '2026-12-14', facteurs: F, siteId: 'S' });
    const attente = g2.NexusPulseEtats.etatsPulse(sec, ids, { jourStation: '2026-12-14', enAttente: ['marge'] });
    const marge = attente.find((x) => x.cle === 'marge'), commerce = attente.find((x) => x.cle === 'commerce');
    ok(marge.classe === 'attente' && marge.libelle === 'Lecture en cours', 'Marge en attente des signaux : « Lecture en cours » (squelette), pas un statut');
    const synth = g2.NexusPulseEtats.synthese(attente);
    ok(!/Non mesuré : [^.]*Marge/.test(synth.texte) && /Lecture en cours : Marge\./.test(synth.texte) && synth.forme !== 'sain', 'la synthèse pendant l\'attente ne dit jamais « non mesuré » ni « sain » pour la Marge : ' + synth.texte);
    ok(commerce.classe === 'mesure', 'les autres domaines ne bougent pas pendant l\'attente (Commerce : performance mesurée)');
    const apres = g2.NexusPulseEtats.etatsPulse(sec, ids, { jourStation: '2026-12-14', enAttente: [] });
    ok(apres.find((x) => x.cle === 'marge').classe !== 'attente', 'après lecture : plus d\'état en attente, la Marge dit son état');
  }

  // ---- mutants ----
  const mutants = [
    ['les reprises reviennent dans le premier lot', (s) => s.replace('      lectureTempo,\n', '      lectureTempo,\n      NexusAppDonnees.chargerRepriseFdj(nexusClient, SITE_HOME, null),\n'), verifierChargement],
    ['Tempo part après le fuseau', (s) => s.replace('const lectureTempo = NexusConseillerDonnees.chargerConstatTempo(nexusClient, SITE_HOME, { partage: true });', '').replace('const [\n      { candidats, facteurs, cibleRes },', 'const lectureTempo = NexusConseillerDonnees.chargerConstatTempo(nexusClient, SITE_HOME, { partage: true });\n    const [\n      { candidats, facteurs, cibleRes },'), verifierChargement],
    ['le premier lot n\'est jamais révélé', (s) => s.replace('    finPremierLot();\n', ''), verifierChargement],
    ['le bloc est montré pendant la lecture', (s) => s.replace('bloc.hidden = true;\n    const lire', 'bloc.hidden = false;\n    const lire'), verifierChargement],
    ['les signaux reviennent dans le premier lot', (s) => s.replace('      lectureTempo,\n', '      lectureTempo,\n      NexusRisquesDonnees.chargerSignauxSite(nexusClient, SITE_HOME, {}),\n'), verifierChargement],
    ['plus de rendu en attente de la Marge', (s) => s.replace('signauxEnAttente: true }', 'signauxEnAttente: false }'), verifierChargement],
    ['la carte n\'a plus son squelette posé au premier rendu', (s) => s.replace('class="entreprise-card nsk-sec" id="entrepriseCard" data-racine data-state="wait"', 'class="entreprise-card nsk-sec" id="entrepriseCard"'), verifierStructure],
    ['animation écrite à la main dans la carte', (s) => s.replace('<div class="entreprise-synthese nsk" data-k="para" id="entrepriseSynthese">', '<div class="entreprise-synthese nsk" data-k="para" id="entrepriseSynthese" style="transition:opacity 1s">'), verifierStructure],
    ['un fantôme d\'axe devient un bouton', (s) => s.replace('<span class="entreprise-axe nsk" data-k="block" aria-hidden="true">', '<button class="entreprise-axe nsk" data-k="block" aria-hidden="true">'), verifierStructure],
  ];
  for (const [nom, mut, verif] of mutants) {
    const m = mut(APP); if (m === APP) throw new Error('le mutant « ' + nom + ' » ne change rien');
    ok(verif(m).some(([, c]) => !c), 'mutant « ' + nom + ' » : détecté');
  }
  console.log(n + ' épreuves');
})().catch((err) => { console.error(err && err.stack || err); process.exitCode = 1; });
