'use strict';
// PS-ENTETE : l'en-tête photo de « Paramètres Station » reprend, sans copie, celui de « Mise en route » (feuille partagée nexus-entete-photo.css).
// Règle du référentiel de conception v1.3 (lot mineur) : un composant de la maison sert toutes les pages qui en ont besoin (règle 12.10 : règle, épreuve, mutants).
// Ce que cette épreuve ne mesure pas : le rendu réel ni la mesure de Reveal. Le contraste résolu par thème et largeur est dans test_mise_en_route_entete_contraste_20261218.js.
const fs = require('fs'), path = require('path');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const PS = lire('NEXUS-Parametres-Station-v1.html'), MER = lire('NEXUS-Mise-En-Route-v1.html'), FEUILLE = lire('nexus-entete-photo.css');
const entete = h => { const m = h.match(/<header class="header nx-entete nx-entete--grand nx-entete--photo"[\s\S]*?<\/header>/); return m ? m[0] : ''; };
const image = h => (entete(h).match(/<picture[\s\S]*?<\/picture>/) || [''])[0];
const TAILLES = [800, 1200, 1600];
const DIR = path.join(__dirname, 'assets/mise-en-route');

console.log('Même photo, même composant, aucune copie');
const photoOk = h => { const e = entete(h), img = (image(h).match(/<img [^>]*>/) || [''])[0]; if (!img) return false;
  const srcset = (img.match(/srcset="([^"]*)"/) || [])[1] || '';
  return TAILLES.every(t => srcset.includes('assets/mise-en-route/mise-en-route-entete-' + t + '.webp ' + t + 'w'))
    && /src="assets\/mise-en-route\/mise-en-route-entete-1200\.webp"/.test(img) && /sizes="\(min-width:1100px\) 1100px, 100vw"/.test(img)
    && /width="1600" height="533"/.test(img) && /alt=""/.test(img) && !/loading="lazy"/.test(img) && /aria-hidden="true"/.test(e); };
ok(photoOk(PS), 'Paramètres Station : photo servie par srcset (800, 1200, 1600), dimensions posées, non différée, décorative');
ok(image(PS) === image(MER), 'le bloc <picture> est identique, octet pour octet, à celui de Mise en route');
ok(TAILLES.every(t => fs.existsSync(path.join(DIR, 'mise-en-route-entete-' + t + '.webp'))), 'les trois fichiers de la photo existent');
ok(fs.readdirSync(DIR).filter(f => /\.webp$/.test(f)).length === 3, 'aucune copie : le dossier ne contient que les trois fichiers partagés');
ok(!/assets\/(parametres|station|achats)/.test(PS) && (PS.match(/assets\/[\w-]+\/[\w.-]*entete[\w.-]*/g) || []).every(r => r.startsWith('assets/mise-en-route/mise-en-route-entete-')), 'la page ne référence aucune autre photo d’en-tête');
const mut = (nom, de, vers) => { ok(PS.includes(de), 'ancre du mutant « ' + nom + ' » présente'); ok(!photoOk(PS.replace(de, vers)), 'mutant tué : ' + nom); };
mut('image sans srcset', ' srcset="assets/mise-en-route/mise-en-route-entete-800.webp 800w, assets/mise-en-route/mise-en-route-entete-1200.webp 1200w, assets/mise-en-route/mise-en-route-entete-1600.webp 1600w"', '');
mut('photo copiée sous un autre nom', 'src="assets/mise-en-route/mise-en-route-entete-1200.webp"', 'src="assets/parametres/parametres-entete-1200.webp"');
mut('image différée', 'width="1600" height="533"', 'width="1600" height="533" loading="lazy"');
mut('dimensions retirées', ' width="1600" height="533"', '');
mut('photo annoncée aux lecteurs d’écran', 'alt=""', 'alt="Photo"');

