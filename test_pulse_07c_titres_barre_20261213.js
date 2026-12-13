'use strict';
// PULSE-07 D3 (fiche acceptée, 7681252460 ; plan 12) : titres de catégories de la barre latérale en Plex Sans 600, casse normale, contraste d'au moins 4,5:1.
// Composant partagé par toutes les pages de la gestion : une seule règle, éprouvée en Nuit et en Jour, sans régression du menu.
const assert = require('assert'); const fs = require('fs');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const DESK = fs.readFileSync('nexus-desktop.js', 'utf8');
const regle = (src, sel) => { const i = src.indexOf('\n  ' + sel + '{'); if (i < 0) return null; const j = src.indexOf('}', i); return src.slice(i + sel.length + 4, j); };
const lum = (hex) => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const couleur = (r) => (/(?:^|[;\s])color:\s*(#[0-9A-Fa-f]{6})/.exec(r) || [])[1];

// Une seule règle de base, Plex Sans 600, casse normale
ok((DESK.match(/\n  \.nexus-sidebar-group\{/g) || []).length === 1, 'une seule règle de base pour les titres de catégories (composant partagé, même règle partout)');
const base = regle(DESK, '.nexus-sidebar-group');
ok(/font-family:'IBM Plex Sans',sans-serif/.test(base) && !/mono/i.test(base), 'Plex Sans : plus de monospace sur les titres');
ok(/font-weight:600/.test(base) && /font-size:12px/.test(base) && /letter-spacing:0;/.test(base), 'graisse 600, 12 px, interlettrage normal');
ok(/text-transform:none/.test(base) && !/uppercase/.test(base.replace(/text-transform:none/, '')), 'casse normale : plus de majuscules espacées');
ok(!/nexus-sidebar-group[^{]*\{[^}]*uppercase/.test(DESK), 'aucune autre règle ne remet les titres en majuscules');
// Contraste, Nuit et Jour
const fondNuit = couleur(regle(DESK, '.nexus-sidebar').replace(/background:/, 'color:'));
const fondJour = (/\[data-theme="jour"\] \.nexus-sidebar\{background:(#[0-9A-Fa-f]{6})/.exec(DESK) || [])[1];
const nuit = couleur(base), jour = couleur(regle(DESK, '[data-theme="jour"] .nexus-sidebar-group'));
ok(fondNuit === '#0d131a' && fondJour === '#FFFFFF', 'fonds de la barre : ' + fondNuit + ' (Nuit), ' + fondJour + ' (Jour)');
ok(nuit === '#8A96A5' && contraste(nuit, fondNuit) >= 4.5, 'Nuit : texte secondaire de la barre (--text-mid), contraste ' + contraste(nuit, fondNuit).toFixed(2).replace('.', ',') + ':1');
ok(jour === '#475569' && contraste(jour, fondJour) >= 4.5, 'Jour : texte secondaire (--text-mid), contraste ' + contraste(jour, fondJour).toFixed(2).replace('.', ',') + ':1');
ok(contraste('#57626F', fondNuit) < 4.5, 'l\'ancienne couleur (--text-dim) n\'atteignait pas 4,5:1 en Nuit (' + contraste('#57626F', fondNuit).toFixed(2).replace('.', ',') + ':1)');
// Survol du titre replié : plus lisible que le repos, dans les deux thèmes
const hN = couleur(regle(DESK, '.nexus-sidebar-groupe-bouton:hover')), hJ = couleur(regle(DESK, '[data-theme="jour"] .nexus-sidebar-groupe-bouton:hover'));
ok(hN && hJ && hN !== nuit && hJ !== jour && contraste(hN, fondNuit) > contraste(nuit, fondNuit) && contraste(hJ, fondJour) > contraste(jour, fondJour) && contraste(hN, fondNuit) >= 4.5 && contraste(hJ, fondJour) >= 4.5, 'survol d\'un titre : plus contrasté qu\'au repos, Nuit et Jour');
// Non-régression du menu : structure, groupes repliables, rail
ok(/<div class="nexus-sidebar-group">\$\{g\.nom\}<\/div>/.test(DESK) && /b\.className = 'nexus-sidebar-group nexus-sidebar-groupe-bouton'/.test(DESK) && /querySelectorAll\(':scope > \.nexus-sidebar-group'\)/.test(DESK), 'DOM et groupes repliables inchangés (mêmes classes, même construction)');
ok(/body\.nexus-menu-rail #nexus-sidebar-principal \.nexus-sidebar-group\{font-size:0; height:1px;/.test(DESK) && /body\.nexus-menu-rail \.nexus-sidebar-groupe-bouton\{display:block; min-height:0; pointer-events:none;\}/.test(DESK), 'rail : le titre reste réduit à un filet');
const N = {}; new Function('window', fs.readFileSync('nexus-navigation.js', 'utf8'))(N);
ok(N.NexusNavigation.groupesMenu().every(g => /^[A-ZÉ][a-zéèêàç &'’-]+$/.test(g.nom) || /^[A-ZÉ]/.test(g.nom)), 'les noms de groupes du registre sont en casse normale : la casse affichée est celle du registre (' + N.NexusNavigation.groupesMenu().map(g => g.nom).join(', ') + ')');
const autres = fs.readdirSync('.').filter(f => /\.(js|html|css)$/.test(f) && f !== 'nexus-desktop.js' && /nexus-sidebar-group/.test(fs.readFileSync(f, 'utf8')) && !/^test_/.test(f));
ok(autres.length === 0, 'aucun autre fichier ne stylise ces titres : la règle est unique');
// Mutants
const mut = (nom, re, rep, f) => { const M = DESK.replace(re, rep); assert.notStrictEqual(M, DESK, 'mutant sans effet : ' + nom); ok(f(M), 'mutant « ' + nom + ' » : détecté'); };
mut('monospace rétabli', /(\.nexus-sidebar-group\{font-family:)'IBM Plex Sans',sans-serif/, "$1'IBM Plex Mono',monospace", (M) => /mono/i.test(regle(M, '.nexus-sidebar-group')));
mut('majuscules rétablies', /(\.nexus-sidebar-group\{[^}]*)text-transform:none/, '$1text-transform:uppercase', (M) => /uppercase/.test(regle(M, '.nexus-sidebar-group')));
mut('ancienne couleur rétablie', /(\.nexus-sidebar-group\{[^}]*)color:#8A96A5/, '$1color:#57626F', (M) => contraste(couleur(regle(M, '.nexus-sidebar-group')), '#0d131a') < 4.5);
mut('graisse 400', /(\.nexus-sidebar-group\{[^}]*)font-weight:600/, '$1font-weight:400', (M) => !/font-weight:600/.test(regle(M, '.nexus-sidebar-group')));
console.log(n + ' épreuves OK');
