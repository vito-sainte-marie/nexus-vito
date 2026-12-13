// RP-1c : conclusion, pistes, plan d'actions, projection du rapport de direction. Module pur NexusRapportDirectionRp1c + vraie mise en page
// (faux PDFLib). Données FICTIVES ; les valeurs attendues sont écrites à la main.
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
const charger = (g, f) => new Function('window', 'global', lire(f))(g, g);

const BRIEF = {
  synthese: 'La station tient son rythme, une priorité sur la marge.',
  lectureDirecteur: 'Marge à surveiller, caisse stable.',
  decisions: [
    { moteur: 'marge', quandAgir: "Aujourd'hui", ceQueJObserve: 'Dix articles vendus sous leur marge de groupe.', pourquoiCelaCompte: 'Marge brute du mois en jeu.', ceQuiManquePourConfirmer: 'Prix d\'achat à confirmer.', limites: 'Prix d\'achat à confirmer.', niveauDeConfiance: 'Moyen', ceQueJeRecommande: 'Réviser le prix de vente des dix articles listés.' },
    { moteur: 'stock', quandAgir: 'Dans les 48 heures', ceQueJObserve: 'Trois références en rupture.', pourquoiCelaCompte: 'Ventes perdues.', ceQuiManquePourConfirmer: 'Aucune réserve identifiée — signal directement mesuré.', niveauDeConfiance: 'Élevé', ceQueJeRecommande: 'Commander les trois références.' },
    { moteur: 'fdj', quandAgir: 'Cette semaine', ceQueJObserve: 'Quart non validé.', pourquoiCelaCompte: 'Résultat FDJ incomplet.', ceQuiManquePourConfirmer: 'Aucune réserve identifiée — signal directement mesuré.', niveauDeConfiance: 'Élevé', ceQueJeRecommande: 'Valider le quart FDJ.' }
  ],
  risquesQualifies: [
    { niveau: 'risque_avere', urgence: 'immediate', statut: 'actif', labelStatut: 'Actif', nonActualise: false, phrase: 'Marge : écart persistant\nLa marge de la catégorie baisse.', actionRecommandee: 'Contrôler les prix.' },
    { niveau: 'exposition', urgence: 'moyenne', statut: 'non_evalue', labelStatut: 'Sans mesure récente', nonActualise: true, phrase: 'Caisse : écart ancien\nDernière mesure ancienne.', actionRecommandee: 'Refaire un audit.' },
    { niveau: 'exposition', urgence: 'faible', statut: 'resolu', labelStatut: 'Résolu', nonActualise: false, phrase: 'Stock : résolu\nPlus de signal.', actionRecommandee: 'Rien.' }
  ]
};
const VUE_OBJ = { droits: { lire: true }, annee: 2026, cartes: [
  { id: 'MAR-BRUTE', titre: 'Marge brute', unite: 'EUR', decimales: 0, cible: 100000, realise: 80000, aFiabiliser: false, phrase: { trajectoire: 'En avance sur la trajectoire de la saison.', projection: 'Objectif atteint à ce rythme.' }, projection: { etat: 'atteint_a_ce_rythme', projete: 105000 } },
  { id: 'FDJ-VOLUME', titre: 'CA FDJ', unite: 'EUR', decimales: 0, cible: 50000, realise: null, aFiabiliser: true, phrase: { trajectoire: 'Réalisé non mesuré : rien à comparer à l\'objectif.', projection: '' }, projection: { etat: 'trop_tot' } }
] };
const MARGE_PLUS = { ecartsLignes: [{ article: 'A', gainPotentiel: 120 }, { article: 'B', gainPotentiel: 80 }] };


const T = x => x == null ? null : String(x).replace(/\s*\/\s*[a-z]+ ?\d*\s*$/i, '');
const nomMoteur = m => ({ marge: 'Marge+', stock: 'Stock', fdj: 'FDJ' }[m] || m);
function R(extra) {
  const g = { console }; g.window = g;
  charger(g, 'nexus-objectifs-moteur.js'); charger(g, 'nexus-brief-objectifs.js'); charger(g, 'nexus-rapport-direction-rp1c.js');
  const o = Object.assign({ brief: BRIEF, t: T, nomMoteur, genereLe: '13/12/2026 à 09:30',
    objectifs: g.NexusBriefObjectifs.texteDuBloc(VUE_OBJ, MARGE_PLUS) }, extra || {});
  return g.NexusRapportDirectionRp1c.construire(o);
}

