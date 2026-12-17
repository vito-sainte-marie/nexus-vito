// MULTISITE-B1 (18/12/2026) : garde CI « aucun nom de station, sigle de station ni identifiant de site pilote dans le TEXTE VISIBLE des pages ».
// Règle : une page ne signe jamais du nom d'un autre commerce. Le nom du commerce vient de sites.nom_entreprise (nexus-auth.js), jamais du code.
// Les motifs interdits sont assemblés à l'exécution à partir de fragments : ce fichier ne contient aucun de ces noms en entier.
// Texte visible = corps HTML sans commentaires, sans <script> ni <style> ; attributs placeholder, title, aria-label, alt, value ;
// et, dans les scripts de la page, les lignes qui ne sont pas des commentaires (messages, libellés, exemples écrits par le script).
// Les cinq pages hors lot (traitées au lot d) sont en CLIQUET : nombre déclaré par fichier, jamais plus (référentiel v1.3, 12.10 : règle, épreuve, mutants).
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const D = __dirname, lire = f => fs.readFileSync(path.join(D, f), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('OK ' + m); };
const mutantTue = (nom, f) => { let rouge = false; try { f(); } catch (e) { rouge = true; } assert.ok(rouge, 'mutant non tué : ' + nom); n++; console.log('OK mutant tué : ' + nom); };

const frag = (...p) => p.join('');
const MOTIFS = [
  new RegExp(frag('Sain', 'te', '[-\\s\\u2011]?', 'Ma', 'rie'), 'i'),                 // nom de la station
  new RegExp('\\b' + frag('S', 'M', 'U') + '\\d{0,2}\\b'),                             // sigle (et ses onglets mensuels)
  new RegExp(frag('vi', 'to', '[-\\s]', 'sain', 'te', '[-\\s]', 'ma', 'rie'), 'i'),    // identifiant du site pilote
  new RegExp('\\b' + frag('V', 'i', 't', 'o') + '\\b', 'i'),                            // prénom de l'enseigne
];
const nomme = (s, motifs = MOTIFS) => motifs.some(re => re.test(s));
// Dans les scripts, le prénom de l'enseigne n'est pas cherché : il y désigne aussi une marque de produits (clés de correspondance).
const MOTIFS_SCRIPT = MOTIFS.slice(0, 3);

