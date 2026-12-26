// Maquette Capital NEXUS, refonte, option C (Guardian 8101171330, 8101826506, 8102110927, 8102193277 ; 26/12/2026) : lecture statique du fichier HTML.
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
  const re = /<button type="button" class="puce[^"]*" aria-pressed="(true|false)"><span class="lb">([^<]*)<\/span><span class="n[^"]*">([^<]*)<\/span><span class="m">([^<]*)<\/span><span class="mm">([^<]*)<\/span><\/button>/g; let m;
  while ((m = re.exec(c))) o.push({ presse: m[1], libelle: m[2], valeur: m[3], meta: m[4], mois: m[5] });
  return o;
}
function lignes(src, etiq) {
  const c = cadre(src, etiq || 'Jour 390'); const o = []; const re = /<div class="ev[^"]*" data-levier="([^"]*)"><span class="h">(\d\d:\d\d)<\/span><span class="f">([^]*?)<\/span><span class="v">([^<]*)<\/span><\/div>/g; let m;
  while ((m = re.exec(c))) o.push({ heure: m[2], levier: m[1], texte: m[3], v: m[4], valeur: num(m[4]) });
  return o;
}
function minis(src, etiq) {
  const c = cadre(src, etiq || 'Jour 390'); const o = []; const re = /<div class="mini" data-levier="([^"]*)">([^]*?)<\/div><\/div>(?=<div class="mini"|<\/div><\/div>)/g; let m;
  const re2 = /<div class="mini" data-levier="([^"]*)"><div class="mlb">[^<]*<\/div>(?:<div class="trace"><div class="fin" data-fin="(\d+)"><b>([^<]*)<\/b><span>([^<]*)<\/span><\/div><svg[^>]*data-cumul="([\d,]+)">[^]*?<\/svg><\/div>|<div class="vide">[^<]*<\/div>)/g;
  while ((m = re2.exec(c))) o.push({ levier: m[1], cumul: m[5] ? m[5].split(',').map(Number) : null, fin: m[2] ? Number(m[2]) : null, texte: m[3], nature: m[4] });
  return o;
}
const LEVIERS = ['Renforts', 'Opportunités saisies', 'Baisses traitées', 'Écarts de marge'];
const lev = (src, etiq) => { const o = {}; boutons(src, etiq).forEach(b => { o[b.libelle] = b; }); return o; };
const CADRES_COMPLETS = ['Jour 390', 'Nuit 390', 'Jour 320', 'Nuit 320', 'Jour 1280', 'Nuit 1280', 'Survol et focus, Jour 1280', 'Survol et focus, Nuit 1280', 'Filtre Renforts', 'Levier sans décision', 'Opportunités indisponibles', 'Bandeau absent', 'Sans prix d\'abonnement'];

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
t('cadres : Jour et Nuit à 320, 390 et 1280, et neuf états', () => {
  ['Jour 320', 'Nuit 320', 'Jour 390', 'Nuit 390', 'Jour 1280', 'Nuit 1280'].forEach(e => assert.ok(H.includes('<span class="etiq">' + e + '</span>'), e));
  ['Chargement', 'Aucune décision', 'Filtre Renforts', 'Levier sans décision', 'Décisions indisponibles', 'Opportunités indisponibles', 'Fuseau introuvable', 'Bandeau absent', 'Sans prix d\'abonnement'].forEach(e => assert.ok(H.includes('<span class="etiq">' + e + '</span>'), e));
});

