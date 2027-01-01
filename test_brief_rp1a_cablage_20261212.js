// RP-1a : câblage du rapport de direction dans le Brief. Vrai moteur PDF, vrais modules (lecture mensuelle, pages), vraies fonctions de la page
// (extraites par nom), client Supabase simulé, données FICTIVES. Le faux PDFLib enregistre chaque texte dessiné.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8'), PAGE = lire('NEXUS-Brief-v1.html');
let n = 0, muet = false; const ok = m => { if (!muet) { n++; console.log('  ok   ' + m); } };
// HORLOGE INJECTÉE : « aujourd'hui » vu par la page (new Date() dans le contexte vm) est figé ; l'épreuve ne dépend plus du jour où elle tourne.
// Le 1er du mois, la borne du mois courant est la veille, qui précède le 1er : le module ne lit PAS ce mois (aucun jour clos). C'est voulu.
const horloge = iso => { const t = Date.parse(iso); return class extends Date { constructor(...a) { if (a.length) super(...a); else super(t); } static now() { return t; } }; };
const jourStation = iso => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/Martinique' });
const veilleDe = jour => new Date(Date.parse(jour + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);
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
  const decisions = Array.from({ length: o.nbDecisions || 3 }, (_, i) => ({ decision: `Reprendre le contrôle des écarts de la catégorie fictive ${i + 1}`, pourquoi: (`Raison fictive ${i + 1} : ` + 'le rythme constaté sur les derniers jours dépasse le seuil retenu et la dernière vérification date de plus de sept jours, ce qui justifie un point avec l\'équipe avant la fin de la semaine. ').repeat(o.repetitions || 2) })).map((d, i) => Object.assign(d, { moteur: 'marge', ceQueJObserve: d.pourquoi, pourquoiCelaCompte: `Enjeu fictif ${i + 1}.`, ceQuiManquePourConfirmer: 'Aucune réserve identifiée.', ceQueJeRecommande: d.decision, quandAgir: ['Aujourd\'hui', 'Dans les 48 heures', 'Cette semaine'][i % 3], niveauDeConfiance: 'Moyen' }));
  return {
    periodeLabel: 'Période analysée : 10 nov. – 30 nov.', periodeAffichage: { debut: '2026-11-10', fin: '2026-11-30' },
    lectures: { performance: { resume: LONG1 }, maitrise: { resume: LONG2 }, fiabilite: { resume: LONG3 } },
    impact: { confianceGlobale: 'Moyenne (fictive)', natures: [{ libelle: 'Marge récupérable', qualif: 'estime', total: 1234.5 }, { libelle: 'Écarts de caisse', qualif: 'reel', total: 56 }] },
    synthese: 'Synthèse fictive : ' + 'la station tient son rythme, avec deux points de vigilance sur la caisse et le stock. '.repeat(3),
    axes: [{ nom: 'Carburants', valeur: null, confiance: 'RÉEL', statut: 'À surveiller', lecture: { donnees: { dateVentes: '2026-12-11', date: '2026-12-10' } } }, { nom: 'Boutique', valeur: null, confiance: 'RÉEL', statut: 'Stable', lecture: { donnees: { date: '2026-12-11' } } }, { nom: 'Marge boutique', valeur: null, confiance: 'RÉEL', statut: 'Sous la cible', lecture: { donnees: { date: '2026-11-30' } } }, { nom: 'Opérations', valeur: null, confiance: 'INSUFFISANT', statut: 'x' }],
    forces: [{ titre: 'Volumes carburant en hausse', detail: 'Volumes carburant en hausse' }],
    watchlist: [{ action: 'Inventaire de stock en retard de contrôle', pourquoi: 'Inventaire de stock en retard de contrôle' }, { action: 'Écart de caisse à confirmer', pourquoi: 'Deux quarts présentent un écart non expliqué ; confirmer avec le manager.' }, { action: 'Reprendre le contrôle des écarts de la catégorie fictive 1', pourquoi: 'Signal repris mot pour mot de la décision 1.' }],
    decisions,
  };
}

