'use strict';
// SUIVI-PAGES-CONSULTEES, A9 tranché par le gérant (commentaire 7899557776) : la mention d'information sur chaque écran de connexion.
// Les écrans de connexion sont TROUVÉS par l'épreuve (tout *.html de la racine qui porte un champ mot de passe, hors exclusions nommées) : un formulaire
// nouveau sans la mention rougit. Ce que l'épreuve NE prouve PAS : l'apparence (aucun navigateur), la largeur réelle de la phrase à 375 px, le défilement,
// la lisibilité en Jour et en Nuit : c'est la recette de Guardian. Les contrastes sont CALCULÉS sur les jetons réels de nexus-theme.js. Règle 12.10 : mutants.
const fs = require('fs'), path = require('path');
const dir = __dirname, lire = f => fs.readFileSync(path.join(dir, f), 'utf8');
let n = 0, echecs = 0;
const ok = (c, m) => { if (c) { n++; console.log('  ok  ' + m); } else { echecs++; console.error('  ECHEC ' + m); } };
const PHRASE = 'NEXUS enregistre les pages ouvertes par chaque compte, pour le suivi de l’activité.';
// Pages avec un champ mot de passe qui ne sont PAS un écran de connexion (raison écrite).
const EXCLUS = { 'NEXUS-Parametres-Comptes-Clients-v1.html': 'réglage du mot de passe de la boîte courriel de l\'application, aucune connexion à NEXUS' };
const LEXIQUE = 'nexus-vocabulaire-connexion.js';
const lum = hex => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

function etat() {
  const pages = {}; for (const f of fs.readdirSync(dir)) if (/\.html$/.test(f)) pages[f] = lire(f);
  return { pages, lex: lire(LEXIQUE), theme: lire('nexus-theme.js'), js: Object.fromEntries(fs.readdirSync(dir).filter(f => /\.js$/.test(f) && !/^test_/.test(f)).map(f => [f, lire(f)])) };
}
const jeton = (theme, bloc, nom) => { const m = new RegExp('const ' + bloc + ' = \\{[\\s\\S]*?\\};').exec(theme); const t = m && new RegExp("'" + nom + "': '(#[0-9A-Fa-f]{6})'").exec(m[0]); return t && t[1]; };

