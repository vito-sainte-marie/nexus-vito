// Brief RP-0 : rapport PDF. Vrai moteur PDF (nexus-pdf-moteur.js), vraie fonction construireRapportPdf de la page, polices à métriques Helvetica.
// pdf-lib vient d'un CDN : un faux PDFLib ENREGISTRE chaque texte dessiné (texte, x, y, taille, largeur réelle, page). Données fictives.
// Aperçu intégré : navigateur réel (Chromium) à 375 et 1 210 px, thème Jour. Sans Playwright : SKIP de cette partie, sortie 0.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), http = require('http'), vm = require('vm');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { try { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); } catch (e2) { chromium = null; } }
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8'), PAGE = lire('NEXUS-Brief-v1.html');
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
function extraire(nom, asynchrone) { const i = PAGE.indexOf((asynchrone ? '  async function ' : '  function ') + nom + '('); if (i < 0) throw new Error('fonction introuvable : ' + nom); let d = 0, k = PAGE.indexOf('{', i); for (let j = k; j < PAGE.length; j++) { if (PAGE[j] === '{') d++; else if (PAGE[j] === '}' && --d === 0) return PAGE.slice(i, j + 1); } }

// ---- Brief fictif : textes longs (ce qui cassait l'en-tête), signaux dont le détail répète le titre, trois décisions longues ----------
const LONG1 = 'Aucune alerte inventaire critique ouverte, contrôles de caisse à jour sur les quarts du 30/11 ; litrage carburant mesuré au 11/12 sur sept jours, une catégorie boutique en écart confirmé.';
const LONG2 = 'Écarts de caisse confirmés sur deux quarts, inventaire de stock en retard de contrôle depuis le 02/12 et relevé de piste incomplet sur un jour : ces points restent à confirmer avant toute décision.';
const LONG3 = 'Résultat officiel de marge au 30/11 sur vingt et un jours couverts ; boutique et FDJ lus jusqu\'au 11/12 ; couverture partielle du dernier mois, donc comparaison prudente.';
function briefFictif(opt) {
  const o = opt || {};
  const decisions = Array.from({ length: o.nbDecisions || 3 }, (_, i) => ({ decision: `Reprendre le contrôle des écarts de la catégorie fictive ${i + 1}`, pourquoi: (`Raison fictive ${i + 1} : ` + 'le rythme constaté sur les derniers jours dépasse le seuil retenu et la dernière vérification date de plus de sept jours, ce qui justifie un point avec l\'équipe avant la fin de la semaine. ').repeat(o.repetitions || 2) }));
  return {
    periodeLabel: 'Période analysée : 10 nov. – 30 nov.', periodeAffichage: { debut: '2026-11-10', fin: '2026-11-30' },
    lectures: { performance: { resume: LONG1 }, maitrise: { resume: LONG2 }, fiabilite: { resume: LONG3 } },
    impact: { confianceGlobale: 'Moyenne (fictive)', natures: [{ libelle: 'Marge récupérable', qualif: 'estime', total: 1234.5 }, { libelle: 'Écarts de caisse', qualif: 'reel', total: 56 }] },
    synthese: 'Synthèse fictive : ' + 'la station tient son rythme, avec deux points de vigilance sur la caisse et le stock. '.repeat(3),
    axes: [{ nom: 'Carburants', valeur: null, confiance: 'RÉEL', statut: 'À surveiller', lecture: { donnees: { dateVentes: '2026-12-11', date: '2026-12-10' } } }, { nom: 'Boutique', valeur: null, confiance: 'RÉEL', statut: 'Stable', lecture: { donnees: { date: '2026-12-11' } } }, { nom: 'Marge boutique', valeur: null, confiance: 'RÉEL', statut: 'Sous la cible', lecture: { donnees: { date: '2026-11-30' } } }, { nom: 'Opérations', valeur: null, confiance: 'INSUFFISANT', statut: 'x' }],
    forces: [{ titre: 'Volumes carburant en hausse', detail: 'Volumes carburant en hausse' }],
    watchlist: [{ action: 'Inventaire de stock en retard de contrôle', pourquoi: 'Inventaire de stock en retard de contrôle' }, { action: 'Écart de caisse à confirmer', pourquoi: 'Deux quarts présentent un écart non expliqué ; confirmer avec le manager.' }],
    decisions,
  };
}
async function produire(brief) {
  const journal = { pages: [] }; const g = contexteMoteur(journal);
  g.BRIEF = brief; g.STATION_CONFIG = { station_nom: 'Station Fictive' }; g.NexusImpactNatures = { MESSAGE_VIDE: 'Aucun impact chiffré.' }; g.nexusChargerPdf = async () => {}; g.NexusPdfMoteur = g.NexusPdfMoteur;
  new Function('window', 'global', lire('nexus-date-donnees.js'))(g, g);
  vm.createContext(g);
  vm.runInContext([extraire('dateDonneesRecente'), extraire('lignesSansRepetition'), extraire('textePdf'), extraire('sansEvolution'), extraire('signauxSituationRapport'), extraire('dessinerSyntheseBrief'), extraire('construireRapportPdf', true), 'this.construire = construireRapportPdf; this.dateRecente = dateDonneesRecente;'].join('\n'), g);
  const r = await g.construire(); return { journal, r, g };
}
const corps = p => p.textes.filter(t => !t.pied);
const lignesPage = p => corps(p).map(t => t.t).join(' | ');