const corps = p => p.textes.filter(t => !t.pied);
const L = (indicateur, dimension, valeur, etat, unite) => ({ indicateur, dimension, valeur, etat: etat || 'mesure', unite: unite || '€' });
async function executer(MAINT, srcMensuel) {
  const journal = { pages: [] }; const g = contexteMoteur(journal); g.Date = horloge(MAINT);
  const appels = [];
  g.nexusClient = { rpc: (nom, args) => { appels.push([nom, args.p_moteur, args.p_periode]);
    const complet = ['2026-08', '2026-09'].includes(args.p_periode);
    const lignes = complet ? [L('ca_commercial_ht', '@station', args.p_periode === '2026-08' ? 98700 : 101300), L('jours_couverts', '@station', 30, 'mesure', 'jours'), L('jours_du_mois', '@station', 30, 'mesure', 'jours'), L('chevauchements_imports', '@station', 0, 'mesure', 'paires')] : [];
    return Promise.resolve({ data: complet ? { generation: 1, publie_le: '2026-12-01T00:00:00Z', lignes } : null, error: null }); } };
  const appelsFdj = [];
  const rpcOrig = g.nexusClient.rpc; g.nexusClient.from = (vue) => { const q = { vue, filtres: [] }; const chaine = { select: () => chaine, eq: (c, v) => { q.filtres.push([c, v]); return chaine; }, gte: () => chaine, lte: () => Promise.resolve((appelsFdj.push(q), { data: [{ mois_debut: '2026-09-01', ca_grattage: 48000, nb_quarts: 60, nb_quarts_valides: 60 }], error: null })) }; return chaine; };
  g.SITE_ACTUEL = 'site-fictif'; g.FUSEAU_STATION = 'America/Martinique';
  const litres = (d) => Array.from({ length: 3 }, (_, i) => ({ date: d + '-0' + (i + 1), litrage_gazole: 1000, litrage_sp95: 500, litrage_gnr: null }));
  const appelsCarb = [];
  g.NexusCarburantDonnees = { chargerVentesPeriode: async (cl, site, deb, fin) => { appelsCarb.push([site, deb, fin]); return { lignes: litres(deb.slice(0, 7)) }; } };
  g.NexusCarburantMoteur = { sommerVentesPeriode: ls => { const r = { go: null, sp95: null, gnr: null }; ls.forEach(l => { if (l.litrage_gazole != null) r.go = (r.go || 0) + l.litrage_gazole; if (l.litrage_sp95 != null) r.sp95 = (r.sp95 || 0) + l.litrage_sp95; }); return r; } };
  new Function('window', 'global', srcMensuel)(g, g);
  new Function('window', 'global', lire('nexus-rapport-direction-pdf.js'))(g, g);
  new Function('window', 'global', lire('nexus-rapport-direction-rp1c.js'))(g, g);
  new Function('window', 'global', lire('nexus-brief-objectifs.js'))(g, g);
  g.NexusMoteursRegistre = { nomPublic: m => m }; g.MARGE_PLUS_BRIEF = null; g.OBJECTIFS_ETAT = null; g.chargerObjectifsPotentiel = async () => {};
  g.BRIEF = briefFictif(); g.STATION_CONFIG = { station_nom: 'Station Fictive' }; g.NexusImpactNatures = { MESSAGE_VIDE: 'Aucun impact chiffré.' }; g.nexusChargerPdf = async () => {};
  new Function('window', 'global', lire('nexus-date-donnees.js'))(g, g);
  vm.createContext(g);
  vm.runInContext([extraire('dateDonneesRecente'), extraire('lignesSansRepetition'), extraire('textePdf'), extraire('sansEvolution'), extraire('signauxSituationRapport'), extraire('dessinerSyntheseBrief'), extraire('chargerModulesRapportDirection', true), extraire('construireRapportDirectionPdf', true), 'const DEBUT_RAPPORT_DIRECTION = "2026-07"; this.construire = construireRapportDirectionPdf;'].join('\n'), g);
  const r = await g.construire();
  const pages = journal.pages, tout = pages.map(p => corps(p).map(t => t.t).join(' | ')).join(' ## ');

  // 1. Lecture : un appel par mois civil depuis juillet 2026 jusqu'au mois courant, moteur « produits », aucun autre moteur.
  const mois = appels.map(a => a[2]).sort();
  assert.strictEqual(mois[0], '2026-07'); assert.ok(mois.length >= 6, 'au moins juillet à décembre : ' + mois.length);
  assert.ok(appels.every(a => a[0] === 'resultats_lire_courant' && a[1] === 'produits'));
  assert.deepStrictEqual(new Set(mois).size, mois.length);
  const jourAttendu = jourStation(MAINT), premier = jourAttendu.slice(8) === '01';
  assert.ok(appelsCarb.length === mois.length - (premier ? 1 : 0) && appelsCarb.every(a => a[0] === 'site-fictif'), 'appels carburant : ' + appelsCarb.length + ' pour ' + mois.length + ' mois le ' + jourAttendu);
  assert.ok(appelsCarb.every(a => a[1].slice(0, 7) !== jourAttendu.slice(0, 7) || !premier), 'le 1er du mois, le mois courant n\'est pas lu');
  ok('lecture : un appel du résultat officiel par mois civil (' + mois[0] + ' à ' + mois[mois.length - 1] + '), un appel du module carburant par mois (sauf le 1er : le mois courant n\'a aucun jour clos)');

  assert.strictEqual(appelsFdj.length, 1); assert.strictEqual(appelsFdj[0].vue, 'view_fdj_monthly_summary'); assert.deepStrictEqual(appelsFdj[0].filtres, [['site', 'site-fictif']]);
  ok('FDJ : une lecture de view_fdj_monthly_summary, filtrée par site');

  // 2. Le jour en cours est exclu des litrages : la borne du mois courant est la veille.
  const dernier = appelsCarb.map(a => a[2]).sort().pop();
  const jour = jourStation(MAINT);
  assert.strictEqual(dernier, veilleDe(jour), 'le dernier jour lu est la veille du jour de la station');
  assert.ok(dernier < jour, 'le dernier jour lu (' + dernier + ') doit précéder aujourd\'hui (' + jour + ')');
  ok('jour en cours exclu des litrages (dernier jour lu ' + dernier + ', jour de la station ' + jour + ')');

  // 3. Document : couverture, sommaire page 2, synthèse du Brief puis sections numérotées, valeurs publiées.
  assert.ok(/RAPPORT DE DIRECTION/.test(tout));
  const som = pages[1].textes.map(t => t.t);
  ['1. Évolution globale', '2. Ventes HT par taux de TVA, hors carburant', '3. Carburant', '4. FDJ', '5. Catégories boutique', '6. Conclusion et pistes', '7. Plan d\'actions'].forEach(t => assert.ok(som.includes(t), 'sommaire : ' + t));
  assert.ok(som.some(t => /^Situation opérationnelle au \d\d\/\d\d\/\d{4}$/.test(t)), 'sommaire : Situation opérationnelle au jj/mm/aaaa (plus « Synthèse de direction »)');
  assert.ok(/Synthèse fictive/.test(tout) && /Reprendre le contrôle des écarts/.test(tout), 'la synthèse du Brief est dans le rapport');
  if (process.env.DUMP) console.log(pages.map(p => corps(p).map(t => t.t).join(' | ')).find(x => /Indicateur/.test(x)).slice(0, 900));
  assert.ok(tout.includes('98\u00a0700\u00a0€') && tout.includes('101\u00a0300\u00a0€'));
  // Un signal qui reprend mot pour mot l'action d'une décision n'est imprimé qu'une fois (dans le plan), jamais en plus dans la situation.
  assert.strictEqual(tout.split('Reprendre le contrôle des écarts de la catégorie fictive 1').length - 1, 1, 'action imprimée une seule fois');
  assert.ok(!tout.includes('Signal repris mot pour mot'), 'le signal doublon est retiré de la situation');
  ok('document : couverture, sommaire page 2 (synthèse + 5 sections), synthèse du Brief intégrée, CA publié 98 700 € et 101 300 €');

  // 4. Mise en page de l'ensemble : aucune sortie de marge, aucune superposition, pied « Page n / N ».
  const fautes = [];
  pages.forEach(p => { p.textes.forEach(t => { if (t.x < MARGE - 0.5 || t.x + t.w > A4.l - MARGE + 0.5) fautes.push(`hors marge p${p.num} « ${t.t.slice(0, 40)} »`); });
    const T = p.textes.filter(t => t.w > 0);
    for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const a = T[i], b = T[j]; if (Math.abs(a.y - b.y) < Math.min(a.size, b.size) * 0.8 && a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5) fautes.push(`superposition p${p.num} « ${a.t.slice(0, 25)} »`); }
    assert.ok(p.textes.some(t => t.pied && t.t === 'Page ' + p.num + ' / ' + pages.length)); });
  assert.deepStrictEqual(fautes, [], fautes.slice(0, 4).join(' ; '));
  ok(pages.length + ' pages, aucune sortie de marge, aucune superposition');

  // 5. Fichier : nom, titre.
  assert.ok(/^NEXUS-Rapport-direction-\d{4}-\d{2}-\d{2}\.pdf$/.test(r.nomFichier)); assert.ok(/Rapport de direction/.test(r.titre));
  ok('fichier ' + r.nomFichier);

  // 5b. Signal répété : le titre « Vérifiez : … » et le détail identique ne s'impriment qu'une fois.
  const sr = new Function(extraire('lignesSansRepetition') + '; return lignesSansRepetition;')();
  const T = 'Vérifiez : Sur les 14 derniers jours, le rythme des écarts dépasse le seuil';
  assert.strictEqual(sr(T, 'Sur les 14 derniers jours, le rythme des écarts dépasse le seuil').length, 1);
  assert.strictEqual(sr(T, 'Sur les 14 derniers jours, le rythme des écarts dépasse le seuil.').length, 1);
  assert.strictEqual(sr('Faites : Commander du gazole', '  commander du gazole… ').length, 1);
  assert.strictEqual(sr(T, 'Un autre détail, vraiment différent.').length, 2);
  assert.strictEqual(sr('Écart de caisse', '').length, 1);
  assert.strictEqual(sr(T, T).length, 1);
  ok('signal répété : « Vérifiez : Sur les 14 derniers jours… » / « Sur les 14 derniers jours… » imprimé une fois (préfixe, point final et casse ignorés) ; un détail différent est gardé');

  // 6. Bouton : le rapport complet d'abord, la synthèse seule en repli annoncé ; aucune lecture de products dans la page.
  const lancer = extraire('lancerGenerationRapport', true);
  assert.ok(lancer.indexOf('construireRapportDirectionPdf()') >= 0 && lancer.indexOf('construireRapportDirectionPdf()') < lancer.indexOf('construireRapportPdf()'));
  assert.ok(/Rapport complet indisponible : synthèse seule prête/.test(lancer));
  assert.ok(!/from\(\s*['"]products['"]/.test(extraire('construireRapportDirectionPdf', true)));
  ok('bouton « Générer mon rapport » : rapport complet, repli annoncé sur la synthèse seule');
}
const SRC_MENSUEL = lire('nexus-rapport-mensuel.js');
// Quatre dates figées : un 1er de mois, le 1er janvier (passage d'année : décembre lu jusqu'au 31/12, janvier non lu), un 2 (le mois courant est lu jusqu'au 1er),
// un milieu de mois ; et un instant qui est déjà le 1er janvier en UTC mais encore le 31 décembre à la station (fuseau America/Martinique) : le mois courant est lu.
const DATES = ['2026-12-01T14:00:00Z', '2027-01-01T14:00:00Z', '2026-12-02T14:00:00Z', '2026-12-15T14:00:00Z', '2027-01-01T02:00:00Z'];
// Mutants du module : chacun doit faire rougir l'épreuve corrigée sur au moins une des dates figées.
const MUTANTS = [
  ['le 1er du mois, le mois courant est lu quand même', 'if (finEff < debut) return', 'if (false) return'],
  ['le mois courant n\'est jamais lu', 'if (finEff < debut) return', 'if (true) return'],
  ['le mois courant n\'est pas lu dès que la veille est son 1er', 'if (finEff < debut) return', 'if (finEff <= debut) return'],
  ['le jour en cours est lu', 'const finEff = veille && veille < fin ? veille : fin;', 'const finEff = fin;'],
];
(async () => {
  for (let i = 0; i < DATES.length; i++) { muet = i > 0; if (i > 0) console.log('  -- horloge figée ' + DATES[i] + ' (jour de la station ' + jourStation(DATES[i]) + ')'); await executer(DATES[i], SRC_MENSUEL); }
  muet = true; const survivants = [];
  for (const [nom, de, vers] of MUTANTS) {
    assert.strictEqual(SRC_MENSUEL.split(de).length, 2, 'ancre du mutant absente ou non unique : ' + nom);
    let tue = false; for (const d of DATES) { try { await executer(d, SRC_MENSUEL.replace(de, () => vers)); } catch (e) { tue = true; break; } }
    if (!tue) survivants.push(nom);
  }
  assert.deepStrictEqual(survivants, [], 'mutants survivants : ' + survivants.join(' ; '));
  muet = false; console.log('  ok   ' + DATES.length + ' horloges figées, ' + MUTANTS.length + ' mutants du module tués');
  console.log('\n' + n + ' vérifications passées');
})().catch(e => { console.error('KO', e.stack || e.message); process.exit(1); });
