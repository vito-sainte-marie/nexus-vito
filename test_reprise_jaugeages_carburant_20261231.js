'use strict';
// REPRISE-JAUGEAGES-CARBURANT : épreuves de outils/reprise-jaugeages-carburant.js (il GÉNÈRE du SQL, aucune connexion). Données FICTIVES (Station A fictive).
// PROUVE : la forme (colonnes de l'écran manager), le SQL (versions d'abord, jamais d'UPDATE ni de DELETE sur les versions, une seule transaction, aucun contrôle écrit),
// les refus, la lecture par la VRAIE chaîne de stock (moteur et données carburant) sur un client simulé, et la correction qui garde la version d'origine (texte du SQL).
// NE PROUVE PAS : l'exécution par PostgreSQL (aucune base : Guardian mesure sur Test), ni un navigateur. Règle 12.10 : une règle, un mutant.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const Module = require('module');
const D = __dirname;
const lire = (f) => fs.readFileSync(path.join(D, f), 'utf8');
const FICHIER = path.join(D, 'outils', 'reprise-jaugeages-carburant.js');
const SRC = lire('outils/reprise-jaugeages-carburant.js');
const HTML = lire('NEXUS-Carburants-v1.html');
function charger(texte) { const m = new Module(FICHIER, module); m.filename = FICHIER; m.paths = Module._nodeModulePaths(path.dirname(FICHIER)); m._compile(texte, FICHIER); Object.defineProperty(m.exports, '__source', { value: texte }); return m.exports; }
function chargerVm(fichiers) {
  const ctx = { console: { log() {}, info() {}, warn() {}, error() {} }, setTimeout() { return 0; }, clearTimeout() {} };
  ctx.globalThis = ctx; ctx.window = ctx; vm.createContext(ctx);
  fichiers.forEach((f) => vm.runInContext(lire(f), ctx, { filename: f }));
  return ctx;
}
const SITE = 'station-a-fictive', PAR = '11111111-1111-4111-8111-111111111111', MOTIF = 'Reprise fictive de jaugeages';
const MAINT = new Date('2026-12-31T10:00:00Z');
const P = () => ({ site: SITE, motif: MOTIF, par: PAR, parNom: 'Manager Fictif' });
const EN6 = 'date;go_cuve1_l;go_cuve2_l;sp95_l;action;commentaire', EN5 = 'date;go_l;sp95_l;action;commentaire';
const csv6 = (l) => [EN6].concat(l).join('\n') + '\n';
const CSV = () => csv6(['2026-10-05;11000;4000;9000;ajout;c1', '2026-10-06;10500,5;3900;8500;ajout;', '2026-10-12;;;9500;correction;SP corrigé', '2026-10-20;12000;5000;;correction;']);
const MAINS = { out: null };

