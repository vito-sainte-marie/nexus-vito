'use strict';
// Lot PA-3a (préalable à PA-3, fiche #639 Q1) : `ventes_par_jour` exposé hors du bloc stock de nexus-produits-mesure.js.
// Règle 12.4 (NEXUS-REFERENTIEL-CONCEPTION v1.3, un seul calcul) : la valeur est calculée une fois, puis réutilisée par le bloc stock.
// Épreuve d'identité : les sorties actuelles de Produits restent identiques, au nouveau champ près.
// « Avant » = nexus-produits-mesure.js de production au commit c4ba9d6b (git), à défaut la source actuelle remise dans son état d'avant.
// Données fictives uniquement : aucune vente réelle, aucun site réel.
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const cp = require('child_process');

const D = __dirname;
const lire = f => fs.readFileSync(path.join(D, f), 'utf8');
const SOURCE = lire('nexus-produits-mesure.js');
const DEPS = ['nexus-conseiller.js', 'nexus-marge.js', 'nexus-periodes.js'];

// Le bloc de PA-3a et son état d'avant (inverse exact du changement).
const BLOC_APRES = [
  "      const service = m.nature.cle === 'service_commercial';",
  "      const ventesJour = !service && qte !== null && cur.jours ? qte / cur.jours : null;",
  "      m.ventes_par_jour = ventesJour;",
].join('\n') + '\n';
const AGE_APRES = "        const age = ms(dateRef) !== null && ms(date) !== null ? Math.round((ms(dateRef) - ms(date)) / 86400000) : null;\n";
const AGE_AVANT = AGE_APRES
  + "        const service = m.nature.cle === 'service_commercial';\n"
  + "        const ventesJour = !service && qte !== null && cur.jours ? qte / cur.jours : null;\n";

