'use strict';
// MULTISITE-C1 puis PS-ENTETE, en-tête photo partagé (feuille nexus-entete-photo.css) de « Mise en route » et de « Paramètres Station » : lisibilité du texte et des boutons dans la zone où ils sont réellement posés,
// pour les quatre combinaisons thème (Jour, Nuit) x largeur (375, 1280). Recette Guardian 7846253010, bloquants 1 et 2.
//
// Ce que cette épreuve fait : elle RÉSOUT la cascade CSS écrite (page + nexus-entete.css + feuille injectée par nexus-header-nav.js) pour
// chaque élément, thème et largeur : sélecteurs, spécificité, ordre de chargement, @media (max-width:899px), jetons var() de :root et du bloc Jour.
// Elle en tire la couleur de texte résolue et le fond résolu (aplat du thème sous la photo en étroit ; photo sur toute la largeur en large).
// Ce qu'elle ne fait pas : il n'y a pas de navigateur dans la suite. Le fond « photo » est donc une BORNE mesurée une fois dans un vrai rendu
// (échantillon des pixels de la photo sous chaque texte, getComputedStyle, 375 et 1280, Jour et Nuit, le 18/12/2026) :
// luminance relative la plus claire sous le texte = PHOTO_LUM_MAX. Les fichiers de la photo sont épinglés par leur taille pour que la borne ne survive pas à un changement de photo.
const fs = require('fs'), path = require('path');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }

const PHOTO_LUM_MAX = 0.05;            // mesuré : 0,021 (titre), plus sombre pour les autres textes ; marge prise à 0,05
const TAILLES = { 800: 30442, 1200: 52352, 1600: 75190 };
const SEUIL = 4.5;                     // texte courant, WCAG AA

const ENTETE_CSS = lire('nexus-entete.css'), PHOTO_CSS0 = lire('nexus-entete-photo.css'), NAV_JS = lire('nexus-header-nav.js');
const THEME = require('./nexus-theme.js');
const style = h => h.slice(h.indexOf('<style>') + 7, h.indexOf('</style>'));

