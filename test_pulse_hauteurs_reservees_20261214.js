// Recette du 14/12/2026 (Guardian 7699144125, règle 7 : décalage 0) : le squelette de Pulse a la hauteur du contenu final.
// Sources relevées : la carte, prisePosteHote, section-tag, pulseDate, le pied de carte. Causes : lignes de la date et de la signature absentes du bandeau,
// fantômes d'axes et de priorités plus bas que les vrais, synthèse sur une ligne au lieu de deux ou trois, parcours du quart ajouté après coup.
// Aucun navigateur ici : l'épreuve vérifie que chaque hauteur est RÉSERVÉE par une règle et que les fantômes portent la structure du contenu final.
'use strict';
const fs = require('fs'), path = require('path');
const APP = fs.readFileSync(path.join(__dirname, 'NEXUS-App-v1.html'), 'utf8');
const DSK = fs.readFileSync(path.join(__dirname, 'nexus-desktop.js'), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const regle = (src, sel) => { const l = src.split('\n').find((x) => x.trim().startsWith(sel + '{') || x.trim().startsWith(sel + ' {')); return l || ''; };

function verifier(src, dsk) {
  dsk = dsk || DSK;
  const res = [];
  const carte = src.slice(src.indexOf('<div class="entreprise-card nsk-sec"'), src.indexOf('<aside class="pulse-pilotage"'));
  res.push(['bandeau : la ligne de signature et la ligne de date gardent leur hauteur (1,5 em, l\'interligne de .nx-signature) avant l\'arrivée du texte', /#pulseSignature, #pulseDate\{min-height:1\.5em;\}/.test(src)]);
  res.push(['synthèse : trois lignes réservées sur mobile, deux sur bureau', /#entrepriseSynthese\{min-height:calc\(14px \* 1\.65 \* 3\);\}/.test(src) && /body\.nexus-desktop #entrepriseSynthese\{min-height:calc\(14px \* 1\.65 \* 2\);\}/.test(src)]);
  res.push(['priorités : trois lignes de 44 px et leurs deux interstices réservés', /#entreprisePriorites\{min-height:calc\(3 \* 44px \+ 2 \* 2px\);\}/.test(src)]);
  res.push(['mobile : priorités à 48 px par ligne et axes à 92 px minimum, fantômes et vrais axes ensemble (remesure 7699681262)', /body:not\(\.nexus-desktop\) #entreprisePriorites\{min-height:calc\(3 \* 48px \+ 2 \* 2px\);\}/.test(src) && /body:not\(\.nexus-desktop\) \.priorites-ligne\.nsk\{min-height:48px;\}/.test(src) && /body:not\(\.nexus-desktop\) \.entreprise-axes \.entreprise-axe\{min-height:92px;\}/.test(src)]);
  res.push(['les trois fantômes de priorité utilisent la ligne réelle (.priorites-ligne, 44 px minimum)', (carte.match(/<li><span class="priorites-ligne nsk" data-k="block" aria-hidden="true">/g) || []).length === 3 && /\.priorites-ligne\{[^}]*min-height:44px/.test(src)]);
  const ghost = '<span class="entreprise-axe nsk" data-k="block" aria-hidden="true"><span class="axe-icone"><span class="axe-icone-fantome"></span></span><span class="axe-point"></span><span class="axe-nom">';
  res.push(['les six fantômes d\'axe portent la structure d\'un vrai axe (icône 20 px, point, nom, état, chevron)', carte.split(ghost).length - 1 === 6 && /axe-etat">Lecture en cours<\/span><span class="entreprise-axe-chevron">›<\/span><\/span>/.test(carte) && /\.entreprise-axe \.axe-icone-fantome\{display:block; width:20px; height:20px;\}/.test(src) && /\.entreprise-axe \.axe-icone\{[^}]*width:20px; height:20px/.test(src)]);
  res.push(['l\'axe en attente rendu par la page a la même structure que les six fantômes', src.includes("a.classe === 'attente' ? '" + ghost)]);
  res.push(['le pied de carte est présent dès le squelette (lien vers Brief, texte « plus » vide)', /<div class="entreprise-footer">\s*<span id="entreprisePrioritesPlus"><\/span>\s*<a class="entreprise-brief-lien"/.test(carte)]);
  res.push(['le poste en cours réserve la hauteur du parcours du quart (104 px) dès son rendu, comme body:has(.am-parcours)', /body:has\(\.am-marqueur\) \.ap-poste\.am-poste\.am-parcours-attendu\{min-height:104px;\}/.test(src) && /body:has\(\.am-marqueur\):has\(\.am-parcours\) \.am-poste\{height:auto; min-height:104px;\}/.test(src) && /am-parcours-attendu/.test(src.slice(src.indexOf('function renderPrisePoste')))]);
  const iBarre = dsk.indexOf('nexusRoleGestion().then((gestion) => { gestionPage = !!gestion; return gestion ? nexusInstallerBarreMobile() : null; })'), iBouton = dsk.indexOf('      poserBoutonVueBureau();');
  res.push(['le bouton flottant « Vue bureau » est posé après la barre mobile (il naît à sa place finale, plus de déplacement)', iBarre > 0 && iBouton > iBarre && (dsk.match(/poserBoutonVueBureau/g) || []).length === 2]);
  return res;
}
console.log('Pulse : hauteurs réservées du squelette (14/12/2026)');
verifier(APP).forEach(([m, c]) => ok(c, m));
const mutants = [
  ['la ligne de date n\'est plus réservée', (s) => s.replace('#pulseSignature, #pulseDate{min-height:1.5em;}', '')],
  ['la synthèse n\'est plus réservée', (s) => s.replace('#entrepriseSynthese{min-height:calc(14px * 1.65 * 3);}', '')],
  ['les priorités ne sont plus réservées', (s) => s.replace('#entreprisePriorites{min-height:calc(3 * 44px + 2 * 2px);}', '')],
  ['un fantôme d\'axe sans icône', (s) => s.replace('<span class="axe-icone"><span class="axe-icone-fantome"></span></span>', '<span class="axe-icone"></span>')],
  ['les fantômes de priorité redeviennent des lignes basses', (s) => s.split('<li><span class="priorites-ligne nsk" data-k="block" aria-hidden="true">').join('<li class="priorites-vide nsk" data-k="block"><span>')],
  ['les axes mobiles ne partagent plus une hauteur minimale', (s) => s.replace('.entreprise-axes .entreprise-axe{min-height:92px;}', '.entreprise-axes .entreprise-axe{}')],
  ['le parcours n\'est plus réservé', (s) => s.replace('am-parcours-attendu{min-height:104px;}', 'am-parcours-attendu{}')],
];
{
  const m = DSK.replace('    let gestionPage = false;', '    let gestionPage = false;\n      poserBoutonVueBureau();'); if (m === DSK) throw new Error('mutant bouton sans effet');
  ok(verifier(APP, m).some(([, c]) => !c), 'mutant « le bouton est posé avant la barre » : détecté');
}
for (const [nom, mut] of mutants) {
  const m = mut(APP); if (m === APP) throw new Error('le mutant « ' + nom + ' » ne change rien');
  ok(verifier(m).some(([, c]) => !c), 'mutant « ' + nom + ' » : détecté');
}
console.log(n + ' épreuves');
