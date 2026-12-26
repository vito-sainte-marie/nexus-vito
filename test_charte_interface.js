'use strict';
// Charte d'interface NEXUS : NEXUS-REFERENTIEL-CONCEPTION v1.0, section 8.
// MODE RAPPORT pour les pages (sortie 0). Seul le bloc « Mouvement » est bloquant, sur les fichiers du lot Reveal.
// Il ne deviendra bloquant qu'après examen des faux positifs, et seulement
// pour les pages de PAGES_CONTROLEES (recettées conformes).
//
// Ignoré : contenu des <svg>, balises <meta>, replis de var(), et toute ligne marquée
//   /* charte-exception: <raison> */   (ou <!-- charte-exception: <raison> -->)
const fs = require('fs');
const path = require('path');

// Liste fermée des pages recettées conformes. Vide au départ ;
// Produits y entrera après la recette de sa refonte.
const PAGES_CONTROLEES = ['NEXUS-Mise-En-Route-v1.html', 'NEXUS-Parametres-Station-v1.html', 'NEXUS-Journal-v1.html', 'NEXUS-Capital-v1.html'];
// Page examinée à titre indicatif seulement.
const PAGES_INDICATIVES = ['NEXUS-Produits-v1.html', 'NEXUS-Objectifs-Station-v1.html', 'NEXUS-Dates-Courtes-v1.html', 'NEXUS-Dates-Courtes-Releve-v1.html', 'NEXUS-Tempo-v2.html', 'NEXUS-Cockpit-v2.html'];

const RACINE = __dirname;
const RE_EMOJI_ETAT = /[\u{1F534}\u{1F7E0}\u{1F7E1}\u{1F7E2}\u{1F535}\u{26A0}\u{2705}\u{274C}\u{2757}\u{2714}\u{2716}\u{1F6A8}\u{26D4}\u{1F6D1}]/u;
const RE_HEX = /#[0-9a-fA-F]{3,8}\b/g;

function analyser(fichier) {
  const brut = fs.readFileSync(path.join(RACINE, fichier), 'utf8');
  const lignes = brut.split('\n');
  const rapport = { fichier, couleurs: [], emojis: [], icones: [], theme: /nexus-theme\.js/.test(brut) };
  let dansSvg = false, dansRoot = 0, dansStyle = false;
  lignes.forEach((l, i) => {
    const n = i + 1;
    const exception = /charte-exception:/.test(l);
    // Suivi des blocs <svg> (une ligne peut ouvrir et fermer).
    let texte = l;
    if (dansSvg) {
      const fin = texte.search(/<\/svg>/i);
      if (fin === -1) return;
      texte = texte.slice(fin + 6); dansSvg = false;
    }
    texte = texte.replace(/<svg[\s\S]*?<\/svg>/gi, ' ');
    // Ignoré aussi : balises <meta> (theme-color) et replis de var(--x, #...).
    texte = texte.replace(/<meta[^>]*>/gi, ' ').replace(/var\([^)]*\)/g, ' ');
    const ouv = texte.search(/<svg/i);
    if (ouv !== -1) { texte = texte.slice(0, ouv); dansSvg = true; }
    if (/<style/i.test(texte)) dansStyle = true;
    // Blocs :root (y compris :root[data-theme=...]) : définitions de jetons permises.
    const ouvreRoot = /:root[^{]*\{/.test(texte);
    if (ouvreRoot) dansRoot = 1;
    const dansUnRoot = dansRoot > 0;
    if (dansRoot && /\}/.test(texte) && !ouvreRoot || (ouvreRoot && /\}/.test(texte.slice(texte.indexOf('{'))))) dansRoot = 0;
    if (/<\/style/i.test(texte)) dansStyle = false;
    if (exception) return;
    if (!dansUnRoot) {
      const hex = texte.match(RE_HEX) || [];
      // En dehors des styles, un # peut être une ancre : on ne retient que CSS et attributs de style.
      if (hex.length && (dansStyle || /style\s*=|color|background|border|fill|stroke/i.test(texte))) {
        hex.forEach(h => rapport.couleurs.push({ n, h }));
      }
    }
    if (RE_EMOJI_ETAT.test(texte)) rapport.emojis.push({ n, ligne: texte.trim().slice(0, 90) });
    const re = /assets\/[A-Za-z0-9_\-\/.]+\.(?:webp|png|svg|jpg|jpeg)/g;
    let m;
    while ((m = re.exec(texte))) {
      if (!fs.existsSync(path.join(RACINE, m[0]))) rapport.icones.push({ n, chemin: m[0] });
    }
  });
  return rapport;
}

