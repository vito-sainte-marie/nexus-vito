// Favoris de Pulse en vue bureau (Guardian 7699310496) : raccourcis horizontaux, grille suivant la largeur du conteneur, vue mobile inchangée.
'use strict';
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const APP = lire('NEXUS-App-v1.html');
let AVANT = null; try { AVANT = execSync('git show origin/production:NEXUS-App-v1.html', { cwd: __dirname, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 28 }); } catch (e) { /* hors dépôt : épreuve de non-régression ignorée */ }

// Colonnes pour une largeur de conteneur donnée, lues dans le CSS (pas de valeur recopiée ici).
function colonnes(src, largeur) {
  const base = /body\.nexus-desktop #outilsGrid\{grid-template-columns:repeat\((\d+), minmax\(0, 1fr\)\)/.exec(src);
  let c = base ? Number(base[1]) : null;
  const re = /@container favoris \(min-width:(\d+)px\)\{ body\.nexus-desktop #outilsGrid\{grid-template-columns:repeat\((\d+), minmax\(0, 1fr\)\);\} \}/g; let m; const paliers = [];
  while ((m = re.exec(src))) paliers.push([Number(m[1]), Number(m[2])]);
  paliers.sort((a, b) => a[0] - b[0]).forEach(([seuil, k]) => { if (largeur >= seuil) c = k; });
  return c;
}
function verifier(src) {
  const r = [];
  r.push(['Personnaliser : lien réel vers la rubrique Favoris des Paramètres (ancre #mes-favoris), à droite du titre', /<div class="section-tag favoris-tete"><span>Mes favoris<\/span><a class="favoris-perso" href="NEXUS-Parametres-Station-v1\.html#mes-favoris">Personnaliser<\/a><\/div>/.test(src) && /id="mes-favoris"/.test(lire('NEXUS-Parametres-Station-v1.html'))]);
  r.push(['l\'ancre existe dans les Paramètres et la page la traite (ouvre la rubrique, amène la carte à l\'écran)', /location\.hash === '#mes-favoris'/.test(lire('NEXUS-Parametres-Station-v1.html'))]);
  r.push(['le conteneur de requêtes enveloppe le titre et la grille (container-type: inline-size), sans @media pour les colonnes', /body\.nexus-desktop \.favoris-zone\{container-type:inline-size; container-name:favoris;\}/.test(src) && !/@media[^{]*\{[^}]*#outilsGrid\{grid-template-columns:repeat\(\d/.test(src.replace(/\s+/g, ' ')) ]);
  const attendu = [[600, 2], [800, 3], [1000, 4], [1300, 4], [2000, 4]];
  r.push(['colonnes selon la largeur du conteneur : ' + attendu.map(([w, k]) => w + '→' + k).join(', '), attendu.every(([w, k]) => colonnes(src, w) === k)]);
  r.push(['pistes de même largeur sans étirement d\'une carte seule : repeat(N, minmax(0, 1fr)), jamais auto-fit ni auto-fill en bureau', !/body\.nexus-desktop #outilsGrid\{[^}]*auto-(fit|fill)/.test(src) && /justify-content:start/.test(src)]);
  r.push(['carte horizontale : icône 40 px constante (flex:none), titre qui passe à la ligne sans troncature, chevron discret', /body\.nexus-desktop #outilsGrid \.outil-card \.outil-icon\{flex:none; width:40px; height:40px;\}/.test(src) && /\.outil-title\{flex:1 1 auto; min-width:0;[^}]*white-space:normal; overflow-wrap:break-word; overflow:visible; text-overflow:clip;\}/.test(src) && /\.outil-chevron\{display:inline-block;/.test(src) && !/#outilsGrid \.outil-card \.outil-title\{[^}]*(ellipsis|nowrap|-webkit-line-clamp)/.test(src)]);
  r.push(['même hauteur pour tous : min-height 64 px, grille en étirement par défaut (align-items non modifié)', /body\.nexus-desktop #outilsGrid \.outil-card\{flex-direction:row; align-items:center;[^}]*min-height:64px;/.test(src) && !/body\.nexus-desktop #outilsGrid\{[^}]*align-items/.test(src)]);
  r.push(['survol : élévation du jeton --m-lift-card (2 px), bordure éclaircie, ombre --m-shadow, chevron décalé de --m-arrow, sous (hover:hover) seulement', /@media \(hover:hover\)\{\s*body\.nexus-desktop #outilsGrid \.outil-card:hover\{transform:translateY\(calc\(-1 \* var\(--m-lift-card,2px\)\)\); border-color:color-mix\(in srgb, var\(--cyan\) 35%, var\(--hairline\)\); box-shadow:var\(--m-shadow\);\}/.test(src) && /outil-card:hover \.outil-chevron\{transform:translateX\(var\(--m-arrow,3px\)\)/.test(src)]);
  r.push(['focus clavier visible, sans déplacement', /body\.nexus-desktop #outilsGrid \.outil-card:focus-visible\{transform:none;[^}]*outline:2px solid var\(--cyan\)/.test(src) && /\.favoris-perso:focus-visible\{outline:2px solid var\(--cyan\)/.test(src)]);
  r.push(['mouvement réduit : aucune transition ni élévation', /prefers-reduced-motion:reduce\)\{\s*body\.nexus-desktop #outilsGrid \.outil-card, body\.nexus-desktop #outilsGrid \.outil-card \.outil-chevron\{transition:none;\}\s*body\.nexus-desktop #outilsGrid \.outil-card:hover, body\.nexus-desktop #outilsGrid \.outil-card:hover \.outil-chevron\{transform:none;\}/.test(src)]);
  const bloc = (src.match(/\/\* Favoris de Pulse en vue bureau[\s\S]*?(?=\n  \/\* Accueil du pompiste en service)/) || [''])[0];
  r.push(['bloc bureau : jetons seulement (aucune couleur en dur : ni #, ni rgb, ni hsl, ni mot-clé)', bloc.length > 500 && !/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(|\b(white|black|red|green|blue)\b(?!-)/.test(bloc.replace(/\/\*[\s\S]*?\*\//g, ''))]);
  r.push(['bloc bureau : aucune animation permanente (pas de @keyframes, pas d\'animation:)', !/@keyframes|animation:/.test(bloc)]);
  r.push(['bloc bureau : tout est limité à body.nexus-desktop (la mobile n\'est pas touchée), sauf le masquage du chevron et de « Personnaliser »', bloc.split('\n').filter((l) => /^\s*(body\.|\.|#|@)/.test(l) && !/^\s*(body\.nexus-desktop|@container|@media|\.outil-chevron\{display:none|\.favoris-perso\{display:none)/.test(l) ).length === 0]);
  r.push(['chaque favori est un seul <a> (un élément cliquable) : le rendu écrit un <a class="outil-card"> par module, avec chevron décoratif', (src.match(/<a class="outil-card" href="\$\{echap\(href\)\}"/g) || []).length === 1 && /<span class="outil-chevron" aria-hidden="true">›<\/span>/.test(src)]);
  r.push(['0 favori : le bandeau « Configurer mes favoris » est gardé, pleine largeur, vers les Paramètres', /<a class="outil-card outil-vide-carte" href="' \+ LIEN_MES_FAVORIS \+ '">/.test(src) && /LIEN_MES_FAVORIS = 'NEXUS-Parametres-Station-v1\.html#mes-favoris'/.test(src) && /outil-vide-carte\{grid-column:1 \/ -1;\}/.test(src)]);
  return r;
}
console.log('Favoris de Pulse en vue bureau (14/12/2026)');
verifier(APP).forEach(([m, c]) => ok(c, m));

// Rendu : 0, 1, 2, 3, 4, 5 et 8 favoris, sur la grille simulée (pistes N de 1fr, une carte par favori, aucune cellule vide créée par le code).
for (const nb of [0, 1, 2, 3, 4, 5, 8]) for (const w of [600, 800, 1000, 1300]) {
  const col = colonnes(APP, w), lignes = nb ? Math.ceil(nb / col) : 0, largeurCarte = nb ? (w - 24 - (col - 1) * 10) / col : null;
  ok(nb === 0 ? col >= 2 : (col >= 2 && col <= 4 && lignes >= 1 && largeurCarte <= (w - 24 - 10) / 2 + 1), nb + ' favori(s), conteneur ' + w + ' px : ' + col + ' colonnes, ' + lignes + ' ligne(s)' + (nb ? ', carte ' + Math.round(largeurCarte) + ' px, jamais étirée au-delà d\'une colonne' : ', bandeau vide pleine largeur'));
}

// Mobile : le bloc PULSE-06 (C) et les règles de .outils-grid hors bureau sont identiques à origin/production.
if (AVANT) {
  const mob = (s) => (s.match(/\/\* PULSE-06 \(C\) : favoris en grille compacte[\s\S]*?\.outil-card\{background:var\(--panel\)[^\n]*\n/) || [''])[0];
  ok(mob(APP).length > 800 && mob(APP) === mob(AVANT), 'mobile : le bloc des favoris (colonnes, dimensions, icônes, espacements) est identique à origin/production');
  ok(/\.outils-grid\{display:grid; grid-template-columns:1fr 1fr; gap:10px; padding:0 20px;\}/.test(APP) && APP.includes('@media (max-width:599px){\n    .outil-icon{width:64px; height:64px; border-radius:18px;}'), 'mobile : .outils-grid et les icônes sous 600 px inchangés');
}
ok(/\.outil-chevron\{display:none;\}/.test(APP) && /\.favoris-perso\{display:none;\}/.test(APP), 'mobile : chevron et « Personnaliser » cachés hors bureau (rien de visible n\'est ajouté)');

// Mutants
const MUT = [
  ['colonnes par @media', (s) => s.replace('@container favoris (min-width:900px)', '@media (min-width:900px)')],
  ['grille auto-fit en bureau', (s) => s.replace('body.nexus-desktop #outilsGrid{grid-template-columns:repeat(2, minmax(0, 1fr));', 'body.nexus-desktop #outilsGrid{grid-template-columns:repeat(auto-fit, minmax(0, 1fr));')],
  ['icône qui rétrécit', (s) => s.replace('.outil-icon{flex:none; width:40px; height:40px;}', '.outil-icon{width:40px; height:40px;}')],
  ['titre tronqué', (s) => s.replace('overflow:visible; text-overflow:clip;}', 'overflow:hidden; text-overflow:ellipsis;}')],
  ['survol sans jeton, 3 px en dur', (s) => s.split('translateY(calc(-1 * var(--m-lift-card,2px)))').join('translateY(-3px)')],
  ['couleur en dur', (s) => s.replace('color:var(--text-dim); font-size:16px;', 'color:#888888; font-size:16px;')],
  ['animation permanente', (s) => s.replace('.favoris-perso:hover{color:var(--text);}', '.favoris-perso:hover{color:var(--text);} .favoris-perso{animation:pulse 1s infinite;}')],
  ['Personnaliser sans ancre', (s) => s.replace('NEXUS-Parametres-Station-v1.html#mes-favoris">Personnaliser', 'NEXUS-Parametres-Station-v1.html">Personnaliser')],
  ['plus de conteneur', (s) => s.replace('container-type:inline-size; container-name:favoris;', '')],
  ['survol hors (hover:hover)', (s) => s.replace('@media (hover:hover){\n    body.nexus-desktop #outilsGrid .outil-card:hover{', '@media all{\n    body.nexus-desktop #outilsGrid .outil-card:hover{')],
  ['règle bureau qui fuit sur mobile', (s) => s.replace('  body.nexus-desktop #outilsGrid .outil-card::after{display:none;}', '  #outilsGrid .outil-card::after{display:none;}')],
];
for (const [nom, f] of MUT) { const s2 = f(APP); if (s2 === APP) throw new Error('mutant sans effet : ' + nom); ok(verifier(s2).some(([, c]) => !c), 'mutant « ' + nom + ' » : détecté'); }
console.log(n + ' épreuves');
