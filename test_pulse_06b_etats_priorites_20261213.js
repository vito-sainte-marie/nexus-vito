'use strict';
// PULSE-06 lot B (fiche acceptée, 7677463549) : six états lisibles sans coupe, priorités séparées et compactes. Présentation seule.
const assert = require('assert'); const fs = require('fs');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const APP = fs.readFileSync('NEXUS-App-v1.html', 'utf8');
const regle = (sel) => { const m = [...APP.matchAll(new RegExp('^\\s*' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\{([^}]*)\\}', 'gm'))]; return m.map(x => x[1]).join(';'); };

// ---- Six états : icône, nom complet, état écrit, aucune coupe ----
const rendu = APP.slice(APP.indexOf('function renderAxesEntreprise'), APP.indexOf('function toggleFicheAxe'));
ok(/axe-icone[\s\S]*axe-point[\s\S]*axe-nom[\s\S]*axe-etat[\s\S]*entreprise-axe-chevron/.test(rendu), 'chaque tuile rend : icône, point de niveau, nom, état écrit, chevron');
ok(/iconeModuleParLien\(a\.lien\)/.test(rendu) && /NexusIcones\.img\(m\.id, 20/.test(APP), 'l\'icône est celle du registre officiel (NexusIcones), choisie par la destination');
const nom = regle('.entreprise-axe .axe-nom'), etat = regle('.entreprise-axe .axe-etat'), tuile = regle('.entreprise-axe');
ok(/white-space:normal/.test(nom) && /text-overflow:clip/.test(nom) && /overflow:visible/.test(nom) && !/nowrap|ellipsis/.test(nom), 'le nom du domaine n\'est jamais coupé (ni ellipse ni nowrap)');
ok(/white-space:normal/.test(etat) && /text-overflow:clip/.test(etat) && !/nowrap|ellipsis/.test(etat), 'l\'état écrit n\'est jamais coupé');
ok(/white-space:normal/.test(tuile) && /overflow:visible/.test(tuile) && /flex-wrap:wrap/.test(tuile), 'la tuile peut s\'agrandir : rien n\'est masqué');
ok(/flex:1 1 100%/.test(nom) && /flex:1 1 100%/.test(etat), 'nom et état occupent chacun leur ligne entière');
// Colonnes : estimation depuis le CSS (carte : marge 20 px de chaque côté, remplissage 22 px, écart 8 px).
const min = Number(/repeat\(auto-fit, minmax\((\d+)px, 1fr\)\)/.exec(APP)[1]);
const colonnes = (largeur) => Math.max(1, Math.min(6, Math.floor((largeur - 40 - 44 + 8) / (min + 8))));
[[375, 3], [390, 3], [430, 3], [360, 2], [340, 2]].forEach(([w, attendu]) => ok(colonnes(w) === attendu, 'à ' + w + ' px : ' + colonnes(w) + ' colonnes (3 si elles tiennent, sinon 2)'));
// Largeur utile du nom : tuile - remplissage (12) - bordure (2). Le plus long nom (Opérations) doit tenir sur sa ligne sans couper un mot.
const NOMS = ['Carburants', 'Commerce', 'Marge', 'FDJ', 'Opérations', 'Équipe'];
const utile = min - 12 - 2; const largeurTexte = (t) => t.length * 6.9;   // 12 px semi-gras, moyenne prudente
NOMS.forEach(x => ok(largeurTexte(x) <= utile, 'nom « ' + x + ' » : ' + Math.round(largeurTexte(x)) + ' px pour ' + utile + ' px, sans coupe de mot'));
ok(/overflow-wrap:break-word/.test(nom) && !/overflow-wrap:anywhere/.test(nom), 'un mot n\'est coupé qu\'en dernier recours, jamais « anywhere »');
ok(/function renderAxesEntreprise/.test(APP) && /NexusPulseEtats\.etatsPulse/.test(APP) && !/etatsPulse = /.test(APP), 'aucun état recalculé ici : NexusPulseEtats est la seule source (aucun moteur modifié)');

// ---- Priorités : séparées de l'état, lignes compactes ----
ok(/#entreprisePriorites\{border-top:1px solid var\(--hairline\)/.test(APP) && /#entrepriseCard \.priorites-titre\{margin-top:22px;\}/.test(APP), 'les priorités sont séparées de l\'état (filet et espace)');
const ligne = APP.slice(APP.indexOf('function renderPriorites'), APP.indexOf('function renderReprise'));
ok(/priorites-nature[^`]*priorites-sr[\s\S]*priorites-icone[\s\S]*priorites-texte[\s\S]*priorites-echeance[\s\S]*priorites-chevron/.test(ligne), 'ligne de priorité : niveau (couleur), domaine, icône, action, échéance, chevron');
ok(/priorites-sr">\$\{echapTexte\(l\.natureLibelle\)\}/.test(ligne), 'la nature reste écrite pour les lecteurs d\'écran (le sens ne dépend pas de la couleur seule)');
const nat = regle('.priorites-nature');
ok(!/border:|border-radius|font-family:var\(--mono\)/.test(nat), 'plus de pastille encadrée ni de monospace sur la nature');
ok(!/font-family:var\(--mono\)/.test(regle('.priorites-echeance')) && !/font-family:var\(--mono\)/.test(regle('.reprise-depuis')), 'échéance et « depuis » : moins de monospace');
ok(/priorites-nature-risque::before\{background:var\(--red\)\}/.test(APP.replace(/\s+/g, ' ').replace('{ background', '{background')) || /\.priorites-nature-risque::before\{background:var\(--red\);\}/.test(APP), 'le niveau est porté par un point de couleur (rouge, ambre, cyan)');
ok(/min-height:44px/.test(regle('.priorites-ligne')), 'cible tactile de 44 px conservée');
const reprise = APP.slice(APP.indexOf('function renderReprise'), APP.indexOf('function renderEntrepriseAujourdhui'));
ok(/priorites-icone/.test(reprise) && /priorites-chevron/.test(reprise), 'les opérations en cours suivent la même ligne compacte');
// MUTANTS
const mut = (re, rempl, test, nom_) => { const sauve = APP; const M = APP.replace(re, rempl); assert.notStrictEqual(M, sauve, 'mutant sans effet : ' + nom_); ok(test(M), 'mutant « ' + nom_ + ' » : détecté'); };
const coupe = (M) => { const m = new RegExp('\\.entreprise-axe \\.axe-nom\\{([^}]*)\\}').exec(M)[1]; return /nowrap|ellipsis/.test(m); };
mut(/(\.entreprise-axe \.axe-nom\{[^}]*)white-space:normal/, '$1white-space:nowrap', coupe, 'nom coupé (nowrap)');
mut(/(\.entreprise-axe \.axe-nom\{[^}]*)text-overflow:clip/, '$1text-overflow:ellipsis', coupe, 'nom en ellipse');
mut(/minmax\(90px, 1fr\)/, 'minmax(120px, 1fr)', (M) => Math.floor((375 - 84 + 8) / (Number(/minmax\((\d+)px/.exec(M)[1]) + 8)) < 3, 'colonnes trop larges, 2 colonnes à 375 px');
mut(/#entreprisePriorites\{border-top:1px solid var\(--hairline\); padding-top:4px;\}/, '', (M) => !/#entreprisePriorites\{border-top/.test(M), 'priorités collées à l\'état');
console.log(n + ' épreuves OK');
