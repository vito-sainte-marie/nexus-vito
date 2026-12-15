'use strict';
// Correctif de recette (Guardian 7748372620) : à 320 px le chevron « Précédent » recouvrait la fin du nom dans « Bonjour <nom> ». Cause : le bouton (44 px, sous Menu, à droite) descendait à la hauteur de la ligne de salutation.
// Correctif : sous 400 px (variante chevron) le bouton se pose juste sous Menu (top:48px), au-dessus de la ligne de salutation, quelle que soit la longueur du nom. Présentation seule.
// La géométrie réelle (rectangle du chevron contre rectangle du nom, 320 px) est éprouvée par la partie 6 du banc de recette ; ici, la règle de la feuille de style et ses mutants.
const fs = require('fs'), path = require('path');
const CK = fs.readFileSync(path.join(__dirname, 'NEXUS-Cockpit-v2.html'), 'utf8');
let n = 0; const ok = (c, m) => { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); };
const garde = (c) => /@media \(max-width:1024px\)\{ #nexus-header\.cockpit-bandeau \.nexus-retour-btn\{top:48px; width:44px; padding:0;/.test(c) && /#nexus-header\.cockpit-bandeau \.nexus-retour-btn\{position:absolute; top:70px; right:18px;/.test(c);
ok(garde(CK), 'jusqu\'à 1024 px (vue mobile), UNE SEULE forme : le chevron « Précédent » est posé sous Menu (top:48px), hors de la ligne de salutation, à toutes les largeurs ; la règle de base (bureau, top:70px) est inchangée');
ok(!/@media \(max-width:399px\)\{ #nexus-header\.cockpit-bandeau \.nexus-retour-btn/.test(CK), 'aucune seconde forme du bouton sous 400 px : la forme à libellé complet ne subsiste pas dans la vue mobile');
ok(/aria-label', 'Précédent'/.test(CK), 'le nom accessible « Précédent » est conservé');
for (const [nom, f] of [['chevron de nouveau à la hauteur de la salutation', (c) => c.replace('.nexus-retour-btn{top:48px; width:44px;', '.nexus-retour-btn{width:44px;')], ['la forme chevron redevient réservée aux écrans de moins de 400 px (deux formes en vue mobile)', (c) => c.replace('@media (max-width:1024px){ #nexus-header.cockpit-bandeau .nexus-retour-btn{top:48px;', '@media (max-width:399px){ #nexus-header.cockpit-bandeau .nexus-retour-btn{top:48px;')], ['règle de base modifiée', (c) => c.replace('position:absolute; top:70px; right:18px;', 'position:absolute; top:60px; right:18px;')]]) { const c2 = f(CK); ok(c2 !== CK, 'mutant appliqué : ' + nom); ok(!garde(c2), 'mutant détecté : ' + nom); }
// ---- Cinq points du gérant (7748517536) : mutants rouges pour chaque correction
const pts = {
  fraicheur: (c) => /const ref = String\(IMPORT_CADENCE\.premiere_echeance_manquee \|\| ''\);/.test(c) && /Import en retard de \$\{n\} jour\$\{n > 1 \? 's' : ''\}\$\{srcs\.length \? ' \(' \+ srcs\.join\(' et '\) \+ '\)' : ''\}\$\{\/\^\\d\{4\}-\\d\{2\}-\\d\{2\}\/\.test\(ref\) \? ', compté depuis l\\'échéance du '/.test(c) && !/'Ventes au ' \+ fmtJourMois\(dates\.ventes\)/.test(c),
  occurrences: (c) => /intitule = 'Écart constaté';/.test(c) && !/Écart constaté\$\{rec/.test(c),
  tuile: (c) => /return `recommandations d'après les ventes du \$\{jm\(/.test(c),
};
for (const [k, g] of Object.entries(pts)) ok(g(CK), 'point « ' + k + ' » : correction en place');
const MUTP = [
  ['fraicheur', 'la date des ventes revient dans la phrase du retard', (c) => c.replace("meta.push(`Import en retard de ${n}", "meta.push(`${dates.ventes ? 'Ventes au ' + fmtJourMois(dates.ventes) : 'Ventes : date inconnue'}, import en retard de ${n}")],
  ['fraicheur', 'la source du retard (ventes.etat, stock.etat) n\'est plus nommée', (c) => c.replace("${srcs.length ? ' (' + srcs.join(' et ') + ')' : ''}", '')],
  ['fraicheur', 'la référence de la RPC n\'est plus lue', (c) => c.replace("String(IMPORT_CADENCE.premiere_echeance_manquee || '')", "''")],
  ['occurrences', 'le nombre d\'occurrences revient dans le titre', (c) => c.replace("intitule = 'Écart constaté';", "{ const rec = Number(s.recurrence_count) || 0; intitule = `Écart constaté${rec > 1 ? ', ' + rec + ' fois' : ''}`; }")],
  ['tuile', 'la tuile redit « ventes du » sans dire ce que compte le nombre', (c) => c.replace("return `recommandations d'après les ventes du", "return `ventes du")],
];
for (const [k, nom, f] of MUTP) { const c2 = f(CK); ok(c2 !== CK, 'mutant appliqué : ' + nom); ok(!pts[k](c2), 'mutant détecté : ' + nom); }
console.log('\n' + n + ' épreuves');
