#!/usr/bin/env node
// NEXUS — banc de recette du Cockpit : serveur local.
//
//     node outils/recette/cockpit-banc/serveur.js --dir <arbre construit> [--port 4180] [--hors-ligne]
//
// Sert la VRAIE page `NEXUS-Cockpit-v2.html` de l'arbre construit (jamais une copie, jamais modifiée sur disque) avec un client Supabase SIMULÉ.
// Trois réécritures, faites à la volée sur la réponse HTTP, jamais dans le fichier :
//   1. la balise `<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2">` est remplacée par donnees.js + amorce.js (client simulé) ;
//   2. `/nexus-config.js` est remplacé par une configuration SANS URL ni clé Supabase ;
//   3. avec `--hors-ligne`, les polices Google sont retirées (aucun appel externe du tout ; les polices de secours changent la mise en page).
// Écoute 127.0.0.1 seulement. Lecture seule. Aucun secret : l'arbre construit est celui d'`outils/build-isole.sh`, qui pose une clé factice.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' };
const CDN_SUPABASE = /<script\b[^>]*\bsrc=["']https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@[^"']*["'][^>]*>\s*<\/script>/gi;
// Les deux scripts du banc portent l'épingle de la génération servie : sans elle, nexus-build.js signalerait un « mélange de générations » (bruit dans la console, qui masquerait une vraie alerte).
const balisesBanc = (id) => '<script src="/__banc/donnees.js?v=' + id + '"></script><script src="/__banc/amorce.js?v=' + id + '"></script>';
const CONFIG_BANC = '// Banc de recette : aucune URL ni clé Supabase.\n(function (g) { g.NEXUS_CONFIG = Object.freeze({ environnement: \'test\', supabaseUrl: \'http://banc-recette.invalid\', supabaseCle: \'banc-recette-sans-cle\' }); })(typeof window !== \'undefined\' ? window : globalThis);\n';

function reecrire(html, horsLigne, id) {
  let out = html.replace(CDN_SUPABASE, balisesBanc(id));
  // Le site fictif du banc n'est pas dans SITES_BANNIERE_VITO : le banc l'ajoute (au vol, dans la page servie, jamais dans le fichier) pour que l'en-tête réel, photo par défaut de Cockpit comprise, soit recetté.
  out = out.replace(/(<script\b[^>]*\bsrc=["']nexus-banniere-station\.js[^"']*["'][^>]*>\s*<\/script>)/i, '$1<script>try{NexusBanniereStation.SITES_BANNIERE_VITO.push("site-test-banc");}catch(e){}</script>');
  if (horsLigne) out = out.replace(/<link\b[^>]*(fonts\.googleapis\.com|fonts\.gstatic\.com)[^>]*>/gi, '');
  return out;
}

function creer(opts) {
  const dir = path.resolve(opts.dir);
  const propre = __dirname;
  for (const f of ['nexus-build.js', 'nexus-page.js', 'NEXUS-Cockpit-v2.html']) {
    if (!fs.existsSync(path.join(dir, f))) throw new Error('Arbre non construit ou incomplet : ' + f + ' absent de ' + dir + '. Construire d’abord : bash outils/build-isole.sh <dossier vide>');
  }
  const idBuild = (/id:\s*'([0-9a-f]+)'/.exec(fs.readFileSync(path.join(dir, 'nexus-build.js'), 'utf8')) || [])[1];
  if (!idBuild) throw new Error('Identité de génération introuvable dans nexus-build.js : arbre non construit par outils/build-isole.sh');
  const journal = [];
  const serveur = http.createServer((req, res) => {
    let url; try { url = new URL(req.url, 'http://127.0.0.1'); } catch (e) { res.writeHead(400); return res.end('Adresse invalide'); }
    const chemin = decodeURIComponent(url.pathname);
    journal.push(req.method + ' ' + chemin);
    const envoyer = (code, corps, type) => { res.writeHead(code, { 'Content-Type': type || 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Banc-Recette': '1' }); res.end(corps); };
    if (req.method !== 'GET' && req.method !== 'HEAD') return envoyer(405, 'Banc de recette : lecture seule.');
    if (chemin === '/nexus-config.js') return envoyer(200, CONFIG_BANC, MIME['.js']);
    if (chemin.startsWith('/__banc/')) {
      const nom = path.basename(chemin);
      if (!['donnees.js', 'amorce.js'].includes(nom)) return envoyer(404, 'Introuvable');
      return envoyer(200, fs.readFileSync(path.join(propre, nom)), MIME['.js']);
    }
    let fichier = path.join(dir, chemin === '/' ? 'NEXUS-Cockpit-v2.html' : chemin);
    if (fichier !== dir && !fichier.startsWith(dir + path.sep)) return envoyer(403, 'Chemin refusé');
    if (!fs.existsSync(fichier) || !fs.statSync(fichier).isFile()) return envoyer(404, 'Introuvable');
    const ext = path.extname(fichier).toLowerCase();
    if (ext === '.html') return envoyer(200, reecrire(fs.readFileSync(fichier, 'utf8'), !!opts.horsLigne, idBuild), MIME['.html']);
    return envoyer(200, fs.readFileSync(fichier), MIME[ext] || 'application/octet-stream');
  });
  return { serveur, journal };
}

function demarrer(opts) {
  const { serveur, journal } = creer(opts);
  return new Promise((ok, ko) => {
    serveur.once('error', ko);
    serveur.listen(opts.port || 0, '127.0.0.1', () => ok({ serveur, journal, port: serveur.address().port, fermer: () => new Promise((r) => serveur.close(() => r())) }));
  });
}

module.exports = { creer, demarrer, reecrire, CONFIG_BANC, balisesBanc };

if (require.main === module) {
  const a = process.argv.slice(2), val = (n) => { const i = a.indexOf('--' + n); return i >= 0 ? a[i + 1] : null; };
  const dir = val('dir');
  if (!dir) { console.error('Usage : node outils/recette/cockpit-banc/serveur.js --dir <arbre construit> [--port 4180] [--hors-ligne]'); process.exit(2); }
  demarrer({ dir, port: Number(val('port') || 4180), horsLigne: a.includes('--hors-ligne') }).then((s) => {
    const base = 'http://127.0.0.1:' + s.port + '/NEXUS-Cockpit-v2.html';
    console.log('Banc de recette du Cockpit : ' + base);
    console.log('  ?jeu=0|1|5|15|40|montants|libelles|source-indisponible|donnees-anciennes|erreur-lecture|stock-lent  &role=gerant|manager|employe|createur  &lent=<ms>  &marque=0');
    console.log('  Ctrl+C pour arrêter. Aucune requête Supabase : le client est simulé.');
  }, (e) => { console.error(e.message); process.exit(1); });
}
