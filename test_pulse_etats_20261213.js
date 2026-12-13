'use strict';
// PULSE-04 (a) : six états en voix unique. Pulse n'a aucun moteur de statut :
// pour les mêmes entrées, le statut de Pulse est celui de Brief (NexusSecteursMoteur).
const assert = require('assert');
const fs = require('fs');
const lire = f => fs.readFileSync(f, 'utf8');
const g = {};
function charger(f) { new Function('window', 'globalThis', lire(f))(g, g); }
// Le moteur de secteurs lit global (window ou globalThis) : on lui donne un même objet.
global.window = g; 
['nexus-boussole-moteur.js', 'nexus-carburant-moteur.js', 'nexus-secteurs-catalogue.js', 'nexus-secteurs-moteur.js', 'nexus-pulse-etats.js'].forEach(f => {
  const fn = new Function('window', 'globalThis', 'global', lire(f)); fn.call(g, g, g, g);
});
const M = g.NexusSecteursMoteur, C = g.NexusSecteursCatalogue, E = g.NexusPulseEtats;
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };

const ACTIFS = C.secteursActifsSite({ type_commerce: 'station-service', secteurs: null });
ok(ACTIFS.statut === 'ok' && ACTIFS.secteurs.length === 5, 'station-service : cinq secteurs au catalogue (Équipe n\'a plus de constructeur), Pulse ajoute Équipe en sixième');
const IDS = ACTIFS.secteurs.map(x => x.id);

const jour = '2026-12-13';
const tempo = (detail, total) => ({ detailOperations: detail, totalJours: total, statutOperations: 'Sous contrôle', constatLitres: null });
const facteurs = (evo, marge) => ({ evolutionReelle: evo, margeReelle: marge, margeOfficielle: null, dateFinPaire: jour, cibleMarge: 0.25 });
const fdj = (n) => ({ nbQuartsControles: n, fraicheur: { mode: 'jour', dateReference: jour }, evolutionCa: 0.02, ecartsTotal: 0 });
const CAS = {
  sain: { jourStation: jour, carburants: null, facteurs: facteurs(0.03, 0.27), margePlusResultat: { nbEcarts: 0, gainPotentiel: 0, candidatTop: null }, fdjResume: fdj(6), constatTempo: tempo(2, 20), controlesVerifyRestants: 0, nbCritiquesCaisse: 0, siteId: 'site-test' },
  surveiller: { jourStation: jour, carburants: null, facteurs: facteurs(-0.04, 0.2), margePlusResultat: { nbEcarts: 4, gainPotentiel: 120, candidatTop: null }, fdjResume: fdj(6), constatTempo: tempo(25, 20), controlesVerifyRestants: 1, nbCritiquesCaisse: 0, siteId: 'site-test' },
  corriger: { jourStation: jour, carburants: null, facteurs: facteurs(-0.2, 0.1), margePlusResultat: { nbEcarts: 9, gainPotentiel: 900, candidatTop: null }, fdjResume: fdj(6), constatTempo: tempo(80, 20), controlesVerifyRestants: 2, nbCritiquesCaisse: 2, siteId: 'site-test' },
  nonMesure: { jourStation: jour, carburants: null, facteurs: null, margePlusResultat: null, fdjResume: null, constatTempo: tempo(0, 0), controlesVerifyRestants: 0, nbCritiquesCaisse: 0, siteId: 'site-test' },
  obsolete: { jourStation: jour, carburants: null, facteurs: facteurs(0.01, 0.26), margePlusResultat: null, fdjResume: { nbQuartsControles: 4, fraicheur: { mode: 'perime', dateReference: '2026-11-20', joursEcoules: 23 }, evolutionCa: null }, constatTempo: tempo(3, 20), controlesVerifyRestants: 0, nbCritiquesCaisse: 0, siteId: 'site-test' },
};
const brief = d => M.construireSecteurs(ACTIFS.secteurs, d);          // la voix de Brief
const pulse = d => E.etatsPulse(brief(d), IDS, { jourStation: d.jourStation, equipeDetail: 'x' });