function epreuve(E) {
  const e = [];
  const connexions = Object.keys(E.pages).filter(p => /<input[^>]*type="password"/.test(E.pages[p]) && !(p in EXCLUS));
  if (!connexions.length) e.push('aucun écran de connexion trouvé');
  for (const p of connexions) {
    const h = E.pages[p];
    const m = /<p class="mention-suivi" id="mentionSuivi"([^>]*)><\/p>/.exec(h);
    if (!m) { e.push(p + ' : mention absente (élément <p class="mention-suivi" id="mentionSuivi"> vide)'); continue; }
    if (/\bhidden\b|display\s*:\s*none/.test(m[1])) e.push(p + ' : mention cachée par attribut');
    if (h.indexOf('id="mentionSuivi"') < h.indexOf('id="connexion"')) e.push(p + ' : la mention doit suivre le bouton de connexion');
    const bloc = h.slice(h.indexOf('<p class="mention-suivi"') - 200, h.indexOf('</p>', h.indexOf('<p class="mention-suivi"')) + 4);
    if (/vue-large/.test(m[0]) || /vue-large[^"]*"[^>]*>\s*$/.test(bloc.split('<p class="mention-suivi"')[0].slice(-80))) e.push(p + ' : mention réservée à la vue large');
    // Pas de case à cocher ni de fenêtre introduites pour la mention.
    if (/<dialog|role="dialog"|aria-modal/.test(h)) e.push(p + ' : fenêtre');
    const apres = h.slice(h.indexOf('id="mentionSuivi"'), h.indexOf('id="mentionSuivi"') + 400);
    if (/<input[^>]*type="checkbox"/.test(apres.split('</p>')[0])) e.push(p + ' : case à cocher dans la mention');
    if (/(window\.)?(alert|confirm|prompt)\([^)]*mention/i.test(h)) e.push(p + ' : fenêtre native pour la mention');
    // Une seule voix : la phrase n'est jamais recopiée dans la page ; elle vient du lexique.
    if (h.includes('enregistre les pages ouvertes')) e.push(p + ' : phrase recopiée en dur');
    if (!new RegExp('<script src="' + LEXIQUE.replace('.', '\\.') + '\\?v=[0-9a-z-]+"></script>').test(h)) e.push(p + ' : lexique de connexion non chargé avec ?v=');
    if (!/document\.getElementById\('mentionSuivi'\)\.textContent = NexusVocabConnexion\.mentionSuivi;/.test(h)) e.push(p + ' : texte non lu du lexique');
    if (/<script src="nexus-vocabulaire\.js/.test(h)) e.push(p + ' : le gros lexique ne doit pas être chargé par l\'écran de connexion');
    if (h.indexOf(LEXIQUE) > h.indexOf("document.getElementById('mentionSuivi')")) e.push(p + ' : lexique chargé après son usage');
    // Style : jeton secondaire, aucune couleur en dur, jamais masquée.
    const css = /\.mention-suivi\{([^}]*)\}/.exec(h);
    if (!css) e.push(p + ' : style .mention-suivi absent');
    else {
      if (!/color:\s*var\(--text-mid\)/.test(css[1])) e.push(p + ' : couleur de texte secondaire (--text-mid) attendue');
      if (/#[0-9A-Fa-f]{3,8}\b|rgba?\(|hsl|\bcolor:\s*(white|black|gray|grey|red|blue)/.test(css[1])) e.push(p + ' : couleur en dur');
      if (/display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0\b|font-size:\s*(?:[0-9]|1[01])(?:\.\d+)?px/.test(css[1])) e.push(p + ' : mention masquée ou trop petite');
    }
    if (/\.mention-suivi[^{]*\{[^}]*display\s*:\s*none/.test(h) || /body\.changement\s+\.mention-suivi/.test(h)) e.push(p + ' : mention masquée par un état de page');
  }
  // Lexique : la phrase exacte, à un seul endroit.
  if (!E.lex.includes("mentionSuivi: '" + PHRASE + "'")) e.push('lexique : phrase attendue absente ou modifiée');
  const portent = Object.keys(E.js).filter(f => E.js[f].includes('enregistre les pages ouvertes')).concat(Object.keys(E.pages).filter(p => E.pages[p].includes('enregistre les pages ouvertes')));
  if (portent.length !== 1 || portent[0] !== LEXIQUE) e.push('la phrase doit vivre dans ' + LEXIQUE + ' seul : ' + portent.join(', '));
  // Contraste calculé sur les jetons réels, texte secondaire sur le fond de la page, Jour et Nuit.
  for (const [bloc, nom] of [['SOMBRE', 'Nuit'], ['JOUR', 'Jour']]) {
    const t = jeton(E.theme, bloc, '--text-mid'), f = jeton(E.theme, bloc, '--bg');
    if (!t || !f) { e.push('jetons ' + nom + ' introuvables'); continue; }
    const r = contraste(t, f); if (r < 4.5) e.push('contraste ' + nom + ' ' + r.toFixed(2) + ' < 4,5');
  }
  return e;
}
const E0 = etat();
const rep = (s, a, b) => { if (!s.includes(a)) throw new Error('ancre absente : ' + a.slice(0, 50)); return s.split(a).join(b); };
const avecPage = (E, p, fn) => ({ ...E, pages: { ...E.pages, [p]: fn(E.pages[p]) } });
const LOGIN = 'NEXUS-Login-v1.html';
const MUTANTS = [
  ['phrase absente de la page (élément retiré)', E => avecPage(E, LOGIN, h => rep(h, '  <p class="mention-suivi" id="mentionSuivi"></p>\n', ''))],
  ['phrase recopiée en dur dans la page', E => avecPage(E, LOGIN, h => rep(h, 'id="mentionSuivi"></p>', 'id="mentionSuivi">NEXUS enregistre les pages ouvertes par chaque compte.</p>'))],
  ['couleur en dur', E => avecPage(E, LOGIN, h => rep(h, 'color:var(--text-mid); text-align:center; margin-top:12px;}', 'color:#8A96A5; text-align:center; margin-top:12px;}'))],
  ['couleur d\'un autre jeton (--text-dim)', E => avecPage(E, LOGIN, h => rep(h, 'color:var(--text-mid); text-align:center; margin-top:12px;}', 'color:var(--text-dim); text-align:center; margin-top:12px;}'))],
  ['mention cachée (attribut hidden)', E => avecPage(E, LOGIN, h => rep(h, 'id="mentionSuivi"></p>', 'id="mentionSuivi" hidden></p>'))],
  ['mention cachée (display none)', E => avecPage(E, LOGIN, h => rep(h, 'line-height:1.5; color:var(--text-mid); text-align:center; margin-top:12px;}', 'line-height:1.5; color:var(--text-mid); text-align:center; margin-top:12px; display:none;}'))],
  ['mention réservée à la vue large', E => avecPage(E, LOGIN, h => rep(h, '<p class="mention-suivi" id="mentionSuivi"></p>', '<p class="mention-suivi vue-large" id="mentionSuivi"></p>'))],
  ['mention cachée par l\'écran de changement', E => avecPage(E, LOGIN, h => rep(h, '  body.changement .note{', '  body.changement .mention-suivi{display:none;}\n  body.changement .note{'))],
  ['texte non lu du lexique', E => avecPage(E, LOGIN, h => rep(h, "document.getElementById('mentionSuivi').textContent = NexusVocabConnexion.mentionSuivi;", ''))],
  ['lexique non chargé', E => avecPage(E, LOGIN, h => rep(h, /<script src="nexus-vocabulaire-connexion\.js\?v=[0-9a-z-]+"><\/script>\n/.exec(h)[0], ''))],
  ['lexique sans ?v=', E => avecPage(E, LOGIN, h => rep(h, /nexus-vocabulaire-connexion\.js\?v=[0-9a-z-]+/.exec(h)[0], 'nexus-vocabulaire-connexion.js'))],
  ['gros lexique chargé par la connexion', E => avecPage(E, LOGIN, h => rep(h, '<script src="nexus-theme.js', '<script src="nexus-vocabulaire.js?v=1"></script>\n<script src="nexus-theme.js'))],
  ['case à cocher ajoutée', E => avecPage(E, LOGIN, h => rep(h, '<p class="mention-suivi" id="mentionSuivi"></p>', '<p class="mention-suivi" id="mentionSuivi"><input type="checkbox"></p>'))],
  ['fenêtre ajoutée', E => avecPage(E, LOGIN, h => rep(h, '<div class="error" id="errorConnexion">', '<dialog id="infoSuivi"></dialog>\n  <div class="error" id="errorConnexion">'))],
  ['mention avant le bouton', E => avecPage(E, LOGIN, h => rep(rep(h, '  <p class="mention-suivi" id="mentionSuivi"></p>\n', ''), '<button class="btn" id="connexion">', '<p class="mention-suivi" id="mentionSuivi"></p>\n  <button class="btn" id="connexion">'))],
  ['police de 10 px', E => avecPage(E, LOGIN, h => rep(h, '.mention-suivi{font-family:var(--sans); font-size:12px;', '.mention-suivi{font-family:var(--sans); font-size:10px;'))],
  ['phrase modifiée dans le lexique', E => ({ ...E, lex: rep(E.lex, 'pour le suivi de l’activité', 'pour le suivi') })],
  ['phrase recopiée dans un autre fichier', E => ({ ...E, js: { ...E.js, 'nexus-auth.js': E.js['nexus-auth.js'] + '\n// NEXUS enregistre les pages ouvertes' } })],
  ['jeton de contraste Jour trop clair', E => ({ ...E, theme: rep(E.theme, "'--text-mid': '#475569'", "'--text-mid': '#94A3B8'") })],
  ['jeton de contraste Nuit trop sombre', E => ({ ...E, theme: rep(E.theme, "'--text-mid': '#8A96A5'", "'--text-mid': '#2A3340'") })],
  ['nouvel écran de connexion sans la mention', E => ({ ...E, pages: { ...E.pages, 'NEXUS-Connexion-Bureau-v1.html': '<!DOCTYPE html><html><body><input type="password" id="pin"><button id="connexion">Se connecter</button></body></html>' } })],
  ['nouvel écran de connexion avec mention hors lexique', E => ({ ...E, pages: { ...E.pages, 'NEXUS-Connexion-Mobile-v1.html': E.pages[LOGIN].replace('mentionSuivi\').textContent = NexusVocabConnexion.mentionSuivi;', 'mentionSuivi\').textContent = \'x\';') } })],
];
(() => {
  const base = epreuve(E0); ok(base.length === 0, 'écrans de connexion : aucun écart' + (base.length ? ' : ' + base.join(' | ') : ''));
  const trouves = Object.keys(E0.pages).filter(p => /<input[^>]*type="password"/.test(E0.pages[p]) && !(p in EXCLUS));
  ok(trouves.length === 1 && trouves[0] === LOGIN, 'écrans de connexion trouvés par l\'épreuve : ' + trouves.join(', '));
  ok(Object.keys(EXCLUS).every(p => p in E0.pages && /type="password"/.test(E0.pages[p])), 'exclusions nommées : chacune porte bien un champ mot de passe (' + Object.keys(EXCLUS).join(', ') + ')');
  const JOUR = contraste(jeton(E0.theme, 'JOUR', '--text-mid'), jeton(E0.theme, 'JOUR', '--bg')), NUIT = contraste(jeton(E0.theme, 'SOMBRE', '--text-mid'), jeton(E0.theme, 'SOMBRE', '--bg'));
  ok(JOUR >= 4.5 && NUIT >= 4.5, 'contraste du texte secondaire sur le fond : Jour ' + JOUR.toFixed(2) + ':1, Nuit ' + NUIT.toFixed(2) + ':1');
  for (const [nom, mut] of MUTANTS) { let tue; try { const E = mut(E0); tue = epreuve(E).length > 0; } catch (x) { tue = !/ancre absente/.test(x.message); if (!tue) ok(false, x.message); } ok(tue, 'mutant tué : ' + nom); }
  console.log('\n' + n + ' vérifications' + (echecs ? ', ' + echecs + ' échec(s)' : '')); process.exit(echecs ? 1 : 0);
})();
