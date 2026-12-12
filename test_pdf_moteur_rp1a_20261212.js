// RP-1a : extensions du moteur PDF (en-tête de tableau répété, sections numérotées, sommaire). Vrai moteur nexus-pdf-moteur.js, faux PDFLib
// qui enregistre chaque texte dessiné (texte, x, y, taille, largeur à métriques Helvetica, page). Données fictives.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8');
let n = 0; const ok = m => { n++; console.log('  ok   ' + m); };
const A4 = { l: 595.28, h: 841.89 }, MARGE = 44;
// ---- Métriques Helvetica (AFM, ASCII) ; gras ≈ +7 % ; autres caractères latins : 556 ----------------------------------------------------
const W = { ' ': 278, '!': 278, '"': 355, '#': 556, '$': 556, '%': 889, '&': 667, "'": 191, '(': 333, ')': 333, '*': 389, '+': 584, ',': 278, '-': 333, '.': 278, '/': 278, ':': 278, ';': 278, '<': 584, '=': 584, '>': 584, '?': 556, '@': 1015,
  A: 667, B: 667, C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, I: 278, J: 500, K: 667, L: 556, M: 833, N: 722, O: 778, P: 667, Q: 778, R: 722, S: 667, T: 611, U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611, '[': 278, '\\': 278, ']': 278, '^': 469, _: 556, '`': 333,
  a: 556, b: 556, c: 500, d: 556, e: 556, f: 278, g: 556, h: 556, i: 222, j: 222, k: 500, l: 222, m: 833, n: 556, o: 556, p: 556, q: 556, r: 333, s: 500, t: 278, u: 556, v: 500, w: 722, x: 500, y: 500, z: 500, '{': 334, '|': 260, '}': 334, '~': 584 };
for (let i = 0; i < 10; i++) W[String(i)] = 556;
const fonte = gras => ({ gras, widthOfTextAtSize: (t, s) => [...String(t)].reduce((a, c) => a + (W[c] || 556), 0) / 1000 * s * (gras ? 1.07 : 1) });
function fauxPdfLib(journal) {
  const nouvellePage = () => { const num = journal.pages.length + 1; const p = { num, textes: [], rects: [], lignes: [] };
    journal.pages.push(p);
    return { drawText(t, o) { p.textes.push({ t: String(t), x: o.x, y: o.y, size: o.size, gras: !!(o.font && o.font.gras), w: o.font.widthOfTextAtSize(String(t), o.size) }); }, drawRectangle(o) { p.rects.push(o); }, drawLine(o) { p.lignes.push(o); }, drawImage() {}, drawSvgPath() {}, getSize: () => ({ width: A4.l, height: A4.h }) }; };
  const doc = { addPage: () => nouvellePage(), async embedFont(f) { return fonte(f === 'HB'); }, getPages: () => journal.pages.map((p, i) => ({ drawText: (t, o) => p.textes.push({ t: String(t), x: o.x, y: o.y, size: o.size, gras: false, w: o.font.widthOfTextAtSize(String(t), o.size), pied: true }), drawLine() {}, drawRectangle() {} })), getPageCount: () => journal.pages.length,
    setTitle(t) { journal.titre = t; }, setAuthor() {}, setSubject() {}, setCreator() {}, setProducer() {}, async save() { return new Uint8Array([37, 80, 68, 70]); } };
  return { PDFDocument: { create: async () => doc }, StandardFonts: { Helvetica: 'H', HelveticaBold: 'HB' }, rgb: () => ({}) };
}
function contexteMoteur(journal) {
  const g = { console: { log() {}, warn() {}, error() {} } }; g.window = g; g.document = {}; g.PDFLib = fauxPdfLib(journal);
  new Function('window', 'global', 'document', 'PDFLib', lire('nexus-pdf-moteur.js'))(g, g, g.document, g.PDFLib);
  return g;
}

