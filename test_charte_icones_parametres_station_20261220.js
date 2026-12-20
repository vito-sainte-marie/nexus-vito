'use strict';
// CHARTE-ICONES-PS : les quatre icônes fournies par le gérant (ps-personnalisation, ps-integrations, ps-professional, act-fermeture)
// sont au registre, rangées au format v2, et câblées dans NEXUS-Parametres-Station-v1.html.
// Règles (NEXUS-REFERENTIEL-CONCEPTION, section 8 et 12.10), une épreuve chacune, au moins un mutant chacune :
//   I1  Chaque identifiant se résout dans nexus-icones.js avec un libellé.                          Mutant J1 (identifiant non résolu).
//   I2  Chaque fichier du format v2 existe et n'est pas vide (svg, -24.svg, -24.png, @1x/@2x/@3x.webp).  Mutant J2 (fichier absent).
//   I3  Aucune image de la page ne manque (chaque src local pointe un fichier existant).           Mutant J3 (src vers un fichier absent).
//   I4  Les icônes décoratives portent alt="" et aria-hidden="true".                               Mutant J4 (icône non décorative).
//   I5  act-fermeture garde l'aria-label du bouton « Retirer ».                                    Mutant J5 (aria-label retiré).
//   I6  Chaque icône est posée où la consigne la veut (puce et tête, forfait, retrait).            Mutant J6 (icône de la tête retirée).
//   I7  Le dossier provisoire kit-parametres-station a disparu.                                    Mutant J7 (dossier recréé).
// Ce que cette épreuve NE prouve pas : l'apparence (tailles, alignement, Jour et Nuit), qui revient à la recette de Guardian.
const fs = require('fs'), path = require('path'), vm = require('vm');
const PAGE = 'NEXUS-Parametres-Station-v1.html';
const IDS = ['ps-personnalisation', 'ps-integrations', 'ps-professional', 'act-fermeture'];
const FORMATS = id => [id + '.svg', id + '-24.svg', id + '-24.png', id + '@1x.webp', id + '@2x.webp', id + '@3x.webp'];
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');

const sandbox = { window: undefined, document: undefined };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(lire('nexus-icones.js'), sandbox);
const REG = sandbox.NexusIcones;

function mesurer(html, ctx) {
  const c = ctx || {};
  const existe = c.existe || (f => fs.existsSync(path.join(__dirname, f)) && fs.statSync(path.join(__dirname, f)).size > 0);
  const echecs = [];
  IDS.forEach(id => {
    if (!REG.MODULES[id] || !REG.MODULES[id].libelle) echecs.push('I1 identifiant non résolu : ' + id);
    FORMATS(id).forEach(f => { if (!existe('assets/icones/v2/' + id + '/' + f)) echecs.push('I2 fichier absent : ' + id + '/' + f); });
  });
  (html.match(/<img\b[^>]*>/g) || []).forEach(b => {
    const src = (b.match(/\ssrc="([^"]*)"/) || [])[1];
    if (src && !src.includes('${') && !/^(https?:|data:|\/\/)/.test(src) && !existe(src.split('?')[0])) echecs.push('I3 image manquante : ' + src);
  });
  const balises = html.match(/<img\b[^>]*data-nexus-icone="[^"]*"[^>]*>/g) || [];
  IDS.forEach(id => {
    const miennes = balises.filter(b => b.includes('data-nexus-icone="' + id + '"'));
    miennes.forEach(b => { if (!/aria-hidden="true"/.test(b) || !/alt=""/.test(b)) echecs.push('I4 icône non décorative : ' + id); });
    const attendu = { 'ps-personnalisation': 2, 'ps-integrations': 2, 'act-fermeture': 1 }[id];
    if (attendu && miennes.length < attendu) echecs.push('I6 ' + id + ' : ' + miennes.length + ' occurrence(s), ' + attendu + ' attendue(s)');
  });
  if (!/NexusIcones\.img\('ps-professional'/.test(html)) echecs.push('I6 ps-professional absente du forfait');
  if (!/class="plg-retirer"[^>]*aria-label="Retirer la correspondance/.test(html)) echecs.push('I5 bouton de retrait sans aria-label');
  if (c.kitPresent) echecs.push('I7 dossier kit-parametres-station encore présent');
  return echecs;
}

const page = lire(PAGE);
let rouge = 0;
const verif = (nom, ok, detail) => { console.log((ok ? 'OK    ' : 'ROUGE ') + nom + (ok ? '' : ' : ' + detail)); if (!ok) rouge++; };

const base = mesurer(page, { kitPresent: fs.existsSync(path.join(__dirname, 'assets/icones/kit-parametres-station')) });
verif('page et registre : 4 icônes résolues, fichiers présents, aucune image manquante, décoratives, bouton nommé', base.length === 0, base.join(' | '));

const mutants = [
  ['J1 identifiant non résolu', h => h, 'I1', { reg: true }],
  ['J2 fichier absent', h => h, 'I2', { existe: f => !f.endsWith('ps-integrations@2x.webp') && fs.existsSync(path.join(__dirname, f)) }],
  ['J3 image vers un fichier absent', h => h.replace('assets/icones/v2/ps-integrations/ps-integrations-24.svg', 'assets/icones/v2/ps-integrations/absent.svg'), 'I3'],
  ['J4 icône non décorative', h => h.replace(/(data-nexus-icone="ps-personnalisation"[^>]*?)alt="" aria-hidden="true"/, '$1alt="x"'), 'I4'],
  ['J5 aria-label retiré', h => h.replace(' aria-label="Retirer la correspondance', ' data-x="Retirer la correspondance'), 'I5'],
  ['J6 icône de la tête retirée', h => h.replace(/<span class="psec-icon" aria-hidden="true"><img data-nexus-icone="ps-integrations"[^>]*><\/span>/, ''), 'I6'],
  ['J7 dossier provisoire recréé', h => h, 'I7', { kitPresent: true }],
];
mutants.forEach(([nom, f, attendu, ctx]) => {
  const h = f(page);
  const c = Object.assign({}, ctx);
  let r;
  if (c.reg) { // le registre sans l'identifiant : on évalue la règle I1 sur une copie
    const copie = lire('nexus-icones.js').replace("'ps-integrations':         {", "'ps-integrations-x':       {");
    const sb = { window: undefined, document: undefined }; sb.globalThis = sb; vm.createContext(sb); vm.runInContext(copie, sb);
    r = IDS.filter(id => !sb.NexusIcones.MODULES[id]).map(id => 'I1 identifiant non résolu : ' + id);
  } else r = mesurer(h, c);
  const diff = c.reg || c.existe || c.kitPresent || h !== page;
  verif('mutant ' + nom + ' fait échouer ' + attendu, diff && r.some(x => x.startsWith(attendu)), diff ? 'non détecté' : 'ancre absente du source');
});
console.log(rouge ? '\n' + rouge + ' rouge(s)' : '\ntout vert');
process.exit(rouge ? 1 : 0);
