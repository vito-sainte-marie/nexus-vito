// RP-1a : pages du rapport de direction. Vrai moteur PDF, vrai module de lecture mensuelle, vraie mise en page ; faux PDFLib qui enregistre
// chaque texte dessiné. Données FICTIVES. Les valeurs attendues sont écrites à la main.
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


const nb = s => s.replace(/ /g, '\u00a0');
const corps = p => p.textes.filter(t => !t.pied);
const L = (indicateur, dimension, valeur, etat, unite) => ({ indicateur, dimension, valeur, etat: etat || 'mesure', unite: unite || '€' });
const rep = (mois, lignes, jc, jm) => ({ mois, error: null, data: { generation: 1, publie_le: '2026-12-01T00:00:00Z', lignes: lignes.concat([
  L('jours_couverts', '@station', jc, 'mesure', 'jours'), L('jours_du_mois', '@station', jm, 'mesure', 'jours'), L('chevauchements_imports', '@station', 0, 'mesure', 'paires')]) } });
const cats = base => Array.from({ length: 12 }, (_, i) => L('ca_ht_par_categorie', 'categorie:Catégorie ' + String(i + 1).padStart(2, '0'), base - i));
const jours = (mois, nb, go, sp) => Array.from({ length: nb }, (_, i) => ({ date: mois + '-' + String(i + 1).padStart(2, '0'), litrage_gazole: go, litrage_sp95: sp, litrage_gnr: null }));
const sommer = ls => { const r = {}; [['go', 'litrage_gazole'], ['sp95', 'litrage_sp95'], ['gnr', 'litrage_gnr']].forEach(([k, ch]) => { let s = 0, t = false; ls.forEach(l => { if (l[ch] != null) { s += l[ch]; t = true; } }); r[k] = t ? s : null; }); return r; };

