// Simulations du § 17.4 de la fiche Brief v4 (#392) : cinq situations fictives, calcul actuel et trois lectures côte à côte.
// Données entièrement fictives. Aucun accès réseau. Usage : node outils/simulations-brief-v4.js [avant|apres]
const fs = require('fs'), path = require('path'), vm = require('vm');
const racine = path.join(__dirname, '..');
const g = { console }; g.window = g; g.globalThis = g; vm.createContext(g);
// « avant » : les sources de la référence de production (git, `REF`, défaut origin/production) ; « apres » : l'arbre courant.
const MODE = process.argv[2] || 'apres';
const REF = process.env.REF || 'origin/production';
const source = f => MODE === 'avant'
  ? require('child_process').execFileSync('git', ['show', REF + ':' + f], { cwd: racine, encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] })
  : fs.readFileSync(path.join(racine, f), 'utf8');
['nexus-marge-officielle.js', 'nexus-carburant-moteur.js', 'nexus-boussole-moteur.js', 'nexus-secteurs-catalogue.js', 'nexus-secteurs-moteur.js', 'nexus-lectures-brief.js']
  .filter(f => MODE !== 'avant' || f !== 'nexus-lectures-brief.js')
  .forEach(f => vm.runInContext(source(f), g, { filename: f }));
const S = g.NexusSecteursMoteur, B = g.NexusBoussoleMoteur, L = g.NexusLecturesBrief || null;

const ENTREES = [['carburants', 'Carburants'], ['commerce', 'Commerce'], ['marge', 'Marge'], ['fdj', 'FDJ'], ['operations', 'Opérations']]
  .map(([id, label]) => ({ id, label, icone: id, cible: id + '.html' }));
const sain = { gazole: { statut: 'Sous contrôle' }, sp95: { statut: 'Sous contrôle' } };
const base = () => ({
  jourStation: '2026-12-03', siteId: 'site-fictif',
  carburants: { controle: { aucunReleve: false, parCarburant: sain }, evolution: 0.01, fraicheur: { mode: 'jour' } },
  facteurs: { margeReelle: 0.30, cibleMarge: 0.28, evolutionReelle: 0.01, dateFinPaire: '2026-11-22',
    margeOfficielle: { etat: 'ok', taux: 0.30, mois: '2026-11', fin: '2026-11-30', couvertureIncomplete: false, joursCouverts: 30, joursDuMois: 30, lignesSansMarge: 0 } },
  margePlusResultat: { nbEcarts: 0, gainPotentiel: 0 },
  fdjResume: { nbQuartsControles: 14, caGrattage: 5000, evolutionCa: 0.01, nbEcarts: 0, fraicheur: { mode: 'jour' } },
  constatTempo: { totalJours: 20, detailOperations: 4, dernierJourExploitableLe: '2026-12-02' },
  controlesVerifyRestants: 0, nbCritiquesCaisse: 0, alertesInvOuvertes: 0, alertesInvCritiquesOuvertes: 0, risqueStockTotal: 0,
  phrasesRisqueMarge: [], phrasesRisqueCaisse: [], signauxRisqueMargeQualifies: [], domaineEquipe: null, seuilMinPointages: 5,
});
const SITUATIONS = [
  ['1. Station stable', 'cinq secteurs mesurés, performances proches de 0, maîtrise bonne', d => d],
  ['2. Baisse d\'activité', 'carburants −12 % et commerce −10 % sur la période, maîtrise bonne', d => {
    d.carburants.evolution = -0.12; d.facteurs.evolutionReelle = -0.10; return d; }],
  ['3. Problème de contrôle confirmé', 'écart de caisse récurrent (30 €/jour) et 2 écarts critiques en Opérations, performances correctes ailleurs', d => {
    d.constatTempo.detailOperations = 30; d.nbCritiquesCaisse = 2; return d; }],
  ['4. Couverture partielle', 'FDJ sans quart contrôlé et Carburants sans relevé : deux secteurs sans aucune dimension mesurée', d => {
    d.fdjResume = { nbQuartsControles: 0 }; d.carburants = null; return d; }],
  ['5. Marge sans cible validée', 'taux de marge mesuré, aucune cible validée dans les seuils tarifaires du site : le taux est montré seul, sans statut de cible', d => {
    d.facteurs.cibleMarge = null; return d; }],
];
const pct = x => x == null ? 'n.m.' : (x >= 0 ? '+' : '') + (x * 100).toFixed(0) + ' %';
function bandeauActuel(score) {
  if (score == null) return 'Indice non calculé';
  return score >= 90 ? 'Excellence' : score >= 75 ? 'Sous contrôle' : score >= 60 ? 'À surveiller' : 'Priorité élevée';
}
const mode = MODE;
const out = [];
for (const [titre, desc, fab] of SITUATIONS) {
  const d = fab(base());
  const secteurs = S.construireSecteurs(ENTREES, d);
  out.push('### ' + titre, '', '*' + desc + '.*', '');
  if (mode === 'avant') {
    const mesures = secteurs.filter(s => s.confiance === 'RÉEL');
    const score = mesures.length ? Math.round(mesures.reduce((s, a) => s + a.valeur, 0) / mesures.length) : null;
    out.push('| Secteur | Performance (note 0-100) | Maîtrise (note 0-100) | Note du secteur | Statut |', '|---|---|---|---|---|');
    for (const s of secteurs) out.push(`| ${s.label} | ${s.activite ?? 'non mesurée'} | ${s.maitrise ?? 'non mesurée'} | ${s.valeur ?? 'non calculée'} | ${s.statut} |`);
    out.push('', `**Indice Boussole : ${score ?? 'non calculée'}/100**, bandeau « ${bandeauActuel(score)} », ${mesures.length} secteurs sur ${secteurs.length} mesurés.`, '',
      '*Verdict actuel :* ' + S.construireVerdictDirection(secteurs), '');
  } else {
    const r = L.construire(secteurs);
    out.push('| Secteur | Performance (chiffre métier) | Maîtrise (anomalies confirmées) | Statut |', '|---|---|---|---|');
    for (const s of secteurs) {
      const lec = s.lecture || {};
      const perf = !lec.performance ? 'non calculée' : lec.performance.etat === 'sans_objet' ? 'sans objet' : lec.performance.etat === 'mesuree' ? lec.performance.texte : 'non mesurée';
      const mai = !lec.maitrise ? 'non calculée' : lec.maitrise.etat === 'sans_objet' ? 'sans objet' : lec.maitrise.etat === 'non_mesuree' ? 'non mesurée' : (lec.maitrise.anomalies.length ? lec.maitrise.anomalies.map(a => a.texte).join(' ; ') : 'aucune anomalie confirmée');
      out.push(`| ${s.label} | ${perf} | ${mai} | ${s.statut} |`);
    }
    const TITRES = { performance: 'Performance économique', maitrise: 'Maîtrise opérationnelle', fiabilite: 'Fiabilité des données' };
    out.push('', ...r.ordre.map((k, i) => (i + 1) + '. **' + TITRES[k] + '** : ' + r[k].resume), '');
  }
}
console.log(out.join('\n'));
