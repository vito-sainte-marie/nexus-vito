// Banc de fumée — contrôles STATIQUES sur l'arbre construit (aucun navigateur).
// Ils encodent les leçons des incidents #410 (document.write sous defer) et #448 (configuration
// absente après defer). Chaque fonction lit un dossier construit et renvoie une liste d'écarts
// { page, code, detail } ; liste vide = conforme. Les tests rejouent les deux incidents.
'use strict';
const fs = require('fs'), path = require('path');

function pages(dir) {
  return fs.readdirSync(dir).filter(f => f.endsWith('.html')).sort();
}

function scripts(html) {
  const out = [];
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) {
    const a = m[1];
    const src = (/\bsrc\s*=\s*["']([^"']+)["']/i.exec(a) || [])[1] || null;
    out.push({
      src: src ? src.split('?')[0] : null,
      local: !!src && !/^(https?:)?\/\//i.test(src),
      defer: /\bdefer\b/i.test(a), async: /\basync\b/i.test(a), module: /type\s*=\s*["']module["']/i.test(a),
      json: /type\s*=\s*["']application\/(ld\+)?json["']/i.test(a),
      inline: !src, texte: m[2], pos: m.index,
    });
  }
  return out;
}

// #448 — le script d'authentification lit la configuration à son exécution : elle doit être
// présente, chargée avant lui, et jamais plus tardive que lui (un `defer` s'exécute après tout
// script synchrone, même placé plus haut).
function configAvantAuth(dir) {
  const ecarts = [];
  for (const p of pages(dir)) {
    const s = scripts(fs.readFileSync(path.join(dir, p), 'utf8'));
    const iAuth = s.findIndex(x => x.src === 'nexus-auth.js');
    if (iAuth < 0) continue;
    const iCfg = s.findIndex(x => x.src === 'nexus-config.js');
    if (iCfg < 0) { ecarts.push({ page: p, code: 'CONFIG_ABSENTE', detail: 'nexus-auth.js sans nexus-config.js' }); continue; }
    if (iCfg > iAuth) ecarts.push({ page: p, code: 'CONFIG_APRES_AUTH', detail: 'nexus-config.js est placé après nexus-auth.js' });
    const cfg = s[iCfg], auth = s[iAuth];
    if (cfg.async) ecarts.push({ page: p, code: 'CONFIG_ASYNC', detail: 'nexus-config.js en async : ordre non garanti' });
    if (cfg.defer && !auth.defer) ecarts.push({ page: p, code: 'CONFIG_DEFER_AUTH_SYNC', detail: 'config en defer, auth synchrone : la config arrive après' });
  }
  return ecarts;
}

// #410 — un script en `defer`, `async` ou `module` qui appelle document.write est ignoré par le
// navigateur : ses dépendances ne se chargent jamais. Contrôle sur le fichier lui-même.
function documentWriteSousDefer(dir) {
  const ecarts = [];
  for (const p of pages(dir)) {
    for (const x of scripts(fs.readFileSync(path.join(dir, p), 'utf8'))) {
      if (!(x.defer || x.async || x.module) || x.json) continue;
      let corps = x.texte;
      if (x.src && x.local) { const f = path.join(dir, x.src); corps = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''; }
      if (/\bdocument\s*\.\s*write(ln)?\s*\(/.test(corps)) ecarts.push({ page: p, code: 'DOCUMENT_WRITE_SOUS_DEFER', detail: (x.src || 'script en ligne') + ' (defer/async/module) appelle document.write' });
    }
  }
  return ecarts;
}

// Les scripts locaux déclarés dans une page doivent exister dans l'arbre construit.
function scriptsPresents(dir) {
  const ecarts = [];
  for (const p of pages(dir)) for (const x of scripts(fs.readFileSync(path.join(dir, p), 'utf8')))
    if (x.local && !fs.existsSync(path.join(dir, x.src))) ecarts.push({ page: p, code: 'SCRIPT_ABSENT', detail: x.src });
  return ecarts;
}

// Destinations de liens et de navigations littérales : une page `.html` locale doit exister.
function liens(dir) {
  const ecarts = [], vus = new Set();
  for (const p of pages(dir)) {
    const html = fs.readFileSync(path.join(dir, p), 'utf8');
    const cibles = new Set();
    let m;
    const reH = /\bhref\s*=\s*["']([^"'#?][^"']*?)(?:[?#][^"']*)?["']/gi;
    while ((m = reH.exec(html))) cibles.add(m[1]);
    const reL = /["']((?:NEXUS|Reveal)-[A-Za-z0-9_-]+\.html)(?:[?#][^"']*)?["']/g;
    while ((m = reL.exec(html))) cibles.add(m[1]);
    for (const c of cibles) {
      if (/^([a-z]+:|\/\/|mailto:|tel:|javascript:)/i.test(c) || !/\.html$/i.test(c)) continue;
      const cle = p + '>' + c;
      if (vus.has(cle)) continue; vus.add(cle);
      if (!fs.existsSync(path.join(dir, c.replace(/^\.?\//, '')))) ecarts.push({ page: p, code: 'LIEN_CASSE', detail: c });
    }
  }
  return ecarts;
}

// nexus-build.js doit porter le commit testé.
function buildCorrespond(dir, sha) {
  const f = path.join(dir, 'nexus-build.js');
  if (!fs.existsSync(f)) return [{ page: 'nexus-build.js', code: 'BUILD_ABSENT', detail: 'fichier absent' }];
  if (!sha) return [{ page: 'nexus-build.js', code: 'COMMIT_ATTENDU_ABSENT', detail: 'aucun commit à comparer' }];
  const t = fs.readFileSync(f, 'utf8');
  return t.includes(sha) || t.includes(sha.slice(0, 12)) ? [] : [{ page: 'nexus-build.js', code: 'BUILD_AUTRE_COMMIT', detail: 'ne porte pas ' + sha.slice(0, 12) }];
}

function tout(dir, sha) {
  return [].concat(configAvantAuth(dir), documentWriteSousDefer(dir), scriptsPresents(dir), liens(dir), sha === undefined ? [] : buildCorrespond(dir, sha));
}

module.exports = { pages, scripts, configAvantAuth, documentWriteSousDefer, scriptsPresents, liens, buildCorrespond, tout };
if (require.main === module) {
  const dir = path.resolve(process.argv[2] || '.');
  const e = tout(dir, process.argv[3]);
  e.forEach(x => console.log('ÉCART', x.code, x.page, '—', x.detail));
  console.log(e.length ? e.length + ' écart(s)' : 'statique : conforme (' + pages(dir).length + ' pages)');
  process.exit(e.length ? 1 : 0);
}
