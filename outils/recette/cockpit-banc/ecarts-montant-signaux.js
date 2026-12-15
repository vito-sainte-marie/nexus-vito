'use strict';
// Écarts entre le montant lu dans le motif d'un signal (ce que la carte de Cockpit affiche, épreuve 1b) et son champ structuré impact_mesure_eur.
// Lecture seule, valeurs FICTIVES : aucune lecture de base. La lecture du motif se fait avec la fonction RÉELLE de la page (montantEtOccurrences).
// Cause établie dans nexus-risques-moteur.js (classifierNiveau) : le motif est écrit à la transition de niveau, avec `impactMesure.toFixed(0)` (euro entier) ;
// impact_mesure_eur est ensuite remis à jour à chaque détection, avec ses centimes. Les deux divergent donc (a) par l'arrondi à l'euro, (b) quand le montant
// a bougé depuis la dernière transition (motif périmé), (c) quand le motif n'a pas de montant (niveau posé sans impact mesuré). Question de moteur, à trancher à part.
// Usage : node outils/recette/cockpit-banc/ecarts-montant-signaux.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', '..', '..', 'NEXUS-Cockpit-v2.html'), 'utf8');
const i = html.indexOf('function montantEtOccurrences'), j = html.indexOf('\n    function carteUrgence', i);
if (i < 0 || j < 0) throw new Error('montantEtOccurrences introuvable dans la page');
const ctx = vm.createContext({ euros: (n) => n });
vm.runInContext(html.slice(i, j), ctx);
const CAS = [
  { id: 'sig-fictif-1', motif: 'Impact mesuré (120 €) sur 7 occurrences — la répétition démontre le risque.', impact_mesure_eur: 120.4 },
  { id: 'sig-fictif-2', motif: 'Impact mesuré de 48 € — suffisamment matériel pour être démontré.', impact_mesure_eur: 48 },
  { id: 'sig-fictif-3', motif: 'Impact mesuré (80 €) sur 4 occurrences — la répétition démontre le risque.', impact_mesure_eur: 135.75 },
  { id: 'sig-fictif-4', motif: 'Passage en surveillance : écart récurrent sans impact chiffré.', impact_mesure_eur: 62 },
  { id: 'sig-fictif-5', motif: 'Impact mesuré (1235 €) sur 3 occurrences — la répétition démontre le risque.', impact_mesure_eur: 1234.5 },
];
const lignes = [];
for (const c of CAS) {
  const m = vm.runInContext('montantEtOccurrences(' + JSON.stringify(c.motif) + ')', ctx), v = m.montant === '' ? null : m.montant; // `euros` est neutralisé : `montant` est le nombre lu
  const diff = v === null || v === undefined || Math.abs(v - c.impact_mesure_eur) >= 0.005;
  if (!diff) continue;
  const cause = (v === null || v === undefined) ? 'motif sans montant (niveau posé sans impact mesuré)' : (Math.abs(v - c.impact_mesure_eur) < 1 ? 'arrondi à l\'euro dans le motif (toFixed(0))' : 'motif périmé : le montant a changé depuis la dernière transition');
  lignes.push('| ' + c.id + ' | ' + (v === null || v === undefined ? '(aucun)' : v + ' €') + ' | ' + c.impact_mesure_eur + ' € | ' + cause + ' |');
}
console.log('| signal | lu dans le motif (carte) | impact_mesure_eur | cause |\n|---|---|---|---|\n' + lignes.join('\n'));
console.log('\n' + lignes.length + ' écart(s) sur ' + CAS.length + ' signaux fictifs.');
