// Maquette Contrôle catalogue, synthèse (Guardian 7992090585, 23/12/2026) : lecture statique du fichier HTML.
// Ce n'est PAS un rendu : la tenue du premier écran à 390 x 812 est un calcul sur les hauteurs fixées dans la feuille de style.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
let n = 0;
function t(nom, f) { f(); n++; console.log('OK ' + nom); }
function garde(nom, src, regle, litteral, remplacement) {
  t(nom, () => {
    assert.ok(regle(src), 'la garde doit passer sur la source');
    assert.ok(src.indexOf(litteral) >= 0, 'littéral introuvable : ' + litteral);
    assert.ok(!regle(src.replace(litteral, remplacement)), 'la garde doit rougir sur la source mutée');
  });
}
const F = path.join(__dirname, 'docs/conception/maquettes/controle-catalogue-synthese-2026-12-23.html');
const H = fs.readFileSync(F, 'utf8');

function px(src, re) { const m = src.match(re); return m ? Number(m[1]) : NaN; }
// Premier cadre Jour 390 de la synthèse : le premier cadre m390 du fichier.
function premierCadre390(src) {
  const i = src.indexOf('class="cadre th th-jour m390"');
  const j = src.indexOf('<span class="etiq">Jour 390</span>', i);
  return src.slice(i, j);
}
function calculPremierEcran(src) {
  const css = src.slice(0, src.indexOf('</style>'));
  const hPh = px(css, /\.eh \.ph\{display:block;width:100%;height:(\d+)px/);
  const hCorps = px(css, /\.eh \.corps\.fixe\{height:(\d+)px/);
  const hLib = px(css, /\.lib\{[^}]*?[;{]height:(\d+)px/);
  const hLigne = px(css, /\.lg1\{[^}]*?[;{]height:(\d+)px/);
  const hPied = px(css, /\.pied\{height:(\d+)px/);
  const padHaut = px(css, /\.pile1\{padding:(\d+)px/);
  const c = premierCadre390(src);
  const lignes = (c.match(/<a class="lg1"/g) || []).length + (c.match(/<div class="lg1 off"/g) || []).length;
  const groupes = (c.match(/<div class="liste1">/g) || []).length;
  const total = hPh + hCorps + 1 + padHaut + groupes * (hLib + 2) + lignes * hLigne;
  return { hPh, hCorps, hLib, hLigne, hPied, padHaut, lignes, groupes, total, limite: 812 - hPied };
}

t('premier écran 390 : les lignes de synthèse tiennent au-dessus du pied (calcul, pas un rendu)', () => {
  const r = calculPremierEcran(H);
  assert.ok([r.hPh, r.hCorps, r.hLib, r.hLigne, r.hPied, r.padHaut].every(Number.isFinite), JSON.stringify(r));
  assert.ok(r.lignes >= 7, 'au moins sept lignes, trouvé ' + r.lignes);
  assert.ok(r.groupes === 3, 'trois groupes');
  assert.ok(r.hLigne === 48, 'ligne de 48 px');
  assert.ok(r.total <= r.limite, 'total ' + r.total + ' > ' + r.limite);
  console.log('  total ' + r.total + ' px, pied à ' + r.limite + ' px, ' + r.lignes + ' lignes');
});
t('libellés de la synthèse : renommés, sans question en capitales', () => {
  ['Rangés dans deux rayons différents', 'Doublons probables', 'Libellés à corriger', 'Stock négatif', 'En stock sans vente', 'Fiches inactives'].forEach(l => assert.ok(H.includes('<span class="lb">' + l + '</span>'), l));
  assert.ok(!/Qu’est-ce qui se contredit|double ou partagé/.test(H));
  const css = H.slice(0, H.indexOf('</style>')).replace(/\.cadre \.etiq\{[^}]*\}/, '');
  assert.ok(!/text-transform:uppercase/.test(css));
});
t('aucune pastille « Mesuré », « Calculé le » absent, date d’analyse dans l’en-tête', () => {
  const corps = H.slice(H.indexOf('</style>'));
  assert.ok(!/class="qual">Mesuré|Calculé le|calculé le/.test(corps));
  assert.ok(/Station A · analysé le 23\/12/.test(H));
});
t('fichier autonome : aucune image ni ressource externe, bandeau embarqué', () => {
  assert.ok(!/<img\b|src=|<link\b|@import|url\((?!data:)/.test(H), 'ressource externe');
  assert.ok((H.match(/--ban:url\(data:image\/webp;base64,/g) || []).length === 2, 'bandeaux Jour et Nuit embarqués');
  assert.ok(!/<script/.test(H));
});
t('thèmes : Jour et Nuit à 320, 390 et 1280, états présents', () => {
  ['Jour 320', 'Nuit 320', 'Jour 390', 'Nuit 390', 'Jour 1280', 'Nuit 1280'].forEach(e => assert.ok(H.includes('<span class="etiq">' + e + '</span>'), e));
  ['Chargement', 'Aucun import à analyser', 'Section vide', 'Non disponible', 'Erreur d’analyse', 'Import ancien', 'Un seul rayon', 'Très long libellé', '0 résultat de filtre'].forEach(e => assert.ok(H.includes(e), e));
});
t('règles de vocabulaire : ni tiret cadratin, ni emoji, ni « corrigé » ni « supprimer » en consigne', () => {
  assert.ok(!/—/.test(H));
  assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(H));
  assert.ok(!/Candidates? à supprimer/.test(H));
  assert.ok(H.includes('Candidates à désactiver dans Decenium. Vérifier saisonnier ou en commande avant.'));
});
t('aucune couleur en dur hors des deux blocs de thème', () => {
  const css = H.slice(H.indexOf('<style>'), H.indexOf('</style>'));
  const sansThemes = css.replace(/\.th-nuit\{[^}]*\}/, '').replace(/\.th-jour\{--t-bg[^}]*\}/, '');
  const trouve = (sansThemes.match(/#[0-9A-Fa-f]{6}\b/g) || []).filter(c => !/^(#E8ECF0|#0F172A|#475569|#B45309|#047857|#D5DCE3|#EEF2F5|#334155|#FFFFFF|#fff)$/i.test(c));
  assert.deepStrictEqual(trouve, []);
});

// Mutants : chacun doit faire rougir la garde correspondante.
garde('mutant : ligne de 60 px fait déborder le premier écran', H, c => calculPremierEcran(c).total <= calculPremierEcran(c).limite, '.lg1{display:flex;align-items:center;gap:12px;height:48px', '.lg1{display:flex;align-items:center;gap:12px;height:60px');
garde('mutant : un quatrième groupe de titres fait déborder', H, c => calculPremierEcran(c).total <= calculPremierEcran(c).limite, '.lib{display:flex;justify-content:space-between;align-items:center;height:32px', '.lib{display:flex;justify-content:space-between;align-items:center;height:52px');
garde('mutant : image externe', H, c => !/<img\b|src=/.test(c), '<header class="eh">', '<header class="eh"><img src="x.webp">');
garde('mutant : badge « Mesuré » réintroduit', H, c => !/class="qual">Mesuré/.test(c), '<div class="titre">Contrôle catalogue</div>', '<div class="titre">Contrôle catalogue</div><span class="qual">Mesuré</span>');
garde('mutant : ancien libellé', H, c => !/Qu’est-ce qui est en double/.test(c), '<span class="lb">Doublons probables</span>', '<span class="lb">Qu’est-ce qui est en double ou partagé ?</span>');
garde('mutant : texte en capitales', H, c => !/text-transform:uppercase/.test(c.slice(0, c.indexOf('</style>')).replace(/\.cadre \.etiq\{[^}]*\}/, '')), '.lib{display:flex', '.lib{text-transform:uppercase;display:flex');
console.log(n + ' épreuves OK');
