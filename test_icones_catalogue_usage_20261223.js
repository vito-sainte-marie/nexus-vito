'use strict';
// ICONES-CATALOGUE-USAGE (Guardian 8006022962 et 8006034043) : les tuiles « Contrôle catalogue » et « Anomalies du catalogue » de Produits portent l'icône
// mod-controle-catalogue, au format de la tuile Optima (même classe, 56 px, srcset du kit v2). Aucune illustration de famille en doublon avec Scanner tarifaire.
// Ce que ce test NE prouve PAS : le rendu (aucun navigateur). Les pages Contrôle catalogue et Anomalies n'ont pas d'emplacement d'icône dans leur en-tête
// (bandeau illustré + titre, comme Dates courtes) : rien n'y est ajouté. Ni l'une ni l'autre n'a d'entrée dans nexus-navigation.js : rien à y changer.
// ÉCART NOMMÉ (CONTROLE-PRODUITS-RENFORT, 27/12/2026) : le gérant renomme la fonction « Contrôle produits » ; le libellé visible de la tuile change, le nom technique (marque data-controle-catalogue, icône, fichier) reste.
// alt = "" : le libellé est visible dans la tuile (même convention que la tuile Optima, NexusIcones « décoratif »).
const fs = require('fs'), path = require('path');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const SRC = lire('NEXUS-Produits-v1.html');
let n = 0, echecs = 0;
const ok = (c, m) => { if (c) { n++; console.log('  ok  ' + m); } else { echecs++; console.error('  ECHEC ' + m); } };
const ID = 'mod-controle-catalogue', D = 'assets/icones/v2/' + ID + '/' + ID;
function tuile(h, marque) { const i = h.indexOf(marque); if (i < 0) return null; const d = h.lastIndexOf('<a class="tuile', i); return h.slice(d, h.indexOf('</a>', i)); }
function epreuve(h, existe) {
  const r = [], ko = m => r.push(m);
  for (const [nom, marque, libelle] of [['Contrôle catalogue', 'data-controle-catalogue="1"', 'Contrôle produits'], ['Anomalies du catalogue', 'data-catalogue-cc4="1"', 'Anomalies du catalogue']]) {
    const t = tuile(h, marque);
    if (!t) { ko(nom + ' : tuile absente'); continue; }
    const img = /<img [^>]*>/.exec(t);
    if (!img) { ko(nom + ' : aucune icône'); continue; }
    const a = img[0];
    if (!a.includes('class="picto-p"')) ko(nom + ' : classe picto-p');
    if (!a.includes('src="' + D + '@2x.webp"')) ko(nom + ' : src du kit v2');
    if (!(a.includes(D + '@1x.webp 48w') && a.includes(D + '@2x.webp 96w') && a.includes(D + '@3x.webp 144w'))) ko(nom + ' : srcset 48w, 96w, 144w');
    if (!a.includes('sizes="56px"') || !a.includes('width="56"') || !a.includes('height="56"')) ko(nom + ' : 56 px');
    if (!a.includes('alt=""')) ko(nom + ' : alt vide (libellé visible)');
    if (!t.includes('<span class="t-titre">' + libelle + '</span>')) ko(nom + ' : libellé conservé');
    if (/produits-scanner-tarifaire/.test(t)) ko(nom + ' : illustration de Scanner tarifaire en doublon');
    for (const v of ['@1x', '@2x', '@3x']) if (!existe(D + v + '.webp')) ko(nom + ' : fichier du kit absent ' + v);
  }
  if ((h.match(/produits-scanner-tarifaire-96\.webp/g) || []).length > 1) ko('l\'illustration de Scanner tarifaire est utilisée plusieurs fois');
  return r;
}
const existe0 = f => fs.existsSync(path.join(__dirname, f));
const base = epreuve(SRC, existe0); ok(base.length === 0, 'tuiles du catalogue : icône du kit, format Optima' + (base.length ? ' : ' + base.join(' | ') : ''));
const NAV = lire('nexus-navigation.js');
ok(!/Controle-Catalogue|Catalogue-Anomalies/.test(NAV), 'aucune entrée de MENU ni de recherche pour ces deux pages (rien à passer en iconeV2)');
const rep = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('ancre : ' + a.slice(0, 50)); return s.replace(a, b); };
const IMG_C = 'data-controle-catalogue="1"><img class="picto-p" src="' + D + '@2x.webp"';
const IMG_A = 'data-catalogue-cc4="1"><img class="picto-p" src="' + D + '@2x.webp"';
[['Contrôle catalogue revient à l\'illustration de Scanner', s => rep(s, IMG_C, 'data-controle-catalogue="1"><img class="picto-p" src="assets/icones/campagne/premium/produits-scanner-tarifaire-96.webp"'), existe0],
 ['Anomalies sans icône', s => rep(s, IMG_A, 'data-catalogue-cc4="1"><img class="x" src="rien"'), existe0],
 ['Anomalies sans la classe picto-p', s => rep(s, 'data-catalogue-cc4="1"><img class="picto-p"', 'data-catalogue-cc4="1"><img class="p"'), existe0],
 ['srcset sans 3x', s => rep(s, D + '@3x.webp 144w" sizes="56px" width="56" height="56" alt=""><span class="t-titre">Contrôle', D + '@2x.webp 144w" sizes="56px" width="56" height="56" alt=""><span class="t-titre">Contrôle'), existe0],
 ['taille 40 px', s => rep(s, 'sizes="56px" width="56" height="56" alt=""><span class="t-titre">Anomalies', 'sizes="56px" width="40" height="40" alt=""><span class="t-titre">Anomalies'), existe0],
 ['alt non vide avec libellé visible', s => rep(s, 'height="56" alt=""><span class="t-titre">Anomalies', 'height="56" alt="Anomalies du catalogue"><span class="t-titre">Anomalies'), existe0],
 ['libellé perdu', s => rep(s, '<span class="t-titre">Contrôle produits</span>', ''), existe0],
 ['fichier du kit absent', s => s, f => !/mod-controle-catalogue@2x\.webp$/.test(f) && existe0(f)],
].forEach(([nom, mut, ex]) => { let t; try { t = epreuve(mut(SRC), ex).length > 0; } catch (e) { t = false; ok(false, e.message); } ok(t, 'mutant tué : ' + nom); });
console.log('\n' + n + ' vérifications' + (echecs ? ', ' + echecs + ' échec(s)' : '')); process.exit(echecs ? 1 : 0);