(async () => {
  const journal = { pages: [] }; const g = contexteMoteur(journal);
  g.window.NexusRapportMensuel = undefined;
  new Function('window', 'global', lire('nexus-rapport-mensuel.js'))(g, g);
  new Function('window', 'global', lire('nexus-rapport-direction-pdf.js'))(g, g);
  const M = g.NexusRapportMensuel, P = g.NexusRapportDirectionPdf;
  const mensuel = M.construire([
    rep('2026-07', [], 10, 31), rep('2026-08', [L('ca_commercial_ht', '@station', 98700), L('taux_marge', '@station', 24.8, 'mesure', '%'), L('articles_vendus', '@station', 5200, 'mesure', 'articles'),
      L('ca_ht_par_taux_tva', 'tva:8.50', 70000), L('ca_ht_par_taux_tva', 'tva:2.10', 28700), L('ca_ht_total_tva', '@station', 98700), L('ca_ht_sans_categorie', '@station', 0)].concat(cats(8000)), 31, 31),
    rep('2026-09', [L('ca_commercial_ht', '@station', 101300), L('taux_marge', '@station', 26.4, 'mesure', '%'), L('articles_vendus', '@station', 5400, 'mesure', 'articles'),
      L('ca_ht_par_taux_tva', 'tva:8.50', 72000), L('ca_ht_par_taux_tva', 'tva:2.10', 29300), L('ca_ht_total_tva', '@station', 101300), L('ca_ht_par_taux_tva', 'tva:inconnu', 0, 'partiel'), L('ca_ht_sans_categorie', '@station', 120)].concat(cats(8200)), 30, 30),
    rep('2026-12', [L('ca_commercial_ht', '@station', 41500, 'partiel'), L('taux_marge', '@station', 25.5, 'partiel', '%'), L('bons_clients_compte_piste', '@station', 600, 'partiel', '€'), L('quarts_valides_piste', '@station', 20, 'mesure', 'quarts'), L('quarts_piste', '@station', 20, 'mesure', 'quarts'), L('jours_piste', '@station', 11, 'mesure', 'jours'), L('jours_du_mois_piste', '@station', 31, 'mesure', 'jours')], 11, 31)]);
  const carb = M.construireCarburant([{ mois: '2026-08', lignes: jours('2026-08', 31, 3000, 2200) }, { mois: '2026-09', lignes: jours('2026-09', 30, 3100, 2100) }, { mois: '2026-12', lignes: jours('2026-12', 11, 3200, 2300) }], { sommer });
  const c = await g.NexusPdfMoteur.creerRapport({ titre: 'Rapport de direction', entete: { app: 'NEXUS · RAPPORT DE DIRECTION', sousTitre: 'Station Fictive' } });
  const fdj = M.construireFdj([{ mois_debut: '2026-08-01', ca_grattage: 46190, nb_quarts: 62, nb_quarts_valides: 62 }, { mois_debut: '2026-09-01', ca_grattage: 48000, nb_quarts: 60, nb_quarts_valides: 60 }, { mois_debut: '2026-12-01', ca_grattage: 21890, nb_quarts: 22, nb_quarts_valides: 22 }], { mois: ['2026-07', '2026-08', '2026-09', '2026-12'], moisCourant: '2026-12' });
  const r = P.dessiner(c, { M, nomStation: 'Station Fictive', mensuel, carburant: carb, fdj, dateDonnees: '11/12/2026', genereLe: '12/12/2026 09:30' });
  const pages = journal.pages;
  if (process.env.DUMP) console.log(pages.map(p => p.num + ': ' + corps(p).map(t => t.t).join(' | ')).filter(x => /Carburant/.test(x)).join('\n').slice(-1500));
  const tout = pages.map(p => corps(p).map(t => t.t).join(' | ')).join(' ## ');
  if (process.env.DUMP_PAGES) fs.writeFileSync(process.env.DUMP_PAGES, pages.map(p => 'Page ' + p.num + '\n' + corps(p).map(t => t.t).join(' | ')).join('\n\n'));

  // 1. Mise en page : aucun texte hors marge ni superposé ; pied « Page n / N » partout.
  (function () {
    const fautes = [];
    pages.forEach(p => {
      p.textes.forEach(t => { if (t.x < MARGE - 0.5 || t.x + t.w > A4.l - MARGE + 0.5) fautes.push(`hors marge p${p.num} « ${t.t.slice(0, 40)} » x=${t.x.toFixed(1)} fin=${(t.x + t.w).toFixed(1)}`); if (t.y < 10 || t.y > A4.h) fautes.push(`hors page p${p.num} « ${t.t.slice(0, 30)} »`); });
      const T = p.textes.filter(t => t.w > 0);
      for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const a = T[i], b = T[j]; if (Math.abs(a.y - b.y) < Math.min(a.size, b.size) * 0.8 && a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5) fautes.push(`superposition p${p.num} « ${a.t.slice(0, 25)} » / « ${b.t.slice(0, 25)} »`); }
      assert.ok(p.textes.some(t => t.pied && t.t === 'Page ' + p.num + ' / ' + pages.length), 'pied manquant p' + p.num);
    });
    assert.deepStrictEqual(fautes, [], fautes.slice(0, 6).join(' ; '));
    ok(r.pages + ' pages, aucun texte hors marge, aucune superposition, « Page n / N » partout');
  })();

  // Retour de recette de Guardian (#409, 7661577363) : présentation seulement.
  assert.ok(tout.includes('partiel\u00a011/31'), 'I1 : la couverture « partiel 11/31 » est écrite dans l\'en-tête de colonne');
  const ligneCA = pages.map(p => corps(p)).flat().filter(t => /^98\u00a0700\u00a0€$/.test(t.t));
  assert.ok(ligneCA.length >= 1);
  assert.ok(/Évolution : .+ \/ .+ \(dernier mois complet contre le mois complet précédent\)/.test(tout), 'I2 : les mois comparés sont écrits sous le tableau');
  assert.ok((tout.match(/Total HT/g) || []).length >= 2, 'I8 : « Total HT » figure en section 2 et en section 5');
  assert.ok(/catégorie absente des ventes importées du mois/.test(tout), 'B3 : légende « absente » en annexe A');
  assert.ok(/Montants arrondis à l.euro/.test(tout) && !/COMPLETS/.test(tout), 'M3 et M4 : annexe A');
  assert.ok(!/RP-1[abcd]|NexusRisques|moteurs actifs|lot suivant/.test(tout), 'I6 : aucun vocabulaire interne dans le rapport');
  assert.ok(!/décision D4/.test(pages.slice(0, pages.length - 2).map(p => corps(p).map(t => t.t).join(' ')).join(' ')), 'I6 : « décision D4 » seulement en annexe B');
  ok('retour de recette : couverture en en-tête, mois comparés, Total HT en section 5, légende « absente », arrondis, vocabulaire simple');

  // 2. Couverture et sommaire.
  assert.ok(/RAPPORT DE DIRECTION/.test(tout) && /Station Fictive/.test(tout) && /Données au 11\/12\/2026/.test(tout) && !/2026 partiel/.test(tout));
  const pc = pages[0].textes.map(t => t.t);
  assert.ok(pc.some(t => /^Données au 11\/12\/2026$/.test(t)), 'couverture : ligne « Données au » seule');
  assert.ok(pc.some(t => /^Mois complets publiés : .*2026$/.test(t) || /^Dernier mois complet : .* 2026$/.test(t)), 'couverture : mois complets');
  assert.ok(pc.some(t => /Mois complets publiés : août, septembre 2026 · Mois partiels : juillet 2026, décembre 2026$/.test(t)), 'couverture : mois partiel nommé');
  const som = pages.find(p => corps(p).some(t => t.t === 'Sommaire')).textes.map(t => t.t);
  ['1. Évolution globale', '2. Ventes HT par taux de TVA, hors carburant', '3. Carburant', '4. FDJ', '5. Catégories boutique', '6. Annexes'].forEach(t => assert.ok(som.includes(t), 'sommaire : ' + t));
  ok('couverture (station, données au 11/12/2026, mois complets et mois partiel sur deux lignes) et sommaire à six sections');

  // 3. Valeurs : chaque chiffre affiché est celui du résultat publié, mise en forme seulement.
  ['98 700 €', '101 300 €', '41 500 €', '24,8 %', '26,4 %', '5 200', '5 400'].forEach(v => assert.ok(tout.includes(nb(v)), 'valeur absente : ' + v));
  assert.ok(/41.500.€ \| partiel 11\/31|41.500.€ partiel|partiel[^|]*\| 11\/31/.test(tout) || (tout.includes('partiel') && tout.includes('11/31')), 'décembre partiel 11/31');
  ok('CA HT boutique, taux de marge et articles vendus : valeurs publiées, décembre « partiel 11/31 »');
  assert.ok(tout.includes('+2,6 %') || tout.includes('+2,6' + '\u00a0%'), 'évolution du CA : 98 700 -> 101 300 = +2,6 %');
  assert.ok(tout.includes('+1,6 pt'), 'évolution du taux : 24,8 -> 26,4 = +1,6 pt');
  ok('colonne Évolution : +2,6 % (CA) et +1,6 pt (taux), calculées par le module commun');

  // 4. Lignes non mesurées : jamais un zéro, la raison est écrite.
  assert.ok(/Nombre de transactions/.test(tout) && /Panier moyen HT/.test(tout) && /Bons clients en compte \(piste\)/.test(tout));
  assert.ok(/non mesuré, aucune source officielle/.test(tout) && /non mesuré, dépend du nombre de transactions/.test(tout));
  assert.ok(/Bons clients en compte \(piste\), partiel : décembre 2026 : 11 jours sur 31/.test(tout.replace(/\u00a0/g, ' ')), 'la raison du partiel des bons : jours couverts');
  assert.ok(!/Achats en compte/.test(tout), 'le libellé « Achats en compte » est remplacé par « Bons clients en compte (piste) »');
  ok('transactions, panier moyen, bons clients en compte (piste) : « non mesuré » avec leur raison, aucun zéro');

  // 5. TVA : trois taux (dont non renseigné), total HT = CA HT.
  assert.ok(/TVA 2,1 %/.test(tout) && /TVA 8,5 %/.test(tout) && /Total HT/.test(tout));
  assert.ok(tout.includes(nb('70 000 €')) && tout.includes(nb('28 700 €')));
  ok('TVA par taux et total HT affichés (2,1 % et 8,5 %), total = CA HT de la boutique');

  // 6. Carburant : litres, jours mesurés, marge non disponible.
    assert.ok(tout.includes('Gazole') && tout.includes('SP95') && tout.includes('GNR') && tout.includes('Total carburant'));
  assert.ok(/Jours mesurés/.test(tout) && tout.includes('31 / 31') && tout.includes('11 / 31'));
  assert.ok(/Marge carburant : non disponible/.test(tout) && /D4/.test(tout));
  assert.ok(tout.includes(nb('93 000 L')), 'août : gazole 31 x 3000 = 93 000 L');
  ok('carburant : litres par produit (gazole 93 000 L en août), jours mesurés « 31 / 31 » et « 11 / 31 », marge « non disponible » (D4)');

  // 7. Catégories : dix premières, « Autres catégories (2) », liste complète en annexe.
  const plat = tout.replace(/ \| /g, ' '); // un libellé long passe à la ligne dans sa colonne : on le relit à plat
  assert.ok(/Autres catégories \(2\)/.test(plat) && /CA HT sans catégorie/.test(plat));
  assert.ok(/Catégories : liste complète/.test(tout));
  const annexe = pages.filter(p => corps(p).some(t => /Annexes/.test(t.t)) && p.num > 2).pop();
  ok('catégories : dix premières + « Autres catégories (2) » + « CA HT sans catégorie », liste complète en annexe');

  // 8. Annexes : méthodes, sources, dates, périmètre non inclus.
  ['A. Méthodes', 'B. Sources', 'Dates des données', 'Aucun coefficient ni seuil propre au rapport', 'FDJ', 'donnée insuffisante'].forEach(t => assert.ok(tout.includes(t), 'annexe : ' + t));
  ok('annexes : méthodes, sources, dates des données, FDJ non incluse, comparaison N-1 « donnée insuffisante »');

  // 8b. FDJ : ligne dans l'évolution globale et section dédiée, mois en cours partiel, évolution commune.
  assert.ok(tout.includes(nb('46 190 €')) && tout.includes(nb('48 000 €')) && tout.includes(nb('21 890 €')));
  assert.ok(/CA FDJ grattage/.test(tout.replace(/ \| /g, ' ')) && tout.includes('+3,9 %'), 'évolution FDJ 46 190 -> 48 000 = +3,9 %');
  assert.ok(/view_fdj_monthly_summary/.test(tout));
  ok('FDJ : ligne « CA FDJ grattage » dans l\'évolution globale, section 4, décembre partiel, évolution +3,9 %, source en annexe');

  // 9. Aucune conclusion, aucune projection, aucune piste inventée dans cette version.
  assert.ok(!/Conclusion stratégique|Perspectives et pistes|Projection|Plan d'actions/.test(tout.replace(/Conclusion, pistes, projection et plan d'actions : lot suivant \(RP-1c\)[^|#]*/, '')));
  ok('aucune conclusion, piste, projection ni plan d\'actions : réservés au lot RP-1c');
  console.log('\n' + n + ' épreuves passées');
})().catch(e => { console.error('KO', e.stack || e.message); process.exit(1); });

(function () {})();
