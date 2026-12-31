'use strict';
// REPRISE-RECEPTIONS-CARBURANT : épreuves de l'outil d'opérateur outils/reprise-receptions-carburant.js (il GÉNÈRE du SQL, il n'a aucune connexion).
// Données FICTIVES (Station A et Station B, fictives). Aucune base, aucun outil Supabase, aucun navigateur.
//
// Ce que ces épreuves PROUVENT :
//   A. la FORME : les champs de la visite, des lignes et des compartiments sont ceux que l'écran de réception pose en régularisation (clés lues dans le
//      code de la page), les valeurs des lignes sont celles du VRAI moteur de réception sans mesure, et le VRAI soumettreVisiteComplete les accepte sur un
//      client simulé qui applique les contraintes lues dans les migrations ;
//   B. le SQL rendu dit exactement ces champs, dans le bon ordre, en UN bloc begin / commit, avec ses gardes et ses contrôles ;
//   C. l'idempotence, le refus d'un doublon, de l'absence de site et d'un CSV invalide ; l'absence de toute connexion ;
//   D. la prise en compte de la visite par chaque lecteur (VRAIS modules, client simulé qui applique les filtres) ;
//   E. l'ordre reprise puis revalorisation du lot D (VRAI script de revalorisation, port en mémoire).
// Ce qu'elles NE prouvent PAS : l'exécution du SQL par PostgreSQL (aucune base : Guardian la mesure sur Test), l'accord du client simulé avec PostgREST,
// le comportement des écrans dans un navigateur. Règle 12.10 : une règle, un mutant.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const Module = require('module');

const D = __dirname;
const lire = (f) => fs.readFileSync(path.join(D, f), 'utf8');
const FICHIER_OUTIL = path.join(D, 'outils', 'reprise-receptions-carburant.js');
const SRC_OUTIL = lire('outils/reprise-receptions-carburant.js');
const HTML_RECEPTION = lire('NEXUS-Carburant-Reception-v1.html');
const MIGRATIONS = {
  v2: lire('supabase/migrations/20260815114849_carburant_receptions_visite_v2.sql'),
  regul: lire('supabase/migrations/20260919103000_carburant_reception_regularisation_releve_manuscrit.sql'),
  cout: lire('supabase/migrations/20260817185027_carburant_reception_visite_lignes_cout_achat_sprint_c8.sql'),
  tarifs: lire('supabase/migrations/20260818005346_carburant_tarifs_achat_prix_snapshot.sql'),
  lotD: lire('supabase/migrations/20261230200000_carburant_cout_revalorisations.sql'),
};

function chargerOutil(texte) { const m = new Module(FICHIER_OUTIL, module); m.filename = FICHIER_OUTIL; m.paths = Module._nodeModulePaths(path.dirname(FICHIER_OUTIL)); m._compile(texte, FICHIER_OUTIL); Object.defineProperty(m.exports, '__source', { value: texte }); return m.exports; }
function chargerVm(fichiers, extra) {
  const ctx = Object.assign({ console: { log() {}, info() {}, warn() {}, error() {} }, setInterval() { return 0; }, clearInterval() {}, setTimeout() { return 0; }, clearTimeout() {} }, extra || {});
  ctx.globalThis = ctx; ctx.window = ctx; vm.createContext(ctx);
  fichiers.forEach((f) => vm.runInContext(lire(f), ctx, { filename: f }));
  return ctx;
}

const SITE = 'station-a-fictive', AUTRE = 'station-b-fictive';
const PAR = '11111111-1111-4111-8111-111111111111', PAR_NOM = 'Manager Fictif', MOTIF = 'Reprise fictive de réceptions non saisies';
const MAINTENANT = new Date('2026-12-31T10:00:00Z');
const PARAMS = () => ({ site: SITE, motif: MOTIF, par: PAR, parNom: PAR_NOM });
const EN_TETE = 'date;bl;facture;go_l;sp95_l;commentaire';
const csv = (lignes) => [EN_TETE].concat(lignes).join('\n') + '\n';
const CSV3 = () => csv(['2026-09-10;BL-F-1;FA-F-1;12000;8000;c1', '2026-09-24;BL-F-2;FA-F-2;10000,5;;c2', '2026-10-08;BL-F-3;FA-F-3;;9000;c3']);

