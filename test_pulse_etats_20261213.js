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
  // Statuts réellement affichés par Brief en Production le 13/12 : Commerce « Maîtrise non mesurée », Marge « Non évaluée », Carburants « Données insuffisantes ».
  productionActuelle: { jourStation: jour, carburants: null, facteurs: { evolutionReelle: 0.02, margeReelle: 0.27, margeOfficielle: null, dateFinPaire: jour, cibleMarge: null }, margePlusResultat: { nbEcarts: 0, gainPotentiel: 0, candidatTop: null }, fdjResume: fdj(6), constatTempo: tempo(2, 20), controlesVerifyRestants: 0, nbCritiquesCaisse: 0, siteId: 'site-test' },
  obsolete: { jourStation: jour, carburants: null, facteurs: facteurs(0.01, 0.26), margePlusResultat: null, fdjResume: { nbQuartsControles: 4, fraicheur: { mode: 'perime', dateReference: '2026-11-20', joursEcoules: 23 }, evolutionCa: null }, constatTempo: tempo(3, 20), controlesVerifyRestants: 0, nbCritiquesCaisse: 0, siteId: 'site-test' },
};
const bonStatut = (d) => d;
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
    // Voix unique (14/12/2026) : le mot du moteur est affiché tel quel, sauf quand le moteur ne dit rien de plus que « non mesuré » alors que le Brief lit une performance
    // mesurée ou une anomalie confirmée : Pulse dit alors la même chose que la lecture du Brief (voir test_pulse_voix_unique_20261214).
    const lec = parId[id].lecture || {}, anom = lec.maitrise && lec.maitrise.etat === 'mesuree' && (lec.maitrise.anomalies || []).length > 0;
    const attendu = ['Performance mesurée', 'Anomalie confirmée'].includes(e.libelle) && (anom || (lec.performance && lec.performance.etat === 'mesuree')) ? e.libelle : parId[id].statut;
    assert.strictEqual(e.libelle, attendu, nom + '/' + id + ' : mot affiché = mot de Brief (ou sa lecture mesurée)');
  });
  const e = p.find(x => x.cle === 'equipe');
  assert.strictEqual(e.statut, 'Non noté', nom + ' : Équipe affichée « Non noté », telle quelle');
  n++; console.log('OK cas « ' + nom + ' » : cinq domaines mesurables identiques à Brief, Équipe « Non noté »');
});

const pa = pulse(CAS.productionActuelle);
ok(pa.find(x => x.cle === 'commerce').statut === 'Maîtrise non mesurée' && pa.find(x => x.cle === 'marge').statut === 'Non évaluée' && pa.find(x => x.cle === 'carburants').libelle === 'Données insuffisantes' && pa.find(x => x.cle === 'carburants').classe === 'non-mesure', 'cas des statuts réels de Production : statuts du moteur inchangés, Carburants reste non mesuré');
// Voix unique (14/12/2026) : Commerce et Marge ont une performance mesurée dans le Brief ; Pulse ne les dit plus « non mesurés » (l'ancienne épreuve encodait ce défaut).
ok(['commerce', 'marge'].every(c => pa.find(x => x.cle === c).classe === 'mesure' && pa.find(x => x.cle === c).libelle === 'Performance mesurée'), 'cas des statuts réels de Production : Commerce et Marge disent « Performance mesurée », comme la lecture du Brief');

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
ok(E.classeStatut('Inventé') === 'non-mesure' && E.libelleStatut('Inventé') === 'Inventé', 'statut inconnu : famille neutre, mot du moteur conservé, jamais sain');
['Maîtrise non mesurée', 'Données insuffisantes', 'Non évaluée'].forEach(st => {
  assert.strictEqual(E.classeStatut(st), 'non-mesure', st + ' : famille neutre');
  assert.strictEqual(E.libelleStatut(st), st, st + ' : mot du moteur conservé');
});
ok(true, '« Maîtrise non mesurée », « Données insuffisantes » et « Non évaluée » : famille neutre, mot de Brief affiché tel quel');
ok(E.libelleStatut(null) === 'Non mesuré', '« Non mesuré » réservé au secteur sans statut (non lu)');
ok(E.libelleStatut('Sous contrôle') === 'Sous contrôle' && E.libelleStatut('À corriger') === 'À corriger', 'un statut mesuré garde le mot de Brief');
// Un secteur absent du moteur n'est jamais présenté comme sain.
const sansFdj = E.etatsPulse(brief(CAS.sain).filter(s => s.id !== 'fdj'), IDS, {});
ok(sansFdj.find(x => x.cle === 'fdj').classe === 'non-mesure' && sansFdj.find(x => x.cle === 'fdj').statut === null, 'secteur absent : « Non mesuré », pas sain');

