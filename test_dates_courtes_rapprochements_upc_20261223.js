// DATES-COURTES-RAPPROCHEMENTS : épreuve du code de 12 chiffres (UPC-A) sur la règle du préfixe fabricant (fiche docs/conception/dates-courtes-rapprochements-fiche.md, section 4).
// Ce que cette épreuve PROUVE : (1) la lecture de code de la page (nexus-lecture-code.js, exécutée telle quelle) range un UPC-A dans la forme à 13 chiffres avec un zéro de tête ;
// (2) les lignes SQL de la migration 20261223140000 (lues comme du texte, rien n'est exécuté) font ce même calcul : gtin14, puis right(…, 13), puis préfixe commun d'au moins 7 chiffres ;
// (3) un MODÈLE JavaScript de ces lignes rend la bonne suggestion pour un UPC-A fictif, et rien quand le code est un EAN-8 ou un gtin14 de conditionnement.
// Ce qu'elle NE PROUVE PAS : que PostgreSQL rend la même chose. Aucune base n'est ouverte ici ; le modèle est ma lecture de la règle, pas la règle.
const fs = require('fs'), path = require('path'), vm = require('vm');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const nu = s => s.replace(/--[^\n]*/g, '');
const F = { mig: 'supabase/migrations/20261223140000_controle_catalogue_identifier_prefixe.sql', gtin: 'supabase/migrations/20261123100000_dates_courtes_gtin14.sql', lect: 'nexus-lecture-code.js' };

// ---------- (1) la lecture de code de la page, exécutée telle quelle ----------
function chargerLecture(src) {
  const ctx = { console, Date, Math, JSON, parseInt, String, Number, Object, Array, RegExp, Promise, setTimeout, clearTimeout, navigator: {}, document: { getElementById: () => null }, window: {} };
  vm.createContext(ctx);
  return vm.runInContext(src + '\n;NexusLectureCode', ctx);
}
// ---------- (3) modèle de la règle SQL (gtin14, forme à 13 chiffres, préfixe commun ≥ 7, 5 au plus) ----------
function cle(corps) { let s = 0; for (let i = 0; i < corps.length; i++) s += +corps[corps.length - 1 - i] * (i % 2 === 0 ? 3 : 1); return String((10 - s % 10) % 10); }
const upcA = corps11 => corps11 + cle(corps11);          // UPC-A : 11 chiffres + clé
const ean13 = corps12 => corps12 + cle(corps12);
function gtin14(t, opts) {                                 // copie de la fonction SQL gtin14 (lpad 14, longueurs 8/12/13/14, clé mod 10)
  const o = opts || {};
  t = String(t || '').trim();
  if (!/^[0-9]+$/.test(t) || ![8, 12, 13, 14].includes(t.length)) return null;
  const g = t.padStart(14, '0');
  return cle(g.slice(0, 13)) === g[13] ? g : null;
}
function suggestionsModele(codeLu, catalogue, o) {
  o = o || {};
  const droite = s => s.slice(-(o.largeur || 13));
  const g = gtin14(codeLu);
  if (!g || !/^0/.test(g) || /^000000/.test(g)) return [];            // « v_g like '0%' and v_g not like '000000%' »
  const v13 = droite(g), vus = {}, out = [];
  catalogue.forEach(a => {
    const h = gtin14(a.code_barres);
    if (!h || !/^0/.test(h) || /^000000/.test(h)) return;
    const e = droite(h);
    let n = 0; while (n < e.length && e[n] === v13[n]) n++;
    if (n >= (o.min || 7) && !vus[a.libelle + e]) { vus[a.libelle + e] = 1; out.push({ libelle: a.libelle, ean: e, prefixe_commun: n }); }
  });
  out.sort((x, y) => y.prefixe_commun - x.prefixe_commun || (x.libelle < y.libelle ? -1 : x.libelle > y.libelle ? 1 : 0) || (x.ean < y.ean ? -1 : 1));
  return out.slice(0, 5);
}

