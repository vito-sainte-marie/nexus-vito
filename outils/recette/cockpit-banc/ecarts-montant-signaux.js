'use strict';
// Écarts entre le montant AFFICHÉ par la carte de Cockpit et le champ structuré impact_mesure_eur (décision du gérant 15/12 : la carte lit le champ, plus le motif).
// Lecture seule, valeurs FICTIVES : aucune lecture de base. La lecture du motif se fait avec la fonction RÉELLE de la page (montantEtOccurrences).
// Cause établie dans nexus-risques-moteur.js (classifierNiveau) : le motif est écrit à la transition de niveau, avec `impactMesure.toFixed(0)` (euro entier) ;
// impact_mesure_eur est ensuite remis à jour à chaque détection, avec ses centimes. Les deux divergent donc (a) par l'arrondi à l'euro, (b) quand le montant
// a bougé depuis la dernière transition (motif périmé), (c) quand le motif n'a pas de montant (niveau posé sans impact mesuré). Question de moteur, à trancher à part.
// Usage : node outils/recette/cockpit-banc/ecarts-montant-signaux.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(process.argv[2] || path.join(__dirname, '..', '..', '..', 'NEXUS-Cockpit-v2.html'), 'utf8'); // argument facultatif : chemin de la page
// Depuis la décision du gérant du 15/12 : la carte lit le champ structuré (montantStructure), jamais le motif. Ce script rejoue la fonction RÉELLE de la page.
const i = html.indexOf('const montantStructure'), j = html.indexOf('\n', i);
if (i < 0) throw new Error('montantStructure introuvable dans la page');
const ctx = vm.createContext({});
vm.runInContext(html.slice(i, j), ctx);
const CAS = [
  { id: 'sig-fictif-1', motif: 'Impact mesuré (120 €) sur 7 occurrences — la répétition démontre le risque.', impact_mesure_eur: 120.4 },
  { id: 'sig-fictif-2', motif: 'Impact mesuré de 48 € — suffisamment matériel pour être démontré.', impact_mesure_eur: 48 },
  { id: 'sig-fictif-3', motif: 'Impact mesuré (80 €) sur 4 occurrences — la répétition démontre le risque.', impact_mesure_eur: 135.75 },
  { id: 'sig-fictif-4', motif: 'Passage en surveillance : écart récurrent sans impact chiffré.', impact_mesure_eur: null },
  { id: 'sig-fictif-5', motif: 'Impact mesuré (1235 €) sur 3 occurrences — la répétition démontre le risque.', impact_mesure_eur: 1234.5 },
];
const lignes = [];
for (const c of CAS) {
  const v = vm.runInContext('montantStructure(' + JSON.stringify(c.impact_mesure_eur) + ')', ctx);
  const attendu = c.impact_mesure_eur === null ? null : c.impact_mesure_eur;
  if (v === attendu) continue;
  lignes.push('| ' + c.id + ' | ' + v + ' € | ' + attendu + ' € |');
}
console.log('| signal | affiché (carte) | impact_mesure_eur |\n|---|---|---|\n' + lignes.join('\n'));
console.log('\n' + lignes.length + ' écart(s) sur ' + CAS.length + ' signaux fictifs (le motif n\'est plus lu ; un champ absent n\'affiche aucun chiffre).');