Object.keys(CAS).forEach(nom => {
  const b = brief(CAS[nom]), p = pulse(CAS[nom]);
  const parId = {}; b.forEach(s => { parId[s.id] = s; });
  const domaines = IDS;
  assert.strictEqual(p.length, 6, nom + ' : six états');
  domaines.forEach(id => {
    const e = p.find(x => x.cle === id);
    assert.ok(e && parId[id], nom + '/' + id + ' : présent');
    assert.strictEqual(e.statut, parId[id].statut, nom + '/' + id + ' : statut de Pulse = statut de Brief');
  });
  const e = p.find(x => x.cle === 'equipe');
  assert.strictEqual(e.statut, 'Non noté', nom + ' : Équipe affichée « Non noté », telle quelle');
  n++; console.log('OK cas « ' + nom + ' » : cinq domaines mesurables identiques à Brief, Équipe « Non noté »');
});

// Les entrées de Brief qui ne font que du texte (risques, alertes inventaire, stock, phrases) ne changent pas l'état.
const enrichi = { ...CAS.corriger, alertesInvOuvertes: 5, alertesInvCritiquesOuvertes: 2, risqueStockTotal: 4000, phrasesRisqueMarge: ['Risque avéré'], phrasesRisqueCaisse: ['Risque caisse'], signauxRisqueMargeQualifies: [{ categorie: 'a', niveau: 'risque_avere' }] };
assert.deepStrictEqual(pulse(enrichi).map(x => x.statut), pulse(CAS.corriger).map(x => x.statut));
ok(true, 'les entrées de texte seul (alertes inventaire, stock, phrases de risque) ne changent aucun état : Pulse peut ne pas les lire');

// Quatre formes distinctes sont bien produites par le jeu de cas (l'épreuve ne porte pas sur un seul état).
const classes = new Set(); Object.keys(CAS).forEach(k => pulse(CAS[k]).forEach(x => classes.add(x.classe)));
ok(['ok', 'attention', 'corriger', 'non-mesure'].every(c => classes.has(c)), 'le jeu de cas couvre sain, à surveiller, à corriger et non mesuré');
const obs = pulse(CAS.obsolete).find(x => x.cle === 'fdj');
ok(obs.statut === 'À actualiser' && obs.classe === 'attention' && obs.donneesLe === '20/11/2026', 'donnée obsolète : « Données du 20/11/2026 », jamais présentée comme saine');

// Un statut inconnu est « Non mesuré », jamais une pastille muette ni un état sain.
ok(E.libelleStatut('Inventé') === 'Non mesuré' && E.classeStatut('Inventé') === 'non-mesure', 'statut inconnu : « Non mesuré »');
ok(E.libelleStatut('Données insuffisantes') === 'Non mesuré' && E.libelleStatut('Non évaluée') === 'Non mesuré', 'données insuffisantes et non évaluée : « Non mesuré »');
ok(E.libelleStatut('Sous contrôle') === 'Sous contrôle' && E.libelleStatut('À corriger') === 'À corriger', 'un statut mesuré garde le mot de Brief');
// Un secteur absent du moteur n'est jamais présenté comme sain.
const sansFdj = E.etatsPulse(brief(CAS.sain).filter(s => s.id !== 'fdj'), IDS, {});
ok(sansFdj.find(x => x.cle === 'fdj').classe === 'non-mesure' && sansFdj.find(x => x.cle === 'fdj').statut === null, 'secteur absent : « Non mesuré », pas sain');