function afficher(r, bloquant) {
  const total = r.couleurs.length + r.emojis.length + r.icones.length + (r.theme ? 0 : 1);
  console.log(`\n== ${r.fichier} (${bloquant ? 'liste contrôlée' : 'indicatif'}) : ${total} point(s)`);
  console.log(`  nexus-theme.js : ${r.theme ? 'présent' : 'ABSENT'}`);
  console.log(`  couleurs hexadécimales hors :root : ${r.couleurs.length}`);
  r.couleurs.slice(0, 15).forEach(c => console.log(`    l.${c.n} ${c.h}`));
  if (r.couleurs.length > 15) console.log(`    ... ${r.couleurs.length - 15} autre(s)`);
  console.log(`  emojis d'état : ${r.emojis.length}`);
  r.emojis.slice(0, 15).forEach(e => console.log(`    l.${e.n} ${e.ligne}`));
  console.log(`  icônes assets/ introuvables : ${r.icones.length}`);
  r.icones.forEach(c => console.log(`    l.${c.n} ${c.chemin}`));
  return total;
}

// ---- Mouvement (Reveal V0, référentiel v1.1 section « Mouvement ») ----
// BLOQUANT sur les seuls fichiers du lot ; les pages restent en mode rapport.
const FICHIERS_MOUVEMENT = ['nexus-mouvement.css', 'nexus-skeleton.css'];
const PROPRIETES_INTERDITES = /\b(width|height|top|left|right|bottom|margin[a-z-]*|padding[a-z-]*)\b/;

