'use strict';
// Banc de fumée strict sur `sites` (suite de MER-HOTFIX-1, #665). Le banc ignorait toute réponse Supabase : un select
// sur une colonne inexistante de sites (fuseau_horaire) passait vert. Le juge outils/banc-fumee/colonnes-sites.js refuse
// désormais toute colonne inconnue (42703, comme PostgREST), d'après le schéma reconstitué des migrations (outils/schema-sites.js).
// Règle -> épreuve -> mutants : chaque mutant altère le vrai juge et doit rougir la batterie.
// Cas de contrôle : le vrai lireClos de nexus-mise-en-route.js, avec `fuseau_horaire` réinjecté dans son select, doit rougir le banc.
// Limite assumée : aucun navigateur ici. Le branchement dans Chromium est prouvé par un faux objet page (même interface
// Playwright : on('request'), url(), method(), postData()) et par la lecture des deux points de branchement.
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm');
const lire = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const SRC_JUGE = lire('outils/banc-fumee/colonnes-sites.js');
const SCHEMA_ABS = path.join(__dirname, 'outils', 'schema-sites.js');
const HOTE = 'https://projet-test.supabase.co';
let n = 0;
function ok(c, m) { if (!c) { console.error('  ÉCHEC ' + m); process.exitCode = 1; throw new Error(m); } n++; console.log('  ok  ' + m); }

// Charge une version (vraie ou altérée) du juge depuis un fichier temporaire, hors du dépôt.
function chargerJuge(src) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'juge-sites-'));
  const f = path.join(d, 'colonnes-sites.js');
  fs.writeFileSync(f, src.replace("require('../schema-sites.js')", 'require(' + JSON.stringify(SCHEMA_ABS) + ')').replace("path.join(__dirname, '..', '..')", JSON.stringify(__dirname)));
  return require(f);
}

// Racine jetable : les migrations du dépôt, plus une migration d'épreuve facultative.
function racineAvec(sqlEnPlus) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'racine-sites-'));
  const m = path.join(d, 'supabase', 'migrations'); fs.mkdirSync(m, { recursive: true });
  const src = path.join(__dirname, 'supabase', 'migrations');
  for (const f of fs.readdirSync(src).filter(x => x.endsWith('.sql'))) fs.copyFileSync(path.join(src, f), path.join(m, f));
  if (sqlEnPlus) fs.writeFileSync(path.join(m, '99991231235959_epreuve_banc_sites.sql'), sqlEnPlus);
  return d;
}

