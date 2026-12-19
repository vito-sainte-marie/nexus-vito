'use strict';
// CHARTE-EMOJIS-PS : NEXUS-Parametres-Station-v1.html ne porte aucun emoji ni signe d'état en caractère ; ses icônes viennent du registre nexus-icones.js.
// Règles (NEXUS-REFERENTIEL-CONCEPTION, section 8 et 12.10), une épreuve chacune, au moins un mutant chacune :
//   E1  Zéro caractère des plages U+1F300 à U+1FAFF et U+2600 à U+27BF, plus ✓ ✗ ✕ ⚠ ⭐ et le sélecteur U+FE0F.   Mutants M1 (emoji), M2 (coche), M3 (☰).
//   E2  Chaque icône utilisée existe dans nexus-icones.js (module ou pictogramme en trait) et son fichier -24.svg existe.   Mutants M4, M5.
//   E3  Chaque icône est décorative : aria-hidden="true" et alt vide.   Mutant M6.
//   E4  Le bouton de retrait garde un nom accessible (aria-label).   Mutant M7.
// Ce que cette épreuve NE prouve pas : l'apparence (tailles, alignement, Jour et Nuit), qui revient à la recette de Guardian.
const fs = require('fs'), path = require('path'), vm = require('vm');
const PAGE = 'NEXUS-Parametres-Station-v1.html';
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const RE_EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}✓✗✕⚠⭐️]/gu;

const sandbox = { window: undefined, document: undefined };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(lire('nexus-icones.js'), sandbox);
const REG = sandbox.NexusIcones;

function mesurer(html) {
  const echecs = [];
  const emojis = html.match(RE_EMOJI) || [];
  if (emojis.length) echecs.push('E1 ' + emojis.length + ' caractère(s) : ' + [...new Set(emojis)].join(' '));
  const balises = html.match(/<[^>]*data-nexus-icone="[^"]*"[^>]*>/g) || [];
  if (!balises.length) echecs.push('E2 aucune icône du registre dans la page');
  balises.forEach(b => {
    const id = (b.match(/data-nexus-icone="([^"]*)"/) || [])[1];
    if (!REG.MODULES[id]) echecs.push('E2 icône absente du registre : ' + id);
    else if (!fs.existsSync(path.join(__dirname, REG.chemins(id).simplifie))) echecs.push('E2 fichier absent : ' + REG.chemins(id).simplifie);
    if (!/aria-hidden="true"/.test(b) || !/alt=""/.test(b)) echecs.push('E3 icône non décorative : ' + id);
  });
  (html.match(/data-ps-svg="[^"]*"/g) || []).forEach(a => {
    const id = a.slice(13, -1);
    if (!REG.SVG_LIGNE[id]) echecs.push('E2 pictogramme absent du registre : ' + id);
  });
  if (/class="plg-retirer"/.test(html) && !/class="plg-retirer"[^>]*aria-label=/.test(html)) echecs.push('E4 bouton de retrait sans aria-label');
  return echecs;
}

const page = lire(PAGE);
let rouge = 0;
const verif = (nom, ok, detail) => { console.log((ok ? 'OK    ' : 'ROUGE ') + nom + (ok ? '' : ' : ' + detail)); if (!ok) rouge++; };

const base = mesurer(page);
verif('page : 0 emoji, icônes du registre, décoratives, bouton nommé', base.length === 0, base.join(' | '));
console.log('      icônes du registre : ' + (page.match(/data-nexus-icone="/g) || []).length + ', pictogrammes en trait : ' + (page.match(/data-ps-svg="/g) || []).length);

const mutants = [
  ['M1 emoji réinjecté (maison)', h => h.replace('>Général</button>', '>\u{1F3E0} Général</button>'), 'E1'],
  ['M2 coche réinjectée', h => h.replace('id="savedNoteFavoris">', 'id="savedNoteFavoris">✓ '), 'E1'],
  ['M3 ☰ réinjecté', h => h.replace('>Menu</a>', '>☰ Menu</a>'), 'E1'],
  ['M4 icône inconnue du registre', h => h.replace('data-nexus-icone="mod-accueil"', 'data-nexus-icone="mod-inexistante"'), 'E2'],
  ['M5 pictogramme inconnu', h => h.replace('data-ps-svg="lock-keyhole"', 'data-ps-svg="cle-inventee"'), 'E2'],
  ['M6 icône non décorative', h => h.replace('alt="" aria-hidden="true">', 'alt="x">'), 'E3'],
  ['M7 bouton de retrait sans nom accessible', h => h.replace(' aria-label="Retirer la correspondance', ' data-x="Retirer la correspondance'), 'E4'],
];
mutants.forEach(([nom, f, attendu]) => {
  const h = f(page);
  const diff = h !== page;
  const r = diff ? mesurer(h) : [];
  verif('mutant ' + nom + ' fait échouer ' + attendu, diff && r.some(x => x.startsWith(attendu)), diff ? 'non détecté' : 'ancre absente du source');
});
console.log(rouge ? '\n' + rouge + ' rouge(s)' : '\ntout vert');
process.exit(rouge ? 1 : 0);