const nl = m => m.replace(/[^\n]/g, '');
const sansCommentairesJs = s => s.replace(/\/\*[\s\S]*?\*\//g, nl).replace(/(^|[^:'"\\=(])\/\/[^\n]*/g, '$1');
function texteVisible(html) {
  let s = html.replace(/<!--[\s\S]*?-->/g, nl);
  const scripts = []; s = s.replace(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/gi, (m, c) => { scripts.push(c); return nl(m); });
  s = s.replace(/<style[\s\S]*?<\/style>/gi, nl).replace(/<script[^>]*><\/script>/gi, '');
  const attrs = []; s.replace(/\s(?:placeholder|title|aria-label|alt|value)\s*=\s*("([^"]*)"|'([^']*)')/gi, (m, a, d, q) => { attrs.push(d != null ? d : q); return m; });
  const texte = s.replace(/<[^>]*>/g, ' ');
  return { corps: texte, attributs: attrs, scripts: scripts.map(sansCommentairesJs) };
}
// Retourne les occurrences (lignes) qui nomment l'un des motifs, par zone.
function occurrences(html) {
  const v = texteVisible(html), out = [];
  v.corps.split('\n').forEach(l => { if (nomme(l)) out.push('corps : ' + l.trim().slice(0, 60)); });
  v.attributs.forEach(a => { if (nomme(a)) out.push('attribut : ' + a.slice(0, 60)); });
  v.scripts.forEach(sc => sc.split('\n').forEach(l => { if (nomme(l, MOTIFS_SCRIPT)) out.push('script : ' + l.trim().slice(0, 60)); }));
  return out;
}

// Périmètre : les 24 pages de Guardian (7821268471), Paramètres Station, Tempo et Carburants-Pilotage (déjà dans les 24).
const PAGES = ['Apprentissage', 'Assignations', 'Campagne', 'Carburant-Reception', 'Carburants-Pilotage', 'Carburants', 'Centre-Intelligence', 'FDJ-Analyse', 'FDJ-Manager', 'FDJ',
  'Home-Concept', 'Inventaire-Manager', 'Inventaire', 'Journal', 'Mon-Evolution', 'Parametres-Inventaire', 'Parametres-Rappels', 'Progression', 'Radar-Manager', 'Rapport', 'Rayon',
  'Resultats-Equipe', 'Tempo', 'Tracabilite', 'Parametres-Station'].map(p => `NEXUS-${p}-v1.html`);
ok(PAGES.length === 25 && new Set(PAGES).size === 25 && PAGES.every(p => fs.existsSync(path.join(D, p))), 'périmètre : les 24 pages de la liste et Paramètres Station existent');
const fautes = PAGES.map(p => [p, occurrences(lire(p))]).filter(([, o]) => o.length);
ok(fautes.length === 0, 'aucun nom, sigle ni identifiant de station dans le texte visible des 25 pages' + (fautes.length ? ' : ' + fautes.map(([p, o]) => p + ' → ' + o.join(' | ')).join(' ; ') : ''));

// Pages hors lot : CLIQUET. Le nombre est l'état connu au 18/12/2026 ; toute mention de plus échoue, toute mention de moins oblige à mettre le nombre à jour (lot d).
const CLIQUET = { 'NEXUS-Parametres-Comptes-Clients-v1.html': 4, 'NEXUS-Propos-v1.html': 1, 'NEXUS-Brief-v1.html': 0, 'NEXUS-Feuille-de-Route-v1.html': 2, 'NEXUS-Verify-v1.html': 0 };
Object.entries(CLIQUET).forEach(([f, attendu]) => {
  const reel = occurrences(lire(f)).length;
  ok(reel === attendu, `cliquet ${f} : ${reel} occurrence(s) visible(s), ${attendu} déclarée(s)`);
});

// Le témoin : un commentaire ne fait pas échouer la garde ; un texte visible, un attribut et une chaîne de script, si.
const base = '<html><body><footer>NEXUS Tempo</footer></body></html>';
ok(occurrences(base).length === 0, 'témoin : une page propre ne signale rien');
ok(occurrences(base.replace('NEXUS Tempo', '<!-- ' + frag('Sain', 'te-Ma', 'rie') + ' -->NEXUS Tempo')).length === 0, 'témoin : un commentaire HTML n\'est pas du texte visible');
ok(occurrences(base.replace('</body>', '<script>// ' + frag('S', 'M', 'U') + '\nconst a = 1;</script></body>')).length === 0, 'témoin : un commentaire de script n\'est pas du texte visible');
mutantTue('un nom remis dans un pied de page', () => assert.strictEqual(occurrences(base.replace('NEXUS Tempo', 'NEXUS Tempo · ' + frag('Vi', 'to ', 'Sain', 'te-Ma', 'rie', ' Usine'))).length, 0));
mutantTue('un sigle dans un placeholder', () => assert.strictEqual(occurrences(base.replace('<footer>', '<input placeholder="ex. ' + frag('S', 'M', 'U') + '"><footer>')).length, 0));
mutantTue('l\'identifiant du site dans un title', () => assert.strictEqual(occurrences(base.replace('<footer>', '<a title="' + frag('vi', 'to-sain', 'te-ma', 'rie') + '"><footer>')).length, 0));
mutantTue('un nom dans une chaîne de script', () => assert.strictEqual(occurrences(base.replace('</body>', '<script>const m = "Station ' + frag('Sain', 'te-Ma', 'rie') + '";</script></body>')).length, 0));
mutantTue('le cliquet ne bouge pas quand une mention s\'ajoute', () => assert.strictEqual(occurrences(lire('NEXUS-Propos-v1.html') + '<p>' + frag('Sain', 'te-Ma', 'rie') + '</p>').length, CLIQUET['NEXUS-Propos-v1.html']));
console.log(n + ' épreuves OK');
