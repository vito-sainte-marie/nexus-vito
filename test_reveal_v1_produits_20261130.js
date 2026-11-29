// Reveal V1 (Produits) : la page n'attend plus ce qui ne sert pas l'accueil, et ne change aucune valeur.
// A : la période précédente part dans le même lancement parallèle, même cache, aucune requête de plus.
// B : comptages, promotions et photos sortent des attentes de l'accueil ; une vue qui en dépend montre SA propre attente.
// C : marqueurs de chiffres déjà formatés au premier rendu, feuilles et script chargés dans le bon ordre.
const assert = require('assert'), fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, 'test_scanner_tarifaire_presentation_20261116.js'), 'utf8').split('(async () => {')[0];
const { executer, jeu } = new Function('require', '__dirname', src + '; return { executer, jeu };')(require, __dirname);
const html = fs.readFileSync(path.join(__dirname, 'NEXUS-Produits-v1.html'), 'utf8');

(async () => {
  // ---- A : une seule lecture de la période précédente, lancée avec les autres
  const iA = html.indexOf('const precAnticipee');
  assert.ok(iA > 0, 'la période précédente est anticipée');
  const blocA = html.slice(iA, iA + 700);
  assert.ok(/Promise\.all\(\[\s*Promise\.all\(aCharger\.map\(lirePeriode\)\)\s*,\s*precAnticipee \? lirePeriode\(precAnticipee\)/.test(blocA), 'même Promise.all que les périodes affichées');
  assert.strictEqual((html.match(/function lirePeriode\(/g) || []).length, 1, 'un seul lecteur de période');
  console.log('OK  A : période précédente lancée dans le même Promise.all');

  // ---- exécution réelle : aucune lecture en double, valeurs d'accueil identiques à leur format
  const r = await executer(html, jeu('nexus-station-test'));
  const vus = {};
  for (const q of r.requetes) {
    const k = q.t + '|' + JSON.stringify(q.filtres);
    vus[k] = (vus[k] || 0) + 1;
  }
  const doubles = Object.entries(vus).filter(([k, n]) => n > 1 && /^(products|produits)/.test(k));
  assert.deepStrictEqual(doubles, [], 'aucune période lue deux fois : ' + JSON.stringify(doubles).slice(0, 300));
  console.log('OK  A : aucune lecture de produits en double (' + r.requetes.length + ' requêtes)');

  // ---- B : les annexes ne bloquent plus l'accueil, les vues dépendantes ont leur attente
  const iAw = html.indexOf('ANNEXES_PRET = Promise.all([');
  assert.ok(iAw > 0);
  const charge = html.slice(html.lastIndexOf('SK_CHARGE', iAw), iAw + 600);
  assert.ok(!/await\s+(lireComptagesInventaire|lirePromotionsCampagne|chargerPhotosProduits)/.test(charge), 'plus d\'await sur les annexes dans le chargement');
  assert.ok(/ANNEXES_OK = false;\s*ANNEXES_PRET/.test(html), 'ANNEXES_OK retombe à false avant chaque lancement');
  assert.ok(/\.map\(q => q\.catch\(\(\) => \{\}\)\)\)\.then\(\(\) => \{ ANNEXES_OK = true; \}\)/.test(html), 'un refus de lecture laisse la valeur vide d\'avant et libère quand même l\'attente');
  const ov = html.slice(html.indexOf("if ((cle === 'promo' || cle === 'stocks') && !ANNEXES_OK)"));
  const bloc4 = ov.slice(0, ov.indexOf('return;') + 7);
  assert.ok(/data-state="wait"/.test(bloc4) && /aria-busy="true"/.test(bloc4) && /Chargement des données/.test(bloc4), 'cas 4 : attente propre à la vue');
  assert.ok(!/afficherSyntheseAccueil|syntheseAccueil/.test(bloc4), 'cas 4 : jamais l\'accueil pendant l\'attente');
  assert.ok(/ANNEXES_PRET\.then\(\(\) => \{ if \(document\.getElementById\('vueCorps'\) === corps\) ouvrirVue\(cle\)/.test(bloc4), 'cas 4 : la vue se redessine à l\'arrivée, seulement si elle est toujours ouverte');
  assert.ok(/return;/.test(bloc4), 'cas 4 : aucun rendu avec des valeurs vides ou par défaut');
  const bp = html.slice(html.indexOf('function badgePromotion'), html.indexOf('function badgePromotion') + 700);
  assert.ok(/!ANNEXES_OK/.test(bp) && /badgePromoAttente/.test(bp), 'le badge promotion attend sans rien afficher de faux');
  const rp = html.slice(html.indexOf('function renderPhotoCard'), html.indexOf('function renderPhotoCard') + 700);
  assert.ok(/!ANNEXES_OK/.test(rp) && /Chargement de la photo/.test(rp), 'la photo attend avec son message');
  console.log('OK  B : annexes hors de l\'attente, vues dépendantes avec attente propre (cas 4)');

  // ---- C : ordre des feuilles et du script, marqueurs déjà formatés
  const iMv = html.indexOf('nexus-mouvement.css?v=20261130-0300'), iSk = html.indexOf('nexus-skeleton.css?v=20261130-0300');
  const iSj = html.indexOf('nexus-skeleton.js?v=20261130-0300'), iRj = html.indexOf('nexus-reveal.js?v=20261130-0300');
  assert.ok(iMv > 0 && iSk > iMv, 'mouvement.css avant skeleton.css');
  assert.ok(iSj > 0 && iRj > iSj, 'reveal.js après skeleton.js');
  const Z = html.slice(html.indexOf('function afficherSyntheseAccueil'));
  const mEur = Z.slice(Z.indexOf('mEur'), Z.indexOf('mEur') + 400);
  assert.ok(/data-count="[^"]*"\s+data-dec="2"/.test(mEur) || /data-dec="2"/.test(mEur), 'les montants portent deux décimales');
  assert.ok(/fmtEur|toLocaleString|format/.test(mEur), 'le marqueur porte le chiffre déjà formaté au premier rendu');
  assert.ok(/class="sc-ind[^"]*"[^>]*data-ind|data-ind[^>]*class="sc-ind/.test(Z), 'les indicateurs groupent leur chiffre et leurs barres');
  assert.ok(!/data-count[^>]*>Références vendues/.test(Z), 'Références vendues reste hors marquage');
  console.log('OK  C : ordre des feuilles et du script, marqueurs formatés');

  console.log('Reveal V1 Produits : vérifications passées');
})().catch(e => { console.error('AssertionError: ' + (e && e.stack || e)); process.exit(1); });

/* Polices : hors du chemin critique (media=print puis bascule au chargement), repli noscript, display=swap conservé. */
{
  const h = require('fs').readFileSync(require('path').join(__dirname, 'NEXUS-Produits-v1.html'), 'utf8');
  const tete = h.slice(0, h.indexOf('<style>'));
  const assert2 = require('assert');
  assert2(/fonts\.googleapis\.com\/css2[^"]*display=swap"\s+rel="stylesheet"\s+media="print"\s+onload="this\.media='all'"/.test(tete), 'polices non bloquantes');
  assert2(/<noscript><link href="https:\/\/fonts\.googleapis\.com\/css2[^"]*display=swap" rel="stylesheet"><\/noscript>/.test(tete), 'repli noscript');
  console.log('OK polices hors chemin critique');
}
