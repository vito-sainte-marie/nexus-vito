// Action principale de Pulse « Commencer mon service » (Guardian 7699833400) : se lit cliquable dès le repos. Présentation seule.
'use strict';
const fs = require('fs'), path = require('path');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }
const APP = lire('NEXUS-App-v1.html'), ENT = lire('nexus-entete.css'), REG = lire('nexus-icones.js');

function verifier(app, ent) {
  const r = [];
  const brA = (app.match(/hote\.innerHTML = entete \+ '<a class="ap-poste am-poste ap-service"[\s\S]*?'<\/a>';/) || [''])[0];
  const bloc = (app.match(/\/\* Action principale « Commencer mon service »[\s\S]*?(?=\n\s*\/\* PULSE-06|\n\s*body:has\(\.am-marqueur\) \.ap-poste\.am-poste|\n  \/\*[^\n]*\n  \.)/) || [''])[0];
  const css = app.slice(app.indexOf('/* Action principale « Commencer mon service »'), app.indexOf('/* Action principale « Commencer mon service »') + 4200);
  r.push(['un seul élément interactif : un <a> unique, id et destination inchangés (NEXUS-Prise-De-Poste-v1.html), sans bouton ni lien à l\'intérieur', /<a class="ap-poste am-poste ap-service" id="cheminService" href="NEXUS-Prise-De-Poste-v1\.html">/.test(brA) && !/<button|<a [^>]*href[^>]*>[\s\S]*<a /.test(brA.replace(/^[\s\S]*?id="cheminService"[^>]*>/, ''))]);
  r.push(['deux niveaux : surtitre « Service opérationnel », titre « Commencer mon service » (mis en majuscules par le CSS)', /ap-service-surtitre">Service opérationnel<\/span>/.test(brA) && /ap-service-titre">Commencer mon service<\/span>/.test(brA) && /\.ap-service-titre\{[^}]*letter-spacing:\.06em; text-transform:uppercase;/.test(css) && /\.ap-service-surtitre\{[^}]*text-transform:uppercase/.test(css)]);
  r.push(['titre dans la famille de nx-entete--grand (--h-police-titre, Manrope)', /\.ap-service-titre\{font-family:var\(--h-police-titre\)/.test(css) && /--h-police-titre:'Manrope'/.test(ent) && /\.nx-entete \.nx-titre\{font-family:var\(--h-police-titre\)/.test(ent)]);
  r.push(['icône de démarrage du registre (mod-prise-de-poste), décorative, à gauche ; flèche à droite', /NexusIcones\.img\('mod-prise-de-poste', 28, \{ decoratif: true, ancien: '' \}\)/.test(brA) && /'mod-prise-de-poste'/.test(REG) && brA.indexOf('ap-service-icone') < brA.indexOf('ap-service-texte') && brA.indexOf('ap-service-texte') < brA.indexOf('ap-service-fleche')]);
  r.push(['dégradé et bordure en jetons --t-service-* définis dans le thème (nexus-entete.css), dérivés de jetons de page', /--t-service-fond:linear-gradient/.test(ent) && /--t-service-bord:color-mix/.test(ent) && /--t-service-bord-fort:color-mix/.test(ent) && /a\.ap-service\.am-poste\{[^}]*background:var\(--t-service-fond\); border:1px solid var\(--t-service-bord\)/.test(css)]);
  r.push(['aucune couleur en dur dans le CSS du bouton ni dans les jetons ajoutés', !/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(css.replace(/\/\*[\s\S]*?\*\//g, '')) && !/--t-service[^;]*(#[0-9a-fA-F]{3,8}\b|rgba?\()/.test(ent)]);
  r.push(['zone tactile : 64 px minimum (au moins 44 px), toute la surface cliquable (display:flex sur le lien lui-même)', /a\.ap-service\.am-poste\{display:flex; align-items:center; gap:14px; min-height:64px;/.test(css)]);
  r.push(['survol sous (hover:hover) seulement : élévation --m-lift-card (2 px), bordure accentuée, flèche décalée de --m-arrow (3 px), transition --m-d-micro (180 ms)', /@media \(hover:hover\)\{\s*body:has\(\.am-marqueur\) a\.ap-service\.am-poste:hover\{transform:translateY\(calc\(-1 \* var\(--m-lift-card,2px\)\)\); border-color:var\(--t-service-bord-fort\);/.test(css) && /ap-service:hover \.ap-service-fleche\{transform:translateX\(var\(--m-arrow,3px\)\);\}/.test(css) && /transition:transform var\(--m-d-micro,180ms\)/.test(css) && css.indexOf('@media (hover:hover)') > 0 && css.indexOf('@media (hover:hover)') < css.indexOf(':hover{') && css.slice(0, css.indexOf('@media (hover:hover)')).indexOf(':hover') === -1]);
  r.push(['cursor:pointer en permanence (le survol n\'est pas requis pour se lire cliquable)', /a\.ap-service\.am-poste\{[^}]*cursor:pointer;/.test(css)]);
  r.push(['toucher : retour immédiat à l\'appui (:active, scale --m-press 0,98, durée --m-d-press), rien ne dépend du survol', /a\.ap-service\.am-poste:active\{transform:scale\(var\(--m-press,\.98\)\); transition-duration:var\(--m-d-press,110ms\);\}/.test(css)]);
  r.push(['focus clavier visible (contour 2 px)', /a\.ap-service\.am-poste:focus-visible\{outline:2px solid var\(--t-cyan, var\(--cyan\)\); outline-offset:2px;/.test(css)]);
  r.push(['mouvement réduit : aucune transition, aucun déplacement', /prefers-reduced-motion:reduce\)\{[^@]*a\.ap-service\.am-poste, body:has\(\.am-marqueur\) a\.ap-service \.ap-service-fleche\{transition:none;\}[^@]*:hover[^@]*:active[^@]*\{transform:none;\}/.test(css)]);
  r.push(['aucune animation permanente, aucun halo : pas de @keyframes, d\'animation: ni de text-shadow, drop-shadow, blur', !/@keyframes|animation:|text-shadow|drop-shadow|blur\(/.test(css)]);
  r.push(['chaque sélecteur ajouté exige le marqueur du bloc dirigeant (body:has(.am-marqueur))', css.split('\n').filter((l) => /^\s*(body|a\.)/.test(l) && /\{/.test(l)).every((l) => /body:has\(\.am-marqueur\)/.test(l))]);
  r.push(['lisible à 375 px : titre qui peut passer à la ligne (white-space:normal), taille réduite sous 420 px', /\.ap-service-titre\{[^}]*white-space:normal; overflow-wrap:break-word;/.test(css) && /@media \(max-width:420px\)\{[^}]*ap-service-titre\{font-size:14\.5px;/.test(css)]);
  r.push(['hauteur : le service en cours garde ses 104 px (#566), le bouton ne touche pas ce bloc', /body:has\(\.am-marqueur\):has\(\.am-parcours\) \.am-poste\{height:auto; min-height:104px;\}/.test(app) && /\.ap-poste\.am-poste\{height:auto; min-height:60px; margin-bottom:0;\}/.test(app)]);
  r.push(['libellé : un seul état porte ce bouton (sans service en cours), donc un seul libellé, « Commencer mon service » ; « Accéder » et « Reprendre » absents faute de donnée', !/Accéder à mon service|Reprendre mon service/i.test(app.replace(/\/\/[^\n]*/g, '')) && /Service en cours/.test(app)]);
  return r;
}
console.log('Action principale de Pulse (14/12/2026)');
verifier(APP, ENT).forEach(([m, c]) => ok(c, m));

// Comportement identique : la branche « service en cours » et la branche employé sont intactes (mêmes textes, même lien).
ok(/Changer de rôle \/ refaire ma prise de poste/.test(APP) && /serviceCourant\.quart \? ' · ' \+ serviceCourant\.quart/.test(APP), 'branche « service en cours » inchangée (carte de rappel, lien « Changer de rôle »)');

const MUT = [
  ['bouton à nouveau dans un cadre (lien imbriqué)', (a, e) => [a.replace('<span class="ap-service-fleche" aria-hidden="true">→</span>\'', '<a href="x">→</a>\''), e]],
  ['destination changée', (a, e) => [a.replace('id="cheminService" href="NEXUS-Prise-De-Poste-v1.html">\'\n          + \'<span class="ap-service-icone"', 'id="cheminService" href="NEXUS-Prise-De-Poste-v2.html">\'\n          + \'<span class="ap-service-icone"'), e]],
  ['titre hors famille', (a, e) => [a.replace('.ap-service-titre{font-family:var(--h-police-titre)', '.ap-service-titre{font-family:Arial'), e]],
  ['couleur en dur', (a, e) => [a.replace('border:1px solid var(--t-service-bord); cursor', 'border:1px solid #14b8a6; cursor'), e]],
  ['jeton de fond absent du thème', (a, e) => [a, e.replace('--t-service-fond:', '--t-service-xx:')]],
  ['survol hors (hover:hover)', (a, e) => [a.replace('@media (hover:hover){\n    body:has(.am-marqueur) a.ap-service.am-poste:hover', '@media all{\n    body:has(.am-marqueur) a.ap-service.am-poste:hover'), e]],
  ['zone tactile de 40 px', (a, e) => [a.replace('gap:14px; min-height:64px;', 'gap:14px; min-height:40px;'), e]],
  ['plus de focus visible', (a, e) => [a.replace('a.ap-service.am-poste:focus-visible{outline:2px solid', 'a.ap-service.am-poste:focus-visible{outline:0 solid'), e]],
  ['pas de retour au toucher', (a, e) => [a.replace('transform:scale(var(--m-press,.98)); transition-duration:var(--m-d-press,110ms);', ''), e]],
  ['animation permanente', (a, e) => [a.replace('cursor:pointer; touch-action:manipulation;', 'cursor:pointer; animation:statutPulse 2s infinite; touch-action:manipulation;'), e]],
  ['mouvement réduit oublié', (a, e) => [a.replace('body:has(.am-marqueur) a.ap-service.am-poste, body:has(.am-marqueur) a.ap-service .ap-service-fleche{transition:none;}', ''), e]],
  ['sélecteur sans marqueur', (a, e) => [a.replace('  body:has(.am-marqueur) a.ap-service .ap-service-icone{flex:none;', '  a.ap-service .ap-service-icone{flex:none;'), e]],
];
for (const [nom, f] of MUT) { const [a2, e2] = f(APP, ENT); if (a2 === APP && e2 === ENT) throw new Error('mutant sans effet : ' + nom); ok(verifier(a2, e2).some(([, c]) => !c), 'mutant « ' + nom + ' » : détecté'); }
console.log(n + ' épreuves');
