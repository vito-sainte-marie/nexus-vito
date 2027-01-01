'use strict';
// REPRISE-RECEPTIONS-CARBURANT, mode --rattacher-reference : épreuves. L'outil GÉNÈRE du SQL, il n'a aucune connexion. Données FICTIVES (Station A fictive).
// PROUVE : la forme du SQL (UN SEUL UPDATE, gardes, exactement une ligne, contrôles avant et après, retour arrière), les refus, la casse conservée, l'absence d'identité de service
// par défaut et les deux refus croisés selon le mode de la visite, puis, avec le VRAI script de revalorisation du lot D sur son port en mémoire, que la clé (date, référence, carburant)
// ne désigne rien avant et exactement une ligne par carburant après. NE PROUVE PAS : l'exécution par PostgreSQL (aucune base : Guardian la mesure sur Test). Règle 12.10 : une règle, un mutant.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');
const D = __dirname;
const FICHIER = path.join(D, 'outils', 'reprise-receptions-carburant.js');
const SRC = fs.readFileSync(FICHIER, 'utf8');
function charger(texte) { const m = new Module(FICHIER, module); m.filename = FICHIER; m.paths = Module._nodeModulePaths(path.dirname(FICHIER)); m._compile(texte, FICHIER); Object.defineProperty(m.exports, '__source', { value: texte }); return m.exports; }
const SITE = 'station-a-fictive', AUTRE = 'station-b-fictive';
const PAR = '11111111-1111-4111-8111-111111111111', PAR_NOM = 'Manager Fictif', MOTIF = 'Référence du bon rattachée (fictif)';
const VISITE = '33333333-3333-4333-8333-333333333333';
const MAINT = new Date('2026-12-31T10:00:00Z');
const EN = 'date;bl;facture;go_l;sp95_l;commentaire';
const csv1 = (l) => [EN, l].join('\n') + '\n';
const CSV = () => csv1('2026-11-23;BL-Fictif-0042;FA-F-1;;;note fictive');
const ARGS = ['--rattacher-reference', '--visite', VISITE, '--site', SITE, '--motif', MOTIF, '--par', PAR, '--par-nom', PAR_NOM];