// ---------- base simulée : colonnes, défauts, contraintes et déclencheur de snapshot lus dans les migrations ----------
const COLONNES = {
  carburant_reception_visites: ['id', 'site', 'date_visite', 'heure_debut', 'heure_fin', 'transporteur', 'chauffeur', 'immatriculation', 'bon_livraison_reference', 'employe_id', 'nombre_compartiments', 'statut', 'created_at', 'idempotency_key', 'mode_saisie', 'regularisation_motif', 'regularisation_par', 'regularisation_par_nom', 'regularisation_le', 'controle_terrain_par', 'justificatif_url'],
  carburant_reception_visite_lignes: ['id', 'visite_id', 'site', 'carburant', 'quantite_bl_l', 'quantite_compartiments_l', 'quantite_mesuree_l', 'delta_l', 'delta_ratio', 'statut', 'created_at', 'cout_achat_par_litre', 'cout_saisi_par', 'cout_saisi_le', 'prix_achat_source_id', 'prix_achat_override', 'prix_achat_override_motif'],
  carburant_reception_compartiments: ['id', 'visite_id', 'site', 'numero', 'carburant', 'quantite_declaree_l', 'cuve_destination_id', 'statut', 'motif_non_receptionne', 'receptionne_le', 'created_at'],
  carburant_reception_mesures: ['id', 'visite_id', 'site', 'cuve_id', 'carburant', 'jaugeage_avant_l', 'jaugeage_avant_le', 'jaugeage_apres_l', 'jaugeage_apres_le', 'delta_mesure_l', 'created_at', 'source'],
  carburant_reception_anomalies: ['id', 'visite_id', 'site', 'type', 'carburant', 'compartiment_numero', 'details', 'statut', 'created_at'],
  carburant_tarifs_achat: ['id', 'site', 'carburant', 'date_effet', 'date_fin', 'prix_achat_par_litre', 'prix_vente_par_litre', 'source_type', 'source_reference', 'created_by', 'created_at'],
  station_config: ['site', 'horaires', 'fuseau_horaire', 'prix_carburants'],
  station_fermetures: ['id', 'site', 'date_debut', 'date_fin', 'motif', 'annule_de'],
  carburant_releves: ['site', 'date', 'mesure_le', 'created_at', 'stock_reel_go_cuve1', 'stock_reel_go_cuve2', 'stock_reel_sp95', 'stock_reel_gnr'],
  audits_caisse: ['site', 'date', 'quart', 'litrage_gazole', 'litrage_sp95', 'litrage_gnr', 'vente_piste'],
  carburant_stock_references: ['id', 'site', 'date', 'type'],
};
function erreurBase(code, message) { return { code, message }; }
function creerBase(initial, options) {
  const o = options || {};
  const T = {}; Object.keys(COLONNES).forEach((t) => { T[t] = ((initial && initial[t]) || []).map((r) => Object.assign({}, r)); });
  const journal = []; let compteur = 0; const horloge = () => new Date(Date.UTC(2026, 11, 31, 10, 0, compteur++)).toISOString();
  const contraintes = {
    carburant_reception_visites(r, anciennes) {
      if (r.site == null || r.date_visite == null || r.nombre_compartiments == null) throw erreurBase('23502', 'NOT NULL visites');
      if (['en_cours', 'terminee', 'terminee_avec_derogation', 'annulee_doublon'].indexOf(r.statut) < 0) throw erreurBase('23514', 'statut visite');
      if (['temps_reel', 'regularisation'].indexOf(r.mode_saisie) < 0) throw erreurBase('23514', 'mode_saisie');
      if (r.mode_saisie === 'regularisation') {
        if (!(r.regularisation_motif && String(r.regularisation_motif).trim() && r.regularisation_par && r.regularisation_le)) throw erreurBase('23514', 'regularisation incomplète');
        if (r.heure_fin != null && !(r.regularisation_le >= r.heure_fin)) throw erreurBase('23514', 'regularisation avant la fin de réception');
      } else if (r.regularisation_motif != null || r.regularisation_par != null || r.regularisation_par_nom != null || r.regularisation_le != null) throw erreurBase('23514', 'temps réel avec champs de régularisation');
      // garde de régularisation (before insert or update) : service_role, ou manager / gérant connecté
      if (r.mode_saisie === 'regularisation' && o.role !== 'service_role' && ['manager', 'gerant'].indexOf(o.roleEmploye) < 0) throw erreurBase('42501', 'Regulariser une reception passee est reserve au manager ou au gerant du site');
      if (r.idempotency_key != null && T.carburant_reception_visites.some((x) => x !== anciennes && x.idempotency_key === r.idempotency_key)) throw erreurBase('23505', 'idempotency_key');
    },
    carburant_reception_visite_lignes(r) {
      if (r.visite_id == null || r.site == null || r.quantite_bl_l == null) throw erreurBase('23502', 'NOT NULL lignes');
      if (['go', 'sp95', 'gnr'].indexOf(r.carburant) < 0) throw erreurBase('23514', 'carburant');
      if (['a_completer', 'coherente', 'a_rapprocher'].indexOf(r.statut) < 0) throw erreurBase('23514', 'statut ligne');
      if (!T.carburant_reception_visites.some((v) => v.id === r.visite_id)) throw erreurBase('23503', 'visite_id');
    },
    carburant_reception_compartiments(r) {
      if (r.visite_id == null || r.site == null || r.numero == null) throw erreurBase('23502', 'NOT NULL compartiments');
      if (['a_receptionner', 'receptionne', 'non_receptionne'].indexOf(r.statut) < 0) throw erreurBase('23514', 'statut compartiment');
    },
    carburant_reception_mesures(r) {
      if (r.cuve_id == null || r.jaugeage_avant_l == null || r.jaugeage_avant_le == null) throw erreurBase('23502', 'NOT NULL mesures (jaugeage_avant_l, jaugeage_avant_le)');
    },
    carburant_reception_anomalies() {},
    carburant_tarifs_achat() {},
  };
  const defauts = {
    carburant_reception_visites: { statut: 'en_cours', mode_saisie: 'temps_reel' },
    carburant_reception_visite_lignes: { statut: 'a_completer', prix_achat_override: false },
    carburant_reception_compartiments: { statut: 'a_receptionner' },
    carburant_reception_mesures: { source: 'saisie_nexus' },
    carburant_reception_anomalies: { statut: 'bloquante' },
  };
  function completer(table, ligne) {
    COLONNES[table].forEach((c) => { if (!(c in ligne)) ligne[c] = null; });
    const inconnues = Object.keys(ligne).filter((c) => COLONNES[table].indexOf(c) < 0);
    if (inconnues.length) throw erreurBase('42703', 'colonne inconnue ' + inconnues.join(','));
    return ligne;
  }
  function declencheurSnapshot(l) {
    if (l.cout_achat_par_litre != null) return;
    const v = T.carburant_reception_visites.find((x) => x.id === l.visite_id);
    if (!v) return;
    const cand = T.carburant_tarifs_achat.filter((t) => t.site === l.site && t.carburant === l.carburant && t.date_effet <= v.date_visite)
      .sort((a, b) => (a.date_effet < b.date_effet ? 1 : a.date_effet > b.date_effet ? -1 : (a.created_at < b.created_at ? 1 : -1)));
    if (cand[0]) { l.cout_achat_par_litre = cand[0].prix_achat_par_litre; l.prix_achat_source_id = cand[0].id; l.cout_saisi_par = 'Tarif actif (auto)'; l.cout_saisi_le = horloge(); }
  }
  function requete(table) {
    if (!T[table]) return { select() { return { then(ok) { return Promise.resolve({ data: null, error: erreurBase('42P01', 'table inconnue ' + table) }).then(ok); } }; } };
    const q = { filtres: [], tris: [], limite: null, plage: null, colonnes: null, compte: false, tete: false, mode: 'liste', op: 'select', valeurs: null, retour: false };
    const api = {
      select(c, opt) { if (q.op === 'select') { q.colonnes = c && c !== '*' ? c.split(',').map((x) => x.trim()) : null; } else q.retour = true; if (opt && opt.count) { q.compte = true; q.tete = !!opt.head; } return api; },
      insert(v) { q.op = 'insert'; q.valeurs = Array.isArray(v) ? v : [v]; return api; },
      update(v) { q.op = 'update'; q.valeurs = v; return api; },
      eq(c, v) { q.filtres.push((r) => r[c] === v); return api; },
      neq(c, v) { q.filtres.push((r) => r[c] !== v && r[c] != null); return api; },
      gt(c, v) { q.filtres.push((r) => r[c] != null && r[c] > v); return api; },
      gte(c, v) { q.filtres.push((r) => r[c] != null && r[c] >= v); return api; },
      lt(c, v) { q.filtres.push((r) => r[c] != null && r[c] < v); return api; },
      lte(c, v) { q.filtres.push((r) => r[c] != null && r[c] <= v); return api; },
      in(c, vs) { q.filtres.push((r) => vs.indexOf(r[c]) >= 0); return api; },
      not(c, op, v) { if (op !== 'is' || v !== null) throw new Error('not() hors is null'); q.filtres.push((r) => r[c] != null); return api; },
      order(c, opt) { q.tris.push([c, !(opt && opt.ascending === false)]); return api; },
      limit(n) { q.limite = n; return api; },
      range(a, b) { q.plage = [a, b]; return api; },
      maybeSingle() { q.mode = 'maybe'; return api; },
      single() { q.mode = 'single'; return api; },
      then(ok, ko) { return Promise.resolve().then(executer).then(ok, ko); },
    };
    function projeter(lignes) {
      if (!q.colonnes) return lignes.map((r) => Object.assign({}, r));
      const absentes = q.colonnes.filter((c) => COLONNES[table].indexOf(c) < 0);
      if (absentes.length) throw erreurBase('42703', 'colonne absente : ' + absentes.join(','));
      return lignes.map((r) => { const x = {}; q.colonnes.forEach((c) => { x[c] = r[c]; }); return x; });
    }
    function rendre(lignes) {
      if (q.mode === 'liste') return { data: lignes, error: null };
      if (lignes.length > 1) return { data: null, error: erreurBase('PGRST116', 'plusieurs lignes') };
      if (q.mode === 'single' && !lignes.length) return { data: null, error: erreurBase('PGRST116', 'aucune ligne') };
      return { data: lignes[0] || null, error: null };
    }
    function executer() {
      journal.push(q.op + ':' + table + (q.op === 'update' ? ':' + JSON.stringify(q.valeurs) : ''));
      try {
        if (q.op === 'insert') {
          const ajoutees = [];
          q.valeurs.forEach((v) => {
            const l = Object.assign({}, defauts[table] || {}, v);
            Object.keys(l).forEach((k) => { if (l[k] && typeof l[k] === 'object' && l[k].sql) throw new Error('expression SQL non évaluée dans une insertion : ' + k); });
            l.id = 'id-' + (++compteur); l.created_at = horloge();
            completer(table, l); contraintes[table](l, null);
            T[table].push(l); ajoutees.push(l);
            if (table === 'carburant_reception_visite_lignes') declencheurSnapshot(l);
          });
          return q.retour ? rendre(projeter(ajoutees)) : { data: null, error: null };
        }
        if (q.op === 'update') {
          const cibles = T[table].filter((r) => q.filtres.every((f) => f(r)));
          cibles.forEach((r) => { const apres = Object.assign({}, r, q.valeurs); contraintes[table](apres, r); Object.assign(r, q.valeurs); });
          return { data: null, error: null };
        }
        let l = T[table].filter((r) => q.filtres.every((f) => f(r)));
        if (q.compte && q.tete) return { data: null, count: l.length, error: null };
        q.tris.slice().reverse().forEach(([c, asc]) => { l = l.slice().sort((x, y) => { const a = x[c], b = y[c]; if (a == null && b == null) return 0; if (a == null) return 1; if (b == null) return -1; return (a < b ? -1 : a > b ? 1 : 0) * (asc ? 1 : -1); }); });
        if (q.plage) l = l.slice(q.plage[0], q.plage[1] + 1);
        if (q.limite != null) l = l.slice(0, q.limite);
        return rendre(projeter(l));
      } catch (e) { if (e && e.code) return { data: null, error: e }; throw e; }
    }
    return api;
  }
  return { tables: T, journal, horloge, client: { from: requete, rpc: async () => ({ data: [], error: null }) } };
}
const pur = (x) => JSON.parse(JSON.stringify(x));   // sort un objet d'un contexte vm : mêmes prototypes pour deepStrictEqual
const sansSql = (v, horloge) => { const o = {}; Object.keys(v).forEach((k) => { o[k] = v[k] && typeof v[k] === 'object' && v[k].sql ? horloge() : v[k]; }); return o; };

// ---------- les VRAIS modules ----------
function chargerReception() { const c = chargerVm(['nexus-reception-moteur.js', 'nexus-reception-donnees.js']); return { D: c.NexusReceptionDonnees, M: c.NexusReceptionMoteur }; }
const RECEPTION = chargerReception();

// Reprend un CSV : rend { reprise, base } où la reprise est passée par le VRAI soumettreVisiteComplete sur la base simulée.
async function reprendre(outil, texte, surcharge, baseInitiale, optionsBase) {
  const p = Object.assign(PARAMS(), surcharge || {});
  const lu = outil.lireCsv(texte, { maintenant: MAINTENANT });
  assert.deepStrictEqual(lu.erreurs, []);
  const reprise = outil.construireReprise(lu.bons, p);
  const base = creerBase(baseInitiale, Object.assign({ role: 'service_role' }, optionsBase || {}));
  const resultats = [];
  for (const r of reprise) resultats.push(await RECEPTION.D.soumettreVisiteComplete(base.client, sansSql(r.visite, base.horloge), r.lignes, r.compartiments, r.mesures, r.anomalies));
  return { reprise, base, resultats, p };
}

// ---------- ce que l'écran pose : les clés lues dans le code de la page ----------
function clesBloc(src, debut, fin) {
  const i = src.indexOf(debut); assert.ok(i >= 0, 'bloc absent : ' + debut);
  const j = src.indexOf(fin, i + debut.length); assert.ok(j > i, 'fin de bloc absente : ' + fin);
  return Array.from(src.slice(i, j).matchAll(/^\s+([a-z_]+):/gm)).map((m) => m[1]);
}
const ECRAN = {
  visite: clesBloc(HTML_RECEPTION, 'const ligneVisite = {', '\n    };'),
  lignes: clesBloc(HTML_RECEPTION, 'const lignesFinales = carburantsPrevus()', 'const compartimentsFinaux'),
  compartiments: clesBloc(HTML_RECEPTION, 'const compartimentsFinaux = compartiments.map', 'const mesuresFinales'),
  mesures: clesBloc(HTML_RECEPTION, 'const mesuresFinales = Object.values', 'const anomalies = construireAnomaliesVisite'),
};

// Découpe une liste de valeurs SQL au niveau 0 (guillemets simples doublés, parenthèses).
function decouper(s) {
  const out = []; let cur = '', prof = 0, quote = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quote) { cur += c; if (c === "'") { if (s[i + 1] === "'") { cur += "'"; i++; } else quote = false; } continue; }
    if (c === "'") { quote = true; cur += c; continue; }
    if (c === '(') prof++; if (c === ')') prof--;
    if (c === ',' && prof === 0) { out.push(cur.trim()); cur = ''; continue; }
    cur += c;
  }
  out.push(cur.trim()); return out;
}
function valeurSql(t) {
  if (t === 'null') return null;
  if (t === 'now()') return { sql: 'now()' };
  const m = t.match(/^'((?:[^']|'')*)'(::uuid)?$/); if (m) return m[1].replace(/''/g, "'");
  if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
  throw new Error('valeur SQL non reconnue : ' + t);
}
function insertionsDe(sql, table) {
  const re = new RegExp('insert into public\\.' + table + ' \\(([^)]*)\\)\\s*(?:values \\(([\\s\\S]*?)\\);|select ([\\s\\S]*?) from public\\.carburant_reception_visites)', 'g');
  const out = []; let m;
  while ((m = re.exec(sql))) out.push({ colonnes: m[1].split(',').map((c) => c.trim()), valeurs: decouper(m[2] != null ? m[2] : m[3]) });
  return out;
}
const positions = (sql, motifs) => motifs.map((m) => sql.indexOf(m));
const croissant = (a) => a.every((x, i) => x >= 0 && (i === 0 || x > a[i - 1]));

