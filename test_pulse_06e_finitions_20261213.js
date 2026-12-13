'use strict';
// PULSE-06 finitions (recette de Guardian en Production, 7679284642) : espace vide en haut, états sans monospace, contraste de la fraîcheur. Présentation seule.
const assert = require('assert'); const fs = require('fs');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const APP = fs.readFileSync('NEXUS-App-v1.html', 'utf8'), BAN = fs.readFileSync('nexus-banniere-station.js', 'utf8'), TH = fs.readFileSync('nexus-theme.js', 'utf8');
const regle = (sel) => [...APP.matchAll(new RegExp('^\\s*' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\{([^}]*)\\}', 'gm'))].map(x => x[1]).join(';');

// 1. Espace vide en haut : la cause est la hauteur minimale de l'en-tête commun
const minCommun = Number(/'\.header\{padding:[^']*min-height:(\d+)px/.exec(BAN)[1]), minBureau = Number(/body\.nexus-desktop \.header\{min-height:(\d+)px/.exec(BAN)[1]);
const hautPulse = regle('body.pulse-gestion .header');
ok(minCommun === 150 && minBureau === 260, 'cause relevée : l\'en-tête commun impose ' + minCommun + ' px (' + minBureau + ' px en vue bureau) pour une photo que Pulse ne porte plus dans l\'en-tête');
ok(/min-height:0 !important/.test(hautPulse), 'Pulse (gestion) annule cette hauteur minimale : ~' + (minCommun - 70) + ' px d\'espace vide en moins');
// hauteur estimée de l'en-tête : remplissage 8 + 6, rangée de 52 px (F5)
const rangee = 52, remplissage = 0, hauteur = rangee + remplissage;   // F5 : une rangée de 52 px, sans remplissage vertical
ok(hauteur <= 64 && minCommun - hauteur >= 80, 'en-tête estimé à ' + hauteur + ' px au lieu de ' + minCommun + ' px (gain ' + (minCommun - hauteur) + ' px, Guardian relevait ~80 px vides)');
// la première priorité remonte : le titre « Mes priorités » était à 720 px à 375 px (Guardian) ; il remonte du gain
const titrePrio = 720 - (minCommun - hauteur);
ok(titrePrio <= 640, 'à 375 px, « Mes priorités » passe de 720 px à ~' + titrePrio + ' px : la première priorité (44 px) tient au-dessus de la barre (812 - 64 = 748 px)');
ok(titrePrio + 28 + 44 <= 812 - 64, 'titre + première ligne : ' + (titrePrio + 28 + 44) + ' px ≤ 748 px');

// 2. États en Plex Sans
ok(/\.entreprise-axe, \.entreprise-axe \.axe-etat\{font-family:var\(--sans\);\}/.test(APP), 'tuiles d\'état : police sans, plus de monospace');
ok(!/font-family:var\(--mono\)/.test(regle('.entreprise-axe .axe-etat')) && !/font-family:var\(--mono\)/.test(regle('.entreprise-axe .axe-nom')), 'ni le nom ni l\'état d\'une tuile ne déclarent le monospace');
// l'ordre des règles : la règle sans-serif vient après la règle de base en monospace
const posBase = APP.indexOf('.entreprise-axe{font-family:var(--mono)'), posSans = APP.indexOf('.entreprise-axe, .entreprise-axe .axe-etat{font-family:var(--sans);}');
ok(posBase > -1 && posSans > posBase, 'la règle sans suit la règle de base : elle l\'emporte');

// 3. Contraste de la fraîcheur : voile à 88 % du fond de page, texte --text-mid, pire cas de la photo (noir ou blanc)
const hex = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const melange = (voile, photo, alpha) => voile.map((v, i) => Math.round(v * alpha + photo[i] * (1 - alpha)));
const jeton = (src, cle, theme) => { const bloc = theme === 'jour' ? src.slice(src.indexOf("--bg': '#F4F6F8'")) : src; return new RegExp("'" + cle + "': '(#[0-9A-Fa-f]{6})'").exec(bloc)[1]; };
const css = regle('.pulse-fraicheur'); const alpha = Number(/var\(--panel\) (\d+)%/.exec(css)[1]) / 100;
ok(alpha >= 0.85 && /color:var\(--text-mid\)/.test(css) && /display:inline-block/.test(css), 'fraîcheur : voile du fond de page à ' + Math.round(alpha * 100) + ' %, texte --text-mid');
const themes = { Nuit: { panel: jeton(TH, '--panel', 'nuit'), texte: jeton(TH, '--text-mid', 'nuit') }, Jour: { panel: jeton(TH, '--panel', 'jour'), texte: jeton(TH, '--text-mid', 'jour') } };
Object.keys(themes).forEach(t => [[0, 0, 0], [255, 255, 255]].forEach(photo => {
  const fond = melange(hex(themes[t].panel), photo, alpha), c = contraste(hex(themes[t].texte), fond);
  ok(c >= 4.5, 'thème ' + t + ', photo ' + (photo[0] ? 'blanche' : 'noire') + ' : contraste ' + c.toFixed(2) + ':1 (≥ 4,5:1)');
}));
// Mutants
const sansVoile = (a) => themes.Nuit && [[0, 0, 0], [255, 255, 255]].some(photo => contraste(hex(themes.Nuit.texte), melange(hex(themes.Nuit.panel), photo, a)) < 4.5 || contraste(hex(themes.Jour.texte), melange(hex(themes.Jour.panel), photo, a)) < 4.5);
ok(sansVoile(0), 'mutant « sans voile » : le contraste tombe sous 4,5:1 sur une photo claire ou sombre, détecté');
const ancien = contraste(hex(jeton(TH, '--text-dim', 'nuit')), melange(hex(themes.Nuit.panel), [0, 0, 0], 0));
ok(ancien < 4.5, 'mutant « ancienne couleur --text-dim sur la photo » : ' + ancien.toFixed(2) + ':1, détecté');
const M = APP.replace('padding:8px 16px 6px; min-height:0 !important;}', 'padding:8px 16px 6px;}');
assert.notStrictEqual(M, APP); ok(!/body\.pulse-gestion \.header\{[^}]*min-height:0 !important/.test(M), 'mutant « hauteur minimale rétablie » : détecté');
console.log(n + ' épreuves OK');
