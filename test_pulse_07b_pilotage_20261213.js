'use strict';
// PULSE-07 D2 (fiche acceptée, 7681252460) : espace Pilotage et disposition en deux colonnes en vue bureau. Liens seulement, tirés du registre.
const assert = require('assert'); const fs = require('fs');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const APP = fs.readFileSync('NEXUS-App-v1.html', 'utf8'), SRC = fs.readFileSync('nexus-pulse-pilotage.js', 'utf8');
const g = {}; new Function('window', fs.readFileSync('nexus-navigation.js', 'utf8'))(g); const N = g.NexusNavigation;
const h = {}; new Function('window', SRC)(h); const P = h.NexusPulsePilotage;

// Module : tiré du registre, dans l'ordre du plan
const e = P.entrees(N);
ok(e.map(x => x.libelle).join('|') === 'Cockpit|Brief NEXUS|Rapport NEXUS|Tempo', 'quatre liens dans l\'ordre du plan : Cockpit, Brief NEXUS, Rapport NEXUS, Tempo');
ok(e.every(x => { const m = N.parId(x.id); return m.href === x.href && m.libelle === x.libelle && m.desc === x.desc && m.acces === 'gestion'; }), 'destination, libellé et phrase viennent du registre (accès gestion)');
ok(!/NEXUS-[A-Za-z0-9-]+\.html/.test(SRC) && /parId/.test(SRC), 'aucun lien écrit à la main dans le module : lecture du registre seule');
ok(e.every(x => x.desc && !/\d/.test(x.desc)), 'une phrase courte par lien, sans aucun chiffre');
ok(!/fetch\(|supabase|nexusClient|XMLHttpRequest|from\(/.test(SRC), 'aucune lecture de données : l\'accès seulement, jamais le contenu des pages cibles');
ok(P.entrees(null).length === 0 && P.entrees({}).length === 0, 'sans registre : aucun lien (le panneau reste masqué)');
const registreSansTempo = { parId: (id) => id === 'mod-tempo' ? null : N.parId(id) };
ok(P.entrees(registreSansTempo).length === 3, 'un module absent du registre n\'est pas affiché');
// HTML : grisés par les mécanismes de la page
const H = P.html(e, id => '<img data-i="' + id + '">');
ok(e.every(x => H.indexOf('href="' + x.href + '"') >= 0 && H.indexOf('data-i="' + x.id + '"') >= 0), 'chaque lien porte son icône officielle (fonction du registre d\'icônes) et sa destination');
const liens = H.split('<li>').slice(1);
ok(liens.length === 4 && /data-forfait="professional"/.test(liens[3]) && liens.slice(0, 3).every(l => !/data-forfait/.test(l)), 'seul Tempo (Professional) porte data-forfait : grisé sur un site Essential');
ok(/data-brief-nexus="1"/.test(liens[1]) && liens.filter(l => /data-brief-nexus/.test(l)).length === 1, 'seul Brief NEXUS suit l\'allocation par site (data-brief-nexus), non le forfait');
ok(!/data-forfait/.test(liens[1]), 'Brief NEXUS ne dépend pas du forfait');
ok(P.html([], null) === '' && /<div class="pulse-pil-titre">Pilotage<\/div>/.test(H), 'titre « Pilotage » ; liste vide : rien');
ok(!/<img data-i="[^"]*"><img/.test(H) && !/<script|onerror|javascript:/i.test(P.html([{ id: 'x', libelle: '<b>"x"</b>', desc: '<i>', href: 'a"b', professional: false, brief: false }], null)), 'texte et lien échappés');
// Mentions des liens grisés
const marques = []; const faux = { querySelectorAll: () => [{ hasAttribute: a => a === 'data-brief-nexus', querySelector: () => ({ textContent: ' Brief NEXUS ' }), setAttribute: (k, v) => marques.push([k, v]) }, { hasAttribute: () => false, querySelector: () => ({ textContent: 'Tempo' }), setAttribute: (k, v) => marques.push([k, v]) }] };
ok(P.marquerVerrous(faux) === 2 && marques.some(m => m[1] === 'Brief NEXUS : Brief NEXUS n\'est pas inclus pour votre site') && marques.some(m => m[1] === 'Tempo : Disponible avec le forfait Professional'), 'un lien grisé porte la mention de son motif (forfait Professional, ou Brief non inclus pour le site)');
ok(P.marquerVerrous(null) === 0, 'sans panneau : rien ne se passe');
// Page
const carte = APP.slice(APP.indexOf('<div class="entreprise-card nsk-sec" id="entrepriseCard"'), APP.indexOf('PULSE-03a (b) : les six cartes'));
const enfants = (carte.match(/^ {6}<(?!\/)(\w+)([^>]*)>/gm) || []).map(l => l.trim());
ok(enfants.length === 8 && /id="entrepriseSynthese"/.test(enfants[0]) && /id="entrepriseAxes"/.test(enfants[1]) && /id="entrepriseFiche"/.test(enfants[2]) && /class="priorites-titre"/.test(enfants[3]) && /id="entreprisePriorites"/.test(enfants[4]) && /id="entrepriseReprise"/.test(enfants[5]) && /class="entreprise-footer"/.test(enfants[6]) && /id="pulsePilotage"/.test(enfants[7]), 'ordre de rendu conservé (synthèse, états, fiche, priorités, reprise, pied), le panneau Pilotage s\'ajoute en dernier');
ok(/<aside class="pulse-pilotage" id="pulsePilotage" aria-label="Pilotage" hidden><\/aside>/.test(carte), 'panneau masqué tant qu\'il est vide ; identifiants des priorités et de la reprise inchangés');
const css = APP.slice(APP.indexOf('/* PULSE-07 (D2)'), APP.indexOf('#pulseBandeau{padding:14px 16px 12px;}'));
ok(/\n  \.pulse-pilotage\{display:none;\}/.test(css), 'masqué par défaut : jamais affiché en vue mobile, ni sous 1000 px');
const media = /@media \(min-width:1000px\)\{([\s\S]*?)\n  \}/.exec(css);
ok(!!media && media[1].split('\n').filter(l => l.trim()).every(l => /^\s*body\.pulse-gestion\.nexus-desktop #entrepriseCard/.test(l)), 'deux colonnes dès 1000 px, vue bureau seulement (body.pulse-gestion.nexus-desktop)');
ok(/grid-template-columns:minmax\(0,1fr\) 320px/.test(media[1]) && /grid-column:2; grid-row:4 \/ 8/.test(media[1]), 'priorités à gauche (1 fr), Pilotage à droite (320 px), à la hauteur des priorités (rangées 4 à 7)');
ok(/#entrepriseSynthese[^{]*#entrepriseAxes[^{]*#entrepriseFiche\{grid-column:1 \/ -1;\}/.test(media[1]), 'synthèse, six états et fiche restent sur toute la largeur');
ok(!/display:\s*none/.test(media[1]) && !/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(css), 'la requête ne masque rien ; aucune couleur en dur dans le panneau (jetons du thème, Jour et Nuit)');
ok(/\.pulse-pil-lien\.locked-forfait\{opacity:\.45; cursor:default;\}/.test(css) && /min-height:56px/.test(css), 'lien grisé comme ailleurs ; cible tactile d\'au moins 56 px');
// Câblage : rendu avant le verrouillage, mentions après
const iRendu = APP.indexOf('NexusPulsePilotage.html('), iForfait = APP.indexOf('forfaitProfessional = await verrouillerNavForfait('), iBrief = APP.indexOf('briefNexusInclus = await verrouillerNavBriefNexus('), iMarque = APP.indexOf('NexusPulsePilotage.marquerVerrous(');
ok(iRendu > 0 && iRendu < iForfait && iForfait < iBrief && iBrief < iMarque, 'le panneau est rempli avant le verrouillage par forfait, les mentions sont posées après');
ok(/<script defer src="nexus-pulse-pilotage\.js\?v=[^"]+"><\/script>/.test(APP) && APP.indexOf('nexus-navigation.js') < APP.indexOf('nexus-pulse-pilotage.js'), 'script chargé après le registre de navigation');
// Mutants
const mut = (nom, re, rep, f) => { const M = APP.replace(re, rep); assert.notStrictEqual(M, APP, 'mutant sans effet : ' + nom); ok(f(M), 'mutant « ' + nom + ' » : détecté'); };
mut('Pilotage visible sur mobile', /\n  \.pulse-pilotage\{display:none;\}/, '\n  .pulse-pilotage{display:block;}', (M) => !/\n  \.pulse-pilotage\{display:none;\}/.test(M));
mut('panneau rempli après le verrouillage', /NexusPulsePilotage\.html\(/, 'NexusPulsePilotage.html_(', (M) => !(M.indexOf('NexusPulsePilotage.html(') > 0));
mut('deux colonnes aussi en vue mobile', /body\.pulse-gestion\.nexus-desktop #entrepriseCard\{display:grid;/, '#entrepriseCard{display:grid;', (M) => !/@media \(min-width:1000px\)\{\n    body\.pulse-gestion\.nexus-desktop #entrepriseCard\{display:grid/.test(M));
{ const M = SRC.replace("const IDS = ['mod-cockpit', 'mod-brief', 'mod-rapport', 'mod-tempo'];", "const IDS = ['mod-cockpit', 'mod-brief', 'mod-rapport', 'mod-tempo']; const LIEN = 'NEXUS-Cockpit-v2.html';"); assert.notStrictEqual(M, SRC); ok(/NEXUS-[A-Za-z0-9-]+\.html/.test(M), 'mutant « lien codé en dur » : détecté'); }
console.log(n + ' épreuves OK');
