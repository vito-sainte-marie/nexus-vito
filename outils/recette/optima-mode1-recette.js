#!/usr/bin/env node
// Recette du mode 1 d'Optima (PA-3, Guardian 7779088042 et 7780203099) : projection depuis le dernier relevé de stock.
// L'outil exécute le VRAI adaptateur (nexus-achats-import.js, chargerVue avec mode1) et le VRAI moteur
// (nexus-achats-moteur.js) sur un export JSON local, au travers d'un client Supabase simulé en mémoire.
// Aucune lecture de base, aucun réseau, aucun outil Supabase : l'outil ne lit que le fichier passé en argument.
//
// Usage :
//   node outils/recette/optima-mode1-recette.js <export.json> [--site S] [--date AAAA-MM-JJ] [--horizon N] [--json]
//   node outils/recette/optima-mode1-recette.js --bench <N> [--json]
//     --site     site analysé (défaut : champ "site" du fichier) ; le client simulé filtre comme la base.
//     --date     date d'analyse (défaut : champ "date_analyse", sinon le jour local).
//     --horizon  horizon de financement en jours (défaut : champ "horizon", sinon 30).
//     --json     sortie JSON (agrégats, exclusions par motif, classes, contradictions, cas particuliers).
//     --latence N  chaque requête du client simulé répond après N ms (banc : enchaînement des requêtes, pas une durée réelle).
//     --adaptateur F  charge l'adaptateur depuis le fichier F (comparaison avant/après sur le même jeu).
//     --bench N  jeu fictif généré de N références (aucun fichier lu) : mesure la durée du chargement de la page
//                sans le mode 1 (avant) puis avec (après), sur le même jeu. Budget de la consigne : moins de 2 s.
//
// Format de l'export (un objet JSON ; chaque table est un tableau de lignes, colonnes de la base, tables absentes = vides) :
//   site, date_analyse, horizon                        paramètres facultatifs (voir les options)
//   stock_releves            { id, site, releve_le, importe_le, categorie, article, code_barres, quantite_theorique }
//   products                 { id, site, categorie, article, ca, marge, prix_achat, prix_vente, tva, quantite,
//                              periode_debut, periode_fin, code_barres }
//   import_batches           { id, site, intention, statut, periode_debut, periode_fin, date_releve, publie_le }
//                              intention 'ventes_catalogue' pour les ventes, 'stock_theorique' pour le relevé
//   import_quality_reports   { batch_id, decision_recommandee, jours_manquants, score_qualite }
//   import_row_results       { batch_id, numero_ligne, statut, cle_metier, valeurs }
//                              lignes « doublon_fichier » du lot stock_theorique publié du jour du relevé ;
//                              valeurs : { article, code_barres, quantite_theorique } telles que lues dans le fichier.
//                              Un doublon dont la quantité diffère de la ligne gardée rend la clé ambiguë
//                              (« Quantités contradictoires dans le relevé importé »).
//   produits_nature_reference  déclarations de nature du site (colonnes de la table)
//   import_remplacements     { site, periodes_retirees, lots_remplacants, cree_le }
//   sites                    { site_id, nom_entreprise } (facultatif)
// La jointure import_batches!inner est résolue par batch_id, comme en base : une ligne sans lot est écartée.
//
// DÉPÔT PUBLIC : l'export et la sortie d'une recette sur données réelles restent locaux, jamais commités
// ni collés dans une PR. Les épreuves du dépôt n'utilisent que des magasins fictifs.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RACINE = path.join(__dirname, '..', '..');
const lireSource = f => fs.readFileSync(path.join(RACINE, f), 'utf8');

