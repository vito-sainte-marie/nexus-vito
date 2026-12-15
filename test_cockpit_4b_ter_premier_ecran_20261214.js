// Cockpit, lot 4b-ter (request-24) : premier écran à 1280 x 800 (synthèse resserrée) et pictogrammes illustrés pour Agir et Organiser.
// Aucun contenu, compte ni règle modifié. Limite assumée : aucun navigateur ici ; aucun pixel n'est mesuré (les hauteurs du PR sont calculées d'après la feuille de style).
const fs = require('fs'), path = require('path'), os = require('os'), assert = require('assert');
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; console.log('  ok  ' + m); };
const lire = (f, d) => fs.readFileSync(path.join(d || __dirname, f), 'utf8');
const regle = (CK, sel) => { const i = CK.indexOf('  ' + sel + '{'); return i < 0 ? '' : CK.slice(i, CK.indexOf('}', i) + 1); };

function epreuves(dir) {
  const CK = lire('NEXUS-Cockpit-v2.html', dir), ic = lire('nexus-icones.js', dir);
  // titre : minuscules, une ligne (au bureau)
  const t = regle(CK, '.synthese-titre');
  ok(/text-transform:none/.test(t) && !/text-transform:uppercase/.test(t) && /letter-spacing:0;/.test(t) && /line-height:17px/.test(t), 'titre de synthèse : casse normale, sans espacement de capitales, 17 px de ligne');
  ok(/body\.nexus-desktop \.synthese-titre\{white-space:nowrap; overflow:hidden; text-overflow:ellipsis;\}/.test(CK) && /\.synthese-meta\{white-space:normal; overflow:visible; text-overflow:clip;\}/.test(CK) && /<h2 class="synthese-titre" title=/.test(CK), 'au bureau, le titre tient sur une ligne (texte complet en infobulle) ; la fraîcheur des données passe à la ligne : aucune troncature');
  // lien « Pourquoi… » dans la ligne de la première action, sans encadré
  ok(/const pourquoi = `<details class="synthese-pourquoi"><summary>/.test(CK) && /<div class="ap-pied">[\s\S]*?\$\{pourquoi\}\s*<\/div>\s*<\/article>/.test(CK), 'la justification est dans le pied de la carte de la première action (V3)');
  const p = regle(CK, '.synthese-pourquoi');
  ok(/border:0/.test(p) && /background:none/.test(p) && !/border:1px/.test(p) && !/border-radius/.test(p), 'la justification n\'est plus dans un encadré');
  const sm = regle(CK, '.synthese-pourquoi summary');
  ok(/padding:10px 0; margin:-10px 0/.test(sm) && /min-height:24px/.test(sm) && /text-decoration:underline/.test(sm), 'lien souligné, zone tactile de 44 px (24 + 2 x 10) sans ajouter de hauteur à la ligne');
  ok(/\.synthese-pourquoi\[open\]\{flex:1 1 100%;\}/.test(CK), 'dépliée, la justification passe sous la ligne (à la demande seulement)');
  // hauteurs de réserve
  ok(/#briefMini\{min-height:160px;/.test(CK) && /body\.nexus-desktop #briefMini\{min-height:84px;\}/.test(CK), 'réserve de la synthèse : 160 px (mobile), 84 px (bureau)');
  ok(/body\.nexus-desktop \.ck-sq-phrase\{height:1\.5em;\}/.test(CK) && /body\.nexus-desktop \.ck-sq-meta\{height:1\.2em;\}/.test(CK), 'le squelette suit la synthèse resserrée (bureau)');
  ok(/#briefMini \.brief-date\{margin-bottom:6px;\}/.test(CK), 'date : 6 px sous elle au lieu de 16');
  // cartes inchangées (mesurées conformes)
  ok(/grid-auto-rows:auto; align-items:stretch; gap:8px/.test(CK) && !/grid-auto-rows:\d+px/.test(CK) && !/px\(1, 150\)|px\(3, 136\)|, 136\)/.test(CK) && /px\(1\)/.test(CK) && /px\(3\)/.test(CK) && /px\(Math\.min\(n, 4\)\)/.test(CK) && /ch = h && Number\(h\.h\)/.test(CK), 'cartes d\'urgence : lignes automatiques (hauteur naturelle, plus de ligne fixe), réserve tirée de la hauteur de carte MESURÉE au dernier chargement (R4), plus aucune estimation à 150 ou 136 px');
  // pictogrammes
  ok(/var P = \{ agir: \['img', 'mod-missions'\], organiser: \['img', 'mod-planning'\], developper: \['img', 'mod-evolution'\], suivre: \['img', 'mod-radar'\] \}/.test(CK), 'pictogrammes : mod-missions, mod-planning, mod-evolution, mod-radar (modules illustrés, rien de dessiné)');
  ok(!/list-checks|clipboard-list/.test(CK), 'les anciens tracés au trait ne sont plus utilisés');
  ok(/'mod-missions':/.test(ic) && /'mod-planning':/.test(ic), 'les deux modules existent dans nexus-icones.js');
  ok(!/#[0-9a-fA-F]{3,8}\b/.test((CK.match(/Lot 4b-ter[^\n]*\n[\s\S]*?\.synthese-meta\{[^}]*\}/) || [''])[0]), 'aucun #hex dans les ajouts de 4b-ter, commentaires compris');
}
epreuves(__dirname);

const rep = (a, b) => ({ a, b });
const MUT = [
  ['le titre revient en capitales (deux lignes)', rep('letter-spacing:0; text-transform:none; color:var(--t-mid);}', 'letter-spacing:0.1em; text-transform:uppercase; color:var(--t-mid);}')],
  ['le titre n\'est plus sur une ligne au bureau', rep('body.nexus-desktop .synthese-titre{white-space:nowrap;', 'body.nexus-desktop .synthese-meta{white-space:nowrap;')],
  ['la justification est de nouveau encadrée', rep('.synthese-pourquoi{margin:0; padding:0; border:0; background:none;}', '.synthese-pourquoi{margin:8px 0 0; padding:0 12px; border:1px solid var(--t-line); border-radius:12px; background:var(--t-panel);}')],
  ['la justification quitte la ligne de la première action', rep('            ${pourquoi}\n          </div>\n        </article>`', '          </div>\n          ${pourquoi}\n        </article>`')],
  ['la zone tactile du lien tombe à 24 px', rep('padding:10px 0; margin:-10px 0;', 'padding:0; margin:0;')],
  ['ancien pictogramme d\'Agir', rep("agir: ['img', 'mod-missions']", "agir: ['svg', 'list-checks']")],
  ['ancien pictogramme d\'Organiser', rep("organiser: ['img', 'mod-planning']", "organiser: ['svg', 'clipboard-list']")],
  ['réserve de la synthèse figée à l\'ancienne hauteur', rep('body.nexus-desktop #briefMini{min-height:84px;}', 'body.nexus-desktop #briefMini{min-height:150px;}')],
  ['squelette de phrase figé à l\'ancienne hauteur', rep('body.nexus-desktop .ck-sq-phrase{height:1.5em;}', 'body.nexus-desktop .ck-sq-phrase{height:4.5em;}')],
  ['lignes de grille de nouveau fixes (cause du chevauchement)', rep('grid-auto-rows:auto; align-items:stretch; gap:8px', 'grid-auto-rows:150px; gap:8px')],
  ['un #hex se glisse', rep('#briefMini .brief-date{margin-bottom:6px;}', '#briefMini .brief-date{margin-bottom:6px; color:#ff0000;}')],
];
let tue = 0;
for (const [nom, { a, b }] of MUT) {
  const src = lire('NEXUS-Cockpit-v2.html');
  if (!src.includes(a)) throw new Error('motif absent : ' + nom);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mut4bt-'));
  ['NEXUS-Cockpit-v2.html', 'nexus-icones.js'].forEach((f) => fs.writeFileSync(path.join(tmp, f), f === 'NEXUS-Cockpit-v2.html' ? src.replace(a, b) : lire(f)));
  let rouge = false; const log = console.log; console.log = () => {}; try { epreuves(tmp); } catch (e) { rouge = true; } console.log = log;
  fs.rmSync(tmp, { recursive: true, force: true });
  ok(rouge, 'mutant « ' + nom + ' » : détecté'); tue++;
}
console.log('\n' + n + ' épreuves, ' + tue + ' mutants détectés');
