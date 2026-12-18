'use strict';
// Banc de fumée strict sur `sites` : toute requête REST que le navigateur envoie vers /rest/v1/sites est
// jugée contre le schéma RECONSTITUÉ des migrations (outils/schema-sites.js, aucune seconde liste ici).
// Une colonne inconnue est refusée comme PostgREST le fait (code 42703) au lieu d'être ignorée.
// Origine : en Production, lireClos sélectionnait `fuseau_horaire`, colonne inexistante sur sites ; la réponse
// 400 de PostgREST n'était pas jugée (hôte Supabase, hors origine locale) et l'écran tombait en « erreur » sans
// erreur JS, donc sans écart.
// Journal : noms de colonnes et emplacement (select, filtre, order, corps) SEULEMENT. Jamais de valeur de filtre,
// d'URL complète, d'en-tête, de corps, de jeton, de PIN ni d'identifiant de station.
// Hors champ : les autres tables (aucune ne dispose d'un schéma reconstitué) et les ressources embarquées
// (`rel(...)`, `rel.col`), qui ne sont pas des colonnes de sites.
const path = require('path');
const { colonnesSites } = require('../schema-sites.js');

const CODE = 'SITES_COLONNE_INCONNUE';
const RESERVES = new Set(['select', 'order', 'limit', 'offset', 'on_conflict', 'columns']);
const LOGIQUES = /^(?:not\.)?(?:or|and)$/;
const caches = new Map();
function schema(racine) {
  const cle = racine || path.join(__dirname, '..', '..');
  if (!caches.has(cle)) caches.set(cle, colonnesSites(cle));
  return caches.get(cle);
}

// Découpe au niveau supérieur (virgules hors parenthèses et hors guillemets).
function decouper(s) {
  const out = []; let prof = 0, guill = false, cur = '';
  for (const ch of s) {
    if (ch === '"') guill = !guill;
    if (!guill && ch === '(') prof++;
    if (!guill && ch === ')') prof--;
    if (!guill && prof === 0 && ch === ',') { out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  if (cur !== '') out.push(cur);
  return out.map(x => x.trim()).filter(Boolean);
}
// Nom de colonne nu : sans alias (`a:col`), sans transtypage (`col::text`), sans chemin JSON (`col->x`), sans guillemets.
function nu(item) {
  let s = item.trim();
  const alias = s.match(/^[^:]+:(?!:)(.+)$/); if (alias) s = alias[1];
  s = s.split('::')[0].split('->')[0].replace(/"/g, '').trim();
  return s;
}
function depuisSelect(v) {
  return decouper(v).filter(i => !i.includes('(') && !i.startsWith('...')).map(nu).filter(c => c && c !== '*');
}
function depuisOrder(v) {
  return decouper(v).filter(i => !i.includes('(')).map(i => nu(i.split('.')[0])).filter(Boolean);
}
// Filtres logiques : or=(a.eq.1,and(b.is.null,c.gt.2)).
function depuisLogique(v) {
  const corps = v.trim().replace(/^\(/, '').replace(/\)$/, '');
  const cols = [];
  for (const el of decouper(corps)) {
    const m = el.match(/^(?:not\.)?(?:or|and)(\(.*\))$/);
    if (m) cols.push(...depuisLogique(m[1]));
    else cols.push(nu(el.split('.')[0]));
  }
  return cols.filter(Boolean);
}

// requete : { methode, url, corps } (corps = texte JSON éventuel). Retourne [{ colonne, ou }] des colonnes inconnues,
// ou [] si la requête ne vise pas /rest/v1/sites. `racine` : racine du dépôt dont on lit les migrations.
function colonnesInconnues(requete, opts = {}) {
  let u; try { u = new URL(requete.url); } catch (_) { return []; }
  if (!/\/rest\/v1\/sites\/?$/.test(u.pathname)) return [];
  const connues = schema(opts.racine);
  const vues = [];
  for (const [k, v] of u.searchParams) {
    if (k === 'select') depuisSelect(v).forEach(c => vues.push({ colonne: c, ou: 'select' }));
    else if (k === 'order') depuisOrder(v).forEach(c => vues.push({ colonne: c, ou: 'order' }));
    else if (k === 'on_conflict' || k === 'columns') decouper(v).map(nu).forEach(c => vues.push({ colonne: c, ou: k }));
    else if (LOGIQUES.test(k)) depuisLogique(v).forEach(c => vues.push({ colonne: c, ou: 'filtre' }));
    else if (!RESERVES.has(k) && !k.includes('.')) vues.push({ colonne: nu(k), ou: 'filtre' });
  }
  const m = String(requete.methode || 'GET').toUpperCase();
  if ((m === 'POST' || m === 'PATCH' || m === 'PUT') && requete.corps) {
    let b = null; try { b = JSON.parse(requete.corps); } catch (_) {}
    for (const o of (Array.isArray(b) ? b : [b])) if (o && typeof o === 'object') Object.keys(o).forEach(c => vues.push({ colonne: c, ou: 'corps' }));
  }
  const vu = new Set(), out = [];
  for (const x of vues) if (!connues.has(x.colonne) && !vu.has(x.ou + ':' + x.colonne)) { vu.add(x.ou + ':' + x.colonne); out.push(x); }
  return out;
}

// Écarts du banc pour une requête : même message que PostgREST, sans aucune valeur.
function ecarts(requete, page, opts) {
  return colonnesInconnues(requete, opts).map(x => ({ page, code: CODE, detail: '42703 column sites.' + x.colonne + ' does not exist (' + x.ou + ')' }));
}

// Branche le juge sur une page Playwright : chaque requête Supabase vers /rest/v1/sites est jugée.
// `pageDe(requete)` nomme la page émettrice ; `sortie` reçoit les écarts (dédoublonnés).
function brancher(page, sortie, pageDe, opts) {
  const deja = new Set();
  page.on('request', r => {
    try {
      const u = new URL(r.url()); if (!/supabase\.co$/.test(u.host)) return;
      const p = pageDe(r);
      for (const e of ecarts({ methode: r.method(), url: r.url(), corps: r.postData() }, p, opts)) {
        const k = e.page + '|' + e.detail; if (!deja.has(k)) { deja.add(k); sortie.push(e); }
      }
    } catch (_) {}
  });
}

module.exports = { CODE, colonnesInconnues, ecarts, brancher };