console.log('Composant : feuilles partagées, rien de dupliqué dans la page');
ok(/<header class="header nx-entete nx-entete--grand nx-entete--photo" id="nexus-header">/.test(PS), 'en-tête de la maison (.nx-entete) avec la variante photo');
ok(/href="nexus-entete\.css\?v=[\w-]+"/.test(PS) && /href="nexus-entete-photo\.css\?v=[\w-]+"/.test(PS) && PS.indexOf('href="nexus-entete-photo.css') > PS.indexOf('href="nexus-entete.css'), 'les deux feuilles sont chargées, la feuille photo après nexus-entete.css');
ok(!/--nx-photo|--mer-photo|nx-ph-[tmc]\s*:/.test(PS), 'la page ne redéfinit aucun jeton de la photo ni de zone');
ok(!/\.nx-photo|\.nx-entete\.nx-entete--photo|object-position|aspect-ratio/.test(PS.slice(PS.indexOf('<style>'), PS.indexOf('</style>'))), 'la page ne recopie pas les règles de la photo (position, bande 3:1)');
ok(!/\bmer-(entete|photo|station)\b/.test(MER + PS + FEUILLE), 'ancien nom de la variante (mer-*) retiré des deux pages et de la feuille');
ok(!/#[0-9a-fA-F]{3,8}\b|\brgba?\(/.test(FEUILLE.replace(/:root\{[^}]*\}/g, '')), 'feuille partagée : aucune couleur en dur hors du bloc de jetons :root');
ok(/\.nx-photo\{position:relative;[^}]*aspect-ratio:3 \/ 1; max-height:170px/.test(FEUILLE) && !/@media/.test(FEUILLE.replace(/\/\*[^]*?\*\//g, '')), 'disposition par défaut (en-tête étroit) : bande 3:1 de 170 px au plus, choisie sans @media de fenêtre, donc le premier écran à 375x812 n’est pas pris par la photo');
ok(!/animation|transition/.test(FEUILLE), 'rien d’animé dans la feuille partagée');

console.log('Textes, Précédent et Menu');
const e = entete(PS);
ok(/<p class="nx-surtitre">NEXUS · Manager<\/p>/.test(e) && /<h1 class="nx-titre">Paramètres Station<\/h1>/.test(e), 'surtitre et titre inchangés, dans les éléments du composant');
ok(/Tout ce qui fait fonctionner votre station, organisé par thème\./.test(e), 'sous-titre inchangé');
ok(/id="psummarySite"/.test(e) && /id="psummaryForfait"/.test(e) && /id="psummary"/.test(e), 'le résumé (site, forfait) reste dans l’en-tête avec les mêmes identifiants : afficherProprietesDuSite() le remplit comme avant');
ok(/<a href="NEXUS-App-v1\.html" class="menu-btn" aria-label="Menu NEXUS">☰ Menu<\/a>/.test(e), 'un seul bouton Menu, vers l’accueil, dans l’en-tête');
ok((PS.match(/class="menu-btn"/g) || []).length === 1 && !/class="retour"/.test(PS) && /nexus-header-nav\.js/.test(PS), 'un seul Précédent : celui de nexus-header-nav.js, aucun lien texte');
ok(!/[\u{1F300}-\u{1FAFF}]/u.test(e) && !/<img [^>]*src="[^"]*\.(png|jpg|svg)/.test(e), 'aucun emoji ni illustration dessinée dans l’en-tête');

console.log('Inchangé');
ok(/id="cardMiseEnRoute"/.test(PS) && /id="cardIdentiteSite"/.test(PS) && /id="ligneMiseEnRoutePrete"/.test(PS) && /id="cardLocalisationSite"/.test(PS), 'cartes « Mise en route », identité et localisation, avec leurs identifiants');
ok(/#cardLocalisationSite\{scroll-margin-top:calc\(72px \+ env\(safe-area-inset-top,0px\)\);\}/.test(PS), 'ancre #cardLocalisationSite : marge de défilement inchangée');
ok(/afficherMiseEnRoute/.test(PS) && /lireClos/.test(PS) && /NexusMiseEnRoute/.test(PS), 'lecture de la clôture et carte Mise en route : même chemin de code');
ok(!/fuseau_horaire/.test(lire('nexus-mise-en-route.js')) && /timezone/.test(lire('nexus-mise-en-route.js')), 'lecture de sites : colonne timezone, jamais fuseau_horaire');
ok(!/\.from\('sites'\)[^;]*select\('[^']*fuseau_horaire/.test(PS), 'Paramètres Station ne lit pas fuseau_horaire sur sites');
ok(/--cyan-rgb:79,195,217/.test(PS), 'jetons de page (Nuit) inchangés');

console.log('\n' + n + ' vérifications');
