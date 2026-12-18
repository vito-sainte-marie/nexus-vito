'use strict';
// MULTISITE-C1, en-tête photo de « Mise en route » : lisibilité du texte et des boutons dans la zone où ils sont réellement posés,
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

const HTML0 = lire('NEXUS-Mise-En-Route-v1.html'), ENTETE_CSS = lire('nexus-entete.css'), NAV_JS = lire('nexus-header-nav.js');
const style = h => h.slice(h.indexOf('<style>') + 7, h.indexOf('</style>'));

// ── mini moteur de cascade ─────────────────────────────────────────────────────────────────────
const sansComm = s => s.replace(/\/\*[\s\S]*?\*\//g, '');
function parser(css, ordre0) {
  const regles = []; css = sansComm(css); let i = 0, ordre = ordre0, pile = [];
  const lireJusqua = (c) => { let j = i; while (j < css.length && css[j] !== c) j++; const t = css.slice(i, j); i = j + 1; return t; };
  while (i < css.length) {
    const sel = lireJusqua('{').trim(); if (!sel && i >= css.length) break;
    if (/^@media/.test(sel)) { const m = sel.match(/max-width:\s*(\d+)px/); const min = sel.match(/min-width:\s*(\d+)px/); pile.push({ max: m ? +m[1] : null, min: min ? +min[1] : null, autre: !m && !min }); continue; }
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
const mediaOk = (media, largeur) => media.every(m => !m.autre && (m.max == null || largeur <= m.max) && (m.min == null || largeur >= m.min));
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
function creerMoteur(sources, largeur, theme) {
  const regles = sources.flatMap(s => parser(s.css, s.ordre0));
  const pris = regles.filter(r => mediaOk(r.media, largeur));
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
const HTML_ELEMENTS = {
  html: { tag: 'html', classes: [] }, body: { tag: 'body', classes: [] },
  header: { tag: 'header', classes: ['header', 'nx-entete', 'nx-entete--grand', 'mer-entete'] }, corps: { tag: 'div', classes: ['nx-corps'] },
};
const CHAINES = {
  titre: [HTML_ELEMENTS.html, HTML_ELEMENTS.body, { tag: 'div', classes: ['app'] }, HTML_ELEMENTS.header, HTML_ELEMENTS.corps, { tag: 'h1', classes: ['nx-titre'] }],
  oeil: [HTML_ELEMENTS.html, HTML_ELEMENTS.body, { tag: 'div', classes: ['app'] }, HTML_ELEMENTS.header, HTML_ELEMENTS.corps, { tag: 'p', classes: ['nx-surtitre'] }],
  site: [HTML_ELEMENTS.html, HTML_ELEMENTS.body, { tag: 'div', classes: ['app'] }, HTML_ELEMENTS.header, HTML_ELEMENTS.corps, { tag: 'p', classes: ['mer-station'] }],
  menu: [HTML_ELEMENTS.html, HTML_ELEMENTS.body, { tag: 'div', classes: ['app'] }, HTML_ELEMENTS.header, { tag: 'a', classes: ['menu-btn'] }],
  precedent: [HTML_ELEMENTS.html, HTML_ELEMENTS.body, { tag: 'div', classes: ['app'] }, HTML_ELEMENTS.header, { tag: 'button', classes: ['nexus-retour-btn'] }],
};
const ENTETE_TXT = ['titre', 'oeil', 'site'];

// Pour chaque élément : couleur résolue, fond résolu, rapport de contraste. Retourne la liste des écarts.
function ecarts(htmlPage) {
  const fautes = [];
  const sources = [{ css: style(htmlPage), ordre0: 0 }, { css: ENTETE_CSS, ordre0: 100000 }, { css: CSS_NAV, ordre0: 50000 }];
  for (const theme of ['nuit', 'jour']) for (const largeur of [375, 1280]) {
    const mo = creerMoteur(sources, largeur, theme);
    const headerChaine = CHAINES.titre.slice(0, 4);
    const fondEntete = mo.prop(headerChaine, 'background');
    const etroit = largeur <= 899;
    for (const nom of Object.keys(CHAINES)) {
      const couleur = mo.prop(CHAINES[nom], 'color'); if (couleur == null) { fautes.push(`${nom} ${theme} ${largeur} : couleur non résolue`); continue; }
      let rgb; try { rgb = hex(couleur); } catch (e) { fautes.push(`${nom} ${theme} ${largeur} : ${e.message}`); continue; }
      // zone réelle : en étroit, titre, œil et site sont sous la photo (aplat du thème) ; boutons et tout le reste, sur la photo
      const sousPhoto = etroit && ENTETE_TXT.includes(nom);
      let fond;
      if (sousPhoto) { try { fond = lum(hex(fondEntete)); } catch (e) { fautes.push(`${nom} ${theme} ${largeur} : fond ${fondEntete}`); continue; } }
      else fond = PHOTO_LUM_MAX;
      const r = ratio(lum(rgb), fond);
      if (r < SEUIL) fautes.push(`${nom} ${theme} ${largeur} : ${couleur} sur ${sousPhoto ? 'aplat ' + fondEntete : 'photo'} = ${r.toFixed(2)}`);
      if (!sousPhoto && (lum(rgb) < 0.5)) fautes.push(`${nom} ${theme} ${largeur} : texte sombre sur la photo`);
    }
    if (!etroit) { const bg = mo.prop(headerChaine, 'background'); if (!/^#0d202e$/i.test((bg || '').trim())) fautes.push(`fond de l'en-tête large ${theme} : ${bg}`); }
  }
  return fautes;
}

console.log('Contraste de l’en-tête photo, quatre combinaisons thème x largeur');
ok(/^[^]*\.nexus-retour-btn\{[^}]*color:var\(--retour-fg,#8A96A5\)/.test(CSS_NAV) && CSS_NAV.length > 200, 'feuille du bouton « Précédent » lue dans nexus-header-nav.js');
const f0 = ecarts(HTML0);
ok(f0.length === 0, 'aucun écart de contraste : titre, œil, site, « Précédent » et Menu lisibles aux 4 combinaisons' + (f0.length ? ' (' + f0.join(' ; ') + ')' : ''));
// bornes sur le fond photo : fichiers épinglés
Object.keys(TAILLES).forEach(t => ok(fs.statSync(path.join(__dirname, 'assets/mise-en-route/mise-en-route-entete-' + t + '.webp')).size === TAILLES[t], 'photo ' + t + ' inchangée (taille épinglée, la borne de luminance reste valide)'));

// Mutants : chacun doit produire au moins un écart.
const mutants = [
  ['couleur de titre du thème Jour sur la photo', (h) => h.replace('.nx-entete.mer-entete .nx-surtitre, .nx-entete.mer-entete .nx-titre{color:var(--mer-photo-texte);}', '.nx-entete.mer-entete .nx-surtitre, .nx-entete.mer-entete .nx-titre{color:var(--h-texte);}')],
  ['spécificité perdue : nexus-entete.css reprend le titre', (h) => h.replace('.nx-entete.mer-entete .nx-surtitre, .nx-entete.mer-entete .nx-titre{color:var(--mer-photo-texte);}', '.mer-entete .nx-surtitre, .mer-entete .nx-titre{color:var(--mer-photo-texte);}')],
  ['site : texte clair sous la photo en étroit', (h) => h.replace('.nx-entete.mer-entete .mer-station{color:var(--h-mid);}', '.nx-entete.mer-entete .mer-station{color:var(--mer-photo-texte-mid);}')],
  ['titre sombre sous la photo remplacé par le clair', (h) => h.replace('.nx-entete.mer-entete .nx-titre{color:var(--h-texte);}\n  .nx-entete.mer-entete .mer-station', '.nx-entete.mer-entete .nx-titre{color:var(--mer-photo-texte);}\n  .nx-entete.mer-entete .mer-station')],
  ['Précédent laissé au gris par défaut', (h) => h.replace('.nx-entete.mer-entete .nexus-retour-btn{--retour-fg:var(--mer-photo-texte); --retour-rgb:var(--mer-photo-rgb);}', '')],
  ['Menu en couleur du thème Jour', (h) => h.replace('margin:0; color:var(--mer-photo-texte); background:color-mix', 'margin:0; color:var(--t-cyan); background:color-mix')],
  ['jeton photo redéfini par le thème Jour', (h) => h.replace(':root[data-theme="jour"]{', ':root[data-theme="jour"]{\n  --mer-photo-texte:#0F172A;')],
  ['fond de l’en-tête large suit le thème', (h) => h.replace('.nx-entete.mer-entete{background:var(--mer-photo-fond);}', '.nx-entete.mer-entete{background:var(--h-panneau);}')],
];
mutants.forEach(([nom, mut]) => { const m = mut(HTML0); ok(m !== HTML0, 'ancre du mutant « ' + nom + ' » présente'); ok(ecarts(m).length > 0, 'mutant tué : ' + nom); });

// ── Forme du bouton Menu (recette Guardian 7846635630) : seules les couleurs sont forcées sur la photo, jamais la forme ──────────────
// Cause de la régression : une accolade en trop après le bloc @media fermait la feuille trop tôt et invalidait la règle .menu-btn suivante.
// Épreuve 1 : la feuille de la page est équilibrée (jamais de profondeur négative). Épreuve 2 : pour chaque thème et chaque largeur, la cascade
// résolue donne au Menu son rayon, sa police mono, ses majuscules et aucun soulignement.
function equilibre(htmlPage) { let d = 0; for (const c of sansComm(style(htmlPage))) { if (c === '{') d++; if (c === '}') { d--; if (d < 0) return false; } } return d === 0; }
function ecartsForme(htmlPage) {
  const fautes = []; if (!equilibre(htmlPage)) fautes.push('feuille de la page déséquilibrée (accolade en trop ou manquante)');
  const sources = [{ css: style(htmlPage), ordre0: 0 }, { css: ENTETE_CSS, ordre0: 100000 }];
  for (const theme of ['nuit', 'jour']) for (const largeur of [375, 1280]) {
    const mo = creerMoteur(sources, largeur, theme); const ch = CHAINES.menu; const q = `menu ${theme} ${largeur}`;
    if (mo.prop(ch, 'border-radius') !== '20px') fautes.push(q + ' : rayon ' + mo.prop(ch, 'border-radius'));
    if (!/mono/i.test(mo.prop(ch, 'font-family') || '')) fautes.push(q + ' : police non mono ' + mo.prop(ch, 'font-family'));
    if (mo.prop(ch, 'text-transform') !== 'uppercase') fautes.push(q + ' : pas en majuscules');
    if (mo.prop(ch, 'text-decoration') !== 'none') fautes.push(q + ' : souligné (' + mo.prop(ch, 'text-decoration') + ')');
    if (!/^1px solid/.test(mo.prop(ch, 'border') || '')) fautes.push(q + ' : pas de cadre fin');
  }
  return fautes;
}
console.log('Forme du bouton Menu');
const fF = ecartsForme(HTML0); ok(fF.length === 0, 'Menu : rayon 20 px, police mono, majuscules, aucun soulignement, cadre fin, aux 4 combinaisons' + (fF.length ? ' (' + fF.join(' ; ') + ')' : ''));
ok(equilibre(HTML0), 'feuille de la page équilibrée');
[
  ['forme du Menu perdue : accolade en trop avant .menu-btn', h => h.replace('\n}\n.menu-btn{', '\n}\n}\n.menu-btn{')],
  ['forme du Menu perdue : soulignement', h => h.replace('padding:0 14px; text-decoration:none;', 'padding:0 14px;')],
  ['forme du Menu perdue : rayon', h => h.replace('border-radius:20px; padding:0 14px;', 'border-radius:0; padding:0 14px;')],
  ['forme du Menu perdue : police', h => h.replace('font-family:var(--t-mono); font-size:10.5px; font-weight:600; letter-spacing:.03em;', 'font-family:var(--t-sans); font-size:10.5px; font-weight:600; letter-spacing:.03em;')],
  ['forme du Menu perdue : majuscules', h => h.replace('letter-spacing:.03em; text-transform:uppercase; color:var(--t-cyan)', 'letter-spacing:.03em; color:var(--t-cyan)')],
].forEach(([nom, mut]) => { const m = mut(HTML0); ok(m !== HTML0, 'ancre du mutant « ' + nom + ' » présente'); ok(ecartsForme(m).length > 0, 'mutant tué : ' + nom); });

console.log('Un seul « Précédent »');
ok(!/class="retour"|id="merRetour"|‹ Précédent<\/a>/.test(HTML0), 'aucun lien texte « Précédent » dans la page : le bouton est celui de l’en-tête partagé');
ok(/nexus-header-nav\.js/.test(HTML0) && /class="header nx-entete/.test(HTML0), 'le bouton « Précédent » de l’en-tête (nexus-header-nav.js) s’applique à cet en-tête');
const doublon = HTML0.replace('  <header class="header nx-entete', '  <a class="retour" href="NEXUS-Parametres-Station-v1.html" id="merRetour">‹ Précédent</a>\n  <header class="header nx-entete');
ok(/class="retour"|id="merRetour"/.test(doublon), 'mutant tué : lien texte restauré');

console.log('\n' + n + ' vérifications');