function sourceAvant() {
  try {
    const s = cp.execFileSync('git', ['show', 'c4ba9d6b:nexus-produits-mesure.js'], { cwd: D, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    if (s) return { s, origine: 'git c4ba9d6b' };
  } catch (e) { /* clone superficiel : on reconstruit */ }
  if (SOURCE.split(BLOC_APRES).length === 2 && SOURCE.split(AGE_APRES).length === 2) {
    return { s: SOURCE.replace(BLOC_APRES, '').replace(AGE_APRES, AGE_AVANT), origine: 'source actuelle remise dans son état d\'avant' };
  }
  return null;
}

function charger(src) {
  const sb = { console };
  sb.window = sb; sb.globalThis = sb;
  vm.createContext(sb);
  DEPS.forEach(f => vm.runInContext(lire(f), sb, { filename: f }));
  vm.runInContext(src, sb, { filename: 'nexus-produits-mesure.js' });
  return sb.NexusProduitsMesure;
}

// Forme canonique : distingue undefined, null, NaN ; Map en paires ordonnées ; indépendante du contexte vm.
function canon(v) {
  if (v === undefined) return { $u: 1 };
  if (typeof v === 'number' && Number.isNaN(v)) return { $nan: 1 };
  if (v === null || typeof v !== 'object') return v;
  if (Object.prototype.toString.call(v) === '[object Map]') return { $map: Array.from(v.entries()).map(([k, x]) => [canon(k), canon(x)]) };
  if (Array.isArray(v)) return Array.from(v, canon);
  const o = {};
  Object.keys(v).sort().forEach(k => { o[k] = canon(v[k]); });
  return o;
}

// ---------- Jeu fictif ----------
const DEB = '2026-11-01', FIN = '2026-11-10';          // 10 jours, bornes incluses
const DEB0 = '2026-10-22', FIN0 = '2026-10-31';        // période précédente adjacente, 10 jours
const L = (article, ca, marge, qte, extra) => Object.assign({ site: 'site-fictif', periode_debut: DEB, periode_fin: FIN, categorie: 'Rayon A', article, code_barres: null, ca, marge, quantite: qte, prix_achat: 1, prix_vente: 2, tva: 20 }, extra || {});
const lignes = () => [
  L('Avec releve', 50, 25, 25),                        // ventes et relevé
  L('Sans releve', 40, 20, 30),                        // ventes, aucun relevé
  L('Quantite absente', 10, 5, null),                  // quantité inconnue : ventes par jour absentes
  L('Quantite nulle', 0, 0, 0),                        // zéro mesuré
  L('Releve sans ventes', 10, 5, null),                // relevé mais quantité inconnue
  L('Service avec releve', 30, 30, 15),                // service : jamais de ventes par jour
  L('Service sans releve', 30, 30, 12),
  L('Fond B', 200, 60, 80), L('Fond C', 120, 30, 40), L('Fond D', 90, 10, 20),
];
const releves = [
  { article: 'Avec releve', quantite_theorique: 40, releve_le: '2026-11-09' },
  { article: 'Releve sans ventes', quantite_theorique: 8, releve_le: '2026-11-08' },
  { article: 'Service avec releve', quantite_theorique: 5, releve_le: '2026-11-08' },
  { article: 'Fond B', quantite_theorique: 0, releve_le: '2026-11-09' },
];
const natures = [
  { id: 'n1', article: 'Service avec releve', nature: 'service_commercial', declare_le: '2026-11-01T10:00:00Z' },
  { id: 'n2', article: 'Service sans releve', nature: 'service_commercial', declare_le: '2026-11-01T10:00:00Z' },
];
const precedent = () => lignes().map(r => Object.assign({}, r, { periode_debut: DEB0, periode_fin: FIN0, quantite: r.quantite === null ? null : Math.max(1, Math.round(r.quantite / 3)) }));

const CAS = [
  { nom: 'une seule période, avec et sans relevé, sans ventes, services', args: () => ({ products: lignes(), site: 'site-fictif', periodeDebut: DEB, periodeFin: FIN, natures, stockReleves: releves, dateReference: FIN }) },
  { nom: 'deux périodes (observation des ventes quotidiennes)', args: () => ({ products: lignes(), site: 'site-fictif', periodeDebut: DEB, periodeFin: FIN, natures, stockReleves: releves, dateReference: FIN, precedent: { rows: precedent(), debut: DEB0, fin: FIN0 } }) },
  { nom: 'aucun relevé de stock', args: () => ({ products: lignes(), site: 'site-fictif', periodeDebut: DEB, periodeFin: FIN, natures, stockReleves: [], dateReference: FIN }) },
  { nom: 'période courte (un jour)', args: () => ({ products: lignes().map(r => Object.assign(r, { periode_debut: FIN, periode_fin: FIN })), site: 'site-fictif', periodeDebut: FIN, periodeFin: FIN, natures, stockReleves: releves, dateReference: FIN }) },
  { nom: 'aucune vente (toutes quantités absentes)', args: () => ({ products: lignes().map(r => Object.assign(r, { quantite: null })), site: 'site-fictif', periodeDebut: DEB, periodeFin: FIN, natures, stockReleves: releves, dateReference: FIN }) },
];

// ---------- Épreuves ----------
function epreuves(PM, PMavant) {
  const res = [];
  const t = (nom, f) => { try { f(); res.push([nom, null]); } catch (e) { res.push([nom, e.message]); } };
  const par = (o, a) => o.mesures.find(m => m.article === a);
  const o1 = PM.mesurer(CAS[0].args());

  t('1. jours de période bornes incluses (diviseur)', () => {
    assert.strictEqual(o1.jours, 10);
    assert.strictEqual(PM.mesurer(CAS[3].args()).jours, 1);
  });
  t('2. ventes_par_jour = quantité / jours, avec relevé', () => {
    assert.strictEqual(par(o1, 'Avec releve').ventes_par_jour, 2.5);
  });
  t('3. ventes_par_jour disponible sans relevé de stock', () => {
    const m = par(o1, 'Sans releve');
    assert.strictEqual(m.stock.disponible, false);
    assert.strictEqual(m.ventes_par_jour, 3);
    const o3 = PM.mesurer(CAS[2].args());
    assert.strictEqual(par(o3, 'Avec releve').ventes_par_jour, 2.5);
  });
  t('4. sans quantité : absent (null), jamais 0 ; zéro mesuré reste 0', () => {
    assert.strictEqual(par(o1, 'Quantite absente').ventes_par_jour, null);
    assert.strictEqual(par(o1, 'Releve sans ventes').ventes_par_jour, null);
    assert.strictEqual(par(o1, 'Quantite nulle').ventes_par_jour, 0);
    PM.mesurer(CAS[4].args()).mesures.forEach(m => assert.strictEqual(m.ventes_par_jour, null, m.article));
  });
  t('5. service commercial : jamais de ventes par jour, avec ou sans relevé', () => {
    assert.strictEqual(par(o1, 'Service avec releve').ventes_par_jour, null);
    assert.strictEqual(par(o1, 'Service sans releve').ventes_par_jour, null);
  });
  t('6. un seul calcul : stock.ventes_par_jour est la même valeur que ventes_par_jour', () => {
    CAS.forEach(c => PM.mesurer(c.args()).mesures.filter(m => m.stock.disponible).forEach(m =>
      assert.ok(Object.is(m.stock.ventes_par_jour, m.ventes_par_jour), c.nom + ' / ' + m.article)));
  });
  t('7. période courte : quantité / 1', () => {
    assert.strictEqual(par(PM.mesurer(CAS[3].args()), 'Sans releve').ventes_par_jour, 30);
  });
  t('8. identité avant/après : sorties identiques au nouveau champ près, sur les 5 cas', () => {
    if (!PMavant) throw new Error('source « avant » introuvable');
    CAS.forEach(c => {
      const avant = PMavant.mesurer(c.args()), apres = PM.mesurer(c.args());
      apres.mesures.forEach(m => { assert.ok('ventes_par_jour' in m, c.nom + ' : champ absent sur ' + m.article); delete m.ventes_par_jour; });
      assert.deepStrictEqual(canon(apres), canon(avant), c.nom);
    });
  });
  return res;
}

// ---------- Exécution ----------
const AV = sourceAvant();
if (!AV) { console.log('ÉCHEC source « avant » introuvable (ni git c4ba9d6b, ni bloc PA-3a reconnu)'); process.exit(1); }
const PMavant = charger(AV.s);
console.log('Référence avant : ' + AV.origine);
let n = 0, ko = 0;
epreuves(charger(SOURCE), PMavant).forEach(([nom, err]) => {
  n++;
  if (err) { ko++; console.log('ÉCHEC ' + nom + ' : ' + err); } else console.log('OK ' + nom);
});
if (ko) { console.log(ko + ' épreuve(s) en échec sur ' + n); process.exit(1); }

// ---------- Mutants : chacun doit faire échouer au moins une épreuve ----------
const MUTANTS = [
  ['sortie modifiée (couverture)', 'couverture_jours: ventesJour && ventesJour > 0 ? q / ventesJour : null', 'couverture_jours: ventesJour && ventesJour > 0 ? q / ventesJour + 1 : null'],
  ['ventes_par_jour recalculé en double dans le bloc stock', 'ventes_par_jour: ventesJour,', 'ventes_par_jour: qte !== null && cur.jours ? qte / cur.jours : null,'],
  ['exposé seulement si un relevé existe', 'm.ventes_par_jour = ventesJour;', 'm.ventes_par_jour = dernierReleve(a.stockReleves, r) ? ventesJour : null;'],
  ['champ non exposé', 'm.ventes_par_jour = ventesJour;', ''],
  ['service non exclu', 'const ventesJour = !service && qte !== null', 'const ventesJour = qte !== null'],
  ['absent rendu 0', 'qte / cur.jours : null;\n      m.ventes_par_jour', 'qte / cur.jours : 0;\n      m.ventes_par_jour'],
  ['diviseur changé (jours - 1)', 'cur.jours ? qte / cur.jours : null;\n      m.ventes_par_jour', 'cur.jours ? qte / Math.max(1, cur.jours - 1) : null;\n      m.ventes_par_jour'],
];
let tues = 0;
MUTANTS.forEach(([nom, avant, apres]) => {
  assert.strictEqual(SOURCE.split(avant).length, 2, 'mutant « ' + nom + ' » : ancre absente ou non unique');
  let PMm;
  try { PMm = charger(SOURCE.replace(avant, apres)); } catch (e) { tues++; console.log('TUÉ ' + nom + ' (ne se charge pas)'); return; }
  const r = epreuves(PMm, PMavant).filter(([, e]) => e);
  if (r.length) { tues++; console.log('TUÉ ' + nom + ' par : ' + r.map(([x]) => x.split('.')[0]).join(', ')); }
  else console.log('SURVIVANT ' + nom);
});
assert.strictEqual(tues, MUTANTS.length, (MUTANTS.length - tues) + ' mutant(s) survivant(s)');
console.log(n + ' épreuves vertes, ' + tues + ' mutants tués');