// MUTANTS : Pulse recalcule son propre statut. L'épreuve doit rougir.
function egalite(fabrique, d) {
  const b = brief(d); const p = fabrique(d);
  return b.every(s => { const e = p.find(x => x.cle === s.id); return e && e.statut === s.statut; });
}
const vraie = d => pulse(d);
ok(Object.keys(CAS).every(k => egalite(vraie, CAS[k])), 'voix unique : égalité tenue sur les cinq cas');
const mutantRecalcule = d => pulse(d).map(x => (x.cle === 'commerce' ? { ...x, statut: g.NexusBoussoleMoteur.statutCommerce(d.facteurs) } : x));
ok(Object.keys(CAS).some(k => !egalite(mutantRecalcule, CAS[k])), 'mutant « Pulse recalcule Commerce avec son propre statut » : détecté');
const mutantSain = d => pulse(d).map(x => (x.classe === 'non-mesure' && x.cle !== 'equipe' ? { ...x, statut: 'Sous contrôle', classe: 'ok' } : x));
ok(Object.keys(CAS).some(k => !egalite(mutantSain, CAS[k])), 'mutant « non mesuré lu comme sain » : détecté');
const mutantEquipe = d => pulse(d).map(x => (x.cle === 'fdj' ? { ...x, statut: 'Sous contrôle' } : x));
ok(Object.keys(CAS).some(k => !egalite(mutantEquipe, CAS[k])), 'mutant « FDJ de Pulse forcé » : détecté');

// Câblage : la page n'a plus de recomposition de statut par domaine.
const APP = lire('NEXUS-App-v1.html');
ok(!/function construireAxes\b/.test(APP) && !/EMOJI_STATUT_AXE/.test(APP) && !/COULEUR_FICHE_STATUT/.test(APP), 'construireAxes, la table d\'emoji et la table de couleurs ont disparu');
ok(/NexusPulseEtats\.etatsPulse\(/.test(APP) && /NexusSecteursMoteur\.construireSecteurs\(/.test(APP), 'les états passent par NexusSecteursMoteur puis NexusPulseEtats');
ok(!/statutCarburants\.statut/.test(APP.slice(APP.indexOf('function construireEtatsDomaines'), APP.indexOf('function renderAxesEntreprise'))), 'aucun statut carburants recomposé dans la construction des états');
// Les entrées passées au moteur sont celles de Brief (même liste de champs pour les statuts).
const BRIEF = lire('NEXUS-Brief-v1.html');
const appel = APP.slice(APP.indexOf('NexusSecteursMoteur.construireSecteurs('), APP.indexOf('NexusSecteursMoteur.construireSecteurs(') + 700);
['jourStation', 'carburants', 'facteurs', 'margePlusResultat', 'fdjResume', 'constatTempo', 'controlesVerifyRestants', 'nbCritiquesCaisse'].forEach(k => {
  assert.ok(new RegExp('\\b' + k + '\\b').test(appel), 'Pulse passe ' + k);
  assert.ok(new RegExp('\\b' + k + '\\b').test(BRIEF.slice(BRIEF.indexOf('const secteurs = NexusSecteursMoteur.construireSecteurs('), BRIEF.indexOf('const secteurs = NexusSecteursMoteur.construireSecteurs(') + 1200)), 'Brief passe ' + k);
});
ok(true, 'Pulse passe au moteur les huit entrées qui font les statuts, comme Brief');
ok(/class="axe-point axe-point-\$\{a\.classe\}"/.test(APP) && !/[\u{1F7E0}-\u{1F7E2}⚪⚫]/u.test(APP.slice(APP.indexOf('function renderAxesEntreprise'), APP.indexOf('function renderEntrepriseAujourdhui'))), 'pastilles CSS, aucun emoji fonctionnel dans les états');
ok(!/innerHTML\s*=\s*[^;]*\ba\.detail\b(?!\))/.test(APP.slice(APP.indexOf('function renderAxesEntreprise'), APP.indexOf('function renderEntrepriseAujourdhui'))) && /echapTexte\(a\.detail\)/.test(APP), 'le détail d\'un état est échappé avant d\'entrer dans le DOM');
// Lectures ajoutées : exactement les trois listées dans la PR.
const lect = APP.slice(APP.indexOf('PULSE-04 (a), voix unique : trois lectures'), APP.indexOf('PULSE-04 (a), voix unique : trois lectures') + 700);
ok((lect.match(/chargerSecteursSite|chargerCandidatsFdj|chargerCandidatsCaisse/g) || []).length === 3, 'trois lectures ajoutées et seulement trois : sites, résumé FDJ, écarts de caisse');
console.log(n + ' épreuves OK');