// ---- Option C : pas de total unique ----
const SANS_TOTAL = c => !/data-total|class="gros"|class="fig"|Somme des quatre|Valeur estimée, toutes décisions/.test(corps(c));
t('option C : aucun total unique, aucune somme des leviers, aucun grand chiffre', () => {
  assert.ok(SANS_TOTAL(H));
  assert.ok(!/12 480|12480/.test(nu(H)), 'l\'ancien total ne figure nulle part');
  CADRES_COMPLETS.forEach(e => assert.ok(!/class="gros"/.test(cadre(H, e)), e));
});
t('leviers : un montant par levier, chacun écrit au bout de sa propre courbe, jamais additionné', () => {
  ['Jour 390', 'Nuit 390', 'Jour 320', 'Jour 1280'].forEach(e => {
    const l = lev(H, e);
    assert.deepStrictEqual(Object.keys(l), ['Toutes'].concat(LEVIERS), e);
    const m = minis(H, e);
    assert.deepStrictEqual(m.map(x => x.levier), LEVIERS, e + ' : une courbe par levier');
    LEVIERS.forEach(k => {
      assert.strictEqual(num(l[k].valeur), m.find(x => x.levier === k).fin, e + ' ' + k + ' : la valeur au bout de la courbe égale le montant du levier');
      assert.strictEqual(cadre(H, e).split(l[k].valeur).length - 1, 3, e + ' ' + k + ' : le rectangle, le bout de la courbe, le bloc retour (trois blocs, jamais additionnés)');
    });
  });
});
t('« Toutes » est un nombre de décisions, jamais un montant : somme des décisions des leviers', () => {
  const l = lev(H);
  assert.strictEqual(Number(l['Toutes'].valeur), LEVIERS.reduce((s, k) => s + Number(l[k].meta.match(/(\d+) décision/)[1]), 0));
  assert.strictEqual(l['Toutes'].meta, 'décisions');
  assert.ok(!/€/.test(l['Toutes'].valeur) && !/€/.test(l['Toutes'].mois));
});
t('« ce mois-ci » : par levier, égal aux décisions du mois du registre, jamais additionné ni écrit hors des rectangles', () => {
  const l = lev(H); const reg = lignes(H);
  LEVIERS.forEach(k => {
    const s = reg.filter(r => r.levier === k).reduce((a, r) => a + r.valeur, 0);
    assert.strictEqual(num(l[k].mois), s, k);
  });
  assert.strictEqual(l['Toutes'].mois, 'Ce mois-ci : ' + reg.length + ' décisions');
  CADRES_COMPLETS.forEach(e => assert.ok(!/Ce mois-ci/.test(cadre(H, e).replace(/<div class="puces">[^]*?<\/div>(?=<div class="note">)/, '')), e + ' : « Ce mois-ci » seulement dans les rectangles'));
});
t('baisse : nature « baisse constatée », sans signe, dans le rectangle, le mois, la ligne et la courbe', () => {
  const l = lev(H);
  assert.strictEqual(l['Baisses traitées'].meta, 'baisse constatée · 6 décisions');
  assert.strictEqual(l['Baisses traitées'].mois, 'Ce mois-ci : 160 €', 'la nature est déjà dite au-dessus : le mois ne la répète pas');
  assert.strictEqual(minis(H).find(x => x.levier === 'Baisses traitées').nature, 'baisse constatée');
  ['Renforts', 'Opportunités saisies', 'Écarts de marge'].forEach(k => assert.strictEqual(minis(H).find(x => x.levier === k).nature, 'estimés', k));
});
t('note : les montants sont des estimations de natures différentes, elles ne s\'additionnent pas', () => {
  assert.ok(cadre(H, 'Jour 390').includes('Les montants sont des estimations de natures différentes : ils ne s\'additionnent pas.'));
});
t('courbes : une par levier, cumul croissant, dernier point = montant, décembre = ce mois-ci, valeur au bout de la ligne, pas d\'axe des ordonnées', () => {
  const l = lev(H);
  minis(H).forEach(x => {
    assert.strictEqual(x.cumul.length, 6, x.levier);
    assert.deepStrictEqual(x.cumul.slice().sort((a, b) => a - b), x.cumul, x.levier);
    assert.strictEqual(x.cumul[5], x.fin, x.levier);
    assert.strictEqual(num(x.texte), x.fin, x.levier);
    assert.strictEqual(x.cumul[5] - x.cumul[4], num(l[x.levier].mois), x.levier + ' : décembre de la courbe = ce mois-ci du levier');
  });
  assert.ok(!/<text|class="yax"|preserveAspectRatio/.test(H));
  assert.strictEqual((cadre(H, 'Jour 390').match(/<circle /g) || []).length, 24, 'six points par courbe, quatre courbes');
  assert.ok(/\.mini \.fin b\{font:600 13px\/1\.3 var\(--t-mono\)/.test(css(H)) && /\.mini \.fin b\{[^}]*color:var\(--t-text\)/.test(css(H)));
  assert.ok(/\.mini polyline\{stroke:var\(--nbe-accent\)/.test(css(H)));
});
t('courbes : un levier actif ne montre que sa courbe, « Toutes » les quatre', () => {
  assert.strictEqual(minis(H, 'Jour 390').length, 4);
  assert.deepStrictEqual(minis(H, 'Filtre Renforts').map(x => x.levier), ['Renforts']);
  assert.ok(cadre(H, 'Filtre Renforts').includes('class="grille seul"'));
  assert.ok(/\.courbes \.grille\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/.test(css(H)));
});
t('levier sans décision : zéro cohérent, aucune courbe tracée, message exact', () => {
  const c = cadre(H, 'Levier sans décision');
  const l = lev(H, 'Levier sans décision');
  assert.strictEqual(l['Baisses traitées'].valeur, '0 €');
  assert.strictEqual(l['Baisses traitées'].meta, 'baisse constatée · 0 décision');
  assert.ok(c.includes('Aucune valeur à tracer pour ce levier'));
  assert.ok(c.includes('Aucune décision Baisses traitées pour l\'instant'));
  assert.strictEqual(minis(H, 'Levier sans décision').length, 1);
});
t('opportunités : nombre et potentiel gardés, lien vers Produits, source distincte', () => {
  const c = cadre(H, 'Jour 390');
  assert.ok(c.includes('<div class="gros2" data-nb="14">14</div><p>recommandations en attente, potentiel estimé 9 300 €</p><a class="lien" href="#">Voir dans Produits</a>'));
  assert.ok(/\.lien\{[^}]*min-height:44px/.test(css(H)));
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
});
t('filtre : le registre filtré ne garde que le levier choisi', () => {
  const f = lignes(H, 'Filtre Renforts');
  assert.ok(f.length >= 1 && f.every(r => r.levier === 'Renforts'));
  assert.strictEqual(f.length, lignes(H).filter(r => r.levier === 'Renforts').length);
  assert.ok(cadre(H, 'Filtre Renforts').includes('Renforts, du plus récent au plus ancien'));
  assert.strictEqual(boutons(H, 'Filtre Renforts').find(b => b.presse === 'true').libelle, 'Renforts');
});
t('registre : les plus récentes en haut, regroupé par jour de la station, libellés relatifs', () => {
  const c = cadre(H, 'Jour 390');
  assert.ok(c.includes('Du plus récent au plus ancien'));
  const jours = (c.match(/<div class="jr">([^<]*)/g) || []).map(x => x.slice(16));
  assert.deepStrictEqual(jours, ['Aujourd\'hui', 'Hier', 'Jeudi 24 décembre']);
  assert.ok(c.includes('<small>samedi 26 décembre</small>'));
  assert.ok(c.includes('Afficher plus'));
  const par = {}; let cur = null;
  for (const m of c.matchAll(/<div class="jr">([^<]*)|<span class="h">(\d\d:\d\d)<\/span>/g)) { if (m[1]) { cur = m[1]; par[cur] = []; } else par[cur].push(m[2]); }
  Object.values(par).forEach(h => assert.deepStrictEqual(h, h.slice().sort().reverse()));
});
const SANS_PLUS = c => !/\+\s?\d[\d ]* €/.test(nu(corps(c)));
const FORME = c => lignes(c).length === 6 && lignes(c).every(r => r.levier === 'Baisses traitées' ? /^baisse constatée [\d ]+ €$/.test(r.v) : /^[\d ]+ € estimés$/.test(r.v));
t('registre : aucun « + » devant un montant, nulle part dans la maquette', () => {
  assert.ok(SANS_PLUS(H));
  assert.ok(!/<span class="v">\+/.test(H));
});
t('registre : « 450 € estimés », et « baisse constatée 160 € » pour Baisses traitées', () => {
  assert.ok(FORME(H));
  assert.strictEqual(lignes(H).find(x => x.levier === 'Baisses traitées').v, 'baisse constatée 160 €');
  assert.strictEqual(lignes(H)[0].v, '450 € estimés');
  ['Jour 390', 'Nuit 390', 'Jour 320', 'Nuit 320', 'Jour 1280', 'Nuit 1280'].forEach(e => assert.ok(lignes(H, e).every(x => x.levier === 'Baisses traitées' ? /^baisse constatée/.test(x.v) : /estimés$/.test(x.v)), e));
});
t('registre : aucune étiquette de levier sur la ligne, le titre le dit déjà', () => {
  assert.ok(!/<span class="c">/.test(H));
  assert.ok(!/\.ev \.c\{/.test(css(H)));
  lignes(H).forEach(r => assert.ok(!r.texte.startsWith(r.levier), r.texte));
});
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
  assert.deepStrictEqual(colMontant(H, 'm390'), ['2', 'left', 'normal']);
  assert.deepStrictEqual(colMontant(H, 'd'), ['auto', 'right', 'nowrap']);
  assert.ok(MEP(H));
});
// ---- Trois blocs gardés, Top 3 retiré ----
const bloc = (c, nom) => { const m = cadre(c, 'Jour 390').match(new RegExp('<div class="bloc" data-bloc="' + nom + '">[^]*?</div>(?=<div class="bloc"|<details)')); return m && m[0]; };
const SANS_TOP3 = c => !/Top 3|plus rentables|class="rank|decision-rank/.test(nu(corps(c)));
t('Top 3 retiré', () => { assert.ok(SANS_TOP3(H)); });
t('avis du conseiller : une phrase en « valeur estimée », sans classer les natures entre elles', () => {
  const b = bloc(H, 'conseiller');
  assert.ok(b && b.includes('Vos décisions validées portent sur quatre leviers, présentés séparément : leurs montants sont des estimations de natures différentes et ne s\'additionnent pas.'));
  assert.ok(!/principalement|la plus lourde|le plus rentable|gains/i.test(b));
  assert.ok(b.includes('potentiel estimé de 9 300 €'));
  CADRES_COMPLETS.forEach(e => assert.strictEqual((cadre(H, e).match(/data-bloc="conseiller"/g) || []).length, 1, e));
});
const ABO = c => CADRES_COMPLETS.every(e => { const x = cadre(c, e); const a = /data-bloc="abonnement"/.test(x); if (e === 'Sans prix d\'abonnement') return !a && !/Retour sur abonnement/.test(x); const m = x.match(/data-bloc="abonnement" data-prix="(\d+)" data-debut="(\d{4}-\d\d-\d\d)"/); return a && m && Number(m[1]) > 0; });
const aboBloc = (c, e) => { const x = cadre(c, e || 'Jour 390'); const i = x.indexOf('<div class="bloc" data-bloc="abonnement"'); return i < 0 ? null : x.slice(i, x.indexOf('<div class="bloc" data-bloc="journal">')); };
const FACE = (c, e) => { const b = aboBloc(c, e); if (!b) return false; const o = [...b.matchAll(/<div class="lv"><span class="lb">([^<]*)<\/span><b>([^<]*)<\/b><span class="nat">([^<]*)<\/span><\/div>/g)].map(m => ({ k: m[1], v: m[2], nat: m[3] })); const l = lev(c, e);
  return o.length === 4 && LEVIERS.every((k, i) => o[i].k === k && o[i].v === l[k].valeur && o[i].nat === (k === 'Baisses traitées' ? 'baisse constatée' : 'estimés')); };
const SANS_RAPPORT = c => CADRES_COMPLETS.filter(e => e !== 'Sans prix d\'abonnement').every(e => { const b = aboBloc(c, e); return b && !/%|rentabilis|amorti|\bROI\b|Provisoire|Total|Somme|rapport/i.test(b) && !/12 480|12480/.test(b); });
t('retour sur abonnement : affiché seulement avec un prix par site, jamais sans donnée', () => {
  assert.ok(ABO(H));
  ['Chargement', 'Aucune décision', 'Décisions indisponibles', 'Fuseau introuvable'].forEach(e => assert.ok(!/abonnement/.test(cadre(H, e)), e));
  assert.ok(!/399/.test(nu(H)), 'le prix réel d\'un client n\'est pas dans la maquette');
});
t('retour sur abonnement (arbitrage Q11) : coût cumulé depuis le début, puis chaque levier à côté avec sa nature, sans somme, sans pourcentage, sans « rentabilisé », sans cadre provisoire', () => {
  const b = aboBloc(H);
  const m = b.match(/data-prix="(\d+)"[^>]*><div class="lib">Retour sur abonnement<\/div><div class="gros3" data-cout="(\d+)">([^<]*)<span class="sous"> d'abonnement cumulé<\/span><\/div><div class="sous">([^<]*)<\/div>/);
  assert.ok(m, 'forme du bloc');
  assert.strictEqual(Number(m[2]), Number(m[1]) * 6, 'coût cumulé = prix par mois × mois facturés');
  assert.strictEqual(num(m[3]), Number(m[2]));
  assert.strictEqual(m[4], '250 € HT par mois, 6 mois depuis le 1er juillet 2026');
  assert.ok(SANS_RAPPORT(H));
  CADRES_COMPLETS.filter(e => e !== 'Sans prix d\'abonnement').forEach(e => assert.ok(FACE(H, e), e + ' : les quatre leviers, mêmes montants, chacun avec sa nature'));
  assert.ok(b.includes('ils ne s\'additionnent pas et ne se comparent pas un à un au coût'));
  assert.ok(/\.face\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/.test(css(H)) && /\.d \.face\{grid-template-columns:repeat\(4,minmax\(0,1fr\)\)\}/.test(css(H)));
});
t('titre des leviers : « depuis le début », le cumul n\'est pas présenté comme celui de décembre', () => {
  CADRES_COMPLETS.forEach(e => assert.ok(cadre(H, e).includes('<div class="lib">Valeur estimée par levier, depuis le début</div>'), e));
  assert.ok(!/décembre 2026 en cours/.test(H));
});
const ALIGNE_HAUT = c => { const r = (css(c).match(/\.puce\{[^}]*\}/) || [''])[0]; return /justify-content:flex-start/.test(r) && /align-content:flex-start/.test(r) && !/justify-content:(center|space-between|space-around|space-evenly)|align-self:center|align-content:(center|space)/.test(r) && !/\.puces\{[^}]*align-items:center/.test(css(c)); };
t('rectangles : contenu aligné en haut, aucun centrage vertical, hauteurs égales par rangée (étirement de la grille)', () => {
  assert.ok(ALIGNE_HAUT(H));
  assert.ok(!/\.puces\{[^}]*align-items/.test(css(H)), 'aucun alignement vertical imposé à la grille : les rectangles d\'une rangée s\'étirent à la même hauteur');
});
const ORDRE_MINI = c => c.split('<div class="mini"').slice(1).filter(x => /class="trace"/.test(x)).every(x => (x.match(/class="fin"/g) || []).length === 1 && x.indexOf('class="fin"') < x.indexOf('<svg') && x.indexOf('<svg') < x.indexOf('class="ax"'));
const NATUREL = c => /\.d \.duo\{flex-direction:row;align-items:flex-start\}/.test(css(c)) && /\.d \.courbes\{min-height:0\}/.test(css(c)) && !/\.courbes\{[^}]*(align-self:stretch|height:100%)/.test(css(c)) && /\.mini \.trace\{display:flex;flex-direction:column/.test(css(c));
t('courbes au bureau : la valeur est au-dessus de la fin de la ligne, les mois sous le dessin, la carte garde sa hauteur naturelle', () => {
  assert.ok(ORDRE_MINI(H), 'valeur, puis ligne, puis mois');
  assert.ok(NATUREL(H));
  assert.ok(/\.mini \.fin\{[^}]*justify-content:flex-end/.test(css(H)), 'valeur calée à droite, au-dessus du bout de la ligne');
  assert.ok(/\.courbes\{min-height:232px/.test(css(H)), 'le minimum de 232 px reste pour le téléphone, où la carte a deux rangées de courbes');
});
t('lien vers le Journal : présent', () => {
  const b = cadre(H, 'Jour 390');
  assert.ok(b.includes('<div class="bloc" data-bloc="journal"><div class="lib">Voir le détail de chaque décision</div><p>Le Journal NEXUS liste toutes vos décisions validées, avec leur contexte complet.</p><a class="lien" href="#">Ouvrir le Journal NEXUS</a></div>'));
});
t('messages exacts : source indisponible nomme la source, jamais « aucune » ni « 0 »', () => {
  const d = cadre(H, 'Décisions indisponibles');
  assert.ok(d.includes('<b>Source indisponible :</b> décisions. Rechargez la page. Aucun montant n\'est affiché.'));
  assert.ok(!/class="puce/.test(d), 'aucun montant quand la source des décisions échoue');
  assert.ok(d.includes('data-nb="14"'), 'les opportunités restent affichées : source distincte');
  const o = cadre(H, 'Opportunités indisponibles');
  assert.ok(o.includes('<b>Source indisponible :</b> opportunités. Rechargez la page.'));
  assert.ok(!/data-nb/.test(o) && !/0 recommandation/.test(o));
  assert.strictEqual(boutons(H, 'Opportunités indisponibles').length, 5, 'les décisions restent affichées');
  assert.ok(cadre(H, 'Fuseau introuvable').includes('le fuseau de la station est introuvable'));
  assert.ok(!/class="puce/.test(cadre(H, 'Fuseau introuvable')));
  assert.ok(cadre(H, 'Aucune décision').includes('Aucune décision validée pour l\'instant'));
});
t('aide discrète : lecture en estimation, natures différentes non additionnées', () => {
  assert.ok(H.includes('Chaque montant est une estimation faite au moment où la décision a été validée. Ce n\'est pas un chiffre d\'affaires vérifié après coup.'));
  assert.ok(H.includes('NEXUS ne les additionne pas.'));
});
t('vocabulaire : ni gain affirmé, ni cause, ni marque, ni promesse', () => {
  const b = nu(corps(H)).replace(/pas un gain/g, '');
  assert.ok(!/\bgains?\b|gagné|créée|créé\b|générée|rentables?|grâce à|™|coûte moins/i.test(b), (b.match(/\bgains?\b|gagné|créée|générée|rentables?|grâce à/i) || [])[0]);
  assert.ok(!/Registre de la Valeur/.test(b));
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
  const rangee = g(/\.puce\{[^}]*min-height:(\d+)px/), gapP = g(/\.puces\{display:grid;[^}]*gap:(\d+)px;padding:(\d+)px 0/), padP = g(/\.puces\{display:grid;[^}]*gap:(\d+)px;padding:(\d+)px 0/, 2);
  const puces = 3 * rangee + 2 * gapP + 2 * padP;
  const gapLev = g(/\.lev\{display:flex;flex-direction:column;gap:(\d+)px\}/);
  const lib = g(/\.lib\{font:600 ([\d.]+)px\/([\d.]+)/) * g(/\.lib\{font:600 ([\d.]+)px\/([\d.]+)/, 2);
  const note = g(/\.lev \.note\{font:500 ([\d.]+)px\/([\d.]+)/) * g(/\.lev \.note\{font:500 ([\d.]+)px\/([\d.]+)/, 2);
  const lev = lib + gapLev + puces + gapLev + note;
  const cb = Math.max(g(/\.courbes\{min-height:(\d+)px/), 2 * g(/\.courbes\{[^}]*padding:(\d+)px 14px/) + lib + g(/\.courbes\{[^}]*gap:(\d+)px\}/) + 2 * g(/\.mini\{min-height:(\d+)px/) + g(/\.courbes \.grille\{display:grid;[^}]*gap:(\d+)px/));
  const duo = cb + g(/\.duo\{display:flex;flex-direction:column;gap:(\d+)px\}/) + g(/\.opp\{min-height:(\d+)px/);
  return entete + sous + idj + padCorps + lev + duo + 3 * gapCorps;
}
t('hauteur avant le registre (calcul CSS, pas un rendu) : les deux nombres affichés sont ceux du calcul', () => {
  const h390 = Math.ceil(hauteurAvantRegistre(390)), h320 = Math.ceil(hauteurAvantRegistre(320));
  assert.ok(H.includes('le registre commence au plus tôt à ' + h390 + ' px du haut à 390 et à ' + h320 + ' px à 320'), h390 + ' / ' + h320);
  assert.ok(H.includes('calcul sur la feuille de style, pas un rendu'));
  assert.ok(h320 > h390);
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
  ['Chargement', 'Aucune décision', 'Filtre Renforts', 'Décisions indisponibles', 'Fuseau introuvable', 'Sans prix d\'abonnement'].forEach(e => assert.ok(/<header class="eh">/.test(cadre(H, e)), e));
});

// Mutants : chacun doit faire rougir la garde correspondante.
garde('mutant : total unique réintroduit', H, SANS_TOTAL, '<div class="lev">', '<div class="gros" data-total="12480">12 480 €</div><div class="lev">');
garde('mutant : somme des leviers affichée', H, SANS_TOTAL, '<div class="lev">', '<div class="dont">Somme des quatre leviers ci-dessous.</div><div class="lev">');
garde('mutant : « ce mois-ci » additionné hors des rectangles', H, c => !/Ce mois-ci/.test(cadre(c, 'Jour 390').replace(/<div class="puces">[^]*?<\/div>(?=<div class="note">)/, '')), '<div class="lev">', '<div class="mois">Ce mois-ci : 1 640 €</div><div class="lev">');
garde('mutant : « Toutes » additionne des euros', H, c => !/€/.test(lev(c)['Toutes'].valeur), '<span class="lb">Toutes</span><span class="n">40</span>', '<span class="lb">Toutes</span><span class="n">12 480 €</span>');
garde('mutant : « Toutes » ne vaut plus la somme des décisions', H, c => Number(lev(c)['Toutes'].valeur) === LEVIERS.reduce((s, k) => s + Number(lev(c)[k].meta.match(/(\d+) décision/)[1]), 0), '<span class="lb">Toutes</span><span class="n">40</span>', '<span class="lb">Toutes</span><span class="n">41</span>');
garde('mutant : « ce mois-ci » d\'un levier n\'égale plus les lignes du registre', H, c => LEVIERS.every(k => num(lev(c)[k].mois) === lignes(c).filter(r => r.levier === k).reduce((a, r) => a + r.valeur, 0)), 'Ce mois-ci : 830 €', 'Ce mois-ci : 930 €');
garde('mutant : la valeur au bout d\'une courbe diffère du montant du levier', H, c => LEVIERS.every(k => { const m = minis(c).find(x => x.levier === k); return num(lev(c)[k].valeur) === m.fin && num(m.texte) === m.fin; }), '<div class="fin" data-fin="7200"><b>7 200 €</b>', '<div class="fin" data-fin="7200"><b>7 300 €</b>');
garde('mutant : data-fin différent du dernier cumul', H, c => minis(c).every(x => x.cumul[5] === x.fin), 'data-fin="3100"', 'data-fin="3200"');
garde('mutant : courbe sans nature (« estimés » retiré)', H, c => minis(c).every(x => x.nature === (x.levier === 'Baisses traitées' ? 'baisse constatée' : 'estimés')), '<b>3 100 €</b><span>estimés</span>', '<b>3 100 €</b><span></span>');
garde('mutant : courbe de baisse présentée comme estimée', H, c => minis(c).find(x => x.levier === 'Baisses traitées').nature === 'baisse constatée', '<b>1 480 €</b><span>baisse constatée</span>', '<b>1 480 €</b><span>estimés</span>');
garde('mutant : décembre d\'une courbe ne vaut plus ce mois-ci du levier', H, c => minis(c).every(x => x.cumul[5] - x.cumul[4] === num(lev(c)[x.levier].mois)), 'data-cumul="800,1900,3300,5200,6370,7200"', 'data-cumul="800,1900,3300,5200,6270,7200"');
garde('mutant : courbe qui décroît', H, c => minis(c).every(x => x.cumul.slice().sort((a, b) => a - b).join() === x.cumul.join()), 'data-cumul="400,900,1500,2100,2540,3100"', 'data-cumul="400,900,1500,2100,3100,2540"');
garde('mutant : un levier actif montre encore les quatre courbes', H, c => minis(c, 'Filtre Renforts').length === 1, '<div class="grille seul">', '<div class="grille seul"><div class="mini" data-levier="Opportunités saisies"><div class="mlb">Opportunités saisies</div><div class="trace"><div class="fin" data-fin="6"><b>6 €</b><span>estimés</span></div><svg viewBox="0 0 300 80" role="img" aria-label="x" data-cumul="1,2,3,4,5,6"></svg></div></div>');
garde('mutant : axe des ordonnées ajouté', H, c => !/<text|class="yax"/.test(c), '<polyline points', '<text x="0" y="10">3 000</text><polyline points');
garde('mutant : dessin déformé (proportions libres)', H, c => !/preserveAspectRatio/.test(c), 'role="img" aria-label="Valeur estimée cumulée', 'preserveAspectRatio="none" role="img" aria-label="Valeur estimée cumulée');
garde('mutant : valeur de courbe en couleur dure', H, c => /\.mini \.fin b\{[^}]*color:var\(--t-text\)/.test(css(c)), 'font-variant-numeric:tabular-nums;color:var(--t-text)}\n.mini polyline', 'font-variant-numeric:tabular-nums;color:#34D399}\n.mini polyline');
garde('mutant : Top 3 présent', H, SANS_TOP3, '<details class="aide">', '<div class="bloc"><div class="lib">Top 3 des décisions les plus rentables</div></div><details class="aide">');
garde('mutant : bloc retour sur abonnement affiché sans prix', H, ABO, '<span class="etiq">Sans prix d\'abonnement</span>', '<span class="etiq">Sans prix d\'abonnement</span>'.replace('<span', '<div class="bloc" data-bloc="abonnement"><div class="lib">Retour sur abonnement</div></div><span'));
garde('mutant : bloc retour sur abonnement sans donnée de prix', H, ABO, ' data-prix="250" data-debut="2026-07-01"', '');
garde('mutant : le prix réel d\'un client en dur', H, c => !/399/.test(nu(c)), 'HT par mois', 'HT par mois, 399');
garde('mutant : coût cumulé faux', H, c => CADRES_COMPLETS.filter(e => e !== 'Sans prix d\'abonnement').every(e => /<div class="gros3" data-cout="1500">1 500 €/.test(cadre(c, e))), '<div class="gros3" data-cout="1500">1 500 €', '<div class="gros3" data-cout="1500">1 400 €');
garde('mutant : retour sur abonnement avec un pourcentage', H, SANS_RAPPORT, 'ne se comparent pas un à un au coût.', 'ne se comparent pas un à un au coût : 480 %.');
garde('mutant : retour sur abonnement « rentabilisé »', H, SANS_RAPPORT, 'ne se comparent pas un à un au coût.', 'ne se comparent pas un à un au coût. Abonnement rentabilisé.');
garde('mutant : retour sur abonnement avec la somme des leviers', H, SANS_RAPPORT, '<div class="face">', '<div class="sous">Total 12 480 €</div><div class="face">');
garde('mutant : cadre « Provisoire » réintroduit dans le bloc retour', H, SANS_RAPPORT, '<div class="face">', '<div class="provb">Provisoire</div><div class="face">');
garde('mutant : un montant de levier du bloc retour diffère du rectangle', H, c => FACE(c, 'Jour 390'), '<span class="lb">Renforts</span><b>7 200 €</b>', '<span class="lb">Renforts</span><b>7 300 €</b>');
garde('mutant : un levier du bloc retour sans sa nature', H, c => FACE(c, 'Jour 390'), '<b>1 480 €</b><span class="nat">baisse constatée</span>', '<b>1 480 €</b><span class="nat">estimés</span>');
garde('mutant : titre des leviers qui sonne comme décembre', H, c => cadre(c, 'Jour 390').includes('<div class="lib">Valeur estimée par levier, depuis le début</div>'), '<div class="lib">Valeur estimée par levier, depuis le début</div>', '<div class="lib">Valeur estimée par levier, décembre 2026 en cours</div>');
garde('mutant : « ce mois-ci » de Baisses traitées répète la nature', H, c => lev(c)['Baisses traitées'].mois === 'Ce mois-ci : 160 €', '<span class="mm">Ce mois-ci : 160 €</span>', '<span class="mm">Ce mois-ci : baisse constatée 160 €</span>');
garde('mutant : contenu des rectangles centré verticalement', H, ALIGNE_HAUT, 'justify-content:flex-start;gap:2px;min-width:0;min-height:56px', 'justify-content:center;gap:2px;min-width:0;min-height:56px');
garde('mutant : contenu des rectangles réparti (space-between)', H, ALIGNE_HAUT, 'justify-content:flex-start;gap:2px;min-width:0;min-height:56px', 'justify-content:space-between;gap:2px;min-width:0;min-height:56px');
garde('mutant : étirement réintroduit (la carte des courbes s\'aligne sur Opportunités)', H, NATUREL, '.d .duo{flex-direction:row;align-items:flex-start}', '.d .duo{flex-direction:row}');
garde('mutant : minimum de 232 px gardé au bureau', H, NATUREL, '.d .courbes{min-height:0}', '');
garde('mutant : valeur sur la même ligne que les mois (colonne remplacée par une rangée)', H, NATUREL, '.mini .trace{display:flex;flex-direction:column;gap:2px}', '.mini .trace{display:flex;flex-direction:row;gap:2px}');
garde('mutant : valeur placée après les mois', H, ORDRE_MINI, '<div class="ax"><span>juil.</span><span>déc.</span></div>', '<div class="fin" data-fin="1"><b>1 €</b><span>estimés</span></div><div class="ax"><span>juil.</span><span>déc.</span></div>');
garde('mutant : le dessin passe au-dessus de la valeur', H, ORDRE_MINI, '<div class="trace"><div class="fin" data-fin="7200"><b>7 200 €</b><span>estimés</span></div><svg', '<div class="trace"><svg');
garde('mutant : avis du conseiller qui classe les natures', H, c => !/principalement|la plus lourde/i.test(bloc(c, 'conseiller')), 'Vos décisions validées portent sur quatre leviers', 'Vos gains proviennent principalement de Renforts, la plus lourde');
garde('mutant : lien vers le Journal retiré', H, c => cadre(c, 'Jour 390').includes('data-bloc="journal"'), 'data-bloc="journal"', 'data-bloc="x"');
garde('mutant : un « + » devant un montant estimé du registre', H, SANS_PLUS, '<span class="v">450 € estimés</span>', '<span class="v">+450 € estimés</span>');
garde('mutant : un « + » dans un autre état de la maquette', H, SANS_PLUS, 'Afficher plus', 'Afficher plus +120 €');
garde('mutant : un montant de Baisses traitées sans « baisse constatée »', H, FORME, '<span class="v">baisse constatée 160 €</span>', '<span class="v">160 € estimés</span>');
garde('mutant : une valeur de ligne sans « estimés »', H, FORME, '<span class="v">450 € estimés</span>', '<span class="v">450 €</span>');
garde('mutant : étiquette du levier réintroduite sur la ligne', H, c => !/<span class="c">/.test(c), '<span class="f">Renfort appliqué', '<span class="f"><span class="c">Renforts</span>Renfort appliqué');
garde('mutant : colonne montant à 390 (trois colonnes)', H, MEP, '.ev{grid-template-columns:52px minmax(0,1fr)}', '.ev{grid-template-columns:52px minmax(0,1fr) auto}');
garde('mutant : montant à droite à 390', H, MEP, '.ev .v{grid-column:2;text-align:left;white-space:normal}', '.ev .v{grid-column:2;text-align:right;white-space:normal}');
garde('mutant : règle propre à 320 réintroduite', H, MEP, '.d .ev{grid-template-columns', '.m320 .ev{grid-template-columns:52px minmax(0,1fr)}\n.d .ev{grid-template-columns');
garde('mutant : bureau sans colonne montant', H, MEP, '.d .ev{grid-template-columns:52px minmax(0,1fr) auto}', '.d .ev{grid-template-columns:52px minmax(0,1fr)}');
garde('mutant : le filtre laisse passer un autre levier', H, c => lignes(c, 'Filtre Renforts').every(r => r.levier === 'Renforts'), 'Renforts, du plus récent au plus ancien</div><div class="chrono">', 'Renforts, du plus récent au plus ancien</div><div class="chrono"><div class="ev" data-levier="Baisses traitées"><span class="h">20:00</span><span class="f">x</span><span class="v">1 € estimés</span></div>');
garde('mutant : source des décisions indisponible affichée avec des montants', H, c => !/class="puce/.test(cadre(c, 'Décisions indisponibles')), '<b>Source indisponible :</b> décisions.', '<button type="button" class="puce" aria-pressed="false"><span class="lb">x</span></button><b>Source indisponible :</b> décisions.');
garde('mutant : opportunités indisponibles affichées « 0 »', H, c => !/data-nb/.test(cadre(c, 'Opportunités indisponibles')), '<b>Source indisponible :</b> opportunités.', '<div class="gros2" data-nb="0">0</div><b>Source indisponible :</b> opportunités.');
garde('mutant : fuseau introuvable affiche quand même des leviers', H, c => !/class="puce/.test(cadre(c, 'Fuseau introuvable')), 'le fuseau de la station est introuvable', 'le fuseau de la station est introuvable<button type="button" class="puce"></button>');
garde('mutant : mot « gains » dans le texte', H, c => !/\bgains?\b/i.test(nu(corps(c)).replace(/pas un gain/g, '')), 'ils ne s\'additionnent pas.', 'vos gains par levier.');
garde('mutant : marque ™', H, c => !/™/.test(c), '<div class="titre">Capital NEXUS</div>', '<div class="titre">Capital NEXUS™</div>');
garde('mutant : emoji', H, c => !/[\u{1F300}-\u{1FAFF}]/u.test(nu(c)), '<span class="lb">Renforts</span>', '<span class="lb">💎 Renforts</span>');
garde('mutant : tiret cadratin', H, c => !/—/.test(nu(c)), 'Afficher plus', 'Afficher — plus');
garde('mutant : nom réel de station', H, c => !/Vito/i.test(nu(c)), '<div class="idj">Station A</div>', '<div class="idj">Station Vito</div>');
garde('mutant : image liée', H, c => !/<img\b|src=/.test(c), '<header class="eh">', '<header class="eh"><img src="assets/capital/capital-banniere-jour-800.webp">');
garde('mutant : un bandeau lié par chemin au lieu d\'être embarqué', H, c => (c.match(/--ban:url\(data:image\/webp;base64,/g) || []).length === 4, '--ban:url(data:image/webp;base64,', '--ban:url(assets/x.webp);--y:url(data:image/webp;base64,');
garde('mutant : image du bandeau altérée', H, c => c.includes(fs.readFileSync(path.join(__dirname, 'assets/capital/capital-banniere-nuit-800.webp')).toString('base64')), '--ban:url(data:image/webp;base64,U', '--ban:url(data:image/webp;base64,V');
garde('mutant : le titre dépasse 50 %', H, c => /\.eh \.corps\{[^}]*max-width:50%/.test(css(c)), 'max-width:50%', 'max-width:56%');
garde('mutant : le sous-titre reste dans le bandeau à 320', H, c => /\.m320 \.sstitre\.in\{display:none\}/.test(css(c)), '.m320 .sstitre.in{display:none}', '');
garde('mutant : le sous-titre de dessous n\'apparaît pas à 320', H, c => /\.m320 \.sstitre\.sous\{display:block/.test(css(c)), '.m320 .sstitre.sous{display:block', '.m320 .sstitre.sous{display:none');
garde('mutant : repli du bandeau absent supprimé', H, c => /\.eh\.sans-ban \.ph\{background-image:none\}/.test(css(c)), '.eh.sans-ban .ph{background-image:none}', '');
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
garde('mutant : lien sous 44 px', H, c => /\.lien\{[^}]*min-height:44px/.test(css(c)), '.lien{display:flex;align-items:center;min-height:44px', '.lien{display:flex;align-items:center;min-height:30px');
garde('mutant : hauteur calculée affichée fausse', H, c => c.includes('le registre commence au plus tôt à ' + Math.ceil(hauteurAvantRegistre(390)) + ' px'), 'le registre commence au plus tôt à ' + Math.ceil(hauteurAvantRegistre(390)) + ' px', 'le registre commence au plus tôt à ' + (Math.ceil(hauteurAvantRegistre(390)) - 100) + ' px');
garde('mutant : un minimum déclaré change sans que le nombre affiché suive', H, c => c.includes('le registre commence au plus tôt à ' + Math.ceil(hauteurAvantRegistre(390, c)) + ' px du haut à 390'), '.opp{min-height:100px', '.opp{min-height:180px');
garde('mutant : le bandeau change de hauteur minimale sans que le nombre suive', H, c => c.includes('à ' + Math.ceil(hauteurAvantRegistre(320, c)) + ' px à 320'), 'aspect-ratio:3/1;min-height:112px', 'aspect-ratio:3/1;min-height:160px');
console.log(n + ' épreuves OK');
