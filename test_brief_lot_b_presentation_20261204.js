// Lot B du Brief v4 (fiche #392 §8, §11, §17.3, §23 ; GO du gérant 04/12/2026) : présentation seule. Aucun calcul : les fonctions de rendu lisent
// les lectures du lot A. Vrais moteurs, rendu exécuté, données fictives, aucun réseau.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
let echecs = 0, ok = 0;
const t = (nom, fn) => { try { fn(); ok++; console.log('  ok   ' + nom); } catch (e) { echecs++; process.exitCode = 1; console.log('  FAIL ' + nom + '\n       ' + e.message); } };
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const MOTEURS = ['nexus-marge-officielle.js', 'nexus-carburant-moteur.js', 'nexus-boussole-moteur.js', 'nexus-secteurs-catalogue.js', 'nexus-secteurs-moteur.js', 'nexus-lectures-brief.js'];

function extraire(page) {
  const main = /<script type="text\/plain" id="nexus-script-principal">([\s\S]*?)<\/script>\s*<script defer src="nexus-demarrer/.exec(page)[1];
  const a = main.indexOf('  const ICONE_SECTEUR ='), c = main.indexOf('  function etatStatut'), d = main.indexOf('\n  }\n', c) + 4;
  const h = main.indexOf('  function renderHeroEtSynthese'), e = main.indexOf('  // Bloc C — "Ce qui a changé"');
  assert.ok(a > 0 && c > a && d > c && h > 0 && e > h, 'repères du Brief introuvables');
  return main.slice(a, d) + '\n' + main.slice(h, e);
}
function monter(page) {
  const g = { console }; g.window = g; g.globalThis = g; vm.createContext(g);
  MOTEURS.forEach(f => vm.runInContext(lire(f), g, { filename: f }));
  g.NexusIcones = { img: (id) => `<i data-icone="${id}"></i>` };
  g.NexusBadgeEtat = { neutre: x => `<b class="neutre">${x}</b>`, gravite: (n, o) => `<b class="grav-${n}">${(o && o.libelle) || n}</b>`, traitement: (n, o) => `<b class="trait">${(o && o.libelle) || n}</b>` };
  g.NOM_ECRAN = {};
  vm.runInContext(extraire(page) + '\nthis.renderHeroEtSynthese = renderHeroEtSynthese; this.renderBoussole = renderBoussole;', g, { filename: 'brief-rendu' });
  return g;
}
const ENT = [['carburants', 'Carburants', 'NEXUS-Carburants-Pilotage-v1.html'], ['commerce', 'Commerce', 'NEXUS-Produits-v1.html'], ['marge', 'Marge', 'NEXUS-Produits-v1.html'], ['fdj', 'FDJ', 'NEXUS-FDJ-Analyse-v1.html'], ['operations', 'Opérations', 'NEXUS-Verify-v1.html']]
  .map(([id, label, cible]) => ({ id, label, icone: id, cible }));
const sain = { gazole: { statut: 'Sous contrôle' }, sp95: { statut: 'Sous contrôle' } };
const donnees = (m) => { const d = {
  jourStation: '2026-12-03',
  carburants: { controle: { aucunReleve: false, parCarburant: sain }, evolution: 0.01, fraicheur: { mode: 'jour' } },
  facteurs: { margeReelle: 0.30, cibleMarge: 0.28, evolutionReelle: 0.01, dateFinPaire: '2026-11-22', margeOfficielle: { etat: 'ok', taux: 0.30, mois: '2026-11', fin: '2026-11-30', joursCouverts: 30, joursDuMois: 30 } },
  margePlusResultat: { nbEcarts: 0, gainPotentiel: 0 }, finPeriodeMargePlus: '2026-11-30',
  fdjResume: { nbQuartsControles: 14, caGrattage: 5000, evolutionCa: 0.01, nbEcarts: 0, fraicheur: { mode: 'jour' } },
  constatTempo: { totalJours: 20, detailOperations: 4, dernierJourExploitableLe: '2026-12-02' },
  controlesVerifyRestants: 0, nbCritiquesCaisse: 0, alertesInvOuvertes: 0, alertesInvCritiquesOuvertes: 0, risqueStockTotal: 0,
  phrasesRisqueMarge: [], phrasesRisqueCaisse: [], signauxRisqueMargeQualifies: [], domaineEquipe: null, seuilMinPointages: 5 };
  return m ? m(d) : d; };
