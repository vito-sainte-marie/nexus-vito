'use strict';
// Dates courtes, liste de priorité courte (Guardian 7704324659, 7704567128, 7704660846) : filtre d'horizon, groupes du CDC v4, tri, recherche, dix lignes puis « Voir les N autres ».
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const SRC = lire('nexus-dates-courtes-liste.js');
const charger = (src) => { const g = {}; new Function('window', 'globalThis', 'module', src).call(g, g, g, undefined); return g.NexusDatesCourtesListe; };
const L = charger(SRC);
const PAGE = lire('NEXUS-Dates-Courtes-v1.html');

const mk = (j, extra) => Object.assign({ libelle: 'Produit ' + j, ean: '30000' + String(j + 1000), jours_restants: j, quantite: 1, valeur: 1, age_jours: 0, code: 'presence', date_limite: '2026-12-14' }, extra || {});
const JOURS = [-5, -1, 0, 7, 8, 30, 31, 59, 60, 61, 90, 91, 180, 181, 400];
const items = JOURS.map((j) => mk(j));
const dans = (id) => JOURS.filter((j) => L.dansHorizon(mk(j), id));

// Horizons : bords.
ok(L.HORIZON_DEFAUT === '2m' && L.HORIZONS.map((h) => h.libelle).join('|') === 'Moins de 2 mois|Moins de 3 mois|Moins de 6 mois|Plus de 6 mois|Tout', 'cinq horizons, « Moins de 2 mois » par défaut (60 jours, CDC v4 l. 60)');
ok(dans('2m').includes(59) && dans('2m').includes(60) && !dans('2m').includes(61), 'bords à 59, 60 et 61 jours : 59 et 60 dans « Moins de 2 mois », 61 en dehors');
ok(dans('3m').includes(61) && dans('3m').includes(90) && !dans('3m').includes(91), 'bords à 61, 90 et 91 jours pour « Moins de 3 mois »');
ok(dans('6m').includes(91) && dans('6m').includes(180) && !dans('6m').includes(181), 'bords à 180 et 181 jours pour « Moins de 6 mois »');
ok(dans('plus6m').join() === '181,400', '« Plus de 6 mois » : 181 jours et plus seulement');
ok([-5, -1].every((j) => dans('2m').includes(j) && dans('3m').includes(j) && dans('6m').includes(j) && dans('tout').includes(j)) && !dans('plus6m').some((j) => j < 0), 'les périmés sont toujours inclus, sauf dans « Plus de 6 mois »');
ok(dans('tout').length === JOURS.length, '« Tout » garde chaque ligne');
const C = L.compter(items);
ok(C['2m'] === 9 && C['3m'] === 11 && C['6m'] === 13 && C.plus6m === 2 && C.tout === 15, 'les nombres par horizon : 9, 11, 13, 2 et 15 sur le jeu de bords');
ok(!L.dansHorizon({ jours_restants: undefined }, '2m') && L.dansHorizon({ jours_restants: undefined }, 'tout'), 'une date limite illisible n\'est classée que dans « Tout »');

// Groupes et ordre du CDC.
const g = (j) => L.groupeDe(j);
ok(g(-1) === 'perime' && g(0) === 'j0_7' && g(7) === 'j0_7' && g(8) === 'j8_30' && g(30) === 'j8_30' && g(31) === 'j31_60' && g(60) === 'j31_60' && g(61) === null, 'groupes du CDC v4 : périmés, 0 à 7, 8 à 30, 31 à 60 jours');
const brouille = [mk(31), mk(-3, { quantite: 2 }), mk(0, { quantite: 5, libelle: 'B' }), mk(0, { quantite: 9, libelle: 'A' }), mk(-3, { quantite: 8 }), mk(8), mk(-10)];
const P0 = L.preparer(brouille, { horizon: '2m', tri: 'date' });
const ordre = P0.vues.map((x) => x.it.jours_restants + ':' + x.it.quantite).join(' ');
ok(ordre === '-10:1 -3:8 -3:2 0:9 0:5 8:1 31:1', 'ordre du CDC : périmés d\'abord, puis jours croissants, puis quantité décroissante (' + ordre + ')');
ok(P0.avecGroupes && P0.nbParGroupe.perime === 3 && P0.nbParGroupe.j0_7 === 2 && P0.nbParGroupe.j8_30 === 1 && P0.nbParGroupe.j31_60 === 1, 'les groupes ne s\'affichent que dans « Moins de 2 mois » trié par date, avec leur nombre');
ok(!L.preparer(brouille, { horizon: 'tout', tri: 'date' }).avecGroupes && !L.preparer(brouille, { horizon: '2m', tri: 'quantite' }).avecGroupes, 'sans groupes dans les autres horizons ni les autres tris');
const memeOrdre = (a, b) => JSON.stringify(a.vues.map((x) => x.it.libelle + x.it.jours_restants + x.it.quantite)) === JSON.stringify(b.vues.map((x) => x.it.libelle + x.it.jours_restants + x.it.quantite));
ok(memeOrdre(L.preparer(brouille.slice().reverse(), { horizon: '2m' }), P0), 'l\'ordre est le même quel que soit l\'ordre d\'arrivée des lignes');

