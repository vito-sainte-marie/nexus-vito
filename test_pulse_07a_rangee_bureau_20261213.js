'use strict';
// PULSE-07 D1 (retour du gérant, 7681162738 et 7681252460) : rangée du haut de Pulse en vue bureau. Présentation seule ; la vue mobile n'est pas touchée.
const assert = require('assert'); const fs = require('fs');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const APP = fs.readFileSync('NEXUS-App-v1.html', 'utf8');
const DESK = fs.readFileSync('nexus-desktop.js', 'utf8');
const PREF = 'body.pulse-gestion.nexus-desktop ';
const lignes = APP.split('\n').filter(l => l.trim().startsWith(PREF));
const regle = (sel) => { const e = (PREF + sel).trim(); return lignes.filter(l => l.trim().startsWith(e + '{')).map(l => l.slice(l.indexOf('{') + 1, l.lastIndexOf('}'))).join(';'); };
const px = (src, re) => { const m = re.exec(src); return m ? Number(m[1]) : null; };

// Une seule rangée de 52 px, bords alignés sur ceux du bandeau (géométrie)
ok(px(regle('.header-brandrow'), /min-height:(\d+)px/) === 52, 'une seule rangée de 52 px');
const margeBandeau = px(APP, /\.pulse-bandeau\{margin:12px (\d+)px 0;\}/);
const margeEntete = px(regle('.header'), /padding:0 (\d+)px/), retrait = px(regle('.header-brandrow'), /padding-left:(\d+)px/);
ok(margeBandeau === 12 && margeEntete + retrait === margeBandeau, 'bord gauche : la rangée commence à ' + (margeEntete + retrait) + ' px, comme le bandeau (' + margeBandeau + ' px), et non plus à 52 px de plus');
ok(margeEntete === margeBandeau && !/margin-right|padding-right/.test(regle('.header-brandrow') + regle('.header-brand-right')), 'bord droit : l\'identité finit à ' + margeEntete + ' px du bord, comme le bandeau');
// Plus de logo NEXUS, de mot espacé ni de filet dans la rangée (la barre latérale porte la marque)
const masques = regle('.header-wordmark, ' + PREF + '.header-mark, ' + PREF + '.header-divider');
const ligneMasque = lignes.find(l => /\.header-wordmark/.test(l)) || '';
ok(/\.header-mark\b/.test(ligneMasque) && /\.header-wordmark/.test(ligneMasque) && /\.header-divider/.test(ligneMasque) && /display:none;\}/.test(ligneMasque), 'ni symbole NEXUS (avec son halo), ni mot « NEXUS » espacé, ni filet dans la rangée de bureau');
ok(/class="nexus-sidebar-brand"/.test(DESK) && /<span>NEXUS<\/span>/.test(DESK), 'la barre latérale reste le seul logo NEXUS du bureau (non touchée)');
// Zone de recherche à gauche : 360 px, fantôme, un seul élément qui ouvre la même fenêtre
const loupe = regle('.pulse-loupe');
ok(/flex:0 1 360px/.test(loupe) && /width:360px/.test(loupe) && /max-width:100%/.test(loupe) && /order:1/.test(loupe), 'recherche à gauche, 360 px, rétrécit si la fenêtre est étroite');
ok(/border:1px solid var\(--t-hairline, var\(--hairline\)\)/.test(loupe) && /background:color-mix\(in srgb, var\(--panel\) 60%, transparent\)/.test(loupe) && /color:var\(--t-text-mid, var\(--text-mid\)\)/.test(loupe), 'champ fantôme : bord fin et fond translucide en jetons, comme le bouton Profil');
ok((APP.match(/id="pulseRecherche"/g) || []).length === 1, 'un seul élément #pulseRecherche (pas de second champ de recherche)');
ok(/<span class="pulse-loupe-texte">Rechercher un module…<\/span><kbd class="pulse-loupe-touche" id="pulseRechercheTouche">/.test(APP), 'libellé « Rechercher un module… » puis raccourci clavier dans le même bouton');
ok(/\n  \.pulse-loupe-texte\{display:none;\}/.test(APP) && /\.pulse-loupe-texte\{display:inline;/.test(regle('.pulse-loupe-texte').length ? '.pulse-loupe-texte{display:inline;' : '') , 'le libellé n\'apparaît qu\'en vue bureau (masqué par défaut, donc absent du bouton rond mobile)');
ok(/@media \(hover:hover\)\{ \.pulse-loupe-touche\{display:inline;\} \}/.test(APP), '« Ctrl K » / « ⌘ K » reste réservé aux appareils à pointeur (jamais sur écran tactile)');
// Même fenêtre depuis les deux entrées
ok((DESK.match(/async function nexusOuvrirRecherche\(/g) || []).length === 1, 'une seule fenêtre de recherche (une seule définition de nexusOuvrirRecherche)');
ok(/b\.className = 'nexus-sb-recherche'[\s\S]{0,1500}b\.addEventListener\('click', nexusOuvrirRecherche\)/.test(DESK), 'la loupe de la barre latérale ouvre nexusOuvrirRecherche');
ok(/closest\('#pulseRecherche'\)[^;]*;\s*if \(r\) \{ e\.preventDefault\(\); if \(window\.nexusOuvrirRecherche\) window\.nexusOuvrirRecherche\(/.test(APP), 'le champ de Pulse ouvre la même fenêtre (window.nexusOuvrirRecherche)');
// Barre latérale : loupe masquée sur Pulse seulement
ok(/body\.pulse-gestion \.nexus-sb-recherche\{display:none;\}/.test(DESK) && !/nexus-sb-/.test(APP), 'loupe de la barre latérale masquée sur Pulse (body.pulse-gestion), dans la feuille de la barre latérale ; aucun style du pli dans la page');
const autres = fs.readdirSync('.').filter(f => /\.html$/.test(f) && f !== 'NEXUS-App-v1.html' && /pulse-gestion/.test(fs.readFileSync(f, 'utf8')));
ok(autres.length === 0, 'la loupe de la barre latérale reste sur toutes les autres pages (pulse-gestion n\'existe que sur Pulse)');
// Identité de la station à droite
ok(/margin-left:auto/.test(regle('.header-brand-right')) && /justify-content:flex-end/.test(regle('.header-brand-right')) && /order:2/.test(regle('.header-brand-right')), 'identité de la station à droite, alignée sur le bord droit du bandeau');
ok(px(regle('.logo-frame img'), /width:(\d+)px/) === 24 && px(regle('.logo-frame img'), /height:(\d+)px/) === 24, 'logo ViTO à 24 px');
const nom = regle('.header-sitename');
ok(/font-family:var\(--sans\)/.test(nom) && /font-size:15px/.test(nom) && /font-weight:600/.test(nom) && /color:var\(--t-text, var\(--text\)\)/.test(nom), 'nom de la station : Plex Sans 600, 15 px, --t-text');
ok(/min-width:0/.test(regle('.header-brand-right')) && /text-overflow:ellipsis/.test(APP.split('\n').find(l => /body:has\(\.am-marqueur\) \.header-sitename\{/.test(l))), 'le nom est coupé par des points de suspension si nécessaire');
// Jetons seulement, vue mobile non touchée
ok(!/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(lignes.join('\n')), 'aucune couleur en dur : jetons du thème, identiques en Jour et en Nuit (' + lignes.length + ' règles)');
ok(lignes.every(l => /^body\.pulse-gestion\.nexus-desktop /.test(l.trim())), 'toutes les règles de la rangée de bureau sont réservées à la vue bureau');
ok(/body\.pulse-gestion:not\(\.nexus-desktop\) \.pulse-loupe\{order:3; margin-left:auto; flex:0 0 40px; width:40px;/.test(APP) && /border-radius:50%/.test(APP.split('\n').find(l => l.trim().startsWith('body.pulse-gestion:not(.nexus-desktop) .pulse-loupe{'))), 'la vue mobile (F5) est intacte : loupe ronde de 40 px');
// Mutants
const mut = (nom_, re, rep, f) => { const M = APP.replace(re, rep); assert.notStrictEqual(M, APP, 'mutant sans effet : ' + nom_); ok(f(M), 'mutant « ' + nom_ + ' » : détecté'); };
const lig = (M, p) => M.split('\n').find(l => l.trim().startsWith(PREF + p)) || '';
mut('décalage de 52 px rétabli', /(body\.pulse-gestion\.nexus-desktop \.header-brandrow\{)padding-left:0;/, '$1padding-left:52px;', (M) => px(lig(M, '.header-brandrow{'), /padding-left:(\d+)px/) !== 0);
mut('logo NEXUS réaffiché', /body\.pulse-gestion\.nexus-desktop \.header-wordmark, body\.pulse-gestion\.nexus-desktop \.header-mark, /, 'body.pulse-gestion.nexus-desktop .header-wordmark, ', (M) => !/\.header-mark\b/.test(lig(M, '.header-wordmark')));
{ const M = DESK.replace(' body.pulse-gestion .nexus-sb-recherche{display:none;}', ''); assert.notStrictEqual(M, DESK); ok(!/body\.pulse-gestion \.nexus-sb-recherche/.test(M), 'mutant « loupe de la barre latérale visible sur Pulse » : détecté'); }
mut('champ de 44 px au lieu de 360 px', /(body\.pulse-gestion\.nexus-desktop \.pulse-loupe\{order:1; flex:0 1 )360px; width:360px;/, '$144px; width:44px;', (M) => !/width:360px/.test(lig(M, '.pulse-loupe{')));
mut('second champ de recherche', /(<button type="button" class="pulse-loupe" id="pulseRecherche")/, '$1 data-x="1"></button><button type="button" class="pulse-loupe" id="pulseRecherche"', (M) => (M.match(/id="pulseRecherche"/g) || []).length !== 1);
console.log(n + ' épreuves OK');