function rendre(g, m) {
  const secteurs = g.NexusSecteursMoteur.construireSecteurs(ENT, donnees(m));
  const brief = { axes: secteurs.map(s => ({ ...s, nom: s.label })), decisions: [], lectures: g.NexusLecturesBrief.construire(secteurs), periodeLabel: 'Période analysée : 1 nov. – 30 nov.', synthese: 'Synthèse.' };
  return { hero: g.renderHeroEtSynthese(brief), grille: g.renderBoussole(brief), brief };
}

function epreuves(page, nom) {
  const g = monter(page);
  const stable = rendre(g), ctrl = rendre(g, d => { d.constatTempo.detailOperations = 30; d.nbCritiquesCaisse = 2; return d; });
  const partiel = rendre(g, d => { d.fdjResume = { nbQuartsControles: 0 }; d.carburants = null; d.facteurs.cibleMarge = null; return d; });
  t(nom + 'en-tête : titre, date, fiabilité en une ligne', () => {
    assert.ok(/<h2 class="brief-titre">Brief du jour<\/h2>/.test(stable.hero));
    assert.ok(/<header class="brief-hero brief-entete">/.test(stable.hero), 'le banc de fumée cherche #briefRoot .brief-hero (reference.json)');
    assert.ok(/Période analysée/.test(stable.hero) && /5 secteurs sur 5 mesurés/.test(stable.hero));
    assert.ok(/3 secteurs sur 5 mesurés/.test(partiel.hero) && /dimensions? non mesurée/.test(partiel.hero));
  });
  t(nom + 'trois lectures en trois cartes ; Maîtrise en tête quand une anomalie est confirmée, badge de gravité', () => {
    const ordre = h => [...h.matchAll(/id="lecture-(\w+)"/g)].map(m => m[1]).join();
    assert.strictEqual(ordre(stable.hero), 'performance,maitrise,fiabilite');
    assert.strictEqual(ordre(ctrl.hero), 'maitrise,performance,fiabilite');
    assert.ok(/grav-critique/.test(ctrl.hero) && /lecture-alerte/.test(ctrl.hero));
    assert.ok(!/grav-critique/.test(stable.hero) && !/lecture-alerte/.test(stable.hero));
  });
  t(nom + 'aucune note globale ni « /100 » visible dans l\'en-tête ni sur la face des cartes secteur', () => {
    assert.ok(!/\/100/.test(stable.hero));
    const faces = stable.grille.replace(/<details[\s\S]*?<\/details>/g, '');
    assert.ok(!/\/100/.test(faces), 'une note sur 100 est visible sur une carte');
  });
  t(nom + 'illustration absente : aucun carré vide à côté du titre (l\'image qui ne charge pas est masquée)', () => {
    assert.ok(/addEventListener\('error'[\s\S]{0,200}\.lecture-icone[\s\S]{0,80}style\.display = 'none'/.test(lire('NEXUS-Brief-v1.html')));
  });
  t(nom + 'carte secteur : chiffre métier avec unité, maîtrise, date réelle, statut, lien Détails vers une vraie page', () => {
    const g2 = stable.grille;
    assert.ok(/\+1,0 % en volume sur 7 jours/.test(g2) && />30,0 %</.test(g2) && /objectif 28 %, novembre 2026/.test(g2), 'Marge : le taux seul est le chiffre principal, objectif et période en ligne secondaire');
    assert.ok(!/<span class="secteur-chiffre">[^<]*objectif/.test(g2), 'la phrase entière n\'est plus le chiffre en mono');
    assert.ok(/Données au 03\/12/.test(g2) && /Données au 22\/11/.test(g2) && /Données au 30\/11/.test(g2));
    for (const e of ENT) assert.ok(new RegExp('<a href="' + e.cible.replace(/\./g, '\\.') + '" class="secteur-lien">Détails').test(g2), 'lien Détails absent pour ' + e.id);
    assert.strictEqual((g2.match(/class="secteur-lien"/g) || []).length, 5);
    assert.ok(!/Équipe/.test(g2), 'aucune carte Équipe');
  });
  t(nom + 'états : secteur non mesuré grisé avec sa raison, jamais un zéro ; Commerce garde sa maîtrise « non mesurée »', () => {
    assert.strictEqual((partiel.grille.match(/secteur-grise/g) || []).length, 2);
    assert.ok(/class="secteur-raison"/.test(partiel.grille));
    assert.ok(/objectif à définir/.test(partiel.grille));
    assert.ok(/non mesurée/.test(stable.grille));
  });
  t(nom + 'une seule formulation de couverture : celle de la fiabilité (plus de « analysés · complets · partiels » au-dessus des cartes)', () => {
    assert.ok(!/analysés|complets?\b|partiels?\b/.test(stable.grille.replace(/<details[\s\S]*?<\/details>/g, '')), 'deuxième formulation de la couverture');
    assert.ok(/secteurs? sur 5 mesurés?/.test(stable.hero));
  });
  t(nom + 'le détail (cause, décision, notes) descend dans un repli : rien n\'est supprimé', () => {
    assert.strictEqual((stable.grille.match(/<details class="secteur-repli">/g) || []).length, 5);
    assert.ok(/Cause principale/.test(stable.grille) && /Décision liée/.test(stable.grille) && /Note d'activité \(détail\)/.test(stable.grille));
  });
  t(nom + 'une seule voix pour le potentiel Marge : le gain est sur la ligne Potentiel, jamais dans la ligne Maîtrise', () => {
    const m = rendre(g, d => { d.margePlusResultat = { nbEcarts: 3, gainPotentiel: 540 }; return d; });
    const carte = /<article class="secteur-carte[^"]*" id="axe-2"[\s\S]*?<\/article>/.exec(m.grille)[0];
    assert.ok(/Potentiel[\s\S]*gain potentiel estimé 540 €/.test(carte));
    const maitrise = /Maîtrise<\/span><span class="secteur-texte">([^<]*)</.exec(carte)[1];
    assert.ok(!/€|potentiel/.test(maitrise), 'le gain figure dans la ligne Maîtrise : ' + maitrise);
  });
}
function charte(page, nom) {
  t(nom + 'charte du lot : jetons seulement, rayons 12 et 8 px, cibles de 44 px, aucun emoji, Jour et Nuit par nexus-theme.js', () => {
    const css = /LOT B \(Brief v4\)[\s\S]*?\/\* SECTION generic \*\//.exec(page)[0];
    assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(css), 'couleur en dur dans le CSS du lot');
    assert.ok(!/(linear|radial)-gradient|text-shadow|box-shadow/.test(css), 'dégradé ou ombre décorative');
    const hero = /\.brief-hero\{[^}]*\}/.exec(page)[0];
    assert.ok(/border-radius:12px/.test(hero) && !/gradient|shadow/.test(hero), 'en-tête : rayon 12 px, ni dégradé ni ombre');
    assert.ok(/\.lecture-carte\{[^}]*border-radius:12px/.test(css) && /\.secteur-carte\{[^}]*border-radius:12px/.test(css));
    assert.ok(/\.secteur-lien\{[^}]*min-height:44px/.test(css) && /\.secteur-repli summary\{[^}]*min-height:44px/.test(css));
    assert.ok(/@media \(min-width:1024px\)/.test(css) && /grid-template-columns:repeat\(3/.test(css), 'disposition 1280 absente');
    assert.ok(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(css));
    assert.ok(/<script src="nexus-theme\.js[^"]*"><\/script>/.test(page));
    assert.ok(!/animation|transition/.test(css), 'aucun mouvement écrit à la main dans le lot');
  });
  t(nom + 'U3 : une seule ponctuation finale dans la phrase « Marge non évaluée » de l\'Accueil', () => {
    const app = lire('NEXUS-App-v1.html');
    assert.ok(!/mentionSansCible/.test(app), 'PULSE-04 (a) : la phrase Marge de l\'Accueil vient désormais du moteur de secteurs (voix unique), plus d\'une phrase écrite dans la page');
    const mention = /MENTION_NON_EVALUE = '((?:[^'\\]|\\.)*)'/.exec(lire('nexus-cible-marge.js'))[1].replace(/\\'/g, "'");
    const phrase = 'Marge réelle : 30,0 %' + ' — ' + mention.replace(/\.$/, '') + '.';
    assert.ok(/par famille\.$/.test(phrase) && !/\.\.$/.test(phrase));
  });
}
const page = lire('NEXUS-Brief-v1.html');
epreuves(page, ''); charte(page, '');

