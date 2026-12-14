// Lot 4a-0 (GO du gérant ; Guardian 7714151986, 7714415915) : `impact_eur` de R2 = baisse de CA à durée égale, et `produitsEnBaisse.perte` de même. R3 (`gain`) reste brut.
// Moteur pur : aucune lecture, aucune écriture, aucune base. Cas de référence : 1 146 € sur 36 jours, 261 € sur 21 jours = 407,50 € (408 € affiché), pas 885 €.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const lire = (f, d) => fs.readFileSync(path.join(d || __dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const proche = (a, b) => Math.abs(a - b) < 1e-9;

function charger(dossier) {
  const g = vm.createContext({ console, Date, Math, JSON, Number, String, Array, Object, Set, Map, RegExp, Intl, Error, Promise });
  g.window = g; g.globalThis = g;
  ['nexus-periodes.js', 'nexus-etats-conseiller.js', 'nexus-conseiller.js'].forEach((f) => vm.runInContext(lire(f, dossier), g));
  return g;
}
// Une paire : précédente de `dPrec` jours finissant la veille de l'actuelle, qui dure `dAct` jours et finit le 21/10/2026 ; dateDuJour : 25/10/2026.
const jour = (iso, delta) => new Date(Date.parse(iso + 'T00:00:00Z') + delta * 86400000).toISOString().slice(0, 10);
function lignes(dPrec, dAct, articles) {
  const finAct = '2026-10-21', debAct = jour(finAct, -(dAct - 1)), finPrec = jour(debAct, -1), debPrec = jour(finPrec, -(dPrec - 1));
  const out = [];
  articles.forEach(([article, caPrec, ca]) => {
    out.push({ categorie: 'Boissons', article, ca: caPrec, quantite: Math.max(1, Math.round(caPrec / 3)), periode_debut: debPrec, periode_fin: finPrec });
    out.push({ categorie: 'Boissons', article, ca, quantite: Math.max(1, Math.round(ca / 3)), periode_debut: debAct, periode_fin: finAct });
  });
  return out;
}
const OPT = { dateDuJour: '2026-10-25' };
const cartesDe = (C, dPrec, dAct, arts) => C.calculerCandidatsProduits(lignes(dPrec, dAct, arts), OPT);
const r2 = (cs) => cs.filter((c) => c.rule_id === 'R2-BAISSE');
const parArticle = (cs, a) => cs.find((c) => c.article === a);