// MUTANTS : Pulse recalcule son propre statut. L'épreuve doit rougir.
function egalite(fabrique, d) {
  const b = brief(d); const p = fabrique(d);
  return b.every(s => { const e = p.find(x => x.cle === s.id); const lec = s.lecture || {}; const surcharge = e && ((e.libelle === 'Anomalie confirmée' && lec.maitrise && lec.maitrise.etat === 'mesuree') || (e.libelle === 'Performance mesurée' && lec.performance && lec.performance.etat === 'mesuree'));
    return e && e.statut === s.statut && (e.libelle === s.statut || surcharge); });
}
const vraie = d => pulse(d);
ok(Object.keys(CAS).every(k => egalite(vraie, CAS[k])), 'voix unique : égalité tenue sur les cinq cas');
const mutantRecalcule = d => pulse(d).map(x => (x.cle === 'commerce' ? { ...x, statut: g.NexusBoussoleMoteur.statutCommerce(d.facteurs) } : x));
ok(Object.keys(CAS).some(k => !egalite(mutantRecalcule, CAS[k])), 'mutant « Pulse recalcule Commerce avec son propre statut » : détecté');
const mutantSain = d => pulse(d).map(x => (x.classe === 'non-mesure' && x.cle !== 'equipe' ? { ...x, statut: 'Sous contrôle', classe: 'ok' } : x));
ok(Object.keys(CAS).some(k => !egalite(mutantSain, CAS[k])), 'mutant « non mesuré lu comme sain » : détecté');
const mutantEquipe = d => pulse(d).map(x => (x.cle === 'fdj' ? { ...x, statut: 'Sous contrôle' } : x));
ok(Object.keys(CAS).some(k => !egalite(mutantEquipe, CAS[k])), 'mutant « FDJ de Pulse forcé » : détecté');

const mutantLibelle = d => pulse(d).map(x => (x.classe === 'non-mesure' && x.statut ? { ...x, libelle: 'Non mesuré' } : x));
ok(Object.keys(CAS).some(k => !egalite(mutantLibelle, CAS[k])), 'mutant « libellé réécrit en Non mesuré » : détecté');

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

// ---- PULSE-04 (b) : synthèse honnête ----
const sy = d => E.synthese(pulse(d));
const forme = {};
Object.keys(CAS).forEach(k => { forme[k] = sy(CAS[k]); });
ok(Object.keys(CAS).every(k => ['sain', 'vigilance', 'non-mesure'].includes(forme[k].forme) && forme[k].texte.length > 0), 'la synthèse produit une forme et une phrase pour chaque cas');
// Cas construits à la main, indépendants de l'état du moteur : les trois formes.
const mk = (cle, classe) => ({ cle, nom: { carburants: 'Carburants', commerce: 'Commerce', marge: 'Marge', fdj: 'FDJ', operations: 'Opérations', equipe: 'Équipe' }[cle], classe, libelle: 'x', statut: 'x' });
const SIX = classes => ['carburants', 'commerce', 'marge', 'fdj', 'operations', 'equipe'].map((c, i) => mk(c, c === 'equipe' ? 'non-mesure' : classes[i]));
const s1 = E.synthese(SIX(['ok', 'ok', 'ok', 'ok', 'ok']));
ok(s1.forme === 'sain' && /^Sans point de vigilance/.test(s1.texte), 'forme 1 : tous les domaines notés sont mesurés et sains : « Sans point de vigilance »');
ok(!/Équipe/.test(s1.texte), 'Équipe (non notée par décision) n\'est ni citée comme non mesurée ni comptée comme saine');
const s2 = E.synthese(SIX(['ok', 'ok', 'attention', 'ok', 'corriger']));
ok(s2.forme === 'vigilance' && s2.texte === 'À corriger : Opérations. À regarder : Marge.', 'forme 2 : à corriger d\'abord, puis à regarder (ordre de gravité) : ' + s2.texte);
const s3 = E.synthese(SIX(['ok', 'non-mesure', 'ok', 'non-mesure', 'ok']));
ok(s3.forme === 'non-mesure' && s3.texte === 'Non mesuré : Commerce et FDJ.' && !/Sans point de vigilance/.test(s3.texte), 'forme 3 : un domaine non mesuré est cité, jamais « sans point de vigilance » : ' + s3.texte);
const s4 = E.synthese(SIX(['ok', 'non-mesure', 'corriger', 'ok', 'attention']));
ok(s4.forme === 'vigilance' && /À corriger : Marge\./.test(s4.texte) && /À regarder : Opérations\./.test(s4.texte) && /Non mesuré : Commerce\./.test(s4.texte), 'vigilance et non mesuré se cumulent dans la phrase : ' + s4.texte);
ok(E.synthese([], true).forme === 'indisponible' && !/Sans point/.test(E.synthese(null, false).texte), 'lecture en erreur : aucune synthèse inventée');
const spr = E.synthese(pulse(CAS.productionActuelle));
ok(spr.forme === 'non-mesure' && /Non mesuré : Carburants\./.test(spr.texte) && /Performance mesurée, sans statut : Commerce, Marge et FDJ\./.test(spr.texte) && !/Sans point de vigilance/.test(spr.texte), 'cas des statuts réels de Production : Carburants non mesuré, Commerce et Marge à performance mesurée : ' + spr.texte);
// Mutants.
function syntheseMutante(etats) { return E.synthese(etats.map(e => (e.classe === 'non-mesure' && e.cle !== 'equipe' ? { ...e, classe: 'ok' } : e))); }
ok(syntheseMutante(SIX(['ok', 'non-mesure', 'ok', 'ok', 'ok'])).forme === 'sain' && s3.forme !== 'sain', 'mutant « un domaine non mesuré lu comme sain » : la phrase mentirait, l\'épreuve forme 3 le détecte');
function syntheseSansGravite(etats) { return E.synthese(etats.map(e => (e.classe === 'corriger' ? { ...e, classe: 'attention' } : e))); }
ok(syntheseSansGravite(SIX(['ok', 'ok', 'attention', 'ok', 'corriger'])).texte !== s2.texte, 'mutant « à corriger traité comme à regarder » : détecté');
// Câblage.
ok(!/function syntheseEtatGlobal/.test(APP) && /NexusPulseEtats\.synthese\(domaines\.etats/.test(APP) && !/statutCommerce\(|statutValeur\(|statutEquipe\(/.test(APP), 'la page ne recompose plus aucun statut ni phrase de synthèse');
console.log(n + ' épreuves OK');