const mutants = [
  ['note sur 100 rétablie sur la carte', p => p.replace("<span class=\"secteur-etiquette\">Performance</span>", "<span class=\"secteur-etiquette\">Performance 62/100</span>")],
  ['lien Détails supprimé', p => p.replace('class="secteur-lien">Détails', 'class="secteur-lien-x">Aller')],
  ['ordre des lectures figé', p => p.replace('const cartes = L.ordre.map(', "const cartes = ['performance', 'maitrise', 'fiabilite'].map(")],
  ['gain remis dans la ligne Maîtrise', p => p.replace("${echapper(maitTxt)}${aConfirmer", "${echapper(maitTxt)} ${echapper(potentiel)}${aConfirmer")],
  ['deuxième formulation de la couverture rétablie', p => p.replace('<h2 class="section-title" id="secteurs-titre"><span>Vos secteurs</span></h2>', '<h2 class="section-title" id="secteurs-titre"><span>Vos secteurs</span> <span class="badge badge-real">5 analysés · 2 complets</span></h2>')],
  ['détail supprimé au lieu de replié', p => p.replace('<details class="secteur-repli">', '<div class="secteur-repli">').replace('</details>', '</div>')],
  ['couleur en dur dans le CSS du lot', p => p.replace('.lecture-alerte{border-color:var(--red);}', '.lecture-alerte{border-color:#F0575A;}')],
  ['cible tactile réduite', p => p.replace('.secteur-lien{display:inline-flex; align-items:center; min-height:44px;', '.secteur-lien{display:inline-flex; align-items:center; min-height:24px;')],
  ['double point de l\'Accueil rétabli', null],
];
for (const [nom, fab] of mutants) {
  let rouge = false; const log = console.log; console.log = () => {}; const avant = [echecs, ok];
  try {
    if (!fab) { const app = lire('NEXUS-App-v1.html'); const mut = app.replace('.replace(/\\.$/, \'\') : \'\'}.`', ' : \'\'}.`'); assert.notStrictEqual(mut, app);
      const orig = lire; // la retouche U3 lit NEXUS-App-v1.html : on la juge sur la source mutée
      const aOk = /mentionSansCible\(cibleRes, role\)\.replace\(\/\\\.\$\/, ''\) : ''\}\.`/.test(mut); rouge = !aOk; }
    else { const mut = fab(page); assert.notStrictEqual(mut, page, 'mutant sans effet'); epreuves(mut, ''); charte(mut, ''); rouge = echecs > avant[0]; }
  } catch (e) { rouge = true; }
  console.log = log; echecs = avant[0]; ok = avant[1]; process.exitCode = echecs ? 1 : 0;
  t('mutant rougit : ' + nom, () => assert.ok(rouge, 'aucune épreuve n\'a rougi'));
}
console.log(echecs ? echecs + ' échec(s)' : 'Tout est vert (' + ok + ' épreuves)');
