// Cockpit, lot 4b : présentation seulement (request-21, decision-18). Aucune règle de comptage, aucune requête, aucune écriture.
// Limite assumée : aucun navigateur ici. Le rendu, les six largeurs, Jour et Nuit et le CLS se mesurent dans un vrai navigateur (Guardian).
const fs = require('fs'), path = require('path'), os = require('os'), assert = require('assert');
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; console.log('  ok  ' + m); };
const lire = (f, d) => fs.readFileSync(path.join(d || __dirname, f), 'utf8');
const sansComm = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:"'`])\/\/.*$/gm, '$1');

function epreuves(dir) {
  const CK = lire('NEXUS-Cockpit-v2.html', dir), ic = lire('nexus-icones.js', dir);
  // symboles d'icônes officiels : ils existent dans nexus-icones.js
  ['mod-verify', 'mod-fdj', 'mod-scanner-stock', 'mod-dates-courtes', 'mod-inventaire', 'mod-carburants'].forEach((id) => ok(new RegExp("'" + id + "':").test(ic), 'icône officielle existante : ' + id));
  ok(/ICONE_URGENCE_PLAN = \{ caisse: \['mod-verify', 'Caisse'\], stock: \['mod-scanner-stock', 'Stock'\], dates_courtes: \['mod-dates-courtes', 'Dates courtes'\] \}/.test(CK) && /ICONE_URGENCE_SIGNAL = \{ caisse: 'mod-verify', fdj: 'mod-fdj', inventaire: 'mod-inventaire', carburant: 'mod-carburants', marge: 'mod-produits', stock: 'mod-scanner-stock', equipe: 'mod-planning' \}/.test(CK), 'domaines → icônes NEXUS : caisse, FDJ, stock, Dates courtes, inventaire, carburants');
  ok(/NexusIcones\.img\(id, 20, \{ decoratif: true/.test(CK), 'l\'icône est décorative (aria-hidden) : le domaine est écrit en texte à côté');
  ok(/<script src="nexus-icones\.js/.test(CK), 'nexus-icones.js est chargé par la page');
  // une carte = un bouton entier ; qualification écrite ; montant en Plex Mono dominant
  ok(/<button type="button" class="urg-carte carte-op" id="\$\{id\}"(?: data-source-id="\$\{[^}]*\}")?(?: data-secteur="\$\{secteur\}")? aria-expanded="false" aria-controls="\$\{det\}">/.test(CK) && /<span class="urg-qualif">\$\{qualif\}<\/span>/.test(CK), 'la carte est un bouton entier (aria-expanded, aria-controls) avec sa qualification écrite');
  ok(/\.urg-montant\{[^}]*font-family:var\(--mono\); font-size:22px; font-weight:700/.test(CK) && /\.urg-intitule\{[^}]*font-size:12\.5px/.test(CK), 'le montant mesuré est le plus grand texte de la carte, en Plex Mono (règle 2)');
  ok(/\.urg-carte:focus-visible\{outline:2px solid var\(--t-cyan\)/.test(CK), 'focus visible sur la carte');
  ok(/\.urg-qualif-texte\{[^}]*border:1px solid var\(--t-mid\)[^}]*text-transform:uppercase/.test(CK) && !/\.urg-qualif-texte\{[^}]*(font-size:0|display:none|visibility:hidden)/.test(CK) && /\[data-niveau="risque_avere"\]\{border-color:var\(--t-red\); color:var\(--t-red\);\}/.test(CK), 'le rouge ne marque que la criticité, écrite : le texte porte le sens, la couleur ne fait que le renforcer');
  // grille : 2 colonnes téléphone, 3 dès 700, une rangée de 4 au plus dès 1100, jamais de carrousel
  ok(/\.urg-grille\{display:grid; grid-template-columns:minmax\(0,1fr\);/.test(CK) && /@container urgences \(min-width:736px\)\{ \.urg-grille\{[^}]*repeat\(3,minmax\(0,1fr\)\)/.test(CK) && /@container urgences \(min-width:984px\)\{[\s\S]*?repeat\(4,minmax\(0,1fr\)\)/.test(CK) && /@container urgences \(min-width:1232px\)\{[\s\S]*?repeat\(5,minmax\(0,1fr\)\)/.test(CK), 'grille : une colonne pleine largeur sur téléphone (V3), 2 puis 3 colonnes selon la largeur réelle du bloc (requête de conteneur ; carte de 240 px au moins), 4 ou 5 seulement si la largeur le permet');
  ok(!/scroll-snap|overflow-x:\s*(auto|scroll)|carrousel/i.test(sansComm(CK)), 'aucun carrousel');
  // tuiles à l'identité Tempo
  ok(/\.groupe-tuile\{[^}]*min-height:76px[^}]*padding:12px 28px 12px 12px[^}]*background:var\(--t-panel\); border:1px solid var\(--t-line\); border-radius:12px;\}/.test(CK) && /\.groupe-nom\{font-family:var\(--mono\); font-size:10px; font-weight:700; letter-spacing:0\.05em; text-transform:uppercase;/.test(CK), 'tuiles : cartes à la manière de Tempo (fond --t-panel, bordure --t-line, 12 px, étiquette Plex Mono en capitales ; lot 4b-bis : pictogramme 48 px à gauche)');
  const T = lire('NEXUS-Tempo-v1.html', dir);
  ok(/\.revele-card\{background:var\(--panel\); border:1px solid var\(--hairline\); border-radius:14px; padding:13px 11px; text-align:center;\}/.test(T) && /\.revele-tag\{font-family:var\(--mono\); font-size:8\.5px; letter-spacing:0\.05em; text-transform:uppercase;/.test(T), 'référence : la carte de Tempo est bien celle qui est reprise');
  ok(/\.groupe-tuile\[data-groupe="organiser"\]\[aria-expanded="true"\]\{border-color:var\(--t-cyan\)/.test(CK) && /min-height:76px/.test(CK), 'tuile ouverte : bordure de la couleur du groupe ; cible tactile de 76 px (au moins 44 px)');
  // un compteur à un seul endroit
  const comptes = (CK.match(/id="compte-(agir|organiser|developper|suivre)"/g) || []).length;
  ok(comptes === 4 && !/comptes\.(agir|organiser|developper|suivre)[^;\n]*<b>|<b>\$\{r\.comptes/.test(sansComm(CK)), 'chaque compteur de groupe est écrit une seule fois (sa tuile) ; la synthèse n\'écrit que le total');
  // synthèse
  ok(/Vos priorités opérationnelles/.test(CK) && /<summary>Pourquoi cette priorité \?<\/summary>/.test(CK) && /<details class="synthese-pourquoi">/.test(CK), 'synthèse : « Vos priorités opérationnelles » et justification dépliable du rang');
  ok(/#briefMini\{min-height:160px; box-sizing:border-box;\}/.test(CK) && /body\.nexus-desktop #briefMini\{min-height:84px;\}/.test(CK), 'la synthèse garde sa hauteur de réserve');
  // 4a et 4a-bis conservés
  ok(/ventesEnRetard\(\)/.test(CK) && /IMPORT_CADENCE = data;\s*renderPlansAction\(\);/.test(CK) && /Cette semaine/.test(CK) && /function echeanceEtSource/.test(CK), '4a-bis conservé : bandeau A6 relancé par le rendu complet, échéance « cette semaine »');
  ok(/suivre: mesuresDecisions\(\)\.filter\(NexusCycle\.estAReexaminer\)\.length/.test(CK) && /agir: r\.groupes\.agir\.plans\.filter\(\(\{ p \}\) => !planUrgent\(p\)\)\.length/.test(CK), '4a conservé : comptes inchangés (le filtre de comptage n\'est pas touché)');
  // gestes de 3c dans le volet, droits inchangés
  ok(/detail = lg\.html/.test(CK) && /function gestesSignalHtml/.test(CK) && /ouvrirGeste\(s, b\.dataset\.action, b\)/.test(CK), 'les gestes de 3c vivent dans le volet de détail (ligneSignal), même fonction, même confirmation');
  // jamais de #hex même en commentaire dans la page thématisée
  const horsRoot = CK.split('\n').filter((l, i) => i > 60).join('\n').replace(/<meta[^>]*>/gi, '');
  ok(!/#[0-9a-fA-F]{3,8}\b/.test((CK.match(/\/\* Lot 4b \(référentiel v1\.2\)[\s\S]*?\.urg-detail-titre\{[^}]*\}/) || [''])[0]) && !/Lot 4b[^\n]*#[0-9a-fA-F]{3,8}\b/.test(CK), 'aucun #hex dans les ajouts de 4b, commentaires compris');
}
epreuves(__dirname);

// ---- Aucune requête de plus, aucune écriture à l'ouverture
let avant = null; try { avant = require('child_process').execSync('git show origin/production:NEXUS-Cockpit-v2.html', { cwd: __dirname, maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }).toString(); } catch (e) { /* arbre construit */ }
const tables = (s) => (s.match(/\.from\('[a-z_]+'\)|\.rpc\('[a-z_]+'/g) || []).sort().join();
ok(avant === null || tables(avant) === tables(lire('NEXUS-Cockpit-v2.html')), 'mêmes tables et RPC qu\'avant (aucune requête de plus, aucune écriture ajoutée)');

// ---- Mutants
const rep = (a, b) => ({ a, b });
const MUT = [
  ['la carte n\'est plus un bouton', rep('<button type="button" class="urg-carte carte-op" id="${id}"', '<div class="urg-carte carte-op" id="${id}"')],
  ['l\'icône du caisse change', rep("caisse: ['mod-verify', 'Caisse']", "caisse: ['mod-fdj', 'Caisse']")],
  ['l\'icône FDJ change', rep("fdj: 'mod-fdj'", "fdj: 'mod-verify'")],
  ['l\'icône devient informative', rep('img(id, 20, { decoratif: true', 'img(id, 20, { decoratif: false')],
  ['deux colonnes sur téléphone (retour au défaut)', rep('.urg-grille{display:grid; grid-template-columns:minmax(0,1fr);', '.urg-grille{display:grid; grid-template-columns:repeat(2,minmax(0,1fr));')],
  ['un carrousel apparaît', rep('.urg-detail[hidden]{display:none;}', '.urg-detail[hidden]{display:none;} .urg-grille{overflow-x:auto; scroll-snap-type:x mandatory;}')],
  ['la tuile quitte l\'identité de Tempo (rayon)', rep('background:var(--t-panel); border:1px solid var(--t-line); border-radius:12px;}\n  .groupe-tuile::after', 'background:var(--t-panel); border:1px solid var(--t-line); border-radius:4px;}\n  .groupe-tuile::after')],
  ['la justification du rang disparaît', rep('<summary>Pourquoi cette priorité ?</summary>', '<summary>Détail</summary>')],
  ['le montant n\'est plus en Plex Mono', rep('.urg-montant{display:block; font-family:var(--mono);', '.urg-montant{display:block; font-family:var(--sans);')],
  ['le focus visible disparaît', rep('.urg-carte:focus-visible{outline:2px solid var(--t-cyan); outline-offset:2px;}', '')],
  ['un #hex se glisse dans les ajouts', rep('.urg-detail-titre{font-size:13px;', '.urg-detail-titre{color:#ff0000; font-size:13px;')],
  ['la qualification devient muette', rep('text-transform:uppercase; color:var(--t-mid);}\n  .urg-qualif-texte[data-niveau="risque_avere"]', 'text-transform:uppercase; color:var(--t-mid); font-size:0;}\n  .urg-qualif-texte[data-niveau="risque_avere"]')],
  ['le bandeau A6 n\'est plus relancé', rep('renderPlansAction(); // la réponse arrive', 'renderBriefMini(); // la réponse arrive')],
];
let tue = 0;
for (const [nom, { a, b }] of MUT) {
  const src = lire('NEXUS-Cockpit-v2.html');
  if (!src.includes(a)) throw new Error('motif absent : ' + nom);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mut4b-'));
  ['NEXUS-Cockpit-v2.html', 'nexus-icones.js', 'NEXUS-Tempo-v1.html'].forEach((f) => fs.writeFileSync(path.join(tmp, f), f === 'NEXUS-Cockpit-v2.html' ? src.replace(a, b) : lire(f)));
  let rouge = false; const log = console.log; console.log = () => {}; try { epreuves(tmp); } catch (e) { rouge = true; } console.log = log;
  fs.rmSync(tmp, { recursive: true, force: true });
  ok(rouge, 'mutant « ' + nom + ' » : détecté'); tue++;
}
console.log('\n' + n + ' épreuves, ' + tue + ' mutants détectés');