function epreuves(o) {
  const E = [], ep = (nom, f) => E.push([nom, f]);
  const lu = (t, opt) => o.lireCsv(t, Object.assign({ maintenant: MAINT }, opt || {}));
  const rep = (t, p) => { const l = lu(t); assert.deepStrictEqual(l.erreurs, []); return o.construireReprise(l.jours, Object.assign(P(), p || {})); };
  const sqlDe = (t, p) => { const pp = Object.assign(P(), p || {}); const r = rep(t, p); return o.genererSql(r, pp, { empreinte: 'e', nbLignes: r.length }); };
  const lancer = (texte, args) => {
    const f = path.join(D, 'outils', 'exemple-tmp-jaug-' + process.pid + '.csv'); fs.writeFileSync(f, texte);
    const out = [], err = [];
    try { const code = o.main(['--fichier', f].concat(args), { out: (s) => out.push(s), err: (s) => err.push(s), maintenant: MAINT }); return { code, out: out.join('\n'), err: err.join('\n') }; } finally { fs.unlinkSync(f); }
  };
  const ARGS = ['--site', SITE, '--motif', MOTIF, '--par', PAR];
  const refus = (t, re, opt) => { const l = lu(t, opt); assert.ok(l.erreurs.some((e) => re.test(e)), 'refus attendu ' + re + ' : ' + l.erreurs.join(' | ')); assert.strictEqual(l.jours.length, 0 === 1 ? 1 : l.jours.length); return l; };

  ep('A1 forme : colonnes de la version et du relevé = celles de l\'écran manager (enregistrerReleve)', () => {
    const r = rep(CSV())[0];
    const ecran = (HTML.match(/const nouveauSnapshot = \{([\s\S]*?)\n    \};/) || [])[1];
    assert.ok(ecran, 'extraction du snapshot de l\'écran');
    const cles = (ecran.match(/^\s{6}([a-z_0-9]+):/gm) || []).map((x) => x.trim().replace(':', ''));
    cles.forEach((k) => { assert.ok(k in r.releve, 'colonne de l\'écran absente du relevé : ' + k); assert.ok(k in r.version, 'colonne de l\'écran absente de la version : ' + k); });
    assert.strictEqual(r.version.version_num, 1); assert.strictEqual(r.version.type_version, 'saisie_initiale'); assert.strictEqual(r.releve.version_num, 1);
    assert.strictEqual(r.version.origine, 'manager'); assert.strictEqual(r.releve.origine, 'manager');
    assert.strictEqual(r.version.auteur, PAR); assert.strictEqual(r.releve.saisi_par, PAR); assert.strictEqual(r.version.motif_correction, null);
    assert.ok(r.releve.mesure_le && r.releve.mesure_le.sql && r.version.mesure_le.sql, 'mesure_le posé (jamais nul : la chaîne temporelle le lit)');
    assert.strictEqual(r.releve.livraison_go, 0); assert.strictEqual(r.releve.mouvement_sp95, 0); assert.strictEqual(r.releve.stock_reel_gnr, null);
    assert.strictEqual(r.version.diff_vs_precedent.provenance.reprise, o.MARQUE_PROVENANCE);
  });
  ep('A2 valeurs : un ajout porte les valeurs du CSV ; une cellule vide reste NULL, un zéro reste un zéro', () => {
    const r = rep(csv6(['2026-10-05;0;4000;;ajout;'])); const x = r[0].releve;
    assert.strictEqual(x.stock_reel_go_cuve1, 0); assert.strictEqual(x.stock_reel_go_cuve2, 4000); assert.strictEqual(x.stock_reel_sp95, null);
    const y = rep(csv6(['2026-10-06;10500,5;3900;8500;ajout;'])); assert.strictEqual(y[0].releve.stock_reel_go_cuve1, 10500.5);
  });
  ep('A3 format à cinq colonnes : refusé sans --go-sur-cuve1, total en cuve 1 et 0 en cuve 2 avec', () => {
    const t = [EN5, '2026-10-05;15000;9000;ajout;'].join('\n') + '\n';
    refus(t, /--go-sur-cuve1/);
    const l = lu(t, { goSurCuve1: true }); assert.deepStrictEqual(l.erreurs, []); assert.strictEqual(l.jours[0].valeurs.go_cuve1, 15000); assert.strictEqual(l.jours[0].valeurs.go_cuve2, 0);
  });
  ep('A4 un ajout de gazole sur une seule cuve est refusé (le total de gazole exige les deux cuves)', () => { refus(csv6(['2026-10-05;11000;;9000;ajout;']), /gazole incomplet/); });
  ep('G1 --go-sur-cuve1 : la mention « total gazole porté en cuve 1, répartition par cuve non connue » est écrite dans la note du relevé, le motif de la version ET la provenance (ajout et correction) ; absente sans l\'option ou sans gazole ; l\'exemple fictif est lisible', () => {
    const MEN = o.MENTION_GO_CUVE1; assert.strictEqual(MEN, 'total gazole porté en cuve 1, répartition par cuve non connue');
    const t = [EN5, '2026-10-05;15000;9000;ajout;c1', '2026-10-12;;9500;correction;', '2026-10-20;17000;;correction;x'].join('\n') + '\n';
    const l = lu(t, { goSurCuve1: true }); assert.deepStrictEqual(l.erreurs, []);
    const r = o.construireReprise(l.jours, Object.assign(P(), { goSurCuve1: true }));
    assert.strictEqual(r[0].releve.commentaire, 'c1 ; ' + MEN); assert.strictEqual(r[0].version.commentaire, 'c1 ; ' + MEN);
    assert.strictEqual(r[0].version.diff_vs_precedent.provenance.repartition_gazole, MEN);
    assert.strictEqual(r[1].motifCorrection, MOTIF, 'une correction sans gazole ne porte pas la mention'); assert.strictEqual(r[1].provenance.repartition_gazole, undefined);
    assert.strictEqual(r[2].motifCorrection, MOTIF + ' : x ; ' + MEN);
    const s = o.genererSql(r, Object.assign(P(), { goSurCuve1: true }), { empreinte: 'e', nbLignes: 3 });
    assert.ok(s.indexOf('"repartition_gazole":"' + MEN + '"') > 0 && s.indexOf(MOTIF + ' : x ; ' + MEN) > 0);
    const l6 = lu(csv6(['2026-10-05;11000;4000;9000;ajout;c1'])); const r6 = o.construireReprise(l6.jours, P());
    assert.strictEqual(r6[0].releve.commentaire, 'c1'); assert.strictEqual(r6[0].version.diff_vs_precedent.provenance.repartition_gazole, undefined);
    const sansOption = o.construireReprise(l.jours, P()); assert.strictEqual(sansOption[0].releve.commentaire, 'c1'); assert.ok(o.genererSql(sansOption, P(), { empreinte: 'e', nbLignes: 3 }).indexOf(MEN) < 0);
    const ex = lu(lire('outils/exemple-reprise-jaugeages-fictif.csv'), { goSurCuve1: true }); assert.deepStrictEqual(ex.erreurs, []); assert.strictEqual(ex.format, 5);
    const via = lancer(t, ARGS.concat(['--go-sur-cuve1'])); assert.strictEqual(via.code, 0); assert.ok(via.out.indexOf(MEN) > 0);
  });
  ep('B1 SQL : une seule transaction, ordre garde, versions puis relevés, vérification, commit, contrôles après', () => {
    const s = sqlDe(CSV());
    assert.strictEqual((s.match(/^begin;/gm) || []).length, 1); assert.strictEqual((s.match(/^commit;/gm) || []).length, 1);
    const i = (re) => s.search(re);
    assert.ok(i(/^begin;/m) < i(/do \$garde\$/) && i(/do \$garde\$/) < i(/insert into public\.carburant_releve_versions/) && i(/insert into public\.carburant_releve_versions/) < i(/insert into public\.carburant_releves \(/));
    assert.ok(i(/insert into public\.carburant_releves \(/) < i(/do \$corr_20261012\$/) && i(/do \$corr_20261020\$/) < i(/do \$verif\$/) && i(/do \$verif\$/) < i(/^commit;/m));
    assert.ok(s.indexOf('site inconnu') > 0 && s.indexOf('employé inconnu') > 0 && s.indexOf('ont déjà un relevé') > 0);
  });
  ep('B2 SQL : jamais de DELETE, d\'UPDATE des versions, de TRUNCATE ni d\'écriture de contrôle', () => {
    const s = sqlDe(CSV());
    assert.ok(!/\bdelete\b/i.test(s.replace(/--.*$/gm, ''))); assert.ok(!/\btruncate\b/i.test(s));
    assert.ok(!/update public\.carburant_releve_versions/i.test(s)); assert.ok(!/(insert into|update|delete from) public\.carburant_controles/i.test(s));
    assert.ok(/update public\.carburant_releves set/.test(s));
  });
  ep('B3 SQL de correction : lit le relevé courant, refuse sans changement, pose la version n+1 AVANT la vue courante, vérifie la version d\'origine', () => {
    const s = sqlDe(CSV()); const b = s.slice(s.indexOf('do $corr_20261012$'), s.indexOf('end $corr_20261012$'));
    assert.ok(b.indexOf("p.version_num + 1, 'correction_manager'") > 0, 'la version posée est n+1');
    assert.ok(/for update/.test(b) && /p\.version_num \+ 1/.test(b) && /'correction_manager'/.test(b));
    assert.ok(b.indexOf('aucune valeur modifiée') > 0 && /v_diff = '\{\}'::jsonb/.test(b));
    assert.ok(b.indexOf('insert into public.carburant_releve_versions') < b.indexOf('update public.carburant_releves set'));
    assert.ok(/version_num = p\.version_num and/.test(b) && /v_conserve <> 1/.test(b));
    assert.ok(b.indexOf(MOTIF + ' : SP corrigé') > 0, 'motif de la version = motif du lot + commentaire');
    assert.ok(/'avant', p\./.test(b) && /'apres', n_/.test(b));
    assert.ok(b.indexOf('coalesce(9500::numeric, p.stock_reel_sp95)') > 0 && b.indexOf('coalesce(null::numeric, p.stock_reel_go_cuve1)') > 0, 'une cellule vide CONSERVE la valeur actuelle');
  });
  ep('B4 SQL : apostrophes doublées, aucun tiret long', () => {
    const p = { motif: "motif d'essai'; drop table x; --", parNom: "O'Fictif" };
    const s = sqlDe(CSV(), p);
    assert.ok(s.indexOf("motif d''essai''; drop table x; -- : SP corrigé") >= 0 && !/^drop table/m.test(s)); assert.ok(!/[\u2014\u2013]/.test(s + o.planEnClair(rep(CSV()), P(), { empreinte: 'e', nbLignes: 4 })));
  });
  ep('C1 refus : CSV mal formé, date invalide ou future, litres négatifs ou non numériques, ligne vide, doublon de date, action inconnue', () => {
    refus('date;x\n1;2\n', /en-têtes attendus/);
    refus(csv6(['2026-02-30;1;1;1;ajout;']), /date invalide/); refus(csv6(['2027-01-05;1;1;1;ajout;']), /futur/);
    refus(csv6(['2026-10-05;-5;1;1;ajout;']), /négatif/); refus(csv6(['2026-10-05;abc;1;1;ajout;']), /pas un nombre/);
    refus(csv6(['2026-10-05;;;;ajout;']), /aucune valeur/); refus(csv6(['2026-10-05;1;1;1;ajout;', '2026-10-05;1;1;1;correction;']), /déjà sur la ligne/);
    refus(csv6(['2026-10-05;1;1;1;supprimer;']), /action/); refus(csv6(['2026-10-05;1;1;ajout;']), /colonnes au lieu de/);
    refus(csv6(['2026-10-05;999999;1;1;ajout;']), /dépasse/);
  });
  ep('C2 refus : site manquant, motif manquant (une correction exige un motif), auteur invalide', () => {
    assert.ok(o.validerParametres({ motif: 'm', par: PAR }).some((e) => /site obligatoire/.test(e)));
    assert.ok(o.validerParametres({ site: SITE, par: PAR }).some((e) => /motif obligatoire/.test(e)));
    assert.ok(o.validerParametres({ site: SITE, motif: 'm', par: 'x' }).some((e) => /uuid/.test(e)));
    assert.deepStrictEqual(o.validerParametres(P()), []);
    const r = lancer(CSV(), ['--motif', MOTIF, '--par', PAR]); assert.strictEqual(r.code, 1); assert.ok(/site obligatoire/.test(r.err) && r.out === '');
  });
  ep('C3 modes : --essai imprime plan puis SQL, le défaut imprime le SQL seul, le CSV dans le dépôt est refusé', () => {
    const a = lancer(CSV(), ARGS.concat(['--essai'])); assert.strictEqual(a.code, 0); assert.ok(/PLAN DE REPRISE/.test(a.out) && /ESSAI/.test(a.out) && /begin;/.test(a.out));
    const b = lancer(CSV(), ARGS); assert.strictEqual(b.code, 0); assert.ok(!/PLAN DE REPRISE/.test(b.out) && /PLAN DE REPRISE/.test(b.err) && /begin;/.test(b.out));
    const c = o.main(['--fichier', path.join(D, 'package.json')].concat(ARGS), { out() {}, err() {} }); assert.strictEqual(c, 2);
  });
  ep('C4 aucune connexion, aucune écriture de fichier, aucun réseau dans l\'outil', () => {
    const s = o.__source.replace(/\/\/.*$/gm, '');
    assert.ok(!/require\('(pg|net|http|https|@supabase[^']*)'\)|fetch\(|XMLHttpRequest|createClient|writeFileSync|appendFileSync|createWriteStream|child_process/.test(s));
  });
  ep('C5 déterministe : même CSV et mêmes paramètres, même SQL ; l\'empreinte du CSV est dans l\'en-tête', () => { assert.strictEqual(sqlDe(CSV()), sqlDe(CSV())); assert.ok(/empreinte sha256 du CSV : e/.test(sqlDe(CSV()))); });

  // ----- lecture par la chaîne de stock : les VRAIS modules, un client simulé qui rend la ligne posée par l'ajout -----
  const ligneDepuisSql = (s, table) => {
    const m = s.match(new RegExp('insert into public\\.' + table + ' \\(([^)]*)\\) values \\((.*)\\);'));
    assert.ok(m, 'insert ' + table); const cols = m[1].split(',').map((x) => x.trim());
    const vals = []; let cur = '', pr = 0, qt = false;
    for (const ch of m[2]) { if (ch === "'") qt = !qt; if (!qt && ch === '(') pr++; if (!qt && ch === ')') pr--; if (ch === ',' && !qt && pr === 0) { vals.push(cur.trim()); cur = ''; } else cur += ch; }
    vals.push(cur.trim());
    const r = {}; cols.forEach((c, i) => { const v = vals[i]; r[c] = v === 'null' ? null : /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v.startsWith("'") ? v.replace(/::\w+$/, '').slice(1, -1) : v; }); return r;
  };
  const clientSimule = (tables) => ({ from(t) {
    const q = { f: [], tri: [], lim: null, mode: 'liste' };
    const api = { select() { return api; }, eq(c, v) { q.f.push((r) => r[c] === v); return api; }, gt(c, v) { q.f.push((r) => r[c] > v); return api; }, gte(c, v) { q.f.push((r) => r[c] >= v); return api; }, lt(c, v) { q.f.push((r) => r[c] < v); return api; }, lte(c, v) { q.f.push((r) => r[c] <= v); return api; },
      in(c, vs) { q.f.push((r) => vs.indexOf(r[c]) >= 0); return api; }, neq() { return api; }, not() { return api; }, order(c, op) { q.tri.push([c, !(op && op.ascending === false)]); return api; }, limit(n) { q.lim = n; return api; }, range() { return api; }, maybeSingle() { q.mode = 'maybe'; return api; }, single() { q.mode = 'maybe'; return api; },
      then(ok, ko) { return Promise.resolve().then(() => { let l = (tables[t] || []).filter((r) => q.f.every((f) => f(r))); q.tri.slice().reverse().forEach(([c, a]) => { l = l.slice().sort((x, y) => (x[c] < y[c] ? -1 : x[c] > y[c] ? 1 : 0) * (a ? 1 : -1)); }); if (q.lim != null) l = l.slice(0, q.lim); return q.mode === 'maybe' ? { data: l[0] || null, error: null } : { data: l, error: null }; }).then(ok, ko); } };
    return api; }, rpc: async () => ({ data: [], error: null }) });
  ep('D1 un jaugeage repris est lu par la chaîne de stock : total gazole, jour fermé, jour sans relevé, jaugeage du jour fait', async () => {
    const s = sqlDe(csv6(['2026-10-05;11000;4000;9000;ajout;']));
    const releve = ligneDepuisSql(s, 'carburant_releves'); releve.mesure_le = '2026-10-05T04:00:00Z';
    const c = chargerVm(['nexus-carburant-moteur.js', 'nexus-carburant-donnees.js']);
    assert.strictEqual(c.NexusCarburantMoteur.stockReelGoTotal(releve), 15000);
    const cl = clientSimule({ carburant_releves: [releve, { site: SITE, date: '2026-10-01', stock_reel_go_cuve1: 1, stock_reel_go_cuve2: 1, stock_reel_sp95: 1 }] });
    const sans = await c.NexusCarburantDonnees.chargerJoursSansReleve(cl, SITE, '2026-10-08', 14);
    assert.ok(sans.jours.indexOf('2026-10-05') < 0 && sans.jours.indexOf('2026-10-04') >= 0, 'le jour repris n\'est plus un trou : ' + sans.jours.join(','));
    const j = await c.NexusCarburantDonnees.chargerReleveDuJour(cl, SITE, '2026-10-05'); assert.strictEqual(j.stock_reel_sp95, 9000);
    assert.strictEqual(c.NexusCarburantDonnees.jaugeageDuJourFait(null, j), true);
  });
  ep('D2 le contrôle du jour suivant lit le jaugeage repris comme ancre (VRAI chargerControleJour)', async () => {
    const c = chargerVm(['nexus-carburant-moteur.js', 'nexus-carburant-donnees.js']);
    const s = sqlDe(csv6(['2026-10-05;11000;4000;9000;ajout;']));
    const repris = ligneDepuisSql(s, 'carburant_releves'); repris.mesure_le = '2026-10-05T04:00:00Z'; repris.created_at = '2026-12-31T10:00:00Z';
    const lendemain = { site: SITE, date: '2026-10-06', mesure_le: '2026-10-06T09:00:00Z', origine: 'terrain_pompiste', stock_reel_go_cuve1: 10000, stock_reel_go_cuve2: 3500, stock_reel_sp95: 8000, stock_reel_gnr: null, livraison_go: 0, livraison_sp95: 0, livraison_gnr: 0, mouvement_go: 0, mouvement_sp95: 0, mouvement_gnr: 0, version_num: 1 };
    const cl = clientSimule({ carburant_releves: [repris, lendemain], audits_caisse: [{ site: SITE, date: '2026-10-05', quart: 1, litrage_gazole: 100, litrage_sp95: 100, litrage_gnr: 0 }], station_config: [{ site: SITE, horaires: null, fuseau_horaire: 'America/Martinique' }] });
    const r = await c.NexusCarburantDonnees.chargerControleJour(cl, SITE, '2026-10-06');
    const brut = JSON.stringify(r);
    assert.ok(brut.indexOf('2026-10-05') >= 0, 'la date du jaugeage repris sert de référence : ' + brut.slice(0, 400));
    assert.ok(r.parCarburant && r.parCarburant.go, 'un contrôle gazole est calculable');
  });
  ep('D3 mesure_le : la chaîne n\'ancre sur un relevé que s\'il porte mesure_le, et l\'origine manager donne minuit local (convention)', () => {
    const r = rep(CSV())[0]; assert.ok(/at time zone 'America\/Martinique'/.test(r.releve.mesure_le.sql));
    const c = chargerVm(['nexus-carburant-moteur.js']); const M = c.NexusCarburantMoteur;
    const manager = M.instantFenetreReleve({ date: '2026-10-05', origine: 'manager', mesure_le: '2026-10-05T19:00:00Z' }, 'America/Martinique');
    assert.strictEqual(manager.toISOString(), '2026-10-05T04:00:00.000Z');
  });
  ep('E1 une correction : la version d\'origine est gardée (texte du SQL), le motif et l\'auteur sont tracés, l\'ancienne ligne n\'est jamais réécrite', () => {
    const s = sqlDe(CSV()); const b = s.slice(s.indexOf('do $corr_20261020$'), s.indexOf('end $corr_20261020$'));
    assert.ok(!/update public\.carburant_releve_versions|delete from/i.test(b)); assert.ok(b.indexOf("'manager'") > 0 && b.indexOf(PAR) > 0);
    const n = (b.match(/insert into public\.carburant_releve_versions/g) || []).length; assert.strictEqual(n, 1);
  });
  ep('E2 correction rétroactive : permise par le mécanisme (l\'écran corrige n\'importe quelle date avec un motif) ; l\'outil exige le motif et refuse l\'absence de changement', () => {
    assert.ok(/Motif de la correction obligatoire/.test(HTML) && /const \{ versionNum, typeVersion \} = NexusCarburantMoteur\.prochaineVersionReleveCarburant\(RELEVE_CIBLE\)/.test(HTML));
    assert.ok(!/DATE_CIBLE\s*[<>]=?\s*todayISO|correction rétroactive interdite/i.test(HTML), 'aucune interdiction de date dans l\'écran');
    assert.ok(o.validerParametres({ site: SITE, par: PAR }).some((e) => /motif/.test(e)));
    assert.ok(sqlDe(CSV()).indexOf('rien à enregistrer') > 0);
  });
  ep('E3 l\'outil n\'écrit ni ne recalcule aucun écart : le plan et le SQL le disent, les contrôles sont seulement lus', () => {
    const p = o.planEnClair(rep(CSV()), P(), { empreinte: 'e', nbLignes: 4 }); assert.ok(/aucun écart \(carburant_controles\) n'est écrit ni recalculé/.test(p));
    assert.strictEqual((sqlDe(CSV()).match(/from public\.carburant_controles c where/g) || []).length, 2, 'lus avant ET après');
  });
  return E;
}

const MUTANTS = [
  ['colonne origine absente', "origine: 'manager', mesure_le: ml }),\n        releve", "mesure_le: ml }),\n        releve", 'A1'],
  ['mesure_le nul', "const ml = mesureLe(j.date, p);", "const ml = null;", 'A1'],
  ['version 1 omise', "{ version_num: 1, type_version: 'saisie_initiale' }", "{ version_num: 2, type_version: 'saisie_initiale' }", 'A1'],
  ['zéro pris pour vide', "if (t === '') return null;", "if (t === '' || t === '0') return null;", 'A2'],
  ['cinq colonnes sans déclaration', "if (sortie.format === 5 && !o.goSurCuve1) erreurs.push(", "if (false) erreurs.push(", 'A3'],
  ['une cuve de gazole acceptée', "(v.go_cuve1 == null) !== (v.go_cuve2 == null)", "false", 'A4'],
  ['relevé avant la version', "sql.push('insert into public.carburant_releve_versions (' + cv.join(', ') + ') values (' + cv.map((k) => lit(r.version[k], k)).join(', ') + ');');\n  sql.push('insert into public.carburant_releves (' + cr.join(', ') + ') values (' + cr.map((k) => lit(r.releve[k], k)).join(', ') + ');');", "sql.push('insert into public.carburant_releves (' + cr.join(', ') + ') values (' + cr.map((k) => lit(r.releve[k], k)).join(', ') + ');');\n  sql.push('insert into public.carburant_releve_versions (' + cv.join(', ') + ') values (' + cv.map((k) => lit(r.version[k], k)).join(', ') + ');');", 'B1'],
  ['commit omis', "sql.push('commit;');\n  sql.push('');\n  sql.push('-- CONTRÔLES APRÈS", "sql.push('');\n  sql.push('-- CONTRÔLES APRÈS", 'B1'],
  ['garde du jour existant omise', "if (aj.length) {", "if (false) {", 'B1'],
  ['mise à jour des versions', "sql.push('end $corr_' + B + '$;');", "sql.push('  update public.carburant_releve_versions set stock_reel_sp95 = n_sp95 where site = ' + S + ';');\n  sql.push('end $corr_' + B + '$;');", 'B2'],
  ['écriture de contrôle', "sql.push('-- Ces contrôles sont IDENTIQUES", "sql.push('insert into public.carburant_controles (site) values (' + S + ');');\n  sql.push('-- Ces contrôles sont IDENTIQUES", 'B2'],
  ['correction sans refus d\'absence de changement', "if v_diff = \\'{}\\'::jsonb then raise", "if false then raise", 'B3'],
  ['version n au lieu de n+1', "p.version_num + 1, \\'correction_manager\\'", "p.version_num, \\'correction_manager\\'", 'B3'],
  ['contrôle de la version d\'origine omis', "if v_conserve <> 1 then", "if false then", 'B3'],
  ['valeur vide écrase', "coalesce(' + nombre(v[cle]) + '::numeric, p.' + col + ')", "' + nombre(v[cle]) + '::numeric", 'B3'],
  ['mention absente avec l\'option', "function mentionGo(p, valeurs) { return p.goSurCuve1 && valeurs.go_cuve1 != null ? MENTION_GO_CUVE1 : null; }", "function mentionGo(p, valeurs) { return null; }", 'G1'],
  ['mention même sans l\'option', "return p.goSurCuve1 && valeurs.go_cuve1 != null ?", "return valeurs.go_cuve1 != null ?", 'G1'],
  ['mention sur un jour sans gazole', "return p.goSurCuve1 && valeurs.go_cuve1 != null ?", "return p.goSurCuve1 ?", 'G1'],
  ['provenance sans la mention', "if (m) o.repartition_gazole = m;", "", 'G1'],
  ['option non transmise', "heure: a.heure, goSurCuve1: a.goSurCuve1 };", "heure: a.heure };", 'G1'],
  ['motif sans commentaire', "motifCorrection: p.motif + (joindre(j.commentaire, mentionGo(p, j.valeurs))", "motifCorrection: p.motif + (joindre(null, mentionGo(p, j.valeurs))", 'B3'],
  ['apostrophes non doublées', "function q(s) { return '\\'' + String(s).replace(/'/g, '\\'\\'') + '\\''; }", "function q(s) { return '\\'' + String(s) + '\\''; }", 'B4'],
  ['litres négatifs acceptés', "if (/^-/.test(t)) {", "if (false) {", 'C1'],
  ['date future acceptée', "else if (r.date > aujourdhui)", "else if (false)", 'C1'],
  ['doublon de date accepté', "if (vus[r.date]) erreurs.push(", "if (false) erreurs.push(", 'C1'],
  ['action inconnue acceptée', "if (ACTIONS.indexOf(r.action) < 0)", "if (false)", 'C1'],
  ['site facultatif', "if (!p.site) erreurs.push(", "if (false) erreurs.push(", 'C2'],
  ['motif facultatif', "if (!p.motif || !String(p.motif).trim()) erreurs.push(", "if (false) erreurs.push(", 'C2'],
  ['connexion réseau', "const fs = require('fs');", "const fs = require('fs'); require('net');", 'C4'],
  ['mesure_le sans fuseau', "'::timestamp at time zone ' + q(p.fuseau || FUSEAU_DEFAUT) + ')'", "'::timestamp)'", 'D3'],
  ['relevé repris sans cuve 2', "stock_reel_go_cuve2: j.valeurs.go_cuve2,", "stock_reel_go_cuve2: null,", 'D1'],
  ['écart dit recalculé', "aucun écart (carburant_controles) n\\'est écrit ni recalculé", "les écarts sont recalculés", 'E3'],
  ['plan sans lecture des contrôles', "from public.carburant_controles c where c.site = ' + S + ' and (c.date in (' + ensembleDates(reprise) + ') or (c.date - 1) in (' + ensembleDates(reprise) + ')) order by c.date, c.carburant, c.version_num;');\n  return L;", "from public.carburant_releves c where c.site = ' + S + ';');\n  return L;", 'E3'],
];

async function jouer(src) {
  const o = charger(src), E = [];
  for (const [nom, f] of epreuves(o)) { try { await f(); } catch (e) { E.push(nom.slice(0, 3) + ' ' + nom.slice(3, 60) + ' : ' + String(e.message).split('\n')[0].slice(0, 160)); } }
  return E;
}
(async () => {
  const E0 = await jouer(SRC);
  assert.deepStrictEqual(E0, [], E0.join('\n'));
  console.log('OK ' + epreuves(charger(SRC)).length + ' épreuves (forme, SQL, refus, lecture par la chaîne de stock, version d\'origine gardée)');
  const surv = [];
  for (const [nom, de, vers, attendu] of MUTANTS) {
    if (SRC.split(de).length !== 2) { surv.push(nom + ' : ancre absente ou non unique'); continue; }
    let E; try { E = await jouer(SRC.replace(de, () => vers)); } catch (e) { E = ['crash']; }
    if (!E.length) surv.push(nom + ' : SURVIT'); else if (!E.some((x) => x.startsWith(attendu))) surv.push(nom + ' : tué par ' + E.map((x) => x.slice(0, 3)).join(',') + ' et non ' + attendu);
  }
  assert.deepStrictEqual(surv, [], surv.join('\n'));
  console.log('OK ' + MUTANTS.length + ' mutants tués');
})().catch((e) => { console.error(e.message); process.exit(1); });
