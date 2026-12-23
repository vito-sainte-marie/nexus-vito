'use strict';
// IMPORT-LOT-ANNULE : un lot d'import annulé ne doit jamais être choisi, compté comme période couverte ni cité comme tel.
// Ce que cette épreuve NE prouve PAS : le rendu (badge, couleurs), la base (statuts réels, lignes `products` d'un lot annulé) : recette de Guardian. Règle 12.10 : mutants. Données : fictives.
const fs = require('fs'), path = require('path');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
let n = 0, echecs = 0;
const ok = (c, m) => { if (c) { n++; console.log('  ok  ' + m); } else { echecs++; console.error('  ECHEC ' + m); } };
const src = () => ({ produits: lire('NEXUS-Produits-v1.html'), donnees: lire('nexus-import-donnees.js'), hist: lire('nexus-import-historique.js'), imp: lire('NEXUS-Import-v1.html'), remp: lire('NEXUS-Import-Remplacement-v1.html'),
  achats: lire('nexus-achats-import.js'), pages: Object.fromEntries(['NEXUS-Campagne-v2-Achats.html', 'NEXUS-Campagne-v2-Livraison.html', 'NEXUS-Campagne-v2-Ventes.html', 'NEXUS-Campagne-v2.html', 'NEXUS-Import-v1.html'].map(f => [f, lire(f)])) });
const charger = (S) => { const g = {}; new Function('window', 'globalThis', S.hist + '\nreturn 0;')(undefined, g); return g.NexusImportHistorique; };

// Faux client : simule la lecture de Produits (lots du site, filtres eq appliqués, tri par cree_le décroissant, limit).
function fauxLots(lots) {
  const f = []; let lim = null, ord = false;
  const q = { select() { return q; }, eq(c, v) { f.push([c, v]); return q; }, order(c, o) { ord = true; return q; }, limit(x) { lim = x; return q; },
    then(res) { let r = lots.filter(l => f.every(([c, v]) => l[c] === v)); r = r.slice().sort((a, b) => String(b.cree_le).localeCompare(String(a.cree_le))); if (lim) r = r.slice(0, lim); return Promise.resolve({ data: r, error: null }).then(res); } };
  return { from(t) { return q; }, filtres: f };
}
// La lecture de Produits est exécutée telle qu'écrite dans la page : on en extrait l'expression de la requête.
function requeteProduits(page) {
  const m = /await nexusClient(\.from\('import_batches'\)[^;]*?\.limit\(1\));/.exec(page); if (!m) throw new Error('requête introuvable');
  return m[1];
}

