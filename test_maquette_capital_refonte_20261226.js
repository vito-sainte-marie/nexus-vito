// Maquette Capital NEXUS, refonte (Guardian 8101171330 et 8101826506, 26/12/2026) : lecture statique du fichier HTML.
// Ce n'est PAS un rendu : aucune apparence n'est jugée ici, seulement ce qui se calcule sur le texte et la feuille de style.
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
const H = fs.readFileSync(path.join(__dirname, 'docs/conception/maquettes/capital-refonte-2026-12-26.html'), 'utf8');
const nu = s => s.replace(/base64,[A-Za-z0-9+\/=]+/g, '');
const css = s => s.slice(s.indexOf('<style>'), s.indexOf('</style>'));
const corps = s => s.slice(s.indexOf('</style>'));
const num = s => Number(String(s).replace(/[^\d]/g, ''));
function cadre(src, etiq) {
  const j = src.indexOf('<span class="etiq">' + etiq + '</span>');
  assert.ok(j > 0, 'cadre ' + etiq);
  return src.slice(src.lastIndexOf('<div class="cadre th', j), j);
}
function boutons(src, etiq) {
  const c = cadre(src, etiq || 'Jour 390'); const o = [];
  const re = /<button type="button" class="puce[^"]*" aria-pressed="(true|false)"><span class="lb">([^<]*)<\/span><span class="n[^"]*">([^<]*)<\/span><span class="m">([^<]*)<\/span><\/button>/g; let m;
  while ((m = re.exec(c))) o.push({ presse: m[1], libelle: m[2], valeur: m[3], meta: m[4] });
  return o;
}
function lignes(src, etiq) {
  const c = cadre(src, etiq || 'Jour 390'); const o = []; const re = /<div class="ev[^"]*" data-levier="([^"]*)"><span class="h">(\d\d:\d\d)<\/span><span class="f">([^]*?)<\/span><span class="v">([^<]*)<\/span><\/div>/g; let m;
  while ((m = re.exec(c))) o.push({ heure: m[2], levier: m[1], texte: m[3], v: m[4], valeur: num(m[4]) });
  return o;
}
const LEVIERS = ['Renforts', 'Opportunités saisies', 'Baisses traitées', 'Écarts de marge'];
const lev = (src, etiq) => { const o = {}; boutons(src, etiq).forEach(b => { o[b.libelle] = b; }); return o; };
const total = (src, etiq) => num(cadre(src, etiq || 'Jour 390').match(/data-total="(\d+)"/)[1]);
const cumul = (src, etiq) => cadre(src, etiq || 'Jour 390').match(/data-cumul="([\d,]+)"/)[1].split(',').map(Number);

t('fichier autonome : aucune image liée, aucun script, aucune adresse', () => {
  assert.ok(!/<img\b|<script|<link\b|@import|https?:\/\/|src=|xmlns/.test(H));
  assert.ok(!/url\((?!data:image\/webp;base64,)/.test(H), 'url non embarquée');
});
t('bandeau embarqué : quatre images (Jour et Nuit, 800 et 1200), les vraies images de la branche du gérant', () => {
  assert.strictEqual((H.match(/--ban:url\(data:image\/webp;base64,/g) || []).length, 4);
  [['nuit', 800], ['jour', 800], ['nuit', 1200], ['jour', 1200]].forEach(([th, w]) => {
    const f = fs.readFileSync(path.join(__dirname, 'assets/capital/capital-banniere-' + th + '-' + w + '.webp')).toString('base64');
    assert.ok(H.includes('data:image/webp;base64,' + f), th + ' ' + w + ' : image non identique au fichier du dépôt');
  });
});
t('les six fichiers du bandeau existent sous assets/capital', () => {
  ['jour', 'nuit'].forEach(th => [800, 1200, 1600].forEach(w => assert.ok(fs.statSync(path.join(__dirname, 'assets/capital/capital-banniere-' + th + '-' + w + '.webp')).size > 1000, th + w)));
});
t('repli : le cadre « Bandeau absent » n\'a pas d\'image et garde le fond du panneau', () => {
  assert.ok(cadre(H, 'Bandeau absent').includes('class="eh sans-ban"'));
  assert.ok(/\.eh\.sans-ban \.ph\{background-image:none\}/.test(css(H)));
  assert.ok(/\.eh\{position:relative;background:var\(--t-panel\)/.test(css(H)));
});
t('titre : au plus 50 % de la largeur, image calée à droite, ratio 3 pour 1', () => {
  assert.ok(/\.eh \.corps\{[^}]*max-width:50%/.test(css(H)));
  assert.ok(/\.eh \.ph\{[^}]*background-position:100% 50%/.test(css(H)));
  assert.ok(/aspect-ratio:3\/1/.test(css(H)));
});
t('sous 360 px (cadres 320) : le sous-titre quitte le bandeau et passe dessous', () => {
  assert.ok(/\.m320 \.sstitre\.in\{display:none\}/.test(css(H)));
  assert.ok(/\.m320 \.sstitre\.sous\{display:block/.test(css(H)));
  assert.ok(/\.sstitre\.sous\{display:none\}/.test(css(H)), 'masqué par défaut');
  const c = cadre(H, 'Jour 320');
  assert.ok(c.indexOf('class="sstitre sous"') > c.indexOf('</header>'));
  assert.ok(c.indexOf('class="sstitre in"') < c.indexOf('</header>'));
});
t('titre et sous-titre : « Capital NEXUS » sans marque, « Valeur estimée de vos décisions validées »', () => {
  const c = cadre(H, 'Jour 390');
  assert.ok(c.includes('<div class="titre">Capital NEXUS</div>'));
  assert.ok(c.includes('<div class="sstitre in">Valeur estimée de vos décisions validées</div>'));
  assert.ok(!/™/.test(H));
});
t('cadres : Jour et Nuit à 320, 390 et 1280, et huit états', () => {
  ['Jour 320', 'Nuit 320', 'Jour 390', 'Nuit 390', 'Jour 1280', 'Nuit 1280'].forEach(e => assert.ok(H.includes('<span class="etiq">' + e + '</span>'), e));
  ['Chargement', 'Aucune décision', 'Filtre Renforts', 'Levier sans décision', 'Décisions indisponibles', 'Opportunités indisponibles', 'Fuseau introuvable', 'Bandeau absent'].forEach(e => assert.ok(H.includes('<span class="etiq">' + e + '</span>'), e));
});
t('option D : le total est la somme des quatre leviers, aucun montant de levier affiché deux fois', () => {
  ['Jour 390', 'Nuit 390', 'Jour 320', 'Jour 1280'].forEach(e => {
    const l = lev(H, e);
    assert.deepStrictEqual(Object.keys(l), ['Toutes'].concat(LEVIERS), e);
    assert.strictEqual(LEVIERS.reduce((s, k) => s + num(l[k].valeur), 0), total(H, e), e + ' : somme des leviers');
    LEVIERS.forEach(k => assert.strictEqual((cadre(H, e).split(l[k].valeur).length - 1), 1, e + ' ' + k + ' montant affiché une fois'));
  });
  assert.strictEqual(total(H), 12480);
});
t('« Toutes » est le nombre de décisions, jamais un montant : somme des décisions des leviers', () => {
  const l = lev(H);
  assert.strictEqual(Number(l['Toutes'].valeur), LEVIERS.reduce((s, k) => s + Number(l[k].meta.match(/^(\d+)/)[1]), 0));
  assert.strictEqual(l['Toutes'].meta, 'décisions');
  assert.ok(!/€/.test(l['Toutes'].valeur));
});
t('« ce mois-ci » : sous le total, pas additionné, égal aux décisions du mois affichées, tendance recalculée', () => {
  const c = cadre(H, 'Jour 390');
  const mois = num(c.match(/data-mois="(\d+)"/)[1]);
  const reg = lignes(H);
  assert.strictEqual(reg.reduce((s, r) => s + r.valeur, 0), mois, 'les six lignes du registre sont toutes de décembre');
  assert.ok(c.indexOf('data-mois') > c.indexOf('data-total'));
  assert.ok(c.includes('<b data-mois="1640">1 640 €</b> estimés, 6 décisions'));
  const cum = cumul(H); const nov = cum[4] - cum[3];
  assert.strictEqual(cum[5] - cum[4], mois, 'décembre de la courbe = ce mois-ci');
  const pct = ((mois - nov) / nov * 100).toFixed(1).replace('.', ',');
  assert.ok(c.includes('Valeur estimée du mois : +' + pct + ' % par rapport à novembre'), pct);
  assert.ok(c.includes('Ce mois-ci, décembre 2026'));
});
t('courbe : cumul croissant, dernier point = total, un point par mois, en jetons', () => {
  const cum = cumul(H);
  assert.strictEqual(cum.length, 6);
  assert.deepStrictEqual(cum.slice().sort((a, b) => a - b), cum);
  assert.strictEqual(cum[cum.length - 1], total(H));
  assert.ok(/\.courbe polyline\{stroke:var\(--nbe-accent\)/.test(css(H)));
  assert.ok(cadre(H, 'Jour 390').includes('<span>juil.</span><span>déc.</span>'));
  assert.ok(cadre(H, 'Jour 390').includes('role="img" aria-label="Valeur estimée cumulée par mois'));
});
t('opportunités : nombre et potentiel gardés, lien vers Produits, source distincte', () => {
  const c = cadre(H, 'Jour 390');
  assert.ok(c.includes('<div class="gros2" data-nb="14">14</div><p>recommandations en attente, potentiel estimé 9 300 €</p><a class="lien" href="#">Voir dans Produits</a>'));
  assert.ok(/\.opp \.lien\{[^}]*min-height:44px/.test(css(H)));
});
t('leviers : colonnes égales (1fr), Toutes sur toute la largeur sur téléphone, cinq colonnes sur bureau', () => {
  const c = css(H);
  assert.ok(/\.puces\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/.test(c));
  assert.ok(/\.puce\.tout\{grid-column:1 \/ -1\}/.test(c));
  assert.ok(/\.d \.puces\{grid-template-columns:repeat\(5,minmax\(0,1fr\)\)\}/.test(c));
  assert.ok(/\.d \.puce\.tout\{grid-column:auto\}/.test(c));
  assert.ok(!/\.puces\{[^}]*\bauto\b/.test(c) && !/\.d \.puces\{[^}]*\bauto\b/.test(c));
  assert.ok(!/overflow-x:auto|overflow-x:scroll/.test(c));
});
t('leviers : rayon 12 px, hauteur minimale 56 px, texte qui ne déborde pas', () => {
  const c = css(H); const r = c.match(/\.puce\{[^}]*\}/)[0];
  assert.ok(/border-radius:12px/.test(r) && /min-height:56px/.test(r) && /min-width:0/.test(r), r);
  const lb = c.match(/\.puce \.lb\{[^}]*\}/)[0];
  assert.ok(/overflow-wrap:anywhere/.test(lb) && /min-width:0/.test(lb), lb);
  assert.ok(!/\.puce[^{]*\{[^}]*white-space:nowrap/.test(c));
});
t('leviers : bouton à état aria-pressed sur chacun, un seul actif par cadre, style actif teinté et bordé', () => {
  ['Jour 390', 'Nuit 390', 'Jour 320', 'Nuit 320', 'Jour 1280', 'Nuit 1280', 'Filtre Renforts', 'Levier sans décision'].forEach(e => {
    const b = boutons(H, e);
    assert.strictEqual(b.length, 5, e);
    assert.strictEqual(b.filter(x => x.presse === 'true').length, 1, e + ' : un seul actif');
  });
  assert.ok(!/<a class="puce/.test(H));
  assert.ok(/\.puce\[aria-pressed="true"\]\{background:color-mix\(in srgb,var\(--nbe-accent\) 14%,var\(--t-panel\)\);border-color:var\(--nbe-accent\)/.test(css(H)));
});
t('montants en Plex Mono, tabulaires', () => {
  assert.ok(/\.puce \.n\{font:600 20px\/1\.2 var\(--t-mono\);font-variant-numeric:tabular-nums/.test(css(H)));
  assert.ok(/\.fig \.gros\{font:600 32px\/1\.15 var\(--t-mono\);font-variant-numeric:tabular-nums/.test(css(H)));
});
t('baisse : la note dit « montant de la baisse constatée, pas un gain »', () => {
  assert.ok(cadre(H, 'Jour 390').includes('Baisses traitées : montant de la baisse constatée, pas un gain.'));
});
t('filtre : le registre filtré ne garde que le levier choisi', () => {
  const f = lignes(H, 'Filtre Renforts');
  assert.ok(f.length >= 1 && f.every(r => r.levier === 'Renforts'));
  assert.strictEqual(f.length, lignes(H).filter(r => r.levier === 'Renforts').length);
  assert.ok(cadre(H, 'Filtre Renforts').includes('Renforts, du plus récent au plus ancien'));
  assert.strictEqual(boutons(H, 'Filtre Renforts').find(b => b.presse === 'true').libelle, 'Renforts');
});
t('levier sans décision : message exact, zéro cohérent, total recalculé', () => {
  const c = cadre(H, 'Levier sans décision');
  assert.ok(c.includes('Aucune décision Baisses traitées pour l\'instant'));
  const l = lev(H, 'Levier sans décision');
  assert.strictEqual(l['Baisses traitées'].valeur, '0 €');
  assert.strictEqual(l['Baisses traitées'].meta, '0 décision');
  assert.strictEqual(LEVIERS.reduce((s, k) => s + num(l[k].valeur), 0), total(H, 'Levier sans décision'));
});
t('registre : les plus récentes en haut, regroupé par jour de la station, libellés relatifs', () => {
  const c = cadre(H, 'Jour 390');
  assert.ok(c.includes('Du plus récent au plus ancien'));
  const jours = (c.match(/<div class="jr">([^<]*)/g) || []).map(x => x.slice(16));
  assert.deepStrictEqual(jours, ['Aujourd\'hui', 'Hier', 'Jeudi 24 décembre']);
  assert.ok(c.includes('<small>samedi 26 décembre</small>'));
  assert.ok(c.includes('Afficher plus'));
  // dans chaque jour, heures décroissantes
  const par = {}; let cur = null;
  for (const m of c.matchAll(/<div class="jr">([^<]*)|<span class="h">(\d\d:\d\d)<\/span>/g)) { if (m[1]) { cur = m[1]; par[cur] = []; } else par[cur].push(m[2]); }
  Object.values(par).forEach(h => assert.deepStrictEqual(h, h.slice().sort().reverse()));
});
const SANS_PLUS = c => !/\+\s?\d[\d ]* €/.test(nu(corps(c)));
const FORME = c => lignes(c).length === 6 && lignes(c).every(r => r.levier === 'Baisses traitées' ? /^baisse constatée [\d ]+ €$/.test(r.v) : /^[\d ]+ € estimés$/.test(r.v));
t('registre : aucun « + » devant un montant (il se lit comme un gain), nulle part dans la maquette', () => {
  assert.ok(SANS_PLUS(H));
  assert.ok(!/<span class="v">\+/.test(H));
});
t('registre : « 450 € estimés », et « baisse constatée 160 € » pour Baisses traitées', () => {
  assert.ok(FORME(H));
  const r = lignes(H).find(x => x.levier === 'Baisses traitées');
  assert.ok(r && r.v === 'baisse constatée 160 €', r && r.v);
  assert.strictEqual(lignes(H)[0].v, '450 € estimés');
  ['Jour 390', 'Nuit 390', 'Jour 320', 'Nuit 320', 'Jour 1280', 'Nuit 1280'].forEach(e => assert.ok(lignes(H, e).every(x => x.levier === 'Baisses traitées' ? /^baisse constatée/.test(x.v) : /estimés$/.test(x.v)), e));
});
t('registre : aucune étiquette de levier sur la ligne, le titre le dit déjà', () => {
  assert.ok(!/<span class="c">/.test(H));
  assert.ok(!/\.ev \.c\{/.test(css(H)));
  lignes(H).forEach(r => assert.ok(!r.texte.startsWith(r.levier), r.texte));
});
// Mise en page des lignes, calculée sur la feuille de style : nombre de colonnes par largeur de cadre (390 et 320 : celles du téléphone, 1280 : bureau).
function colonnes(tpl) { return tpl.replace(/minmax\([^)]*\)/g, 'x').trim().split(/\s+/).length; }
function colonnesLigne(src, cls) {
  const c = css(src); const base = c.match(/(?:^|\n)\.ev\{grid-template-columns:([^}]*)\}/); const bur = c.match(/\.d \.ev\{grid-template-columns:([^}]*)\}/);
  assert.ok(base && bur, 'règles .ev introuvables');
  return colonnes(cls === 'd' ? bur[1] : base[1]);
}
function colMontant(src, cls) {
  const c = css(src); const base = c.match(/\.ev \.v\{grid-column:([^;]*);text-align:([^;]*);white-space:([^}]*)\}/); const bur = c.match(/\.d \.ev \.v\{grid-column:([^;]*);text-align:([^;]*);white-space:([^}]*)\}/);
  assert.ok(base && bur);
  return cls === 'd' ? bur.slice(1) : base.slice(1);
}
const MEP = c => colonnesLigne(c, 'm390') === 2 && colonnesLigne(c, 'm320') === 2 && colonnesLigne(c, 'd') === 3 && colMontant(c, 'm390').join() === '2,left,normal' && colMontant(c, 'd').join() === 'auto,right,nowrap' && !/\.m320 \.ev/.test(css(c));
t('lignes du registre : dès 390, titre ligne 1 et montant ligne 2 (deux colonnes), comme à 320 ; colonne montant à droite au bureau seulement', () => {
  assert.strictEqual(colonnesLigne(H, 'm390'), 2);
  assert.strictEqual(colonnesLigne(H, 'm320'), 2);
  assert.strictEqual(colonnesLigne(H, 'd'), 3);
  assert.deepStrictEqual(colMontant(H, 'm390'), ['2', 'left', 'normal'], 'montant sous le titre, colonne 2, aligné à gauche');
  assert.deepStrictEqual(colMontant(H, 'd'), ['auto', 'right', 'nowrap']);
  assert.ok(!/\.m320 \.ev/.test(css(H)), 'aucune règle propre à 320 : même mise en page que 390');
  assert.ok(MEP(H));
});
const FIN = c => ['Jour 390', 'Nuit 390', 'Jour 320', 'Nuit 320', 'Jour 1280', 'Nuit 1280', 'Filtre Renforts', 'Levier sans décision', 'Opportunités indisponibles', 'Bandeau absent'].every(e => {
  const m = cadre(c, e).match(/<div class="fin" data-fin="(\d+)"><b>([^<]*)<\/b><span>estimés<\/span><\/div>/);
  return m && Number(m[1]) === total(c, e) && num(m[2]) === total(c, e) && Number(m[1]) === cumul(c, e)[cumul(c, e).length - 1];
});
t('courbe : la dernière valeur cumulée, avec « estimés », est écrite au bout de la ligne et égale au total des leviers du même cadre', () => {
  assert.ok(FIN(H));
  assert.ok(/\.courbe \.fin b\{font:600 13px\/1\.3 var\(--t-mono\)/.test(css(H)), 'Plex Mono');
  assert.ok(/\.courbe \.fin b\{[^}]*color:var\(--t-text\)/.test(css(H)), 'jeton texte');
  const c = cadre(H, 'Jour 390');
  assert.ok(c.indexOf('</svg><div class="fin"') > 0, 'la valeur suit la ligne, dans la même rangée');
  assert.ok(/\.courbe \.trace\{display:flex;align-items:flex-start/.test(css(H)));
});
t('courbe : pas d\'axe des ordonnées, points ronds (le dessin garde ses proportions), un point par mois', () => {
  assert.ok(!/<text|class="yax"|preserveAspectRatio/.test(H));
  assert.strictEqual((cadre(H, 'Jour 390').match(/<circle /g) || []).length, 6);
});
t('messages exacts : source indisponible nomme la source, jamais « aucune » ni « 0 »', () => {
  const d = cadre(H, 'Décisions indisponibles');
  assert.ok(d.includes('<b>Source indisponible :</b> décisions. Rechargez la page. Aucun montant n\'est affiché.'));
  assert.ok(!/data-total|class="puce/.test(d), 'aucun montant quand la source des décisions échoue');
  assert.ok(d.includes('data-nb="14"'), 'les opportunités restent affichées : source distincte');
  const o = cadre(H, 'Opportunités indisponibles');
  assert.ok(o.includes('<b>Source indisponible :</b> opportunités. Rechargez la page.'));
  assert.ok(!/data-nb/.test(o) && !/0 recommandation/.test(o));
  assert.ok(o.includes('data-total="12480"'), 'les décisions restent affichées');
  assert.ok(cadre(H, 'Fuseau introuvable').includes('le fuseau de la station est introuvable'));
  assert.ok(!/data-total/.test(cadre(H, 'Fuseau introuvable')));
  assert.ok(cadre(H, 'Aucune décision').includes('Aucune décision validée pour l\'instant'));
});
t('aide discrète : lecture en estimation, natures différentes, aucun bloc Conseiller', () => {
  assert.ok(H.includes('Chaque montant est une estimation faite au moment où la décision a été validée. Ce n\'est pas un chiffre d\'affaires vérifié après coup.'));
  assert.ok(H.includes('Les quatre leviers ne sont pas de même nature'));
  assert.ok(!/conseiller/i.test(corps(H)));
});
t('vocabulaire : ni gain affirmé, ni cause, ni marque, ni promesse', () => {
  const b = nu(corps(H)).replace(/pas un gain/g, '');
  assert.ok(!/\bgains?\b|gagné|créée|créé\b|générée|rentables?|grâce à|™|coûte moins/i.test(b), (b.match(/\bgains?\b|gagné|créée|générée|rentables?|grâce à/i) || [])[0]);
  assert.ok(!/Registre de la Valeur|Top 3|ROI/.test(b));
});
t('règles de vocabulaire : ni tiret cadratin, ni espace insécable, ni emoji, ni capitales forcées', () => {
  assert.ok(!/—|\u00A0|\u202F/.test(nu(H)));
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{25CF}]/u.test(nu(H)));
  assert.ok(!/text-transform:uppercase/.test(css(H)));
});
t('données fictives : aucun nom réel de station ou d\'employé', () => {
  assert.ok(!/Sainte-Marie|ViTO|Vito|Decenium/i.test(nu(H)));
  assert.ok(nu(H).includes('Station A') && nu(H).includes('Produit exemple 1'));
});
t('aucune couleur en dur hors des deux blocs de thème', () => {
  const sans = nu(css(H)).replace(/\.th-nuit\{[^}]*\}/, '').replace(/\.th-jour\{--t-bg[^}]*\}/, '');
  const trouve = (sans.match(/#[0-9A-Fa-f]{6}\b/g) || []).filter(c => !/^(#E8ECF0|#0F172A|#475569|#B45309|#fff)$/i.test(c));
  assert.deepStrictEqual(trouve, []);
});

// ---- Calcul CSS de la hauteur avant le registre : relu dans la feuille de style, jamais recopié à la main ----
function hauteurAvantRegistre(W, src) {
  const c = css(src || H);
  const g = (re, i) => { const m = c.match(re); assert.ok(m, 'règle introuvable : ' + re); return Number(m[i || 1]); };
  const entete = Math.max(W / 3, g(/\.eh\{[^}]*min-height:(\d+)px/));
  const sous = W < 360 ? g(/\.m320 \.sstitre\.sous\{display:block;padding:(\d+)px 16px 0/) + g(/\.sstitre\{font:500 ([\d.]+)px\/([\d.]+)/) * g(/\.sstitre\{font:500 ([\d.]+)px\/([\d.]+)/, 2) : 0;
  const idj = g(/\.idj\{padding:(\d+)px 16px 0/) + g(/\.idj\{[^}]*font:500 ([\d.]+)px\/([\d.]+)/) * g(/\.idj\{[^}]*font:500 ([\d.]+)px\/([\d.]+)/, 2);
  const padCorps = g(/\.corps-p\{padding:(\d+)px 16px 16px/);
  const gapCorps = g(/\.corps-p\{gap:(\d+)px\}/);
  const fig = g(/\.fig\{min-height:(\d+)px/);
  const rangee = g(/\.puce\{[^}]*min-height:(\d+)px/), gapP = g(/\.puces\{display:grid;[^}]*gap:(\d+)px;padding:(\d+)px 0/), padP = g(/\.puces\{display:grid;[^}]*gap:(\d+)px;padding:(\d+)px 0/, 2);
  const puces = 3 * rangee + 2 * gapP + 2 * padP;
  const gapLev = g(/\.lev\{display:flex;flex-direction:column;gap:(\d+)px\}/);
  const lib = g(/\.lib\{font:600 ([\d.]+)px\/([\d.]+)/) * g(/\.lib\{font:600 ([\d.]+)px\/([\d.]+)/, 2);
  const note = g(/\.lev \.note\{font:500 ([\d.]+)px\/([\d.]+)/) * g(/\.lev \.note\{font:500 ([\d.]+)px\/([\d.]+)/, 2);
  const lev = lib + gapLev + puces + gapLev + note;
  const duo = g(/\.courbe\{min-height:(\d+)px/) + g(/\.duo\{display:flex;flex-direction:column;gap:(\d+)px\}/) + g(/\.opp\{min-height:(\d+)px/);
  return entete + sous + idj + padCorps + fig + lev + duo + 4 * gapCorps;
}
t('hauteur avant le registre (calcul CSS, pas un rendu) : les deux nombres affichés sont ceux du calcul', () => {
  const h390 = Math.ceil(hauteurAvantRegistre(390)), h320 = Math.ceil(hauteurAvantRegistre(320));
    assert.ok(H.includes('le registre commence au plus tôt à ' + h390 + ' px du haut à 390 et à ' + h320 + ' px à 320'), h390 + ' / ' + h320);
  assert.ok(H.includes('calcul sur la feuille de style, pas un rendu'));
  assert.ok(h320 > h390, 'le sous-titre déplacé sous le bandeau coûte de la hauteur à 320');
});

// ---- Survol : valeurs de Pulse relues dans NEXUS-App-v1.html (lignes 570 à 628), jamais recopiées à la main ----
const APP = fs.readFileSync(path.join(__dirname, 'NEXUS-App-v1.html'), 'utf8');
const THEME = fs.readFileSync(path.join(__dirname, 'nexus-theme.js'), 'utf8');
const compact = x => x.replace(/\s+/g, '');
const decls = body => new Set(body.split(';').map(compact).filter(Boolean));
const egal = (a, b) => a.size === b.size && [...a].every(x => b.has(x));
function corpsRegle(src, re) { const m = src.match(re); assert.ok(m, 'règle introuvable : ' + re); return m[1]; }
function retirerMedia(src, requete) {
  const i = src.indexOf('@media ' + requete + '{'); if (i < 0) return src;
  let d = 0, j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (d === 0) return retirerMedia(src.slice(0, i) + src.slice(k + 1), requete); } }
  return src;
}
function pulse() {
  const hover = corpsRegle(APP, /@media \(hover:hover\)\{\s*\.intention-card:hover, \.outil-card:hover, \.outil-quart-card:hover, \.intention-demarrage:hover\{([^}]*)\}/);
  const fond = corpsRegle(APP, /\.intention-card:hover, \.outil-card:hover, \.outil-quart-card:hover\{(background:[^}]*)\}/);
  const jourOmbre = corpsRegle(APP, /@media \(hover:hover\)\{\s*\[data-theme="jour"\] \.intention-card:hover, [^{]*\{\s*([^}]*)\}/);
  const jourFond = corpsRegle(APP, /\[data-theme="jour"\] \.intention-card:hover, \[data-theme="jour"\] \.outil-card:hover, \[data-theme="jour"\] \.outil-quart-card:hover\{(background:[^}]*)\}/);
  const focus = corpsRegle(APP, /\.intention-card:focus-visible, \.outil-card:focus-visible, \.outil-quart-card:focus-visible, \.intention-demarrage:focus-visible\{([^}]*)\}/);
  const base = corpsRegle(APP, /\.intention-card, \.outil-card, \.outil-quart-card, \.intention-demarrage\{\s*position:relative; cursor:pointer;\s*(transition:[^}]*)\}/);
  const reduit = corpsRegle(APP, /@media \(prefers-reduced-motion:reduce\)\{\s*\.intention-card, \.outil-card, \.outil-quart-card, \.intention-demarrage\{(transition:[^}]*)\}/);
  return { hover: decls(hover + ';' + fond), jour: decls(jourOmbre + ';' + jourFond), outline: compact(focus.match(/outline:[^;]*;\s*outline-offset:[^;]*/)[0]), base: compact(base), reduit: compact(reduit) };
}
const PU = pulse();
const regleMaquette = (c, re) => corpsRegle(css(c), re);
const hoverMq = c => decls(regleMaquette(c, /@media \(hover:hover\)\{\s*\.puce:not\(\[aria-pressed="true"\]\):hover\{([^}]*)\}/));
const jourHoverMq = c => decls(regleMaquette(c, /\.th-jour \.puce:not\(\[aria-pressed="true"\]\):hover\{([^}]*)\}/));
const focusMq = c => decls(regleMaquette(c, /\.puce:not\(\[aria-pressed="true"\]\):focus-visible, [^{]*\{([^}]*)\}/));
const jourFocusMq = c => decls(regleMaquette(c, /\.th-jour \.puce:not\(\[aria-pressed="true"\]\):focus-visible, [^{]*\{([^}]*)\}/));

t('survol des rectangles : mêmes déclarations que les cartes de Pulse (NEXUS-App-v1.html), thème sombre', () => {
  assert.ok(egal(hoverMq(H), PU.hover), JSON.stringify([...hoverMq(H)]) + ' / ' + JSON.stringify([...PU.hover]));
  assert.ok([...PU.hover].includes('transform:translateY(-3px)') && [...PU.hover].some(x => x.startsWith('border-color:rgba(var(--cyan-rgb),0.55)')));
});
t('survol, thème Jour : ombre et fond de Pulse pour le thème Jour', () => {
  assert.ok(egal(jourHoverMq(H), PU.jour), JSON.stringify([...jourHoverMq(H)]) + ' / ' + JSON.stringify([...PU.jour]));
});
t('focus clavier : même rendu que le survol, Jour comme Nuit, plus le contour cyan de 2 px', () => {
  assert.ok(egal(focusMq(H), hoverMq(H)), 'focus différent du survol');
  assert.ok(egal(jourFocusMq(H), jourHoverMq(H)), 'focus Jour différent du survol Jour');
  const o = compact(regleMaquette(H, /\.puce:focus-visible, \.puce\.demo-focus\{([^}]*)\}/));
  assert.strictEqual(o.replace(/;$/, ''), PU.outline.replace(/;$/, ''));
});
t('transitions : 160 ms ease-out, comme Pulse', () => {
  assert.strictEqual(compact(regleMaquette(H, /\.puce\{[^}]*?(transition:[^}]*)\}/)).replace(/;$/, ''), PU.base.replace(/;$/, ''));
  assert.ok(!/300ms/.test(css(H)));
});
t('toucher : le survol est sous hover:hover seulement, aucun :hover ailleurs', () => {
  assert.ok(/@media \(hover:hover\)\{\s*\.puce:not/.test(css(H)));
  assert.ok(!/:hover/.test(retirerMedia(retirerMedia(css(H), '(hover:hover)'), '(prefers-reduced-motion:reduce)')), ':hover hors de hover:hover (hors annulation en mouvement réduit)');
});
t('mouvement réduit : aucune translation, seuls couleur et bordure changent (comme Pulse)', () => {
  const bloc = css(H).slice(css(H).indexOf('@media (prefers-reduced-motion:reduce){'));
  assert.ok(/transform:none/.test(bloc) && !/translate/.test(bloc.slice(0, bloc.indexOf('</style>') >= 0 ? bloc.indexOf('</style>') : bloc.length)));
  assert.strictEqual(compact(corpsRegle(bloc, /\.puce\{(transition:[^}]*)\}/)).replace(/;$/, ''), PU.reduit.replace(/;$/, ''));
  assert.ok(/\.puce:not\(\[aria-pressed="true"\]\):hover, [^{]*:focus-visible[^{]*\.demo-survol\{transform:none\}/.test(bloc));
});
t('rectangle actif : aucune translation ni changement de fond au survol ou au focus', () => {
  const c = css(H);
  const sels = [...c.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(m => /translateY|transform:/.test(m[2]) && !/transform:none/.test(m[2])).map(m => m[1]);
  assert.ok(sels.length >= 2, 'règles de translation attendues');
  sels.forEach(x => { if (/\.puce/.test(x)) x.split(',').forEach(y => { if (/\.puce/.test(y)) assert.ok(/:not\(\[aria-pressed="true"\]\)/.test(y), 'actif non exclu : ' + y); }); });
  assert.ok(!/\[aria-pressed="true"\]\{[^}]*transform/.test(c));
});
t('lignes du registre : fond seul à 4 %, sous hover:hover, sans translation ni ombre', () => {
  const c = css(H);
  const r = corpsRegle(c, /@media \(hover:hover\)\{ \.ev:hover\{([^}]*)\} \}/);
  assert.strictEqual(compact(r), 'background:color-mix(insrgb,var(--text)4%,var(--panel))');
  const toutes = (c.match(/[^{}]*\.ev[^{}]*\{[^}]*\}/g) || []).filter(x => /:hover|demo-ligne/.test(x.split('{')[0]));
  assert.ok(toutes.length >= 2);
  toutes.forEach(x => assert.ok(!/transform|translate|box-shadow/.test(x), x));
  assert.ok(/\.ev\{[^}]*transition:background-color 160ms ease-out/.test(c));
});
t('jetons de Pulse amenés dans le bloc de variables : --cyan-rgb, --shadow-rgb, --text, --panel, --cyan', () => {
  const c = css(H);
  const tempo = fs.readFileSync(path.join(__dirname, 'NEXUS-Tempo-v2.html'), 'utf8');
  const hex = tempo.match(/--t-cyan:(#[0-9A-Fa-f]{6})/g).map(x => x.slice(-7).toUpperCase());
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(',');
  assert.ok(hex.includes('#24D8E3') && hex.includes('#0B7285'));
  const nuit = c.match(/\.th-nuit\{[^}]*\}/)[0], jour = c.match(/\.th-jour\{--t-bg[^}]*\}/)[0];
  assert.ok(nuit.includes('--cyan-rgb:' + rgb('#24D8E3') + ';--shadow-rgb:0,0,0'));
  assert.ok(jour.includes('--cyan-rgb:' + rgb('#0B7285') + ';--shadow-rgb:15,23,42'));
  assert.ok(THEME.includes("'--cyan-rgb': '11,114,133'") && THEME.includes("'--shadow-rgb': '15,23,42'"));
  assert.ok(/\.th\{--text:var\(--t-text\);--panel:var\(--t-panel\);--cyan:var\(--t-cyan\)\}/.test(c));
});
t('cadre de démonstration : un levier en survol, un en focus, une ligne survolée, jamais sur l\'actif', () => {
  ['Survol et focus, Jour 1280', 'Survol et focus, Nuit 1280'].forEach(e => {
    const c = cadre(H, e);
    assert.strictEqual((c.match(/class="puce demo-survol"/g) || []).length, 1, e);
    assert.strictEqual((c.match(/class="puce demo-focus"/g) || []).length, 1, e);
    assert.strictEqual((c.match(/class="ev demo-ligne"/g) || []).length, 1, e);
    assert.ok(!/class="puce tout demo-/.test(c), e);
  });
});
t('états : chaque cadre d\'état a un bandeau, sauf « Bandeau absent »', () => {
  ['Chargement', 'Aucune décision', 'Filtre Renforts', 'Décisions indisponibles', 'Fuseau introuvable'].forEach(e => assert.ok(/<header class="eh">/.test(cadre(H, e)), e));
});

// Mutants : chacun doit faire rougir la garde correspondante.
garde('mutant : le total ne vaut plus la somme des leviers', H, c => LEVIERS.reduce((s, k) => s + num(lev(c)[k].valeur), 0) === total(c), '<span class="lb">Renforts</span><span class="n">7 200 €</span>', '<span class="lb">Renforts</span><span class="n">7 300 €</span>');
garde('mutant : « Toutes » additionne des euros', H, c => !/€/.test(lev(c)['Toutes'].valeur), '<span class="lb">Toutes</span><span class="n">40</span>', '<span class="lb">Toutes</span><span class="n">12 480 €</span>');
garde('mutant : « Toutes » ne vaut plus la somme des décisions', H, c => Number(lev(c)['Toutes'].valeur) === LEVIERS.reduce((s, k) => s + Number(lev(c)[k].meta.match(/^(\d+)/)[1]), 0), '<span class="lb">Toutes</span><span class="n">40</span>', '<span class="lb">Toutes</span><span class="n">41</span>');
garde('mutant : « ce mois-ci » n\'égale plus les décisions du mois', H, c => lignes(c).reduce((s, r) => s + r.valeur, 0) === num(cadre(c, 'Jour 390').match(/data-mois="(\d+)"/)[1]), 'data-mois="1640">1 640 €', 'data-mois="1740">1 740 €');
garde('mutant : la tendance est fausse', H, c => cadre(c, 'Jour 390').includes('+12,3 % par rapport à novembre'), '+12,3 % par rapport à novembre', '+23,3 % par rapport à novembre');
garde('mutant : décembre de la courbe ne vaut plus ce mois-ci', H, c => { const k = cumul(c); return k[5] - k[4] === num(cadre(c, 'Jour 390').match(/data-mois="(\d+)"/)[1]); }, 'data-cumul="1900,4200,6600,9380,10840,12480"', 'data-cumul="1900,4200,6600,9380,10840,12500"');
garde('mutant : courbe qui décroît', H, c => { const k = cumul(c); return k.slice().sort((a, b) => a - b).join() === k.join(); }, 'data-cumul="1900,4200,6600,9380,10840,12480"', 'data-cumul="1900,4200,6600,9380,12480,10840"');
garde('mutant : la baisse présentée comme un gain (note retirée)', H, c => cadre(c, 'Jour 390').includes('montant de la baisse constatée, pas un gain'), 'Baisses traitées : montant de la baisse constatée, pas un gain.', '');
garde('mutant : un « + » devant un montant estimé du registre', H, SANS_PLUS, '<span class="v">450 € estimés</span>', '<span class="v">+450 € estimés</span>');
garde('mutant : un « + » dans un autre état de la maquette', H, SANS_PLUS, 'Afficher plus', 'Afficher plus +120 €');
garde('mutant : un montant de Baisses traitées sans « baisse constatée »', H, FORME, 'baisse constatée 160 €', '160 € estimés');
garde('mutant : une valeur de ligne sans « estimés »', H, FORME, '<span class="v">450 € estimés</span>', '<span class="v">450 €</span>');
garde('mutant : étiquette du levier réintroduite sur la ligne', H, c => !/<span class="c">/.test(c), '<span class="f">Renfort appliqué', '<span class="f"><span class="c">Renforts</span>Renfort appliqué');
garde('mutant : colonne montant à 390 (trois colonnes)', H, MEP, '.ev{grid-template-columns:52px minmax(0,1fr)}', '.ev{grid-template-columns:52px minmax(0,1fr) auto}');
garde('mutant : montant à droite à 390', H, MEP, '.ev .v{grid-column:2;text-align:left;white-space:normal}', '.ev .v{grid-column:2;text-align:right;white-space:normal}');
garde('mutant : règle propre à 320 réintroduite', H, MEP, '.d .ev{grid-template-columns', '.m320 .ev{grid-template-columns:52px minmax(0,1fr)}\n.d .ev{grid-template-columns');
garde('mutant : bureau sans colonne montant', H, MEP, '.d .ev{grid-template-columns:52px minmax(0,1fr) auto}', '.d .ev{grid-template-columns:52px minmax(0,1fr)}');
garde('mutant : la valeur au bout de la courbe diffère du total', H, FIN, '<div class="fin" data-fin="12480"><b>12 480 €</b>', '<div class="fin" data-fin="12480"><b>12 380 €</b>');
garde('mutant : la valeur au bout de la courbe sans « estimés »', H, FIN, '<b>12 480 €</b><span>estimés</span>', '<b>12 480 €</b><span></span>');
garde('mutant : data-fin différent de la courbe', H, FIN, 'data-fin="12480"', 'data-fin="12500"');
garde('mutant : axe des ordonnées ajouté', H, c => !/<text|class="yax"/.test(c), '<polyline points', '<text x="0" y="10">12 000</text><polyline points');
garde('mutant : dessin déformé (proportions libres)', H, c => !/preserveAspectRatio/.test(c), 'role="img" aria-label="Valeur estimée cumulée', 'preserveAspectRatio="none" role="img" aria-label="Valeur estimée cumulée');
garde('mutant : valeur de courbe en couleur dure', H, c => /\.courbe \.fin b\{[^}]*color:var\(--t-text\)/.test(css(c)), '.courbe .fin b{font:600 13px/1.3 var(--t-mono);font-variant-numeric:tabular-nums;color:var(--t-text)}', '.courbe .fin b{font:600 13px/1.3 var(--t-mono);font-variant-numeric:tabular-nums;color:#34D399}');
garde('mutant : le filtre laisse passer un autre levier', H, c => lignes(c, 'Filtre Renforts').every(r => r.levier === 'Renforts'), 'Renforts, du plus récent au plus ancien</div><div class="chrono">', 'Renforts, du plus récent au plus ancien</div><div class="chrono"><div class="ev" data-levier="Baisses traitées"><span class="h">20:00</span><span class="f">x</span><span class="v">1 € estimés</span></div>');
garde('mutant : source des décisions indisponible affichée avec un total', H, c => !/data-total/.test(cadre(c, 'Décisions indisponibles')), '<b>Source indisponible :</b> décisions.', '<div class="gros" data-total="0">0 €</div><b>Source indisponible :</b> décisions.');
garde('mutant : opportunités indisponibles affichées « 0 »', H, c => !/data-nb/.test(cadre(c, 'Opportunités indisponibles')), '<b>Source indisponible :</b> opportunités.', '<div class="gros2" data-nb="0">0</div><b>Source indisponible :</b> opportunités.');
garde('mutant : fuseau introuvable affiche quand même un total', H, c => !/data-total/.test(cadre(c, 'Fuseau introuvable')), 'le fuseau de la station est introuvable', 'le fuseau de la station est introuvable<span data-total="1"></span>');
garde('mutant : mot « gains » dans le texte', H, c => !/\bgains?\b/i.test(nu(corps(c)).replace(/pas un gain/g, '')), 'Somme des quatre leviers ci-dessous.', 'Vos gains par levier ci-dessous.');
garde('mutant : mot « gagné » dans le texte', H, c => !/gagné/i.test(nu(corps(c))), 'Somme des quatre leviers ci-dessous.', 'Vous avez gagné la somme ci-dessous.');
garde('mutant : marque ™', H, c => !/™/.test(c), '<div class="titre">Capital NEXUS</div>', '<div class="titre">Capital NEXUS™</div>');
garde('mutant : bloc ROI réintroduit', H, c => !/ROI/.test(nu(corps(c))), 'Station A</div><div class="corps-p">', 'Station A</div><div class="corps-p"><div>ROI</div>');
garde('mutant : emoji', H, c => !/[\u{1F300}-\u{1FAFF}]/u.test(nu(c)), '<span class="lb">Renforts</span>', '<span class="lb">💎 Renforts</span>');
garde('mutant : tiret cadratin', H, c => !/—/.test(nu(c)), 'Afficher plus', 'Afficher — plus');
garde('mutant : nom réel de station', H, c => !/Vito/i.test(nu(c)), '<div class="idj">Station A</div>', '<div class="idj">Station Vito</div>');
garde('mutant : bloc Conseiller ajouté', H, c => !/conseiller/i.test(corps(c)), '<details class="aide">', '<div class="conseiller">Conseiller</div><details class="aide">');
garde('mutant : image liée', H, c => !/<img\b|src=/.test(c), '<header class="eh">', '<header class="eh"><img src="assets/capital/capital-banniere-jour-800.webp">');
garde('mutant : un bandeau lié par chemin au lieu d\'être embarqué', H, c => (c.match(/--ban:url\(data:image\/webp;base64,/g) || []).length === 4, '--ban:url(data:image/webp;base64,', '--ban:url(assets/x.webp);--y:url(data:image/webp;base64,');
garde('mutant : le titre dépasse 50 %', H, c => /\.eh \.corps\{[^}]*max-width:50%/.test(css(c)), 'max-width:50%', 'max-width:56%');
garde('mutant : le sous-titre reste dans le bandeau à 320', H, c => /\.m320 \.sstitre\.in\{display:none\}/.test(css(c)), '.m320 .sstitre.in{display:none}', '');
garde('mutant : le sous-titre de dessous n\'apparaît pas à 320', H, c => /\.m320 \.sstitre\.sous\{display:block/.test(css(c)), '.m320 .sstitre.sous{display:block', '.m320 .sstitre.sous{display:none');
garde('mutant : repli du bandeau absent supprimé', H, c => /\.eh\.sans-ban \.ph\{background-image:none\}/.test(css(c)), '.eh.sans-ban .ph{background-image:none}', '');
garde('mutant : image du bandeau altérée', H, c => c.includes('data-total="12480"') && fs.readFileSync(path.join(__dirname, 'assets/capital/capital-banniere-nuit-800.webp')).toString('base64').length > 0 && c.includes(fs.readFileSync(path.join(__dirname, 'assets/capital/capital-banniere-nuit-800.webp')).toString('base64')), '--ban:url(data:image/webp;base64,U', '--ban:url(data:image/webp;base64,V');
const GEO = c => /\.puces\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/.test(css(c)) && /\.d \.puces\{grid-template-columns:repeat\(5,minmax\(0,1fr\)\)\}/.test(css(c)) && !/\.puces\{[^}]*\bauto\b/.test(css(c)) && !/\.d \.puces\{[^}]*\bauto\b/.test(css(c));
garde('mutant : largeurs inégales sur téléphone (auto)', H, GEO, '.puces{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))', '.puces{display:grid;grid-template-columns:repeat(2,auto)');
garde('mutant : largeurs inégales sur bureau (auto)', H, GEO, '.d .puces{grid-template-columns:repeat(5,minmax(0,1fr))}', '.d .puces{grid-template-columns:repeat(5,auto)}');
garde('mutant : « Toutes » ne prend plus toute la largeur', H, c => /\.puce\.tout\{grid-column:1 \/ -1\}/.test(css(c)), '.puce.tout{grid-column:1 / -1}', '.puce.tout{grid-column:auto}');
garde('mutant : nowrap sur le libellé', H, c => !/\.puce[^{]*\{[^}]*white-space:nowrap/.test(css(c)), '.puce .lb{font:600 13px/1.3', '.puce .lb{white-space:nowrap;font:600 13px/1.3');
garde('mutant : rayon faux', H, c => /\.puce\{[^}]*border-radius:12px/.test(css(c)), 'min-height:56px;padding:8px 12px;border:1px solid var(--t-line);border-radius:12px', 'min-height:56px;padding:8px 12px;border:1px solid var(--t-line);border-radius:22px');
garde('mutant : hauteur de 44 px', H, c => /\.puce\{[^}]*min-height:56px/.test(css(c)), 'min-width:0;min-height:56px', 'min-width:0;min-height:44px');
garde('mutant : aria-pressed absent', H, c => boutons(c).length === 5, '<button type="button" class="puce" aria-pressed="false"><span class="lb">Opportunités saisies', '<button type="button" class="puce"><span class="lb">Opportunités saisies');
garde('mutant : deux leviers actifs', H, c => boutons(c).filter(b => b.presse === 'true').length === 1, '<button type="button" class="puce" aria-pressed="false"><span class="lb">Opportunités saisies', '<button type="button" class="puce" aria-pressed="true"><span class="lb">Opportunités saisies');
garde('mutant : style actif retiré', H, c => /\.puce\[aria-pressed="true"\]\{background/.test(css(c)), '.puce[aria-pressed="true"]{background', '.puce[aria-pressed="x"]{background');
garde('mutant : montants en police proportionnelle', H, c => /\.puce \.n\{font:600 20px\/1\.2 var\(--t-mono\)/.test(css(c)), '.puce .n{font:600 20px/1.2 var(--t-mono)', '.puce .n{font:600 20px/1.2 var(--t-sans)');
garde('mutant : courbe en couleur dure', H, c => /\.courbe polyline\{stroke:var\(--nbe-accent\)/.test(css(c)), '.courbe polyline{stroke:var(--nbe-accent)', '.courbe polyline{stroke:#34D399');
garde('mutant : lien des opportunités sous 44 px', H, c => /\.opp \.lien\{[^}]*min-height:44px/.test(css(c)), '.opp .lien{display:flex;align-items:center;min-height:44px', '.opp .lien{display:flex;align-items:center;min-height:30px');
garde('mutant : un montant de levier affiché deux fois', H, c => (cadre(c, 'Jour 390').split('7 200 €').length - 1) === 1, 'Somme des quatre leviers ci-dessous.', 'Dont 7 200 € de renforts.');
garde('mutant : hauteur calculée affichée fausse', H, c => c.includes('le registre commence au plus tôt à ' + Math.ceil(hauteurAvantRegistre(390)) + ' px'), 'le registre commence au plus tôt à ' + Math.ceil(hauteurAvantRegistre(390)) + ' px', 'le registre commence au plus tôt à ' + (Math.ceil(hauteurAvantRegistre(390)) - 100) + ' px');
garde('mutant : un minimum déclaré change sans que le nombre affiché suive', H, c => c.includes('le registre commence au plus tôt à ' + Math.ceil(hauteurAvantRegistre(390, c)) + ' px du haut à 390'), '.fig{min-height:150px', '.fig{min-height:180px');
garde('mutant : le bandeau change de hauteur minimale sans que le nombre suive', H, c => c.includes('à 320 :') || c.includes(' px à 320') && c.includes('à ' + Math.ceil(hauteurAvantRegistre(320, c)) + ' px à 320'), 'aspect-ratio:3/1;min-height:112px', 'aspect-ratio:3/1;min-height:160px');
console.log(n + ' épreuves OK');