// Faux client qui fabrique les requêtes PostgREST comme supabase-js (select sans espaces, filtres col=op.valeur,
// update = PATCH avec corps JSON). Il ne parle à aucune base : il transmet chaque requête au juge du banc.
function client(J, journal, ecarts, opts) {
  return { from(table) {
    const q = { methode: 'GET', params: [], corps: null };
    const b = {
      select(c) { q.params.push(['select', String(c).replace(/\s+(?=(?:[^"]*"[^"]*")*[^"]*$)/g, '')]); return b; },
      update(o) { q.methode = 'PATCH'; q.corps = JSON.stringify(o); return b; },
      eq(c, v) { q.params.push([c, 'eq.' + v]); return b; },
      is(c, v) { q.params.push([c, 'is.' + v]); return b; },
      then(res, rej) {
        const u = new URL(HOTE + '/rest/v1/' + table); for (const [k, v] of q.params) u.searchParams.append(k, v);
        const r = { methode: q.methode, url: u.href, corps: q.corps }; journal.push(r);
        const e = J.ecarts(r, 'NEXUS-Mise-En-Route-v1.html', opts); ecarts.push(...e);
        return Promise.resolve(e.length ? { data: null, error: { code: '42703' } } : { data: [{ mise_en_route_close_le: null, timezone: 'Europe/Paris' }], error: null }).then(res, rej);
      },
    };
    return b;
  } };
}
function chargerModule(src) { const mod = { exports: {} }; vm.runInNewContext(src, { module: mod, console, JSON, Math, Array, Object, Promise, String, Number, isFinite, Intl, Date }); return mod.exports; }
const JS_MER = lire('nexus-mise-en-route.js');

const req = (q, methode, corps) => ({ methode: methode || 'GET', url: HOTE + '/rest/v1/' + q, corps: corps ? JSON.stringify(corps) : null });
const codes = (J, r, opts) => J.ecarts(r, 'P.html', opts).map(e => e.detail).join(' | ');

// Faux objet page Playwright.
function fausePage() {
  const h = {}; return { on(ev, f) { (h[ev] = h[ev] || []).push(f); }, emettre(r) { for (const f of h.request || []) f(r); } };
}
const fausseRequete = (url, methode, corps) => ({ url: () => url, method: () => methode || 'GET', postData: () => corps || null });

// La batterie : chaque épreuve jette si le juge se trompe.
async function batterie(J, dire) {
  const t = (c, m) => { if (!c) throw new Error(m); dire && ok(true, m); };
  // 1. Colonnes valides acceptées (aucun faux rouge).
  t(codes(J, req('sites?select=mise_en_route_close_le,timezone&site_id=eq.s1')) === '', 'valide : select mise_en_route_close_le,timezone + filtre site_id');
  t(codes(J, req('sites?select=*&site_id=eq.s1')) === '', 'valide : select *');
  t(codes(J, req('sites?select=fuseau:timezone,cree:created_at::text&order=nom_entreprise.asc.nullslast&limit=1&offset=0')) === '', 'valide : alias, transtypage, order, limit, offset');
  t(codes(J, req('sites?select=site_id&or=(forfait.is.null,and(timezone.eq.UTC,brief_nexus_inclus.is.true))')) === '', 'valide : filtres logiques or/and imbriqués');
  t(codes(J, req('sites?site_id=eq.s1&mise_en_route_close_le=is.null&select=mise_en_route_close_le', 'PATCH', { mise_en_route_close_le: '2026-12-20T10:00:00Z' })) === '', 'valide : PATCH de clôture');
  t(codes(J, req('sites?select=site_id,lignes:autre_table(colonne_hors_sites)&autre_table.colonne_x=eq.1')) === '', 'hors champ : ressource embarquée non jugée');
  t(codes(J, req('ventes?select=fuseau_horaire')) === '' && codes(J, req('rpc/sites?fuseau_horaire=eq.1')) === '', 'hors champ : autres tables et rpc non jugés');
  // 2. Colonnes inconnues refusées (42703), à chaque emplacement.
  t(codes(J, req('sites?select=mise_en_route_close_le,fuseau_horaire&site_id=eq.s1')) === '42703 column sites.fuseau_horaire does not exist (select)', 'refus : fuseau_horaire dans le select (42703)');
  t(codes(J, req('sites?select=site_id&fuseau_horaire=eq.UTC')).includes('sites.fuseau_horaire does not exist (filtre)'), 'refus : colonne inconnue en filtre');
  t(codes(J, req('sites?select=site_id&order=fuseau_horaire.desc')).includes('(order)'), 'refus : colonne inconnue en order');
  t(codes(J, req('sites?select=site_id&or=(timezone.eq.UTC,fuseau_horaire.is.null)')).includes('(filtre)'), 'refus : colonne inconnue dans un or');
  t(codes(J, req('sites?site_id=eq.s1', 'PATCH', { fuseau_horaire: 'UTC' })).includes('(corps)'), 'refus : colonne inconnue dans le corps d\'un PATCH');
  t(codes(J, req('sites?select=tz:fuseau_horaire::text')).includes('sites.fuseau_horaire'), 'refus : colonne inconnue derrière alias et transtypage');
  // 3. Le journal ne porte que des noms de colonnes : ni valeur, ni hôte, ni identifiant.
  const d = codes(J, req('sites?select=fuseau_horaire&site_id=eq.valeur-a-taire', 'PATCH', { fuseau_horaire: 'secret-a-taire' }));
  t(d && !/valeur-a-taire|secret-a-taire|supabase|projet-test/.test(d), 'journal : aucune valeur, aucun hôte');
  // 4. Le schéma est celui des migrations, pas une liste figée.
  t(codes(J, req('sites?select=colonne_epreuve_banc'), { racine: racineAvec('alter table public.sites add column colonne_epreuve_banc text;\n') }) === '', 'schéma : une colonne ajoutée par migration est acceptée');
  t(codes(J, req('sites?select=timezone'), { racine: racineAvec('alter table public.sites drop column timezone;\n') }) !== '', 'schéma : une colonne retirée par migration est refusée');
  // 5. Branchement sur une page : la requête Supabase émise produit l'écart, les autres hôtes sont ignorés, pas de doublon.
  const p = fausePage(), sortie = [];
  J.brancher(p, sortie, () => 'NEXUS-X-v1.html');
  p.emettre(fausseRequete(HOTE + '/rest/v1/sites?select=fuseau_horaire'));
  p.emettre(fausseRequete(HOTE + '/rest/v1/sites?select=fuseau_horaire'));
  p.emettre(fausseRequete('http://127.0.0.1:4173/rest/v1/sites?select=fuseau_horaire'));
  p.emettre(fausseRequete(HOTE + '/rest/v1/sites?select=timezone'));
  t(sortie.length === 1 && sortie[0].code === 'SITES_COLONNE_INCONNUE' && sortie[0].page === 'NEXUS-X-v1.html', 'branchement : un écart, page émettrice nommée, hôte local ignoré, dédoublonné');
  // 6. Cas de contrôle sur le vrai code : lireClos et clore tels quels passent ; fuseau_horaire réinjecté rougit.
  const vrai = chargerModule(JS_MER), j1 = [], e1 = [];
  const lu = await vrai.lireClos(client(J, j1, e1), 's1');
  await vrai.clore(client(J, j1, e1), 's1', '2026-12-20T10:00:00Z');
  t(e1.length === 0 && lu.etat === 'ouverte' && j1.length === 2, 'contrôle : lireClos et clore du vrai code passent le banc (aucun écart)');
  const de = "select(COLONNE_CLOS + ', timezone')";
  t(JS_MER.split(de).length === 2, 'contrôle : le select réel de lireClos est trouvé une seule fois');
  const altere = chargerModule(JS_MER.replace(de, "select(COLONNE_CLOS + ', fuseau_horaire')")), e2 = [];
  const lu2 = await altere.lireClos(client(J, [], e2), 's1');
  t(e2.length === 1 && e2[0].code === 'SITES_COLONNE_INCONNUE' && e2[0].detail === '42703 column sites.fuseau_horaire does not exist (select)' && lu2.etat === 'erreur', 'contrôle : fuseau_horaire réinjecté dans le select de lireClos rougit le banc (42703)');
}

(async () => {
  const J = require('./outils/banc-fumee/colonnes-sites.js');
  await batterie(J, true);

  // Réutilisation de outils/schema-sites.js : aucune seconde liste de colonnes dans le juge.
  ok(/require\('\.\.\/schema-sites\.js'\)/.test(SRC_JUGE), 'le juge importe outils/schema-sites.js');
  const cols = [...require('./outils/schema-sites.js').colonnesSites()];
  ok(cols.length > 5 && cols.every(c => !new RegExp("['\"]" + c + "['\"]").test(SRC_JUGE)), 'le juge ne cite aucune colonne de sites en littéral (' + cols.length + ' colonnes lues des migrations)');

  // Points de branchement : la visite de page (banc-fumee.js) et les parcours de rôles (roles.js).
  const BF = lire('outils/banc-fumee/banc-fumee.js'), RO = lire('outils/banc-fumee/roles.js');
  const visiter = BF.slice(BF.indexOf('async function visiter('), BF.indexOf('\n}\n', BF.indexOf('async function visiter(')));
  ok(/require\('\.\/colonnes-sites\.js'\)/.test(BF) && visiter.indexOf('colonnesSites.brancher(p, ecarts') > 0 && visiter.indexOf('colonnesSites.brancher(p, ecarts') < visiter.indexOf('p.goto('), 'banc-fumee.js : le juge est branché dans visiter avant le chargement de la page');
  const parcourir = RO.slice(RO.indexOf('async function parcourir('), RO.indexOf('async function jouer('));
  ok(/require\('\.\/colonnes-sites\.js'\)/.test(RO) && parcourir.indexOf('colonnesSites.brancher(page, ecarts') > 0 && parcourir.indexOf('colonnesSites.brancher(page, ecarts') < parcourir.indexOf('await connecter('), 'roles.js : le juge est branché sur chaque parcours avant la connexion');

  // Mutants : chacun altère le vrai juge et doit rougir la batterie.
  const figee = '[' + cols.map(c => JSON.stringify(c)).join(', ') + ']';
  const mutants = [
    ['banc qui ignore la colonne inconnue', 'if (!connues.has(x.colonne) && ', 'if (false && !connues.has(x.colonne) && '],
    ['banc qui juge mais ne consigne pas l\'écart', "if (!deja.has(k)) { deja.add(k); sortie.push(e); }", 'if (!deja.has(k)) { deja.add(k); }'],
    ['banc qui ignore les filtres', "else if (!RESERVES.has(k) && !k.includes('.')) vues.push", "else if (false) vues.push"],
    ['banc qui ignore le corps des écritures', "Object.keys(o).forEach(c => vues.push({ colonne: c, ou: 'corps' }))", 'void 0'],
    ['schéma figé à la main', 'caches.set(cle, colonnesSites(cle))', 'caches.set(cle, new Set(' + figee + '))'],
    ['colonne valide refusée à tort : alias non retiré', 'if (alias) s = alias[1];', ''],
    ['colonne valide refusée à tort : transtypage non retiré', "s = s.split('::')[0].split('->')[0]", "s = s.split('->')[0]"],
    ['colonne valide refusée à tort : paramètre réservé jugé comme colonne', "'select', 'order', 'limit', 'offset'", "'select', 'order', 'offset'"],
  ];
  for (const [nom, de, vers] of mutants) {
    ok(SRC_JUGE.split(de).length === 2, 'mutant « ' + nom + ' » : le point d\'altération existe une seule fois');
    let rouge = null;
    try { await batterie(chargerJuge(SRC_JUGE.replace(de, vers)), false); } catch (e) { rouge = e.message; }
    ok(rouge, 'mutant « ' + nom + ' » : rouge (' + rouge + ')');
  }
  console.log(n + ' épreuves, banc strict sur sites');
})().catch(e => { console.error(e); process.exitCode = 1; });
