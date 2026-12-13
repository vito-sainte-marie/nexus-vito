// Refonte Brief R2 (GO gérant 06/12/2026) : chaque total exposé par les cartes de Z2 est la valeur déjà calculée par son moteur, avec sa période ;
// les pourcentages, statuts, confiances et valeurs sont identiques à ceux de origin/production (présentation seulement). Vrais modules, données fictives.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');
let echecs = 0, ok = 0;
const t = (nom, fn) => { try { fn(); ok++; console.log('  ok   ' + nom); } catch (e) { echecs++; process.exitCode = 1; console.log('  FAIL ' + nom + '\n       ' + e.message); } };
const MOTEURS = ['nexus-marge-officielle.js', 'nexus-carburant-moteur.js', 'nexus-boussole-moteur.js', 'nexus-secteurs-catalogue.js', 'nexus-secteurs-moteur.js', 'nexus-lectures-brief.js'];
const monter = lire => { const g = { console }; g.window = g; g.globalThis = g; vm.createContext(g); MOTEURS.forEach(f => vm.runInContext(lire(f), g, { filename: f })); return g; };
const disque = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const prod = f => execFileSync('git', ['show', 'origin/production:' + f], { cwd: __dirname, encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] });
const ENTREES = ['carburants', 'commerce', 'marge', 'fdj', 'operations'].map(id => ({ id, label: id, icone: id, cible: id + '.html' }));
const off = { etat: 'ok', taux: 0.264, marge: 7850, ca: 29735, mois: '2026-11', fin: '2026-11-30', couvertureIncomplete: false, joursCouverts: 30, joursDuMois: 30, lignesSansMarge: 0 };
const sain = { gazole: { statut: 'Sous contrôle' }, sp95: { statut: 'Sous contrôle' } };
const base = () => ({
  jourStation: '2026-12-03', siteId: 'site-fictif',
  carburants: { controle: { aucunReleve: false, parCarburant: sain }, evolution: 0.05, volumeSemaine: 31200, fraicheur: { mode: 'jour' },
    ventesFenetre: { debut: '2026-11-27', fin: '2026-12-03', nbQuartsLitrage: 20, dernierLitrageLe: '2026-12-03', comparaisonPartielle: false } },
  facteurs: { margeReelle: 0.264, cibleMarge: 0.25, evolutionReelle: 0.03, margeOfficielle: off, caPaireActuelleTotal: 33900,
    paireActuelle: { debut: '2026-11-23', fin: '2026-11-29' }, dateFinPaire: '2026-11-29', periodeEnCours: false },
  margePlusResultat: { nbEcarts: 0, gainPotentiel: 0 },
  fdjResume: { nbQuartsControles: 14, caGrattage: 5000, evolutionCa: 0.01, nbEcarts: 0, fraicheur: { mode: 'jour' } },
  constatTempo: { totalJours: 20, detailOperations: 4, dernierJourExploitableLe: '2026-12-02' },
  controlesVerifyRestants: 0, nbCritiquesCaisse: 0, alertesInvOuvertes: 0, alertesInvCritiquesOuvertes: 0, risqueStockTotal: 0,
  phrasesRisqueMarge: [], phrasesRisqueCaisse: [], signauxRisqueMargeQualifies: [], domaineEquipe: null, seuilMinPointages: 5,
});
const cl = x => JSON.parse(JSON.stringify(x));
const g = monter(disque), S = g.NexusSecteursMoteur;
const construire = d => S.construireSecteurs(ENTREES, cl(d));
const par = (s, id) => s.find(x => x.id === id);

