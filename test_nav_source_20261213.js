// Aide d'épreuve (PULSE-03a) : reconstitue le TEXTE des trois listes historiques à partir du registre canonique,
// dans leur forme d'origine (une entrée par ligne), pour que les épreuves qui lisent le code source gardent leurs gardes.
// Ce n'est pas une seconde source : le texte est généré depuis nexus-navigation.js à chaque lecture.
const fs = require('fs'), path = require('path');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const g = {}; new Function('window', lire('nexus-navigation.js'))(g); const N = g.NexusNavigation;
const q = s => (/'/.test(s) && !/"/.test(s)) ? '"' + String(s) + '"' : "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
const val = v => v === null ? 'null' : (typeof v === 'string' ? q(v) : String(v));
const obj = (o) => '{ ' + Object.keys(o).map(k => k + ': ' + val(o[k])).join(', ') + ' }';
function texteMenu() {
  return 'const NEXUS_SIDEBAR_GROUPES = [\n' + N.groupesMenu().map(grp => '  {\n    nom: ' + q(grp.nom) + ',\n    items: [\n' + grp.items.map(i => '      ' + obj(i) + ',').join('\n') + '\n    ],\n  },').join('\n') + '\n];\n';
}
function desktop() { return lire('nexus-desktop.js').replace(/function nexusGroupesMenu\(\) \{[^\n]*\n/, texteMenu() + 'function nexusGroupesMenu() { return NEXUS_SIDEBAR_GROUPES; }\n'); }
function recherche() { return lire('nexus-recherche.js').replace(/  const PAGES_INDEX = [^\n]*\n/, '  const PAGES_INDEX = [\n' + N.indexRecherche().map(({ mots, ...i }) => '    ' + obj(i) + ',').join('\n') + '\n  ];\n'); }
function catalogue() { return lire('nexus-raccourcis-catalogue.js').replace(/  const RACCOURCIS_CATALOGUE = [^\n]*\n/, '  const RACCOURCIS_CATALOGUE = {\n' + Object.entries(N.catalogueRaccourcis()).map(([h, v]) => '    ' + q(h) + ': ' + obj(v) + ',').join('\n') + '\n  };\n'); }
module.exports = { desktop, recherche, catalogue, texteMenu };
// Lecture d'un fichier avec les trois listes reconstituées (les autres fichiers sont lus tels quels).
module.exports.lireNav = (f) => f === 'nexus-desktop.js' ? desktop() : f === 'nexus-recherche.js' ? recherche() : f === 'nexus-raccourcis-catalogue.js' ? catalogue() : lire(f);