// Tris.
const lot = [mk(5, { quantite: 3, valeur: 10, age_jours: 2, libelle: 'a' }), mk(6, { quantite: 9, valeur: null, age_jours: 9, libelle: 'b' }), mk(7, { quantite: 1, valeur: 50, age_jours: 0, libelle: 'c' })];
const noms = (tri) => L.preparer(lot, { horizon: 'tout', tri }).vues.map((x) => x.it.libelle).join('');
ok(noms('date') === 'abc' && noms('quantite') === 'bac' && noms('valeur') === 'cab' && noms('anciennete') === 'bac', 'tris : date limite, quantité décroissante, valeur décroissante (valeur absente en dernier), ancienneté du relevé décroissante');

// Recherche.
const cat = [mk(3, { libelle: 'Crème fraîche', ean: '3250000000011' }), mk(4, { libelle: 'Yaourt nature', ean: '3250000000022' }), mk(5, { libelle: 'Œufs', ean: '999' })];
const trouve = (q) => L.preparer(cat, { horizon: 'tout', rech: q }).vues.map((x) => x.it.libelle).join('|');
ok(trouve('creme') === 'Crème fraîche' && trouve('YAOURT') === 'Yaourt nature' && trouve('3250000000022') === 'Yaourt nature' && trouve('325000').split('|').length === 2 && trouve('  ') .split('|').length === 3 && trouve('zzz') === '', 'recherche par nom (sans accent ni casse) ou par EAN ; vide = tout ; sans résultat = rien');
const Pr = L.preparer(cat, { horizon: 'tout', rech: 'yaourt' });
ok(Pr.vues[0].index === 1 && Pr.compteurs.tout === 1, 'la recherche garde l\'index d\'origine (pour ouvrir la fiche) et recompte chaque horizon');

// Dix lignes, puis « Voir les N autres ».
const beaucoup = Array.from({ length: 25 }, (_, i) => mk(i + 1, { libelle: 'P' + i }));
const A = L.preparer(beaucoup, { horizon: 'tout' }), B = L.preparer(beaucoup, { horizon: 'tout', plus: true });
ok(L.PAGE === 10 && A.visibles.length === 10 && A.restantes === 15 && B.visibles.length === 25 && B.restantes === 0, 'dix premières lignes, puis « Voir les 15 autres » qui affiche tout');
ok(L.preparer(beaucoup.slice(0, 10), { horizon: 'tout' }).restantes === 0 && L.preparer(beaucoup.slice(0, 11), { horizon: 'tout' }).restantes === 1, 'à 10 lignes aucun bouton, à 11 lignes « Voir la 1 autre »');

