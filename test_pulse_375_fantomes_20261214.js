// Recette de Guardian 7702299950 : à 375 px, le fantôme de la synthèse et celui de l'axe en attente ne dépassent plus la hauteur réservée (règle 7, décalage 0).
'use strict';
const fs = require('fs'), path = require('path');
const APP = fs.readFileSync(path.join(__dirname, 'NEXUS-App-v1.html'), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
console.log('Fantômes de Pulse à 375 px (14/12/2026)');
const gabSynth = (APP.match(/id="entrepriseSynthese">([^<]*)<\/div>/) || [, ''])[1];
// À 375 px, le texte de la carte occupe environ 300 px, soit une quarantaine de caractères de 14 px par ligne : trois lignes au plus.
ok(gabSynth.length > 20 && gabSynth.length <= 110, 'texte fantôme de la synthèse : ' + gabSynth.length + ' caractères (au plus trois lignes à 375 px, contre quatre avant : 92 px mesurés pour 69 px de contenu)');
ok(/#entrepriseSynthese\{min-height:calc\(14px \* 1\.65 \* 3\);\}/.test(APP), 'la synthèse réserve trois lignes (69 px) sur mobile');
ok(/body:not\(\.nexus-desktop\) \.entreprise-axes \.entreprise-axe\{min-height:92px;\}/.test(APP) && /body:not\(\.nexus-desktop\) \.entreprise-axes \.entreprise-axe\.nsk\{height:92px; overflow:hidden;\}/.test(APP), 'l\'axe fantôme (Marge en attente) a exactement 92 px sur mobile, un axe réel au moins 92 px');
ok(/#entreprisePriorites\.priorites-reservees\{min-height:calc\(5 \* 44px \+ 4 \* 2px\);\}/.test(APP) && /body:not\(\.nexus-desktop\) #entreprisePriorites\.priorites-reservees\{min-height:calc\(5 \* 48px \+ 4 \* 2px\);\}/.test(APP), 'la réserve des priorités reste un min-height de cinq lignes de 48 px (jamais une ligne fantôme ajoutée au contenu)');
const MUT = [
  ['texte fantôme long à nouveau', (s) => s.replace('Analyse de l\'état de chaque domaine de la station, avant la synthèse du jour.</div>', 'Analyse en cours de l\'état de chaque domaine de la station : anomalies confirmées, points à regarder et domaines mesurés, avant la synthèse du jour.</div>')],
  ['axe fantôme libre', (s) => s.replace('.entreprise-axe.nsk{height:92px; overflow:hidden;}', '.entreprise-axe.nsk{}')],
];
for (const [nom, f] of MUT) {
  const s2 = f(APP); if (s2 === APP) throw new Error('mutant sans effet : ' + nom);
  const t = (s2.match(/id="entrepriseSynthese">([^<]*)<\/div>/) || [, ''])[1];
  const casse = t.length > 110 || !/\.entreprise-axe\.nsk\{height:92px; overflow:hidden;\}/.test(s2);
  ok(casse, 'mutant « ' + nom + ' » : détecté');
}
console.log(n + ' épreuves');