// Modules réels, chargés comme la page les charge (mêmes fichiers, même ordre). sources : { fichier: texte } remplace
// un fichier par une autre version (comparaison avant/après d'OPTIMA-PERF), jamais lu ailleurs que dans ce tableau.
function chargerModules(sources) {
  const sb = { console };
  sb.window = sb; sb.globalThis = sb;
  vm.createContext(sb);
  ['nexus-mesure.js', 'nexus-periodes.js', 'nexus-conseiller.js', 'nexus-marge.js', 'nexus-tva-regles-pilote.js', 'nexus-produits-mesure.js',
    'nexus-stock-moteur.js', 'nexus-achats-moteur.js', 'nexus-rapprochement.js', 'nexus-achats-import.js']
    .forEach(f => vm.runInContext(sources && sources[f] !== undefined ? sources[f] : lireSource(f), sb, { filename: f }));
  return { mesure: sb.NexusProduitsMesure, moteur: sb.NexusAchatsMoteur, adaptateur: sb.NexusAchatsImport };
}

// ---------- client Supabase simulé, lecture seule ----------
// Filtre logique PostgREST (.or) : arbre de « and(...) », « or(...) » et de feuilles « colonne.op.valeur » (eq, neq,
// lte, gte, lt, gt). Les valeurs du mode 1 (dates) ne contiennent ni virgule ni parenthèse. Rend un prédicat de ligne.
function filtreLogique(texte, val) {
  let i = 0;
  const liste = () => { const a = [noeud()]; while (texte[i] === ',') { i++; a.push(noeud()); } return a; };
  const noeud = () => {
    const m = /^(and|or)\(/.exec(texte.slice(i));
    if (m) { i += m[0].length; const enfants = liste(); if (texte[i] !== ')') throw new Error('filtre logique mal formé : ' + texte); i++;
      return m[1] === 'and' ? r => enfants.every(g => g(r)) : r => enfants.some(g => g(r)); }
    const f = /^([a-z_][a-z0-9_.]*)\.(eq|neq|lte|gte|lt|gt)\.([^,()]*)/.exec(texte.slice(i));
    if (!f) throw new Error('filtre logique mal formé : ' + texte);
    i += f[0].length;
    const [, c, op, v] = f;
    return r => { const x = val(r, c); if (x === null || x === undefined) return false; const s = String(x);
      return op === 'eq' ? s === v : op === 'neq' ? s !== v : op === 'lte' ? s <= v : op === 'gte' ? s >= v : op === 'lt' ? s < v : s > v; };
  };
  const enfants = liste();
  if (i !== texte.length) throw new Error('filtre logique mal formé : ' + texte);
  return r => enfants.some(g => g(r)); // .or(texte) : au moins une branche
}
// Colonnes rendues par un select : la base ne rend que les colonnes demandées (et la ressource jointe nommée).
// « * » rend tout. Une colonne utilisée sans être lue manque donc ici comme en base.
function colonnesDe(cols) {
  const s = String(cols === undefined ? '*' : cols);
  let prof = 0, cur = '';
  const parts = [];
  for (const ch of s) { if (ch === '(') prof++; if (ch === ')') prof--; if (ch === ',' && !prof) { parts.push(cur); cur = ''; } else cur += ch; }
  parts.push(cur);
  const noms = parts.map(x => x.trim()).filter(Boolean).map(x => x.replace(/!inner/, '').replace(/\(.*$/, ''));
  return noms.includes('*') ? null : noms;
}

function client(tables) {
  const T = t => (tables && Array.isArray(tables[t])) ? tables[t] : [];
  const lots = new Map(T('import_batches').map(b => [b.id, b]));
  const val = (row, col) => {
    if (col.indexOf('.') < 0) return row[col];
    const [a, b] = col.split('.');
    return row[a] ? row[a][b] : undefined;
  };
  const cmp = (x, y) => String(x === null || x === undefined ? '' : x).localeCompare(String(y === null || y === undefined ? '' : y));
  // Mémo par requête (table, filtres, tri) : la pagination relit la même requête page par page ; sans mémo,
  // chaque page refiltrerait et retrierait toute la table, ce qui fausserait la mesure à 3 000 et 5 000 références.
  const memo = new Map();
  function requete(table) {
    const f = [], cle = [table];
    let ordre = null, de = 0, a = null, unique = false, jointure = false, compte = false, colonnes = null;
    const q = {
      select(cols, option) { compte = !!(option && option.count === 'exact'); jointure = /import_batches!inner\(/.test(String(cols || '')); colonnes = colonnesDe(cols); cle.push('s', String(cols || '')); return q; },
      or(texte) { f.push(filtreLogique(String(texte), val)); cle.push('or', String(texte)); return q; },
      eq(c, v) { f.push(r => val(r, c) === v); cle.push('eq', c, JSON.stringify(v)); return q; },
      in(c, vs) { f.push(r => vs.includes(val(r, c))); cle.push('in', c, JSON.stringify(vs)); return q; },
      gte(c, v) { f.push(r => cmp(val(r, c), v) >= 0); cle.push('gte', c, JSON.stringify(v)); return q; },
      lte(c, v) { f.push(r => cmp(val(r, c), v) <= 0); cle.push('lte', c, JSON.stringify(v)); return q; },
      order(c, o) { ordre = { c, asc: !o || o.ascending !== false }; cle.push('o', c, String(ordre.asc)); return q; },
      range(x, y) { de = x; a = y; return q; },
      limit(n) { de = 0; a = n - 1; return q; },
      maybeSingle() { unique = true; return q; },
      insert() { throw new Error('recette en lecture seule'); },
      update() { throw new Error('recette en lecture seule'); },
      upsert() { throw new Error('recette en lecture seule'); },
      delete() { throw new Error('recette en lecture seule'); },
      then(ok, ko) {
        const k = cle.join('\u0001');
        let tout = memo.get(k);
        if (!tout) {
          tout = T(table).map(r => jointure ? Object.assign({}, r, { import_batches: lots.get(r.batch_id) || null }) : r);
          if (jointure) tout = tout.filter(r => r.import_batches);
          tout = tout.filter(r => f.every(g => g(r)));
          if (ordre) {
            const cles = new Map(tout.map(r => [r, String(val(r, ordre.c) === null || val(r, ordre.c) === undefined ? '' : val(r, ordre.c))]));
            tout.sort((x, y) => { const u = cles.get(x), w = cles.get(y); return (ordre.asc ? 1 : -1) * (u < w ? -1 : u > w ? 1 : 0); });
          }
          memo.set(k, tout);
        }
        const projeter = r => { if (!colonnes) return Object.assign({}, r); const o = {}; colonnes.forEach(c => { if (c in r) o[c] = r[c]; }); return o; };
        let rows = (a !== null ? tout.slice(de, a + 1) : tout.slice()).map(projeter);
        const r = unique ? { data: rows[0] || null, error: null } : { data: rows, error: null };
        if (compte && !unique) r.count = tout.length; // en-tête Content-Range de PostgREST (count: 'exact')
        return Promise.resolve(r).then(ok, ko);
      },
    };
    return q;
  }
  return { from: requete, rpc() { throw new Error('recette : aucune RPC'); } };
}

// Latence simulée (banc, --latence N) : chaque requête répond après N ms, comme un aller-retour réseau constant.
// Ne mesure que l'enchaînement des requêtes, jamais une durée réelle de Production.
function avecLatence(c, ms) {
  return { rpc: c.rpc, from(table) {
    const q = c.from(table), w = {};
    ['select', 'eq', 'in', 'gte', 'lte', 'or', 'order', 'range', 'limit', 'maybeSingle'].forEach(k => { w[k] = (...a) => { q[k](...a); return w; }; });
    ['insert', 'update', 'upsert', 'delete'].forEach(k => { w[k] = (...a) => q[k](...a); });
    w.then = (ok, ko) => new Promise(r => setTimeout(r, ms)).then(() => q).then(ok, ko);
    return w;
  } };
}

// ---------- jeu fictif pour la mesure de durée ----------
function jeuFictif(n) {
  const site = 'site-fictif-recette', releve = '2026-11-30';
  const periodes = [['2026-10-01', '2026-10-31'], ['2026-11-01', '2026-11-29']];
  // Période publiée close avant la fenêtre d'observation (Guardian 7782495493, B1) : une partie des références
  // sans vente dans la fenêtre y a été vendue ; elles restent valorisées au prix de cette période.
  const ancienne = ['2026-06-01', '2026-06-30'];
  // Période sans aucun lot (Guardian 7783603140) : importée hors circuit d'import, close avant le relevé. Elle identifie
  // et valorise quelques références jamais vendues (prix Estimé), sans jamais nourrir l'observation des ventes.
  const horsCircuit = ['2026-05-01', '2026-05-31'];
  const t = { site, date_analyse: '2026-12-10', horizon: 30, stock_releves: [], products: [], import_batches: [], import_quality_reports: [],
    import_row_results: [], produits_nature_reference: [], import_remplacements: [] };
  [ancienne].concat(periodes).forEach((p, i) => t.import_batches.push({ id: 'v' + i, site, intention: 'ventes_catalogue', statut: 'published', periode_debut: p[0], periode_fin: p[1], publie_le: p[1] + 'T08:00:00Z' }));
  t.import_batches.push({ id: 's0', site, intention: 'stock_theorique', statut: 'published', date_releve: releve, publie_le: releve + 'T08:00:00Z' });
  let id = 0;
  // Décision du gérant (Guardian 7787641990) : dans une même catégorie fictive, le montant de recharge déclaré
  // « Service commercial » sort du calcul ; la carte physique reste calculée. Aucune règle devinée : seule la déclaration compte.
  const RECHARGE = 100, CARTE = 101, CAT_CARTES = 'Cartes prépayées fictives';
  const nom = i => i === RECHARGE ? 'Recharge prépayée fictive' : i === CARTE ? 'Carte prépayée fictive' : 'Article fictif ' + String(i).padStart(5, '0');
  const cat = i => i === RECHARGE || i === CARTE ? CAT_CARTES : 'Catégorie ' + (i % 12);
  for (let i = 1; i <= n; i++) {
    const art = nom(i), cb = String(3000000000000 + i);
    t.stock_releves.push({ id: 'r' + i, site, releve_le: releve + 'T07:00:00Z', importe_le: releve + 'T08:00:00Z', categorie: cat(i), article: art, code_barres: cb, quantite_theorique: i % 23 === 0 ? -2 : i % 17 });
    if (i === RECHARGE) t.produits_nature_reference.push({ id: 'n-recharge', site, article: art, code_barres: cb, nature: 'service_commercial', declare_le: '2026-11-01T10:00:00Z' });
    if (i % 18 === 0) { // vendue avant la fenêtre, pas pendant
      t.products.push({ id: 'p' + (++id), site, categorie: cat(i), article: art, ca: 10, marge: 3,
        prix_achat: 1 + (i % 5), prix_vente: 2 + (i % 7), tva: 20, quantite: 2, periode_debut: ancienne[0], periode_fin: ancienne[1], code_barres: cb });
      continue;
    }
    if (i % 27 === 0) { // jamais vendue, connue par la seule période hors circuit
      t.products.push({ id: 'p' + (++id), site, categorie: cat(i), article: art, ca: 4, marge: 1,
        prix_achat: 1 + (i % 5), prix_vente: 2 + (i % 7), tva: 20, quantite: 1, periode_debut: horsCircuit[0], periode_fin: horsCircuit[1], code_barres: cb });
      continue;
    }
    if (i % 9 === 0) continue; // jamais vendue : absente
    periodes.forEach(p => t.products.push({ id: 'p' + (++id), site, categorie: cat(i), article: art, ca: 10, marge: 3,
      prix_achat: 1 + (i % 5), prix_vente: 2 + (i % 7), tva: 20, quantite: i % 6, periode_debut: p[0], periode_fin: p[1], code_barres: cb }));
  }
  // Guardian 7787424248, bloquant 2 : une période hors circuit ne sert que les références absentes des périodes publiées.
  // L'article 1, vendu dans les périodes publiées, figure aussi dans la période hors circuit à un autre prix : il n'y est pas compté.
  if (n >= 1) t.products.push({ id: 'p' + (++id), site, categorie: cat(1), article: nom(1), ca: 50, marge: 5,
    prix_achat: 40, prix_vente: 45, tva: 20, quantite: 1, periode_debut: horsCircuit[0], periode_fin: horsCircuit[1], code_barres: '3000000000001' });
  // Bloquant 3 : une ligne au libellé daté (démarque) n'est ni source de prix, ni d'identification, ni vente rapprochable.
  if (n >= 2) t.products.push({ id: 'p' + (++id), site, categorie: cat(2), article: '10-11-2026 ' + nom(2), ca: 0, marge: 0,
    prix_achat: 40, prix_vente: 45, tva: 20, quantite: 3, periode_debut: periodes[1][0], periode_fin: periodes[1][1], code_barres: '3000000000002' });
  t.import_row_results.push({ batch_id: 's0', numero_ligne: 2, statut: 'doublon_fichier', cle_metier: 'x', valeurs: { article: 'Article fictif 00001', code_barres: '3000000000001', quantite_theorique: '99' } });
  return t;
}

// ---------- exécution ----------
async function recette(tables, o) {
  const M = chargerModules(o.sources);
  const site = o.site || tables.site;
  if (!site) throw new Error('site requis (--site ou champ "site")');
  const dateAnalyse = o.date || tables.date_analyse || new Date().toISOString().slice(0, 10);
  const horizon = o.horizon !== undefined ? o.horizon : (tables.horizon !== undefined ? tables.horizon : 30);
  const c = o.latence ? avecLatence(client(tables), o.latence) : client(tables);
  const ouvrir = mode1 => M.adaptateur.chargerVue(c, { site_id: site }, { mesure: M.mesure, mode1, horizon, aujourdhui: dateAnalyse, dateAnalyse });
  const t0 = process.hrtime.bigint();
  await ouvrir(false);
  const t1 = process.hrtime.bigint();
  const v = await ouvrir(true);
  const t2 = process.hrtime.bigint();
  const m1 = v.mode1;
  const ms = (x, y) => Math.round(Number(y - x) / 1e4) / 100;
  const L = M.moteur.LIBELLES_EXCLUSIONS_MODE1;
  const valeur = q => q && q.fiabilite !== 'non_disponible' && q.fiabilite !== undefined ? q.valeur : null;
  const ag = m1.agregat || {};
  const refs = new Map((m1.references || []).map(r => [r.id, r]));
  const cas = { sans_vente: [], couverture_impossible: [], contradictions: [], ambigus: [], absents: [] };
  (m1.lignes || []).forEach(l => {
    const r = refs.get(l.id) || {};
    const p = M.moteur.projectionMode1(Object.assign({}, l, { horizon: m1.horizon }));
    const lib = r.libelle;
    // Les cas de rapprochement ne comptent que les références à stock positif (B2) : leur motif est celui de l'exclusion.
    if (l.exclusion === 'quantites_contradictoires') cas.contradictions.push(lib);
    else if (l.exclusion === 'rapprochement_ambigu') cas.ambigus.push(lib);
    else if (l.exclusion === 'rapprochement_absent') cas.absents.push(lib);
    if (!l.exclusion && p.sans_vente) cas.sans_vente.push(lib);
    if (!l.exclusion && p.couverture_impossible) cas.couverture_impossible.push(lib);
  });
  const per = m1.perimetre || {};
  const sel = per.observation || {};
  return {
    site, date_analyse: dateAnalyse, date_releve: m1.date_releve, horizon: m1.horizon,
    contexte: m1.contexte,
    observation: { fiabilite: sel.fiabilite, motif: sel.motif || null, duree_jours: sel.duree_jours !== undefined ? sel.duree_jours : sel.valeur,
      retenues: (sel.retenues || []).map(p => p.debut + ' > ' + p.fin), exclues: (sel.exclues || []).map(p => (p.debut || '') + ' > ' + (p.fin || '') + ' : ' + (p.motif || '')) },
    agregats: {
      valeur_stock: valeur(ag.valeur_stock), ca_prevu: valeur(ag.ca_prevu), couverture_globale: valeur(ag.couverture_globale),
      besoin_cumule_avant_compensation: valeur(ag.besoin_cumule), solde: valeur(ag.solde), marge_prevue: valeur(ag.marge_prevue),
      autonomie_globale: valeur(ag.autonomie_globale), valeur_sans_vente: valeur(ag.valeur_sans_vente),
      references_retenues: ag.references_retenues, motif_non_calculable: ag.fiabilite === 'non_disponible' ? ag.motif : null,
    },
    classes: per.classes,
    exclusions: M.moteur.ORDRE_EXCLUSIONS_MODE1.filter(k => (per.par_motif || {})[k]).map(k => ({ motif: k, libelle: L[k], references: per.par_motif[k], quantite: (per.quantites_par_motif || {})[k] || 0 })),
    stock_releve: per.stock_releve, catalogue: per.catalogue, hors_circuit: per.hors_circuit || null,
    taux: { valorisation_stock: per.taux_valorisation_stock, references_valorisees: per.references_valorisees, references_releve: per.references_releve,
      references_stock_positif: per.references_stock_positif,
      rapprochement_ventes: per.taux_rapprochement_ventes, lignes_vendues_rapprochees: per.lignes_vendues_rapprochees, lignes_vendues: per.lignes_vendues },
    doublons_releve: per.doublons_releve,
    cas_particuliers: cas,
    lectures: v.lectures,
    duree_ms: { avant_sans_mode1: ms(t0, t1), apres_avec_mode1: ms(t1, t2) },
  };
}

function afficher(r) {
  const l = [];
  const fr = x => x === null || x === undefined ? 'ND' : (typeof x === 'number' ? x.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) : String(x));
  l.push('Site ' + r.site + ' ; analyse du ' + r.date_analyse + ' ; relevé du ' + fr(r.date_releve) + ' ; horizon ' + fr(r.horizon) + ' jours');
  if (r.contexte && r.contexte.libelle) l.push('Contexte : ' + r.contexte.libelle + (r.contexte.historique ? ' (historique)' : ''));
  l.push('Observation des ventes : ' + fr(r.observation.duree_jours) + ' jours, ' + fr(r.observation.fiabilite) + (r.observation.motif ? ' (' + r.observation.motif + ')' : ''));
  r.observation.retenues.forEach(p => l.push('  retenue ' + p));
  r.observation.exclues.forEach(p => l.push('  exclue  ' + p));
  l.push('Agrégats :');
  Object.keys(r.agregats).forEach(k => l.push('  ' + k + ' : ' + fr(r.agregats[k])));
  l.push('Stock relevé : ' + fr(r.stock_releve && r.stock_releve.positif) + ' référence(s) à stock positif, ' + fr(r.stock_releve && r.stock_releve.nul)
    + ' à stock nul, ' + fr(r.stock_releve && r.stock_releve.negatif) + ' à stock négatif (comptées avant le rapprochement)');
  l.push('Catalogue : ' + fr(r.catalogue && r.catalogue.lignes) + ' ligne(s) de ' + fr(r.catalogue && r.catalogue.periodes)
    + ' période(s) publiée(s) closes au plus tard le jour du relevé ; ' + fr(r.catalogue && r.catalogue.sans_vente) + ' référence(s) sans vente observée');
  if (r.hors_circuit) l.push('Références identifiées par une période hors circuit d\'import : ' + fr(r.hors_circuit.nombre) + ', valeur ' + fr(r.hors_circuit.valeur)
    + ' (' + fr(r.hors_circuit.periodes) + ' période(s), ' + fr(r.hors_circuit.lignes) + ' ligne(s) ; prix Estimé, jamais dans l\'observation)');
  l.push('Classes (stock positif) : certain ' + fr(r.classes && r.classes.certain) + ', ambigu ' + fr(r.classes && r.classes.ambigu) + ', absent ' + fr(r.classes && r.classes.absent));
  l.push('Exclusions par motif :');
  if (!r.exclusions.length) l.push('  aucune');
  r.exclusions.forEach(e => l.push('  ' + e.libelle + ' : ' + e.references + ' référence(s), quantité ' + fr(e.quantite)));
  l.push('Taux : valorisation du stock ' + fr(r.taux.valorisation_stock) + ' % (' + fr(r.taux.references_valorisees) + '/' + fr(r.taux.references_stock_positif) + ' à stock positif'
    + ') ; rapprochement des ventes ' + fr(r.taux.rapprochement_ventes) + ' % (' + fr(r.taux.lignes_vendues_rapprochees) + '/' + fr(r.taux.lignes_vendues) + ')');
  l.push('Doublons du relevé : ' + fr(r.doublons_releve && r.doublons_releve.lus) + ' lu(s), ' + fr(r.doublons_releve && r.doublons_releve.references_contradictoires)
    + ' référence(s) contradictoire(s)' + (r.doublons_releve && r.doublons_releve.tronques ? ', lecture tronquée' : ''));
  l.push('Cas particuliers :');
  Object.keys(r.cas_particuliers).forEach(k => l.push('  ' + k + ' : ' + r.cas_particuliers[k].length + (r.cas_particuliers[k].length ? ' (' + r.cas_particuliers[k].slice(0, 5).join(' ; ') + (r.cas_particuliers[k].length > 5 ? ' ; …' : '') + ')' : '')));
  l.push('Lectures : ' + JSON.stringify(r.lectures));
  l.push('Durée : ' + r.duree_ms.avant_sans_mode1 + ' ms sans le mode 1, ' + r.duree_ms.apres_avec_mode1 + ' ms avec');
  return l.join('\n');
}

function arguments_(argv) {
  const o = { json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') o.json = true;
    else if (a === '--site') o.site = argv[++i];
    else if (a === '--date') o.date = argv[++i];
    else if (a === '--horizon') o.horizon = Number(argv[++i]);
    else if (a === '--bench') o.bench = Number(argv[++i]);
    else if (a === '--latence') o.latence = Number(argv[++i]);
    else if (a === '--adaptateur') o.sources = { 'nexus-achats-import.js': fs.readFileSync(argv[++i], 'utf8') };
    else if (!o.fichier) o.fichier = a;
  }
  return o;
}

if (require.main === module) {
  const o = arguments_(process.argv.slice(2));
  if (!o.fichier && !o.bench) { console.error('usage : optima-mode1-recette.js <export.json> [--site S] [--date AAAA-MM-JJ] [--horizon N] [--json] | --bench N'); process.exit(2); }
  const tables = o.bench ? jeuFictif(o.bench) : JSON.parse(fs.readFileSync(o.fichier, 'utf8'));
  recette(tables, o).then(r => { console.log(o.json ? JSON.stringify(r, null, 1) : afficher(r)); })
    .catch(e => { console.error('recette en échec : ' + (e && e.message || e)); process.exit(1); });
}

module.exports = { recette, client, jeuFictif, afficher, avecLatence, chargerModules, filtreLogique, colonnesDe };