(async () => {
  // 1. Provenance : chaque phrase imprimée a un champ source, et tient mot pour mot dans le Brief ou dans le bloc des objectifs.
  (function () {
    const r = R();
    assert(r.provenance.length >= 8);
    const brief = JSON.stringify(BRIEF);
    r.provenance.forEach(p => {
      assert(p.source && p.texte, 'phrase sans source');
      if (/^brief\./.test(p.source) && !/vide/.test(p.source)) {
        const morceaux = p.texte.split('\n');
        morceaux.forEach(m => assert(brief.includes(JSON.stringify(m).slice(1, -1)) || BRIEF.risquesQualifies.some(x => x.phrase.includes(m)), 'phrase absente du Brief : ' + m));
      }
    });
    assert(r.provenance.some(p => p.source === 'brief.decisions[0].ceQueJeRecommande'));
    ok('provenance : chaque phrase nomme son champ source et existe dans le Brief');
  })();

  // 2. Horizons : ceux du moteur, aucune échéance inventée, rubrique vide omise.
  (function () {
    const r = R();
    assert.deepStrictEqual(r.plan.map(h => h.horizon), ['Aujourd\'hui et sous 48 heures', 'Cette semaine', 'Dès que possible']);
    assert.deepStrictEqual(r.plan[0].actions.map(a => a.texte), ['Réviser le prix de vente des dix articles listés.', 'Commander les trois références.']);
    assert.deepStrictEqual(r.plan[1].actions.map(a => a.texte), ['Valider le quart FDJ.']);
    assert.strictEqual(r.plan[2].actions.length + r.plan[2].risques.length, 0, 'rubrique « dès que possible » vide');
    assert.strictEqual(r.plan[0].risques.length, 1, 'risque immédiat dans la première rubrique');
    assert(!/\d{1,2}\/\d{2}|\bavant le\b|\bd'ici\b/.test(JSON.stringify(r.plan)), 'aucune échéance inventée');
    ok('horizons du moteur, rubrique vide à part, aucune échéance inventée');
  })();

  // 3. Un risque sans mesure récente n'est pas listé comme actif ; un risque résolu n'apparaît pas.
  (function () {
    const r = R();
    assert(!JSON.stringify(r.plan).includes('écart ancien'), 'le risque non actualisé n\'est pas dans le plan');
    assert.strictEqual(r.sansMesure.length, 1);
    assert.strictEqual(r.sansMesure[0].statut, 'Sans mesure récente');
    assert(!JSON.stringify(r).includes('Plus de signal'), 'risque résolu absent');
    ok('risque périmé en « sans mesure récente », risque résolu écarté');
  })();

  // 4. Projection : phrases citées telles quelles ; « trop tôt » et « non mesuré » cités ; sans droit, rien.
  (function () {
    const r = R();
    assert.strictEqual(r.projection.annee, 2026);
    const t = JSON.stringify(r.projection);
    assert(t.includes('Prévision à ce rythme, fin d\'année : 105 000 €') || t.includes('Prévision à ce rythme, fin d\'année : 105 000 €') || /105.000/.test(t));
    assert(t.includes('Objectif atteint à ce rythme.'));
    assert(t.includes('Non mesuré'), 'réalisé absent écrit « Non mesuré »');
    assert(r.projection.potentiel.texte.includes('Une hypothèse à vérifier, pas un gain'), 'réserve du potentiel reprise');
    assert(/200 € de marge sur 2 articles/.test(r.projection.potentiel.texte.replace(/[  ]/g, ' ')));
    const sans = R({ objectifs: null }); assert.strictEqual(sans.projection, null, 'pas de lecture : rien');
    const g = { console }; g.window = g; charger(g, 'nexus-objectifs-moteur.js'); charger(g, 'nexus-brief-objectifs.js');
    const sansDroit = g.NexusBriefObjectifs.texteDuBloc(Object.assign({}, VUE_OBJ, { droits: { lire: false } }), MARGE_PLUS);
    assert.strictEqual(sansDroit.lisible, false);
    assert.strictEqual(R({ objectifs: sansDroit }).projection, null, 'sans droit de lecture : ni projection ni potentiel');
    const rSD = R({ objectifs: sansDroit });
    assert(!/objectif|projection|cible|trajectoire/i.test(JSON.stringify(rSD.provenance.filter(p => !/potentiel/.test(p.source)))), 'aucune mention des objectifs');
    assert(rSD.potentielSeul && rSD.potentielSeul.texte.includes('Une hypothèse à vérifier, pas un gain'), 'R3 : le potentiel seul, avec sa réserve');
    ok('projection citée telle quelle ; sans droit de lecture, rien du tout');
  })();

  // 5. Aucune décision : la phrase de l'écran ; la conclusion reste.
  (function () {
    const r = R({ brief: Object.assign({}, BRIEF, { decisions: [], risquesQualifies: [] }) });
    assert.strictEqual(r.pistes.length, 0);
    assert.strictEqual(r.aucuneDecision, 'Rien ne nécessite une décision du dirigeant sur cette période.');
    assert.strictEqual(r.conclusion.length, 2);
    ok('sans décision : la phrase de l\'écran, la conclusion reste');
  })();

  // 6. Même entrée, même sortie, hors date et heure.
  (function () {
    const a = R({ genereLe: '13/12/2026 à 09:30' }), b = R({ genereLe: '14/12/2026 à 18:05' });
    a.genereLe = b.genereLe = '';
    assert.deepStrictEqual(a, b);
    ok('deux générations identiques, hors date et heure');
  })();

  // 6 bis. Une phrase que deux champs répètent (cas des moteurs caisse, stock, rappel) n'est retenue qu'une fois, avec sa première source.
  (function () {
    const d = BRIEF.decisions.map(x => Object.assign({}, x)); d[1].ceQueJObserve = d[0].ceQueJeRecommande;
    const r = R({ brief: Object.assign({}, BRIEF, { decisions: d }) });
    const texte = d[0].ceQueJeRecommande;
    assert.strictEqual(r.provenance.filter(p => p.texte === texte).length, 1);
    assert.strictEqual(JSON.stringify(r.plan).split(texte).length - 1 + JSON.stringify(r.pistes).split(texte).length - 1, 1);
    ok('phrase répétée par deux champs : imprimée une seule fois');
  })();

  // 6 ter. Phrases déjà imprimées par la Situation opérationnelle : prérempli, jamais réimprimées ; risque sans urgence : trace, pas de texte.
  (function () {
    const ref = R({ dejaImprimees: ['Deux quarts présentent un écart non expliqué.'], brief: Object.assign({}, BRIEF, { synthese: 'Deux quarts présentent un écart non expliqué.' }) });
    assert(!ref.conclusion.some(x => /Deux quarts/.test(x.texte)), 'phrase déjà imprimée par la Situation : écartée');
    const sans = Object.assign({}, BRIEF, { risquesQualifies: BRIEF.risquesQualifies.concat([{ urgence: null, statut: 'actif', nonActualise: false, phrase: 'Autre : sans urgence\nMotif.', actionRecommandee: 'Voir.' }]) });
    const r = R({ brief: sans });
    assert(r.provenance.some(p => /écarté, urgence absente/.test(p.source) && p.texte === ''));
    assert(!JSON.stringify(r.plan).includes('sans urgence'));
    ok('prérempli par la Situation ; risque sans urgence écarté avec trace');
  })();

  // R3 bis. Sans objectif lisible et sans potentiel : rien. Potentiel mesuré sans écart : rien non plus.
  (function () {
    const g = { console }; g.window = g; charger(g, 'nexus-objectifs-moteur.js'); charger(g, 'nexus-brief-objectifs.js');
    const vide = g.NexusBriefObjectifs.texteDuBloc(Object.assign({}, VUE_OBJ, { droits: { lire: false } }), { ecartsLignes: [] });
    assert.strictEqual(vide.potentiel.present, false);
    const r = R({ objectifs: vide }); assert.strictEqual(r.potentielSeul, null); assert.strictEqual(r.projection, null);
    const nonMesure = g.NexusBriefObjectifs.texteDuBloc(Object.assign({}, VUE_OBJ, { droits: { lire: false } }), null);
    assert.strictEqual(R({ objectifs: nonMesure }).potentielSeul, null);
    assert.strictEqual(R({ objectifs: null }).potentielSeul, null, 'lecture des objectifs en échec : rien');
    assert.strictEqual(R().potentielSeul, null); assert(R().projection.potentiel);
    ok('R3 : potentiel seul seulement si estimé ; sinon rien ; jamais en double');
  })();

  // R1 et R2 : rendu réel.
  {
    const b = Object.assign({}, BRIEF, { risquesQualifies: [{ niveau: 'exposition', urgence: 'moyenne', statut: 'non_evalue', labelStatut: 'Sans mesure récente', nonActualise: true, phrase: 'FDJ : écart ancien\nSans mesure récente : délai de 14 jours dépassé', actionRecommandee: 'Refaire un audit.' }] });
    const jr = { pages: [] }; const gr = contexteMoteur(jr);
    ['nexus-rapport-mensuel.js', 'nexus-objectifs-moteur.js', 'nexus-brief-objectifs.js', 'nexus-rapport-direction-rp1c.js', 'nexus-rapport-direction-pdf.js'].forEach(f => charger(gr, f));
    const rr = gr.NexusRapportDirectionRp1c.construire({ brief: b, t: T, nomMoteur, genereLe: 'x' });
    const c2 = await gr.NexusPdfMoteur.creerRapport({ titre: 'x', entete: { app: 'x', sousTitre: 'y' } });
    gr.NexusRapportDirectionPdf.dessiner(c2, { M: gr.NexusRapportMensuel, nomStation: 'S', mensuel: gr.NexusRapportMensuel.construire([]), carburant: null, fdj: null, dateDonnees: '11/12/2026', genereLe: 'x', rp1c: rr });
    const txt = jr.pages.map(p => corps(p).map(t => t.t).join(' ')).join(' ');
    assert(/FDJ : écart ancien · Sans mesure récente : délai de 14 jours dépassé/.test(txt), 'libellé une seule fois');
    assert(!/Sans mesure récente\s*:?\s*Sans mesure récente/i.test(txt));
    assert(/Niveau de confiance/.test(txt) && !/Confiance\s*(Élevé|Moyen)/.test(txt));
    assert(/Niveau de confiance\s*(élevé|moyen|faible)/.test(txt), 'valeur en minuscules');
    ok('R1 libellé de statut une seule fois, R2 « Niveau de confiance » élevé / moyen');
  }
  {
    const jp = { pages: [] }; const gp = contexteMoteur(jp);
    ['nexus-rapport-mensuel.js', 'nexus-objectifs-moteur.js', 'nexus-brief-objectifs.js', 'nexus-rapport-direction-rp1c.js', 'nexus-rapport-direction-pdf.js'].forEach(f => charger(gp, f));
    const sansObj = gp.NexusBriefObjectifs.texteDuBloc(Object.assign({}, VUE_OBJ, { droits: { lire: false } }), MARGE_PLUS);
    const rp = gp.NexusRapportDirectionRp1c.construire({ brief: BRIEF, t: T, nomMoteur, genereLe: 'x', objectifs: sansObj });
    const c3 = await gp.NexusPdfMoteur.creerRapport({ titre: 'x', entete: { app: 'x', sousTitre: 'y' } });
    gp.NexusRapportDirectionPdf.dessiner(c3, { M: gp.NexusRapportMensuel, nomStation: 'S', mensuel: gp.NexusRapportMensuel.construire([]), carburant: null, fdj: null, dateDonnees: '11/12/2026', genereLe: 'x', rp1c: rp });
    const pg = jp.pages.map(p => corps(p).map(t => t.t));
    const txt = pg.map(l => l.join(' | ')).join(' ## ');
    assert(/\d+\. Potentiel/.test(pg[1].join(' ')), 'sommaire à jour');
    if (process.env.DBG) console.log(txt.split(' ## ').filter(x => /Potentiel/.test(x)).join('\n@@').slice(0, 900));
    assert(txt.replace(/ \| /g, ' ').includes('Une hypothèse à vérifier, pas un gain') && !/Projection et potentiel/.test(txt), 'section Potentiel seule');
    assert(txt.indexOf('Plan d\'actions') < txt.indexOf('Potentiel estimé'), 'à la suite du plan d\'actions');
    ok('R3 : section « Potentiel » seule, sommaire à jour, réserve imprimée');
  }

  // 7. Pages : pas de phrase imprimée deux fois, date et heure imprimées, rubrique vide absente, pas de tiret cadratin.
  (function () {})();
  const journal = { pages: [] }; const g = contexteMoteur(journal);
  charger(g, 'nexus-objectifs-moteur.js'); charger(g, 'nexus-brief-objectifs.js'); charger(g, 'nexus-rapport-mensuel.js'); charger(g, 'nexus-rapport-direction-rp1c.js'); charger(g, 'nexus-rapport-direction-pdf.js');
  const r = g.NexusRapportDirectionRp1c.construire({ brief: BRIEF, t: T, nomMoteur, genereLe: '13/12/2026 à 09:30', objectifs: g.NexusBriefObjectifs.texteDuBloc(VUE_OBJ, MARGE_PLUS) });
  const c = await g.NexusPdfMoteur.creerRapport({ titre: 'Rapport de direction', entete: { app: 'NEXUS · RAPPORT DE DIRECTION', sousTitre: 'Station Fictive' } });
  const M = g.NexusRapportMensuel;
  const mensuel = M.construire([]);
  g.NexusRapportDirectionPdf.dessiner(c, { M, nomStation: 'Station Fictive', mensuel, carburant: null, fdj: null, dateDonnees: '11/12/2026', genereLe: '13/12/2026 à 09:30', rp1c: r });
  const pages = journal.pages;
  const lignes = pages.map(p => corps(p).map(t => t.t.replace(/\s+/g, ' ').trim()));
  const tout = lignes.map(l => l.join(' | ')).join(' ## ');
  (function () {
    ['Conclusion et pistes', 'Plan d\'actions', 'Projection et potentiel'].forEach(s => assert(tout.includes(s), 'section absente : ' + s));
    assert(tout.includes('13/12/2026 à 09:30'), 'date et heure imprimées');
    assert(!/Dès que possible/.test(tout.split('Annexes')[0]), 'rubrique vide non imprimée');
    assert(!tout.includes('—'), 'pas de tiret cadratin');
    assert(!tout.includes('Plan d\'actions : version suivante'), 'la note « version suivante » a disparu');
    ok('pages RP-1c : sections, date et heure, rubrique vide absente, pas de tiret cadratin');
  })();
  (function () {
    // Aucune ligne de lecture identique sur deux pages (en-têtes, pieds et titres de section exclus).
    const vues = new Map();
    const exclu = t => /^(NEXUS|Page \d|Station Fictive|Données au|Rapport de direction|\d+\.? )/.test(t) || t.length < 25;
    pages.forEach((p, i) => corps(p).forEach(t => {
      const s = t.t.replace(/\s+/g, ' ').trim(); if (exclu(s)) return;
      if (vues.has(s) && vues.get(s) !== i) assert.fail('ligne imprimée sur deux pages : ' + s);
      vues.set(s, i);
    }));
    // Et aucune phrase de la conclusion, des pistes ou du plan n'est imprimée deux fois.
    r.provenance.forEach(p => { const k = p.texte.replace(/\s+/g, ' ').trim(); if (k.length < 25) return; const m = tout.split(k).length - 1; assert(m <= 1, 'phrase imprimée ' + m + ' fois : ' + k); });
    ok('aucune phrase imprimée deux fois dans le rapport');
  })();

  // 8. Sommaire : la note « version suivante » n'est écrite que sans RP-1c.
  (function () {
    const j2 = { pages: [] }; const g2 = contexteMoteur(j2);
    charger(g2, 'nexus-rapport-mensuel.js'); charger(g2, 'nexus-rapport-direction-pdf.js');
    return g2.NexusPdfMoteur.creerRapport({ titre: 'x', entete: { app: 'x', sousTitre: 'y' } }).then(c2 => {
      g2.NexusRapportDirectionPdf.dessiner(c2, { M: g2.NexusRapportMensuel, nomStation: 'S', mensuel: g2.NexusRapportMensuel.construire([]), carburant: null, fdj: null, dateDonnees: '11/12/2026', genereLe: 'x' });
      assert(j2.pages.map(p => corps(p).map(t => t.t).join(' ')).join(' ').includes('version suivante du rapport'));
      ok('sans RP-1c, la note « version suivante » reste (repli)');
    });
  })().then(() => {
    // 9. Câblage (lecture du code, comme les épreuves RP-1a) et retouches.
    const brief = lire('NEXUS-Brief-v1.html'), pdf = lire('nexus-rapport-direction-pdf.js');
    assert(/statut: s\.lecture \? s\.lecture\.statut : null/.test(brief) && /nonActualise: s\.lecture/.test(brief), 'statut copié dans risquesQualifies');
    const bloc = brief.slice(brief.indexOf('const [entete, ...reste] = r.phrase.split'), brief.indexOf('const [entete, ...reste] = r.phrase.split') + 1500);
    assert(!/r\.statut|r\.labelStatut|r\.nonActualise/.test(bloc), 'l\'écran « Risques & expositions » ne lit pas les nouveaux champs : il reste inchangé');
    assert(/NexusRapportDirectionRp1c\.construire\(/.test(brief) && /OBJECTIFS_ETAT = d\.indetermine/.test(brief));
    assert(!/NexusRapportDirectionRp1c|nexus-objectifs-ecran/.test(lire('nexus-rapport-direction-moteur.js')), 'ancien moteur intact');
    assert(/NBSP \+ 'quarts'/.test(pdf) && !/NBSP \+ 'q'\)/.test(pdf), 'quarts écrit en entier');
    assert(pdf.includes('terminé, couvert tous les jours et tous ses quarts validés ; sinon partiel, avec sa raison'), 'annexe B : règle complète');
    ok('câblage : statut copié sans changer l\'écran, ancien moteur intact, retouches « quarts » et annexe B');
    console.log(n + ' vérifications passées');
  });
})().catch(e => { console.error(e); process.exit(1); });
