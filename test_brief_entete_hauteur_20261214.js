// Réserve de hauteur de l'en-tête du Brief (Guardian 7700513864) : aucune largeur de 320 à 1600 px sans min-height sur #nexus-header.
'use strict';
const fs = require('fs'), path = require('path');
const lire = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }

// Évaluation minimale de la cascade : règles dont le sélecteur cible #nexus-header, avec leur contexte @media (min/max-width), spécificité puis ordre.
function regles(css, ordre0) {
  const out = []; let i = 0, ordre = ordre0; const pile = [];
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  while (i < css.length) {
    const o = css.indexOf('{', i); if (o < 0) break;
    const tete = css.slice(i, o).trim();
    if (tete.startsWith('@media')) { pile.push(tete); i = o + 1; continue; }
    if (tete.startsWith('@')) { let d = 1, j = o + 1; while (d && j < css.length) { if (css[j] === '{') d++; else if (css[j] === '}') d--; j++; } i = j; continue; }
    const f = css.indexOf('}', o); const corps = css.slice(o + 1, f); i = f + 1; const contexte = pile.slice();
    while (css.slice(i).match(/^\s*\}/)) { const m = css.slice(i).match(/^\s*\}/)[0].length; i += m; pile.pop(); }
    tete.split(',').map((x) => x.trim()).filter((x) => /#nexus-header/.test(x)).forEach((sel) => {
      const m = /(?:^|[;\s])min-height\s*:\s*(\d+)px/.exec(corps.replace(/^/, ' ')); if (!m) return;
      const spec = [(sel.match(/#[\w-]+/g) || []).length, (sel.match(/\.[\w-]+|\[[^\]]+\]|:(?!:)[\w-]+/g) || []).length, (sel.match(/(^|[\s>+~])[a-z][\w-]*/gi) || []).length];
      out.push({ sel, h: Number(m[1]), media: contexte, spec, ordre: ordre++ });
    });
  }
  return out;
}
function actives(r, w) { return r.media.every((q) => { const mx = /max-width:(\d+)px/.exec(q), mn = /min-width:(\d+)px/.exec(q); return (!mx || w <= Number(mx[1])) && (!mn || w >= Number(mn[1])); }); }
function hauteur(rules, w) {
  const c = rules.filter((r) => actives(r, w)).sort((a, b) => a.spec[0] - b.spec[0] || a.spec[1] - b.spec[1] || a.spec[2] - b.spec[2] || a.ordre - b.ordre);
  return c.length ? c[c.length - 1].h : 0;
}
function toutes(src) {
  const page = src.brief, style = (page.match(/<style>([\s\S]*?)<\/style>/g) || []).map((x) => x.replace(/<\/?style>/g, ''));
  // ordre du document : la feuille liée (nexus-brief-zones.css) est dans le head avant le dernier bloc <style> de la page
  return regles(src.zones, 0).concat(regles(style.join('\n'), 1000));
}
const SRC = { brief: lire('NEXUS-Brief-v1.html'), zones: lire('nexus-brief-zones.css') };
function verifier(s) {
  const R = toutes(s), res = [];
  const trous = []; for (let w = 320; w <= 1600; w++) if (!(hauteur(R, w) > 0)) trous.push(w);
  res.push(['aucune largeur de 320 à 1600 px sans min-height sur #nexus-header' + (trous.length ? ' (trous : ' + trous.slice(0, 5).join(', ') + '…)' : ''), trous.length === 0]);
  res.push(['1280 px : 258 px (hauteur finale relevée en Production)', hauteur(R, 1280) === 258]);
  res.push(['641 à 1600 px : 258 px, sans marche', [641, 768, 900, 1024, 1600].every((w) => hauteur(R, w) === 258)]);
  res.push(['640 px : 280 px (hauteur finale relevée en Production)', hauteur(R, 640) === 280 && hauteur(R, 481) === 280]);
  res.push(['375 px : réserve estimée plus haute (320 px), à confirmer à la remesure', hauteur(R, 375) === 320 && hauteur(R, 320) === 320 && hauteur(R, 480) === 320]);
  res.push(['la réserve ne baisse jamais quand la largeur diminue (pas de marche descendante)', (() => { let prec = 0; for (let w = 1600; w >= 320; w--) { const h = hauteur(R, w); if (h < prec) return false; prec = h; } return true; })()]);
  res.push(['la feuille est versionnée sur la page (?v= présent ; la valeur est réécrite par le build)', /nexus-brief-zones\.css\?v=[^"]+/.test(s.brief)]);
  return res;
}
console.log('En-tête du Brief : réserve de hauteur (14/12/2026)');
verifier(SRC).forEach(([m, c]) => ok(c, m));
const MUT = [
  ['retour à min-height:0 sous 640 px', (s) => ({ ...s, zones: s.zones.replace('min-height:280px;}', 'min-height:0;}') })],
  ['réserve de 236 px à 1280 px', (s) => ({ ...s, zones: s.zones.replace('min-height:258px; margin', 'min-height:236px; margin') })],
  ['trou entre 481 et 640 px', (s) => ({ ...s, zones: s.zones.replace('@media (max-width:640px){\n  #nexus-header.nx-entete.nx-entete--direction{padding:20px 18px 16px; min-height:280px;}', '@media (max-width:480px){\n  #nexus-header.nx-entete.nx-entete--direction{padding:20px 18px 16px; min-height:0;}') })],
  ['palier de 480 px supprimé', (s) => ({ ...s, zones: s.zones.replace('@media (max-width:480px){#nexus-header.nx-entete.nx-entete--direction{min-height:320px;}}', '') })],
  ['feuille non versionnée', (s) => ({ ...s, brief: s.brief.replace('nexus-brief-zones.css?v=20261214-1400', 'nexus-brief-zones.css') })],
];
for (const [nom, f] of MUT) { const s2 = f(SRC); if (JSON.stringify(s2) === JSON.stringify(SRC)) throw new Error('mutant sans effet : ' + nom); ok(verifier(s2).some(([, c]) => !c), 'mutant « ' + nom + ' » : détecté'); }
console.log(n + ' épreuves');
