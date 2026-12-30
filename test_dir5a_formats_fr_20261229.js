'use strict';
// DIR-5a : le module pur nexus-formats-fr.js (G2 pluriel, formats français, dates) et son chargement.
// Chaque épreuve a au moins un mutant : le texte du module est modifié, rechargé dans un contexte isolé, et l'épreuve doit rougir.
// Aucune dépendance à git, à l'horloge ni au réseau.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const DIR = __dirname;
const SOURCE = fs.readFileSync(path.join(DIR, 'nexus-formats-fr.js'), 'utf8');
const FIN = '\u202f', NB = '\u00a0';

function charger(src) {
  const ctx = { console };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.NexusFormats;
}

const EPREUVES = {
  'nombre : virgule décimale, milliers par espace fine, arrondi symétrique, pas de -0'(F) {
    assert.strictEqual(F.nombre(1234.5, 1), '1' + FIN + '234,5');
    assert.strictEqual(F.nombre(1234567), '1' + FIN + '234' + FIN + '567');
    assert.strictEqual(F.nombre(12), '12');
    assert.strictEqual(F.nombre(1.005, 2), '1,01');
    assert.strictEqual(F.nombre(-1.005, 2), '-1,01');
    assert.strictEqual(F.nombre(-0.04, 1), '0,0');
    assert.strictEqual(F.nombre(-1234.5, 1), '-1' + FIN + '234,5');
  },
  'pourcentage : virgule, espace insécable avant le signe, une décimale par défaut'(F) {
    assert.strictEqual(F.pourcent(31.3), '31,3' + NB + '%');
    assert.strictEqual(F.pourcent(31.26), '31,3' + NB + '%');
    assert.strictEqual(F.pourcent(50, 0), '50' + NB + '%');
    assert.strictEqual(F.pourcent(100), '100,0' + NB + '%');
  },
  'euros et litres : unité après une espace insécable, décimales par défaut distinctes'(F) {
    assert.strictEqual(F.euros(12.5), '12,50' + NB + '\u20ac');
    assert.strictEqual(F.euros(1234.5, 0), '1' + FIN + '235' + NB + '\u20ac');
    assert.strictEqual(F.litres(12400), '12' + FIN + '400' + NB + 'L');
    assert.strictEqual(F.litres(12.34, 1), '12,3' + NB + 'L');
  },
  'entrée invalide : chaîne vide, jamais NaN ni undefined affichés'(F) {
    for (const v of [NaN, Infinity, -Infinity, null, undefined, '12', {}]) {
      assert.strictEqual(F.nombre(v), '');
      assert.strictEqual(F.pourcent(v), '');
      assert.strictEqual(F.euros(v), '');
      assert.strictEqual(F.litres(v), '');
      assert.strictEqual(F.quantite(v, 'jour'), '');
    }
  },
  'G2 pluriel : 0, 1 et 1,5 au singulier, 2 au pluriel, négatif comme son opposé'(F) {
    assert.strictEqual(F.pluriel(0, 'jour', 'jours'), 'jour');
    assert.strictEqual(F.pluriel(1, 'jour', 'jours'), 'jour');
    assert.strictEqual(F.pluriel(1.5, 'jour', 'jours'), 'jour');
    assert.strictEqual(F.pluriel(1.99, 'jour', 'jours'), 'jour');
    assert.strictEqual(F.pluriel(2, 'jour', 'jours'), 'jours');
    assert.strictEqual(F.pluriel(12, 'jour', 'jours'), 'jours');
    assert.strictEqual(F.pluriel(-1, 'jour', 'jours'), 'jour');
    assert.strictEqual(F.pluriel(-3, 'jour', 'jours'), 'jours');
    assert.strictEqual(F.pluriel(3, 'cheval', 'chevaux'), 'chevaux');
    assert.strictEqual(F.pluriel(3, 'jour'), 'jours');
    assert.strictEqual(F.pluriel(NaN, 'jour', 'jours'), 'jour');
  },
  'quantité : « 1,5 jour » au singulier, « 3 jours », « 2 jours » après arrondi'(F) {
    assert.strictEqual(F.quantite(1, 'jour', 'jours'), '1 jour');
    assert.strictEqual(F.quantite(1.5, 'jour', 'jours'), '1,5 jour');
    assert.strictEqual(F.quantite(0, 'jour', 'jours'), '0 jour');
    assert.strictEqual(F.quantite(3, 'jour', 'jours'), '3 jours');
    assert.strictEqual(F.quantite(1.96, 'jour', 'jours'), '2 jours');
    assert.strictEqual(F.quantite(2.5, 'jour', 'jours'), '2,5 jours');
  },
  'date : JJ/MM/AAAA depuis l\'ISO, jours inexistants refusés, bissextile'(F) {
    assert.strictEqual(F.dateFr('2026-12-29'), '29/12/2026');
    assert.strictEqual(F.dateFr('2026-12-29T08:30:00Z'), '29/12/2026');
    assert.strictEqual(F.dateFr('2026-01-05'), '05/01/2026');
    assert.strictEqual(F.dateFr('2028-02-29'), '29/02/2028');
    assert.strictEqual(F.dateFr('2026-02-29'), '');
    assert.strictEqual(F.dateFr('2100-02-29'), '');
    assert.strictEqual(F.dateFr('2000-02-29'), '29/02/2000');
    assert.strictEqual(F.dateFr('2026-13-01'), '');
    assert.strictEqual(F.dateFr('2026-04-31'), '');
    assert.strictEqual(F.dateFr('12/29/2026'), '');
    assert.strictEqual(F.dateFr(new Date(0)), '');
    assert.strictEqual(F.dateFr(null), '');
  },
  'le module expose exactement son contrat'(F) {
    assert.deepStrictEqual(Object.keys(F).sort(), ['dateFr', 'euros', 'litres', 'nombre', 'pluriel', 'pourcent', 'quantite']);
  }
};