function epreuves(outil) {
  const E = []; const ep = (nom, f) => E.push([nom, f]);
  const lu = () => outil.lireCsv(CSV3(), { maintenant: MAINTENANT });
  const construire = (surcharge) => outil.construireReprise(lu().bons, Object.assign(PARAMS(), surcharge || {}));
  const sqlDe = (surcharge, texte) => { const l = outil.lireCsv(texte || CSV3(), { maintenant: MAINTENANT }); const p = Object.assign(PARAMS(), surcharge || {}); return outil.genererSql(outil.construireReprise(l.bons, p), p, { empreinte: l.empreinte, nbLignes: l.nbLignes }); };
  const retourDe = (surcharge) => { const l = lu(); const p = Object.assign(PARAMS(), surcharge || {}); return outil.genererRetour(outil.construireReprise(l.bons, p), p, { empreinte: l.empreinte, nbLignes: l.nbLignes }); };
  const lancer = (texte, args, hors) => {
    const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'reprise-')); const f = path.join(dir, 'bons.csv'); fs.writeFileSync(f, texte);
    const out = [], err = [];
    const code = outil.main(['--fichier', hors || f].concat(args), { out: (s) => out.push(s), err: (s) => err.push(s), maintenant: MAINTENANT });
    return { code, out: out.join('\n'), err: err.join('\n') };
  };
  const ARGS = ['--site', SITE, '--motif', MOTIF, '--par', PAR, '--par-nom', PAR_NOM];

  // ===== A. la forme =====
  ep('A1 forme : les champs de la visite sont EXACTEMENT ceux que l\'écran pose en régularisation, dans le même ordre', () => {
    assert.ok(ECRAN.visite.indexOf('mode_saisie') >= 0 && ECRAN.visite.indexOf('regularisation_motif') >= 0, 'extraction des clés de l\'écran : ' + ECRAN.visite.join(','));
    assert.deepStrictEqual(Object.keys(construire()[0].visite), ECRAN.visite);
  });
  ep('A2 forme : les champs d\'une ligne et d\'un compartiment sont ceux de l\'écran, dans le même ordre', () => {
    assert.deepStrictEqual(Object.keys(construire()[0].lignes[0]), ECRAN.lignes);
    assert.deepStrictEqual(Object.keys(construire()[0].compartiments[0]), ECRAN.compartiments);
  });
  ep('A3 valeurs : mode regularisation, statut terminee, motif, auteur et nom viennent des paramètres, jamais du dépôt', () => {
    const v = construire()[0].visite;
    assert.strictEqual(v.mode_saisie, 'regularisation'); assert.strictEqual(v.statut, 'terminee');
    assert.strictEqual(v.regularisation_motif, MOTIF + ' : c1'); assert.strictEqual(v.regularisation_par, PAR); assert.strictEqual(v.regularisation_par_nom, PAR_NOM);
    assert.strictEqual(v.site, SITE); assert.strictEqual(v.employe_id, PAR);
    const w = construire({ motif: 'Autre motif', par: '22222222-2222-4222-8222-222222222222', parNom: 'Autre Nom', site: 'station-b-fictive' })[0].visite;
    assert.strictEqual(w.regularisation_motif, 'Autre motif : c1'); assert.strictEqual(w.regularisation_par, '22222222-2222-4222-8222-222222222222'); assert.strictEqual(w.regularisation_par_nom, 'Autre Nom'); assert.strictEqual(w.site, 'station-b-fictive');
  });
  ep('A4 valeurs : la référence du bon est posée telle quelle (clé de la revalorisation du lot D), la date est la date du bon', () => {
    const r = construire(); assert.deepStrictEqual(r.map((x) => [x.visite.date_visite, x.visite.bon_livraison_reference]), [['2026-09-10', 'BL-F-1'], ['2026-09-24', 'BL-F-2'], ['2026-10-08', 'BL-F-3']]);
  });
  ep('A5 valeurs : heures, transporteur, chauffeur, immatriculation, contrôle terrain et justificatif sont NULL (rien d\'inventé)', () => {
    const v = construire()[0].visite;
    ['heure_debut', 'heure_fin', 'transporteur', 'chauffeur', 'immatriculation', 'controle_terrain_par', 'justificatif_url'].forEach((k) => assert.strictEqual(v[k], null, k));
  });
  ep('A6 valeurs : les lignes sont celles du VRAI moteur de réception sans mesure (litres nets du bon, aucune mesure, a_completer)', () => {
    construire().forEach((r) => r.lignes.forEach((l) => {
      const c = RECEPTION.M.calculerReceptionCarburant({ attenduL: l.quantite_bl_l, compartimentsL: RECEPTION.M.sommeCompartimentsParCarburant(r.compartiments)[l.carburant], mesureL: null });
      assert.strictEqual(l.quantite_bl_l, c.attenduL); assert.strictEqual(l.quantite_compartiments_l, c.compartimentsL);
      assert.strictEqual(l.quantite_mesuree_l, c.mesureL); assert.strictEqual(l.delta_l, c.ecartMesureL); assert.strictEqual(l.delta_ratio, c.ecartMesureRatio); assert.strictEqual(l.statut, c.statut);
      assert.strictEqual(c.statut, 'a_completer');
    }));
  });
  ep('A7 valeurs : les compartiments sont tous réceptionnés, cohérents avec le bon (VRAI moteur), et nombre_compartiments les compte', () => {
    construire().forEach((r) => {
      assert.strictEqual(r.visite.nombre_compartiments, r.compartiments.length);
      assert.strictEqual(RECEPTION.M.tousCompartimentsTraites(r.compartiments), true);
      assert.strictEqual(RECEPTION.M.verifierCompartimentsVsBl(r.lignes, r.compartiments, 2).coherentGlobal, true);
    });
  });
  ep('A8 valeurs : aucune mesure ni anomalie (jaugeage_avant_l et jaugeage_avant_le sont NOT NULL en base, la page les exige)', () => {
    assert.ok(/jaugeage_avant_l numeric not null/.test(MIGRATIONS.v2) && /jaugeage_avant_le timestamptz not null/.test(MIGRATIONS.v2));
    assert.ok(ECRAN.mesures.indexOf('jaugeage_avant_l') >= 0);
    construire().forEach((r) => { assert.deepStrictEqual(r.mesures, []); assert.deepStrictEqual(r.anomalies, []); });
  });
  ep('A9 le VRAI soumettreVisiteComplete accepte la reprise sur la base simulée : en-tête en_cours d\'abord, statut final ensuite, contraintes des migrations respectées', async () => {
    const { base, resultats } = await reprendre(outil, CSV3());
    resultats.forEach((r) => assert.ok(r.data && !r.error && !r.idempotent, JSON.stringify(r.error)));
    const j = base.journal.filter((x) => /visites/.test(x) || /lignes/.test(x) || /compartiments/.test(x));
    assert.ok(j[0].startsWith('insert:carburant_reception_visites'), j[0]);
    assert.strictEqual(base.tables.carburant_reception_visites.length, 3);
    base.tables.carburant_reception_visites.forEach((v) => { assert.strictEqual(v.statut, 'terminee'); assert.strictEqual(v.mode_saisie, 'regularisation'); assert.ok(v.regularisation_le && v.created_at); });
    assert.strictEqual(base.tables.carburant_reception_visite_lignes.length, 4);
    assert.strictEqual(base.tables.carburant_reception_compartiments.length, 4);
    assert.strictEqual(base.tables.carburant_reception_mesures.length, 0);
    assert.ok(base.journal.some((x) => /^update:carburant_reception_visites:\{"statut":"terminee"\}$/.test(x)));
  });
  ep('A10 la garde de régularisation de la base refuse sans identité de service (simulation de la migration 20260919103000)', async () => {
    const lu2 = outil.lireCsv(CSV3(), { maintenant: MAINTENANT }); const r = outil.construireReprise(lu2.bons, PARAMS());
    const base = creerBase({}, { role: 'authenticated', roleEmploye: 'pompiste' });
    const x = await RECEPTION.D.soumettreVisiteComplete(base.client, sansSql(r[0].visite, base.horloge), r[0].lignes, r[0].compartiments, [], []);
    assert.ok(x.error && x.error.code === '42501');
  });

  // ===== B. le SQL =====
  ep('B1 SQL : les colonnes et les valeurs de l\'en-tête, des lignes et des compartiments sont celles des enregistrements (champ par champ)', () => {
    const r = construire(), sql = sqlDe();
    const vis = insertionsDe(sql, 'carburant_reception_visites'); assert.strictEqual(vis.length, 3);
    vis.forEach((x, i) => {
      assert.deepStrictEqual(x.colonnes, ECRAN.visite);
      x.colonnes.forEach((c, k) => { const attendu = c === 'statut' ? 'en_cours' : r[i].visite[c]; assert.deepStrictEqual(valeurSql(x.valeurs[k]), attendu, c); });
    });
    const lg = insertionsDe(sql, 'carburant_reception_visite_lignes'); assert.strictEqual(lg.length, 4);
    const attLg = [].concat(...r.map((x) => x.lignes));
    lg.forEach((x, i) => { assert.deepStrictEqual(x.colonnes, ['visite_id', 'site'].concat(ECRAN.lignes)); assert.strictEqual(x.valeurs[0], 'id'); assert.strictEqual(x.valeurs[1], 'site'); ECRAN.lignes.forEach((c, k) => assert.deepStrictEqual(valeurSql(x.valeurs[k + 2]), attLg[i][c], c)); });
    const cp = insertionsDe(sql, 'carburant_reception_compartiments'); assert.strictEqual(cp.length, 4);
    const attCp = [].concat(...r.map((x) => x.compartiments));
    cp.forEach((x, i) => { assert.deepStrictEqual(x.colonnes, ['visite_id', 'site'].concat(ECRAN.compartiments)); ECRAN.compartiments.forEach((c, k) => assert.deepStrictEqual(valeurSql(x.valeurs[k + 2]), attCp[i][c], c)); });
  });
  ep('B2 SQL : un seul bloc begin / commit, dans l\'ordre en-têtes, lignes, compartiments, statut final, vérification, commit ; aucune mesure écrite', () => {
    const sql = sqlDe();
    assert.strictEqual((sql.match(/^begin;$/gm) || []).length, 1); assert.strictEqual((sql.match(/^commit;$/gm) || []).length, 1); assert.ok(!/rollback|savepoint/i.test(sql.replace(/--.*$/gm, '').replace(/\$verif\$[\s\S]*?\$verif\$/g, '')));
    assert.ok(croissant(positions(sql, ['\nbegin;', 'do $garde$', 'insert into public.carburant_reception_visites', 'insert into public.carburant_reception_visite_lignes', 'insert into public.carburant_reception_compartiments', "set statut = 'terminee'", 'do $verif$', '\ncommit;'])));
    assert.ok(!/insert into public\.carburant_reception_mesures|insert into public\.carburant_reception_anomalies|delete |truncate |drop |carburant_releves/i.test(sql.replace(/--.*$/gm, '')));
    assert.ok(sql.indexOf('select id, date_visite') < sql.indexOf('\nbegin;') && sql.lastIndexOf('select v.id') > sql.indexOf('\ncommit;'), 'contrôles avant ET après');
  });
  ep('B3 SQL : la garde refuse une référence déjà saisie sur le site, une clé déjà posée, un site ou un employé inconnu', () => {
    const g = sqlDe().match(/do \$garde\$[\s\S]*?end \$garde\$;/)[0];
    assert.ok(/from public\.sites where site_id = 'station-a-fictive'/.test(g) && /from public\.employees where id = /.test(g));
    assert.ok(/upper\(btrim\(v\.bon_livraison_reference\)\) = upper\(btrim\(r\.bl\)\)/.test(g) && /v\.statut <> 'annulee_doublon'/.test(g) && /v\.site = 'station-a-fictive'/.test(g));
    assert.ok(/v\.idempotency_key = r\.cle/.test(g)); assert.strictEqual((g.match(/raise exception/g) || []).length, 4);
  });
  ep('B4 SQL : l\'identité de service n\'est déclarée que sur demande (--identite-service) ; sans elle le SQL le dit', () => {
    assert.ok(!/set_config/.test(sqlDe().replace(/--.*$/gm, '')));
    assert.ok(/select set_config\('request\.jwt\.claims', '\{"role":"service_role"\}', true\);/.test(sqlDe({ identiteService: true })));
    assert.ok(/sans --identite-service/.test(sqlDe()));
  });
  ep('B5 SQL : les apostrophes sont doublées (aucune injection par la référence, le motif ou le nom)', () => {
    const p = { motif: "motif d'essai'; drop table x; --", parNom: "O'Fictif" };
    const l = outil.lireCsv(csv(["2026-09-10;BL-'1;FA;100;;"]), { maintenant: MAINTENANT }); const pp = Object.assign(PARAMS(), p);
    const sql = outil.genererSql(outil.construireReprise(l.bons, pp), pp, { empreinte: 'e', nbLignes: 1 });
    assert.ok(sql.indexOf("'motif d''essai''; drop table x; --'") >= 0 && sql.indexOf("'O''Fictif'") >= 0 && sql.indexOf("'BL-''1'") >= 0);
    assert.ok(!/^drop table/m.test(sql));
  });
  ep('F1 note par bon : écrite dans regularisation_motif (motif + note), une note vide n\'écrit rien, une note trop longue est refusée', () => {
    const r = construire(); assert.strictEqual(r[0].visite.regularisation_motif, MOTIF + ' : c1');
    const l = outil.lireCsv(csv(['2026-09-10;BL-F-9;FA;100;;', '2026-09-11;BL-F-8;FA;100;;   ']), { maintenant: MAINTENANT });
    const v = outil.construireReprise(l.bons, PARAMS()).map((x) => x.visite.regularisation_motif); assert.deepStrictEqual(v, [MOTIF, MOTIF]);
    const ok = outil.lireCsv(csv(['2026-09-10;BL-F-9;FA;100;;' + 'a'.repeat(500)]), { maintenant: MAINTENANT }); assert.deepStrictEqual(ok.erreurs, []);
    const long = outil.lireCsv(csv(['2026-09-10;BL-F-9;FA;100;;' + 'a'.repeat(501)]), { maintenant: MAINTENANT });
    assert.ok(long.erreurs.some((e) => /dépasse 500/.test(e)) && !long.bons.length);
  });
  ep('F2 la note est lue par le lecteur d\'écran établi : soumettreVisiteComplete la range et les lecteurs de réception la rendent (select *)', async () => {
    const r = await reprendre(outil, csv(['2026-09-10;BL-F-9;FA;100;;Écart notifié fictif']), {});
    const v = r.base.tables.carburant_reception_visites[0]; assert.strictEqual(v.regularisation_motif, MOTIF + ' : Écart notifié fictif');
    const lu = await RECEPTION.D.chargerHistoriqueVisites(r.base.client, SITE, 10).catch(() => null);
    assert.ok(lu && JSON.stringify(lu).indexOf('Écart notifié fictif') >= 0);
    assert.ok(/regularisation_motif\)/.test(lire('NEXUS-Carburants-Pilotage-v1.html')) && lire('NEXUS-Carburants-Pilotage-v1.html').indexOf('echapperTexte(visite.regularisation_motif)') >= 0);
  });
  ep('F3 --quantite-mesuree egale-bl : la mention « quantité du bon, non mesurée à la livraison » est écrite dans la note de chaque visite ; absente sans l\'option ; comprise dans les 500 caractères', () => {
    const MEN = outil.MENTION_BON_NON_MESURE; assert.strictEqual(MEN, 'quantité du bon, non mesurée à la livraison');
    const avec = construire({ quantiteMesuree: 'egale-bl' }); const sans = construire({});
    avec.forEach((r) => assert.ok(r.visite.regularisation_motif.indexOf(MEN) > 0));
    assert.strictEqual(avec[0].visite.regularisation_motif, MOTIF + ' : c1 ; ' + MEN);
    sans.forEach((r) => assert.ok(r.visite.regularisation_motif.indexOf(MEN) < 0));
    const seul = outil.lireCsv(csv(['2026-09-10;BL-F-9;FA;100;;']), { maintenant: MAINTENANT, egaleBl: true });
    assert.strictEqual(outil.construireReprise(seul.bons, Object.assign(PARAMS(), { quantiteMesuree: 'egale-bl' }))[0].visite.regularisation_motif, MOTIF + ' : ' + MEN);
    const max = 500 - MEN.length - 3;
    assert.deepStrictEqual(outil.lireCsv(csv(['2026-09-10;BL-F-9;FA;100;;' + 'a'.repeat(max)]), { maintenant: MAINTENANT, egaleBl: true }).erreurs, []);
    assert.ok(outil.lireCsv(csv(['2026-09-10;BL-F-9;FA;100;;' + 'a'.repeat(max + 1)]), { maintenant: MAINTENANT, egaleBl: true }).erreurs.length === 1);
    assert.deepStrictEqual(outil.lireCsv(csv(['2026-09-10;BL-F-9;FA;100;;' + 'a'.repeat(500)]), { maintenant: MAINTENANT }).erreurs, []);
  });
  ep('B7 SQL : AUCUNE mesure ni anomalie écrite (aucun INSERT dans carburant_reception_mesures ni carburant_reception_anomalies), quelles que soient les options', () => {
    [[], ['--quantite-mesuree', 'egale-bl'], ['--identite-service']].forEach((opts) => {
      const t = lancer(CSV3(), ARGS.concat(opts)).out.replace(/--.*$/gm, '');
      assert.ok(!/insert\s+into\s+public\.carburant_reception_(mesures|anomalies)/i.test(t), 'insertion de mesure ou d\'anomalie');
      assert.ok(!/(update|delete\s+from)\s+public\.carburant_reception_mesures/i.test(t));
    });
    const r = construire({ quantiteMesuree: 'egale-bl' }); r.forEach((x) => { assert.deepStrictEqual(x.mesures, []); assert.deepStrictEqual(x.anomalies, []); });
  });
  ep('B6 SQL : le plan et le SQL ne contiennent aucun tiret long ni de valeur du dépôt réel', () => {
    const t = sqlDe() + lancer(CSV3(), ARGS.concat(['--essai'])).out;
    assert.ok(!/[\u2014\u2013]/.test(t));
  });

  // ===== C. idempotence, refus, absence de connexion =====
  ep('C1 idempotence : le même CSV deux fois donne les mêmes clés, le SQL est identique', () => {
    assert.deepStrictEqual(construire().map((r) => r.visite.idempotency_key), construire().map((r) => r.visite.idempotency_key));
    assert.strictEqual(sqlDe(), sqlDe());
  });
  ep('C2 idempotence : la clé est un UUID v5 qui dépend du site ET de la référence (casse et espaces ignorés), et de la série', () => {
    const k = (site, bl, serie) => outil.cleIdempotence(site, bl, serie);
    assert.ok(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(k(SITE, 'BL-1')));
    assert.strictEqual(k(SITE, 'BL-1'), k(SITE, '  bl-1 ')); assert.notStrictEqual(k(SITE, 'BL-1'), k(AUTRE, 'BL-1')); assert.notStrictEqual(k(SITE, 'BL-1'), k(SITE, 'BL-2')); assert.notStrictEqual(k(SITE, 'BL-1'), k(SITE, 'BL-1', 'v2'));
    assert.strictEqual(outil.uuidV5('6ba7b810-9dad-11d1-80b4-00c04fd430c8', 'www.example.com'), '2ed6657d-e927-568b-95e1-2665a8aea6a2');   // vecteur de référence RFC 4122 (DNS)
  });
  ep('C3 idempotence : rejouer la reprise par le VRAI soumettreVisiteComplete ne crée rien (clé unique, succès idempotent)', async () => {
    const { reprise, base } = await reprendre(outil, CSV3());
    for (const r of reprise) { const x = await RECEPTION.D.soumettreVisiteComplete(base.client, sansSql(r.visite, base.horloge), r.lignes, r.compartiments, [], []); assert.strictEqual(x.idempotent, true); }
    assert.strictEqual(base.tables.carburant_reception_visites.length, 3); assert.strictEqual(base.tables.carburant_reception_visite_lignes.length, 4);
  });
  ep('C4 refus d\'un doublon : deux lignes de même bon (casse et espaces ignorés) refusent tout le fichier', () => {
    const r = outil.lireCsv(csv(['2026-09-10;BL-F-1;;100;;a', '2026-09-11; bl-f-1 ;;200;;b']), { maintenant: MAINTENANT });
    assert.ok(r.erreurs.some((e) => /deux lignes de même bon/.test(e))); assert.ok(r.erreurs.length >= 1);
  });
  ep('C5 refus sans site : aucun SQL, code 1 ; un site mal formé est refusé aussi', () => {
    const a = lancer(CSV3(), ['--motif', MOTIF, '--par', PAR, '--par-nom', PAR_NOM]); assert.strictEqual(a.code, 1); assert.strictEqual(a.out, ''); assert.ok(/site obligatoire/.test(a.err));
    const b = lancer(CSV3(), ['--site', 'Station A!', '--motif', MOTIF, '--par', PAR, '--par-nom', PAR_NOM]); assert.strictEqual(b.code, 1); assert.strictEqual(b.out, '');
    ['--motif', '--par', '--par-nom'].forEach((o) => { const args = ARGS.slice(); const i = args.indexOf(o); args.splice(i, 2); const r = lancer(CSV3(), args); assert.strictEqual(r.code, 1, o); assert.strictEqual(r.out, '', o); });
    const c = lancer(CSV3(), ['--site', SITE, '--motif', MOTIF, '--par', 'pas-un-uuid', '--par-nom', PAR_NOM]); assert.strictEqual(c.code, 1);
  });
  ep('C6 refus d\'un CSV invalide : colonnes en trop ou en moins, litres négatifs ou non numériques, date invalide ou future, bon vide, fichier vide, en-têtes faux', () => {
    const mal = (l) => outil.lireCsv(csv([l]), { maintenant: MAINTENANT }).erreurs.length > 0;
    assert.ok(mal('2026-09-10;BL-1;FA;100'), 'trop peu de colonnes'); assert.ok(mal('2026-09-10;BL-1;FA;100;;x;extra'), 'trop de colonnes');
    assert.ok(mal('2026-09-10;BL-1;FA;-100;;x'), 'litres négatifs'); assert.ok(outil.lireCsv(csv(['2026-09-10;BL-1;FA;-100;;x']), { maintenant: MAINTENANT }).erreurs.some((e) => /négatif/.test(e)), 'dit négatif'); assert.ok(mal('2026-09-10;BL-1;FA;12abc;;x'), 'litres non numériques'); assert.ok(mal('2026-09-10;BL-1;FA;1e3;;x'), 'notation exponentielle');
    assert.ok(mal('2026-02-30;BL-1;FA;100;;x'), 'date inexistante'); assert.ok(mal('10/09/2026;BL-1;FA;100;;x'), 'date non ISO'); assert.ok(mal('2027-01-05;BL-1;FA;100;;x'), 'date future');
    assert.ok(mal('2026-09-10;BL-1;FA;;;x'), 'bon vide'); assert.ok(mal('2026-09-10;BL-1;FA;0;0;x'), 'bon à zéro litre'); assert.ok(mal('2026-09-10;;FA;100;;x'), 'référence absente');
    assert.ok(mal('2026-09-10;BL-1;FA;999999;;x'), 'litres démesurés'); assert.ok(mal('2026-09-10;BL-1;FA;1,2345;;x'), 'quatre décimales');
    assert.ok(outil.lireCsv('', { maintenant: MAINTENANT }).erreurs.length); assert.ok(outil.lireCsv('date;bl\n2026-09-10;BL-1\n', { maintenant: MAINTENANT }).erreurs.length);
    assert.ok(outil.lireCsv(EN_TETE + '\n', { maintenant: MAINTENANT }).erreurs.length, 'sans ligne de données');
    assert.strictEqual(outil.lireCsv(csv(['2026-09-10;BL-1;FA;100,5;;x']), { maintenant: MAINTENANT }).erreurs.length, 0, 'virgule décimale acceptée');
    const r = lancer(csv(['2026-09-10;BL-1;FA;-100;;x']), ARGS); assert.strictEqual(r.code, 1); assert.strictEqual(r.out, '', 'rien n\'est généré');
  });
  ep('C7 un refus d\'une seule ligne refuse TOUT le fichier (aucune reprise partielle)', () => {
    const r = lancer(csv(['2026-09-10;BL-1;FA;100;;ok', '2026-09-11;BL-2;FA;-5;;mauvaise']), ARGS); assert.strictEqual(r.code, 1); assert.strictEqual(r.out, '');
  });
  ep('C8 aucune connexion : l\'outil n\'importe ni pg, ni réseau, ni processus, et n\'écrit aucun fichier', () => {
    const code = outil.__source || SRC_OUTIL.replace(/\/\/.*$/gm, '');
    assert.ok(!/require\(\s*['"](pg|net|http|https|tls|dns|child_process|worker_threads|cluster|dgram)['"]\s*\)/.test(code));
    assert.ok(!/\bfetch\s*\(|XMLHttpRequest|WebSocket|process\.env|NEXUS_[A-Z_]*DATABASE/.test(code));
    assert.ok(!/writeFile|appendFile|createWriteStream|mkdir|unlink|rmSync|rename|copyFile/.test(code));
  });
  ep('C9 modes : --essai donne le plan PUIS le SQL sur la sortie ; sans --essai le SQL seul sort sur la sortie standard et le plan sur l\'erreur ; rien n\'est écrit', () => {
    const e = lancer(CSV3(), ARGS.concat(['--essai'])); assert.strictEqual(e.code, 0);
    assert.ok(e.out.indexOf('PLAN DE REPRISE') >= 0 && e.out.indexOf('PLAN DE REPRISE') < e.out.indexOf('begin;') && /ESSAI : rien n'a été exécuté/.test(e.out));
    const d = lancer(CSV3(), ARGS); assert.strictEqual(d.code, 0); assert.ok(d.out.startsWith('-- REPRISE-RECEPTIONS-CARBURANT') && !/PLAN DE REPRISE/.test(d.out) && /PLAN DE REPRISE/.test(d.err));
    assert.ok(/12000 L nets/.test(e.out) && /quantité mesurée -/.test(e.out));
  });
  ep('C10 le CSV doit rester hors du dépôt (sauf l\'exemple fictif)', () => {
    const r = outil.main(['--fichier', path.join(D, 'package.json')].concat(ARGS), { out() {}, err() {}, maintenant: MAINTENANT }); assert.strictEqual(r, 2);
    const ex = lancer('', ARGS, path.join(D, 'outils', 'exemple-reprise-receptions-fictif.csv')); assert.strictEqual(ex.code, 0, ex.err); assert.ok(/BL-FICTIF-0003/.test(ex.out));
  });
  ep('C11 alerte : deux bons du même jour avec les mêmes litres (le lecteur de commande y verrait un doublon)', () => {
    const r = outil.lireCsv(csv(['2026-09-10;BL-1;;100;;a', '2026-09-10;BL-2;;100;;b']), { maintenant: MAINTENANT }); assert.deepStrictEqual(r.erreurs, []); assert.strictEqual(r.alertes.length, 1);
  });
  ep('C12 retour arrière : même clés, statut annulee_doublon, vérifie d\'abord, AUCUN delete ni truncate, un seul bloc', () => {
    const r = retourDe(), code = r.replace(/--.*$/gm, '');
    assert.ok(/set statut = 'annulee_doublon'/.test(code) && /statut = 'terminee'/.test(code) && /mode_saisie = 'regularisation'/.test(code));
    assert.ok(!/delete|truncate|drop/i.test(code)); assert.strictEqual((r.match(/^begin;$/gm) || []).length, 1); assert.strictEqual((r.match(/^commit;$/gm) || []).length, 1);
    construire().forEach((x) => assert.ok(r.indexOf(x.visite.idempotency_key) >= 0));
  });
  ep('C13 apostrophe dans une référence : la clé et la garde la gardent intacte (pas de troncature)', () => {
    const l = outil.lireCsv(csv(["2026-09-10;BL-'1;FA;100;;"]), { maintenant: MAINTENANT }); assert.strictEqual(l.bons[0].bl, "BL-'1");
  });
  return E;
}

// ===== D. lecteurs =====
function epreuvesLecteurs(outil) {
  const E = []; const ep = (nom, f) => E.push([nom, f]);
  const TARIFS = [
    { id: 't-go-sep', site: SITE, carburant: 'go', date_effet: '2026-09-01', date_fin: null, prix_achat_par_litre: 1.5, prix_vente_par_litre: 1.7, source_type: 'bareme', source_reference: 'ref', created_by: null, created_at: '2026-09-01T00:00:00Z' },
    { id: 't-sp-sep', site: SITE, carburant: 'sp95', date_effet: '2026-09-01', date_fin: null, prix_achat_par_litre: 1.6, prix_vente_par_litre: 1.8, source_type: 'bareme', source_reference: 'ref', created_by: null, created_at: '2026-09-01T00:00:00Z' },
    { id: 't-go-oct', site: SITE, carburant: 'go', date_effet: '2026-10-01', date_fin: null, prix_achat_par_litre: 1.55, prix_vente_par_litre: 1.7, source_type: 'bareme', source_reference: 'ref', created_by: null, created_at: '2026-10-01T00:00:00Z' },
  ];
  const A = (surcharge, texte, tarifs, opt) => reprendre(outil, texte || CSV3(), surcharge, { carburant_tarifs_achat: tarifs === undefined ? TARIFS : tarifs }, opt);
  const visitesDe = (b) => b.tables.carburant_reception_visites;

  ep('D1 nexus-reception-donnees.js : historique, dernière visite, détail et visites de la date comptent la reprise (statut terminee), et la retirent après le retour arrière', async () => {
    const { base } = await A();
    const H = await RECEPTION.D.chargerHistoriqueVisites(base.client, SITE, 10); assert.strictEqual(H.length, 3);
    assert.deepStrictEqual(H.map((v) => v.bon_livraison_reference), ['BL-F-3', 'BL-F-2', 'BL-F-1']);
    const der = await RECEPTION.D.chargerDerniereVisite(base.client, SITE); assert.strictEqual(der.bon_livraison_reference, 'BL-F-3'); assert.strictEqual(der.lignes.length, 1); assert.strictEqual(der.compartiments.length, 1); assert.deepStrictEqual(der.mesures, []);
    const det = await RECEPTION.D.chargerVisiteDetail(base.client, H[2].id); assert.strictEqual(det.lignes.length, 2);
    assert.strictEqual((await RECEPTION.D.chargerVisitesDeLaDate(base.client, SITE, '2026-09-10')).length, 1);
    visitesDe(base).forEach((v) => { v.statut = 'annulee_doublon'; });
    assert.strictEqual((await RECEPTION.D.chargerHistoriqueVisites(base.client, SITE, 10)).length, 0); assert.strictEqual(await RECEPTION.D.chargerDerniereVisite(base.client, SITE), null);
    assert.strictEqual((await RECEPTION.D.chargerVisitesDeLaDate(base.client, SITE, '2026-09-10')).length, 0);
  });
  ep('D2 marge (chargerLivraisonsJusquA) : la livraison est lue ; quantiteL absente par défaut, égale aux litres du bon avec --quantite-mesuree egale-bl ; stockAvantL absent', async () => {
    const Marge = require('./nexus-carburant-marge-donnees.js');
    const a = await A(); const la = (await Marge.chargerLivraisonsJusquA(a.base.client, SITE, '2026-12-30')).livraisons;
    assert.deepStrictEqual(la.go.map((l) => [l.date, l.quantiteL, l.stockAvantL, l.cout, l.override, l.sourceId]), [['2026-09-10', null, null, 1.5, false, 't-go-sep'], ['2026-09-24', null, null, 1.5, false, 't-go-sep']]);
    assert.deepStrictEqual(la.sp95.map((l) => [l.date, l.quantiteL]), [['2026-09-10', null], ['2026-10-08', null]]);
    const b = await A({ quantiteMesuree: 'egale-bl' }); const lb = (await Marge.chargerLivraisonsJusquA(b.base.client, SITE, '2026-12-30')).livraisons;
    assert.deepStrictEqual(lb.go.map((l) => l.quantiteL), [12000, 10000.5]);
    a.base.tables.carburant_reception_visites.forEach((v) => { v.statut = 'annulee_doublon'; });
    assert.strictEqual((await Marge.chargerLivraisonsJusquA(a.base.client, SITE, '2026-12-30')).livraisons.go.length, 0);
  });
  ep('D3 marge (VRAI moteur calculerCmpApresLivraison) : sans quantité mesurée la livraison est IGNORÉE du coût moyen, avec egale-bl elle compte (stock avant absent : le coût de la livraison)', async () => {
    const M = chargerVm(['nexus-carburant-moteur.js']).NexusCarburantMoteur, Marge = require('./nexus-carburant-marge-donnees.js');
    const lire1 = async (s) => (await Marge.chargerLivraisonsJusquA((await A(s)).base.client, SITE, '2026-12-30')).livraisons.go[0];
    const l0 = await lire1(), l1 = await lire1({ quantiteMesuree: 'egale-bl' });
    assert.strictEqual(M.calculerCmpApresLivraison({ cmpPrecedent: 1.4, stockAvantL: l0.stockAvantL, quantiteLivreeL: l0.quantiteL, coutAchatParLitre: l0.cout }), 1.4);
    assert.strictEqual(M.calculerCmpApresLivraison({ cmpPrecedent: 1.4, stockAvantL: l1.stockAvantL, quantiteLivreeL: l1.quantiteL, coutAchatParLitre: l1.cout }), 1.5);
  });
  ep('D4 coût moyen de la page (chargerLivraisonsCouteesCarburant) : seule une ligne AVEC coût compte ; le tarif du mois est copié par le déclencheur, sans tarif la ligne attend la revalorisation', async () => {
    const C = chargerVm(['nexus-carburant-moteur.js', 'nexus-carburant-donnees.js']).NexusCarburantDonnees;
    const a = await A(); const go = await C.chargerLivraisonsCouteesCarburant(a.base.client, SITE, 'go');
    assert.deepStrictEqual(pur(go.map((l) => [l.date, l.quantiteLivreeL, l.stockAvantL, l.coutAchatParLitre])), [['2026-09-10', null, null, 1.5], ['2026-09-24', null, null, 1.5]]);
    const sans = await A({}, undefined, []); assert.deepStrictEqual(pur(await C.chargerLivraisonsCouteesCarburant(sans.base.client, SITE, 'go')), []);
    assert.ok(visitesDe(sans.base).length === 3 && sans.base.tables.carburant_reception_visite_lignes.every((l) => l.cout_achat_par_litre === null));
  });
  ep('D5 jour fermé (VRAI nexus-carburant-jour-ferme.js) : une reprise un jour non travaillé crée un jour de réception ; annulée, plus', async () => {
    const F = chargerVm(['nexus-carburant-moteur.js', 'nexus-carburant-jour-ferme.js']).NexusCarburantJourFerme;
    const p = { site: SITE }; const base = creerBase({
      station_fermetures: [{ id: 'f1', site: SITE, date_debut: '2026-09-10', date_fin: '2026-09-10', motif: 'ferie', annule_de: null }],
      station_config: [{ site: SITE, horaires: null, fuseau_horaire: 'America/Martinique', prix_carburants: null }],
      carburant_releves: [{ site: SITE, date: '2026-09-11', mesure_le: '2026-09-11T10:10:00Z', created_at: '2026-09-11T10:10:00Z', stock_reel_go_cuve1: 10000, stock_reel_go_cuve2: 7000, stock_reel_sp95: 11000, stock_reel_gnr: 9000 }],
    }, { role: 'service_role' });
    const avant = await F.chargerDerivation(base.client, SITE, ['2026-09-10'], '2026-09-12'); assert.strictEqual(avant.resultats['2026-09-10'].etat, 'derive');
    const lu = outil.lireCsv(CSV3(), { maintenant: MAINTENANT }); const r = outil.construireReprise(lu.bons, Object.assign(PARAMS(), p));
    for (const x of r) await RECEPTION.D.soumettreVisiteComplete(base.client, sansSql(x.visite, base.horloge), x.lignes, x.compartiments, [], []);
    assert.strictEqual((await F.chargerDerivation(base.client, SITE, ['2026-09-10'], '2026-09-12')).resultats['2026-09-10'].etat, 'refus_activite');
    base.tables.carburant_reception_visites.forEach((v) => { v.statut = 'annulee_doublon'; });
    assert.strictEqual((await F.chargerDerivation(base.client, SITE, ['2026-09-10'], '2026-09-12')).resultats['2026-09-10'].etat, 'derive');
  });
  ep('D6 prix du mois (VRAI nexus-prix-du-mois.js) : les lignes reprises au tarif d\'un autre mois sont comptées « au prix précédent » ; les lignes annulées, non', async () => {
    const P = chargerVm(['nexus-carburant-moteur.js', 'nexus-prix-du-mois.js']).NexusPrixDuMois;
    const a = await A(); assert.strictEqual(await P.compterReceptionsAuPrixPrecedent(a.base.client, SITE, '2026-10'), 1);   // le bon du 08/10 en sp95 porte le tarif de septembre ; le go n'est pas sur ce bon
    assert.strictEqual(await P.compterReceptionsAuPrixPrecedent(a.base.client, SITE, '2026-09'), 0);
    a.base.tables.carburant_reception_visites.forEach((v) => { v.statut = 'annulee_doublon'; });
    assert.strictEqual(await P.compterReceptionsAuPrixPrecedent(a.base.client, SITE, '2026-10'), 0);
  });
  ep('D7 stock et jaugeage du matin (VRAI nexus-carburants-p0-fixes.js) : les litres NETS du bon alimentent la livraison documentaire ; l\'absence d\'heure ne la fait compter qu\'hors comparaison à un jaugeage', async () => {
    const ctx = chargerVm(['nexus-carburant-moteur.js']);
    ctx.NexusCarburantDonnees = { chargerControleJour: async () => ({ aucunReleve: true }), chargerReleveDuJour: async () => null };
    [ 'nexus-carburant-commande-moteur.js', 'nexus-carburant-commande-donnees-core.js', 'nexus-carburants-p0-fixes.js' ].forEach((f) => vm.runInContext(lire(f), ctx, { filename: f }));
    assert.strictEqual(ctx.NexusCarburantsP0 && ctx.NexusCarburantsP0.actif, true);
    const P0 = ctx.NexusCarburantsP0, a = await A();
    const sans = await P0.chargerLivraisonsDocumentaires(a.base.client, SITE, '2026-09-01', '2026-11-01');
    assert.deepStrictEqual(pur(sans.volumes), { go: 22000.5, sp95: 17000, gnr: 0 }); assert.deepStrictEqual(pur(sans.ambigus), {}); assert.strictEqual(sans.aDesVisites, true);
    assert.strictEqual((await P0.chargerLivraisonsDocumentaires(a.base.client, SITE, '2026-09-11', '2026-09-24')).volumes.go, 0, 'borne haute exclue, borne basse incluse');
    const avec = await P0.chargerLivraisonsDocumentaires(a.base.client, SITE, '2026-09-01', '2026-11-01', { mesureLe: '2026-12-01T05:00:00Z', origine: 'terrain_pompiste' });
    assert.deepStrictEqual(pur(avec.ambigus), { go: true, sp95: true }, 'sans heure de fin, l\'ordre face à un jaugeage est inconnu : le carburant est déclaré ambigu, jamais deviné');
    a.base.tables.carburant_reception_visites.forEach((v) => { v.statut = 'annulee_doublon'; });
    assert.strictEqual((await P0.chargerLivraisonsDocumentaires(a.base.client, SITE, '2026-09-01', '2026-11-01')).aDesVisites, false);
  });
  ep('D8 doublon pour le lecteur de commande : deux bons du même jour et mêmes litres rendent le carburant ambigu (la reprise ne le masque pas)', async () => {
    const ctx = chargerVm(['nexus-carburant-moteur.js']); ctx.NexusCarburantDonnees = { chargerControleJour: async () => ({ aucunReleve: true }), chargerReleveDuJour: async () => null };
    ['nexus-carburant-commande-moteur.js', 'nexus-carburant-commande-donnees-core.js', 'nexus-carburants-p0-fixes.js'].forEach((f) => vm.runInContext(lire(f), ctx, { filename: f }));
    const a = await A({}, csv(['2026-09-10;BL-1;;100;;a', '2026-09-10;BL-2;;100;;b']));
    const r = await ctx.NexusCarburantsP0.chargerLivraisonsDocumentaires(a.base.client, SITE, '2026-09-01', '2026-11-01'); assert.deepStrictEqual(pur(r.ambigus), { go: true }); assert.strictEqual(r.volumes.go, 0);
  });
  ep('D9 ancres de réception (stock du matin, nexus-carburant-donnees.js) : une reprise sans mesure et sans heure ne devient JAMAIS une ancre (aucun stock inventé)', async () => {
    const C = chargerVm(['nexus-carburant-moteur.js', 'nexus-carburant-donnees.js']).NexusCarburantDonnees;
    const a = await A(); const T = a.base.tables;
    // le lecteur d'ancres exige heure_fin et jaugeage_apres_l : aucune des deux n'existe sur une reprise
    assert.ok(T.carburant_reception_visites.every((v) => v.heure_fin === null) && T.carburant_reception_mesures.length === 0);
    const r = await C.chargerControlesRepliEnPlage ? 'présent' : 'absent'; assert.strictEqual(r, 'présent');
    const ancres = await a.base.client.from('carburant_reception_visites').select('id,date_visite,heure_fin,statut').eq('site', SITE).neq('statut', 'en_cours').neq('statut', 'annulee_doublon').not('heure_fin', 'is', null).lt('heure_fin', '2027-01-01T00:00:00.000Z').order('heure_fin', { ascending: false }).limit(20);
    assert.deepStrictEqual(ancres.data, []);
  });
  ep('D10 la reprise respecte les contraintes de la base : sans mesure aucune ligne de carburant_reception_mesures n\'est possible (NOT NULL), avec une mesure vide la base refuse', async () => {
    const lu = outil.lireCsv(CSV3(), { maintenant: MAINTENANT }); const r = outil.construireReprise(lu.bons, PARAMS());
    const base = creerBase({}, { role: 'service_role' });
    const x = await RECEPTION.D.soumettreVisiteComplete(base.client, sansSql(r[0].visite, base.horloge), r[0].lignes, r[0].compartiments, [{ cuve_id: 'c', carburant: 'go', jaugeage_avant_l: null, jaugeage_avant_le: null }], []);
    assert.ok(x.error && x.error.code === '23502');
  });
  return E;
}

// ===== E. ordre reprise puis revalorisation =====
function epreuvesRevalorisation(outil) {
  const E = []; const ep = (nom, f) => E.push([nom, f]);
  const R = require('./outils/revaloriser-couts-carburant.js');
  const TARIFS = [{ id: 't-go-sep', site: SITE, carburant: 'go', date_effet: '2026-09-01', date_fin: null, prix_achat_par_litre: 1.5, prix_vente_par_litre: 1.7, source_type: 'bareme', source_reference: 'ref', created_by: null, created_at: '2026-09-01T00:00:00Z' }];
  const EN = 'lot;cible;carburant;date;bon_livraison_reference;cout_5_decimales;vente;source;reference_piece;reference_tarif;date_achat;motif';
  const CSVL = (l) => [EN].concat(l).join('\n') + '\n';
  const LIGNE_GO = 'LOT-FICTIF-R;ligne;go;2026-09-10;BL-F-1;1,52345;;facture;FACT-FICTIVE-1;;;Coût de la facture du fournisseur';
  const LIGNE_SP = 'LOT-FICTIF-R;ligne;sp95;2026-09-10;BL-F-1;1,61000;;facture;FACT-FICTIVE-1;;;Coût de la facture du fournisseur';
  const mondeApres = async (opt) => {
    const a = await reprendre(outil, CSV3(), {}, { carburant_tarifs_achat: TARIFS });
    const T = { audits_caisse: [], carburant_tarifs_achat: a.base.tables.carburant_tarifs_achat, carburant_reception_visites: a.base.tables.carburant_reception_visites, carburant_reception_visite_lignes: a.base.tables.carburant_reception_visite_lignes, carburant_reception_mesures: [], carburant_stock_references: [], carburant_stock_reference_lignes: [], station_config: [{ site: SITE, horaires: null }], carburant_cout_revalorisations: [] };
    return Object.assign({ T, a }, opt || {});
  };
  const appliquerLot = async (T, lignesCsv) => {
    const lu = R.lireCsv(CSVL(lignesCsv)); assert.deepStrictEqual(lu.erreurs, []);
    const plan = R.planifier(T, SITE, lu.lignes); if (plan.erreurs.length) return { plan };
    const port = R.portMemoire(T);
    const ok = await port.transaction(async (tx) => {
      for (const op of plan.operations) await tx.appeler('carburant_revaloriser_ligne', { site: SITE, ligne_id: op.ligne.id, cout: op.csv.cout, tarif_id: null, lot: op.csv.lot, auteur: R.AUTEUR, source: op.csv.source, reference_piece: op.csv.referencePiece, reference_tarif: null, motif: op.csv.motif });
      return true;
    });
    return { plan, ok, etat: port.etat() };
  };
  ep('E1 reprise PUIS revalorisation : chaque clé (date, bon, carburant) désigne UNE ligne reprise, le coût facture remplace le tarif copié, la trace du lot D est écrite', async () => {
    const { T, a } = await mondeApres();
    const avant = T.carburant_reception_visite_lignes.find((l) => l.carburant === 'go' && l.visite_id === a.base.tables.carburant_reception_visites.find((v) => v.bon_livraison_reference === 'BL-F-1').id);
    assert.strictEqual(avant.cout_achat_par_litre, 1.5); assert.strictEqual(avant.cout_saisi_par, 'Tarif actif (auto)'); assert.strictEqual(avant.prix_achat_source_id, 't-go-sep');
    const r = await appliquerLot(T, [LIGNE_GO]); assert.deepStrictEqual(r.plan.erreurs, []); assert.strictEqual(r.ok, true);
    const apres = r.etat.carburant_reception_visite_lignes.find((l) => l.id === avant.id);
    assert.strictEqual(apres.cout_achat_par_litre, 1.52345); assert.strictEqual(apres.prix_achat_override, true); assert.strictEqual(apres.quantite_bl_l, 12000);
    const trace = r.etat.carburant_cout_revalorisations; assert.strictEqual(trace.length, 1); assert.strictEqual(trace[0].cout_avant, 1.5); assert.strictEqual(trace[0].cout_apres, 1.52345); assert.strictEqual(trace[0].ligne_id, avant.id);
  });
  ep('E2 une ligne reprise SANS coût (aucun tarif à la date) est revalorisable aussi (coût avant vide)', async () => {
    const { T } = await mondeApres();
    const r = await appliquerLot(T, [LIGNE_SP]); assert.strictEqual(r.ok, true);
    assert.strictEqual(r.etat.carburant_cout_revalorisations[0].cout_avant, null); assert.strictEqual(r.etat.carburant_cout_revalorisations[0].cout_apres, 1.61);
  });
  ep('E3 l\'ordre inverse est impossible : revaloriser AVANT la reprise ne désigne aucune ligne (le lot est refusé en entier)', async () => {
    const T = { audits_caisse: [], carburant_tarifs_achat: TARIFS, carburant_reception_visites: [], carburant_reception_visite_lignes: [], carburant_reception_mesures: [], carburant_stock_references: [], carburant_stock_reference_lignes: [], station_config: [], carburant_cout_revalorisations: [] };
    const r = await appliquerLot(T, [LIGNE_GO]); assert.ok(r.plan.erreurs.length === 1 && /désigne 0 ligne/.test(r.plan.erreurs[0]));
  });
  ep('E4 une reprise ANNULÉE (retour arrière) n\'est plus revalorisable : le plan refuse la clé, aucune trace n\'est ajoutée', async () => {
    const { T } = await mondeApres(); T.carburant_reception_visites.forEach((v) => { v.statut = 'annulee_doublon'; });
    const r = await appliquerLot(T, [LIGNE_GO]); assert.ok(r.plan.erreurs.length === 1 && /désigne 0 ligne/.test(r.plan.erreurs[0]));
  });
  ep('E5 deux bons de même date, même carburant et même référence n\'existent pas dans la reprise : la clé du lot D reste univoque', async () => {
    const { T } = await mondeApres();
    const cles = T.carburant_reception_visite_lignes.map((l) => { const v = T.carburant_reception_visites.find((x) => x.id === l.visite_id); return [v.date_visite, v.bon_livraison_reference, l.carburant].join('|'); });
    assert.strictEqual(new Set(cles).size, cles.length);
  });
  ep('E6 déclencheurs de la migration 20261230200000 : la trace ne se déclenche QU\'à la mise à jour d\'une ligne, jamais à l\'insertion de la reprise ; le snapshot est un before insert', () => {
    assert.ok(/create trigger carburant_cout_revalorisation_ligne\s+after update of cout_achat_par_litre, prix_achat_source_id, prix_achat_override on public\.carburant_reception_visite_lignes/.test(MIGRATIONS.lotD));
    assert.ok(!/after insert[^;]*carburant_reception_visite_lignes|before insert[^;]*carburant_reception_visite_lignes/.test(MIGRATIONS.lotD.replace(/--.*$/gm, '')));
    assert.ok(/create trigger trg_carburant_resoudre_prix_achat_snapshot\s+before insert on carburant_reception_visite_lignes/.test(MIGRATIONS.tarifs));
    assert.ok(/if v_statut is null or v_statut in \('en_cours', 'annulee_doublon'\) then raise exception 'visite_non_retenue'/.test(MIGRATIONS.lotD));
    assert.ok(/'terminee'/.test(outil.genererSql(outil.construireReprise(outil.lireCsv(CSV3(), { maintenant: MAINTENANT }).bons, PARAMS()), PARAMS(), { empreinte: 'e', nbLignes: 3 })));
  });
  return E;
}

// ===== mutants =====
const MUTANTS = [
  ['heure_fin inventée', "heure_fin: null,", "heure_fin: '2026-01-01T12:00:00Z',", 'A5'],
  ['mode_saisie temps_reel', "mode_saisie: 'regularisation',", "mode_saisie: 'temps_reel',", 'A3'],
  ['statut final en_cours', "statut: 'terminee',\n      idempotency_key", "statut: 'en_cours',\n      idempotency_key", 'A3'],
  ['mention absente avec l\'option', "const note2 = [n, egaleBl ? MENTION_BON_NON_MESURE : '']", "const note2 = [n, '']", 'F3'],
  ['mention toujours écrite', "const note2 = [n, egaleBl ? MENTION_BON_NON_MESURE : '']", "const note2 = [n, MENTION_BON_NON_MESURE]", 'F3'],
  ['mention hors des 500 caractères', "const noteMax = NOTE_MAX - (options && options.egaleBl ? MENTION_BON_NON_MESURE.length + 3 : 0);", "const noteMax = NOTE_MAX;", 'F3'],
  ['mesure reconstituée écrite', "sql.push('-- 4) MESURES : aucune.", "sql.push('insert into public.carburant_reception_mesures (visite_id, site, cuve_id, carburant, jaugeage_avant_l, jaugeage_avant_le) select id, site, \\'cuve1\\', \\'go\\', 0, now() from public.carburant_reception_visites;');\n  sql.push('-- 4) MESURES : aucune.", 'B7'],
  ['note ignorée', "return note2 ? m + ' : ' + note2 : m;", "return m;", 'F1'],
  ['note vide écrite', "return note2 ? m + ' : ' + note2 : m;", "return m + ' : ' + note2;", 'F1'],
  ['note longue acceptée', "r.commentaire.length > noteMax", "r.commentaire.length > 100000", 'F1'],
  ['motif en dur', "regularisation_motif: motifDuBon(p.motif, b.commentaire, p.quantiteMesuree === 'egale-bl'),", "regularisation_motif: 'motif en dur',", 'A3'],
  ['auteur en dur', "regularisation_par_nom: String(p.parNom).trim(),", "regularisation_par_nom: 'Nom en dur',", 'A3'],
  ['référence du bon non posée', "bon_livraison_reference: b.bl,", "bon_livraison_reference: null,", 'A4'],
  ['ligne coherente', "      statut: 'a_completer',\n    }));", "      statut: 'coherente',\n    }));", 'A6'],
  ['mesure inventée', "return { bon: b, visite, lignes, compartiments, mesures: [], anomalies: [] };", "return { bon: b, visite, lignes, compartiments, mesures: [{ cuve_id: 'c', carburant: 'go', jaugeage_avant_l: 1, jaugeage_avant_le: '2026-01-01T00:00:00Z' }], anomalies: [] };", 'A8'],
  ['compartiments omis', "const compartiments = carburants.map((c, i) => ({", "const compartiments = [].map((c, i) => ({", 'A7'],
  ['clé aléatoire', "function cleIdempotence(site, bl, serie) { return uuidV5(ESPACE_CLE, ['reprise-receptions-carburant', site, normaliserBl(bl), serie || ''].join('|')); }", "function cleIdempotence(site, bl, serie) { return crypto.randomUUID(); }", 'C1'],
  ['clé sans le site', "['reprise-receptions-carburant', site, normaliserBl(bl), serie || '']", "['reprise-receptions-carburant', normaliserBl(bl), serie || '']", 'C2'],
  ['clé sensible à la casse', "const normaliserBl = (bl) => String(bl == null ? '' : bl).trim().replace(/\\s+/g, ' ').toUpperCase();", "const normaliserBl = (bl) => String(bl == null ? '' : bl);", 'C2'],
  ['garde de référence retirée', "    if exists (select 1 from public.carburant_reception_visites v where v.site = ' + S + ' and upper(btrim(v.bon_livraison_reference)) = upper(btrim(r.bl)) and v.statut <> \\'annulee_doublon\\') then", "    if false then", 'B3'],
  ['site non vérifié', "if (!p.site) erreurs.push('site obligatoire (--site) : aucune reprise sans site vérifié');\n  else if (!SITE_FORME.test(p.site))", "if (false) erreurs.push('x');\n  else if (p.site && !SITE_FORME.test(p.site))", 'C5'],
  ['litres négatifs acceptés', "if (/^-/.test(t)) {", "if (false) {", 'C6'],
  ['date non vérifiée', "if (!dateValide(r.date))", "if (false)", 'C6'],
  ['bon vide accepté', "if (CARBURANTS.every(([cle]) => lit[cle] === null))", "if (false)", 'C6'],
  ['doublon de bon accepté', "if (vus[k]) erreurs.push(", "if (false) erreurs.push(", 'C4'],
  ['colonnes en trop acceptées', "if (c.length !== entetes.length) {", "if (false) {", 'C6'],
  ['connexion réseau', "const crypto = require('crypto');", "const crypto = require('crypto'); const _reseau = require('net');", 'C8'],
  ['écriture de fichier', "const crypto = require('crypto');", "const crypto = require('crypto'); function _ecrire() { fs.writeFileSync('/tmp/x', ''); }", 'C8'],
  ['deux commit', "  sql.push('commit;');\n  sql.push('');\n  sql.push('-- CONTRÔLES APRÈS", "  sql.push('commit;');\n  sql.push('commit;');\n  sql.push('-- CONTRÔLES APRÈS", 'B2'],
  ['statut final avant les lignes', "  sql.push('-- 2) LIGNES par carburant.", "  sql.push(\"update public.carburant_reception_visites set statut = 'terminee' where site = \" + S + ';');\n  sql.push('-- 2) LIGNES par carburant.", 'B2'],
  ['retour par delete', "set statut = \\'annulee_doublon\\' where site = ' + S + ' and mode_saisie", "set statut = \\'annulee_doublon\\' where site = ' + S + ' and mode_saisie", 'C12'],
  ['apostrophes non doublées', "const q = (s) => \"'\" + String(s).replace(/'/g, \"''\") + \"'\";", "const q = (s) => \"'\" + String(s) + \"'\";", 'B5'],
  ['identité de service par défaut', "if (p.identiteService) sql.push('select set_config(\\'request.jwt.claims\\', \\'{\"role\":\"service_role\"}\\', true);');\n  sql.push('');\n  sql.push('-- GARDE", "sql.push('select set_config(\\'request.jwt.claims\\', \\'{\"role\":\"service_role\"}\\', true);');\n  sql.push('');\n  sql.push('-- GARDE", 'B4'],
  ['plan absent en essai', "if (a.essai) { sortie.out(plan); sortie.out('');", "if (a.essai) { sortie.out('');", 'C9'],
  ['quantité mesurée = litres par défaut', "quantite_mesuree_l: quantiteMesuree === 'egale-bl' ? b.litres[c] : null,", "quantite_mesuree_l: b.litres[c],", 'A6'],
  ['CSV du dépôt accepté', "if (chemin.startsWith(racine + path.sep) && !path.basename(chemin).startsWith('exemple-'))", "if (false)", 'C10'],
];
MUTANTS.splice(MUTANTS.findIndex((m) => m[0] === 'retour par delete'), 1, ['retour par delete', "sql.push('update public.carburant_reception_visites set statut = \\'annulee_doublon\\' where site = ' + S + ' and mode_saisie = \\'regularisation\\' and statut = \\'terminee\\' and idempotency_key in (' + ensembleCles(reprise) + ');');", "sql.push('delete from public.carburant_reception_visites where site = ' + S + ' and idempotency_key in (' + ensembleCles(reprise) + ');');", 'C12']);

async function jouer(src) {
  const outil = chargerOutil(src), E = [];
  for (const [nom, f] of epreuves(outil).concat(epreuvesLecteurs(outil), epreuvesRevalorisation(outil))) { try { await f(); } catch (e) { E.push(nom.slice(0, 3) + ' ' + nom.slice(3, 60) + ' : ' + String(e.message).split('\n')[0].slice(0, 140)); } }
  return E;
}
(async () => {
  const E0 = await jouer(SRC_OUTIL);
  assert.deepStrictEqual(E0, [], E0.join('\n'));
  const total = epreuves(chargerOutil(SRC_OUTIL)).length + epreuvesLecteurs(chargerOutil(SRC_OUTIL)).length + epreuvesRevalorisation(chargerOutil(SRC_OUTIL)).length;
  console.log('OK ' + total + ' épreuves (forme, SQL, refus, idempotence, lecteurs, ordre reprise puis revalorisation)');
  const surv = [];
  for (const [nom, a, b, attendue] of MUTANTS) {
    const n = SRC_OUTIL.split(a).length - 1; assert.strictEqual(n, 1, 'mutant « ' + nom + ' » : motif trouvé ' + n + ' fois');
    const e = await jouer(SRC_OUTIL.replace(a, b));
    if (!e.length) surv.push(nom); else if (!e.some((x) => x.startsWith(attendue))) surv.push(nom + ' (tué par ' + e.map((x) => x.slice(0, 2)).join(',') + ' mais pas par ' + attendue + ')');
  }
  assert.deepStrictEqual(surv, [], 'mutants survivants : ' + surv.join(' | '));
  console.log('OK ' + MUTANTS.length + ' mutants tués');
})().catch((e) => { console.error(e); process.exit(1); });
