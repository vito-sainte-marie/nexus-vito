// Cockpit, lot 4b-sexies (request-28) : deux régressions de la vue mobile relevées par Guardian après 4b-quinquies.
// Limite assumée : aucun navigateur ici. Aucun temps, aucun px, aucun CLS n'est mesuré. Les hauteurs ci-dessous sont CALCULÉES d'après la feuille de style ;
// la largeur d'un caractère (7,2 px en 13 px gras) est une ESTIMATION, pas une mesure.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), os = require('os');
const lire = (f, d) => fs.readFileSync(path.join(d || __dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }

const phraseFinale = (u, a, o) => { const t = u + a + o; if (!t) return 'Vos priorités opérationnelles'; const p = []; if (u) p.push(u + ' urgence' + (u > 1 ? 's' : '')); if (a) p.push(a + ' intervention' + (a > 1 ? 's' : '')); if (o) p.push(o + ' action' + (o > 1 ? 's' : '') + ' à organiser'); return 'Vos priorités opérationnelles : ' + t + ' (' + p.join(', ') + ')'; };
const phraseEnCours = (t) => (t ? 'Vos priorités opérationnelles : en cours, ' + t + ' pour l\'instant (stock en lecture)' : 'Vos priorités opérationnelles : stock en cours de lecture');
const CAR = 7.2; // px par caractère, 13 px gras : estimation
const lignes = (txt, largeur) => Math.max(1, Math.ceil(txt.length * CAR / largeur));
// Vue mobile : la colonne est limitée à 430 px (.phone), moins 2 px de bordure et 2 × 20 px de marge intérieure.
const colonne = (vw) => Math.min(vw, 430) - 2 - 40;
const PALIERS = [390, 768, 1024, 1280];

async function epreuves(dir) {
  const CK = lire('NEXUS-Cockpit-v2.html', dir);
  const css = CK.slice(CK.indexOf('<style>'), CK.indexOf('</style>'));

  // A. cause 1 : la hauteur fixe de deux lignes du titre n'existe plus ; la vue bureau garde sa ligne unique
  ok(!/\.synthese-titre\{[^}]*height:\s*34px/.test(css) && !/body:not\(\.nexus-desktop\) \.synthese-titre\{[^}]*(height|line-clamp)/.test(css), 'le titre de la synthèse n\'a plus de hauteur fixe de deux lignes (hauteur naturelle : une ligne quand le texte tient sur une ligne)');
  ok(/body\.nexus-desktop \.synthese-titre\{white-space:nowrap; overflow:hidden; text-overflow:ellipsis;\}/.test(css) && /\.synthese-meta\{white-space:normal; overflow:visible; text-overflow:clip;\}/.test(css), 'vue bureau : le titre reste sur une ligne ; la ligne d\'actualité passe à la ligne (aucune troncature d\'information métier, recette V3 du 15/12)');

  // B. cause 2 : les places « Lecture du stock en cours » ne servent QUE pendant la lecture (jamais de case fantôme dans l'état final)
  const aj = /let attente = [^\n]*\n[\s\S]*?const largeurEcran = [^\n]*\n\s*const colonnes = [^\n]*\n\s*if \([^\n]*\) attente = [^\n]*\n/.exec(CK);
  ok(!!aj, 'le calcul des places attendues est présent');
  const plan = (largeur, enCours, repere, nUrg) => { const c = vm.createContext({ window: { innerWidth: largeur }, STOCK_EN_COURS: enCours, repere, nUrg }); vm.runInContext('let ' + aj[0].replace(/^\s*let /, '').replace(/\/\/[^\n]*/g, ''), c); return vm.runInContext('attente', c); };
  let fantomes = 0; for (const w of [390, 768, 1024, 1280]) for (let u = 0; u <= 12; u++) for (const r of [0, 3, 5, 9]) fantomes += plan(w, false, r, u);
  ok(fantomes === 0, 'état final (stock lu) : zéro case d\'attente, à 390, 768, 1024 et 1280 px, quel que soit le repère');
  ok(plan(390, true, 5, 2) + 2 === 6 && plan(1280, true, 5, 2) === 3, 'pendant la lecture : complété à la rangée entière sous 1100 px, jamais au-delà (inchangé)');

  // C. calcul par palier : bas des tuiles, avant (4b-quinquies) et après (4b-sexies), d'après la feuille de style
  //    haut de page = en-tête + synthèse + (urgences) + tuiles ; seule la synthèse (titre) change : 34 px fixes avant, lignes naturelles après.
  console.log('\n  Hauteur du titre de synthèse (calcul, estimation de 7,2 px par caractère)');
  console.log('  palier | colonne | cas                                   | avant | après | gain');
  const cas = [['court (3 interventions)', phraseFinale(0, 3, 0)], ['moyen (2 urgences, 3 interventions)', phraseFinale(2, 3, 0)], ['long (3 urgences, 4 interv., 2 actions)', phraseFinale(3, 4, 2)]];
  let gainMax = 0, pire = 0;
  for (const vw of PALIERS) for (const [nom, txt] of cas) {
    const avant = 34, apres = 17 * lignes(txt, colonne(vw)); gainMax = Math.max(gainMax, avant - apres); pire = Math.max(pire, apres - avant);
    console.log('  ' + String(vw).padEnd(6) + ' | ' + String(colonne(vw)).padEnd(7) + ' | ' + nom.padEnd(37) + ' | ' + String(avant).padEnd(5) + ' | ' + String(apres).padEnd(5) + ' | ' + (avant - apres));
  }
  ok(pire <= 0, 'à aucun palier la hauteur du titre n\'est supérieure à l\'ancienne réserve de deux lignes (jamais plus coûteuse que la ligne qu\'elle protège)');
  ok(gainMax === 17, 'quand le texte final tient sur une ligne, la ligne réservée en trop (17 px) est rendue');
  // « en cours » contre final : même nombre de lignes (estimé) pour la quasi-totalité des cas
  for (const vw of [390, 1280]) { let diff = 0, tot = 0; for (let u = 0; u <= 5; u++) for (let a = 0; a <= 7; a++) for (let o = 0; o <= 7; o++) { tot++; if (lignes(phraseFinale(u, a, o), colonne(vw)) !== lignes(phraseEnCours(u + a + o), colonne(vw))) diff++; }
    console.log('  palier ' + vw + ' : « en cours » et total final de hauteurs différentes (estimé) : ' + diff + ' cas sur ' + tot);
    ok(diff / tot < 0.05, 'palier ' + vw + ' : le texte « en cours » a la même hauteur que le final pour plus de 95 % des combinaisons (estimé)'); }

  // D. garde-fous : en-tête de hauteur finale dès le premier rendu, tuiles sans hauteur imposée au-dessus de leur contenu
  ok(/#nexus-header\.cockpit-bandeau\{[^}]*min-height:176px;/.test(css) && /#nexus-header\.cockpit-bandeau \.cockpit-id\{[^}]*min-height:44px;\}/.test(css) && /#nexus-header\.cockpit-bandeau \.logo-frame\{width:44px; height:44px;/.test(css), 'l\'en-tête garde sa hauteur dès le premier rendu (min-height 176 px, ligne d\'identité 44 px, logo 44 px : squelette et rendu final partagent les mêmes règles)');
  ok(!/\.groupes-wrap\{[^}]*min-height/.test(css) && /\.groupe-tuile\{[^}]*min-height:76px;/.test(css), 'les tuiles gardent leur min-height de 76 px et leur conteneur n\'impose aucune hauteur au-dessus de son contenu');
  ok(/\.urg-reserve\{display:none;\}/.test(css) && /const reserve = document\.getElementById\('urgencesReserve'\); if \(reserve\) reserve\.hidden = true;/.test(CK), 'la réserve des urgences reste retirée dès le premier rendu des urgences');
  // 4b-quinquies conservé : CLS 0 en vue bureau (classe posée avant le premier rendu)
  ok(/<script>try\{var d=document\.documentElement;if\(localStorage\.getItem\('nexus_vue_bureau'\)==='on'\)/.test(CK) && CK.indexOf("nexus_vue_bureau") < CK.indexOf('<style>') && /<body>\n<script>[^\n]*classList\.add\('nexus-desktop'\)/.test(CK), 'vue bureau : classe posée avant le premier rendu (script d\'en-tête et début de corps conservés)');
  ok(/window\.NEXUS_EMPLOYE_PAGE = AUTH_COCKPIT;/.test(CK), '27 requêtes en mobile conservées : la fiche employé reste partagée (aucune lecture ajoutée)');
  ok(!/#[0-9a-fA-F]{3,8}\b/.test(css.slice(css.indexOf('Lot 4b-sexies'), css.indexOf('Lot 4b-sexies') + 600)), 'aucune couleur en dur dans le code ajouté');
  ok(/var T = \{ APPEAR: 300, MIN: 320, LONG: 5000 \};/.test(lire('nexus-skeleton.js', dir)), 'T.LONG (5000 ms) n\'est pas touché');
}

(async () => {
  await epreuves(__dirname);
  const MUT = [
    ['titre à deux lignes réservées partout', 'NEXUS-Cockpit-v2.html', '  body.nexus-desktop .synthese-titre{', '  body:not(.nexus-desktop) .synthese-titre{height:34px; display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; overflow:hidden;}\n  body.nexus-desktop .synthese-titre{'],
    ['réserve du titre plus haute que le texte final', 'NEXUS-Cockpit-v2.html', '  .synthese-titre{margin:0;', '  .synthese-titre{min-height:34px; margin:0;'],
    ['case fantôme dans l\'état final', 'NEXUS-Cockpit-v2.html', 'if (STOCK_EN_COURS && colonnes && nUrg + attente > 0)', 'if (colonnes && nUrg + attente > 0)'],
    ['en-tête qui change de hauteur au premier rendu', 'NEXUS-Cockpit-v2.html', 'margin-top:12px; min-height:44px;}', 'margin-top:12px;}'],
    ['groupes-wrap au-dessus de sa hauteur finale', 'NEXUS-Cockpit-v2.html', '.groupes-wrap{container-type:inline-size;', '.groupes-wrap{min-height:224px; container-type:inline-size;'],
    ['classe bureau retirée du premier rendu', 'NEXUS-Cockpit-v2.html', "localStorage.getItem('nexus_vue_bureau')==='on'", 'false'],
    ['un #hex se glisse', 'NEXUS-Cockpit-v2.html', '/* Lot 4b-sexies : le titre', '/* Lot 4b-sexies #ff0000 : le titre'],
  ];
  let tue = 0;
  for (const m of MUT) {
    const src = lire(m[1]); if (!src.includes(m[2])) throw new Error('motif absent : ' + m[0]);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mut4bs-'));
    for (const f of ['NEXUS-Cockpit-v2.html', 'nexus-skeleton.js']) fs.writeFileSync(path.join(tmp, f), f === m[1] ? src.replace(m[2], m[3]) : lire(f));
    let rouge = false; const log = console.log, err = console.error; console.log = () => {}; console.error = () => {}; const code = process.exitCode;
    try { await epreuves(tmp); } catch (e) { rouge = true; } console.log = log; console.error = err; process.exitCode = code;
    fs.rmSync(tmp, { recursive: true, force: true });
    ok(rouge, 'mutant « ' + m[0] + ' » : détecté'); tue++;
  }
  console.log('\n' + n + ' épreuves, ' + tue + ' mutants détectés');
})().catch((e) => { console.error(e); process.exitCode = 1; });