function sansCommentaires(t) { return t.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')); }

// Retourne la profondeur @media (hover:hover) de chaque ligne, par suivi des accolades.
function analyserMouvement(fichier) {
  // chaque '}' est précédé d'un ';' : la dernière déclaration d'un bloc est vue aussi
  const brut = sansCommentaires(fs.readFileSync(path.join(RACINE, fichier), 'utf8')).replace(/\}/g, ';}');
  const fautes = [];
  const pile = []; // contexte de chaque bloc ouvert
  let hoverOk = 0, enKeyframes = 0, reduit = /prefers-reduced-motion\s*:\s*reduce/.test(brut);
  let tampon = '', ligneDebut = 1, n = 1;
  for (const c of brut) {
    if (c === '\n') n++;
    if (c === '{') {
      const entete = tampon.trim(); tampon = '';
      pile.push(entete);
      if (/@media[^{]*hover\s*:\s*hover/.test(entete)) hoverOk++;
      if (/@keyframes/.test(entete)) enKeyframes++;
      if (/:hover/.test(entete) && !hoverOk) fautes.push({ n, regle: 'hover hors @media (hover:hover)', ligne: entete.slice(0, 80) });
      continue;
    }
    if (c === '}') {
      const entete = pile.pop() || '';
      if (/@media[^{]*hover\s*:\s*hover/.test(entete)) hoverOk--;
      if (/@keyframes/.test(entete)) enKeyframes--;
      tampon = ''; continue;
    }
    if (c === ';') {
      const decl = tampon.trim(); tampon = '';
      const m = decl.match(/^([a-z-]+)\s*:\s*([\s\S]+)$/i);
      if (!m) continue;
      const prop = m[1].toLowerCase(), val = m[2];
      const dansTokens = /^--m-/.test(prop); // définition d'un jeton : seul endroit des valeurs en dur
      if (!dansTokens) {
        if ((prop === 'transition' || prop === 'animation' || prop === 'animation-duration' || prop === 'transition-duration' || prop === 'animation-delay' || prop === 'transition-delay')
            && !/^(none|0s|0ms)$/i.test(val.replace(/!important/i, '').trim()) && /(^|[\s,])\d*\.?\d+m?s\b/.test(val.replace(/var\([^)]*\)/g, '')))
          fautes.push({ n, regle: 'durée en dur (utiliser var(--m-*))', ligne: decl.slice(0, 90) });
        if (/cubic-bezier\(|\b(ease|ease-in|ease-out|ease-in-out)\b/.test(val.replace(/var\([^)]*\)/g, '')) && (prop === 'transition' || prop === 'animation' || /timing/.test(prop)))
          fautes.push({ n, regle: 'courbe en dur (utiliser var(--m-ease-*))', ligne: decl.slice(0, 90) });
      }
      if (prop === 'transition' || prop === 'transition-property') {
        const noms = val.split(',').map(x => x.trim().split(/\s+/)[0]);
        noms.forEach(nm => { if (PROPRIETES_INTERDITES.test(nm) && !/^var\(/.test(nm)) fautes.push({ n, regle: 'transition sur une propriété de mise en page', ligne: decl.slice(0, 90) }); });
      }
      if (enKeyframes && PROPRIETES_INTERDITES.test(prop) && !/^--/.test(prop)) fautes.push({ n, regle: 'keyframes sur une propriété de mise en page', ligne: decl.slice(0, 90) });
      continue;
    }
    tampon += c;
  }
  if (!reduit) fautes.push({ n: 0, regle: 'prefers-reduced-motion absent', ligne: '' });
  return fautes;
}

let fautesMouvement = 0;
FICHIERS_MOUVEMENT.forEach(f => {
  if (!fs.existsSync(path.join(RACINE, f))) { console.log(`(absent) ${f}`); fautesMouvement++; return; }
  const fa = analyserMouvement(f);
  console.log(`\n== ${f} (mouvement, BLOQUANT) : ${fa.length} faute(s)`);
  fa.forEach(x => console.log(`  l.${x.n} ${x.regle} : ${x.ligne}`));
  fautesMouvement += fa.length;
});

// ---- Count des chiffres principaux (BLOQUANT sur les pages Reveal listées) : une page qui perd le Count d'une carte rougit ----
const PAGES_COUNT = ['NEXUS-Achats-v1.html'];
const { analyserCount } = require('./outils/garde-count-reveal.js');
PAGES_COUNT.forEach(f => {
  if (!fs.existsSync(path.join(RACINE, f))) { console.log(`(absent) ${f}`); fautesMouvement++; return; }
  const fa = analyserCount(fs.readFileSync(path.join(RACINE, f), 'utf8'));
  console.log(`\n== ${f} (Count des chiffres principaux, BLOQUANT) : ${fa.length} faute(s)`);
  fa.forEach(x => console.log(`  l.${x.n} ${x.carte} : ${x.regle}`));
  fautesMouvement += fa.length;
});

let ecarts = 0;
PAGES_CONTROLEES.forEach(f => { if (fs.existsSync(path.join(RACINE, f))) ecarts += afficher(analyser(f), true); else console.log(`(absent) ${f}`); });
PAGES_INDICATIVES.forEach(f => { if (fs.existsSync(path.join(RACINE, f))) afficher(analyser(f), false); else console.log(`(absent) ${f}`); });
console.log(`\nMode rapport : ${PAGES_CONTROLEES.length} page(s) contrôlée(s), ${ecarts} écart(s) ; aucun échec dans ce lot.`);
if (fautesMouvement) { console.log(`\nMouvement : ${fautesMouvement} faute(s) dans les fichiers du lot : échec.`); process.exit(1); }
process.exit(0);
