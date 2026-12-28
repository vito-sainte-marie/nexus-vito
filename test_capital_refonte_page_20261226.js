// CAPITAL-REFONTE (26/12/2026) : épreuves de la page NEXUS-Capital-v1.html, du module nexus-capital-valeur.js et de l'extension de mois de nexus-journal-jour.js.
// Fiche : docs/conception/capital-refonte-fiche.md (PR 730). Maquette : docs/conception/maquettes/capital-refonte-2026-12-26.html (PR 731).
// Trois niveaux, un mutant au moins par garde (référentiel 12.10) :
//   1. les modules purs, chargés dans un contexte vm, sur le code réel ;
//   2. la page entière, son script inline exécuté dans un contexte vm avec un faux DOM, un faux client Supabase qui NOTE chaque requête,
//      les fonctions de jour de la station de nexus-auth.js (le bloc réel, extrait) et une horloge figée ;
//   3. la feuille de style (calcul sur le texte du CSS, pas un rendu : aucun navigateur ici).
// Rien ne touche une base : le client est un enregistreur.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8');
const PAGE = lire('NEXUS-Capital-v1.html'), MOD = lire('nexus-capital-valeur.js'), JMOD = lire('nexus-journal-jour.js'), NAT = lire('nexus-impact-natures.js'), AUTH = lire('nexus-auth.js');
const P = x => JSON.parse(JSON.stringify(x));
let n = 0;
const ok = m => { n++; console.log('OK ' + m); };

// ---- jour de la station : le bloc RÉEL de nexus-auth.js ----
const DF = AUTH.indexOf('/* NEXUS-FUSEAU-METIER:DEBUT */'), FF = AUTH.indexOf('/* NEXUS-FUSEAU-METIER:FIN */');
assert.ok(DF !== -1 && FF > DF, 'le bloc du jour métier a disparu de nexus-auth.js');
const BLOC_FUSEAU = AUTH.slice(DF, FF);
const ctxFuseau = { console, nexusClient: { from() { throw new Error('aucune lecture ici'); } } };
vm.createContext(ctxFuseau);
vm.runInContext(BLOC_FUSEAU + '\nthis.nexusJourDansFuseau = nexusJourDansFuseau; this.nexusDecalerJour = nexusDecalerJour;', ctxFuseau);
const jourDansFuseau = ctxFuseau.nexusJourDansFuseau;

function chargerSeul(src, globaux) {
  const c = Object.assign({ module: { exports: {} }, console, Intl, Date, Math, JSON, String, Number, Object, Array }, globaux || {}); c.globalThis = c; vm.createContext(c);
  vm.runInContext(src, c); return c;
}
const J = chargerSeul(JMOD).module.exports;
const NATURES = chargerSeul(NAT).NexusImpactNatures;
function chargerCapital(src, jsrc, natsrc) {
  const j = jsrc ? chargerSeul(jsrc).module.exports : J, nat = natsrc ? chargerSeul(natsrc).NexusImpactNatures : NATURES;
  return chargerSeul(src, { NexusJournalJour: j, NexusImpactNatures: nat }).module.exports;
}
const C = chargerCapital(MOD);
function muter(src, ancre, remplacement, nom) {
  const k = src.split(ancre).length - 1; assert.ok(k >= 1, 'ancre absente (' + nom + ') : ' + ancre);
  return src.split(ancre).join(remplacement);
}
function tue(nom, fn) { let rouge = false; try { fn(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); ok('mutant tué : ' + nom); }
async function tueA(nom, fn) { let rouge = false; try { await fn(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); ok('mutant tué : ' + nom); }
const sansCommentaires = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\=(])\/\/[^\n]*/g, '$1').replace(/<!--[\s\S]*?-->/g, '');