async function epreuve(S) {
  const e = [], c = (cond, m) => { if (!cond) e.push(m); };
  // 1. Produits : la vérification tarifaire ne choisit jamais un lot annulé, même plus récent et de même hash.
  const req = requeteProduits(S.produits);
  c(/\.eq\('statut', 'published'\)/.test(req), 'Produits : filtre statut = published');
  const lots = [{ id: 'lot-ancien', site: 'site-test', fichier_hash: 'H1', statut: 'published', cree_le: '2026-12-01T10:00:00Z' }, { id: 'lot-annule-recent', site: 'site-test', fichier_hash: 'H1', statut: 'cancelled', cree_le: '2026-12-20T10:00:00Z' },
    { id: 'lot-autre-site', site: 'site-b', fichier_hash: 'H1', statut: 'published', cree_le: '2026-12-21T10:00:00Z' }, { id: 'lot-echec', site: 'site-test', fichier_hash: 'H1', statut: 'failed', cree_le: '2026-12-22T10:00:00Z' }];
  const SITE_ACTUEL = 'site-test', an = { identiteDonnees: { fichierHash: 'H1' } };
  const nexusClient = fauxLots(lots);
  const r = await new Function('nexusClient', 'SITE_ACTUEL', 'an', 'return nexusClient' + req + ';')(nexusClient, SITE_ACTUEL, an);
  c(r.data && r.data.length === 1 && r.data[0].id === 'lot-ancien', 'un lot annulé plus récent, de même hash, n\'est jamais choisi : choisi = ' + (r.data && r.data[0] && r.data[0].id));
  const sansPublie = await new Function('nexusClient', 'SITE_ACTUEL', 'an', 'return nexusClient' + req + ';')(fauxLots(lots.filter(l => l.id !== 'lot-ancien')), SITE_ACTUEL, an);
  c(sansPublie.data.length === 0, 'sans lot publié, rien n\'est choisi (l\'écriture échoue avec « lot », jamais sur un lot annulé)');
  c(/if \(e1 \|\| !lots \|\| !lots\.length\) throw new Error\('lot'\)/.test(S.produits), 'Produits : sans lot, l\'enregistrement s\'arrête');
  // 2. Historique : le lot annulé reste visible, avec badge et motif, sans période couverte.
  c(/publie_le, motif'\)/.test(S.donnees) && !/chargerHistoriqueImports[\s\S]{0,260}\.(eq|neq|in|not|filter)\('statut'/.test(S.donnees), 'historique : motif lu, aucun filtre de statut (les lots annulés restent visibles)');
  const H = charger(S);
  const lotAnnule = { intention: 'ventes_catalogue', statut: 'cancelled', fichier_nom: 'fichier-test.xlsx', periode_debut: '2026-11-01', periode_fin: '2026-11-30', motif: 'Fichier de la mauvaise <période>' };
  const html = H.lotHtml(lotAnnule), p = H.presenterLot(lotAnnule);
  c(html.includes('data-badge-lot="annule">Annulé<') && html.includes('Motif : Fichier de la mauvaise &lt;période&gt;') && !html.includes('<période>'), 'lot annulé : badge « Annulé », motif affiché et échappé');
  c(p.couvre === false && /non comptée comme couverte/.test(p.periode) && H.compteCommePeriodeCouverte(lotAnnule) === false, 'lot annulé : jamais une période couverte');
  c(H.presenterLot({ ...lotAnnule, motif: null }).motif === 'Motif non renseigné' && H.presenterLot({ ...lotAnnule, motif: '  ' }).motif === 'Motif non renseigné', 'lot annulé sans motif : phrase vraie, jamais vide');
  const pub = H.presenterLot({ ...lotAnnule, statut: 'published', motif: 'ignoré' });
  c(pub.couvre === true && pub.badge === null && pub.motif === null && pub.periode === '2026-11-01 → 2026-11-30' && pub.statut === 'Publié', 'lot publié : couvre sa période, ni badge ni motif');
  for (const s of ['draft', 'analyzing', 'review_required', 'ready', 'publishing', 'failed', 'superseded']) c(H.compteCommePeriodeCouverte({ statut: s }) === false, 'statut ' + s + ' : ne couvre pas');
  c(Object.keys(H.LIBELLES.statuts).length === 9 && !/cancelled|published/.test(JSON.stringify(Object.values(H.LIBELLES.statuts))), 'les neuf statuts ont un libellé français');
  c(/window\.NexusImportHistorique\.lotHtml\(h\)/.test(S.imp) && !/\$\{h\.statut\}/.test(S.imp), 'la page Import affiche l\'historique par ce module, plus le statut brut');
  c(/<script src="nexus-import-historique\.js\?v=[0-9a-z]+"><\/script>/.test(S.imp), 'module chargé avec ?v=');
  // 3. Chevauchement : calculé sur les périodes de `products`, jamais sur les lots ; la page de remplacement ne lit que les lots prêts.
  c(/from\('products'\)\.select\('periode_debut,periode_fin,ca'\)/.test(S.remp) && /\.eq\('statut', 'ready'\)/.test(S.remp), 'page de remplacement : périodes de products, lots prêts seulement');
  c(/from\('products'\)\s*\.select\('periode_debut, periode_fin'\)/.test(S.donnees) && !/chargerPeriodesExistantesVentes[\s\S]{0,300}import_batches/.test(S.donnees), 'chargerPeriodesExistantesVentes : products seulement, aucun lot');
  // 4. nexus-achats-import.js : lecture de tous les statuts voulue, chaque consommateur filtre le statut.
  c(/const lireLots = \(\) => lire\('import_batches'/.test(S.achats), 'achats : lireLots lit tous les statuts (voulu)');
  c((S.achats.match(/l\.statut === 'published'/g) || []).length >= 3 && /const publies = lotsVentes\.filter\(l => l\.statut === 'published'\);/.test(S.achats), 'achats : les consommateurs filtrent published');
  // 5. ?v= des pages qui chargent le script de données modifié.
  for (const [f, h] of Object.entries(S.pages)) c(/nexus-import-donnees\.js\?v=[0-9a-z]+"/.test(h) && !/nexus-import-donnees\.js\?v=20260904-0104/.test(h), f + ' : ?v= de nexus-import-donnees.js monté');
  return e;
}
const rep = (s, a, b) => { if (!s.includes(a)) throw new Error('ancre absente : ' + a.slice(0, 50)); return s.split(a).join(b); };
const MUTANTS = [
  ['filtre de statut retiré de Produits', S => ({ ...S, produits: rep(S.produits, ".eq('site', SITE_ACTUEL).eq('statut', 'published').eq('fichier_hash'", ".eq('site', SITE_ACTUEL).eq('fichier_hash'") })],
  ['Produits : statut inversé (annulé)', S => ({ ...S, produits: rep(S.produits, ".eq('statut', 'published').eq('fichier_hash'", ".eq('statut', 'cancelled').eq('fichier_hash'") })],
  ['Produits : filtre de site retiré', S => ({ ...S, produits: rep(S.produits, ".eq('site', SITE_ACTUEL).eq('statut', 'published')", ".eq('statut', 'published')") })],
  ['Produits : lot absent accepté', S => ({ ...S, produits: rep(S.produits, "if (e1 || !lots || !lots.length) throw new Error('lot');", '') })],
  ['historique : motif non lu', S => ({ ...S, donnees: rep(S.donnees, 'cree_le, publie_le, motif', 'cree_le, publie_le') })],
  ['historique : lots annulés masqués', S => ({ ...S, donnees: rep(S.donnees, ".eq('site', site).order('cree_le', { ascending: false }).limit(limite || 20)", ".eq('site', site).neq('statut', 'cancelled').order('cree_le', { ascending: false }).limit(limite || 20)") })],
  ['badge retiré', S => ({ ...S, hist: rep(S.hist, "badge: annule ? L.statuts.cancelled : null", 'badge: null') })],
  ['motif retiré', S => ({ ...S, hist: rep(S.hist, "motif: annule ? (lot.motif", "motif: false ? (lot.motif") })],
  ['motif non échappé', S => ({ ...S, hist: rep(S.hist, "esc(L.motif) + ' : ' + esc(p.motif)", "esc(L.motif) + ' : ' + p.motif") })],
  ['lot annulé compté comme couvert', S => ({ ...S, hist: rep(S.hist, "lot.statut === 'published'", "(lot.statut === 'published' || lot.statut === 'cancelled')") })],
  ['période annulée présentée comme couverte', S => ({ ...S, hist: rep(S.hist, "(annule ? L.periodeNonComptee(lot.periode_debut, lot.periode_fin) : lot.periode_debut", "(false ? '' : lot.periode_debut") })],
  ['lot remplacé compté comme couvert', S => ({ ...S, hist: rep(S.hist, "lot.statut === 'published'", "(lot.statut === 'published' || lot.statut === 'superseded')") })],
  ['statut brut dans la page', S => ({ ...S, imp: rep(S.imp, 'window.NexusImportHistorique.lotHtml(h)', '`<div class="alias-row">${h.statut}</div>`') })],
  ['module sans ?v=', S => ({ ...S, imp: S.imp.replace(/nexus-import-historique\.js\?v=[0-9a-z]+/, 'nexus-import-historique.js') })],
  ['page de remplacement lit tous les lots', S => ({ ...S, remp: rep(S.remp, ".eq('statut', 'ready')", '') })],
  ['périodes lues dans les lots', S => ({ ...S, donnees: rep(S.donnees, "const { data, error } = await client.from('products')\n      .select('periode_debut, periode_fin').eq('site', site);", "const { data, error } = await client.from('products').select('periode_debut, periode_fin').eq('site', site); /* import_batches */") })],
  ['consommateur achats sans filtre de statut', S => ({ ...S, achats: rep(S.achats, "const publies = lotsVentes.filter(l => l.statut === 'published');", 'const publies = lotsVentes;') })],
  ['?v= non monté (Campagne)', S => ({ ...S, pages: { ...S.pages, 'NEXUS-Campagne-v2.html': S.pages['NEXUS-Campagne-v2.html'].replace(/nexus-import-donnees\.js\?v=[0-9a-z]+/, 'nexus-import-donnees.js?v=20260904-0104') } })],
];
(async () => {
  const S0 = src(), base = await epreuve(S0); ok(base.length === 0, 'import d\'un lot annulé : aucun écart' + (base.length ? ' : ' + base.join(' | ') : ''));
  for (const [nom, mut] of MUTANTS) { let tue; try { tue = (await epreuve(mut(S0))).length > 0; } catch (x) { tue = !/ancre absente/.test(x.message); if (!tue) ok(false, x.message); } ok(tue, 'mutant tué : ' + nom); }
  console.log('\n' + n + ' vérifications' + (echecs ? ', ' + echecs + ' échec(s)' : '')); process.exit(echecs ? 1 : 0);
})();
