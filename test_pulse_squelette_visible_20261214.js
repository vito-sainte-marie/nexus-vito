// Recette du 14/12/2026 (Guardian 7698573119, défaut 1) : le squelette de Pulse doit être VISIBLE pendant le chargement (règle 1 : jamais de page vide).
// `body.accueil-attente` cachait tout `.app` jusqu'à la fin du premier lot. Il est levé dès que la mise en page de l'en-tête est fixée, avant les lectures.
'use strict';
const fs = require('fs'), path = require('path');
const APP = fs.readFileSync(path.join(__dirname, 'NEXUS-App-v1.html'), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }

function verifier(src) {
  const res = [];
  const iMarq = src.indexOf('renderPrisePoste(employee, serviceCourant, estNiveauManager);');
  const iBranche = src.indexOf('pointageRequisManager = await chargerPointageRequisManager(employee.site_id);');
  const iPoste = src.indexOf('await initPosteManager(employee);');
  const iLeve = src.lastIndexOf('accueilPret();', iBranche);
  res.push(['l\'attente est levée dans la branche gestion, après le marqueur d\'en-tête (renderPrisePoste) et avant toute lecture', iMarq > 0 && iLeve > iMarq && iLeve < iBranche && iBranche < iPoste]);
  res.push(['entre le marqueur d\'en-tête et la levée, aucune lecture réseau n\'est attendue (aucun await)', iLeve > iMarq && !/\bawait\b/.test(src.slice(src.indexOf('if (estNiveauManager) {\n      document.getElementById(\'conseillerEmployeWrap\')'), iLeve))]);
  res.push(['la levée tardive (après le premier lot) et le filet de 8 s restent', /\}\)\.finally\(accueilPret\);/.test(src) && /setTimeout\(accueilPret, 8000\);/.test(src)]);
  res.push(['la règle de masquage ne change pas : en-tête invisible mais place gardée, jamais display:none', /body\.accueil-attente \.app > \*:not\(\.header\)\{visibility:hidden !important;\}/.test(src) && !/body\.accueil-attente[^{]*\{[^}]*display\s*:\s*none/.test(src)]);
  return res;
}
console.log('Pulse : le squelette est visible pendant le chargement (14/12/2026)');
verifier(APP).forEach(([m, c]) => ok(c, m));
const mutants = [
  ['l\'attente n\'est levée qu\'après le premier lot', (s) => s.replace("      accueilPret();\n      pointageRequisManager = await chargerPointageRequisManager", "      pointageRequisManager = await chargerPointageRequisManager").replace("      await initPosteManager(employee);\n", "      await initPosteManager(employee);\n      accueilPret();\n")],
  ['l\'attente est levée après la lecture du pointage', (s) => s.replace("      accueilPret();\n      pointageRequisManager = await chargerPointageRequisManager(employee.site_id);", "      pointageRequisManager = await chargerPointageRequisManager(employee.site_id);\n      accueilPret();")],
  ['l\'attente est levée avant le marqueur d\'en-tête', (s) => s.replace('renderPrisePoste(employee, serviceCourant, estNiveauManager);', 'accueilPret(); renderPrisePoste(employee, serviceCourant, estNiveauManager);').replace("      accueilPret();\n      pointageRequisManager", "      pointageRequisManager")],
];
for (const [nom, mut] of mutants) {
  const m = mut(APP); if (m === APP) throw new Error('le mutant « ' + nom + ' » ne change rien');
  ok(verifier(m).some(([, c]) => !c), 'mutant « ' + nom + ' » : détecté');
}
console.log(n + ' épreuves');