// Mutants : [libellé, texte à remplacer, remplaçant, épreuve qui doit rougir].
const MUTANTS = [
  ['milliers par espace ordinaire', "ESPACE_MILLIERS = '\\u202f'", "ESPACE_MILLIERS = ' '", 'nombre'],
  ['virgule remplacée par un point', "(parties[1] ? ',' + parties[1] : '')", "(parties[1] ? '.' + parties[1] : '')", 'nombre'],
  ['arrondi non symétrique', "const signe = x < 0 ? -1 : 1;", "const signe = 1;", 'nombre'],
  ['arrondi par toFixed (piège flottant)', "const bascule = Number(Math.round(Math.abs(x) + 'e' + decimales) + 'e-' + decimales);", "const bascule = Number(Math.abs(x).toFixed(decimales));", 'nombre'],
  ['moins zéro affiché', "if (v < 0) sortie = '-' + sortie;", "if (x < 0) sortie = '-' + sortie;", 'nombre'],
  ['espace ordinaire avant le signe pour cent', "n + ESPACE_UNITE + '%'", "n + ' ' + '%'", 'pourcentage'],
  ['pourcentage sans décimale par défaut', "nombre(x, decimalesValides(decimales, 1))", "nombre(x, decimalesValides(decimales, 0))", 'pourcentage'],
  ['euros sans décimales par défaut', "decimalesValides(decimales, 2)", "decimalesValides(decimales, 0)", 'euros'],
  ['symbole euro retiré', "ESPACE_UNITE + '\\u20ac'", "ESPACE_UNITE + ''", 'euros'],
  ['litres sans espace insécable', "n + ESPACE_UNITE + 'L'", "n + 'L'", 'euros'],
  ['NaN affiché', "if (!estNombre(x)) return '';", "if (typeof x !== 'number') return '';", 'entrée invalide'],
  ['pluriel dès 1,01 (n > 1)', "Math.abs(n) >= 2 ?", "Math.abs(n) > 1 ?", 'G2'],
  ['zéro au pluriel', "Math.abs(n) >= 2 ?", "Math.abs(n) >= 2 || n === 0 ?", 'G2'],
  ['négatif jamais au pluriel', "Math.abs(n) >= 2 ?", "n >= 2 ?", 'G2'],
  ['pluriel sans repli en s', "(plusieurs === undefined ? un + 's' : plusieurs)", "(plusieurs === undefined ? un : plusieurs)", 'G2'],
  ['quantité sans arrondi', "const arrondi = arrondir(n, 1);", "const arrondi = n;", 'quantité'],
  ['quantité accordée sur le nombre brut', "pluriel(arrondi, un, plusieurs)", "pluriel(n, un, plusieurs)", 'quantité'],
  ['date en ordre américain', "return m[3] + '/' + m[2] + '/' + m[1];", "return m[2] + '/' + m[3] + '/' + m[1];", 'date'],
  ['jours du mois non vérifiés', "j > joursDuMois[mo - 1]", "j > 31", 'date'],
  ['bissextile ignorée', "((a % 4 === 0 && a % 100 !== 0) || a % 400 === 0) ? 29 : 28", "(a % 4 === 0) ? 29 : 28", 'date'],
  ['objet Date accepté', "if (typeof iso !== 'string') return '';", "if (iso && typeof iso.toISOString === 'function') iso = iso.toISOString(); if (typeof iso !== 'string') return '';", 'date'],
  ['fonction en trop exportée', "{ nombre, pourcent, euros, litres, dateFr, pluriel, quantite }", "{ nombre, pourcent, euros, litres, dateFr, pluriel, quantite, estNombre }", 'contrat']
].filter(m => m[2] !== null);

let nb = 0;
const F = charger(SOURCE);
for (const [nom, fn] of Object.entries(EPREUVES)) { fn(F); nb++; }