const corps = p => p.textes.filter(t => !t.pied);
(async () => {
  const journal = { pages: [] }; const g = contexteMoteur(journal);
  const M = g.NexusPdfMoteur;
  const c = await M.creerRapport({ titre: 'Rapport fictif', entete: { app: 'NEXUS · RAPPORT DE DIRECTION', sousTitre: 'Station Fictive' } });
  c.pageDeGarde({ titre: 'RAPPORT', nomEntreprise: 'Station Fictive', periodeLabel: 'Juillet à décembre 2026', periodeBornes: 'Données fictives' });
  c._nouvellePage();
  c.reserverSommaire();
  c.sectionNumerotee('Évolution globale');
  const cols = [{ cle: 'a', label: 'Indicateur', largeur: 0.5 }, { cle: 'b', label: 'Valeur', largeur: 0.5, align: 'droite' }];
  c.tableau(cols, Array.from({ length: 70 }, (_, i) => ({ a: 'Ligne fictive ' + (i + 1), b: String(i * 10) })));
  c.sectionNumerotee('Carburant');
  c.paragraphe('Texte fictif de la section carburant.');
  c.ancre('Marge carburant', 2);
  c.sectionNumerotee('Annexes');
  c.paragraphe('Méthodes et sources fictives.');
  assert.strictEqual(c.remplirSommaire({ note: 'Maquette fictive.' }), true);
  c.piedDePageToutesPages('NEXUS OS · Rapport fictif');
  const pages = journal.pages;

  // 1. L'en-tête du tableau est redessiné en haut de chaque page où le tableau continue.
  const pagesTableau = pages.filter(p => corps(p).some(t => /^Ligne fictive/.test(t.t)));
  assert.ok(pagesTableau.length >= 2, 'le tableau doit couvrir au moins deux pages (' + pagesTableau.length + ')');
  pagesTableau.forEach(p => assert.ok(corps(p).some(t => t.t === 'Indicateur') && corps(p).some(t => t.t === 'Valeur'), 'en-tête absent page ' + p.num));
  ok('un tableau de 70 lignes sur ' + pagesTableau.length + ' pages : l\'en-tête (Indicateur, Valeur) est dessiné en tête de chacune');

  // 2. Aucune ligne n'est perdue ni dupliquée par le changement de page.
  const lignes = pages.flatMap(p => corps(p)).map(t => t.t).filter(t => /^Ligne fictive/.test(t));
  assert.strictEqual(lignes.length, 70); assert.strictEqual(new Set(lignes).size, 70);
  ok('70 lignes dessinées, aucune perdue ni répétée');

  // 3. Aucune ligne ne chevauche l'en-tête redessiné : le premier texte de ligne est sous celui de l'en-tête.
  pagesTableau.forEach(p => {
    const yEnt = corps(p).find(t => t.t === 'Indicateur').y;
    corps(p).filter(t => /^Ligne fictive/.test(t.t)).forEach(t => assert.ok(t.y < yEnt - 5, 'ligne sur l\'en-tête p' + p.num));
  });
  ok('chaque ligne est sous l\'en-tête de sa page');

  // 4. Sections numérotées : 1, 2, 3, chacune en haut d'une page ; sommaire rempli avec les bons numéros de page.
  const titre = (re) => { const p = pages.find(x => x.num > 2 && corps(x).some(t => re.test(t.t))); return p && p.num; };
  const pEvo = titre(/^1\. Évolution globale$/), pCarb = titre(/^2\. Carburant$/), pAnn = titre(/^3\. Annexes$/);
  assert.ok(pEvo && pCarb && pAnn, 'sections numérotées absentes');
  assert.ok(pEvo < pCarb && pCarb < pAnn, 'pages ' + [pEvo, pCarb, pAnn] + ' / ' + pages.map(p => p.num + ':' + corps(p).slice(0,2).map(t=>t.t).join('~')).join(' ; '));
  const sommaire = pages.find(p => corps(p).some(t => t.t === 'Sommaire'));
  assert.strictEqual(sommaire.num, 2, 'le sommaire est la page réservée juste après la couverture');
  const txt = sommaire.textes.map(t => t.t);
  [['1. Évolution globale', pEvo], ['2. Carburant', pCarb], ['3. Annexes', pAnn]].forEach(([titreS, num]) => {
    const i = txt.indexOf(titreS); assert.ok(i >= 0, 'entrée de sommaire absente : ' + titreS); assert.strictEqual(txt[i + 1], 'p. ' + num, 'mauvais numéro de page pour ' + titreS);
  });
  assert.ok(txt.includes('Marge carburant'), 'l\'ancre de niveau 2 figure au sommaire');
  ok('sommaire : trois sections numérotées avec leur page réelle (' + [pEvo, pCarb, pAnn].join(', ') + '), ancre de niveau 2 incluse');

  // 5. Pied de page numéroté sur toutes les pages, aucun texte hors de la marge.
  pages.forEach(p => assert.ok(p.textes.some(t => t.pied && t.t === 'Page ' + p.num + ' / ' + pages.length), 'pied manquant p' + p.num));
  const fautes = [];
  pages.forEach(p => p.textes.forEach(t => { if (t.x < MARGE - 0.5 || t.x + t.w > A4.l - MARGE + 0.5) fautes.push(p.num + ' ' + t.t); }));
  assert.deepStrictEqual(fautes, []);
  ok('« Page n / ' + pages.length + ' » sur chaque page, aucun texte hors de la marge');

  // 6. Compatibilité : repeterEntete = false rétablit l'ancien comportement (en-tête une seule fois).
  const j2 = { pages: [] }; const g2 = contexteMoteur(j2);
  const c2 = await g2.NexusPdfMoteur.creerRapport({ titre: 'x' });
  c2.tableau(cols, Array.from({ length: 70 }, (_, i) => ({ a: 'Ligne ' + i, b: '1' })), { repeterEntete: false });
  assert.strictEqual(j2.pages.filter(p => p.textes.some(t => t.t === 'Indicateur')).length, 1);
  ok('repeterEntete: false : en-tête une seule fois (ancien comportement)');

  // 7. Un tableau court sur une seule page : comportement inchangé (un seul en-tête).
  const j3 = { pages: [] }; const g3 = contexteMoteur(j3);
  const c3 = await g3.NexusPdfMoteur.creerRapport({ titre: 'x' });
  c3.tableau(cols, [{ a: 'A', b: '1' }, { a: 'B', b: '2' }]);
  assert.strictEqual(j3.pages.length, 1); assert.strictEqual(j3.pages[0].textes.filter(t => t.t === 'Indicateur').length, 1);
  ok('tableau court : une page, un seul en-tête');
  // 8. ligneCle : le trait de séparation passe SOUS la ligne de base de sa ligne (jamais à mi-hauteur), valeur courte et valeur longue.
  const j4 = { pages: [] }; const g4 = contexteMoteur(j4);
  const c4 = await g4.NexusPdfMoteur.creerRapport({ titre: 'x' });
  c4.ligneCle('Fiabilité', 'Moyenne');
  c4.ligneCle('Chiffre d\'affaires à sécuriser', 'Une valeur volontairement très longue qui ne tient pas à droite du libellé et passe donc sous celui-ci sur toute la largeur utile, deux lignes au moins.');
  const p4 = j4.pages[0];
  assert.strictEqual(p4.lignes.length, 2);
  p4.lignes.forEach(l => {
    const dessus = p4.textes.filter(tx => tx.y > l.start.y - 0.01 && tx.y - l.start.y < 30);
    assert.ok(dessus.length >= 1);
    dessus.forEach(tx => assert.ok(l.start.y <= tx.y - 3, `trait à y=${l.start.y.toFixed(1)} pas sous la ligne de base ${tx.y.toFixed(1)} de « ${tx.t.slice(0, 25)} »`));
  });
  ok('ligneCle : chaque trait est au moins 3 pt sous la ligne de base du texte qui le précède (plus de libellé barré)');
  // 9. V1 : le saut de ligne explicite d'une cellule survit à l'assainissement WinAnsi : montant et « partiel » à deux hauteurs différentes.
  const j5 = { pages: [] }; const g5 = contexteMoteur(j5);
  const c5 = await g5.NexusPdfMoteur.creerRapport({ titre: 'x' });
  c5.tableau([{ cle: 'a', label: 'Indicateur', largeur: 0.5 }, { cle: 'b', label: 'Décembre', largeur: 0.5, align: 'droite' }], [{ a: 'FDJ', b: '21 890 €\npartiel 11/31' }]);
  const tx5 = j5.pages[0].textes;
  const montant = tx5.find(t => t.t === '21 890 €'), partiel = tx5.find(t => t.t === 'partiel 11/31');
  assert.ok(montant && partiel, 'deux textes distincts : ' + tx5.map(t => t.t).join(' | '));
  assert.ok(montant.y - partiel.y >= 8, 'deux hauteurs différentes');
  ok('cellule : montant et « partiel » sont deux textes dessinés à deux hauteurs différentes');
  // 10. V2 : un sous-titre sans place pour ses deux premières lignes passe à la page suivante.
  const j6 = { pages: [] }; const g6 = contexteMoteur(j6);
  const c6 = await g6.NexusPdfMoteur.creerRapport({ titre: 'x' });
  while (c6.espaceDisponible() > 60) c6.paragraphe ? c6.paragraphe('Texte fictif de remplissage.') : c6.sousTitre('x');
  c6.sousTitre('D. Dates des données');
  const st = j6.pages.find(p => p.textes.some(t => t.t === 'D. Dates des données'));
  assert.ok(st.num === 2 || st.textes.find(t => t.t === 'D. Dates des données').y > 44 + 44, 'sous-titre jamais seul en bas de page');
  ok('sous-titre : jamais seul en bas de page');
  console.log('\n' + n + ' épreuves passées');
})().catch(e => { console.error('KO', e.stack || e.message); process.exit(1); });