function epreuves(o) {
  const E = [], ep = (nom, f) => E.push([nom, f]);
  const P = (x) => Object.assign({ site: SITE, motif: MOTIF, par: PAR, parNom: PAR_NOM, visite: VISITE }, x || {});
  const lu = (t) => o.lireCsvRattachement(t, { maintenant: MAINT });
  const sqlDe = (t, p) => { const l = lu(t || CSV()); assert.deepStrictEqual(l.erreurs, [], l.erreurs.join(' | ')); return o.genererRattachement(l.ligne, P(p), { empreinte: 'e' }); };
  const lancer = (texte, args) => {
    const f = path.join(D, 'outils', 'exemple-tmp-rattacher-' + process.pid + '.csv'); fs.writeFileSync(f, texte);
    const out = [], err = [];
    try { const code = o.main(['--fichier', f].concat(args), { out: (s) => out.push(s), err: (s) => err.push(s), maintenant: MAINT }); return { code, out: out.join('\n'), err: err.join('\n') }; } finally { fs.unlinkSync(f); }
  };
  const sansCommentaires = (s) => s.replace(/--.*$/gm, '');

  ep('R1 forme : UN SEUL UPDATE, sur la seule colonne de la référence, par identifiant et site, référence vide exigée, ligne comptée, une transaction', () => {
    const s = sansCommentaires(sqlDe());
    assert.strictEqual((s.match(/\bupdate\s+public\./gi) || []).length, 1); assert.ok(!/\b(insert\s+into|delete\s+from|truncate)\b/i.test(s));
    const u = s.match(/update public\.carburant_reception_visites set ([^;]*);/)[1];
    assert.ok(/^bon_livraison_reference = 'BL-Fictif-0042' where id = '33333333-3333-4333-8333-333333333333'::uuid and site = 'station-a-fictive' and \(bon_livraison_reference is null or btrim\(bon_livraison_reference\) = ''\)$/.test(u), u);
    assert.ok(/get diagnostics v_n = row_count;/.test(s) && /if v_n <> 1 then raise exception 'rattacher_reference : % visite\(s\) modifiée\(s\) au lieu d''UNE seule/.test(s));
    assert.strictEqual((s.match(/^begin;/gm) || []).length, 1); assert.strictEqual((s.match(/^commit;/gm) || []).length, 1);
    assert.ok(s.indexOf('begin;') < s.indexOf('update public.') && s.indexOf('update public.') < s.indexOf('commit;'));
  });
  ep('R2 contrôles avant ET après : la visite, la référence sur le site, la résolution de la clé du lot D (égalité stricte), les lignes', () => {
    const t = sqlDe(), i = t.indexOf('begin;'); const avant = t.slice(0, i), apres = t.slice(t.indexOf('commit;'));
    [avant, apres].forEach((b) => { assert.strictEqual((b.match(/^select /gm) || []).length, 4); assert.ok(/v\.bon_livraison_reference = 'BL-Fictif-0042'/.test(b) && /upper\(btrim\(bon_livraison_reference\)\) = upper\(btrim\('BL-Fictif-0042'\)\)/.test(b) && /group by v\.date_visite, l\.carburant/.test(b)); });
    assert.ok(/count\(\*\) as lignes_retenues from public\.carburant_reception_visites v join public\.carburant_reception_visite_lignes l on l\.visite_id = v\.id where v\.site = 'station-a-fictive' and v\.date_visite = '2026-11-23'::date and v\.bon_livraison_reference = 'BL-Fictif-0042' and v\.statut not in \('en_cours', 'annulee_doublon'\) group by/.test(avant) && /AUCUNE ligne/.test(avant) && /lignes_retenues = 1 pour chaque carburant/.test(apres));
  });
  ep('R3 gardes SQL : site, visite du site, date, statut retenu, référence vide (jamais de remplacement), aucune autre visite du site, au moins une ligne', () => {
    const s = sqlDe();
    ['site inconnu', 'visite inconnue pour ce site', 'la visite est datée du', 'visite non retenue', 'jamais de remplacement', 'autre(s) visite(s) du site portent déjà cette référence', "la visite n''a aucune ligne"].forEach((m) => assert.ok(s.indexOf(m) > 0, m));
    assert.ok(/v\.date_visite <> '2026-11-23'::date/.test(s) && /v\.statut in \('en_cours', 'annulee_doublon'\)/.test(s) && /id <> '33333333/.test(s) && /for update;/.test(s));
    assert.ok(/and id <> '33333333-3333-4333-8333-333333333333'::uuid and statut <> 'annulee_doublon' and upper\(btrim\(bon_livraison_reference\)\) = upper\(btrim\('BL-Fictif-0042'\)\);/.test(s) && (s.match(/statut <> 'annulee_doublon' and upper/g) || []).length === 4);
    assert.ok(/if not \(v\.bon_livraison_reference is null or btrim\(v\.bon_livraison_reference\) = ''\) then raise exception/.test(s));
    assert.ok(/if v_n <> 0 then raise exception 'rattacher_reference : % autre/.test(s) && /if v_lignes = 0 then raise exception/.test(s));
    assert.ok(/select \* into v from public\.carburant_reception_visites where id = '33333333-3333-4333-8333-333333333333'::uuid and site = 'station-a-fictive' for update;/.test(s));
  });
  ep('R4 identité de service : AUCUN set_config par défaut ; refus SQL d\'une visite en mode regularisation sans l\'option ; avec l\'option, set_config posé ET refus d\'une visite qui n\'est pas en regularisation', () => {
    const d = sqlDe(); assert.ok(!/set_config/.test(sansCommentaires(d)));
    assert.ok(/v\.mode_saisie = 'regularisation' and not false then raise exception 'rattacher_reference : visite en mode regularisation : regénérer avec --identite-service/.test(d));
    assert.ok(/v\.mode_saisie <> 'regularisation' and false then/.test(d));
    const a = sqlDe(null, { identiteService: true }); assert.ok(/select set_config\('request\.jwt\.claims', '\{"role":"service_role"\}', true\);/.test(a));
    assert.ok(/v\.mode_saisie = 'regularisation' and not true then/.test(a) && /v\.mode_saisie <> 'regularisation' and true then raise exception 'rattacher_reference : visite en mode % : --identite-service est inutile/.test(a));
    assert.ok(a.indexOf('set_config') < a.indexOf('do $rattacher$'));
  });
  ep('R5 la référence est écrite TELLE QUELLE : espaces des extrémités retirés, casse et espaces internes conservés', () => {
    const s = sqlDe(csv1('2026-11-23;  bl-MiXte 0042  ;;;;'));
    assert.ok(s.indexOf("bon_livraison_reference = 'bl-MiXte 0042' where") > 0 && s.indexOf('BL-MIXTE') < 0);
    assert.ok(sqlDe(csv1("2026-11-23;BL-O'Fictif;;;;")).indexOf("'BL-O''Fictif'") > 0);
  });
  ep('R6 refus du CSV : en-têtes, aucune ligne, plus d\'une ligne, date invalide ou future, référence vide, litres présents, caractère de contrôle', () => {
    const r = (t, re) => { const l = lu(t); assert.ok(l.erreurs.some((e) => re.test(e)) && l.ligne === null, re + ' : ' + l.erreurs.join('|')); };
    r('date;x\n1;2\n', /en-têtes attendus/); r(EN + '\n', /aucune ligne/); r(csv1('2026-11-23;B1;;;;') + '2026-11-24;B2;;;;\n', /une seule ligne/);
    r(csv1('2026-02-30;B1;;;;'), /date invalide/); r(csv1('2027-01-05;B1;;;;'), /futur/); r(csv1('2026-11-23;;;;;'), /référence du bon/);
    r(csv1('2026-11-23;B1;;100;;'), /doivent rester vides/); r(csv1('2026-11-23;B1;;;50;'), /doivent rester vides/); r(csv1('2026-11-23;B1;;;'), /colonnes au lieu de/);
    r('', /fichier vide/);
  });
  ep('R7 refus des paramètres : site, motif, auteur, --visite manquante ou non uuid, options sans sens dans ce mode ; --visite seule refusée', () => {
    const v = (x) => o.validerRattachement(Object.assign(P(), x));
    assert.deepStrictEqual(v({}), []);
    assert.ok(v({ site: null }).some((e) => /site obligatoire/.test(e))); assert.ok(v({ motif: '' }).some((e) => /motif/.test(e))); assert.ok(v({ par: null }).some((e) => /--par/.test(e)));
    assert.ok(v({ visite: null }).some((e) => /obligatoire/.test(e)) && v({ visite: null }).length === 1); assert.ok(v({ visite: 'abc' }).some((e) => /uuid/.test(e)));
    assert.ok(v({ quantiteMesuree: 'egale-bl' }).some((e) => /--quantite-mesuree/.test(e))); assert.ok(v({ serie: 'x' }).some((e) => /--serie/.test(e)));
    const r = lancer(CSV(), ['--visite', VISITE, '--site', SITE, '--motif', MOTIF, '--par', PAR, '--par-nom', PAR_NOM]); assert.strictEqual(r.code, 2); assert.ok(/--rattacher-reference/.test(r.err));
    const s = lancer(CSV(), ARGS.filter((x, i, a) => !(x === '--site' || a[i - 1] === '--site'))); assert.strictEqual(s.code, 1); assert.ok(/site obligatoire/.test(s.err) && s.out === '');
    const m = lancer(CSV(), ARGS.concat(['--quantite-mesuree', 'egale-bl'])); assert.strictEqual(m.code, 1);
  });
  ep('R8 modes : --essai imprime le plan puis le SQL, le défaut le SQL seul ; le CSV dans le dépôt est refusé ; aucune connexion ni écriture de fichier', () => {
    const a = lancer(CSV(), ARGS.concat(['--essai'])); assert.strictEqual(a.code, 0); assert.ok(/PLAN RATTACHER-REFERENCE/.test(a.out) && /ESSAI/.test(a.out) && /begin;/.test(a.out));
    const b = lancer(CSV(), ARGS); assert.strictEqual(b.code, 0); assert.ok(!/PLAN RATTACHER/.test(b.out) && /PLAN RATTACHER/.test(b.err) && /begin;/.test(b.out));
    assert.strictEqual(o.main(['--fichier', path.join(D, 'package.json')].concat(ARGS), { out() {}, err() {} }), 2);
    const src = o.__source.replace(/\/\/.*$/gm, ''); assert.ok(!/require\('(pg|net|http|https|@supabase[^']*)'\)|fetch\(|XMLHttpRequest|createClient|writeFileSync|appendFileSync|createWriteStream|child_process/.test(src));
    assert.ok(!/[\u2014\u2013]/.test(a.out));
  });
  ep('R9 retour arrière : UN SEUL UPDATE remet la référence à NULL seulement si elle vaut exactement la valeur posée ; mêmes gardes de site, date, mode', () => {
    const s = sqlDe(null, { retour: true }); const c = sansCommentaires(s);
    assert.strictEqual((c.match(/\bupdate\s+public\./gi) || []).length, 1);
    assert.ok(/set bon_livraison_reference = null where id = '33333333-3333-4333-8333-333333333333'::uuid and site = 'station-a-fictive' and bon_livraison_reference = 'BL-Fictif-0042';/.test(c));
    assert.ok(/get diagnostics v_n = row_count;/.test(c) && /la référence actuelle \(%\) n''est pas celle à retirer/.test(c) && /visite inconnue pour ce site/.test(c) && /v\.mode_saisie = 'regularisation' and not false/.test(c));
    assert.ok(!/jamais de remplacement/.test(c));
  });

  // ----- bout en bout avec le VRAI script du lot D sur son port en mémoire -----
  const R = require('./outils/revaloriser-couts-carburant.js');
  const monde = () => ({ audits_caisse: [], carburant_tarifs_achat: [], carburant_reception_mesures: [], carburant_stock_references: [], carburant_stock_reference_lignes: [], station_config: [], carburant_cout_revalorisations: [],
    carburant_reception_visites: [{ id: VISITE, site: SITE, date_visite: '2026-11-23', statut: 'terminee', mode_saisie: 'temps_reel', bon_livraison_reference: null, idempotency_key: 'cle-fictive' },
      { id: 'v-autre', site: SITE, date_visite: '2026-11-10', statut: 'terminee', mode_saisie: 'temps_reel', bon_livraison_reference: 'BL-AUTRE', idempotency_key: 'cle-autre' }],
    carburant_reception_visite_lignes: [{ id: 'l-go', visite_id: VISITE, site: SITE, carburant: 'go', quantite_bl_l: 10000, cout_achat_par_litre: 1.5 }, { id: 'l-sp', visite_id: VISITE, site: SITE, carburant: 'sp95', quantite_bl_l: 8000, cout_achat_par_litre: 1.6 }] });
  // Applique au monde ce que le SQL dit : le UPDATE lu dans le texte généré, avec ses conditions (modèle du SQL : l'exécution réelle est mesurée par Guardian).
  const appliquer = (T, sql) => {
    const c = sql.replace(/--.*$/gm, ''); const m = c.match(/update public\.carburant_reception_visites set bon_livraison_reference = (null|'(?:[^']|'')*') where id = '([0-9a-f-]+)'::uuid and site = '([^']+)'( and bon_livraison_reference = '((?:[^']|'')*)')?/);
    assert.ok(m, 'UPDATE lisible'); const val = m[1] === 'null' ? null : m[1].slice(1, -1).replace(/''/g, "'"); let n = 0;
    T.carburant_reception_visites.forEach((v) => { if (v.id === m[2] && v.site === m[3] && (m[5] !== undefined ? v.bon_livraison_reference === m[5].replace(/''/g, "'") : (v.bon_livraison_reference == null || String(v.bon_livraison_reference).trim() === ''))) { v.bon_livraison_reference = val; n++; } });
    return n;
  };
  const LOT = (ref) => ['lot;cible;carburant;date;bon_livraison_reference;cout_5_decimales;vente;source;reference_piece;reference_tarif;date_achat;motif', 'LOT-F;ligne;go;2026-11-23;' + ref + ';1,52345;;facture;FACT-F-1;;;Coût de la facture', 'LOT-F;ligne;sp95;2026-11-23;' + ref + ';1,61000;;facture;FACT-F-1;;;Coût de la facture'].join('\n') + '\n';
  const planifier = (T, ref) => { const l = R.lireCsv(LOT(ref)); assert.deepStrictEqual(l.erreurs, []); return R.planifier(T, SITE, l.lignes); };
  ep('R10 bout en bout : avant, la clé du lot D ne désigne aucune ligne ; après le SQL, elle désigne exactement une ligne par carburant et la revalorisation s\'applique (trace au ligne_id)', async () => {
    const T = monde(); assert.ok(planifier(T, 'BL-Fictif-0042').erreurs.length === 2 && planifier(T, 'BL-Fictif-0042').erreurs.every((e) => /désigne 0 ligne/.test(e)));
    assert.strictEqual(appliquer(T, sqlDe()), 1);
    const plan = planifier(T, 'BL-Fictif-0042'); assert.deepStrictEqual(plan.erreurs, []); assert.strictEqual(plan.operations.length, 2);
    const port = R.portMemoire(T);
    await port.transaction(async (tx) => { for (const op of plan.operations) await tx.appeler('carburant_revaloriser_ligne', { site: SITE, ligne_id: op.ligne.id, cout: op.csv.cout, tarif_id: null, lot: op.csv.lot, auteur: R.AUTEUR, source: op.csv.source, reference_piece: op.csv.referencePiece, reference_tarif: null, motif: op.csv.motif }); return true; });
    const trace = port.etat().carburant_cout_revalorisations; assert.strictEqual(trace.length, 2); assert.deepStrictEqual(trace.map((x) => x.ligne_id).sort(), ['l-go', 'l-sp']);
  });
  ep('R11 casse conservée : une référence écrite en majuscules ne serait PAS retrouvée par le lot D (égalité stricte) ; la chaîne posée est celle du CSV', () => {
    const T = monde(); appliquer(T, sqlDe(csv1('2026-11-23;bl-mixte-0042;;;;')));
    assert.strictEqual(T.carburant_reception_visites[0].bon_livraison_reference, 'bl-mixte-0042');
    assert.deepStrictEqual(planifier(T, 'bl-mixte-0042').erreurs, []); assert.ok(planifier(T, 'BL-MIXTE-0042').erreurs.length === 2);
  });
  ep('R12 aucun effet de bord : seule la référence de la visite change (statut, clé d\'idempotence, autre visite, lignes identiques)', () => {
    const T = monde(), avant = JSON.parse(JSON.stringify(T)); appliquer(T, sqlDe());
    const apres = JSON.parse(JSON.stringify(T)); apres.carburant_reception_visites[0].bon_livraison_reference = null;
    assert.deepStrictEqual(apres, avant);
  });
  ep('R13 jamais de remplacement et idempotence : un second passage ne touche aucune ligne (le SQL refuserait) ; une visite déjà référencée n\'est pas modifiée', () => {
    const T = monde(); assert.strictEqual(appliquer(T, sqlDe()), 1); assert.strictEqual(appliquer(T, sqlDe(csv1('2026-11-23;BL-Autre-9;;;;'))), 0);
    assert.strictEqual(T.carburant_reception_visites[0].bon_livraison_reference, 'BL-Fictif-0042');
    assert.strictEqual(appliquer(monde(), sqlDe(null, { site: AUTRE })), 0, 'visite d\'un autre site : aucune ligne');
  });
  ep('R14 retour : le SQL de retour remet la référence à NULL, une référence différente n\'est pas retirée, et la clé du lot D ne désigne plus rien', () => {
    const T = monde(); appliquer(T, sqlDe()); assert.strictEqual(appliquer(T, sqlDe(csv1('2026-11-23;AUTRE-REF;;;;'), { retour: true })), 0);
    assert.strictEqual(appliquer(T, sqlDe(null, { retour: true })), 1); assert.strictEqual(T.carburant_reception_visites[0].bon_livraison_reference, null);
    assert.ok(planifier(T, 'BL-Fictif-0042').erreurs.length === 2);
  });
  return E;
}

const MUTANTS = [
  ['UPDATE sans le site', "' and site = ' + S + ' and ' + CONDITION_REF_VIDE + ';'", "' and ' + CONDITION_REF_VIDE + ';'", 'R1'],
  ['UPDATE sans la condition référence vide', "' where id = ' + V + ' and site = ' + S + ' and ' + CONDITION_REF_VIDE + ';');", "' where id = ' + V + ' and site = ' + S + ';');", 'R1'],
  ['comptage de la ligne absent', "sql.push('  get diagnostics v_n = row_count;');", "sql.push('');", 'R1'],
  ['exactement une ligne non exigé', "if v_n <> 1 then raise exception \\'rattacher_reference : % visite(s)", "if false then raise exception \\'rattacher_reference : % visite(s)", 'R1'],
  ['contrôles après absents', "controlesRattachement(ligne, p, true, retour).forEach((x) => sql.push(x));", "", 'R2'],
  ['résolution du lot D absente', "L.push('select v.date_visite, l.carburant, count(*) as lignes_retenues", "L.push('select 1 -- lignes_retenues", 'R2'],
  ['garde de date absente', "sql.push('  if v.date_visite <> ' + D + ' then", "sql.push('  if false then", 'R3'],
  ['garde de statut absente', "if v.statut in (\\'en_cours\\', \\'annulee_doublon\\') then raise exception \\'rattacher_reference : visite non retenue", "if false then raise exception \\'rattacher_reference : visite non retenue", 'R3'],
  ['remplacement permis', "if not ' + CONDITION_REF_VIDE.replace(/bon_livraison_reference/g, 'v.bon_livraison_reference') + ' then raise", "if false then raise", 'R3'],
  ['autre visite du site non contrôlée', "if v_n <> 0 then raise exception \\'rattacher_reference : % autre(s)", "if false then raise exception \\'rattacher_reference : % autre(s)", 'R3'],
  ['doublon annulé compté', "' and id <> ' + V + ' and statut <> \\'annulee_doublon\\' and upper", "' and id <> ' + V + ' and upper", 'R3'],
  ['visite sans ligne acceptée', "if v_lignes = 0 then raise", "if false then raise", 'R3'],
  ['visite d\'un autre site', "select * into v from public.carburant_reception_visites where id = ' + V + ' and site = ' + S + ' for update;", "select * into v from public.carburant_reception_visites where id = ' + V + ' for update;", 'R3'],
  ['identité de service posée par défaut', "if (opt) sql.push('select set_config", "if (true) sql.push('select set_config", 'R4'],
  ['régularisation sans option acceptée', "if v.mode_saisie = \\'regularisation\\' and not ' + (opt ? 'true' : 'false') + ' then", "if false then", 'R4'],
  ['option à tort acceptée', "if v.mode_saisie <> \\'regularisation\\' and ' + (opt ? 'true' : 'false') + ' then", "if false then", 'R4'],
  ['référence en majuscules', "const S = q(p.site), V = q(String(p.visite).toLowerCase()) + '::uuid', REF = q(ligne.reference), D = q(ligne.date) + '::date', retour = !!p.retour", "const S = q(p.site), V = q(String(p.visite).toLowerCase()) + '::uuid', REF = q(ligne.reference.toUpperCase()), D = q(ligne.date) + '::date', retour = !!p.retour", 'R5'],
  ['plusieurs lignes acceptées', "if (brutes.length > 2) {", "if (false) {", 'R6'],
  ['litres acceptés', "if (r.go_l || r.sp95_l) erreurs.push(", "if (false) erreurs.push(", 'R6'],
  ['référence vide acceptée', "if (!r.bl) erreurs.push('ligne ' + n + ' : référence du bon (bl) obligatoire');\n  if (r.go_l", "if (false) erreurs.push('ligne ' + n + ' : référence du bon (bl) obligatoire');\n  if (r.go_l", 'R6'],
  ['date future acceptée', "else if (r.date > aujourdhui) erreurs.push('ligne ' + n + ' : date dans le futur');\n  if (!r.bl)", "else if (false) erreurs.push('ligne ' + n + ' : date dans le futur');\n  if (!r.bl)", 'R6'],
  ['--visite non exigée', "if (!p.visite) erreurs.push(", "if (false) erreurs.push(", 'R7'],
  ['--quantite-mesuree acceptée', "if (p.quantiteMesuree) erreurs.push('--quantite-mesuree n\\'a aucun sens", "if (false) erreurs.push('--quantite-mesuree n\\'a aucun sens", 'R7'],
  ['--visite seule acceptée', "if (a.visite && !a.rattacherReference) {", "if (false) {", 'R7'],
  ['connexion réseau', "const fs = require('fs');", "const fs = require('fs'); require('net');", 'R8'],
  ['retour sans l\'égalité exacte', "and bon_livraison_reference = ' + REF + ';');\n  else sql.push", "and bon_livraison_reference is not null;');\n  else sql.push", 'R9'],
];

async function jouer(src) {
  const o = charger(src), E = [];
  for (const [nom, f] of epreuves(o)) { try { await f(); } catch (e) { E.push(nom.slice(0, 3).trim() + ' ' + nom.slice(3, 60) + ' : ' + String(e.message).split('\n')[0].slice(0, 160)); } }
  return E;
}
(async () => {
  const E0 = await jouer(SRC);
  assert.deepStrictEqual(E0, [], E0.join('\n'));
  console.log('OK ' + epreuves(charger(SRC)).length + ' épreuves (forme, gardes, refus, identité de service, casse, bout en bout avec le script du lot D, retour)');
  const surv = [];
  for (const [nom, de, vers, attendu] of MUTANTS) {
    if (SRC.split(de).length !== 2) { surv.push(nom + ' : ancre absente ou non unique (' + (SRC.split(de).length - 1) + ')'); continue; }
    let E; try { E = await jouer(SRC.replace(de, () => vers)); } catch (e) { E = ['crash']; }
    if (!E.length) surv.push(nom + ' : SURVIT'); else if (!E.some((x) => x.startsWith(attendu))) surv.push(nom + ' : tué par ' + E.map((x) => x.slice(0, 3)).join(',') + ' et non ' + attendu);
  }
  assert.deepStrictEqual(surv, [], surv.join('\n'));
  console.log('OK ' + MUTANTS.length + ' mutants tués');
})().catch((e) => { console.error(e.message); process.exit(1); });