(async () => {
  const g = charger(__dirname), C = g.NexusConseiller, P = g.NexusPeriodes;
  // ---- Fonction pure
  const F = C.baisseCAMemeDuree;
  ok(typeof F === 'function', 'le moteur exporte baisseCAMemeDuree');
  ok(proche(F(1146, 36, 261, 21), 407.5), 'cas de référence : 1 146 € sur 36 jours, 261 € sur 21 jours = 407,50 € (et non 885 €)');
  ok(Math.round(F(1146, 36, 261, 21)) === 408 && 1146 - 261 === 885, 'affiché 408 € ; l’ancien calcul brut donnait 885 €');
  ok(proche(F(1000, 14, 300, 14), 700), 'durée égale : le montant est la différence brute (700)');
  ok(proche(F(1000, 28, 100, 14), 400), 'précédente plus longue : 1 000 € sur 28 j ramenés à 14 j = 500, moins 100 = 400 (brut : 900)');
  ok(proche(F(1000, 14, 700, 28), 1300), 'précédente plus courte : 1 000 € sur 14 j ramenés à 28 j = 2 000, moins 700 = 1 300 (brut : 300)');
  ok(F(1000, 0, 100, 14) === null && F(1000, 14, 100, 0) === null && F(1000, undefined, 100, 14) === null && F(1000, 14, 100, null) === null && F(1000, 'x', 100, 14) === null, 'durée nulle, absente ou illisible : null (aucun montant inventé)');
  ok(F(0, 14, 100, 14) === null && F(undefined, 14, 100, 14) === null && F(-5, 14, 100, 14) === null, 'CA précédent absent, nul ou négatif : null');
  ok(F(1000, 14, 1000, 14) === null && F(1000, 14, 1500, 14) === null, 'pas de baisse à durée égale : null, jamais un montant négatif ni nul');
  ok(proche(F(1000, 14, undefined, 14), 1000) && proche(F(1000, 14, null, 14), 1000), 'CA actuel absent compté pour 0 (article qui ne s’est plus vendu)');

  // ---- Cartes R2 réelles du moteur
  const arts = [['Référence', 1146, 261]];
  const cs = cartesDe(C, 36, 21, arts), R = parArticle(r2(cs), 'Référence');
  ok(R && proche(R.impact_eur, 407.5), 'carte R2 (36 j contre 21 j) : impact_eur = 407,50 €');
  ok(R.evolution <= C.SEUIL_BAISSE && proche(R.evolution, (261 / 21 - 1146 / 36) / (1146 / 36)), 'la décision est inchangée : évolution des ventes par jour (−61 %), seuil −30 %');
  ok(R.ca_reference === 261 && R.periode_reference_fin === '2026-10-21', 'la mémoire de la décision (ca_reference, période) est inchangée : le bouclage reste sur le CA actuel');
  const egal = parArticle(r2(cartesDe(C, 14, 14, [['Égal', 1000, 300]])), 'Égal');
  ok(egal && proche(egal.impact_eur, 700), 'durées égales : impact_eur = différence brute (700)');
  const precLongue = parArticle(r2(cartesDe(C, 28, 14, [['Long', 1000, 100]])), 'Long');
  ok(precLongue && proche(precLongue.impact_eur, 400), 'précédente plus longue (28 j contre 14 j) : 400 au lieu de 900');
  const precCourte = parArticle(r2(cartesDe(C, 14, 20, [['Court', 1000, 400]])), 'Court');
  ok(precCourte && proche(precCourte.impact_eur, 1000 * 20 / 14 - 400), 'précédente plus courte (14 j contre 20 j) : 1 000 × 20 / 14 − 400, soit plus que le brut (600)');
  const touteBaisse = r2(cartesDe(C, 36, 21, [['A', 1146, 261], ['B', 600, 100], ['C', 1000, 400], ['D', 500, 30], ['E', 2000, 600]]));
  ok(touteBaisse.length >= 4 && touteBaisse.every((c) => c.impact_eur > 0 && c.evolution <= C.SEUIL_BAISSE), 'chaque carte R2 a un montant strictement positif');
  // Frontière du seuil (−30 %) : un article tout juste sous le seuil reste positif
  const juste = parArticle(r2(cartesDe(C, 28, 14, [['Juste', 2800, 979]])), 'Juste');
  ok(juste && juste.impact_eur > 0 && juste.evolution <= C.SEUIL_BAISSE, 'à la frontière du seuil de −30 %, le montant reste strictement positif');
  // Rien d'autre ne change : la décision de baisse (présence de la carte) ne dépend pas de la correction
  const sansBaisse = r2(cartesDe(C, 36, 21, [['Stable', 1000, 600]]));
  ok(sansBaisse.length === 0, 'un article stable (600 € sur 21 j contre 1 000 € sur 36 j : −14 %) ne devient pas une carte R2');

  // ---- Ordre du tri du moteur : l'ordre peut légitimement changer
  const ordre = cartesDe(C, 36, 21, [['Gros', 1000, 400], ['Petit', 500, 30]]);
  const ordreR2 = r2(ordre).map((c) => c.article);
  ok(ordreR2.join() === 'Petit,Gros', 'tri du moteur : « Petit » (261,67) passe devant « Gros » (183,33), alors que le brut donnait Gros (600) devant Petit (470)');
  ok(ordre.every((c, i) => i === 0 || ordre[i - 1].impact_eur >= c.impact_eur), 'le tri global reste décroissant sur impact_eur');

  // ---- produitsEnBaisse.perte (même source)
  const PA = (l) => P.analyserPeriodes(l, Object.assign({ appariement: 'dernieres' }, OPT));
  const paire = PA(lignes(36, 21, arts)).paire, rowsAct = PA(lignes(36, 21, arts)).rowsPaireActuelle, rowsPrec = PA(lignes(36, 21, arts)).rowsPairePrecedente;
  const an = C.analyserEvolutionsPaire(rowsAct, rowsPrec, Object.assign({ paire }, OPT));
  ok(an.produitsEnBaisse.length === 1 && proche(an.produitsEnBaisse[0].perte, 407.5), 'produitsEnBaisse.perte : 407,50 € (même montant que la carte R2)');
  ok(proche(an.produitsEnBaisse[0].perte, R.impact_eur), 'carte R2 et produitsEnBaisse.perte donnent le même montant');
  const anPetite = C.analyserEvolutionsPaire(rowsAct.map((r) => Object.assign({}, r, { ca: 500 })), rowsPrec.map((r) => Object.assign({}, r, { ca: 1146 })), Object.assign({ paire }, OPT));
  ok(anPetite.produitsEnBaisse.length === 1 && anPetite.produitsEnBaisse[0].perte > 0 && proche(anPetite.produitsEnBaisse[0].perte, 1146 * 21 / 36 - 500), 'une évolution négative sous le seuil (−25 %) a elle aussi une perte à durée égale, positive');

  // ---- R3 inchangé (calcul brut conservé, dette nommée)
  const hausse = C.calculerCandidatsProduits(lignes(36, 21, [['Monte', 261, 1146]]), OPT).find((c) => c.rule_id === 'R3-HAUSSE');
  ok(hausse && hausse.impact_eur === 1146 - 261, 'R3 : impact_eur = 885 (gain brut inchangé, NON corrigé dans ce lot)');
  const LH = PA(lignes(36, 21, [['Monte', 261, 1146]])); const anH = C.analyserEvolutionsPaire(LH.rowsPaireActuelle, LH.rowsPairePrecedente, Object.assign({ paire: LH.paire }, OPT));
  ok(anH.meilleurSucces && anH.meilleurSucces.gain === 885, 'meilleurSucces.gain : brut inchangé (885)');
  const r4 = C.calculerCandidatsProduits(lignes(14, 14, [['Gros', 100, 5000], ['Autre', 100, 100]]), OPT).filter((c) => c.rule_id === 'R4-RENFORT-A');
  ok(r4.every((c) => c.impact_eur === 5000), 'R4 : impact_eur = CA de la période, inchangé');

  // ---- Garde de durée dans le moteur : paire sans durée exploitable, aucune carte et aucun montant inventé
  const fausse = { precedente: { debut: '2026-09-01', fin: '2026-09-30', duree: 0 }, actuelle: { debut: '2026-10-01', fin: '2026-10-21', duree: 21 } };
  const anFausse = C.analyserEvolutionsPaire(rowsAct, rowsPrec, Object.assign({ paire: fausse }, OPT));
  ok(anFausse.produitsEnBaisse.length === 0, 'durée précédente nulle : aucune baisse produite, aucun montant inventé');

  // ---- Aucune autre règle ni aucun libellé ne change
  const src = lire('nexus-conseiller.js');
  ok(/const gain = Math\.max\(p\.ca - caPrec, 0\);/.test(src) && /meilleurSucces = \{ article: p\.article, evolution, gain: Math\.max\(p\.ca - caPrec, 0\) \}/.test(src), 'R3 : les deux calculs bruts de `gain` sont intacts dans le code');
  ok(/const SEUIL_BAISSE = -0\.30;/.test(src) && /const SEUIL_VOLUME_CA_EUR = 50;/.test(src), 'seuils du moteur inchangés');
  ok(!/Math\.max\(caPrec - p\.ca, 0\)/.test(src), 'plus aucun calcul brut de baisse dans le moteur');
  ok(fs.readdirSync(__dirname).filter((f) => /^NEXUS-.*\.html$/.test(f)).every((f) => !/nexus-conseiller\.js\?v=20261214a3/.test(lire(f))), '`?v=` de nexus-conseiller.js relevé sur toutes les pages (plus aucun a3)');
  ok(!/from\(|\.rpc\(|fetch\(|insert\(|update\(/.test(src.slice(src.indexOf('function baisseCAMemeDuree'), src.indexOf('function baisseCAMemeDuree') + 600)), 'la correction est une formule pure : ni lecture, ni écriture');

  // ---- Mutants
  const rep = (s, a, b) => { if (!s.includes(a)) throw new Error('motif absent : ' + a); return s.replace(a, b); };
  async function vu(nom, a, b, test) {
    const tmp = fs.mkdtempSync('/tmp/mut4a0-');
    try { fs.readdirSync(__dirname).filter((x) => /^nexus-.*\.js$/.test(x)).forEach((x) => fs.copyFileSync(path.join(__dirname, x), path.join(tmp, x)));
      fs.writeFileSync(path.join(tmp, 'nexus-conseiller.js'), rep(lire('nexus-conseiller.js'), a, b));
      let r; try { r = !(await test(charger(tmp))); } catch (e) { r = true; } ok(r === true, 'mutant « ' + nom + ' » : détecté'); } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  }
  const ref = (G) => parArticle(r2(cartesDe(G.NexusConseiller, 36, 21, arts)), 'Référence');
  await vu('retour au calcul brut (R2)', 'const perte = baisseCAMemeDuree(caPrec, paire.precedente.duree, p.ca, paire.actuelle.duree);\n          if (perte === null) return;', 'const perte = Math.max(caPrec - p.ca, 0);\n          if (perte === null) return;', (G) => proche(ref(G).impact_eur, 407.5));
  await vu('durées inversées', 'const ecart = c1 * d2 / d1 - c2;', 'const ecart = c1 * d1 / d2 - c2;', (G) => proche(ref(G).impact_eur, 407.5));
  await vu('durée actuelle ignorée', 'const ecart = c1 * d2 / d1 - c2;', 'const ecart = c1 / d1 - c2;', (G) => proche(ref(G).impact_eur, 407.5));
  await vu('garde de durée retirée', 'if (!(d1 > 0) || !(d2 > 0)) return null;', '', (G) => G.NexusConseiller.baisseCAMemeDuree(1000, 0, 100, 14) === null);
  await vu('montant négatif ou nul rendu', 'return ecart > 0 ? ecart : null;', 'return ecart;', (G) => G.NexusConseiller.baisseCAMemeDuree(1000, 14, 1500, 14) === null);
  await vu('produitsEnBaisse.perte resté brut', 'const perte = baisseCAMemeDuree(caPrec, paire.precedente.duree, p.ca, paire.actuelle.duree);\n        if (perte !== null) produitsEnBaisse', 'const perte = Math.max(caPrec - p.ca, 0);\n        if (perte !== null) produitsEnBaisse', (G) => { const Q = G.NexusConseiller, L = G.NexusPeriodes.analyserPeriodes(lignes(36, 21, arts), Object.assign({ appariement: 'dernieres' }, OPT)); const a = Q.analyserEvolutionsPaire(L.rowsPaireActuelle, L.rowsPairePrecedente, Object.assign({ paire: L.paire }, OPT)); return proche(a.produitsEnBaisse[0].perte, 407.5); });
  await vu('R3 corrigé par erreur', 'const gain = Math.max(p.ca - caPrec, 0);', 'const gain = Math.max(p.ca - caPrec * paire.actuelle.duree / paire.precedente.duree, 0);', (G) => { const h = G.NexusConseiller.calculerCandidatsProduits(lignes(36, 21, [['Monte', 261, 1146]]), OPT).find((c) => c.rule_id === 'R3-HAUSSE'); return h.impact_eur === 885; });
  await vu('tri du moteur retiré', 'candidats.sort((a, b) => b.impact_eur - a.impact_eur);', '', (G) => r2(cartesDe(G.NexusConseiller, 36, 21, [['Gros', 1000, 400], ['Petit', 500, 30], ['Moyen', 700, 100]])).every((c, i, t) => i === 0 || t[i - 1].impact_eur >= c.impact_eur));
  console.log('\n' + n + ' épreuves, tout est vert.');
})().catch((e) => { console.error(e); process.exitCode = 1; });