function epreuve(src, o) {
  const f = [], mig = nu(src.mig), gt = nu(src.gtin);
  const L = chargerLecture(src.lect);
  // Jeu fictif : un fabricant (six premiers chiffres d'UPC identiques), un autre, un EAN-13 européen.
  const lu = upcA('09990120001'), memeFab = upcA('09990120012'), memeFabEan = '0' + upcA('09990120023');       // même article déjà catalogué en 13 chiffres avec zéro de tête
  const autreFab = upcA('08880110001'), ean = ean13('399901200011');
  const cat = [{ libelle: 'Article exemple A', code_barres: memeFab }, { libelle: 'Article exemple B', code_barres: memeFabEan },
               { libelle: 'Article exemple C', code_barres: autreFab }, { libelle: 'Article exemple D', code_barres: ean },
               { libelle: 'Article exemple E', code_barres: upcA('09990130001') },   // 7 chiffres communs en forme à 13 : à la limite, retenu
               { libelle: 'Article exemple F', code_barres: upcA('09990230001') }];  // 6 chiffres communs : écarté
  // S1 la page range le UPC-A à 13 chiffres avec zéro de tête
  const r = L.classerCode(lu);
  if (!(lu.length === 12 && r.etat === 'ok' && r.ean === '0' + lu && r.g14 === '00' + lu)) f.push('S1 la lecture de code ne range pas un UPC-A en « 0 + 12 chiffres » : ' + JSON.stringify(r));
  if (L.gtin14(lu) !== gtin14(lu)) f.push('S1 le gtin14 de la page et celui de la migration divergent sur un UPC-A');
  // S2 les lignes SQL font le même calcul
  const regles = [
    [/v_g := gtin14\(v_q\)/, 'le code lu passe par gtin14'],
    [/if not v_ratt and v_g like '0%' and v_g not like '000000%' and jsonb_array_length\(v_res\) = 0 then/, 'suggestions : code en 0 mais pas en 000000, et inconnu'],
    [/v_13 := right\(v_g, 13\)/, 'le préfixe se compare sur les 13 derniers chiffres de la forme à 14'],
    [/gtin14\(p\.code_barres\) like '0%' and gtin14\(p\.code_barres\) not like '000000%'/, 'le catalogue est lu sous la même forme'],
    [/right\(gtin14\(p\.code_barres\), 13\) as ean13/, 'gencode du catalogue ramené à 13 chiffres'],
    [/where l\.prefixe >= 7 order by/, 'préfixe d’au moins 7 chiffres'],
  ];
  regles.forEach(([re, nom]) => { if (!re.test(mig)) f.push('S2 migration : ' + nom); });
  if (!/length\(v_t\) not in \(8, 12, 13, 14\)/.test(gt) || !/lpad\(v_t, 14, '0'\)/.test(gt)) f.push('S2 gtin14 SQL : longueurs 8/12/13/14 et lpad à 14');
  // S3 le modèle rend la bonne suggestion
  const s = suggestionsModele(lu, cat, o);
  const noms = s.map(x => x.libelle).join('|');
  if (noms !== 'Article exemple A|Article exemple B|Article exemple E') f.push('S3 un UPC-A doit proposer les articles du même fabricant (limite de 7 chiffres comprise), pas les autres : ' + noms);
  if (s.some(x => x.ean.length !== 13 || x.ean[0] !== '0')) f.push('S3 les suggestions sont des EAN-13 à zéro de tête');
  if (s[0] && s[0].prefixe_commun < 7) f.push('S3 préfixe commun inférieur à 7');
  // S4 les cas exclus
  if (suggestionsModele(ean13('00000012345'.padEnd(12, '0')), cat, o).length) f.push('S4 un code en 000000 (EAN-8) ne produit aucune suggestion');
  const ean8 = '1234567' + cle('1234567').padStart(1, '0');
  if (L.classerCode(ean8).etat !== 'ok' || suggestionsModele(ean8, cat, o).length) f.push('S4 un EAN-8 ne produit aucune suggestion');
  const colis = '1' + ean13('099901200011').slice(0, 12).padStart(13, '0').slice(0, 13);
  const g14colis = colis + cle(colis);
  if (suggestionsModele(g14colis, cat, o).length) f.push('S4 un gtin14 de conditionnement (premier chiffre non nul) ne produit aucune suggestion');
  // S5 limite connue : un UPC-A dont les quatre premiers chiffres sont nuls est lu comme un EAN-8 par la règle (000000 en gtin14)
  const upcQuatreZeros = upcA('00001234567');
  if (!(/^000000/.test(gtin14(upcQuatreZeros)) && suggestionsModele(upcQuatreZeros, cat, o).length === 0)) f.push('S5 limite connue non reproduite (UPC-A en 0000…)');
  return f;
}

const src = { mig: lire(F.mig), gtin: lire(F.gtin), lect: lire(F.lect) };
const base = epreuve(src);
let ko = base.length;
if (base.length) { console.log('KO base'); base.forEach(x => console.log('  ' + x)); }
else console.log('OK base : le UPC-A est traité (lecture de la page, lignes SQL lues comme texte, modèle)');

// ---------- mutants : chacun doit rougir l'épreuve ----------
const mutants = [
  ['SQL : préfixe sur 12 chiffres au lieu de 13', s => ({ ...s, mig: s.mig.replace('v_13 := right(v_g, 13)', 'v_13 := right(v_g, 12)') })],
  ['SQL : catalogue ramené à 12 chiffres', s => ({ ...s, mig: s.mig.replace('right(gtin14(p.code_barres), 13) as ean13', 'right(gtin14(p.code_barres), 12) as ean13') })],
  ['SQL : longueur minimale 7 → 6', s => ({ ...s, mig: s.mig.replace('where l.prefixe >= 7 order by', 'where l.prefixe >= 6 order by') })],
  ['SQL : gtin14 n’accepte plus 12 chiffres', s => ({ ...s, gtin: s.gtin.replace('(8, 12, 13, 14)', '(8, 13, 14)') })],
  ['SQL : gtin14 sans complément à 14', s => ({ ...s, gtin: s.gtin.replace("lpad(v_t, 14, '0')", 'v_t') })],
  ['page : le UPC-A n’est plus complété d’un zéro', s => ({ ...s, lect: s.lect.replace("var g=('00000000000000'+d).slice(-14)", "var g=('0000000000000'+d).slice(-13)") })],
  ['modèle : comparaison sur 12 chiffres', s => ({ ...s, __o: { largeur: 12 } })],
  ['modèle : minimum 8', s => ({ ...s, __o: { min: 8 } })],
  ['modèle : minimum 6', s => ({ ...s, __o: { min: 6 } })],
];
mutants.forEach(([nom, m]) => {
  const mu = m(src);
  const n0 = JSON.stringify(src);
  let f;
  try { f = epreuve(mu, mu.__o); } catch (e) { f = ['exception : ' + e.message]; }
  const change = JSON.stringify(mu) !== n0 || mu.__o;
  if (!change) { ko++; console.log('KO mutant sans effet sur la source : ' + nom); }
  else if (!f.length) { ko++; console.log('KO le mutant survit : ' + nom); }
  else console.log('OK mutant tué : ' + nom + ' (' + f[0].slice(0, 70) + ')');
});
console.log(ko ? ko + ' échec(s)' : 'toutes les épreuves passent');
process.exit(ko ? 1 : 0);
