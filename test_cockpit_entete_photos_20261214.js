// En-tête de Cockpit avec photo jour et nuit (Guardian 7700406355 et 7701067796). Présentation seule : référentiel v1.2, règle 7 (décalage 0).
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const CK = lire('NEXUS-Cockpit-v2.html');

// Dimensions d'un WebP avec perte (chunk « VP8 »).
function dimWebp(f) { const b = fs.readFileSync(path.join(__dirname, f)); if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WEBP') return null; if (b.toString('ascii', 12, 16) !== 'VP8 ') return { type: b.toString('ascii', 12, 16) }; return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff }; }
console.log('En-tête de Cockpit (14/12/2026)');
[['jour', 800, 267], ['jour', 1200, 400], ['jour', 1600, 533], ['nuit', 800, 267], ['nuit', 1200, 400], ['nuit', 1600, 533]].forEach(([t, w, h]) => {
  const f = 'assets/cockpit/cockpit-entete-' + t + '-' + w + '.webp', d = dimWebp(f), taille = fs.statSync(path.join(__dirname, f)).size;
  ok(d && Math.abs(d.w - w) <= 1 && Math.abs(d.h - h) <= 1 && taille < 160 * 1024, f + ' : WebP ' + w + ' x ' + h + ', ' + Math.round(taille / 1024) + ' Ko (même ordre que assets/accueil/)');
});
ok(!fs.readdirSync(path.join(__dirname, 'assets/cockpit')).some((x) => /\.png$/i.test(x)) && !fs.existsSync(path.join(__dirname, 'docs/sources/cockpit')), 'les PNG sources ne sont pas dans assets/ ni servis par cette PR');

// Rendu du module partagé avec les photos de la page, sur un faux document dont le thème varie.
function rendu(theme) {
  const attrs = { 'data-theme': theme };
  const doc = { documentElement: { getAttribute: (k) => attrs[k] || null }, head: null, querySelectorAll: () => [], getElementById: () => null };
  const g = { document: doc, window: { location: { search: '' } }, console, URLSearchParams, module: {} }; g.window.document = doc; vm.createContext(g);
  vm.runInContext(lire('nexus-banniere-station.js') + '\nthis.__N = NexusBanniereStation;', g);
  g.__N.definirEnseigne('vito-sainte-marie', 'vito'); // MULTISITE lot E : l'enseigne du site pilote est lue avant le rendu
  const jour = (CK.match(/jour: '(assets\/cockpit\/[^']+)'/) || [])[1], nuit = (CK.match(/nuit: '(assets\/cockpit\/[^']+)'/) || [])[1];
  return { html: g.__N.html('vito-sainte-marie', { apercu: false, photos: { jour, nuit }, alt: '' }), jour, nuit, autre: g.__N.html('un-autre-site', { apercu: false, photos: { jour, nuit }, alt: '' }) };
}
const J = rendu('jour'), N = rendu('sombre');
ok(J.jour === 'assets/cockpit/cockpit-entete-jour-1200.webp' && J.nuit === 'assets/cockpit/cockpit-entete-nuit-1200.webp' && fs.existsSync(path.join(__dirname, J.jour)) && fs.existsSync(path.join(__dirname, J.nuit)), 'la page nomme les deux photos, qui existent');
ok(/data-photo-jour="assets\/cockpit\/cockpit-entete-jour-1200\.webp" data-photo-nuit="assets\/cockpit\/cockpit-entete-nuit-1200\.webp"/.test(J.html), 'data-photo-jour et data-photo-nuit posés');
ok(/<img src="assets\/cockpit\/cockpit-entete-jour-1200\.webp"/.test(J.html) && /<img src="assets\/cockpit\/cockpit-entete-nuit-1200\.webp"/.test(N.html), 'la photo suit data-theme : jour en Jour, nuit en Sombre');
ok(/<img src="assets\/cockpit\/cockpit-entete-nuit-1200\.webp"/.test(rendu(undefined).html), 'sans thème (Cockpit n\'a aujourd\'hui que le sombre) : la photo de nuit');
ok(J.autre === '', 'un site sans bannière n\'a pas de photo (comme Pulse)');
ok(/NexusBanniereStation\.suivreTheme\(\)/.test(CK) && /<script src="nexus-banniere-station\.js\?v=[^"]+"><\/script>/.test(CK) && /<link rel="stylesheet" href="nexus-entete\.css\?v=[^"]+">/.test(CK), 'le module de bannière, sa feuille et le suivi du thème sont branchés');

// En-tête.
ok(/<div class="header nx-entete nx-entete--grand cockpit-bandeau( nsk-sec)?" id="nexus-header"[^>]*>/.test(CK), 'composant nx-entete--grand, identifiant #nexus-header conservé (lot 1c : porte aussi son squelette)');
ok(/<p class="nx-surtitre">NEXUS · Piloter<\/p>\s*<h1 class="nx-titre">Cockpit<\/h1>/.test(CK), 'titre « Cockpit » en nx-titre (même typographie que Pulse, Brief et Tempo)');
const gabarit = (CK.match(/header\.innerHTML = `([\s\S]*?)`;/) || [, ''])[1];
ok(/class="logo-frame"><img class="logo" src="\$\{STATION_CONFIG\.logo_url\}"/.test(gabarit) && /Bonjour \$\{STATION_CONFIG\.manager_prenom\}<\/div>/.test(gabarit) && /<div class="station">\$\{STATION_CONFIG\.station_nom\}\$\{STATION_CONFIG\.manager_role \? ` <span class="role-badge">\$\{STATION_CONFIG\.manager_role\}<\/span>` : ''\}<\/div>/.test(gabarit) && /<a href="NEXUS-App-v1\.html" class="menu-btn">☰ Menu<\/a>/.test(gabarit), 'valeurs de l\'en-tête inchangées : logo, Bonjour, poste du jour, nom du commerce, Menu (même lien)');
// Badge de poste : jamais un cercle vide quand aucun service n'est en cours (Guardian 7702367127). On évalue le gabarit tel qu'écrit dans la page.
function gabaritRendu(role) { const STATION_CONFIG = { logo_url: 'x.png', station_nom: 'Station fictive', manager_prenom: 'Camille', manager_role: role }; return eval('`' + gabarit + '`'); }
ok(!/role-badge/.test(gabaritRendu('')) && /Bonjour Camille<\/div>/.test(gabaritRendu('')), 'sans poste du jour (role vide) : aucun badge, pas de cercle vide');
ok(/<span class="role-badge">CAISSIER<\/span>/.test(gabaritRendu('CAISSIER')), 'avec un poste du jour : le badge est affiché');
const bloc = (CK.match(/\/\* En-tête de Cockpit \(décision du gérant[\s\S]*?(?=<\/style>)/) || [''])[0];
ok(/#nexus-header\.cockpit-bandeau\{[^}]*min-height:176px;/.test(bloc), 'hauteur réservée dès le premier rendu (min-height:176px, avant le remplissage par le JS)');
ok(bloc.length > 400 && !/#[0-9a-fA-F]{3,8}\b|rgba?\(\s*\d|hsla?\(\s*\d/.test(bloc.replace(/\/\*[\s\S]*?\*\//g, '')), 'aucune couleur en dur dans le CSS ajouté');
ok(/^(?:[^\n]*\n)*?\s*#nexus-header\.cockpit-bandeau \.entete-texte\{position:relative; z-index:1;/m.test(bloc) && /\.nx-surtitre\{padding-right:96px;\}/.test(bloc), 'le texte reste au-dessus de la photo et libère la place du bouton Menu');
const apres = CK.indexOf('header.innerHTML = `');
ok(apres > 0 && /poserPhotoEntete\(\);/.test(CK) && CK.indexOf('insertAdjacentHTML(\'afterbegin\', ban)') > 0 && CK.indexOf('header.insertAdjacentElement(\'afterbegin\', photoEntete)') > apres, 'la photo est posée dans l\'en-tête déjà réservé, en position absolue (module partagé) : aucun changement de hauteur');
ok(/renderBriefMini\(\);\s*renderNouvelles\(\);\s*renderTopVentes\(\);/.test(CK), 'les lectures et le reste de la page sont inchangés');

const MUT = [
  ['photo de jour oubliée', (s) => s.replace("jour: 'assets/cockpit/cockpit-entete-jour-1200.webp', ", "jour: 'assets/cockpit/cockpit-entete-nuit-1200.webp', ")],
  ['hauteur non réservée', (s) => s.replace('min-height:176px;', '')],
  ['titre perdu', (s) => s.split('<h1 class="nx-titre">Cockpit</h1>').join('<h1>Cockpit</h1>')],
  ['badge toujours affiché', (s) => s.replace('${STATION_CONFIG.manager_role ? ` <span class="role-badge">${STATION_CONFIG.manager_role}</span>` : \'\'}', ' <span class="role-badge">${STATION_CONFIG.manager_role}</span>')],
  ['bouton Menu perdu', (s) => s.replace('class="menu-btn">☰ Menu</a>`;', 'class="menu-btn"></a>`;')],
  ['suivi du thème perdu', (s) => s.replace('NexusBanniereStation.suivreTheme();', '')],
  ['couleur en dur', (s) => s.replace('#nexus-header.cockpit-bandeau .greet{font-size:16px;', '#nexus-header.cockpit-bandeau .greet{color:#ffffff; font-size:16px;')],
];
function verifierMut(s) { const b = (s.match(/\/\* En-tête de Cockpit \(décision du gérant[\s\S]*?(?=<\/style>)/) || [''])[0]; return [/jour: 'assets\/cockpit\/cockpit-entete-jour-1200\.webp', nuit: 'assets\/cockpit\/cockpit-entete-nuit-1200\.webp'/.test(s), /min-height:176px;/.test(s), /<h1 class="nx-titre">Cockpit<\/h1>/.test(s), /class="menu-btn">☰ Menu<\/a>`;/.test(s), /NexusBanniereStation\.suivreTheme\(\)/.test(s), /manager_role \? ` <span class="role-badge">/.test(s), !/#[0-9a-fA-F]{3,8}\b/.test(b.replace(/\/\*[\s\S]*?\*\//g, ''))]; }
ok(verifierMut(CK).every(Boolean), 'état de référence des mutants');
for (const [nom, f] of MUT) { const s2 = f(CK); if (s2 === CK) throw new Error('mutant sans effet : ' + nom); ok(verifierMut(s2).some((c) => !c), 'mutant « ' + nom + ' » : détecté'); }
console.log(n + ' épreuves');