(async () => {
  const { journal, r, g } = await produire(briefFictif());
  const pages = journal.pages;
  // 1. Aucun texte hors de la marge, aucune superposition d'un texte avec un autre sur la même ligne
  (function () {
    const fautes = [];
    pages.forEach(p => {
      p.textes.forEach(t => { if (t.x < MARGE - 0.5 || t.x + t.w > A4.l - MARGE + 0.5) fautes.push(`hors marge p${p.num} « ${t.t.slice(0, 40)} » x=${t.x.toFixed(1)} fin=${(t.x + t.w).toFixed(1)}`); if (t.y < 10 || t.y > A4.h) fautes.push(`hors page p${p.num} « ${t.t.slice(0, 30)} » y=${t.y}`); });
      const T = p.textes.filter(t => t.w > 0);
      for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) {
        const a = T[i], b = T[j]; if (Math.abs(a.y - b.y) < Math.min(a.size, b.size) * 0.8 && a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5) fautes.push(`superposition p${p.num} « ${a.t.slice(0, 25)} » / « ${b.t.slice(0, 25)} »`);
      }
    });
    assert.deepStrictEqual(fautes, [], fautes.slice(0, 5).join(' ; '));
    ok(`PDF produit : ${pages.length} pages, aucun texte hors de la marge ni hors page, aucune superposition (les trois lectures longues de la page 2 sont à la ligne sous leur libellé)`);
  })();
  // 2. Les trois lectures longues sont complètes : tout leur texte est dessiné, mot pour mot
  (function () {
    const tout = pages.map(p => corps(p).map(t => t.t).join(' ')).join(' ');
    [LONG1, LONG2, LONG3].forEach(L => assert.ok(L.split(' ').every(m => tout.includes(m)), 'texte coupé : ' + L.slice(0, 40)));
    const fragments = pages.flatMap(p => corps(p)).map(t => t.t);
    ['Performance économique', 'Maîtrise opérationnelle', 'Fiabilité des données'].forEach(l => assert.ok(fragments.includes(l), 'libellé ' + l));
    ok('les trois lectures longues sont dessinées en entier (aucun mot perdu)');
  })();
  // 3. Couverture : libellé non doublé, date alignée sur celle de l'écran
  await (async function () {
    const c = lignesPage(pages[0]);
    assert.ok(!/Synthèse du Période|Période analysée/.test(c), 'couverture : libellé doublé : ' + c);
    assert.ok(/Données au 11\/12\/2026|données au 11\/12\/2026/.test(c), 'couverture : date des données de l\'écran (11/12) : ' + c);
    assert.strictEqual(g.dateRecente(briefFictif()), '2026-12-11');
    assert.ok(/données au 11\/12\/2026/.test(journal.titre), 'titre du document : ' + journal.titre);
    const p2 = corps(pages[1]).map(t => t.t).join(' '); assert.ok(/Période analysée : 10 nov\. [-–] 30 nov\. \(période de comparaison des produits\)/.test(p2), 'la période des produits est dite pour ce qu\'elle est');
    const sans = await produire(Object.assign(briefFictif(), { axes: [{ nom: 'X', confiance: 'INSUFFISANT', statut: 'x' }], periodeAffichage: null }));
    assert.ok(/date des données non disponible/.test(lignesPage(sans.journal.pages[0])), 'sans date : dit tel quel');
    ok('couverture : plus de « Synthèse du Période analysée », date des données = celle de l\'écran, période des produits nommée pour ce qu\'elle est');
  })();
  // 4. Signaux : un détail identique au titre n'est pas répété
  (function () {
    const tout = pages.map(p => corps(p).map(t => t.t).join('\n')).join('\n');
    assert.strictEqual((tout.match(/Inventaire de stock en retard de contrôle/g) || []).length, 1, 'signal répété');
    assert.strictEqual((tout.match(/Volumes carburant en hausse/g) || []).length, 1, 'force répétée');
    assert.ok(/Deux quarts présentent un écart non expliqué/.test(tout), 'un détail différent reste affiché');
    ok('signaux et forces : le détail identique au titre n\'est pas répété, un détail différent reste');
  })();
  // 5. Décisions : respiration entre deux décisions ; titre jamais seul en bas de page
  (function () {
    const tit = []; pages.forEach(p => corps(p).forEach(t => { const m = /^(\d)\. Reprendre/.exec(t.t); if (m) tit.push({ p: p.num, y: t.y, i: +m[1] }); }));
    assert.strictEqual(tit.length, 3, 'trois décisions');
    for (let k = 1; k < tit.length; k++) {
      const prec = tit[k - 1], cur = tit[k];
      if (prec.p === cur.p) {
        const dessous = corps(pages[cur.p - 1]).filter(t => t.y < prec.y && t.y > cur.y && !/^\d\. /.test(t.t)).map(t => t.y);
        const dernier = Math.min(...dessous); assert.ok(dernier - cur.y >= 14, `espacement entre les décisions ${k} et ${k + 1} : ${(dernier - cur.y).toFixed(1)} pt`);
      }
    }
    tit.forEach(t => { const suite = corps(pages[t.p - 1]).filter(x => x.y < t.y && x.y > 60); assert.ok(suite.length >= 2, `titre de la décision ${t.i} seul en bas de page ${t.p}`); });
    ok('décisions : respiration entre deux décisions, jamais un titre seul en bas de page');
  })();
  // 6. Aucune page ne porte seulement un reste de paragraphe ; aucune ligne orpheline ni veuve (paragraphe du moteur)
  (function () {
    pages.slice(1).forEach(p => assert.ok(corps(p).filter(t => t.w > 0).length >= 4, `page ${p.num} presque vide : ${lignesPage(p).slice(0, 120)}`));
    ok('aucune page (hors couverture) ne porte moins de quatre lignes de texte');
  })();
  // 7. Veuves et orphelines, directement sur le moteur, pour 1 à 14 lignes de reste sur la page
  await (async function () {
    const fautes = [];
    for (let reste = 0; reste <= 14; reste++) for (const total of [3, 4, 5, 7, 12]) {
      const j = { pages: [] }; const gg = contexteMoteur(j); const c = await gg.NexusPdfMoteur.creerRapport({ titre: 't', entete: { app: 'A', sousTitre: 'S' } }); c._nouvellePage();
      c.y = c.marge + 20 + reste * 13 + 1;  // `reste` lignes tiennent encore sur la page
      const phrase = Array.from({ length: total * 14 }, (_, i) => 'mot' + (i % 9)).join(' ');
      const avant = j.pages.length; c.paragraphe(phrase, { taille: 9.5 });
      const lignes = j.pages.slice(avant - 1).map(p => p.textes.filter(t => t.size === 9.5).length).filter(x => x > 0);
      const nbLignes = lignes.reduce((a, b) => a + b, 0);
      lignes.forEach(x => { if (nbLignes > 1 && x === 1) fautes.push(`reste ${reste}, ${nbLignes} lignes : une ligne seule`); });
    }
    assert.deepStrictEqual(fautes, [], fautes.slice(0, 4).join(' ; '));
    ok('moteur : un paragraphe ne laisse jamais une ligne seule en bas ni en haut de page (15 positions × 5 longueurs)');
  })();
  // 8. Une ligne clé courte garde sa mise en page historique ; une longue passe dessous
  await (async function () {
    const j = { pages: [] }; const gg = contexteMoteur(j); const c = await gg.NexusPdfMoteur.creerRapport({ titre: 't' });
    c.ligneCle('CA FDJ', '12 480,50 €'); c.ligneCle('Marge', 'x '.repeat(120));
    const T = j.pages[0].textes; const courte = T.find(t => t.t === '12 480,50 €'); assert.ok(Math.abs(courte.x + courte.w - (A4.l - MARGE)) < 0.01, 'valeur courte alignée à droite comme avant');
    const longues = T.filter(t => /^x x/.test(t.t)); assert.ok(longues.length >= 2 && longues.every(t => t.x === MARGE && t.x + t.w <= A4.l - MARGE + 0.5), 'valeur longue sous le libellé, dans la marge');
    ok('moteur : ligne clé courte inchangée (valeur à droite), ligne clé longue à la ligne sous son libellé');
  })();
  // 9. Câblage
  (function () {
    const f = extraire('afficherActionsRapportPret'); assert.ok(/ouvrirApercuPdf/.test(f) && !/telechargerPdf\(dernierRapportPdf/.test(f), 'le bouton ouvre l\'aperçu intégré');
    assert.ok(/r === 'affiche'/.test(f) && !/Rapport ouvert\./.test(f), 'le statut ne dit « affiché » que si l\'aperçu s\'est affiché');
    assert.ok(!/Ouvrir \/ enregistrer/.test(PAGE));
    ok('page : « Ouvrir le PDF » ouvre l\'aperçu intégré ; plus de statut « ouvert » sans aperçu réel');
  })();

  // ---- Aperçu intégré, navigateur réel -------------------------------------------------------------------------------------------------
  if (!chromium) { console.log('SKIP — Playwright indisponible : aperçu non joué'); console.log(`\n${n} vérifications passées (navigateur non joué)`); return; }
  const PDF_MIN = '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF';
  const srv = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0].replace(/^\//, ''));
    if (u === 'p') { res.setHeader('content-type', 'text/html; charset=utf-8'); return res.end('<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><script src="nexus-theme.js"></script><style>:root{--bg:#0B0F14;--panel:#141B22;--panel-raised:#1A222C;--hairline:#242E38;--text:#EDF1F5;--text-mid:#8A96A5;--cyan:#4FC3D9;--on-cyan:#04141a}body{background:var(--bg);color:var(--text);font-family:sans-serif}</style></head><body><button id="b">ouvrir</button><script>window.PDFLib={PDFDocument:{},StandardFonts:{},rgb(){}};</script><script src="nexus-pdf-moteur.js"></script></body></html>'); }
    const f = path.join(D, u); if (!f.startsWith(D) || !fs.existsSync(f)) { res.statusCode = 404; return res.end(); } res.setHeader('content-type', 'application/javascript'); res.end(fs.readFileSync(f)); }).listen(0);
  await new Promise(r2 => srv.once('listening', r2)); const port = srv.address().port;
  let nav; try { nav = await chromium.launch(); } catch (e) { console.log('SKIP — Chromium indisponible'); srv.close(); return; }
  for (const w of [375, 1210]) {
    const p = await nav.newPage({ viewport: { width: w, height: w < 600 ? 740 : 800 } }); await p.addInitScript(() => { try { localStorage.setItem('nexus_theme', 'jour'); } catch (e) {} });
    const erreurs = []; p.on('pageerror', e => erreurs.push(e.message)); await p.goto(`http://localhost:${port}/p`);
    const octets = [...Buffer.from(PDF_MIN)];
    // a) navigateur qui sait lire un PDF en ligne : l'aperçu s'affiche, boutons visibles dans l'écran, Échap ferme
    await p.evaluate(b => { Object.defineProperty(navigator, 'pdfViewerEnabled', { value: true, configurable: true }); window.__r = null; window.NexusPdfMoteur.ouvrirApercuPdf(new Uint8Array(b), 'NEXUS-Brief-test.pdf', { titre: 'NEXUS Brief — test', delaiMs: 1500 }).then(x => { window.__r = x; }); }, octets);
    await p.waitForSelector('#nexusApercuPdf'); await p.waitForTimeout(1800);
    const a = await p.evaluate(() => { const f = document.querySelector('#nexusApercuPdf .nx-ap-fenetre').getBoundingClientRect(), bt = [...document.querySelectorAll('#nexusApercuPdf button')].map(b => { const r = b.getBoundingClientRect(); return { t: b.textContent, ok: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, h: r.height }; }), fr = document.querySelector('#nexusApercuPdf iframe'), st = document.querySelector('#nexusApercuPdf .nx-ap-statut');
      return { fenetre: { l: f.left, r: f.right, t: f.top, b: f.bottom }, bt, iframe: !!fr, iw: fr ? fr.getBoundingClientRect().width : 0, ih: fr ? fr.getBoundingClientRect().height : 0, res: window.__r, statut: st ? (st.hidden ? '' : st.textContent) : null, debord: document.documentElement.scrollWidth > innerWidth }; });
    assert.ok(a.fenetre.l >= 0 && a.fenetre.r <= w && a.fenetre.t >= 0 && a.fenetre.b <= (w < 600 ? 740 : 800), `${w} : fenêtre dans l'écran`);
    assert.ok(a.bt.length === 3 && a.bt.every(b => b.ok && b.h >= 34), `${w} : trois boutons visibles et assez hauts : ${JSON.stringify(a.bt)}`);
    assert.ok(['Enregistrer', 'Nouvel onglet', 'Fermer'].every(t => a.bt.some(b => b.t === t)));
    assert.ok(a.iframe && a.iw > 200 && a.ih > 300, `${w} : cadre de lecture présent et large : ${a.iw}×${a.ih}`);
    assert.ok(a.res === 'affiche' || a.res === 'indisponible', `${w} : promesse résolue : ${a.res}`);
    assert.ok(a.res === 'affiche' ? a.statut === '' : /ne s'affiche pas/.test(a.statut), `${w} : le texte dit la vérité (${a.res}) : « ${a.statut} »`);
    assert.ok(!a.debord, `${w} : pas de défilement horizontal`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(100);
    assert.strictEqual(await p.evaluate(() => !!document.getElementById('nexusApercuPdf')), false, `${w} : Échap ferme l'aperçu`);
    // b) navigateur qui ne sait pas lire un PDF en ligne : jamais « affiché », message clair, boutons disponibles
    const b2 = await p.evaluate(async bytes => { Object.defineProperty(navigator, 'pdfViewerEnabled', { value: false, configurable: true });
      const r = await window.NexusPdfMoteur.ouvrirApercuPdf(new Uint8Array(bytes), 'x.pdf', { titre: 't' }); const st = document.querySelector('#nexusApercuPdf .nx-ap-statut'); const res = { r, statut: st.hidden ? '' : st.textContent, iframe: !!document.querySelector('#nexusApercuPdf iframe'), boutons: document.querySelectorAll('#nexusApercuPdf button').length };
      document.querySelector('[data-ap="fermer"]').click(); res.ferme = !document.getElementById('nexusApercuPdf'); return res; }, octets);
    assert.strictEqual(b2.r, 'indisponible'); assert.ok(/ne sait pas afficher un PDF/.test(b2.statut) && !b2.iframe && b2.boutons === 3 && b2.ferme, `${w} : sans lecteur PDF : ` + JSON.stringify(b2));
    // c) lecteur annoncé mais aucun événement load : après le délai, le texte ne dit pas « affiché »
    const c3 = await p.evaluate(async bytes => { Object.defineProperty(navigator, 'pdfViewerEnabled', { value: true, configurable: true });
      const orig = HTMLIFrameElement.prototype.addEventListener; HTMLIFrameElement.prototype.addEventListener = function (t, f, o) { if (t === 'load') return; return orig.call(this, t, f, o); };
      const r = await window.NexusPdfMoteur.ouvrirApercuPdf(new Uint8Array(bytes), 'x.pdf', { titre: 't', delaiMs: 300 }); HTMLIFrameElement.prototype.addEventListener = orig; const st = document.querySelector('#nexusApercuPdf .nx-ap-statut'); return { r, statut: st.textContent }; }, octets);
    assert.strictEqual(c3.r, 'indisponible'); assert.ok(/ne s'affiche pas/.test(c3.statut), `${w} : sans événement load : ` + JSON.stringify(c3));
    assert.deepStrictEqual(erreurs, [], 'erreurs de page : ' + erreurs.join(' ; '));
    ok(`${w} px, Jour : aperçu dans l'écran, trois boutons, Échap, texte fidèle (${a.res}), sans lecteur PDF et sans événement load : jamais « affiché »`);
    await p.close();
  }
  await nav.close(); srv.close();
  console.log(`\n${n} vérifications passées`);
})().catch(e => { console.error('ÉCHEC : ' + (e && e.stack || e)); process.exit(1); });