for (const [lib, ancre, rempl, cible] of MUTANTS) {
  assert.strictEqual(SOURCE.split(ancre).length, 2, 'ancre de mutant absente ou non unique : ' + lib);
  let FM;
  try { FM = charger(SOURCE.replace(ancre, rempl)); } catch (e) { nb += 0; continue; }
  const rouges = Object.entries(EPREUVES).filter(([nom, fn]) => { try { fn(FM); return false; } catch (e) { return true; } }).map(([nom]) => nom);
  assert(rouges.length > 0, 'mutant NON détecté : ' + lib);
  assert(rouges.some(n => n.indexOf(cible) !== -1), 'mutant « ' + lib + ' » rouge ailleurs que sur « ' + cible + ' » : ' + rouges.join(' | '));
}

// Garde du fichier : aucun caractère insécable, aucun tiret long, aucune dépendance de plateforme.
assert(!/[\u00a0\u202f\u2014]/.test(SOURCE), 'le module contient un caractère insécable ou un tiret long');
assert(!/\b(document|window\.|fetch|XMLHttpRequest|Intl|Date\b|localStorage)/.test(SOURCE.replace(/\/\/.*$/gm, '')), 'le module doit rester pur (ni DOM, ni réseau, ni Intl, ni Date)');

// Chargement : le module est présent AVANT le premier script nexus-* des 12 pages prévues, absent des pages gelées, et aucune page ne l'appelle encore.
const PAGES = ['App-v1', 'Brief-v1', 'Campagne-v1', 'Campagne-v2', 'Carburants-Pilotage-v1', 'FDJ-Analyse-v1', 'Produits-v1', 'Rapport-v1', 'Rayon-v1', 'Scanner-v1', 'Tempo-v2', 'Verify-v1'].map(p => 'NEXUS-' + p + '.html');
const GELEES = ['NEXUS-Inventaire-Manager-v1.html', 'NEXUS-Catalogue-Anomalies-v1.html', 'NEXUS-Controle-Catalogue-v1.html', 'NEXUS-Dates-Courtes-v1.html', 'NEXUS-Dates-Courtes-Releve-v1.html', 'nexus-lecture-code.js'];
const BALISE = /<script (?:defer )?src="nexus-formats-fr\.js(?:\?v=[^"]+)?"><\/script>/;
function verifierChargement(lire) {
  const pb = [];
  for (const p of PAGES) {
    const h = lire(p);
    const m = BALISE.exec(h);
    if (!m) { pb.push(p + ' ne charge pas le module'); continue; }
    if (h.split('nexus-formats-fr.js').length !== 2) pb.push(p + ' charge le module plus d\'une fois');
    // Les scripts posés par le build (configuration, page, bandeau d'environnement) sont synchrones et précèdent tout : ils ne comptent pas.
    const premier = /<script[^>]*src="nexus-(?!formats-fr|config\.js|page\.js|bandeau-environnement\.js)[^"]*"/.exec(h);
    if (premier && premier.index < m.index) pb.push(p + ' charge un script nexus avant le module');
  }
  for (const g of GELEES) if (lire(g).indexOf('nexus-formats-fr') !== -1) pb.push(g + ' (gelée) référence le module');
  return pb;
}
const lireDisque = f => fs.readFileSync(path.join(DIR, f), 'utf8');
assert.deepStrictEqual(verifierChargement(lireDisque), [], 'chargement du module');
nb++;
// Mutants du chargement.
const un = PAGES[1];
assert(verifierChargement(f => f === un ? lireDisque(f).replace(BALISE, '') : lireDisque(f)).length > 0, 'mutant « module retiré d\'une page » non détecté');
assert(verifierChargement(f => f === un ? lireDisque(f).replace(BALISE, '').replace(/(<script[^>]*src="nexus-[^"]*"[^>]*><\/script>)/, '$1\n<script src="nexus-formats-fr.js?v=20261229-1300"></script>') : lireDisque(f)).length > 0, 'mutant « module après le premier script nexus » non détecté');
assert(verifierChargement(f => f === GELEES[0] ? lireDisque(f) + '<script src="nexus-formats-fr.js?v=20261229-1300"></script>' : lireDisque(f)).length > 0, 'mutant « module sur une page gelée » non détecté');
assert(verifierChargement(f => f === un ? lireDisque(f).replace(BALISE, m => m + m) : lireDisque(f)).length > 0, 'mutant « module chargé deux fois » non détecté');

// Aucune page ni aucun script ne l'appelle encore : le lot 5a ne migre rien.
// ÉCART DÉCLARÉ (MARGE-STOCK-CARBURANT lot 2, #789, 30/12/2026) : le rendu neuf de la rubrique Marge (nexus-carburant-marge-affichage.js) est le premier appelant, écrit dès l'origine sur NexusFormats ; aucune page existante n'est migrée.
const appelants = fs.readdirSync(DIR).filter(f => /\.(html|js)$/.test(f) && !/^test_|^nexus-formats-fr\.js$|^nexus-carburant-marge-affichage\.js$/.test(f)).filter(f => /NexusFormats\b/.test(lireDisque(f)));
assert.deepStrictEqual(appelants, [], 'le lot DIR-5a ne migre aucune page : appel trouvé dans ' + appelants.join(', '));
nb++;

console.log('OK : ' + nb + ' épreuves, ' + MUTANTS.length + ' mutants du module et 4 du chargement détectés, 0 rouge');
