'use strict';
// PULSE-07 finitions de la vue bureau (recette du gérant en Production, 7682278543) : bords gauches, titres de section, monospace restant. Vue mobile non touchée.
const assert = require('assert'); const fs = require('fs');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const APP = fs.readFileSync('NEXUS-App-v1.html', 'utf8'), DESK = fs.readFileSync('nexus-desktop.js', 'utf8');
const PREF = 'body.pulse-gestion.nexus-desktop ';
const lignes = APP.split('\n').filter(l => l.trim().startsWith(PREF));
const corps = (sel) => { const e = (PREF + sel).trim(); const l = lignes.find(x => x.trim().startsWith(e + '{')); return l ? l.slice(l.indexOf('{') + 1, l.lastIndexOf('}')) : ''; };
const px = (src, re) => { const m = re.exec(src); return m ? Number(m[1]) : null; };
const lum = (hex) => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const melange = (fond, rgb, alpha) => '#' + [0, 1, 2].map(i => Math.round(parseInt(fond.slice(1 + 2 * i, 3 + 2 * i), 16) * (1 - alpha) + rgb[i] * alpha).toString(16).padStart(2, '0')).join('');

// 1. Un seul bord gauche : celui du bandeau
const bord = px(APP, /\.pulse-bandeau\{margin:12px (\d+)px 0;\}/);
const bords = {
  'bouton de service': px(corps('.am-poste'), /margin-left:(\d+)px/), 'titres de section': px(corps('.section-tag'), /padding-left:(\d+)px/),
  'carte': px(corps('.entreprise-card'), /margin-left:(\d+)px/), 'favoris': px(corps('.outils-grid'), /padding-left:(\d+)px/),
};
ok(bord === 12 && Object.values(bords).every(v => v === bord), 'bord gauche commun de ' + bord + ' px : bandeau, ' + Object.keys(bords).join(', '));
ok(px(corps('.am-poste'), /margin-right:(\d+)px/) === 12 && px(corps('.section-tag'), /padding-right:(\d+)px/) === 12 && px(corps('.entreprise-card'), /margin-right:(\d+)px/) === 12 && px(corps('.outils-grid'), /padding-right:(\d+)px/) === 12, 'bord droit symétrique (12 px), comme le bandeau');
// 2. « Mes priorités » et « Pilotage » : même ligne de départ
const rangeesFixes = ['#entrepriseSynthese{grid-row:1;}', '#entrepriseAxes{grid-row:2;}', '#entrepriseFiche{grid-row:3;}', '.priorites-titre{grid-row:4;}', '.priorites-liste{grid-row:5;}', '.reprise-bloc{grid-row:6;}', '.entreprise-footer{grid-row:7;}'];
ok(rangeesFixes.every(r => APP.includes(PREF + '#entrepriseCard > ' + r)), 'rangées explicites : la fiche masquée ne décale plus « Mes priorités » (cause du « Pilotage » trop bas)');
const pil = lignes.find(l => /\.pulse-pilotage:not\(\[hidden\]\)/.test(l)) || '';
ok(/grid-row:4 \/ 8/.test(pil) && /margin-top:22px/.test(pil), '« Pilotage » commence à la rangée 4, comme « Mes priorités », avec le même retrait haut (22 px)');
const titres = corps('#entrepriseCard .priorites-titre, ' + PREF + '#entrepriseCard .pulse-pil-titre');
ok(!!titres && /font-size:13px/.test(titres) && /line-height:1\.3/.test(titres), 'même corps (13 px) et même interligne pour les deux titres');
ok(/margin:0 0 8px/.test(corps('#entrepriseCard .pulse-pil-titre')) && /#entrepriseCard \.priorites-titre\{margin-top:22px;\}/.test(APP), 'Pilotage : retrait haut porté par le panneau (22 px), Mes priorités : 22 px : même ligne de départ');
// 3. Plus de monospace ni de majuscules espacées
ok(/font-family:var\(--sans\)/.test(titres) && /font-weight:600/.test(titres) && /letter-spacing:0/.test(titres) && /text-transform:none/.test(titres) && !/mono|uppercase/.test(titres.replace('text-transform:none', '')), 'titres de section : Plex Sans 600, casse normale, interlettrage normal');
const lien = corps('#entrepriseCard .entreprise-brief-lien');
ok(/font-family:var\(--sans\)/.test(lien) && /font-weight:600/.test(lien) && !/mono|uppercase/.test(lien), '« Voir tout dans Brief → » : Plex Sans 600');
const bascule = /\.nexus-sidebar-toggle\{[^}]*\}/.exec(DESK)[0];
ok(/font-family:'IBM Plex Sans',sans-serif/.test(bascule) && /font-weight:600/.test(bascule) && !/mono/i.test(bascule), '« Repasser en vue mobile » (barre latérale partagée) : Plex Sans 600');
// Contrastes (jetons des deux thèmes)
const NUIT = { panel: '#141B22', mid: '#8A96A5', cyan: '#4FC3D9' }, JOUR = { panel: '#FFFFFF', mid: '#475569', cyan: '#0B7285' };
ok(/color:var\(--text-mid\)/.test(titres) && /color:var\(--cyan\)/.test(lien), 'couleurs par jetons du thème (--text-mid, --cyan), aucune couleur en dur');
const t = (nom, a, b) => { const c = contraste(a, b); ok(c >= 4.5, nom + ' : ' + c.toFixed(2).replace('.', ',') + ':1'); };
t('titres, Nuit', NUIT.mid, NUIT.panel); t('titres, Jour', JOUR.mid, JOUR.panel); t('lien Brief, Nuit', NUIT.cyan, NUIT.panel); t('lien Brief, Jour', JOUR.cyan, JOUR.panel);
t('bascule de vue, Nuit', '#4FC3D9', melange('#0d131a', [79, 195, 217], 0.08)); t('bascule de vue, Jour', '#0B7285', '#EAF4F6');
// Vue mobile non touchée
ok(lignes.every(l => /^body\.pulse-gestion\.nexus-desktop /.test(l.trim())), 'toutes les règles ajoutées sont réservées à la vue bureau');
ok(/\n  \.priorites-titre\{font-family:var\(--mono\); font-size:11px;/.test(APP) && /\n  \.entreprise-brief-lien\{font-family:var\(--mono\);/.test(APP), 'règles de base inchangées : la vue mobile garde son aspect');
// Mutants
const mut = (nom, src, re, rep, f) => { const M = src.replace(re, rep); assert.notStrictEqual(M, src, 'mutant sans effet : ' + nom); ok(f(M), 'mutant « ' + nom + ' » : détecté'); };
mut('retrait de 28 px rétabli', APP, /(body\.pulse-gestion\.nexus-desktop \.am-poste\{)margin-left:12px;/, '$1margin-left:28px;', (M) => px(M.split('\n').find(l => l.trim().startsWith(PREF + '.am-poste{')), /margin-left:(\d+)px/) !== 12);
mut('Pilotage une rangée plus bas', APP, /grid-row:4 \/ 8;/, 'grid-row:5 / 8;', (M) => !/grid-row:4 \/ 8/.test(M));
mut('fiche sans rangée fixe', APP, /body\.pulse-gestion\.nexus-desktop #entrepriseCard > #entrepriseFiche\{grid-row:3;\}\n/, '', (M) => !M.includes(PREF + '#entrepriseCard > #entrepriseFiche{grid-row:3;}'));
mut('titres en monospace', APP, /(#entrepriseCard \.pulse-pil-titre\{font-family:)var\(--sans\)/, '$1var(--mono)', (M) => !/font-family:var\(--sans\)/.test(M.split('\n').find(l => l.trim().startsWith(PREF + '#entrepriseCard .priorites-titre, '))));
mut('lien Brief en monospace', APP, /(#entrepriseCard \.entreprise-brief-lien\{font-family:)var\(--sans\)/, '$1var(--mono)', (M) => /var\(--mono\)/.test(M.split('\n').find(l => l.trim().startsWith(PREF + '#entrepriseCard .entreprise-brief-lien{'))));
mut('bascule de vue en monospace', DESK, /(\.nexus-sidebar-toggle\{[^}]*font-family:)'IBM Plex Sans',sans-serif/, "$1'IBM Plex Mono',monospace", (M) => /mono/i.test(/\.nexus-sidebar-toggle\{[^}]*\}/.exec(M)[0]));
console.log(n + ' épreuves OK');