// ============================================================ 1. le mois de la station (extension additive du module du Journal)
function epreuveMois(M) {
  assert.strictEqual(M.moisDuJour('2026-12-26'), '2026-12');
  assert.strictEqual(M.moisDuJour('2026-02-28'), '2026-02');
  assert.strictEqual(M.moisDuJour('26/12/2026'), null); assert.strictEqual(M.moisDuJour(null), null); assert.strictEqual(M.moisDuJour('2026-13-01'), null);
  assert.strictEqual(M.moisPrecedent('2026-12'), '2026-11');
  assert.strictEqual(M.moisPrecedent('2026-01'), '2025-12', 'janvier : le mois précédent est décembre de l\'année d\'avant');
  assert.strictEqual(M.moisPrecedent('2026-03'), '2026-02');
  assert.strictEqual(M.moisPrecedent('2026-13'), null); assert.strictEqual(M.moisPrecedent('decembre'), null);
  assert.deepStrictEqual(P(M.libelleMois('2026-12')), { long: 'décembre 2026', court: 'déc.', annee: '2026' });
  assert.strictEqual(M.libelleMois('2026-07').court, 'juil.');
  assert.strictEqual(M.libelleMois('2026-00'), null);
  // Le mois du jour de la station est INDÉPENDANT de l'heure de l'appareil : arithmétique sur la chaîne, aucun objet Date local.
  assert.ok(!/new Date\(/.test(M.moisDuJour.toString() + M.moisPrecedent.toString()), 'aucune Date locale dans moisDuJour ni moisPrecedent');
}
epreuveMois(J); ok('mois de la station : moisDuJour, moisPrecedent (janvier vers décembre précédent), libelleMois (long, court, année), valeurs illisibles refusées');
tue('le mois précédent de janvier garde la même année', () => epreuveMois(chargerSeul(muter(JMOD, 'if (mm === 1) { an -= 1; mm = 12; }', 'if (mm === 1) { mm = 12; }', 'j')).module.exports));
tue('le mois précédent est lu avec un objet Date local', () => epreuveMois(chargerSeul(muter(JMOD, 'if (mm === 1) { an -= 1; mm = 12; } else { mm -= 1; }', 'var dd = new Date(an, mm - 2, 1); an = dd.getFullYear(); mm = dd.getMonth() + 1;', 'j')).module.exports));
tue('un mois illisible est accepté', () => epreuveMois(chargerSeul(muter(JMOD, 'return m && Number(m[2]) >= 1 && Number(m[2]) <= 12 ? m[1] + \'-\' + m[2] : null;', 'return m ? m[1] + \'-\' + m[2] : null;', 'j')).module.exports));
// Le Journal n'est pas touché : toutes ses fonctions existent encore, avec leur comportement (le test du Journal les éprouve).
['bornesJourStation', 'heureStation', 'libelleJour', 'libelleRelatif', 'construireEvenements', 'compteurs', 'htmlPuces', 'htmlChrono', 'htmlNavigation', 'esc', 'urlSure'].forEach(f => assert.strictEqual(typeof J[f], 'function', f));
ok('extension additive : les fonctions du Journal sont intactes');

// ============================================================ 2. le regroupement par nature : celui du Brief, jamais une somme entre natures
function epreuveNatures(M) {
  assert.deepStrictEqual(P(M.LEVIERS.map(l => l.libelle)), ['Renforts', 'Opportunités saisies', 'Baisses traitées', 'Écarts de marge']);
  M.LEVIERS.forEach(l => {
    const lignes = NATURES.ventiler([{ moteur: l.moteur, ruleId: l.id, impact_eur: 1 }]);
    assert.strictEqual(lignes.length, 1); assert.strictEqual(lignes[0].cle, l.cleNature, l.id + ' : la nature que ventiler lui donne');
  });
  assert.deepStrictEqual(P(M.LEVIERS.map(l => l.nature)), ['estimés', 'estimés', 'baisse constatée', 'estimés'], '« estimés » partout, « baisse constatée » pour la baisse');
}
epreuveNatures(C); ok('natures : chaque levier est rangé par ventiler sous la clé attendue (celle du Brief), « estimés » et « baisse constatée »');
tue('un levier change de règle', () => epreuveNatures(chargerCapital(muter(MOD, "{ id: 'R2-BAISSE', moteur: 'produits', cleNature: 'perte'", "{ id: 'R2-BAISSE', moteur: 'produits', cleNature: 'hausse_ca'", 'm'))));
tue('la baisse devient « estimés »', () => epreuveNatures(chargerCapital(muter(MOD, "nature: 'baisse constatée'", "nature: 'estimés'", 'm'))));
tue('une nature devient « réel »', () => epreuveNatures(chargerCapital(muter(MOD, "libelle: 'Renforts', nature: 'estimés'", "libelle: 'Renforts', nature: 'réel'", 'm'))));

// ---- jeu fixe : les montants sont ceux d'AUJOURD'HUI (somme des impact_eur de la règle), chiffres écrits à la main ----
// Aujourd'hui de la station (Martinique, UTC-4) : samedi 26/12/2026. Le mois courant est décembre.
const MQ = { fuseau: 'America/Martinique', aujourdhui: '2026-12-26', jourDansFuseau };
const ROWS = [
  { rule_id: 'R4-RENFORT-A', article: 'Produit exemple 1', impact_eur: 450, created_at: '2026-12-26T18:10:00.000Z' },   // 14:10 le 26
  { rule_id: 'R3-HAUSSE', article: 'Produit exemple 2', impact_eur: 210, created_at: '2026-12-26T13:30:00.000Z' },      // 09:30 le 26
  { rule_id: 'R5-MARGE-ECART', article: 'Produit exemple 3', impact_eur: 90, created_at: '2026-12-25T22:05:00.000Z' },  // 18:05 le 25
  { rule_id: 'R2-BAISSE', article: 'Produit exemple 4', impact_eur: 160, created_at: '2026-12-25T15:20:00.000Z' },     // 11:20 le 25
  { rule_id: 'R4-RENFORT-A', article: 'Produit exemple 5', impact_eur: 380, created_at: '2026-11-20T20:40:00.000Z' },
  { rule_id: 'R3-HAUSSE', article: 'Produit exemple 6', impact_eur: 350, created_at: '2026-11-18T12:15:00.000Z' },
  { rule_id: 'R4-RENFORT-A', article: 'Produit exemple 7', impact_eur: 1000, created_at: '2026-10-05T14:00:00.000Z' },
  { rule_id: 'R5-MARGE-ECART', article: 'Produit exemple 8', impact_eur: 40, created_at: '2026-10-06T14:00:00.000Z' },
  // Lignes sans montant ou hors des quatre leviers : jamais comptées ici (elles restent au Journal).
  { rule_id: 'EXCLUSION-MANUELLE', article: 'Produit exclu', impact_eur: 0, created_at: '2026-12-26T12:00:00.000Z' },
  { rule_id: 'R6-TEMPO-JOUR', article: 'Tempo', impact_eur: 0, created_at: '2026-12-26T11:00:00.000Z' },
  { rule_id: 'R3-HAUSSE', article: 'Sans montant', impact_eur: 0, created_at: '2026-12-26T10:00:00.000Z' },
  { rule_id: 'R9-AUTRE-REGLE', article: 'Autre règle chiffrée', impact_eur: 77, created_at: '2026-12-26T09:00:00.000Z' },
];
const ATT = {
  'R4-RENFORT-A': { total: 450 + 380 + 1000, nb: 3, mois: 450, moisNb: 1 },
  'R3-HAUSSE': { total: 210 + 350, nb: 2, mois: 210, moisNb: 1 },
  'R2-BAISSE': { total: 160, nb: 1, mois: 160, moisNb: 1 },
  'R5-MARGE-ECART': { total: 90 + 40, nb: 2, mois: 90, moisNb: 1 },
};
function epreuveValeurs(M) {
  const m = M.analyser(ROWS, MQ);
  m.leviers.forEach(l => {
    const a = ATT[l.id];
    assert.strictEqual(l.total, a.total, l.id + ' : montant du levier = somme des impact_eur de sa règle');
    assert.strictEqual(l.nb, a.nb, l.id + ' : nombre de décisions chiffrées');
    assert.strictEqual(l.moisTotal, a.mois, l.id + ' : ce mois-ci'); assert.strictEqual(l.moisNb, a.moisNb);
    assert.strictEqual(l.cumuls[l.cumuls.length - 1], l.total, l.id + ' : la courbe finit sur le montant du levier');
    assert.strictEqual(l.cumuls[l.cumuls.length - 1] - l.cumuls[l.cumuls.length - 2], l.moisTotal, l.id + ' : décembre de la courbe = « ce mois-ci »');
    assert.ok(l.cumuls.every((v, i) => i === 0 || v >= l.cumuls[i - 1]), l.id + ' : cumul croissant');
  });
  assert.strictEqual(m.nbToutes, 8, '« Toutes » = la somme des nombres de décisions des leviers (un nombre, jamais un montant)');
  assert.strictEqual(m.nbToutesMois, 4);
  assert.deepStrictEqual(P(m.axe), ['2026-10', '2026-11', '2026-12'], 'axe : du plus ancien mois de décision au mois courant de la station');
  assert.strictEqual(m.registre.length, 8, 'le registre liste les décisions chiffrées des quatre leviers');
  assert.strictEqual(m.sansDate, 0);
  // Même résultat que le Brief sur un même jeu : ventiler sur l'ensemble donne, par nature, les mêmes totaux que les leviers.
  const brief = NATURES.ventiler(ROWS.map(r => ({ moteur: r.rule_id === 'R5-MARGE-ECART' ? 'marge' : 'produits', ruleId: r.rule_id, impact_eur: r.impact_eur })));
  M.LEVIERS.forEach(l => { const ligne = brief.find(x => x.cle === l.cleNature); assert.strictEqual(ligne.total, ATT[l.id].total, l.id + ' : même total que ventiler sur l\'ensemble'); assert.strictEqual(ligne.nb, ATT[l.id].nb); });
  // Aucun total unique, aucune somme de natures, nulle part dans ce que le module écrit.
  const sommeTotaux = Object.values(ATT).reduce((s, a) => s + a.total, 0), sommeMois = Object.values(ATT).reduce((s, a) => s + a.mois, 0);
  const html = [M.htmlLeviers(m, 'tout'), M.htmlCourbes(m, 'tout'), M.htmlRegistre(m, 'tout', 10), M.htmlConseiller({ ok: true, nb: 2, potentiel: 700, topCategorie: 'X' }), M.AIDE].join('');
  const nombres = (html.match(/\d[\d ]*(?= €)/g) || []).map(x => Number(x.replace(/ /g, '')));
  assert.ok(!nombres.includes(sommeTotaux) && !nombres.includes(sommeMois), 'aucun montant ne vaut la somme des leviers (' + sommeTotaux + ' ou ' + sommeMois + ')');
  assert.ok(!/Total|total|Somme|somme des|Capital NEXUS : \d/.test(html.replace(/ne s'additionnent pas/g, '')), 'aucun mot de total');
  assert.strictEqual((M.htmlLeviers(m, 'tout').match(/<button /g) || []).length, 5, 'cinq rectangles : Toutes et les quatre leviers');
}
epreuveValeurs(C); ok('valeurs : montant, nombre, « ce mois-ci » et courbe de chaque levier = somme des impact_eur de sa règle ; Toutes = nombre de décisions ; même total que ventiler ; aucune somme de leviers');
tue('un total des leviers est écrit', () => epreuveValeurs(chargerCapital(muter(MOD, "+ '</div><div class=\"note\">Les montants", "+ '</div><div class=\"note\">Total ' + eur(modele.leviers.reduce(function (s, l) { return s + l.total; }, 0)) + ' ' + 'Les montants", 'm'))));
tue('« Toutes » devient un montant', () => epreuveValeurs(chargerCapital(muter(MOD, "nbToutes: leviers.reduce(function (s, l) { return s + l.nb; }, 0)", "nbToutes: leviers.reduce(function (s, l) { return s + l.total; }, 0)", 'm'))));
tue('les lignes sans montant sont comptées', () => epreuveValeurs(chargerCapital(muter(MOD, 'if (!lev || !(d.impact_eur > 0)) return;', 'if (!lev) return;', 'm'))));
tue('le montant d\'un levier n\'est plus celui de ventiler (somme de toutes les règles)', () => epreuveValeurs(chargerCapital(muter(MOD, "var lev = levierDe(d && d.rule_id);", "var lev = levierDe(d && d.rule_id) || LEVIERS[0];", 'm'))));
tue('la courbe finit à côté du montant', () => epreuveValeurs(chargerCapital(muter(MOD, "cumul += ligneDe(lev, dansLeMois).total;", "cumul += ligneDe(lev, dansLeMois).total * 0.9;", 'm'))));
tue('« ce mois-ci » compte le mois précédent', () => epreuveValeurs(chargerCapital(muter(MOD, "siennes.filter(function (x) { return x.mois === courant; })", "siennes.filter(function (x) { return x.mois <= courant; })", 'm'))));

// ============================================================ 3. jour et mois de la station : minuit, changement de mois, fuseau opposé
function epreuveFrontieres(M) {
  // Martinique (UTC-4). 23 h 30 locale le 30/11 = 03:30 UTC le 01/12 : le jour est le 30 novembre, le mois est NOVEMBRE (pas « ce mois-ci »).
  // 00 h 30 locale le 01/12 = 04:30 UTC le 01/12 : décembre. Dernier soir de décembre : 23 h 30 le 31/12 = 03:30 UTC le 01/01 : toujours décembre 2026.
  const rows = [
    { rule_id: 'R4-RENFORT-A', article: 'A', impact_eur: 100, created_at: '2026-12-01T03:30:00.000Z' },
    { rule_id: 'R4-RENFORT-A', article: 'B', impact_eur: 10, created_at: '2026-12-01T04:30:00.000Z' },
    { rule_id: 'R4-RENFORT-A', article: 'C', impact_eur: 1, created_at: '2027-01-01T03:30:00.000Z' },
  ];
  const dec = M.analyser(rows, { fuseau: 'America/Martinique', aujourdhui: '2026-12-31', jourDansFuseau });
  const l = dec.leviers[0];
  assert.strictEqual(l.moisTotal, 11, 'à 23 h 30 le 30/11 (déjà le 01/12 en UTC), la décision A est de NOVEMBRE ; B et le soir du 31/12 (C) sont de décembre');
  assert.deepStrictEqual(P(dec.registre.map(r => [r.jour, r.heure, r.sujet])), [['2026-12-31', '23:30', 'C'], ['2026-12-01', '00:30', 'B'], ['2026-11-30', '23:30', 'A']], 'jour et heure de la station, du plus récent au plus ancien');
  assert.deepStrictEqual(P(dec.axe), ['2026-11', '2026-12']);
  // Janvier : le mois précédent de la station est décembre, l'axe traverse l'année.
  const jan = M.analyser([{ rule_id: 'R3-HAUSSE', article: 'A', impact_eur: 5, created_at: '2026-12-31T15:00:00.000Z' }, { rule_id: 'R3-HAUSSE', article: 'B', impact_eur: 7, created_at: '2027-01-02T15:00:00.000Z' }],
    { fuseau: 'America/Martinique', aujourdhui: '2027-01-03', jourDansFuseau });
  assert.deepStrictEqual(P(jan.axe), ['2026-12', '2027-01']);
  assert.deepStrictEqual(P(jan.leviers[1].cumuls), [5, 12]); assert.strictEqual(jan.leviers[1].moisTotal, 7);
  // Fuseau opposé UTC+12 : 12:30 UTC le 30/11 = 00:30 le 01/12 LOCAL (décembre) ; 11:30 UTC le 30/11 = 23:30 le 30/11 local (novembre).
  const op = M.analyser([{ rule_id: 'R4-RENFORT-A', article: 'D', impact_eur: 100, created_at: '2026-11-30T12:30:00.000Z' }, { rule_id: 'R4-RENFORT-A', article: 'E', impact_eur: 10, created_at: '2026-11-30T11:30:00.000Z' }],
    { fuseau: 'Etc/GMT-12', aujourdhui: '2026-12-05', jourDansFuseau });
  assert.strictEqual(op.leviers[0].moisTotal, 100, 'UTC+12 : D est de décembre, E de novembre');
  assert.deepStrictEqual(P(op.registre.map(r => [r.jour, r.heure])), [['2026-12-01', '00:30'], ['2026-11-30', '23:30']]);
  // Dans un même jour de station, l'ordre est celui des instants (jamais celui des textes).
  const meme = M.analyser([{ rule_id: 'R4-RENFORT-A', article: 'Z', impact_eur: 1, created_at: '2026-12-05T12:00:00.000Z' }, { rule_id: 'R4-RENFORT-A', article: 'A', impact_eur: 1, created_at: '2026-12-05T20:00:00.000Z' }], MQ);
  assert.deepStrictEqual(P(meme.registre.map(r => r.sujet)), ['A', 'Z'], 'le plus récent d\'abord, quel que soit le texte');
  // Sans fuseau, aucun jour ni mois n'est deviné : décisions non datées, comptées à part.
  const sans = M.analyser(rows, { fuseau: null, aujourdhui: '2026-12-31', jourDansFuseau });
  assert.strictEqual(sans.nbToutes, 0); assert.strictEqual(sans.sansDate, 3, 'jamais ignorées en silence : comptées à part');
  const illisible = M.analyser([{ rule_id: 'R4-RENFORT-A', article: 'A', impact_eur: 5, created_at: 'pas une date' }], MQ);
  assert.strictEqual(illisible.sansDate, 1); assert.strictEqual(illisible.nbToutes, 0);
}
epreuveFrontieres(C); ok('frontières : jour et mois de la station à 23 h 30 locale après minuit UTC (Martinique), dernier soir d\'année, janvier, fuseau opposé UTC+12, fuseau absent, date illisible');
tue('le mois est celui de la date UTC', () => epreuveFrontieres(chargerCapital(muter(MOD, 'o.jourDansFuseau(t, o.fuseau)', "t.toISOString().slice(0, 10)", 'm'))));
tue('le registre est trié par le jour (texte)', () => epreuveFrontieres(chargerCapital(muter(MOD, 'return b.t - a.t || b.i - a.i;', 'return (b.jour + b.d.article).localeCompare(a.jour + a.d.article);', 'm'))));
tue('l\'heure est celle de l\'appareil', () => epreuveFrontieres(chargerCapital(muter(MOD, 'heure: j.heureStation(x.d.created_at, o.fuseau)', "heure: new Date(x.d.created_at).toISOString().slice(11, 16)", 'm'))));
tue('une décision sans date est ignorée sans être comptée', () => epreuveFrontieres(chargerCapital(muter(MOD, 'if (!jour) { sansDate++; return; }', 'if (!jour) { return; }', 'm'))));
tue('l\'axe oublie l\'année précédente', () => epreuveFrontieres(chargerCapital(muter(MOD, 'm = j.moisPrecedent(m);', "m = m.slice(0, 5) + String(Number(m.slice(5)) - 1).padStart(2, '0');", 'm'))));

// ============================================================ 4. échappement de tous les champs venus de la base
const XSS = '<img src=x onerror=alert(1)>';
function epreuveEchappement(M) {
  const rows = [
    { rule_id: 'R4-RENFORT-A', article: XSS, impact_eur: 10, created_at: '2026-12-26T15:00:00.000Z' },
    { rule_id: 'R3-HAUSSE', article: '', recommandation: XSS, impact_eur: 10, created_at: '2026-12-26T14:00:00.000Z' },
    { rule_id: 'R2-BAISSE', article: null, recommandation: '', categorie: XSS, impact_eur: 10, created_at: '2026-12-26T13:00:00.000Z' },
    { rule_id: 'R5-MARGE-ECART', article: '"onmouseover="x', impact_eur: 10, created_at: '2026-12-26T12:00:00.000Z' },
  ];
  const m = M.analyser(rows, MQ);
  const html = M.htmlRegistre(m, 'tout', 10) + M.htmlConseiller({ ok: true, nb: 3, potentiel: 30, topCategorie: XSS }) + M.htmlOpportunites({ ok: true, nb: 3, potentiel: 30, topCategorie: XSS });
  assert.ok(!/<img|onerror=alert\(1\)>/.test(html), 'aucun champ de base ne passe en HTML brut : ' + (html.match(/.{30}<img.{30}/) || [''])[0]);
  assert.ok(html.includes('&lt;img') && html.includes('&quot;onmouseover=&quot;x'), 'le texte est présent, échappé');
  assert.strictEqual((html.match(/&lt;img/g) || []).length >= 4, true, 'article, recommandation, catégorie de la décision, catégorie des opportunités');
}
epreuveEchappement(C); ok('échappement : article, recommandation, catégorie de la décision, catégorie des opportunités, guillemets');
tue('le titre de la ligne n\'est plus échappé', () => epreuveEchappement(chargerCapital(muter(MOD, "<b>' + esc(r.sujet) + '</b>", "<b>' + r.sujet + '</b>", 'm'))));
tue('la catégorie de l\'avis du conseiller n\'est plus échappée', () => epreuveEchappement(chargerCapital(muter(MOD, "esc(opp.topCategorie)", "(opp.topCategorie)", 'm'))));
tue('esc() ne protège plus que le « & »', () => epreuveEchappement(chargerCapital(MOD, muter(JMOD, ".replace(/[&<>\"']/g,", ".replace(/[&]/g,", 'esc'))));
// La lecture de la base ne sert QUE ces champs : ils sont tous passés par esc() à l'écriture, et la page n'écrit jamais un champ de base ailleurs.
{
  const corpsPage = sansCommentaires(PAGE.slice(PAGE.indexOf('<script>\n')));
  const lignes = corpsPage.split('\n').filter(l => /innerHTML\s*=/.test(l));
  lignes.forEach(l => assert.ok(!/ETAT\.decisions\.rows|\.article|\.categorie|\.recommandation|topCategorie/.test(l.replace(/J\.esc\([^)]*\)/g, '')), 'la page n\'écrit aucun champ de base sans esc : ' + l.trim()));
  ok('page : aucun champ de base écrit dans innerHTML sans passer par esc');
}

// ============================================================ 5. états, vocabulaire, aucun « + », aucun prix
function epreuveRegistre(M) {
  const m = M.analyser(ROWS, MQ);
  const html = M.htmlRegistre(m, 'tout', 10);
  assert.ok(/<div class="jr">Aujourd&#39;hui<small>samedi 26 décembre<\/small><\/div>/.test(html), 'titre du jour : Aujourd\'hui, avec la date en petit');
  assert.ok(/<div class="jr">Hier<small>vendredi 25 décembre<\/small><\/div>/.test(html));
  assert.ok(/<div class="jr">Vendredi 20 novembre<\/div>/.test(html) || /<div class="jr">Vendredi 20 novembre<\/div>/.test(html.replace(/&#39;/g, '\'')), 'jour plus ancien : date longue');
  assert.ok(/<span class="v">450 € estimés<\/span>/.test(html), 'valeur estimée, sans « + »');
  assert.ok(/<span class="v">baisse constatée 160 €<\/span>/.test(html), 'Baisses traitées : « baisse constatée 160 € »');
  assert.ok(/<span class="f">Renfort appliqué : <b>Produit exemple 1<\/b><\/span>/.test(html) && /Écart de marge corrigé : <b>Produit exemple 3<\/b>/.test(html) && /Baisse traitée : <b>/.test(html) && /Opportunité saisie : <b>/.test(html));
  assert.ok(!/class="c"|Renforts<\/span><span class="f"/.test(html), 'aucune étiquette de levier sur la ligne');
  assert.ok(!/\+\s?\d/.test(html), 'aucun « + » devant un montant');
  assert.ok(html.indexOf('Produit exemple 1') < html.indexOf('Produit exemple 2') && html.indexOf('Produit exemple 2') < html.indexOf('Produit exemple 3'), 'du plus récent au plus ancien');
  assert.ok(/Du plus récent au plus ancien/.test(html) && /Renforts, du plus récent au plus ancien/.test(M.htmlRegistre(m, 'R4-RENFORT-A', 10)));
  // Dix jours puis « Afficher plus »
  const beaucoup = []; for (let k = 0; k < 13; k++) beaucoup.push({ rule_id: 'R4-RENFORT-A', article: 'A' + k, impact_eur: 1, created_at: '2026-12-' + String(26 - k).padStart(2, '0') + 'T16:00:00.000Z' });
  const mb = M.analyser(beaucoup, MQ);
  const dix = M.htmlRegistre(mb, 'tout', 10);
  assert.strictEqual((dix.match(/class="jr"/g) || []).length, 10, 'les dix derniers jours qui ont des décisions');
  assert.ok(/<button type="button" class="plus" data-plus="1">Afficher plus<\/button>/.test(dix));
  const vingt = M.htmlRegistre(mb, 'tout', 20);
  assert.strictEqual((vingt.match(/class="jr"/g) || []).length, 13); assert.ok(!/Afficher plus/.test(vingt), 'plus de bouton quand tout est affiché');
  assert.ok(!/Afficher plus/.test(M.htmlRegistre(mb, 'tout', 13)));
  // Levier sans décision
  const sans = M.htmlRegistre(M.analyser(ROWS.filter(r => r.rule_id !== 'R2-BAISSE'), MQ), 'R2-BAISSE', 10);
  assert.ok(/Aucune décision Baisses traitées pour l(?:'|&#39;)instant/.test(sans) && !/class="ev"/.test(sans));
}
epreuveRegistre(C); ok('registre : jours de station, Aujourd\'hui et Hier, titre puis montant, « estimés » et « baisse constatée », aucun « + », aucune étiquette de levier, dix jours puis « Afficher plus »');
tue('un « + » devant le montant', () => epreuveRegistre(chargerCapital(muter(MOD, ": eur(x.d.impact_eur) + ' estimés'", ": '+' + eur(x.d.impact_eur) + ' estimés'", 'm'))));
tue('la baisse n\'est plus « baisse constatée »', () => epreuveRegistre(chargerCapital(muter(MOD, "'baisse constatée ' + eur(x.d.impact_eur)", "eur(x.d.impact_eur) + ' estimés'", 'm'))));
tue('le registre affiche tous les jours', () => epreuveRegistre(chargerCapital(muter(MOD, 'jours.slice(0, nbJours || JOURS_REGISTRE)', 'jours.slice(0)', 'm'))));
tue('« Afficher plus » ne disparaît jamais', () => epreuveRegistre(chargerCapital(muter(MOD, "(jours.length > gardes.length ?", "(true ?", 'm'))));
tue('une étiquette de levier est ajoutée à la ligne', () => epreuveRegistre(chargerCapital(muter(MOD, "'<span class=\"f\">' + esc(r.titre)", "'<span class=\"c\">' + esc(r.levier) + '</span><span class=\"f\">' + esc(r.titre)", 'm'))));
tue('le titre du jour ne dit plus « Hier »', () => epreuveRegistre(chargerCapital(muter(MOD, "rel === 'Hier'", "rel === 'Avant-hier'", 'm'))));

// ---- vocabulaire, prix, sources : sur la page et le module, commentaires exclus ----
const TEXTE = sansCommentaires(PAGE) + '\n' + sansCommentaires(MOD);
function epreuveVocabulaire(texte) {
  assert.ok(!/\bgains?\b|gagné|créée?s?\b|génér[ée]e?s?\b|™|rentabilis|rentables|Top 3|plus rentables|principalement|le plus de potentiel|NEXUS coûte/i.test(texte), 'vocabulaire interdit : ' + ((texte.match(/.{20}(\bgains?\b|gagné|créée?s?\b|génér[ée]e?s?\b|™|rentabilis|rentables|Top 3|principalement|NEXUS coûte).{20}/i) || [''])[0]));
  assert.ok(!/\bROI\b|Investissement|abonnement|Provisoire|DEBUT_ABONNEMENT|COUT_MENSUEL|\b399\b/.test(texte), 'aucun prix ni abonnement dans ce lot (lot 2) : ' + ((texte.match(/.{20}(\bROI\b|abonnement|DEBUT_ABONNEMENT|COUT_MENSUEL|\b399\b).{20}/) || [''])[0]));
  assert.ok(!/\p{Extended_Pictographic}/u.test(texte), 'aucun emoji');
  assert.ok(!/(?:^|[^\w.])\d+(?:[.,]\d+)? ?%/.test(texte.replace(/<style>[\s\S]*?<\/style>/g, '')), 'aucun pourcentage de valeur : ' + ((texte.replace(/<style>[\s\S]*?<\/style>/g, '').match(/.{20}(?:^|[^\w.])\d+(?:[.,]\d+)? ?%.{10}/) || [''])[0]));
  assert.ok(!/\u00A0|\u202F|\u2014/.test(texte.replace(/<title>[^<]*<\/title>/, '')), 'ni espace insécable ni tiret cadratin (le titre d\'onglet garde son format « NEXUS — page », comme toutes les pages)');
}
epreuveVocabulaire(TEXTE); ok('vocabulaire : ni gain, ni gagné, ni créée, ni générée, ni ™, ni Top 3, ni ROI, ni prix 399, ni abonnement, ni pourcentage, ni emoji');
tue('« gains » dans l\'avis', () => epreuveVocabulaire(TEXTE + ' Vos gains proviennent principalement'));
tue('le prix 399 revient', () => epreuveVocabulaire(TEXTE + ' const COUT_MENSUEL_PRO = 399;'));
tue('DEBUT_ABONNEMENT_PRO revient', () => epreuveVocabulaire(TEXTE + ' const DEBUT_ABONNEMENT_PRO = new Date(2026, 6, 1);'));
tue('un pourcentage revient', () => epreuveVocabulaire(TEXTE + ' vs mois précédent +12,3 %'));
tue('le Top 3 revient', () => epreuveVocabulaire(TEXTE + ' Top 3 des décisions'));
tue('un emoji revient', () => epreuveVocabulaire(TEXTE + ' 💎'));
// La page ne lit AUCUNE colonne de `sites` (le prix par site est le lot 2) : le banc de fumée refuse une colonne absente des migrations.
function epreuveSansSites(page) {
  const t = sansCommentaires(page);
  assert.ok(!/from\(['"]sites['"]\)/.test(t), 'la page ne lit pas la table sites');
  assert.ok(!/abonnement_prix_mensuel_ht|abonnement_debut/.test(t + sansCommentaires(MOD)), 'aucune colonne de prix');
}
epreuveSansSites(PAGE); ok('aucune lecture de la table sites ni des colonnes de prix (lot 2)');
tue('la page lit les colonnes de prix de sites', () => epreuveSansSites(PAGE.replace('const [decisions, opp] =', "nexusClient.from('sites').select('abonnement_prix_mensuel_ht, abonnement_debut'); const [decisions, opp] =")));

function epreuveBlocs(M) {
  const c = M.htmlConseiller({ ok: true, nb: 14, potentiel: 9300, topCategorie: 'Catégorie exemple 1' });
  assert.ok(/Vos décisions validées portent sur quatre leviers, présentés séparément : leurs montants sont des estimations de natures différentes et ne s&#39;additionnent pas\./.test(c));
  assert.ok(/Opportunités en attente : 14, pour un potentiel estimé de 9 300 €, surtout dans la catégorie Catégorie exemple 1\./.test(c), 'opportunités en valeur estimée');
  assert.ok(!/plus (important|lourd|élevé)|principal|surtout dans le levier|grâce à|à cause/i.test(c), 'aucun classement des natures ni causalité');
  assert.ok(!/Opportunités en attente/.test(M.htmlConseiller({ ok: false })) && !/Opportunités en attente/.test(M.htmlConseiller({ ok: true, nb: 0, potentiel: 0 })), 'sans opportunités ou source indisponible : aucune phrase');
  assert.ok(/href="NEXUS-Journal-v1\.html">Ouvrir le Journal NEXUS<\/a>/.test(M.LIEN_JOURNAL) && !/Top 3/.test(M.LIEN_JOURNAL));
  assert.ok(/Comment lire ce Capital/.test(M.AIDE) && /ne les additionne pas/.test(M.AIDE));
  const o = M.htmlOpportunites({ ok: true, nb: 14, potentiel: 9300, topCategorie: 'x' });
  assert.ok(/<div class="gros2" data-nb="14">14<\/div><p>recommandations en attente, potentiel estimé 9 300 €<\/p><a class="lien" href="NEXUS-Produits-v1\.html">Voir dans Produits<\/a>/.test(o));
  assert.ok(/<div class="nd-b"><b>Source indisponible :<\/b> opportunités\. Rechargez la page\.<\/div>/.test(M.htmlOpportunites({ ok: false })) && !/gros2/.test(M.htmlOpportunites({ ok: false })), 'opportunités illisibles : « Source indisponible », jamais 0');
  assert.ok(/<div class="gros2" data-nb="1">1<\/div><p>recommandation en attente, potentiel estimé 5 €/.test(M.htmlOpportunites({ ok: true, nb: 1, potentiel: 5 })));
  assert.ok(/<div class="gros2" data-nb="0">0<\/div><p>recommandation en attente<\/p>/.test(M.htmlOpportunites({ ok: true, nb: 0, potentiel: 0 })), 'lue et vide : 0, sans potentiel');
  assert.ok(/Source indisponible :<\/b> décisions\. Rechargez la page\. Aucun montant n&#39;est affiché\.|Source indisponible :<\/b> décisions\. Rechargez la page\. Aucun montant n'est affiché\./.test(M.htmlDecisionsIndisponibles()));
  assert.ok(/Aucune décision validée pour l'instant/.test(M.VIDE) && /leur valeur estimée apparaîtra ici/.test(M.VIDE));
  assert.ok(/1 décision sans date lisible n'est pas comptée/.test(M.htmlSansDate(1)) && /2 décisions sans date lisible ne sont pas comptées/.test(M.htmlSansDate(2)) && M.htmlSansDate(0) === '');
}
epreuveBlocs(C); ok('blocs : avis du conseiller en valeur estimée sans classement, lien vers le Journal, aide, opportunités avec leur lien Produits, états nommés');
tue('l\'avis reclasse les natures', () => epreuveBlocs(chargerCapital(muter(MOD, "var t = 'Vos décisions validées portent sur quatre leviers", "var t = 'Vos décisions portent principalement sur le levier le plus important, quatre leviers", 'm'))));
tue('une source d\'opportunités illisible dit 0', () => epreuveBlocs(chargerCapital(muter(MOD, "if (!opp || opp.ok !== true) return tete + '<div class=\"nd-b\">", "if (!opp) return tete + '<div class=\"nd-b\">", 'm'))));
tue('le lien Produits pointe ailleurs', () => epreuveBlocs(chargerCapital(muter(MOD, 'href="NEXUS-Produits-v1.html">Voir dans Produits', 'href="NEXUS-Scanner-v1.html">Voir dans Produits', 'm'))));
tue('le lien du Journal pointe ailleurs', () => epreuveBlocs(chargerCapital(muter(MOD, 'href="NEXUS-Journal-v1.html">Ouvrir', 'href="NEXUS-Journal.html">Ouvrir', 'm'))));

// ============================================================ 6. courbes et info-bulle
function epreuveCourbes(M) {
  const m = M.analyser(ROWS, MQ);
  const h = M.htmlCourbes(m, 'tout', null);
  assert.strictEqual((h.match(/class="mini"/g) || []).length, 4, 'quatre courbes sous « Toutes »');
  assert.strictEqual((M.htmlCourbes(m, 'R4-RENFORT-A', null).match(/class="mini"/g) || []).length, 1); assert.ok(/class="grille seul"/.test(M.htmlCourbes(m, 'R4-RENFORT-A', null)));
  m.leviers.forEach(l => {
    const re = new RegExp('data-levier="' + l.id + '"[\\s\\S]*?<div class="fin" data-fin="(\\d+)"><b>([^<]*)<\\/b><span>([^<]*)<\\/span><\\/div><svg[^>]*data-cumul|data-levier="' + l.id + '"[\\s\\S]*?<div class="fin" data-fin="(\\d+)"><b>([^<]*)<\\/b><span>([^<]*)<\\/span><\\/div><svg');
    const x = re.exec(h); assert.ok(x, l.id + ' : valeur avant le dessin');
    assert.strictEqual(Number(x[1] || x[4]), l.total, l.id + ' : valeur au bout de la ligne = montant du levier');
    assert.strictEqual(x[3] || x[6], l.nature);
  });
  // ordre : valeur, puis dessin, puis les mois ; les mois sont ceux de l'axe
  const mini = h.split('class="mini"')[1];
  assert.ok(mini.indexOf('class="fin"') < mini.indexOf('<svg') && mini.indexOf('<svg') < mini.indexOf('class="ax"'));
  assert.ok(/<span>oct\.<\/span><span>déc\.<\/span>/.test(mini));
  assert.ok(/<svg viewBox="0 0 300 80" role="group" tabindex="0" data-trace="R4-RENFORT-A"/.test(mini), 'courbe focusable au clavier');
  assert.strictEqual((mini.match(/<circle /g) || []).length, 3, 'un point par mois');
  assert.ok(/<polyline points="0\.0,/.test(mini) && /cx="300\.0" cy="5\.0" r="4"/.test(mini), 'le dernier point est au sommet, plus gros');
  // levier sans décision
  const zero = M.htmlCourbes(M.analyser(ROWS.filter(r => r.rule_id !== 'R2-BAISSE'), MQ), 'tout', null);
  assert.ok(/data-levier="R2-BAISSE"><div class="mlb">Baisses traitées<\/div><div class="vide">Aucune valeur à tracer pour ce levier<\/div>/.test(zero));
  // historique d'un seul mois : la valeur, sans courbe
  const un = M.htmlCourbes(M.analyser([{ rule_id: 'R4-RENFORT-A', article: 'A', impact_eur: 9, created_at: '2026-12-26T15:00:00.000Z' }], MQ), 'R4-RENFORT-A', null);
  assert.ok(/Historique trop court pour tracer une courbe/.test(un) && !/<svg/.test(un) && /<b>9 €<\/b>/.test(un));
  // info-bulle
  assert.strictEqual(M.texteInfobulle(m, 'R4-RENFORT-A', 2), 'décembre 2026 : 1 830 € estimés');
  assert.strictEqual(M.texteInfobulle(m, 'R4-RENFORT-A', 0), 'octobre 2026 : 1 000 € estimés');
  assert.strictEqual(M.texteInfobulle(m, 'R2-BAISSE', 2), 'décembre 2026 : 160 € baisse constatée');
  assert.strictEqual(M.texteInfobulle(m, 'R4-RENFORT-A', 3), ''); assert.strictEqual(M.texteInfobulle(m, 'X', 0), '');
  const ouvert = M.htmlCourbes(m, 'tout', { levier: 'R4-RENFORT-A', index: 1, texte: M.texteInfobulle(m, 'R4-RENFORT-A', 1) });
  assert.ok(/<div class="tip" data-tip="R4-RENFORT-A" role="status">novembre 2026 : 1 380 € estimés<\/div>/.test(ouvert) && (ouvert.match(/<div class="tip"[^>]* hidden>/g) || []).length === 3, 'une seule info-bulle ouverte');
  assert.strictEqual((ouvert.match(/class="on"/g) || []).length, 1, 'le point ouvert est marqué');
}
epreuveCourbes(C); ok('courbes : une par levier, valeur au-dessus de la ligne et égale au montant, mois sous le dessin, focusable, levier vide et historique court nommés, info-bulle (mois, valeur cumulée, nature)');
tue('la valeur de la courbe n\'est plus le montant du levier', () => epreuveCourbes(chargerCapital(muter(MOD, "'<div class=\"fin\" data-fin=\"' + Math.round(l.total) + '\">", "'<div class=\"fin\" data-fin=\"' + Math.round(l.total + 1) + '\">", 'm'))));
tue('la valeur passe sous le dessin', () => epreuveCourbes(chargerCapital(muter(MOD, "'<div class=\"trace\">' + fin + svg", "'<div class=\"trace\">' + svg + fin", 'm'))));
tue('la courbe n\'est plus focusable', () => epreuveCourbes(chargerCapital(muter(MOD, 'role="group" tabindex="0" data-trace', 'role="group" data-trace', 'm'))));
tue('« Toutes » n\'a plus que la première courbe', () => epreuveCourbes(chargerCapital(muter(MOD, "var liste = filtre === 'tout' ? modele.leviers :", "var liste = filtre === 'tout' ? modele.leviers.slice(0, 1) :", 'm'))));
tue('un levier sans décision trace une courbe', () => epreuveCourbes(chargerCapital(muter(MOD, 'if (!l.nb) return', 'if (false) return', 'm'))));

function epreuveInfobulle(M) {
  const s = M.infobulleSuivante, nb = 6;
  const ouvre = s(null, { type: 'focus', levier: 'a', nb }); assert.deepStrictEqual(P(ouvre), { levier: 'a', index: 5 }, 'le focus clavier ouvre le dernier mois');
  assert.deepStrictEqual(P(s(ouvre, { type: 'fleche', levier: 'a', delta: -1, nb })), { levier: 'a', index: 4 });
  assert.deepStrictEqual(P(s({ levier: 'a', index: 0 }, { type: 'fleche', levier: 'a', delta: -1, nb })), { levier: 'a', index: 0 }, 'pas de sortie par la gauche');
  assert.deepStrictEqual(P(s({ levier: 'a', index: 5 }, { type: 'fleche', levier: 'a', delta: 1, nb })), { levier: 'a', index: 5 }, 'pas de sortie par la droite');
  assert.deepStrictEqual(P(s(ouvre, { type: 'debut', levier: 'a', nb })), { levier: 'a', index: 0 }); assert.deepStrictEqual(P(s(ouvre, { type: 'fin', levier: 'a', nb })), { levier: 'a', index: 5 });
  assert.strictEqual(s(ouvre, { type: 'perte', levier: 'a', nb }), null, 'le focus qui part ferme l\'info-bulle : jamais collante');
  assert.deepStrictEqual(P(s(ouvre, { type: 'perte', levier: 'b', nb })), { levier: 'a', index: 5 }, 'le départ d\'une autre courbe ne ferme pas celle-ci');
  assert.strictEqual(s(ouvre, { type: 'echap', nb }), null, 'Échap ferme');
  assert.strictEqual(s(null, { type: 'echap', nb }), null);
  const touche = s(null, { type: 'toucher', levier: 'a', index: 2, nb }); assert.deepStrictEqual(P(touche), { levier: 'a', index: 2 }, 'un toucher montre le mois');
  assert.strictEqual(s(touche, { type: 'toucher', levier: 'a', index: 2, nb }), null, 'un second toucher sur le même point la ferme');
  assert.deepStrictEqual(P(s(touche, { type: 'toucher', levier: 'a', index: 3, nb })), { levier: 'a', index: 3 }, 'un toucher sur un autre mois la déplace');
  assert.deepStrictEqual(P(s(touche, { type: 'toucher', levier: 'b', index: 2, nb })), { levier: 'b', index: 2 });
  assert.strictEqual(s(touche, { type: 'ailleurs', nb }), null, 'un toucher ailleurs la ferme');
  assert.deepStrictEqual(P(s(touche, { type: 'inconnu', nb })), { levier: 'a', index: 2 }, 'un événement inconnu ne change rien');
  assert.strictEqual(s(null, { type: 'focus', levier: 'a', nb: 0 }), null, 'sans mois, rien à montrer');
}
epreuveInfobulle(C); ok('info-bulle : focus clavier, flèches bornées, début et fin, Échap, perte de focus, premier et second toucher, toucher ailleurs ; jamais collante');
tue('le focus qui part ne ferme plus l\'info-bulle (effet collant)', () => epreuveInfobulle(chargerCapital(muter(MOD, "case 'perte': return etat && etat.levier === evt.levier ? null : etat;", "case 'perte': return etat;", 'm'))));
tue('un toucher ailleurs ne ferme plus', () => epreuveInfobulle(chargerCapital(muter(MOD, "case 'ailleurs': return null;", "case 'ailleurs': return etat;", 'm'))));
tue('un second toucher ne ferme pas', () => epreuveInfobulle(chargerCapital(muter(MOD, "if (etat && etat.levier === evt.levier && etat.index === evt.index) return null;", '', 'm'))));
tue('Échap ne ferme pas', () => epreuveInfobulle(chargerCapital(muter(MOD, "case 'echap': return null;", "case 'echap': return etat;", 'm'))));
tue('les flèches sortent de l\'axe', () => epreuveInfobulle(chargerCapital(muter(MOD, 'Math.max(0, Math.min(n - 1, etat.index + evt.delta))', 'etat.index + evt.delta', 'm'))));
tue('le focus du départ d\'une autre courbe ferme celle-ci', () => epreuveInfobulle(chargerCapital(muter(MOD, "case 'perte': return etat && etat.levier === evt.levier ? null : etat;", "case 'perte': return null;", 'm'))));

// ============================================================ 7. la page entière, script inline exécuté
const SCRIPT = (src) => { const m = /<script>\n([\s\S]*?)<\/script>\s*<\/body>/.exec(src); assert.ok(m, 'script inline de la page introuvable'); return m[1]; };
function constructeur(reponses, journal) {
  return function from(table) {
    const q = { table, filtres: [], colonnes: null, ordres: [], plage: null };
    journal.push(q);
    const b = {
      select(c) { q.colonnes = c; return b; },
      eq(c, v) { q.filtres.push(['eq', c, v]); return b; },
      order(c, o) { q.ordres.push([c, o && o.ascending]); return b; },
      range(a, z) { q.plage = [a, z]; return b; },
      then(res, rej) { const r = reponses[table]; return Promise.resolve(typeof r === 'function' ? r(q) : (r || { data: [], error: null })).then(res, rej); },
    };
    return b;
  };
}
const attente = () => new Promise(r => setImmediate(r));
async function scenario(o) {
  o = Object.assign({ page: PAGE, mod: MOD, fuseau: 'America/Martinique', now: '2026-12-27T03:30:00.000Z', site: 'site-fictif', gestion: true, reponses: {}, employe: {}, opp: null }, o);
  const journal = [], appels = { gestion: [], exiger: [], conseiller: [], marge: [] };
  const ecouteurs = {}, focus = [];
  // Comme un navigateur qui remplace le contenu : l'élément qui avait le focus le perd, et « focusout » part AVANT le nouveau contenu.
  let contenuRacine = '', focusActuel = null;
  const racine = { get innerHTML() { return contenuRacine; }, set innerHTML(v) {
      if (focusActuel && ecouteurs.focusout) { const a = focusActuel; focusActuel = null; ecouteurs.focusout({ target: { closest: s => (s === '[data-trace]' ? { getAttribute: k => a[k] } : null) } }); }
      contenuRacine = v; },
    addEventListener(t, f) { ecouteurs[t] = f; }, querySelector(sel) { return { focus() { focus.push(sel); } }; } };
  const docEcouteurs = {};
  const bandeau = { innerHTML: '' };
  const fixe = new Date(o.now).getTime();
  class DateFixe extends Date { constructor(...a) { super(...(a.length ? a : [fixe])); } static now() { return fixe; } }
  const employee = Object.assign({ id: 'u1', site_id: o.site, role: 'gerant' }, o.employe);
  const SR = require('./nexus-site-requis.js');
  const ctx = {
    console: { log() {}, error() {}, warn() {} }, Intl, Date: DateFixe, Promise, Math, JSON, String, Number, Object, Array, Set, Map, setTimeout, setImmediate,
    document: { getElementById: id => id === 'racine' ? racine : id === 'bandeau' ? bandeau : { innerHTML: '' }, addEventListener(t, f) { docEcouteurs[t] = f; } },
    nexusClient: { from: constructeur(o.reponses, journal) },
    nexusRequireAuth: () => Promise.resolve(employee),
    nexusRequireGestion: (e, opts) => { appels.gestion.push(opts); return o.gestion; },
    NexusForfait: { nexusRequireProfessional: () => Promise.resolve(true) },
    NexusBanniereStation: { html: (s, opt) => { appels.banniere = opt; return '<div class="am-banniere"></div>'; }, apercuDemande: () => false, suivreTheme() {} },
    NexusSiteRequis: { exiger: (s, nom) => { appels.exiger.push(nom); return SR.exiger(s, nom); } },
    nexusFuseauSite: () => Promise.resolve(o.fuseau),
    NexusJournalJour: chargerSeul(JMOD).module.exports,
    NexusImpactNatures: NATURES,
    NexusPeriodes: { analyserPeriodes: rows => ({ periodeAffichage: rows.length ? { debut: 'p' } : null, rowsAffichage: rows }) },
    NexusConseiller: { calculerCandidatsProduits: (rows, opt) => { appels.conseiller.push([rows.length, opt && opt.fuseau]); return (o.opp && o.opp.candidats) || []; } },
    NexusMarge: { ecartsMargeDeLaPeriode: (rows, opt) => { appels.marge.push(opt); return (o.opp && o.opp.marge) || []; } },
  };
  vm.createContext(ctx);
  ctx.NexusCapitalValeur = chargerSeul(o.mod, { NexusJournalJour: ctx.NexusJournalJour, NexusImpactNatures: NATURES }).module.exports;
  vm.runInContext(BLOC_FUSEAU.replace(/async function nexusFuseauSite[\s\S]*?\n}\n(?=async function nexusLireFuseauSite)/, '').replace(/async function nexusLireFuseauSite[\s\S]*?\n}\n(?=\n?\/\*\*\n \* « Aujourd)/, ''), ctx);
  ctx.nexusFuseauSite = () => Promise.resolve(o.fuseau);
  vm.runInContext(SCRIPT(o.page), ctx);
  for (let i = 0; i < 40; i++) await attente();
  const cible = (map) => ({ closest: s => map[s] || null });
  const el = (attrs, extra) => Object.assign({ getAttribute: k => attrs[k] }, extra || {});
  return {
    journal, appels, racine, bandeau, ctx, focus, ecouteurs, docEcouteurs,
    clic: (sel, attrs, extra) => ecouteurs.click({ target: cible({ [sel]: el(attrs || {}, extra) }), clientX: extra && extra.clientX }),
    clicVide: () => ecouteurs.click({ target: cible({}) }),
    evt: (type, sel, attrs, ev) => { if (type === 'focusin') focusActuel = attrs; if (type === 'focusout') focusActuel = null; return ecouteurs[type](Object.assign({ target: cible(sel ? { [sel]: el(attrs || {}) } : {}) }, ev || {})); },
  };
}
const tables = j => j.map(q => q.table).sort();
const filtre = (q, op, c) => (q.filtres.find(f => f[0] === op && f[1] === c) || [])[2];
const decisionsOk = rows => ({ journal_decisions: q => (q.colonnes && /candidate_id/.test(q.colonnes) ? { data: [], error: null } : { data: rows, error: null }) });
const OPP = { candidats: [{ candidate_id: 'c1', categorie: 'Catégorie exemple 1', impact_eur: 300 }, { candidate_id: 'c2', categorie: 'Catégorie exemple 2', impact_eur: 100 }, { candidate_id: 'c3', categorie: 'Catégorie exemple 1', impact_eur: 50 }],
  marge: [{ candidate_id: 'm1', categorie: 'Catégorie exemple 3', gainPotentiel: 20, validee: false }, { candidate_id: 'm2', categorie: 'Catégorie exemple 3', gainPotentiel: 999, validee: true }] };
const REP_PLEIN = Object.assign({ products: { data: [{ categorie: 'c', article: 'A', ca: 1, marge: 1, periode_debut: '2026-11-01', periode_fin: '2026-11-30' }], error: null },
  produits_appel: { data: [], error: null }, marge_exceptions: { data: [], error: null } }, decisionsOk(ROWS));
const rep = (x) => Object.assign({}, REP_PLEIN, x);

(async () => {
  // ---- 7a. non-régression des tables, des filtres de station et des valeurs affichées ; jour de la station à 23 h 30 locale après minuit UTC
  async function epreuveLectures(o) {
    const s = await scenario(Object.assign({ reponses: REP_PLEIN, opp: OPP }, o));
    const dec = s.journal.find(q => q.table === 'journal_decisions' && /created_at/.test(q.colonnes || ''));
    assert.ok(dec, 'lecture des décisions');
    assert.strictEqual(filtre(dec, 'eq', 'site'), 'site-fictif', 'journal_decisions : filtre de station');
    assert.ok(/created_at/.test(dec.colonnes) && !/\bdate\b|\bheure\b/.test(dec.colonnes.replace(/created_at/g, '')), 'la date TEXTE et l\'heure ne sont plus lues : created_at');
    assert.deepStrictEqual(P(dec.ordres), [['created_at', true], ['id', true]], 'ordre total (created_at puis id) : la lecture par pages de 1000 ne perd ni ne double aucune ligne');
    assert.deepStrictEqual(P(dec.plage), [0, 999]);
    ['products', 'produits_appel', 'marge_exceptions'].forEach(t => assert.strictEqual(filtre(s.journal.find(q => q.table === t), 'eq', 'site'), 'site-fictif', t + ' : filtre de station'));
    assert.strictEqual(s.journal.filter(q => q.table === 'journal_decisions').length, 2, 'journal_decisions : les décisions et les validations des opportunités');
    assert.ok(!s.journal.some(q => q.table === 'sites'), 'aucune lecture de la table sites');
    assert.deepStrictEqual(P(tables(s.journal).filter((t, i, a) => a.indexOf(t) === i)), ['journal_decisions', 'marge_exceptions', 'products', 'produits_appel']);
    return s;
  }
  const s0 = await epreuveLectures({});
  await epreuveLectures({ now: '2026-12-26T12:30:00.000Z', fuseau: 'Etc/GMT-12' });
  ok('page : tables et filtres de station inchangés, lecture par created_at puis id, aucune lecture de sites');
  await tueA('une source change de filtre de station', () => epreuveLectures({ page: muter(PAGE, ".from('products')\n          .select('categorie, article, ca, marge, periode_debut, periode_fin')\n          .eq('site', siteId)", ".from('products')\n          .select('categorie, article, ca, marge, periode_debut, periode_fin')\n          .eq('site_id', siteId)", 'p') }));
  await tueA('les décisions sont lues par la date TEXTE', () => epreuveLectures({ page: muter(PAGE, ".select('id, rule_id, recommandation, impact_eur, article, categorie, created_at')", ".select('id, rule_id, recommandation, impact_eur, article, categorie, date, heure, created_at')", 'p') }));
  await tueA('l\'ordre perd son second critère', () => epreuveLectures({ page: muter(PAGE, "        .order('id', { ascending: true }));", "        );", 'p') }));
  await tueA('le filtre de station des décisions disparaît', () => epreuveLectures({ page: muter(PAGE, ".select('id, rule_id, recommandation, impact_eur, article, categorie, created_at')\n        .eq('site', siteId)", ".select('id, rule_id, recommandation, impact_eur, article, categorie, created_at')\n        .eq('site', 'autre')", 'p') }));

  // Les valeurs affichées par la page sont celles du jeu fixe (mêmes chiffres que le module) ; aujourd'hui = samedi 26 décembre de la station
  const html = s0.racine.innerHTML;
  const puces = html.slice(html.indexOf('class="puces"'), html.indexOf('class="note"'));
  assert.ok(/<span class="lb">Toutes<\/span><span class="n">8<\/span><span class="m">décisions<\/span><span class="mm">Ce mois-ci : 4 décisions<\/span>/.test(puces));
  assert.ok(/<span class="lb">Renforts<\/span><span class="n">1 830 €<\/span><span class="m">estimés · 3 décisions<\/span><span class="mm">Ce mois-ci : 450 €<\/span>/.test(puces));
  assert.ok(/<span class="lb">Opportunités saisies<\/span><span class="n">560 €<\/span><span class="m">estimés · 2 décisions<\/span><span class="mm">Ce mois-ci : 210 €<\/span>/.test(puces));
  assert.ok(/<span class="lb">Baisses traitées<\/span><span class="n">160 €<\/span><span class="m">baisse constatée · 1 décision<\/span><span class="mm">Ce mois-ci : 160 €<\/span>/.test(puces), 'le mois de Baisses traitées ne répète pas la nature');
  assert.ok(/<span class="lb">Écarts de marge<\/span><span class="n">130 €<\/span><span class="m">estimés · 2 décisions<\/span><span class="mm">Ce mois-ci : 90 €<\/span>/.test(puces));
  assert.ok(/<div class="jr">Aujourd&#39;hui<small>samedi 26 décembre<\/small><\/div>/.test(html), 'la date affichée est celle de la station (23 h 30 à Martinique, déjà le 27 en UTC)');
  assert.ok(!/12 480|2 680|\bTotal\b/.test(html), 'aucune somme des leviers dans la page');
  // opportunités : le calcul est celui du moteur partagé, la page n'en refait aucun
  assert.ok(/<div class="gros2" data-nb="4">4<\/div><p>recommandations en attente, potentiel estimé 470 €<\/p>/.test(html), 'opportunités : 3 candidats non validés + 1 écart de marge non validé = 4, 300 + 100 + 50 + 20 = 470');
  assert.ok(/surtout dans la catégorie Catégorie exemple 1\./.test(html));
  assert.ok(s0.appels.conseiller.length === 1 && s0.appels.conseiller[0][1] === 'America/Martinique' && s0.appels.marge.length === 1, 'calculerCandidatsProduits et ecartsMargeDeLaPeriode appelés, avec le fuseau de la station');
  ok('page : valeurs affichées = jeu fixe (leviers, ce mois-ci, Toutes), jour de la station, opportunités du moteur partagé, aucune somme');
  // validations : une décision déjà validée sort des opportunités (non-régression du filtre « validées »)
  async function epreuveValidees(page) {
    const s = await scenario({ page, opp: OPP, reponses: rep({ journal_decisions: q => (/candidate_id/.test(q.colonnes || '') ? { data: [{ candidate_id: 'c1' }], error: null } : { data: ROWS, error: null }) }) });
    assert.ok(/data-nb="3"[^>]*>3<\/div><p>recommandations en attente, potentiel estimé 170 €/.test(s.racine.innerHTML), 'c1 (300) est validée : 3 en attente, 100 + 50 + 20');
  }
  await epreuveValidees(PAGE); ok('page : une opportunité déjà validée n\'est plus en attente');
  await tueA('les validations ne sont plus retirées', () => epreuveValidees(muter(PAGE, "candidats.filter(c => c.r5 || !validees.has(c.candidate_id))", "candidats.filter(c => true)", 'p')));

  // ---- 7b. fuseau opposé : le jour change autour de minuit
  const op = await scenario({ reponses: REP_PLEIN, opp: OPP, now: '2026-12-26T12:30:00.000Z', fuseau: 'Etc/GMT-12' });
  assert.ok(/<div class="jr">Aujourd&#39;hui<small>dimanche 27 décembre<\/small><\/div>|<div class="jr">Hier<small>samedi 26 décembre<\/small><\/div>/.test(op.racine.innerHTML), 'UTC+12 : 12 h 30 UTC le 26 est 00 h 30 le 27 à la station');
  ok('page : fuseau opposé (UTC+12), le jour de la station avance avant l\'UTC');
  await tueA('le jour est la date UTC de l\'appareil', async () => {
    const s = await scenario({ reponses: REP_PLEIN, opp: OPP, page: muter(PAGE, 'nexusJourDansFuseau(new Date(), ETAT.fuseau)', 'new Date().toISOString().slice(0, 10)', 'p') });
    assert.ok(/<div class="jr">Aujourd&#39;hui<small>samedi 26 décembre<\/small><\/div>/.test(s.racine.innerHTML));
  });

  // ---- 7c. garde : créateur admis, employé simple renvoyé avant toute lecture
  const g = await scenario({ reponses: REP_PLEIN });
  assert.deepStrictEqual(P(g.appels.gestion), [{ createur: true }], 'garde partagée avec l\'option créateur');
  const refus = await scenario({ gestion: false, employe: { role: 'employee' }, reponses: REP_PLEIN });
  assert.strictEqual(refus.journal.length, 0, 'un employé simple est renvoyé : aucune lecture');
  ok('garde : nexusRequireGestion(employee, { createur: true }) ; refus avant toute lecture');
  async function epreuveGarde(page) {
    const a = await scenario({ page, reponses: REP_PLEIN }), r = await scenario({ page, gestion: false, reponses: REP_PLEIN });
    assert.deepStrictEqual(P(a.appels.gestion), [{ createur: true }]); assert.strictEqual(r.journal.length, 0);
  }
  await tueA('l\'option créateur est retirée', () => epreuveGarde(muter(PAGE, 'nexusRequireGestion(employee, { createur: true })', 'nexusRequireGestion(employee)', 'p')));
  await tueA('le refus ne bloque plus les lectures', () => epreuveGarde(muter(PAGE, 'if (!nexusRequireGestion(employee, { createur: true })) return;', 'nexusRequireGestion(employee, { createur: true });', 'p')));

  // ---- 7d. site obligatoire : sans site, aucune lecture
  async function epreuveSite(page) {
    const s = await scenario({ page, site: '', reponses: REP_PLEIN });
    assert.strictEqual(s.journal.length, 0, 'sans station : aucune lecture');
    assert.ok(/Non disponible :<\/b> aucune station n(?:'|&#39;)est sélectionnée\./.test(s.racine.innerHTML), 'dit, jamais un Capital vide : ' + s.racine.innerHTML.slice(0, 160));
  }
  await epreuveSite(PAGE); ok('site obligatoire : sans station, aucune lecture, message dit');
  await tueA('la garde de site de la page est retirée', () => epreuveSite(muter(PAGE, "try { NexusSiteRequis.exiger(SITE_ACTUEL, 'Capital'); } catch (e) { montrerIndisponible('aucune station n\\'est sélectionnée.'); return; }", '', 'p')));
  async function epreuveExiger(page) {
    const s = await scenario({ page, reponses: REP_PLEIN, opp: OPP });
    ['Capital', 'Capital : décisions', 'Capital : opportunités'].forEach(nom => assert.ok(s.appels.exiger.includes(nom), 'NexusSiteRequis.exiger avant : ' + nom));
  }
  await epreuveExiger(PAGE); ok('NexusSiteRequis.exiger appelé avant la page, avant les décisions et avant les opportunités');
  await tueA('la lecture des décisions n\'appelle plus exiger', () => epreuveExiger(muter(PAGE, "NexusSiteRequis.exiger(siteId, 'Capital : décisions');", '', 'p')));
  await tueA('la lecture des opportunités n\'appelle plus exiger', () => epreuveExiger(muter(PAGE, "NexusSiteRequis.exiger(siteId, 'Capital : opportunités');", '', 'p')));

  // ---- 7e. une erreur de lecture n'est jamais « aucune décision » ni « 0 en attente »
  async function epreuveErreurDecisions(page) {
    const s = await scenario({ page, opp: OPP, reponses: rep({ journal_decisions: q => (/candidate_id/.test(q.colonnes || '') ? { data: [], error: null } : { data: null, error: { message: 'panne' } }) }) });
    const h = s.racine.innerHTML;
    assert.ok(/Source indisponible :<\/b> décisions\. Rechargez la page\. Aucun montant n(?:'|&#39;)est affiché\./.test(h), 'décisions en erreur : source indisponible, nommée');
    assert.ok(!/Aucune décision validée|class="puces"|(?<!\d)0 €/.test(h), 'jamais « aucune décision » ni un montant à zéro');
    assert.ok(/class="gros2" data-nb="4"/.test(h), 'les opportunités, lues, restent affichées');
  }
  await epreuveErreurDecisions(PAGE); ok('page : décisions illisibles : « Source indisponible : décisions », aucun montant, les opportunités restent');
  await tueA('une erreur de lecture des décisions est avalée en liste vide', () => epreuveErreurDecisions(muter(PAGE, "if (error) { console.error('Capital, lecture des décisions :', error); return { ok: false, rows: [] }; }", "if (error) { return { ok: true, rows: [] }; }", 'p')));
  async function epreuveErreurOpp(page) {
    const s = await scenario({ page, opp: OPP, reponses: rep({ marge_exceptions: { data: null, error: { message: 'panne' } } }) });
    const h = s.racine.innerHTML;
    assert.ok(/<div class="opp"><div class="lib">Opportunités en attente<\/div><div class="nd-b"><b>Source indisponible :<\/b> opportunités\. Rechargez la page\.<\/div><\/div>/.test(h), 'opportunités illisibles : source indisponible, nommée');
    assert.ok(!/class="gros2"|0 recommandation/.test(h), 'jamais « 0 en attente »');
    assert.ok(/class="puces"/.test(h), 'les décisions, lues, restent affichées');
    assert.ok(!/Opportunités en attente : /.test(h), 'l\'avis ne cite aucune opportunité');
  }
  await epreuveErreurOpp(PAGE); ok('page : opportunités illisibles : « Source indisponible : opportunités », jamais 0, les décisions restent');
  await tueA('une erreur de lecture des opportunités est lue comme zéro', () => epreuveErreurOpp(muter(PAGE, "if (error || (produitsAppelRes && produitsAppelRes.error) || (exclusionsRes && exclusionsRes.error) || (valideesRes && valideesRes.error)) {", "if (false) {", 'p')));
  await tueA('une erreur des exclusions est ignorée', () => epreuveErreurOpp(muter(PAGE, "|| (exclusionsRes && exclusionsRes.error)", '', 'p')));
  await tueA('l\'exception de lecture des opportunités est lue comme zéro', () => epreuveErreurOpp(muter(PAGE, "console.error('Capital, lecture des opportunités :', e); return { ok: false };", "return { ok: true, nb: 0, potentiel: 0, topCategorie: null };", 'p').replace("if (error || (produitsAppelRes && produitsAppelRes.error) || (exclusionsRes && exclusionsRes.error) || (valideesRes && valideesRes.error)) {", "if (error || (produitsAppelRes && produitsAppelRes.error) || (exclusionsRes && exclusionsRes.error) || (valideesRes && valideesRes.error)) { throw new Error('x');"))); 

  // ---- 7f. états : aucune décision, levier sans décision, décisions sans date, chargement, fuseau introuvable
  const vide = await scenario({ reponses: rep({ journal_decisions: { data: [], error: null } }), opp: OPP });
  assert.ok(/Aucune décision validée pour l&#39;instant|Aucune décision validée pour l'instant/.test(vide.racine.innerHTML) && !/class="puces"/.test(vide.racine.innerHTML) && /class="gros2"/.test(vide.racine.innerHTML), 'aucune décision : message et opportunités, aucun rectangle à zéro');
  const sansR2 = await scenario({ reponses: rep(decisionsOk(ROWS.filter(r => r.rule_id !== 'R2-BAISSE'))), opp: OPP });
  assert.ok(/<span class="lb">Baisses traitées<\/span><span class="n">0 €<\/span><span class="m">baisse constatée · 0 décision<\/span>/.test(sansR2.racine.innerHTML) && /Aucune valeur à tracer pour ce levier/.test(sansR2.racine.innerHTML), 'levier sans décision : zéro cohérent, aucune courbe');
  sansR2.clic('[data-filtre]', { 'data-filtre': 'R2-BAISSE' });
  assert.ok(/Aucune décision Baisses traitées pour l(?:'|&#39;)instant/.test(sansR2.racine.innerHTML), 'filtre sur un levier sans décision : message exact');
  const sansDate = await scenario({ reponses: rep(decisionsOk(ROWS.concat([{ rule_id: 'R4-RENFORT-A', article: 'Z', impact_eur: 5, created_at: 'illisible' }]))), opp: OPP });
  assert.ok(/1 décision sans date lisible n(?:'|&#39;)est pas comptée/.test(sansDate.racine.innerHTML) && /<span class="n">1 830 €<\/span>/.test(sansDate.racine.innerHTML), 'une décision sans date est dite, jamais ignorée en silence');
  const charge = await scenario({ reponses: { journal_decisions: () => new Promise(() => {}), products: { data: [], error: null }, produits_appel: { data: [], error: null }, marge_exceptions: { data: [], error: null } } });
  assert.ok(/class="sk l"/.test(charge.racine.innerHTML) && !/Aucune décision/.test(charge.racine.innerHTML), 'chargement : squelette, jamais « aucune décision »');
  ok('états : chargement, aucune décision, levier sans décision, décision sans date');
  async function epreuveFuseau(page) {
    const s = await scenario({ page, fuseau: null, reponses: REP_PLEIN });
    assert.strictEqual(s.journal.length, 0, 'sans fuseau : aucune lecture, aucun jour ni mois deviné');
    assert.ok(/Non disponible :<\/b> le fuseau de la station est introuvable\. Les jours et le mois ne peuvent pas être affichés\./.test(s.racine.innerHTML) && !/class="puces"/.test(s.racine.innerHTML), 'tout non disponible, aucun montant');
  }
  await epreuveFuseau(PAGE); ok('fuseau introuvable : « Non disponible », aucune lecture, aucun montant');
  await tueA('un fuseau absent retombe sur UTC', () => epreuveFuseau(muter(PAGE, 'ETAT.fuseau = await nexusFuseauSite(SITE_ACTUEL);', "ETAT.fuseau = (await nexusFuseauSite(SITE_ACTUEL)) || 'UTC';", 'p')));

  // ---- 7g. chaque cible cliquable
  const cl = await scenario({ reponses: REP_PLEIN, opp: OPP });
  const h0 = cl.racine.innerHTML;
  const filtres = [...h0.matchAll(/data-filtre="([^"]+)"/g)].map(m => m[1]);
  assert.deepStrictEqual(filtres, ['tout', 'R4-RENFORT-A', 'R3-HAUSSE', 'R2-BAISSE', 'R5-MARGE-ECART'], 'cinq rectangles cliquables');
  filtres.forEach(f => {
    cl.clic('[data-filtre]', { 'data-filtre': f });
    assert.ok(new RegExp('data-filtre="' + f + '" aria-pressed="true"').test(cl.racine.innerHTML), f + ' : devient le rectangle actif');
    assert.strictEqual((cl.racine.innerHTML.match(/aria-pressed="true"/g) || []).length, 1, 'un seul rectangle actif');
    const registre = cl.racine.innerHTML.slice(cl.racine.innerHTML.indexOf('class="reg"'));
    if (f !== 'tout') assert.ok(![...registre.matchAll(/class="ev" data-levier="([^"]+)"/g)].some(m => m[1] !== f), f + ' : le registre ne montre que ce levier');
    if (f !== 'tout') assert.strictEqual((cl.racine.innerHTML.match(/class="mini"/g) || []).length, 1, f + ' : une seule courbe');
  });
  cl.clic('[data-filtre]', { 'data-filtre': 'tout' });
  const liens = [...new Set([...cl.racine.innerHTML.matchAll(/href="([^"]+)"/g)].map(m => m[1]))];
  assert.deepStrictEqual(liens.sort(), ['NEXUS-Journal-v1.html', 'NEXUS-Produits-v1.html'], 'les deux seuls liens de la page');
  liens.forEach(l => assert.ok(fs.existsSync(path.join(D, l)), 'la cible existe : ' + l));
  const nbBoutons = (cl.racine.innerHTML.match(/<button /g) || []).length;
  assert.strictEqual(nbBoutons, 5, 'cinq boutons : les cinq rectangles (aucun bouton sans effet)');
  // « Afficher plus »
  const jours = []; for (let k = 0; k < 13; k++) jours.push({ rule_id: 'R4-RENFORT-A', article: 'A' + k, impact_eur: 1, created_at: '2026-12-' + String(26 - k).padStart(2, '0') + 'T16:00:00.000Z' });
  async function epreuvePlus(page) {
    const s = await scenario({ page, reponses: rep(decisionsOk(jours)), opp: OPP });
    assert.strictEqual((s.racine.innerHTML.match(/class="jr"/g) || []).length, 10); assert.ok(/data-plus="1"/.test(s.racine.innerHTML));
    s.clic('[data-plus]', {});
    assert.strictEqual((s.racine.innerHTML.match(/class="jr"/g) || []).length, 13, '« Afficher plus » ajoute dix jours'); assert.ok(!/data-plus/.test(s.racine.innerHTML));
    s.clic('[data-filtre]', { 'data-filtre': 'R4-RENFORT-A' });
    assert.strictEqual((s.racine.innerHTML.match(/class="jr"/g) || []).length, 10, 'un autre filtre remet les dix jours');
  }
  await epreuvePlus(PAGE); ok('cibles cliquables : cinq rectangles qui filtrent registre et courbes, « Afficher plus », deux liens dont les pages existent');
  await tueA('« Afficher plus » n\'ajoute rien', () => epreuvePlus(muter(PAGE, 'ETAT.jours += C.JOURS_REGISTRE;', '', 'p')));
  async function epreuveFiltrage(page) {
    const s = await scenario({ page, reponses: REP_PLEIN, opp: OPP });
    s.clic('[data-filtre]', { 'data-filtre': 'R2-BAISSE' });
    assert.ok(/data-filtre="R2-BAISSE" aria-pressed="true"/.test(s.racine.innerHTML), 'le rectangle touché devient actif');
    const reg = s.racine.innerHTML.slice(s.racine.innerHTML.indexOf('class="reg"'));
    assert.strictEqual((reg.match(/class="ev"/g) || []).length, 1, 'le registre ne montre que ce levier');
    assert.strictEqual((s.racine.innerHTML.match(/class="mini"/g) || []).length, 1, 'une seule courbe');
  }
  await epreuveFiltrage(PAGE);
  await tueA('un rectangle ne filtre plus', () => epreuveFiltrage(muter(PAGE, "ETAT.filtre = f.getAttribute('data-filtre'); ETAT.jours = C.JOURS_REGISTRE;", "ETAT.jours = C.JOURS_REGISTRE;", 'p')));
  await tueA('changer de filtre garde les jours ouverts', () => epreuvePlus(muter(PAGE, "ETAT.filtre = f.getAttribute('data-filtre'); ETAT.jours = C.JOURS_REGISTRE;", "ETAT.filtre = f.getAttribute('data-filtre');", 'p')));

  // ---- 7h. info-bulle sur la page : clavier, toucher, jamais collante
  async function epreuveBulle(page) {
    const s = await scenario({ page, reponses: REP_PLEIN, opp: OPP });
    const tip = id => { const m = new RegExp('<div class="tip" data-tip="' + id + '" role="status"( hidden)?>([^<]*)</div>').exec(s.racine.innerHTML); return m ? (m[1] ? '' : m[2]) : null; };
    assert.strictEqual(tip('R4-RENFORT-A'), '', 'fermée au départ');
    // clavier : le focus ouvre le dernier mois, les flèches parcourent, la perte du focus ferme, Échap ferme
    s.evt('focusin', '[data-trace]', { 'data-trace': 'R4-RENFORT-A' });
    assert.strictEqual(tip('R4-RENFORT-A'), 'décembre 2026 : 1 830 € estimés', 'le focus ouvre le dernier mois');
    assert.ok(s.focus.includes('[data-trace="R4-RENFORT-A"]'), 'le focus est rendu à la courbe après le dessin');
    s.evt('keydown', '[data-trace]', { 'data-trace': 'R4-RENFORT-A' }, { key: 'ArrowLeft', preventDefault() {} });
    assert.strictEqual(tip('R4-RENFORT-A'), 'novembre 2026 : 1 380 € estimés');
    s.evt('keydown', '[data-trace]', { 'data-trace': 'R4-RENFORT-A' }, { key: 'Home', preventDefault() {} });
    assert.strictEqual(tip('R4-RENFORT-A'), 'octobre 2026 : 1 000 € estimés');
    s.evt('keydown', '[data-trace]', { 'data-trace': 'R4-RENFORT-A' }, { key: 'Escape', preventDefault() {} });
    assert.strictEqual(tip('R4-RENFORT-A'), '', 'Échap ferme');
    s.evt('focusin', '[data-trace]', { 'data-trace': 'R3-HAUSSE' });
    assert.strictEqual(tip('R3-HAUSSE'), 'décembre 2026 : 560 € estimés');
    s.evt('focusout', '[data-trace]', { 'data-trace': 'R3-HAUSSE' });
    assert.strictEqual(tip('R3-HAUSSE'), '', 'le focus qui part ferme : jamais collante');
    // pointeur : le focus donné par le doigt n'ouvre rien ; le toucher choisit le mois ; un second toucher ferme ; un toucher ailleurs ferme
    s.ecouteurs.pointerdown({});
    s.evt('focusin', '[data-trace]', { 'data-trace': 'R4-RENFORT-A' });
    assert.strictEqual(tip('R4-RENFORT-A'), '', 'un focus venu du doigt n\'ouvre rien');
    s.clic('[data-i]', { 'data-i': '1' }, {});
    assert.ok(true);
    s.ecouteurs.click({ target: { closest: sel => (sel === '[data-trace]' ? { getAttribute: () => 'R4-RENFORT-A', getBoundingClientRect: () => ({ left: 0, width: 300 }) } : sel === '[data-i]' ? { getAttribute: () => '1' } : null) }, clientX: 150 });
    assert.strictEqual(tip('R4-RENFORT-A'), 'novembre 2026 : 1 380 € estimés', 'un toucher montre le mois touché');
    s.ecouteurs.click({ target: { closest: sel => (sel === '[data-trace]' ? { getAttribute: () => 'R4-RENFORT-A', getBoundingClientRect: () => ({ left: 0, width: 300 }) } : sel === '[data-i]' ? { getAttribute: () => '1' } : null) }, clientX: 150 });
    assert.strictEqual(tip('R4-RENFORT-A'), '', 'un second toucher sur le même point ferme');
    s.ecouteurs.click({ target: { closest: sel => (sel === '[data-trace]' ? { getAttribute: () => 'R4-RENFORT-A', getBoundingClientRect: () => ({ left: 0, width: 300 }) } : null) }, clientX: 300 });
    assert.strictEqual(tip('R4-RENFORT-A'), 'décembre 2026 : 1 830 € estimés', 'ailleurs sur la courbe : le mois dont la colonne est la plus proche');
    s.clicVide();
    assert.strictEqual(tip('R4-RENFORT-A'), '', 'un toucher ailleurs dans la page ferme');
    s.ecouteurs.click({ target: { closest: sel => (sel === '[data-trace]' ? { getAttribute: () => 'R4-RENFORT-A', getBoundingClientRect: () => ({ left: 0, width: 300 }) } : null) }, clientX: 0 });
    assert.strictEqual(tip('R4-RENFORT-A'), 'octobre 2026 : 1 000 € estimés');
    s.docEcouteurs.click({ target: { closest: () => null } });
    assert.strictEqual(tip('R4-RENFORT-A'), '', 'un toucher hors de la page ferme aussi');
    s.ecouteurs.click({ target: { closest: sel => (sel === '[data-trace]' ? { getAttribute: () => 'R4-RENFORT-A', getBoundingClientRect: () => ({ left: 0, width: 300 }) } : null) }, clientX: 0 });
    s.clic('[data-filtre]', { 'data-filtre': 'R4-RENFORT-A' });
    assert.ok(!/<div class="tip"[^>]*role="status">[^<]/.test(s.racine.innerHTML), 'changer de filtre referme l\'info-bulle');
  }
  await epreuveBulle(PAGE); ok('page, info-bulle : le focus clavier ouvre, les flèches parcourent, Échap et la perte du focus ferment ; le toucher choisit le mois, un second toucher ou un toucher ailleurs ferme ; jamais collante');
  await tueA('le focus qui part ne ferme plus (effet collant, page)', () => epreuveBulle(muter(PAGE, "if (t && !ETAT.dessin) bulle({ type: 'perte', levier: t.getAttribute('data-trace') }, false);", '', 'p')));
  await tueA('un focus venu du doigt ouvre', () => epreuveBulle(muter(PAGE, 'if (t && !ETAT.dessin && !ETAT.pointeur) bulle', 'if (t && !ETAT.dessin) bulle', 'p')));
  await tueA('un toucher hors de la page ne ferme pas', () => epreuveBulle(muter(PAGE, "if (document.addEventListener) document.addEventListener('click'", "if (false) document.addEventListener('click'", 'p')));
  await tueA('un toucher ailleurs dans la page ne ferme pas', () => epreuveBulle(muter(PAGE, "    bulle({ type: 'ailleurs' }, false);\n  });\n  // Toucher en dehors", "  });\n  // Toucher en dehors", 'p')));
  await tueA('les flèches ne sont plus lues', () => epreuveBulle(muter(PAGE, "ev.key === 'ArrowLeft' ? { type: 'fleche', delta: -1 }", "ev.key === 'ArrowLeft' ? { type: 'rien' }", 'p')));
  await tueA('le redessin du focus est pris pour un départ', () => epreuveBulle(muter(PAGE, 'if (t && !ETAT.dessin) bulle({ type: \'perte\'', 'if (t) bulle({ type: \'perte\'', 'p').replace("ETAT.dessin = true; //", "ETAT.dessin = false; //")));
  await tueA('changer de filtre laisse l\'info-bulle ouverte', () => epreuveBulle(muter(PAGE, "ETAT.jours = C.JOURS_REGISTRE; ETAT.tip = null; ETAT.focus = null; dessiner(); return; }", "ETAT.jours = C.JOURS_REGISTRE; ETAT.focus = null; dessiner(); return; }", 'p')));

  // ---- 7i. bandeau : composant partagé, image 1600 par thème, repli sans image
  assert.deepStrictEqual(Object.assign({}, g.appels.banniere.photos), { jour: 'assets/capital/capital-banniere-jour-1600.webp', nuit: 'assets/capital/capital-banniere-nuit-1600.webp' });
  ['jour', 'nuit'].forEach(t => ['800', '1200', '1600'].forEach(w => assert.ok(fs.existsSync(path.join(D, 'assets/capital/capital-banniere-' + t + '-' + w + '.webp')), 'image ' + t + ' ' + w)));
  assert.ok(/<header class="nx-entete nx-entete--grand nx-entete--photo nx-entete--photo-sur" id="entete">\s*<div class="nx-photo" id="bandeau" aria-hidden="true"><\/div>/.test(PAGE), 'le bloc de bandeau est vide au départ : sans image, l\'en-tête garde sa couleur de fond');
  assert.ok(!/nexus-banniere-station\.js[\s\S]{0,40}\bphotos\b/.test(PAGE) && !/\.photos\s*=/.test(PAGE), 'le composant partagé n\'est pas étendu');
  assert.ok(!lireSansEspaces('nexus-banniere-station.js').includes('capital'), 'nexus-banniere-station.js ne nomme pas Capital (module non étendu)');
  function lireSansEspaces(f) { return lire(f); }
  ok('bandeau : composant partagé (branche photos), 1600 par thème, repli sans image, module non étendu');
  await tueA('le bandeau perd l\'image de nuit', async () => { const s = await scenario({ page: muter(PAGE, 'capital-banniere-nuit-1600.webp', 'capital-banniere-nuit-800.webp', 'p'), reponses: REP_PLEIN }); assert.deepStrictEqual(Object.assign({}, s.appels.banniere.photos), { jour: 'assets/capital/capital-banniere-jour-1600.webp', nuit: 'assets/capital/capital-banniere-nuit-1600.webp' }); });
  await tueA('le bandeau n\'est plus passé au composant partagé', async () => { const s = await scenario({ page: muter(PAGE, 'poserBandeau(SITE_ACTUEL);\n    // Le jour', '// Le jour', 'p'), reponses: REP_PLEIN }); assert.ok(s.appels.banniere); });

  // ============================================================ 8. présentation : charte, survol de Pulse, calcul sur la feuille de style
  const App = lire('NEXUS-App-v1.html');
  const CSS = /<style>([\s\S]*?)<\/style>/.exec(PAGE)[1];
  function epreuveSurvol(css) {
    ['transform:translateY(-3px)', 'border-color:rgba(var(--cyan-rgb),0.55)', 'box-shadow:0 10px 24px rgba(var(--shadow-rgb),0.35), inset 0 0 0 1px rgba(var(--cyan-rgb),0.25)',
      'background:color-mix(in srgb, var(--text) 4%, var(--panel))', 'box-shadow:0 8px 18px rgba(var(--shadow-rgb),0.14), inset 0 0 0 1px rgba(var(--cyan-rgb),0.25)', 'background:color-mix(in srgb, var(--cyan) 6%, var(--panel))',
      'outline:2px solid var(--cyan)', 'outline-offset:3px'].forEach(v => {
      const sansEsp = x => x.replace(/;\s*$/, '').replace(/\s*:\s*/, ':');
      assert.ok(App.replace(/:\s+/g, ':').includes(sansEsp(v)) || App.includes(v), 'valeur absente de Pulse : ' + v);
      assert.ok(css.includes(v), 'valeur absente de Capital : ' + v);
    });
    assert.ok(/@media \(hover:hover\)\{\s*\.puce:not\(\[aria-pressed="true"\]\):hover/.test(css), 'le survol est réservé aux appareils à souris');
    assert.ok(/\.puce:not\(\[aria-pressed="true"\]\):focus-visible/.test(css), 'focus clavier, hors rectangle actif');
    assert.ok(/@media \(prefers-reduced-motion:reduce\)\{[\s\S]*?transform:none/.test(css), 'mouvement réduit : pas de saut');
    assert.ok(/transition:transform 160ms ease-out, box-shadow 160ms ease-out, border-color 160ms ease-out, background-color 160ms ease-out/.test(css), 'transitions de Pulse (160 ms)');
    assert.ok(/\.ev:hover\{background:color-mix\(in srgb, var\(--text\) 4%, var\(--panel\)\)\}/.test(css) && !/\.ev:hover\{[^}]*(transform|box-shadow)/.test(css), 'lignes du registre : fond seul');
  }
  epreuveSurvol(CSS); ok('survol et focus : valeurs de Pulse reprises à l\'identique, actif exclu, souris seulement, mouvement réduit, lignes en fond seul');
  tue('le rectangle saute de 6 px', () => epreuveSurvol(muter(CSS, 'transform:translateY(-3px)', 'transform:translateY(-6px)', 'c')));
  tue('le rectangle actif saute aussi', () => epreuveSurvol(muter(CSS, '.puce:not([aria-pressed="true"]):hover', '.puce:hover', 'c')));
  tue('le survol agit sur les tactiles', () => epreuveSurvol(muter(CSS, '@media (hover:hover){\n    .puce', '@media all{\n    .puce', 'c')));
  tue('le mouvement réduit garde le saut', () => epreuveSurvol(muter(CSS, 'transform:none', 'transform:translateY(-3px)', 'c')));

  const emoji = /\p{Extended_Pictographic}/u;
  assert.ok(!emoji.test(PAGE) && !emoji.test(MOD), 'aucun emoji dans la page ni dans le module');
  assert.ok(/--t-bg:#07131E/.test(CSS) && /IBM Plex Sans/.test(CSS) && /IBM Plex Mono/.test(CSS), 'jetons Tempo et Plex');
  assert.ok(/nexus-theme\.js/.test(PAGE) && /nexus-badge-etat\.js/.test(PAGE), 'thème Jour et Nuit, jetons d\'état');
  assert.ok(!/class="tabbar"|☰ Menu/.test(PAGE), 'barre d\'onglets et ancien en-tête retirés');
  assert.ok(/<h1 class="nx-titre">Capital NEXUS<\/h1>/.test(PAGE) && /NEXUS · PILOTER/.test(PAGE) && /Valeur estimée de vos décisions validées/.test(PAGE), 'en-tête : surtitre, titre, sous-titre de la maquette');
  assert.ok(/href="nexus-entete\.css\?v=[\w-]+"/.test(PAGE) && /href="nexus-entete-photo\.css\?v=[\w-]+"/.test(PAGE) && !/\.eh\b|\.ph\b|object-fit|aspect-ratio|am-banniere/.test(CSS), 'en-tête : feuilles partagées, aucune règle de bannière dans la page (GRAND-ECRAN lot 1 ; avant : titre limité à la moitié, écart nommé)');
  assert.ok(/\.puce\{[^}]*border-radius:12px/.test(CSS) && /\.puce\{[^}]*min-height:56px/.test(CSS) && /\.plus\{[^}]*min-height:44px/.test(CSS) && /\.lien\{[^}]*min-height:44px/.test(CSS), 'rayon 12, rectangles 56 px, cibles 44 px');
  assert.ok(/\.puces\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/.test(CSS) && /\.puce\.tout\{grid-column:1 \/ -1\}/.test(CSS) && /repeat\(5,minmax\(0,1fr\)\)/.test(CSS), 'grille de rectangles égaux');
  ok('charte : jetons Tempo, Plex, thème Jour et Nuit, aucun emoji, en-tête de la maquette, cibles 44 px, grille égale');

  // Contenu aligné en haut dans chaque rectangle, jamais centré (calcul sur la feuille de style)
  function epreuveAlignHaut(css) {
    const r = (css.match(/\.puce\{[^}]*\}/) || [''])[0];
    assert.ok(/justify-content:flex-start/.test(r) && /align-content:flex-start/.test(r) && !/justify-content:(center|space-between|space-around|space-evenly)|align-self:center|align-content:(center|space)/.test(r), 'contenu en haut');
    assert.ok(!/\.puces\{[^}]*align-items/.test(css), 'aucun alignement vertical imposé à la grille');
  }
  epreuveAlignHaut(CSS); ok('rectangles : contenu aligné en haut, aucun centrage vertical');
  tue('le contenu des rectangles est centré', () => epreuveAlignHaut(muter(CSS, 'align-content:flex-start;justify-content:flex-start;gap:2px;min-width:0;min-height:56px', 'align-content:flex-start;justify-content:center;gap:2px;min-width:0;min-height:56px', 'c')));
  tue('le contenu des rectangles est réparti', () => epreuveAlignHaut(muter(CSS, 'justify-content:flex-start;gap:2px;min-width:0;min-height:56px', 'justify-content:space-between;gap:2px;min-width:0;min-height:56px', 'c')));

  // Registre : titre puis montant dès le téléphone, colonne à droite au bureau seulement
  function epreuveRegistreCss(css) {
    assert.ok(/\.ev\{display:grid;grid-template-columns:52px minmax\(0,1fr\);gap/.test(css), 'téléphone : deux colonnes, heure et texte');
    assert.ok(/\.ev \.v\{grid-column:2;[^}]*white-space:normal;text-align:left/.test(css), 'téléphone : le montant passe sous le titre, à gauche');
    const bureau = /@media \(min-width:900px\)\{([\s\S]*?)\n  \}/.exec(css.slice(css.indexOf('Capital, option C')));
    assert.ok(bureau && /\.ev\{grid-template-columns:52px minmax\(0,1fr\) auto\}/.test(bureau[1]) && /\.ev \.v\{grid-column:auto;text-align:right;white-space:nowrap\}/.test(bureau[1]), 'bureau : colonne montant à droite');
  }
  epreuveRegistreCss(CSS); ok('registre : le montant sous le titre sur téléphone, colonne à droite au bureau seulement');
  tue('le montant garde sa colonne à droite sur téléphone', () => epreuveRegistreCss(muter(CSS, '.ev{display:grid;grid-template-columns:52px minmax(0,1fr);gap', '.ev{display:grid;grid-template-columns:52px minmax(0,1fr) auto;gap', 'c')));
  tue('le montant reste à gauche au bureau', () => epreuveRegistreCss(muter(CSS, '.ev .v{grid-column:auto;text-align:right;white-space:nowrap}', '.ev .v{grid-column:2;text-align:left}', 'c')));

  // Courbes au bureau : la carte garde sa hauteur naturelle (ne s'étire pas sur Opportunités), valeur au-dessus du dessin
  function epreuveCourbesCss(css) {
    const bureau = /@media \(min-width:900px\)\{([\s\S]*?)\n  \}/.exec(css.slice(css.indexOf('Capital, option C')))[1];
    assert.ok(/\.duo\{flex-direction:row;align-items:flex-start\}/.test(bureau), 'bureau : deux colonnes, sans étirement');
    assert.ok(/\.courbes\{min-height:0\}/.test(bureau), 'bureau : plus de minimum de hauteur');
    assert.ok(!/\.courbes\{[^}]*(align-self:stretch|height:100%)/.test(css), 'la carte ne s\'étire jamais');
    assert.ok(/\.courbes\{min-height:232px/.test(css), 'téléphone : minimum de 232 px (deux rangées de courbes)');
    assert.ok(/\.mini \.trace\{position:relative;display:flex;flex-direction:column/.test(css), 'la valeur est au-dessus du dessin');
    assert.ok(/\.mini circle\.on\{/.test(css) && /\.mini svg:focus-visible\{outline:2px solid var\(--t-cyan\)/.test(css), 'point ouvert marqué, focus clavier visible');
  }
  epreuveCourbesCss(CSS); ok('courbes au bureau : hauteur naturelle, valeur au-dessus du dessin, focus visible');
  tue('la carte des courbes s\'étire sur Opportunités', () => epreuveCourbesCss(muter(CSS, '.duo{flex-direction:row;align-items:flex-start}', '.duo{flex-direction:row}', 'c')));
  tue('le minimum de 232 px reste au bureau', () => epreuveCourbesCss(muter(CSS, '    .courbes{min-height:0}\n', '', 'c')));
  tue('la valeur passe sur la ligne des mois', () => epreuveCourbesCss(muter(CSS, '.mini .trace{position:relative;display:flex;flex-direction:column', '.mini .trace{position:relative;display:flex;flex-direction:row', 'c')));

  // Les rectangles et les courbes ne sont jamais écrits sur la page autrement que par le module : aucune règle de calcul dans la page
  assert.ok(!/impact_eur\s*[+\-*]|reduce\(\(s, d\)|\.reduce\(/.test(sansCommentaires(PAGE.slice(PAGE.indexOf('function dessiner')))), 'aucun calcul de montant dans la page (hors lecture des opportunités, inchangée)');
  ok('page : aucun calcul de montant hors du module (la lecture des opportunités garde son calcul d\'avant)');

  console.log('\n' + n + ' épreuves OK');
})().catch(e => { console.error(e); process.exit(1); });