// La page.
ok(/<script src="nexus-dates-courtes-liste\.js\?v=[^"]+"><\/script>/.test(PAGE) && PAGE.indexOf('nexus-dates-courtes-liste.js') < PAGE.indexOf("const racine = document.getElementById('contenu')"), 'la page charge le module avant son script, versionné');
ok(/role="radiogroup" aria-label="Horizon de la date limite"/.test(PAGE) && /role="radio" aria-checked=/.test(PAGE) && /<span class="h-n">/.test(PAGE), 'choix unique en tête de liste (radiogroup), le nombre de produits sur chaque choix');
ok(/id="lRech"/.test(PAGE) && /id="lTri"/.test(PAGE) && /for="lRech"/.test(PAGE) && /for="lTri"/.test(PAGE), 'recherche et tri, avec leurs étiquettes');
ok(/Voir les ' \+ nb\(P\.restantes\) \+ ' autres/.test(PAGE) && /data-lplus/.test(PAGE), '« Voir les N autres » sur la page');
ok(/lp-groupe/.test(PAGE) && /if \(g !== dernier\)/.test(PAGE), 'intertitres de groupes dans « Moins de 2 mois »');
ok(/majListe\(\)/.test(PAGE) && /zone\.innerHTML = zoneListe\(DONNEES\)/.test(PAGE) && !/racine\.innerHTML = .*lRech/.test(PAGE), 'recherche et tri ne réécrivent que la zone de la liste (le champ garde le focus)');
ok(/disabled aria-disabled="true">Décider une action/.test(PAGE) && /Disponible au lot 6/.test(PAGE), '« Décider une action » reste désactivé');
ok(/b\('traiter', 'rouge', c\.traiter, 'À traiter'\)/.test(PAGE) && /b\('verifier', 'ambre', c\.verifier, 'À vérifier'\)/.test(PAGE) && /'certifier'/.test(PAGE) && /function correspond\(it, f\)\{/.test(PAGE), 'compteurs « À traiter », « À vérifier », « À certifier » et leur règle de correspondance inchangés');
ok(/LS\.horizon = FILTRE === 'tous' \? \(L\(\) \? L\(\)\.HORIZON_DEFAUT : '2m'\) : 'tout'/.test(PAGE), 'un compteur actif affiche tout son contenu (« Tout ») : le compteur égale la liste ; il le relâche, retour à « Moins de 2 mois »');
ok(/A · |A : /.test(PAGE) && /carteA\(d\)/.test(PAGE) && /carteIndispo\('c'/.test(PAGE) && /carteIndispo\('d'/.test(PAGE) && /detailPertes\(d\)/.test(PAGE), 'la lecture financière A, B, C, D est inchangée');
const css = (PAGE.match(/\.lp-horizons\{[\s\S]*?\.lp-suite button:focus-visible\{[^}]*\}/) || [''])[0];
ok(css.length > 300 && !/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(css) && /min-height:44px/.test(css) && /:focus-visible/.test(css), 'styles ajoutés : jetons seulement, aucune couleur en dur, cibles de 44 px, focus visible');
ok(!/nexusClient\.rpc\([^)]*prevention/.test(SRC) && !/\.insert\(|\.update\(|\.upsert\(|\.delete\(|\.rpc\(/.test(SRC), 'le module est pur : aucune lecture ni écriture');

// Mutants.
const rejouer = (src) => {
  const M = charger(src);
  const bords = JOURS.map((j) => mk(j));
  const comptes = M.compter(bords);
  const P = M.preparer(brouille, { horizon: '2m', tri: 'date' });
  const ordreM = P.vues.map((x) => x.it.jours_restants + ':' + x.it.quantite).join(' ');
  const cherche = (q) => M.preparer(cat, { horizon: 'tout', rech: q }).vues.length;
  const tri = M.preparer(lot, { horizon: 'tout', tri: 'valeur' }).vues.map((x) => x.it.libelle).join('');
  const dix = M.preparer(beaucoup, { horizon: 'tout' }).visibles.length;
  return comptes['2m'] === 9 && comptes['3m'] === 11 && comptes['6m'] === 13 && comptes.plus6m === 2 && comptes.tout === 15 && ordreM === '-10:1 -3:8 -3:2 0:9 0:5 8:1 31:1' && cherche('creme') === 1 && cherche('3250000000022') === 1 && tri === 'cab' && dix === 10 && M.HORIZON_DEFAUT === '2m';
};
ok(rejouer(SRC), 'état de référence des mutants');
const MUT = [
  ['bord de 60 jours exclu', (s) => s.replace('return j <= h.max;', 'return j < h.max;')],
  ['périmés exclus de « Moins de 2 mois »', (s) => s.replace('return j <= h.max;', 'return j >= 0 && j <= h.max;')],
  ['« Plus de 6 mois » à 180 jours', (s) => s.replace('{ id: \'plus6m\', libelle: \'Plus de 6 mois\', min: 181 }', '{ id: \'plus6m\', libelle: \'Plus de 6 mois\', min: 180 }')],
  ['horizon par défaut « Tout »', (s) => s.replace("const HORIZON_DEFAUT = '2m';", "const HORIZON_DEFAUT = 'tout';")],
  ['quantité croissante dans l\'ordre du CDC', (s) => s.replace('const q = (nombre(b.quantite) || 0) - (nombre(a.quantite) || 0);', 'const q = (nombre(a.quantite) || 0) - (nombre(b.quantite) || 0);')],
  ['jours décroissants', (s) => s.replace('const d = jours(a) - jours(b);', 'const d = jours(b) - jours(a);')],
  ['recherche sans EAN', (s) => s.replace('|| sansAccent(it.ean).includes(t)', '')],
  ['recherche sensible aux accents', (s) => s.replace(".normalize('NFD').replace(/[\\u0300-\\u036f]/g, '')", '')],
  ['valeur absente en premier', (s) => s.replace('if (va === null && vb !== null) return 1;', 'if (va === null && vb !== null) return -1;').replace('if (vb === null && va !== null) return -1;', 'if (vb === null && va !== null) return 1;')],
  ['onze lignes visibles', (s) => s.replace('const PAGE = 10;', 'const PAGE = 11;')],
];
MUT.forEach(([nom, f]) => { const s2 = f(SRC); assert.notStrictEqual(s2, SRC, 'mutant sans effet : ' + nom); ok(!rejouer(s2), 'mutant « ' + nom + ' » : détecté'); });
const mutPage = [
  ['« Voir les autres » retiré', PAGE.replace('data-lplus>Voir les', 'data-x>Voir les')],
  ['compteur sans retour à « Tout »', PAGE.replace("? (L() ? L().HORIZON_DEFAUT : '2m') : 'tout'", "? (L() ? L().HORIZON_DEFAUT : '2m') : (L() ? L().HORIZON_DEFAUT : '2m')")],
  ['liste réécrite à chaque frappe', PAGE.replace('zone.innerHTML = zoneListe(DONNEES);', 'racine.innerHTML = zoneListe(DONNEES);')],
];
mutPage.forEach(([nom, p2]) => { assert.notStrictEqual(p2, PAGE, 'mutant sans effet : ' + nom); const detecte = !(/data-lplus>Voir les/.test(p2) && /: 'tout'/.test(p2) && /zone\.innerHTML = zoneListe\(DONNEES\)/.test(p2)); ok(detecte, 'mutant de page « ' + nom + ' » : détecté'); });
console.log(n + ' épreuves');
