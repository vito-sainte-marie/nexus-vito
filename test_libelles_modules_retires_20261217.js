// MODULES-RETRAIT (mini-lot libellé, 17/12/2026) : aucun libellé visible ne nomme un module `retire` (Centre d'Intelligence, Scanner NEXUS, Marge+, Scanner Stock),
// hors des exceptions déclarées. Règle : une page retirée du menu ne doit plus être nommée à l'utilisateur comme un outil disponible (référentiel v1.3, 12.10 : règle, épreuve, mutants).
//
// L'épreuve est un CLIQUET : elle compte, par fichier, les lignes (hors commentaires) qui nomment un module retiré. Le nombre déclaré ci-dessous est l'état connu ;
// toute mention de plus fait échouer l'épreuve (nouvelle carte, nouveau texte), toute mention de moins oblige à mettre l'inventaire à jour.
// Exceptions DÉCLARÉES (décisions de Guardian et du gérant) :
//   - les trois pages retirées elles-mêmes et nexus-scanner-stock-v3.js (propre à Scanner NEXUS) : exclues du comptage ;
//   - les fiches « module retiré » de la Documentation, le registre (nexus-navigation.js) et le registre d'icônes (nexus-icones.js) : définitions des modules retirés ;
//   - NEXUS-Home-Concept-v1.html : page de concept inscrite en dette (PR #654) ;
//   - les trois tuiles d'App masquées par data-retire.
// MISE À JOUR (même lot, demande de Guardian 7811376172) : le pied de nexus-scanner-tarifaire.js ne renvoie plus vers Scanner NEXUS (2 mentions, 1 restante : titre « (Marge+) », nom de moteur actif).
// Tout le reste est un RELIQUAT À ARBITRER PAR GUARDIAN : il est compté ici pour qu'il ne grossisse pas, il n'est pas corrigé par ce lot (seul le slogan d'App l'est).
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const NOMS = /Centre d['’]\s?[Ii]ntelligence|Scanner NEXUS|Marge\+(?!\+)|Scanner Stock|Scanner stock/;
const EXCLUS = ['NEXUS-Scanner-v1.html', 'NEXUS-Scanner-Stock-v1.html', 'NEXUS-Centre-Intelligence-v1.html', 'nexus-scanner-stock-v3.js'];
const nl = m => m.replace(/[^\n]/g, '');
const sansCommentaires = (f, s) => { s = s.replace(/\/\*[\s\S]*?\*\//g, nl); if (/\.html$/.test(f)) s = s.replace(/<!--[\s\S]*?-->/g, nl); return s.replace(/(^|[^:'"\\=(])\/\/[^\n]*/g, '$1'); };
const compter = (f, src) => sansCommentaires(f, src).split('\n').filter(l => NOMS.test(l)).length;
const fichiers = fs.readdirSync(D).filter(f => /^(NEXUS-.*\.html|nexus-.*\.js|index\.html|presentation\.html)$/.test(f) && !EXCLUS.includes(f));
const DECLARE = {
  // exceptions déclarées
  'NEXUS-Home-Concept-v1.html': 4, 'nexus-navigation.js': 2, 'nexus-icones.js': 3, 'NEXUS-Documentation-v1.html': 10, 'NEXUS-App-v1.html': 7,
  // reliquats à arbitrer par Guardian (non corrigés par ce lot)
  'NEXUS-Admin-Sites-v1.html': 1, 'NEXUS-Brief-v1.html': 3, 'nexus-capital-valeur.js': 1, 'NEXUS-Cockpit-v2.html': 1, 'NEXUS-Debug-Createur-v1.html': 1, 'NEXUS-Debug-v1.html': 1,
  'NEXUS-Feuille-de-Route-v1.html': 3, 'NEXUS-Tempo-v1.html': 5, 'index.html': 3, 'nexus-conseiller.js': 1, 'nexus-import-moteur.js': 1, 'nexus-moteurs-registre.js': 3,
  'nexus-rapport-direction-moteur.js': 3, 'nexus-scanner-tarifaire.js': 1, 'nexus-secteurs-moteur.js': 4, 'nexus-tempo.js': 8,
};
const reel = {}; fichiers.forEach(f => { const c = compter(f, lire(f)); if (c) reel[f] = c; });
const ecarts = Object.keys({ ...reel, ...DECLARE }).filter(f => (reel[f] || 0) !== (DECLARE[f] || 0)).map(f => f + ' : ' + (reel[f] || 0) + ' au lieu de ' + (DECLARE[f] || 0));
ok(ecarts.length === 0, 'aucun libellé nouveau ne nomme un module retiré ; inventaire à jour' + (ecarts.length ? ' (écarts : ' + ecarts.join(' ; ') + ')' : ''));
// Le slogan d'App (managers et gérants) ne nomme plus le Centre d'Intelligence, aux deux endroits.
const app = lire('NEXUS-App-v1.html');
ok(!/Le Centre d'Intelligence NEXUS analyse votre commerce/.test(sansCommentaires('NEXUS-App-v1.html', app)), 'slogan d\'App : plus de « Centre d\'Intelligence NEXUS analyse »');
ok((app.match(/NEXUS analyse votre commerce et hiérarchise vos priorités/g) || []).length >= 2 && /<span id="taglineTexte">NEXUS analyse votre commerce et hiérarchise vos priorités<\/span>/.test(app) && /\? "NEXUS analyse votre commerce et hiérarchise vos priorités"/.test(app), 'slogan d\'App : « NEXUS analyse votre commerce et hiérarchise vos priorités » à l\'écriture en dur et à la réécriture');
// Aucune autre copie du slogan d'origine dans les scripts ni les pages.
ok(!fichiers.some(f => /Intelligence NEXUS analyse votre commerce/.test(sansCommentaires(f, lire(f)))), 'aucune autre copie du slogan d\'origine');
// Les exceptions déclarées existent bien : fiches « module retiré » de la Documentation, entrées du registre.
const doc = lire('NEXUS-Documentation-v1.html');
ok((doc.match(/retire: 'Module retiré du menu le 17\/12\/2026\./g) || []).length === 3, 'Documentation : les trois fiches « module retiré » existent (exception déclarée)');
// Mutants (règle 12.10)
const mutantTue = (nom, f) => { let rouge = false; try { f(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };
mutantTue('le slogan d\'origine est rétabli', () => { const ap = app.replace('<span id="taglineTexte">NEXUS analyse', '<span id="taglineTexte">Le Centre d\'Intelligence NEXUS analyse'); assert.strictEqual(compter('NEXUS-App-v1.html', ap), DECLARE['NEXUS-App-v1.html']); });
mutantTue('un libellé de module retiré est ajouté dans une carte', () => { const c = lire('nexus-conseiller.js').replace("libelleActionSecondaire: 'Ouvrir Produits',", "libelleActionSecondaire: 'Ouvrir Scanner NEXUS',"); assert.strictEqual(compter('nexus-conseiller.js', c), DECLARE['nexus-conseiller.js']); });
mutantTue('un libellé est ajouté dans la Documentation hors fiche retirée', () => { const d = doc.replace("'controler-caisses': \"", "'controler-caisses': \"Ouvrez Marge+. "); assert.strictEqual(compter('NEXUS-Documentation-v1.html', d), DECLARE['NEXUS-Documentation-v1.html']); });
mutantTue('un libellé est ajouté dans le registre de navigation', () => { const r = lire('nexus-navigation.js').replace("libelle:'Brief NEXUS'", "libelle:'Scanner Stock NEXUS'"); assert.strictEqual(compter('nexus-navigation.js', r), DECLARE['nexus-navigation.js']); });
mutantTue('un commentaire est compté à tort (l\'épreuve ignore les commentaires, donc ce mutant ne doit PAS passer inaperçu s\'il devient du texte)', () => { const c = lire('nexus-conseiller.js').replace('\n', "\nconst T = 'Scanner Stock';\n"); assert.strictEqual(compter('nexus-conseiller.js', c), DECLARE['nexus-conseiller.js']); });
// Pied de l'écart de marge : plus de renvoi vers un module retiré, texte exact.
const tar = lire('nexus-scanner-tarifaire.js');
ok(tar.includes("pied: 'Lecture seule. Cet écart n\\'est pas additionné aux hausses de PA.',") && !/validation et mission se font dans/.test(tar), 'pied de l\'écart de marge : « Lecture seule. Cet écart n\'est pas additionné aux hausses de PA. », sans renvoi vers Scanner NEXUS');
ok(!/—/.test("Lecture seule. Cet écart n'est pas additionné aux hausses de PA."), 'pas de tiret cadratin dans le pied');
mutantTue('le pied d\'origine est rétabli', () => assert.ok(!/validation et mission se font dans Scanner NEXUS/.test(tar.replace("pied: 'Lecture seule. Cet écart", "pied: 'Lecture seule : validation et mission se font dans Scanner NEXUS. Cet écart"))));
console.log(n + ' épreuves OK');