// ── mini moteur de cascade ─────────────────────────────────────────────────────────────────────
const sansComm = s => s.replace(/\/\*[\s\S]*?\*\//g, '');
function parser(css, ordre0) {
  const regles = []; css = sansComm(css); let i = 0, ordre = ordre0, pile = [];
  const lireJusqua = (c) => { let j = i; while (j < css.length && css[j] !== c) j++; const t = css.slice(i, j); i = j + 1; return t; };
  while (i < css.length) {
    const sel = lireJusqua('{').trim(); if (!sel && i >= css.length) break;
    if (/^@media/.test(sel)) { const m = sel.match(/max-width:\s*(\d+)px/); const min = sel.match(/min-width:\s*(\d+)px/); pile.push({ max: m ? +m[1] : null, min: min ? +min[1] : null, autre: !m && !min }); continue; }
    if (/^@container/.test(sel)) { const cm = sel.match(/min-width:\s*(\d+)px/), cx = sel.match(/max-width:\s*(\d+)px/); pile.push({ cmin: cm ? +cm[1] : null, cmax: cx ? +cx[1] : null }); continue; }
    if (/^@/.test(sel)) { let prof = 1; while (prof && i < css.length) { if (css[i] === '{') prof++; if (css[i] === '}') prof--; i++; } continue; }
    const corps = lireJusqua('}');
    const decls = {}; corps.split(';').forEach(d => { const k = d.indexOf(':'); if (k > 0) decls[d.slice(0, k).trim()] = d.slice(k + 1).replace(/!important/, '').trim(); });
    sel.split(',').forEach(s => regles.push({ sel: s.trim(), decls, ordre: ordre++, media: pile.slice() }));
    while (css[i] === '}' ) { pile.pop(); i++; }
    while (/\s/.test(css[i] || '')) i++;
    if (css[i] === '}') { pile.pop(); i++; }
  }
  return regles;
}
// largeur = largeur de la FENÊTRE (@media) ; conteneur = largeur de l'en-tête, qui est le conteneur des @container
const mediaOk = (media, largeur, conteneur) => media.every(m => ('cmin' in m || 'cmax' in m) ? ((m.cmin == null || conteneur >= m.cmin) && (m.cmax == null || conteneur <= m.cmax)) : (!m.autre && (m.max == null || largeur <= m.max) && (m.min == null || largeur >= m.min)));
function compoundes(sel) { return sel.trim().split(/\s*(>|\s)\s*/).reduce((a, t) => { if (t === '>' || t === ' ') a.push(t); else if (t) { if (a.length && a[a.length - 1] !== '>' && a[a.length - 1] !== ' ') a.push(' '); a.push(t); } return a; }, []); }
function correspond(compose, el) {
  const m = compose.match(/^([a-z0-9]*)((?:\.[\w-]+)*)((?:\[[^\]]*\]|:[\w-]+(?:\([^)]*\))?)*)$/i);
  if (!m) return false;
  if (m[3] && !/^(:root)$/.test(m[3]) && !/^\[data-theme="?(jour|nuit)"?\]$/.test(m[3])) { if (/^:root/.test(compose)) { /* :root + attribut */ } else return false; }
  if (/^:root/.test(compose)) return el.tag === 'html';
  if (m[1] && m[1] !== el.tag) return false;
  return m[2].split('.').filter(Boolean).every(c => el.classes.includes(c));
}
function specificite(sel) { const cl = (sel.match(/\.[\w-]+/g) || []).length + (sel.match(/\[[^\]]*\]/g) || []).length + (sel.match(/:[\w-]+/g) || []).length; const id = (sel.match(/#[\w-]+/g) || []).length; const tag = (sel.replace(/\.[\w-]+|\[[^\]]*\]|:[\w-]+(\([^)]*\))?|#[\w-]+/g, ' ').match(/(^|[\s>])[a-z][a-z0-9]*/gi) || []).length; return id * 10000 + cl * 100 + tag; }
function correspondChaine(sel, chaine, theme) {
  if (/::/.test(sel) || /:hover|:active|:focus/.test(sel)) return false;
  const attrJour = /\[data-theme="jour"\]/.test(sel); if (attrJour && theme !== 'jour') return false;
  const propre = sel.replace(/\[data-theme="jour"\]/g, '');
  const parts = compoundes(propre); let k = chaine.length - 1;
  if (!correspond(parts[parts.length - 1], chaine[k])) return false;
  let p = parts.length - 2, dernier = k;
  while (p >= 0) {
    const comb = parts[p], cible = parts[p - 1]; if (cible === undefined) return false;
    if (comb === '>') { if (dernier - 1 < 0 || !correspond(cible, chaine[dernier - 1])) return false; dernier -= 1; }
    else { let t = dernier - 1; while (t >= 0 && !correspond(cible, chaine[t])) t--; if (t < 0) return false; dernier = t; }
    p -= 2;
  }
  return true;
}
function creerMoteur(sources, largeur, theme, conteneur) {
  const regles = sources.flatMap(s => parser(s.css, s.ordre0));
  const pris = regles.filter(r => mediaOk(r.media, largeur, conteneur));
  const cascade = (chaine, idx, prop) => {
    const el = chaine.slice(0, idx + 1); let best = null;
    pris.forEach(r => { if (r.decls[prop] === undefined) return; if (!correspondChaine(r.sel, el, theme)) return; const sp = specificite(r.sel); if (!best || sp > best.sp || (sp === best.sp && r.ordre > best.ordre)) best = { sp, ordre: r.ordre, v: r.decls[prop] }; });
    return best ? best.v : null;
  };
  const jeton = (chaine, idx, nom, prof) => {
    if (prof > 20) throw new Error('boucle de jetons ' + nom);
    for (let i = idx; i >= 0; i--) { const v = cascade(chaine, i, nom); if (v != null) return resoudre(chaine, i, v, prof + 1); }
    return null;
  };
  const resoudre = (chaine, idx, valeur, prof) => {
    let v = valeur; let garde = 0;
    while (/var\(/.test(v) && garde++ < 30) {
      v = v.replace(/var\((--[\w-]+)(?:\s*,\s*((?:[^()]|\([^()]*\))*))?\)/, (_, nom, repli) => { const r = jeton(chaine, idx, nom, prof); return r != null ? r : (repli != null ? repli.trim() : 'INDEFINI(' + nom + ')'); });
    }
    return v;
  };
  return { prop: (chaine, prop) => { const idx = chaine.length - 1; const v = cascade(chaine, idx, prop); if (v == null) return null; return resoudre(chaine, idx, v, 0); } };
}
const hex = v => { const m = /^#([0-9a-f]{6})$/i.exec(v.trim()); if (!m) throw new Error('couleur non résolue en #rrggbb : ' + v); return [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)); };
const lum = rgb => { const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]); };
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

// feuille du bouton « Précédent » injectée par nexus-header-nav.js (le bouton est ajouté à l'exécution, pas dans le HTML)
const CSS_NAV = (NAV_JS.match(/style\.textContent =([\s\S]*?);\n/) || ['', ''])[1].replace(/'\s*\+\s*\n?\s*'/g, '').replace(/^\s*'|'\s*$/g, '').replace(/\\'/g, "'");
// Scénarios (fenêtre, largeur de l'en-tête) : la disposition suit l'en-tête, pas la fenêtre. 430 px dans 1280 = Paramètres Station sur un grand écran.
const SCENARIOS = [[375, 343], [375, 349], [1280, 430], [1280, 639], [1280, 700], [1280, 899], [1280, 900], [1280, 1068]];
const SEUIL_CONTENEUR = 900; // GRAND-ECRAN lot 1 (27/12/2026) : volet de Tempo dès 900 px d'en-tête ; le texte reste sur l'aplat du thème à toute largeur, seuls Menu et Précédent sont sur la photo
// Deux pages, une feuille partagée. conteneur : l'élément sous <body> qui porte l'en-tête (la page ne l'appelle pas pareil).
const PAGES = [
  { nom: 'Mise en route', f: 'NEXUS-Mise-En-Route-v1.html', conteneur: { tag: 'div', classes: ['app'] }, jourDansLaPage: true,
    texte: { titre: ['h1', 'nx-titre'], oeil: ['p', 'nx-surtitre'], site: ['p', 'nx-station'] }, sousPhotoEnEtroit: ['titre', 'oeil', 'site'] },
  { nom: 'Paramètres Station', f: 'NEXUS-Parametres-Station-v1.html', conteneur: { tag: 'div', classes: ['phone'] }, jourDansLaPage: false,
    texte: { titre: ['h1', 'nx-titre'], oeil: ['p', 'nx-surtitre'], sous: ['p', 'subtitle'] }, sousPhotoEnEtroit: ['titre', 'oeil', 'sous', 'resume', 'resumeB', 'resumeSep'] },
];
function chaines(P) {
  const base = [{ tag: 'html', classes: [] }, { tag: 'body', classes: [] }, P.conteneur, { tag: 'header', classes: ['header', 'nx-entete', 'nx-entete--grand', 'nx-entete--photo'] }];
  const corps = { tag: 'div', classes: ['nx-corps'] };
  const c = {};
  Object.entries(P.texte).forEach(([nom, [tag, cl]]) => { c[nom] = [...base, corps, { tag, classes: [cl] }]; });
  if (P.f.includes('Parametres')) {
    const resume = { tag: 'div', classes: ['psummary'] };
    c.resume = [...base, corps, resume]; c.resumeB = [...base, corps, resume, { tag: 'b', classes: [] }]; c.resumeSep = [...base, corps, resume, { tag: 'span', classes: ['psummary-sep'] }];
  }
  c.menu = [...base, { tag: 'a', classes: ['menu-btn'] }];
  c.precedent = [...base, { tag: 'button', classes: ['nexus-retour-btn'] }];
  return { c, entete: base };
}
// ordre des feuilles tel que la page les charge : le thème (nexus-theme.js, tout premier), la feuille de la page, nexus-entete.css, puis la feuille photo ; Précédent est injecté à l'exécution
function sourcesDe(P, html, photoCss) {
  const iE = html.indexOf('href="nexus-entete.css'), iP = html.indexOf('href="nexus-entete-photo.css');
  const s = [{ css: style(html), ordre0: 0 }, { css: CSS_NAV, ordre0: 50000 }, { css: ENTETE_CSS, ordre0: 100000 + iE }, { css: photoCss, ordre0: 100000 + iP }];
  if (!P.jourDansLaPage) s.unshift({ css: THEME.cssJour(), ordre0: -100000 });
  return s;
}

// Pour chaque élément : couleur résolue, fond résolu, rapport de contraste. Retourne la liste des écarts.
function ecarts(P, htmlPage, photoCss) {
  const fautes = []; const { c, entete } = chaines(P); const sources = sourcesDe(P, htmlPage, photoCss);
  for (const theme of ['nuit', 'jour']) for (const [largeur, cont] of SCENARIOS) {
    const mo = creerMoteur(sources, largeur, theme, cont);
    const fondEntete = mo.prop(entete, 'background');
    const etroit = cont < SEUIL_CONTENEUR;
    const photoEl = [...entete, { tag: 'picture', classes: ['nx-photo'] }];
    const pos = mo.prop(photoEl, 'position');
    if (pos !== (etroit ? 'relative' : 'absolute')) fautes.push(`disposition ${theme} fenêtre ${largeur} en-tête ${cont} : photo en position ${pos}, attendu ${etroit ? 'bande (relative)' : 'sous le texte (absolute)'}`);
    for (const nom of Object.keys(c)) {
      const couleur = mo.prop(c[nom], 'color'); if (couleur == null) { fautes.push(`${nom} ${theme} ${largeur}/${cont} : couleur non résolue`); continue; }
      let rgb; try { rgb = hex(couleur); } catch (e) { fautes.push(`${nom} ${theme} ${largeur}/${cont} : ${e.message}`); continue; }
      // zone réelle : en étroit, les textes sont sous la photo (aplat du thème) ; boutons et, en large, tout le reste, sur la photo
      const sousPhoto = P.sousPhotoEnEtroit.includes(nom);
      let fond;
      if (sousPhoto) { try { fond = lum(hex(fondEntete)); } catch (e) { fautes.push(`${nom} ${theme} ${largeur}/${cont} : fond ${fondEntete}`); continue; } }
      else fond = PHOTO_LUM_MAX;
      const r = ratio(lum(rgb), fond);
      if (r < SEUIL) fautes.push(`${nom} ${theme} ${largeur}/${cont} : ${couleur} sur ${sousPhoto ? 'aplat ' + fondEntete : 'photo'} = ${r.toFixed(2)}`);
      if (!sousPhoto && (lum(rgb) < 0.5)) fautes.push(`${nom} ${theme} ${largeur}/${cont} : texte sombre sur la photo`);
    }
    if (!etroit) { const bg = mo.prop(photoEl, 'background'); if (!/^#0d202e$/i.test((bg || '').trim())) fautes.push(`fond sous la photo en large ${theme} : ${bg}`); }
  }
  return fautes;
}
function equilibre(htmlPage) { let d = 0; for (const ch of sansComm(style(htmlPage))) { if (ch === '{') d++; if (ch === '}') { d--; if (d < 0) return false; } } return d === 0; }
// Forme du bouton Menu (recette Guardian 7846635630) : seules les couleurs sont forcées sur la photo, jamais la forme. Cause de la régression de C1 :
// une accolade en trop après le bloc @media fermait la feuille trop tôt et invalidait la règle .menu-btn suivante.
function ecartsForme(P, htmlPage, photoCss) {
  const fautes = []; if (!equilibre(htmlPage)) fautes.push('feuille de la page déséquilibrée (accolade en trop ou manquante)');
  const { c } = chaines(P); const sources = sourcesDe(P, htmlPage, photoCss);
  for (const theme of ['nuit', 'jour']) for (const [largeur, cont] of SCENARIOS) {
    const mo = creerMoteur(sources, largeur, theme, cont); const ch = c.menu; const q = `menu ${theme} ${largeur}/${cont}`;
    if (mo.prop(ch, 'border-radius') !== '20px') fautes.push(q + ' : rayon ' + mo.prop(ch, 'border-radius'));
    if (!/mono/i.test(mo.prop(ch, 'font-family') || '')) fautes.push(q + ' : police non mono ' + mo.prop(ch, 'font-family'));
    if (mo.prop(ch, 'text-transform') !== 'uppercase') fautes.push(q + ' : pas en majuscules');
    if (mo.prop(ch, 'text-decoration') !== 'none') fautes.push(q + ' : souligné (' + mo.prop(ch, 'text-decoration') + ')');
    if (!/^1px solid/.test(mo.prop(ch, 'border') || '')) fautes.push(q + ' : pas de cadre fin');
  }
  return fautes;
}

console.log('Contraste de l’en-tête photo, quatre combinaisons thème x largeur, deux pages');
ok(/^[^]*\.nexus-retour-btn\{[^}]*color:var\(--retour-fg,#8A96A5\)/.test(CSS_NAV) && CSS_NAV.length > 200, 'feuille du bouton « Précédent » lue dans nexus-header-nav.js');
Object.keys(TAILLES).forEach(t => ok(fs.statSync(path.join(__dirname, 'assets/mise-en-route/mise-en-route-entete-' + t + '.webp')).size === TAILLES[t], 'photo ' + t + ' inchangée (taille épinglée, la borne de luminance reste valide)'));

// Mutants sur la feuille partagée : tués sur CHAQUE page. Un mutant est (page, feuille) -> [page, feuille].
// GRAND-ECRAN lot 1 : le mutant « spécificité perdue » est retiré : le texte suit désormais le thème à toute largeur (jetons de zone = jetons du thème), la spécificité de .nx-titre n'a plus d'effet sur la couleur ; les boutons restent sur la photo et gardés par les autres mutants.
const mutantsFeuille = [
  ['titre clair sur l’aplat du thème en large (Jour illisible)', (h, c) => [h, c.replace('@container (min-width:900px){', '@container (min-width:900px){\n  .nx-entete--photo > .nx-corps{--nx-ph-t:var(--nx-photo-texte);}')]],
  ['œil clair sur l’aplat du thème en large (Jour illisible)', (h, c) => [h, c.replace('@container (min-width:900px){', '@container (min-width:900px){\n  .nx-entete--photo > .nx-corps{--nx-ph-c:var(--nx-photo-texte);}')]],
  ['texte secondaire clair sous la photo en étroit remplacé par le thème', (h, c) => [h, c.replace('--nx-ph-m:var(--h-mid);', '--nx-ph-m:var(--nx-photo-texte-mid);').replace('--nx-ph-t:var(--h-texte);', '--nx-ph-t:var(--nx-photo-texte);')]],
  ['titre clair sous la bande en étroit (sur l’aplat du thème Jour)', (h, c) => [h, c.replace('--nx-ph-t:var(--h-texte);', '--nx-ph-t:var(--nx-photo-texte);')]],
  ['Précédent laissé au gris par défaut', (h, c) => [h, c.replace('.nexus-retour-btn{--retour-fg:var(--nx-photo-texte); --retour-rgb:var(--nx-photo-rgb); position:absolute;', '.nexus-retour-btn{position:absolute;')]],
  ['Menu en couleur du thème Jour', (h, c) => [h, c.replace('margin:0; color:var(--nx-photo-texte); background:color-mix', 'margin:0; color:var(--h-cyan); background:color-mix')]],
  ['jeton photo redéfini par le thème Jour', (h, c) => [h, c + '\n:root[data-theme="jour"]{--nx-photo-texte:#0F172A;}']],
  ['media query de fenêtre : retour au @media (≥ 900 px) au lieu de la largeur de l’en-tête', (h, c) => [h, c.replace('@container (min-width:900px){', '@media (min-width:900px){')]],
  ['seuil de conteneur à 0 : toujours le texte sur la photo', (h, c) => [h, c.replace('@container (min-width:900px){', '@container (min-width:0px){')]],
  ['seuil de conteneur trop haut : bande même dans un grand en-tête', (h, c) => [h, c.replace('@container (min-width:900px){', '@container (min-width:2000px){')]],
  ['fond de la photo en large suit le thème', (h, c) => [h, c.replace('background:var(--nx-photo-fond);}', 'background:var(--h-panneau);}')]],
];
PAGES.forEach(P => {
  const HTML0 = lire(P.f);
  console.log('Page : ' + P.nom);
  const f0 = ecarts(P, HTML0, PHOTO_CSS0);
  ok(f0.length === 0, P.nom + ' : aucun écart de contraste, textes et boutons lisibles aux 4 combinaisons' + (f0.length ? ' (' + f0.join(' ; ') + ')' : ''));
  ok(HTML0.indexOf('href="nexus-entete-photo.css') > HTML0.indexOf('href="nexus-entete.css') && HTML0.indexOf('href="nexus-entete.css') > 0, P.nom + ' : feuille photo chargée après nexus-entete.css');
  mutantsFeuille.forEach(([nom, mut]) => {
    const [h2, c2] = mut(HTML0, PHOTO_CSS0);
    ok(h2 !== HTML0 || c2 !== PHOTO_CSS0, P.nom + ' : ancre du mutant « ' + nom + ' » présente');
    ok(ecarts(P, h2, c2).length > 0, P.nom + ' : mutant tué : ' + nom);
  });
});
// Mutants propres à Paramètres Station (GRAND-ECRAN lot 1 : « résumé » et « valeurs du résumé » retirés, ils ne diffèrent plus du thème à aucune largeur)
// Mutants propres à Paramètres Station : les textes posés dans l'en-tête suivent les jetons de zone
{
  const P = PAGES[1], H = lire(P.f);
  [
    ['sous-titre resté sur le gris du thème', '.nx-entete--photo .subtitle{font-family:var(--mono); font-size:11px; color:var(--nx-ph-m);', '.nx-entete--photo .subtitle{font-family:var(--mono); font-size:11px; color:var(--text-dim);'],
  ].forEach(([nom, de, vers]) => { ok(H.includes(de), 'Paramètres Station : ancre du mutant « ' + nom + ' » présente'); ok(ecarts(P, H.replace(de, vers), PHOTO_CSS0).length > 0, 'Paramètres Station : mutant tué : ' + nom); });
}

console.log('Forme du bouton Menu');
const MUT_FORME = {
  'Mise en route': [
    ['accolade en trop avant .menu-btn', h => h.replace('\n}\n.menu-btn{', '\n}\n}\n.menu-btn{').replace('.header{position:relative;} /* bloc', '}\n.header{position:relative;} /* bloc')],
    ['soulignement', h => h.replace('padding:0 14px; text-decoration:none;', 'padding:0 14px;')],
    ['rayon', h => h.replace('border-radius:20px; padding:0 14px;', 'border-radius:0; padding:0 14px;')],
    ['police', h => h.replace('font-family:var(--t-mono); font-size:10.5px; font-weight:600; letter-spacing:.03em;', 'font-family:var(--t-sans); font-size:10.5px; font-weight:600; letter-spacing:.03em;')],
    ['majuscules', h => h.replace('letter-spacing:.03em; text-transform:uppercase; color:var(--t-cyan)', 'letter-spacing:.03em; color:var(--t-cyan)')],
  ],
  'Paramètres Station': [
    ['accolade en trop avant .menu-btn', h => h.replace('  .menu-btn{\n', '  }\n  .menu-btn{\n')],
    ['soulignement', h => h.replace('padding:7px 12px; text-decoration:none;', 'padding:7px 12px;')],
    ['rayon', h => h.replace('border-radius:20px; padding:7px 12px;', 'border-radius:0; padding:7px 12px;')],
    ['police', h => h.replace('font-family:var(--mono); font-size:10.5px; font-weight:600; letter-spacing:0.03em; text-transform:uppercase;\n    color:var(--cyan);', 'font-family:var(--sans); font-size:10.5px; font-weight:600; letter-spacing:0.03em; text-transform:uppercase;\n    color:var(--cyan);')],
    ['majuscules', h => h.replace('letter-spacing:0.03em; text-transform:uppercase;\n    color:var(--cyan);', 'letter-spacing:0.03em;\n    color:var(--cyan);')],
  ],
};
PAGES.forEach(P => {
  const HTML0 = lire(P.f);
  const fF = ecartsForme(P, HTML0, PHOTO_CSS0); ok(fF.length === 0, P.nom + ' : Menu : rayon 20 px, police mono, majuscules, aucun soulignement, cadre fin, aux 4 combinaisons' + (fF.length ? ' (' + fF.join(' ; ') + ')' : ''));
  ok(equilibre(HTML0), P.nom + ' : feuille de la page équilibrée');
  MUT_FORME[P.nom].forEach(([nom, mut]) => { const m = mut(HTML0); ok(m !== HTML0, P.nom + ' : ancre du mutant « forme du Menu perdue : ' + nom + ' » présente'); ok(ecartsForme(P, m, PHOTO_CSS0).length > 0, P.nom + ' : mutant tué : forme du Menu perdue : ' + nom); });
  // la feuille partagée ne touche jamais à la forme
  ok(!/\.menu-btn\{[^}]*(border-radius|text-decoration|font-family|text-transform|padding)/.test(PHOTO_CSS0), 'la feuille partagée ne force jamais la forme du Menu (seulement ses couleurs et sa position)');
});

console.log('Un seul « Précédent »');
PAGES.forEach(P => {
  const HTML0 = lire(P.f);
  ok(!/class="retour"|id="merRetour"|‹ Précédent<\/a>/.test(HTML0), P.nom + ' : aucun lien texte « Précédent » dans la page : le bouton est celui de l’en-tête partagé');
  ok(/nexus-header-nav\.js/.test(HTML0) && /<header class="header nx-entete/.test(HTML0), P.nom + ' : le bouton « Précédent » de l’en-tête (nexus-header-nav.js) s’applique à cet en-tête');
  const doublon = HTML0.replace('  <header class="header nx-entete', '  <a class="retour" href="NEXUS-Parametres-Station-v1.html" id="merRetour">‹ Précédent</a>\n  <header class="header nx-entete');
  ok(/class="retour"|id="merRetour"/.test(doublon), P.nom + ' : mutant tué : lien texte restauré');
});

console.log('\n' + n + ' vérifications');