t('chaque total est la valeur déjà calculée par son moteur, avec sa période', () => {
  const s = construire(base());
  const c = par(s, 'carburants').lecture.performance.total, b = par(s, 'commerce').lecture.performance.total, m = par(s, 'marge').lecture.performance.total, f = par(s, 'fdj').lecture.performance.total;
  assert.strictEqual(c.valeur, 31200); assert.strictEqual(c.unite, 'L'); assert.ok(/7 jours au 03\/12, jour en cours inclus/.test(c.periode)); assert.strictEqual(c.quarts, 20);
  assert.strictEqual(b.valeur, 33900); assert.strictEqual(b.periode, '23/11 → 29/11');
  assert.strictEqual(m.valeur, 7850); assert.strictEqual(m.caHt, 29735);
  assert.strictEqual(f.valeur, 5000); assert.strictEqual(f.nature, 'CA grattage'); assert.strictEqual(f.periode, '7 jours');
});
t('Boutique : la période affichée est celle de la paire actuelle, pas la période d\'affichage', () => {
  const d = base(); d.facteurs.periodeEnCours = true; d.facteurs.periodeAffichage = { debut: '2026-11-01', fin: '2026-11-30' };
  const b = par(construire(d), 'commerce').lecture.performance.total;
  assert.ok(/^23\/11 → 29\/11 · période en cours$/.test(b.periode), b.periode);
});
t('pourcentage, statut, valeur, confiance et détail identiques à origin/production (aucun calcul modifié)', () => {
  let avant; try { avant = monter(prod); } catch (e) { console.log('       (référence origin/production indisponible : comparaison ignorée)'); return; }
  const perime = base(); perime.carburants.fraicheur = { mode: 'perime', dateReference: '2026-11-25' }; perime.fdjResume.fraicheur = { mode: 'perime', dateReference: '2026-11-25' };
  const baisse = base(); baisse.carburants.evolution = -0.12; baisse.fdjResume.evolutionCa = -0.2; baisse.facteurs.evolutionReelle = -0.1;
  for (const d of [base(), perime, baisse]) {
    const a = avant.NexusSecteursMoteur.construireSecteurs(ENTREES, cl(d)), n = construire(d);
    for (const id of ['carburants', 'commerce', 'marge', 'fdj', 'operations']) for (const k of ['valeur', 'statut', 'activite', 'maitrise', 'couverture', 'confiance', 'detail']) {
      // Seule différence admise (décision du gérant du 12/12/2026) : « Sous contrôle » à maîtrise non mesurée devient « Maîtrise non mesurée ».
      if (k === 'statut' && par(a, id).statut === 'Sous contrôle' && par(n, id).statut === 'Maîtrise non mesurée') { assert.strictEqual(par(n, id).lecture.maitrise.etat, 'non_mesuree', id + ' : maîtrise non mesurée'); continue; }
      assert.deepStrictEqual(par(n, id)[k], par(a, id)[k], id + '.' + k);
    }
  }
});
t('Carburants et FDJ périmés : même résultat commercial que frais, contrôle à actualiser, statut et confiance inchangés (Article 5)', () => {
  const frais = construire(base()), d = base();
  d.carburants.fraicheur = { mode: 'perime', dateReference: '2026-11-25' }; d.fdjResume.fraicheur = { mode: 'perime', dateReference: '2026-11-25' };
  const p = construire(d);
  for (const id of ['carburants', 'fdj']) {
    const x = par(p, id);
    assert.strictEqual(x.statut, 'À actualiser'); assert.strictEqual(x.confiance, 'INSUFFISANT'); assert.strictEqual(x.lecture.performance.etat, 'mesuree');
    const { donneesLe: _a, ...tp } = x.lecture.performance.total, { donneesLe: _b, ...tf } = par(frais, id).lecture.performance.total;
    assert.deepStrictEqual(tp, tf, id + ' : total (hors date de données, qui est celle du dernier contrôle)');
    assert.strictEqual(x.lecture.performance.texte, par(frais, id).lecture.performance.texte);
    assert.strictEqual(x.lecture.maitrise.libelle, 'Contrôle à actualiser'); assert.strictEqual(x.lecture.maitrise.precision, 'Dernier contrôle fiable au 25/11');
  }
});
t('comparaison partielle et absence de volume : signalées, jamais inventées', () => {
  const d = base(); d.carburants.ventesFenetre.comparaisonPartielle = true;
  assert.strictEqual(par(construire(d), 'carburants').lecture.performance.total.partielle, true);
  const e = base(); delete e.carburants.volumeSemaine; assert.strictEqual(par(construire(e), 'carburants').lecture.performance.total, null);
  const f = base(); f.facteurs.caPaireActuelleTotal = null; assert.strictEqual(par(construire(f), 'commerce').lecture.performance.total || null, null);
});
t('Z2 : aucune formule ni lecture réseau ajoutée côté page (les totaux viennent des moteurs)', () => {
  const page = disque('NEXUS-Brief-v1.html').replace(/\/\/.*$/gm, '');
  const rz = page.slice(page.indexOf('function carteZ2'), page.indexOf('function renderZ2') + 1500); // lot CH-2b : la carte est construite par carteZ2, appelée par renderZ2
  assert.ok(!/\.from\(|\.rpc\(|fetch\(/.test(rz), 'renderZ2 lit le réseau');
  assert.ok(!/reduce\(|\* *100/.test(rz), 'renderZ2 calcule');
});

t('R2-c : une seule date par secteur ; Marge = fin des données lues si la couverture du mois est incomplète, fin du mois sinon', () => {
  const d = base(); d.finPeriodeMargePlus = '2026-11-15'; d.facteurs.margeOfficielle = { ...off, couvertureIncomplete: true, joursCouverts: 14, joursDuMois: 30 };
  assert.strictEqual(par(construire(d), 'marge').lecture.donnees.date, '2026-11-15', 'couverture incomplète : fin de la période lue');
  d.facteurs.margeOfficielle = { ...off, couvertureIncomplete: false, joursCouverts: 30 };
  assert.strictEqual(par(construire(d), 'marge').lecture.donnees.date, '2026-11-30', 'couverture complète : fin du mois');
  d.facteurs.margeOfficielle = { ...off, couvertureIncomplete: true, joursCouverts: 14 }; delete d.finPeriodeMargePlus;
  assert.strictEqual(par(construire(d), 'marge').lecture.donnees.date, '2026-11-30', 'sans fin de période connue : repli sur la fin du mois, jamais une date inventée');
});
t('R2-c : « Données au » = date du chiffre affiché ; Carburants périmé : carte = dernier litrage, badge = date du contrôle, Fiabilité nomme les deux', () => {
  const page = disque('NEXUS-Brief-v1.html'), i = page.indexOf('function carteZ2'), rz = page.slice(i, page.indexOf('function renderZ2') + 1500);
  assert.ok(/const date = jj\(lec && lec\.donnees && \(lec\.donnees\.dateVentes \|\| lec\.donnees\.date\)\);/.test(rz), 'la carte lit une autre date que celle du chiffre');
  const modDate = disque('nexus-date-donnees.js'); // PULSE-02 : la règle de l'en-tête vit dans le module partagé, Brief y délègue
  assert.ok(/\.map\(x => x\.lecture && x\.lecture\.donnees && \(x\.lecture\.donnees\.dateVentes \|\| x\.lecture\.donnees\.date\)\)/.test(modDate) && /dates\[dates\.length - 1\]/.test(modDate) && /NexusDateDonnees\.recente\(/.test(page), 'en-tête : maximum des dates des résultats');
  const d = base(); d.carburants.fraicheur = { mode: 'perime', dateReference: '2026-11-25' };
  const s = construire(d), c = par(s, 'carburants');
  assert.strictEqual(c.lecture.donnees.dateVentes, '2026-12-03', 'carte : dernier litrage'); assert.strictEqual(c.lecture.donnees.date, '2026-11-25', 'contrôle inchangé');
  assert.ok(/au 25\/11/.test(c.lecture.maitrise.precision), 'date du contrôle, en ligne de texte sous le badge');
  const L = g.NexusLecturesBrief.construire(s);
  assert.ok(/carburants : ventes au 03\/12, contrôle au 25\/11/.test(L.fiabilite.resume), L.fiabilite.resume);
  const frais = construire(base()); assert.strictEqual(par(frais, 'carburants').lecture.donnees.dateVentes, '2026-12-03');
});
t('R2-c : la date des ventes ne touche ni le statut, ni la confiance, ni la Maîtrise (identiques à origin/production)', () => {
  let avant; try { avant = monter(prod); } catch (e) { return; }
  const d = base(); d.carburants.fraicheur = { mode: 'perime', dateReference: '2026-11-25' };
  const a = avant.NexusSecteursMoteur.construireSecteurs(ENTREES, cl(d)), n = construire(d);
  ['statut', 'confiance', 'maitrise', 'valeur', 'couverture'].forEach(k => assert.deepStrictEqual(par(n, 'carburants')[k], par(a, 'carburants')[k], k));
});
console.log(`\n${ok} réussies, ${echecs} en échec`);
