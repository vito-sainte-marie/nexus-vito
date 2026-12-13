'use strict';
// PULSE-06 F5 (retour du gérant, 7680452029) : rangée du haut de Pulse en vue mobile. Présentation seule ; la vue bureau n'est pas touchée.
const assert = require('assert'); const fs = require('fs');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const APP = fs.readFileSync('NEXUS-App-v1.html', 'utf8');
const PREF = 'body.pulse-gestion:not(.nexus-desktop) ';
const lignes = APP.split('\n').filter(l => l.trim().startsWith(PREF));
const regle = (sel) => { const e = (PREF + sel).trim(); return lignes.filter(l => l.trim().startsWith(e + '{') || l.trim().startsWith(e + ',')).map(l => l.slice(l.indexOf('{') + 1, l.lastIndexOf('}'))).join(';'); };
const px = (src, re) => { const m = re.exec(src); return m ? Number(m[1]) : null; };

// Une seule rangée de 52 px
ok(px(regle('.header-brandrow'), /min-height:(\d+)px/) === 52, 'une seule rangée de 52 px');
ok(/padding:0 12px/.test(regle('.header')), 'l\'en-tête n\'ajoute aucun vide au-dessus ni au-dessous de la rangée');
// Alignement des bords sur le bandeau (géométrie)
const margeBandeau = px(APP, /\.pulse-bandeau\{margin:12px (\d+)px 0;\}/);
const margeEntete = px(regle('.header'), /padding:0 (\d+)px/), retraitRangee = px(regle('.header-brandrow'), /padding-left:(\d+)px/);
ok(margeBandeau === 12 && margeEntete + retraitRangee === margeBandeau, 'bord gauche : la rangée commence à ' + (margeEntete + retraitRangee) + ' px, comme le bandeau (' + margeBandeau + ' px)');
ok(margeEntete === margeBandeau && !/margin-right/.test(regle('.pulse-loupe')), 'bord droit : la loupe finit à ' + margeEntete + ' px du bord, comme le bandeau (' + margeBandeau + ' px)');
// Identité en une unité : symbole 24 px, filet, logo ViTO 24 px, nom
const symbole = px(regle('.header-mark-img'), /width:(\d+)px/), logo = px(regle('.logo-frame img'), /width:(\d+)px/);
ok(symbole === 24 && logo === 24 && px(regle('.header-mark'), /height:(\d+)px/) === 24 && px(regle('.logo-frame img'), /height:(\d+)px/) === 24, 'symbole NEXUS et logo ViTO : même taille, 24 px, sur la même ligne');
const ligneMot = lignes.find(l => /\.header-wordmark/.test(l)) || '';
ok(/\.header-wordmark, body\.pulse-gestion:not\(\.nexus-desktop\) \.header-mark-glow\{display:none;\}/.test(ligneMot), 'le mot « NEXUS » espacé est absent de la rangée mobile');
ok(/\.header-mark-glow\{display:none;\}/.test(ligneMot), 'ni halo ni pastille lumineuse autour du symbole');
const filet = regle('.header-brand-right .header-divider');
ok(/width:1px/.test(filet) && /height:20px/.test(filet) && /var\(--t-hairline, var\(--hairline\)\)/.test(filet), 'séparateur de 1 px sur 20 px de haut, en jeton --t-hairline');
const nom = regle('.header-sitename');
ok(/font-family:var\(--sans\)/.test(nom) && /font-size:15px/.test(nom) && /font-weight:600/.test(nom) && /color:var\(--t-text, var\(--text\)\)/.test(nom), 'nom de la station : Plex Sans 600, 15 px, --t-text');
ok(/text-overflow:ellipsis/.test(APP.split('\n').find(l => /body:has\(\.am-marqueur\) \.header-sitename\{/.test(l))) && /min-width:0/.test(regle('.header-brand-right')), 'le nom est coupé par des points de suspension si nécessaire (règle de la page conservée)');
// Loupe : bouton rond fantôme de 40 px
const loupe = regle('.pulse-loupe');
ok(/width:40px/.test(loupe) && /height:40px/.test(loupe) && /border-radius:50%/.test(loupe), 'loupe : bouton rond de 40 px');
ok(/border:1px solid var\(--t-hairline, var\(--hairline\)\)/.test(loupe) && /background:color-mix\(in srgb, var\(--panel\) 60%, transparent\)/.test(loupe), 'loupe fantôme : bord fin en jeton, fond translucide (comme le bouton Profil)');
ok(/\.pulse-loupe \.pulse-loupe-touche\{display:none;\}/.test(lignes.join('\n').replace(/body\.pulse-gestion:not\(\.nexus-desktop\) /g, '')) , '« Ctrl K » reste masqué (aucune indication clavier dans le bouton rond)');
// Jetons seulement
const bloc = lignes.join('\n');
ok(!/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(bloc), 'aucune couleur en dur : jetons du thème, identiques en Jour et en Nuit (' + lignes.length + ' règles)');
// Vue bureau non touchée
ok(lignes.every(l => l.trim().startsWith(PREF)) && !APP.split('\n').some(l => /^\s*body\.nexus-desktop/.test(l) && /pulse-gestion/.test(l)), 'toutes les règles sont réservées à la vue mobile (:not(.nexus-desktop)) ; la vue bureau n\'est pas touchée');
// Mutants
const mut = (nom_, re, rep, f) => { const M = APP.replace(re, rep); assert.notStrictEqual(M, APP, 'mutant sans effet : ' + nom_); ok(f(M), 'mutant « ' + nom_ + ' » : détecté'); };
mut('carré de la loupe rétabli', /(\.pulse-loupe\{order:3;[^}]*)border-radius:50%;/, '$1border-radius:10px;', (M) => !/border-radius:50%/.test(M.split('\n').find(l => l.trim().startsWith(PREF + '.pulse-loupe{'))));
mut('logo ViTO à 20 px', /(\.logo-frame img\{width:)24px; height:24px;/, '$120px; height:20px;', (M) => /logo-frame img\{width:20px/.test(M.split('\n').find(l => l.trim().startsWith(PREF + '.logo-frame img{'))));
mut('décalage de 44 px rétabli', /(\.header-brandrow\{)padding-left:0;/, '$1padding-left:44px;', (M) => px(M.split('\n').find(l => l.trim().startsWith(PREF + '.header-brandrow{')), /padding-left:(\d+)px/) !== 0);
mut('mot NEXUS réaffiché', /(\.header-wordmark), (body\.pulse-gestion:not\(\.nexus-desktop\) \.header-mark-glow)\{display:none;\}/, '$2{display:none;}', (M) => !/header-wordmark/.test(M.split('\n').find(l => l.trim().startsWith(PREF + '.header-mark-glow')) || ''));
console.log(n + ' épreuves OK');
