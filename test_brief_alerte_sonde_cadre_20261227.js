'use strict';
// BRIEF-ALERTE-SONDE-CADRE (Guardian 8136239485) : l'alerte « sonde à vérifier » du Brief se place dans la colonne de l'en-tête (mêmes marges latérales, toute largeur),
// sans style en ligne, avec les jetons --amber existants, « Vu » à 44 px au moins, sans tiret cadratin. Aucun changement de lecture, de « Vu » ni de l'en-tête.
// Partie 1 (toujours) : lecture statique de la page, règle 12.10 avec mutants.
// Partie 2 (si Google Chrome est installé, sinon SAUTÉE et dite telle) : mesure par le DOM réel, feuilles réelles et gabarit réel de la page, à 320, 390, 1 280 et 2 560 px :
//   bords gauche et droit de .sonde-alerte égaux à ceux de l'en-tête (1 px près), aucun débordement horizontal, « Vu » d'au moins 44 px. Les largeurs sous 500 px passent par un cadre (iframe).
// Ce que ce test NE prouve PAS : le rendu avec le vrai contenu de l'en-tête (seul son cadre #nexus-header.nx-entete est reproduit), ni le comportement de « Vu » (inchangé, non testé ici).
const fs = require('fs'), path = require('path'), cp = require('child_process');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const PAGE = lire('NEXUS-Brief-v1.html');
let n = 0, echecs = 0;
const ok = (c, m) => { if (c) { n++; console.log('  ok  ' + m); } else { echecs++; console.error('  ECHEC ' + m); } };
const FONC = h => { const i = h.indexOf('function renderSondeAlertes()'); return i < 0 ? '' : h.slice(i, h.indexOf('async function marquerSondeAlerteVue', i)); };
const regle = (h, sel) => { const m = new RegExp('(?:^|\\n)\\s*' + sel.replace(/[.#]/g, '\\$&') + '\\{([^}]*)\\}').exec(h); return m ? m[1] : null; };
const marges = decl => { const m = /margin:\s*([^;]+);?/.exec(decl || ''); if (!m) return null; const p = m[1].trim().split(/\s+/); return p.length === 3 ? { g: p[1], d: p[1] } : p.length === 4 ? { g: p[3], d: p[1] } : p.length === 2 ? { g: p[1], d: p[1] } : null; };

function statique(h) {
  const f = [], code = FONC(h);
  if (!code) return ['fonction absente'];
  if (/style="/.test(code)) f.push('style en ligne dans le gabarit');
  if (/[—–]/.test(code)) f.push('tiret cadratin ou demi-cadratin dans le gabarit');
  let html;
  try { html = new Function('SONDE_ALERTES', code + ';return renderSondeAlertes();')([{ id: 'a1', carburant: 'go', nb_receptions: 3, fenetre: 5 }]); } catch (e) { return f.concat('rendu impossible : ' + e.message); }
  const texte = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  if (!texte.includes('GO : écart répété à la réception (3 sur 5). Sonde à faire vérifier.')) f.push('phrase attendue absente : ' + texte.trim());
  if (!/<a class="sonde-alerte-lien" href="NEXUS-Carburant-Reception-v1\.html">Voir les réceptions<\/a>/.test(html)) f.push('lien vers les réceptions');
  if (!/<button type="button" class="sonde-alerte-vu" data-alerte-id="a1">Vu<\/button>/.test(html)) f.push('bouton Vu');
  if (!/^<div class="sonde-alerte" data-alerte-id="a1">/.test(html)) f.push('conteneur .sonde-alerte');
  const a = regle(h, '.sonde-alerte'), hd = regle(h, '#nexus-header.nx-entete');
  if (!a) f.push('règle .sonde-alerte absente');
  else {
    const ma = marges(a), mh = marges(hd);
    if (!ma || !mh || ma.g !== mh.g || ma.d !== mh.d || ma.g === '0') f.push('marges latérales de l\'alerte différentes de celles de l\'en-tête : ' + JSON.stringify(ma) + ' contre ' + JSON.stringify(mh));
    if (!/box-sizing:\s*border-box/.test(a)) f.push('box-sizing de l\'alerte');
    if (!/flex-wrap:\s*wrap/.test(a)) f.push('retour à la ligne de l\'alerte');
    if (/#[0-9a-fA-F]{3,8}\b|rgb\(/.test(a) || !/var\(--amber-rgb\)/.test(a) || !/var\(--amber-dim\)/.test(a)) f.push('jetons --amber de l\'alerte');
  }
  const v = regle(h, '.sonde-alerte-vu');
  if (!v) f.push('règle .sonde-alerte-vu absente');
  else {
    const mh = /min-height:\s*(\d+)px/.exec(v), mw = /min-width:\s*(\d+)px/.exec(v);
    if (!mh || +mh[1] < 44 || !mw || +mw[1] < 44) f.push('cible de « Vu » sous 44 px');
    if (!/var\(--amber\)/.test(v) || /#[0-9a-fA-F]{3,8}\b/.test(v)) f.push('jetons --amber de « Vu »');
  }
  const t = regle(h, '.sonde-alerte-texte');
  if (!t || /min-width:\s*(\d+)px/.test(t) && !/min\(/.test(t)) f.push('texte : largeur minimale fixe');
  // L'alerte reste dans la colonne : injectée telle quelle dans #briefRoot, jamais dans un conteneur qui change les marges.
  if (!/root\.innerHTML = `\$\{renderAlerteConnexion\(\)\}\$\{renderSondeAlertes\(\)\}\$\{renderZ2\(BRIEF\)\}/.test(h)) f.push('alerte hors de la colonne (injection)');
  return f;
}

// ---- Partie 2 : mesure DOM
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
function mesurer(h, largeurs) {
  const D = __dirname, tete = h.slice(0, h.indexOf('</head>')).replace(/<script[\s\S]*?<\/script>/g, '');
  const html = new Function('SONDE_ALERTES', FONC(h) + ';return renderSondeAlertes();')([{ id: 'a1', carburant: 'go', nb_receptions: 3, fenetre: 5 }, { id: 'a2', carburant: 'sp95', nb_receptions: 4, fenetre: 6 }]);
  const scr = `<script>function r(e){const b=e.getBoundingClientRect();return {g:b.left,d:b.right,h:b.height,w:b.width}}
addEventListener('load',()=>{const h=document.getElementById('nexus-header');const al=[...document.querySelectorAll('.sonde-alerte')];const vu=[...document.querySelectorAll('.sonde-alerte-vu')];
const s='RES'+JSON.stringify({doc:document.documentElement.scrollWidth,W:innerWidth,header:r(h),alertes:al.map(r),vu:vu.map(r),fils:al.map(e=>e.scrollWidth-e.clientWidth)});if(parent!==window)parent.postMessage(s,'*');else document.title=s;});</script>`;
  const page = tete + '</head><body><div class="phone"><div class="header nx-entete nx-entete--direction" id="nexus-header"><div class="nx-titre">Brief</div></div><div id="briefRoot" class="nsk-sec" data-state="ready">' + html + '<div style="height:40px"></div></div></div>' + scr + '</body></html>';
  const f2 = path.join(D, '_banc_sonde_test.html'), f3 = path.join(D, '_banc_cadre_test.html'), out = [];
  try {
    fs.writeFileSync(f2, page);
    for (const w of largeurs) {
      fs.writeFileSync(f3, '<!doctype html><body style="margin:0"><iframe src="_banc_sonde_test.html" style="border:0;width:' + w + 'px;height:800px"></iframe><script>addEventListener("message",e=>{document.title=e.data;});</script>');
      const r = cp.spawnSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-sandbox', '--allow-file-access-from-files', '--window-size=' + Math.max(w, 500) + ',900', '--virtual-time-budget=3000', '--dump-dom', 'file://' + f3], { encoding: 'utf8', timeout: 60000 });
      const m = /<title>RES(\{.*?\})<\/title>/s.exec(r.stdout || '');
      out.push(m ? Object.assign({ w }, JSON.parse(m[1].replace(/&quot;/g, '"'))) : { w, erreur: true });
    }
  } finally { for (const f of [f2, f3]) try { fs.unlinkSync(f); } catch (e) { /* absent */ } }
  return out;
}
function verdict(mes) {
  const f = [];
  for (const o of mes) {
    if (o.erreur) { f.push(o.w + ' : mesure impossible'); continue; }
    if (o.doc > o.W) f.push(o.w + ' : débordement horizontal ' + o.doc + ' > ' + o.W);
    for (const a of o.alertes) {
      if (Math.abs(a.g - o.header.g) > 1 || Math.abs(a.d - o.header.d) > 1) f.push(o.w + ' : bords ' + a.g + '/' + a.d + ' contre en-tête ' + o.header.g + '/' + o.header.d);
      if (a.d > o.W + 0.5 || a.g < -0.5) f.push(o.w + ' : alerte hors de l\'écran');
    }
    for (const v of o.vu) if (v.h < 44 || v.w < 44) f.push(o.w + ' : cible « Vu » ' + v.w + 'x' + v.h);
    if (o.fils.some(x => x > 1)) f.push(o.w + ' : contenu de l\'alerte plus large que son cadre');
  }
  return f;
}

const rep = (s, a, b) => { if (s.split(a).length < 2) throw new Error('ancre absente : ' + a.slice(0, 60)); return s.split(a).join(b); };
const base = statique(PAGE);
ok(base.length === 0, 'la page réelle passe la lecture statique' + (base.length ? ' : ' + base.join(' ; ') : ''));
const MUT = {
  'marge supprimée': h => rep(h, 'box-sizing:border-box; margin:0 12px 10px;', 'box-sizing:border-box; margin:0 0 10px;'),
  'marge d\'un autre gabarit (20 px)': h => rep(h, 'box-sizing:border-box; margin:0 12px 10px;', 'box-sizing:border-box; margin:0 20px 10px;'),
  'style en ligne réintroduit': h => rep(h, '<div class="sonde-alerte" data-alerte-id="${a.id}">', '<div class="sonde-alerte" data-alerte-id="${a.id}" style="margin-bottom:10px;">'),
  'tiret cadratin réintroduit': h => rep(h, 'fenetre}). Sonde à faire vérifier.', 'fenetre}) — sonde à faire vérifier.'),
  'cible sous 44 px': h => rep(h, '.sonde-alerte-vu{min-height:44px; min-width:44px;', '.sonde-alerte-vu{min-height:30px; min-width:44px;'),
  'cible étroite sous 44 px': h => rep(h, '.sonde-alerte-vu{min-height:44px; min-width:44px;', '.sonde-alerte-vu{min-height:44px; min-width:30px;'),
  'alerte hors de la colonne': h => rep(h, '${renderAlerteConnexion()}${renderSondeAlertes()}${renderZ2(BRIEF)}', '${renderAlerteConnexion()}<div class="brief-flux">${renderSondeAlertes()}</div>${renderZ2(BRIEF)}'),
  'couleur en dur': h => rep(h, 'border:1px solid rgba(var(--amber-rgb),0.3); border-radius:10px; background:var(--amber-dim);}', 'border:1px solid #F5A623; border-radius:10px; background:#3A2E14;}'),
  'largeur minimale fixe du texte': h => rep(h, 'min-width:min(220px,100%)', 'min-width:360px'),
  'bouton Vu retiré': h => rep(h, '>Vu</button>', '></button>'),
};
for (const [nom, mu] of Object.entries(MUT)) { let r; try { r = statique(mu(PAGE)); } catch (e) { r = ['exception : ' + e.message]; } ok(r.length > 0 && !r.some(x => x.startsWith('exception')), 'mutant tué (lecture) : ' + nom); }

if (fs.existsSync(CHROME)) {
  const mes = mesurer(PAGE, [320, 390, 1280, 2560]);
  for (const o of mes) console.log('  mesure ' + o.w + ' px : en-tête ' + (o.header && o.header.g) + '/' + (o.header && o.header.d) + ', alertes ' + (o.alertes || []).map(a => a.g + '/' + a.d).join(' ') + ', Vu ' + (o.vu || []).map(v => v.w + 'x' + v.h).join(' ') + ', doc ' + o.doc);
  const v = verdict(mes);
  ok(v.length === 0, 'mesure DOM réelle à 320, 390, 1 280 et 2 560 px' + (v.length ? ' : ' + v.join(' ; ') : ''));
  const AVANT = { 'marge supprimée': MUT['marge supprimée'], 'marge de 20 px': MUT['marge d\'un autre gabarit (20 px)'], 'cible sous 44 px': MUT['cible sous 44 px'] };
  for (const [nom, mu] of Object.entries(AVANT)) ok(verdict(mesurer(mu(PAGE), [390, 1280])).length > 0, 'mutant tué (mesure DOM) : ' + nom);
} else console.log('  SAUTÉ  mesure DOM : Google Chrome absent (partie 2)');
console.log('\n' + n + ' vérifications, ' + echecs + ' échec(s).');
process.exit(echecs ? 1 : 0);
